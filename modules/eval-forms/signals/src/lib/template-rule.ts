import {
  type ExpressionErrorPolicy,
  type FieldTemplateOptions,
  applyErrorPolicy,
} from '@zvenigora/ng-eval-forms';
import {
  type CompileTemplateOptions,
  type CompiledTemplate,
  type RenderTemplateOptions,
  type TemplateErrorPolicy,
  compileTemplate,
} from '@zvenigora/ng-eval-template';

// `evalTemplate`'s helpers (`docs/forms/phase-18-plan.md` § 3.2, § 3.4 and
// § 3.5): `/reactive`'s `field-template.ts`'s, written again here (P17), since
// an entry point reaches another only through a published specifier. Two
// differences, each for this entry point: the colon-identifier setting is read
// per registration, so the options are read once and the compile options built
// per registration; and the render's policy tells a refused write's error by
// `applyErrorPolicy`, so this entry point names no class of its own.

/** The keys of `compileTemplate` that this package sets (P8). */
const SET_HERE: readonly PropertyKey[] = [
  'contextReadOnly',
  'caseInsensitive',
  'colonIdentifiers',
];

/** A `template` option, read once: the keys handed to `compileTemplate`, and what a failure prints. */
export interface TemplateRuleSettings {
  readonly compile: Readonly<Record<PropertyKey, unknown>>;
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
 * What `compileTemplate` is given for one registration: the option's keys, and
 * this package's three (P8), `colonIdentifiers` the registration's resolved
 * switch (reading 15).
 */
export const toCompileOptions = (
  settings: TemplateRuleSettings,
  colonIdentifiers: boolean
): CompileTemplateOptions =>
  ({
    ...settings.compile,
    contextReadOnly: false,
    caseInsensitive: false,
    colonIdentifiers,
  }) as CompileTemplateOptions;

/**
 * The `template` option, read once, where it is given (§ 3.2, P8). `undefined`
 * is absent. A value that is not a plain object throws; so does any of P8's
 * keys set to a value other than `undefined`, and an `onErrorPrint` that is
 * not a string. Every other key is kept for `compileTemplate`, and a compile of
 * the empty text checks them here, whether or not a rule is a template rule,
 * so an unknown key or a value of the wrong type throws with
 * `compileTemplate`'s message.
 *
 * @param value - the option as the caller gave it
 * @param colonIdentifiers - the switch the empty text is compiled with
 * @param caller - the function the message names
 */
export const readTemplateOptions = (
  value: FieldTemplateOptions | undefined,
  colonIdentifiers: boolean,
  caller: string
): TemplateRuleSettings => {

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

  const settings: TemplateRuleSettings = {
    compile,
    onErrorPrint: onErrorPrint as string | undefined,
  };

  compileTemplate('', toCompileOptions(settings, colonIdentifiers));

  return settings;
};

/**
 * Compiles one template text, or throws an `Error` listing every problem, one
 * to a line, as its code, offset and message, in the order `compileTemplate`
 * gave them (Q48).
 *
 * @param label - what the message opens with: `evalTemplate`
 */
export const compileRuleTemplate = (
  text: string,
  options: CompileTemplateOptions,
  label: string
): CompiledTemplate => {

  const result = compileTemplate(text, options);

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
 * `'throw'`. `'undefined'` and a function become a function that hands the
 * error to `applyErrorPolicy` under this package's policy, and returns
 * nothing: `applyErrorPolicy` rethrows a `SignalContextWriteError` or a
 * `BlockedWriteError`, so it leaves the render under every policy, and
 * otherwise calls the function if
 * there is one, its return dropped: `renderTemplate` prints `onErrorPrint` in
 * the failure's place. Anything else, which the type does not admit, is read
 * as `'throw'`.
 */
const toTemplatePolicy = (policy: ExpressionErrorPolicy): TemplateErrorPolicy => {

  if (policy !== 'undefined' && typeof policy !== 'function') {
    return 'throw';
  }

  return (error: unknown): void => {
    applyErrorPolicy(() => {
      throw error;
    }, policy);
  };
};

/** The render's options for one registration: § 3.5's policy, and the option's `onErrorPrint`. */
export const toRenderOptions = (
  settings: TemplateRuleSettings,
  policy: ExpressionErrorPolicy
): RenderTemplateOptions => ({
  onError: toTemplatePolicy(policy),
  ...(settings.onErrorPrint === undefined ? {} : { onErrorPrint: settings.onErrorPrint }),
});
