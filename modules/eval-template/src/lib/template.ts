// The types `compileTemplate` publishes (docs/eval-template/plan.md § 5), and
// the list of its problem codes. The barrel exports the four types and not
// the list, which `public-api.spec.ts` compares with the README's table.

/**
 * Every `code` a `TemplateProblem` can carry. The list is open: a later
 * release may add a code, and a host handles one it does not know. The README
 * lists each, and a spec fails on a code here that the README lacks.
 */
export const TEMPLATE_PROBLEM_CODES = [
  // The expression
  'parse-error',
  'empty-expression',
  // The tag
  'unclosed-tag',
  'too-many-ends',
  'unknown-tag',
  'tag-text',
  // What a macro may not hold
  'comma',
  'line-comment',
  'statement-not-allowed',
  'unsupported-statement',
  'async-expression',
  'prototype-name',
  // The blocks
  'stray-tag',
  'unclosed-block',
  'branch-order',
  'empty-switch',
  'switch-text',
  'nested-block',
  'nested-value',
  'nested-level',
  // The list itself
  'too-many-problems',
] as const;

/** A code this release gives. Not exported from the package. */
export type TemplateProblemCode = (typeof TEMPLATE_PROBLEM_CODES)[number];

/**
 * One thing wrong with a template's text. A consumer reads it and does not
 * build one.
 *
 * `code` is stable from 0.1.0, from a list documented as open; `offset` is a
 * position in the template's text, counted in UTF-16 code units from 0, and
 * the README says which position each code gives; `message` is for a person.
 */
export interface TemplateProblem {
  readonly code: string;
  readonly offset: number;
  readonly message: string;
}

declare const compiledTemplateBrand: unique symbol;

/**
 * A template `compileTemplate` accepted: a frozen handle with no public field.
 * What `compileTemplate` built, and the options it was compiled with, are not
 * fields of it.
 */
export interface CompiledTemplate {
  readonly [compiledTemplateBrand]: true;
}

/**
 * What `compileTemplate` returns: the compiled template and no problem, or no
 * template and at least one problem. `ok` tells the two apart.
 */
export type CompileTemplateResult =
  | { readonly ok: true; readonly template: CompiledTemplate; readonly problems: readonly TemplateProblem[] }
  | { readonly ok: false; readonly template?: undefined; readonly problems: readonly TemplateProblem[] };

/**
 * The options `compileTemplate` defines, each optional. Any other key throws,
 * a symbol or a non-enumerable one included. The compiled template carries
 * them, so `renderTemplate` takes none of them.
 */
export interface CompileTemplateOptions {
  /**
   * The delimiter that opens a tag. Default `{{`. Non-empty, not equal to
   * `end`, with no whitespace and no backslash, and not starting with a
   * letter, a digit, `_`, `$`, `.`, `:` or a character outside ASCII.
   */
  readonly start?: string;
  /** The delimiter that closes a tag. Default `}}`. The same rules as `start`. */
  readonly end?: string;
  /** `'html'` or `'text'`. Default `'html'`. The compiled template carries it for the render. */
  readonly output?: 'html' | 'text';
  /** Whether a block may stand in a block's branch. Default `false`. */
  readonly nestedBlocks?: boolean;
  /** Whether a value macro may stand in a block's branch. Default `true`. */
  readonly nestedValues?: boolean;
  /** `eval-core`'s colon-joined names, such as `Q1:1`. Default `false`. */
  readonly colonIdentifiers?: boolean;
  /** Default `false`. The compiled template carries it for the render. */
  readonly caseInsensitive?: boolean;
  /** Default `true`. The compiled template carries it for the render. */
  readonly contextReadOnly?: boolean;
  /**
   * The problems one compile lists: past them, one more says the rest was not
   * checked. A positive integer. Default `100`.
   */
  readonly stopOnErrorCount?: number;
  /**
   * With `nestedBlocks` on, how deep blocks nest, a top-level block being
   * level 1. A positive integer of at most 100. Default `2`.
   */
  readonly maxNestedLevel?: number;
}
