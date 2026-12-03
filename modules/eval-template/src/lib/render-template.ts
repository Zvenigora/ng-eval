import { EvalState, call, type EvalContext, type EvalOptions } from '@zvenigora/ng-eval-core';
import { compiledTemplateInternals, type CompiledMacro, type TemplateNode } from './compile-template';
import { escapeHtml } from './escape';
import type { CompiledTemplate } from './template';
import { evalOptionsOf, settleContext } from './template-context';
import type { TemplateSettings } from './template-options';

// `renderTemplate` (docs/eval-template/plan.md § 3.5, Step 5, Revision 8): the
// first argument, the options and the context are checked in that order, each
// a `TypeError` whatever `onError` says; then the nodes are rendered in order,
// one walk per expression on a state of its own, each followed by an unwind of
// the context's scope stack. It never parses: the compiled template holds what
// `compile` returned.

/**
 * What a failure does. `'throw'`: the error leaves `renderTemplate` as it was
 * thrown. `'undefined'`, the default: `onErrorPrint` is printed in its place.
 * A function: it is called with the error, what it returns is not printed,
 * and `onErrorPrint` is printed; a throw from it leaves `renderTemplate`.
 */
export type TemplateErrorPolicy = 'throw' | 'undefined' | ((error: unknown) => unknown);

/**
 * The options `renderTemplate` defines, each optional. Any other key throws, a
 * symbol or a non-enumerable one included, and each of `compileTemplate`'s:
 * the compiled template carries those.
 */
export interface RenderTemplateOptions {
  /** What a failure does. Default `'undefined'`. */
  readonly onError?: TemplateErrorPolicy;
  /**
   * What a failure prints, as written and never escaped: in place of a value
   * macro, or once in place of a whole block when the failure is a condition's,
   * a `#switch` subject's or a `#case` value's. Default `''`.
   */
  readonly onErrorPrint?: string;
}

const OPTIONS = ['onError', 'onErrorPrint'] as const;

/** `compileTemplate`'s options, which a compiled template carries. */
const COMPILE_OPTIONS: readonly string[] = [
  'start',
  'end',
  'output',
  'nestedBlocks',
  'nestedValues',
  'colonIdentifiers',
  'caseInsensitive',
  'contextReadOnly',
  'stopOnErrorCount',
  'maxNestedLevel',
];

interface RenderSettings {
  readonly onError: TemplateErrorPolicy;
  readonly onErrorPrint: string;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

/**
 * The options, read as `template-options.ts` reads `compileTemplate`'s: a
 * plain object or one with no prototype; a key other than the two throws, a
 * symbol or a non-enumerable one included; each is read once; and only
 * `undefined` is absent, so `null` is of the wrong type for each (P-1).
 */
const readRenderOptions = (options: unknown): RenderSettings => {
  if (options === undefined) {
    return { onError: 'undefined', onErrorPrint: '' };
  }
  if (!isPlainObject(options)) {
    throw new TypeError('renderTemplate: the options are an object.');
  }
  for (const key of Reflect.ownKeys(options)) {
    if (typeof key !== 'string' || !(OPTIONS as readonly string[]).includes(key)) {
      const name = String(key);
      throw new TypeError(
        `renderTemplate: unknown option "${name}". The options are onError and onErrorPrint.` +
          (COMPILE_OPTIONS.includes(name) ? ` ${name} is a compileTemplate option, and the compiled template carries it.` : '')
      );
    }
  }
  const onError = options['onError'];
  if (onError !== undefined && onError !== 'throw' && onError !== 'undefined' && typeof onError !== 'function') {
    throw new TypeError("renderTemplate: the option onError is 'throw', 'undefined' or a function.");
  }
  const onErrorPrint = options['onErrorPrint'];
  if (onErrorPrint !== undefined && typeof onErrorPrint !== 'string') {
    throw new TypeError('renderTemplate: the option onErrorPrint is a string.');
  }
  return {
    onError: (onError as TemplateErrorPolicy | undefined) ?? 'undefined',
    onErrorPrint: onErrorPrint ?? '',
  };
};

/** A macro's failure was handled: its block or value prints `onErrorPrint`. */
const FAILED: unique symbol = Symbol('failed');

/** What a macro's value stands as, for a refusal's message. */
type Role = 'a value' | 'a condition' | 'a #switch subject' | 'a #case value';

const named = (macro: CompiledMacro): string => `The macro ${JSON.stringify(macro.text.trim())} at offset ${macro.offset}`;

class Renderer {
  private readonly out: string[] = [];
  private readonly stateOptions: EvalOptions;

