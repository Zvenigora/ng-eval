import type { CompileTemplateOptions } from '@zvenigora/ng-eval-template';

/**
 * The options a field's template is compiled and rendered with:
 * `compileTemplate`'s, from `@zvenigora/ng-eval-template`, but
 * `contextReadOnly`, `caseInsensitive` and `colonIdentifiers`, which this
 * package sets, and `renderTemplate`'s `onErrorPrint`.
 *
 * Any of the three set to a value other than `undefined` throws where the
 * options are given, naming the key, and so does an `onErrorPrint` that is not
 * a string. Any other key `compileTemplate` does not define, and a value of the
 * wrong type for one it does, throw with `compileTemplate`'s own message.
 */
export interface FieldTemplateOptions
  extends Omit<
    CompileTemplateOptions,
    'contextReadOnly' | 'caseInsensitive' | 'colonIdentifiers'
  > {

  /** What a failed macro or block prints, as `renderTemplate`'s option. Default `''`. */
  readonly onErrorPrint?: string;
}
