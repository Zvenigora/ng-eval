import { computed, signal } from '@angular/core';
import { BlockedWriteError, EvalContext } from '@zvenigora/ng-eval-core';
import {
  ExpressionErrorPolicy,
  FieldTemplateOptions,
} from '@zvenigora/ng-eval-forms';
import { EvalSignal, SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import {
  CompileTemplateOptions,
  CompiledTemplate,
  RenderTemplateOptions,
  TemplateErrorPolicy,
  compileTemplate,
  renderTemplate,
} from '@zvenigora/ng-eval-template';

// The template property's helpers (`docs/forms/phase-18-plan.md` § 3.2 to
// § 3.5). The plan put them in the shared core, unexported, for both entry
// points to call; an entry point reaches the core only through the published
// specifier, so they live here, unexported (P16), and `/signals` writes them
// again in its `template-rule.ts` (P17).

/** The keys of `compileTemplate` that this package sets (P8). */
const SET_HERE: readonly PropertyKey[] = [
  'contextReadOnly',
  'caseInsensitive',
  'colonIdentifiers',
];

/** A field template's options, read once: what to compile with, and what a failure prints. */
export interface FieldTemplateSettings {
  readonly compile: CompileTemplateOptions;
  readonly onErrorPrint: string | undefined;
}

const isPlainObject = (value: unknown): value is object => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

const kindOf = (value: unknown): string =>
  value === null
    ? 'null'
    : Array.isArray(value)
      ? 'an array'
      : typeof value === 'object'
        ? 'an object of another class'
        : typeof value;

/**
 * The `template` option, read once (§ 3.2, P8). `undefined` is absent. A value
 * that is not a plain object throws; so does any of P8's keys set to a value
 * other than `undefined`, and an `onErrorPrint` that is not a string. Every
 * other key is handed to `compileTemplate` with this package's three, and a
 * compile of the empty text checks them here, whether or not a field has a
 * template, so an unknown key or a value of the wrong type throws with
 * `compileTemplate`'s message.
 *
 * @param value - the option as the caller gave it
 * @param colonIdentifiers - the setting the rules are parsed with (reading 15)
 * @param caller - the function the message names
 */
export const readFieldTemplateOptions = (
  value: FieldTemplateOptions | undefined,
  colonIdentifiers: boolean,
  caller: string
): FieldTemplateSettings => {

  const compile: Record<PropertyKey, unknown> = {};
  let onErrorPrint: unknown;

  if (value !== undefined) {

    // P-1 (SR51): only `undefined` is absent, so `null` throws here.
    if (!isPlainObject(value)) {
      throw new TypeError(
        `${caller}: template must be a plain object of template options, not ${kindOf(value)}.`
      );
    }

    for (const key of Reflect.ownKeys(value)) {
      // Read once each, so a getter runs once.
      const option: unknown = (value as Record<PropertyKey, unknown>)[key];

      if (key === 'onErrorPrint') {
        onErrorPrint = option;
        continue;
      }

      if (SET_HERE.includes(key)) {
        if (option !== undefined) {
          throw new Error(
            `${caller}: template.${String(key)} is set by @zvenigora/ng-eval-forms, ` +
            `and must be absent.`
          );
        }
        continue;
      }

      // A symbol or an unknown key is copied too, so `compileTemplate` refuses it.
      compile[key] = option;
    }

    // P-1 (SR51): an option of the wrong type throws.
    if (onErrorPrint !== undefined && typeof onErrorPrint !== 'string') {
      throw new TypeError(
        `${caller}: template.onErrorPrint must be a string, not ${kindOf(onErrorPrint)}.`
      );
    }
  }

  compile['contextReadOnly'] = false;
  compile['caseInsensitive'] = false;
  compile['colonIdentifiers'] = colonIdentifiers;

  const settings: FieldTemplateSettings = {
    compile: compile as CompileTemplateOptions,
    onErrorPrint: onErrorPrint as string | undefined,
  };

  compileTemplate('', settings.compile);

  return settings;
};

/**
 * Compiles one template text, or throws an `Error` listing every problem, one
 * to a line, as its code, offset and message, in the order `compileTemplate`
 * gave them (Q48).
 *
 * @param label - what the message opens with, such as `Field 'greeting'`
 */
export const compileFieldTemplate = (
  text: string,
  settings: FieldTemplateSettings,
  label: string
): CompiledTemplate => {

  const result = compileTemplate(text, settings.compile);

  if (!result.ok) {
    throw new Error(
      `${label}: the template does not compile:\n` +
      result.problems
        .map((problem) => `${problem.code} at offset ${problem.offset}: ${problem.message}`)
        .join('\n')
    );
  }

  return result.template;
};

/**
 * The render's policy for this package's (§ 3.5, P14). `'throw'` stays
 * `'throw'`. `'undefined'` and a function become a function that rethrows a
 * `SignalContextWriteError` or a `BlockedWriteError`, so it leaves the render
 * under every policy, and otherwise returns nothing, after calling the function if there is one:
 * `renderTemplate` prints `onErrorPrint` in the failure's place, and not what
 * the function returned. Anything else is read as `'throw'`, as
 * `createEvalSignal` reads it.
 */
export const toTemplatePolicy = (
  policy: ExpressionErrorPolicy
): TemplateErrorPolicy => {

  if (policy !== 'undefined' && typeof policy !== 'function') {
    return 'throw';
  }

  return (error: unknown): void => {
    if (error instanceof SignalContextWriteError || error instanceof BlockedWriteError) {
      throw error;
    }

    if (typeof policy === 'function') {
      policy(error);
    }
  };
};

/**
 * A template property (§ 3.3, reading 16): an `EvalSignal<string>` built here,
 * as `createEvalSignal` builds one. A `computed` reads a version signal and
 * renders the compiled template over the field's context, so it recomputes
 * when a value a macro read changes; `invalidate()` bumps the version;
 * `destroy()` lets go of the template and the context and bumps it once more,
 * after which it reads `''`. `dependencies` is an empty set.
 */
export const createTemplateSignal = (
  template: CompiledTemplate,
  context: EvalContext,
  options: RenderTemplateOptions
): EvalSignal<string> => {

  let compiled: CompiledTemplate | undefined = template;
  let fieldContext: EvalContext | undefined = context;
  let destroyed = false;

  const version = signal(0);

  const value = computed(() => {
    // Before the guard, as `createEvalSignal` reads its own: on every path.
    version();

    if (compiled === undefined || fieldContext === undefined) {
      return '';
    }

    return renderTemplate(compiled, fieldContext, options);
  });

  const invalidate = (): void => {
    if (destroyed) {
      return;
    }

    version.update((current) => current + 1);
  };

  const destroy = (): void => {
    if (destroyed) {
      return;
    }

    destroyed = true;
    compiled = undefined;
    fieldContext = undefined;
    version.update((current) => current + 1);
  };

  const dependencies: ReadonlySet<string> = new Set<string>();

  const templateSignal = Object.assign(value, { invalidate, destroy }) as EvalSignal<string>;

  Object.defineProperty(templateSignal, 'dependencies', {
    get: () => dependencies,
    enumerable: true,
    configurable: true,
  });

  return templateSignal;
};