  constructor(
    private readonly context: EvalContext,
    private readonly settings: TemplateSettings,
    private readonly policy: RenderSettings
  ) {
    // The template's `caseInsensitive`, and no trace: nothing reads it.
    this.stateOptions = { ...evalOptionsOf(settings), maxTraceItems: 0 };
  }

  render(nodes: readonly TemplateNode[]): string {
    this.nodes(nodes);
    return this.out.join('');
  }

  private nodes(nodes: readonly TemplateNode[]): void {
    for (const node of nodes) {
      this.node(node);
    }
  }

  private node(node: TemplateNode): void {
    switch (node.kind) {
      case 'text':
        this.out.push(node.text);
        return;
      case 'value':
        this.value(node.macro, node.raw);
        return;
      case 'if':
        for (const branch of node.branches) {
          if (branch.condition === undefined) {
            this.nodes(branch.children);
            return;
          }
          const condition = this.evaluate(branch.condition, 'a condition');
          if (condition === FAILED) {
            this.out.push(this.policy.onErrorPrint);
            return;
          }
          if (condition) {
            this.nodes(branch.children);
            return;
          }
        }
        return;
      case 'switch': {
        const subject = this.evaluate(node.subject, 'a #switch subject');
        if (subject === FAILED) {
          this.out.push(this.policy.onErrorPrint);
          return;
        }
        for (const entry of node.cases) {
          if (entry.values === undefined) {
            this.nodes(entry.children);
            return;
          }
          for (const macro of entry.values) {
            const value = this.evaluate(macro, 'a #case value');
            if (value === FAILED) {
              this.out.push(this.policy.onErrorPrint);
              return;
            }
            if (value === subject) {
              this.nodes(entry.children);
              return;
            }
          }
        }
        return;
      }
    }
  }

  /** A value macro (§ 3.5 step 5): a function fails, and so does a throw from `String`. */
  private value(macro: CompiledMacro, raw: boolean): void {
    let text: string;
    try {
      const value = this.walk(macro, 'a value');
      if (typeof value === 'function') {
        throw new TypeError(`${named(macro)} gives a function, which a template does not print: a call was probably meant.`);
      }
      text = value === null || value === undefined ? '' : String(value);
    } catch (error) {
      this.fail(error);
      this.out.push(this.policy.onErrorPrint);
      return;
    }
    this.out.push(raw || this.settings.output === 'text' ? text : escapeHtml(text));
  }

  /** A condition, a subject or a `#case` value, or `FAILED` once the policy has seen its error. */
  private evaluate(macro: CompiledMacro, role: Role): unknown {
    try {
      return this.walk(macro, role);
    } catch (error) {
      this.fail(error);
      return FAILED;
    }
  }

  /**
   * One walk on a state of its own (§ 3.5 step 4), then an unwind of the
   * context's scope stack to its depth before the walk, since a host function
   * can strand a scope (finding 15). A `Promise` fails (reading 6, § 8 q7).
   */
  private walk(macro: CompiledMacro, role: Role): unknown {
    const mark = this.context.scopes.length;
    try {
      const value = call(macro.run, EvalState.fromContext(this.context, this.stateOptions));
      if (value instanceof Promise) {
        throw new TypeError(`${named(macro)} gives a Promise as ${role}, and an async render is not in 0.1.0.`);
      }
      return value;
    } finally {
      while (this.context.scopes.length > mark) {
        this.context.pop();
      }
    }
  }

  /** § 3.5 step 8: `'throw'` rethrows as thrown; a function sees the error, and its throw leaves. */
  private fail(error: unknown): void {
    const onError = this.policy.onError;
    if (onError === 'throw') {
      throw error;
    }
    if (typeof onError === 'function') {
      onError(error);
    }
  }
}

/**
 * Renders a compiled template over a context, to one string.
 *
 * @param template what `compileTemplate` returned as its `template`
 * @param context a plain object, a class instance, a `Registry` or an
 *   `EvalContext`; none is an empty context
 * @param options `onError` and `onErrorPrint`; any other key throws
 * @returns the text
 */
export const renderTemplate = (template: CompiledTemplate, context?: object, options?: RenderTemplateOptions): string => {
  // P-1 (SR51): anything compileTemplate did not return throws.
  const internals =
    typeof template === 'object' && template !== null ? compiledTemplateInternals(template) : undefined;
  if (internals === undefined) {
    throw new TypeError(
      "renderTemplate: the first argument is not a template compileTemplate returned. Pass the result's template, " +
        'once its ok is true.'
    );
  }
  const policy = readRenderOptions(options);
  const evalContext = settleContext(context, internals.settings);
  return new Renderer(evalContext, internals.settings, policy).render(internals.nodes);
};
