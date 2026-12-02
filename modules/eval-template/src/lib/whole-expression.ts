import { extractExpression, parse } from '@zvenigora/ng-eval-core';

// Finding 2's parse (docs/eval-template/plan.md § 1.2, § 3.3): one whole
// expression, read by `eval-core`'s exported `parse` over `(` + text + a
// newline + `)`. The parenthesis puts the text in expression position, so
// `{a: 1}.a` is an object and not a block; the newline keeps a line comment
// from swallowing the closing parenthesis; and the tokens say whether the
// wrapper's parenthesis closes at the last token, so `a) + (b` is refused.
// Nothing here is exported from the package.

/** A tree, typed through `eval-core`'s export rather than an import of `acorn`. */
type ProgramNode = Parameters<typeof extractExpression>[0];

/**
 * The expression's tree. Its positions are those of the wrapped text, one
 * past the text's own.
 */
export type ExpressionNode = NonNullable<ReturnType<typeof extractExpression>>;

export type ExpressionProblemCode = 'syntax' | 'empty' | 'too-deep';

/** A reason the text is not one whole expression. */
export interface ExpressionProblem {
  readonly code: ExpressionProblemCode;
  /** In the text given: the wrapper's `(` is not counted. */
  readonly offset: number;
  readonly message: string;
}

/** A comment the parse reported, with its span in the text given. */
export interface ExpressionComment {
  /** `true` for a block comment; `false` for a line comment, `<!--` and `-->` among them. */
  readonly block: boolean;
  readonly start: number;
  readonly end: number;
}

export interface WholeExpression {
  readonly ok: true;
  readonly expression: ExpressionNode;
  /** The offset of each comma at the expression's top level (Q35). */
  readonly commas: readonly number[];
  readonly comments: readonly ExpressionComment[];
}

export interface NotWholeExpression {
  readonly ok: false;
  readonly problem: ExpressionProblem;
}

export type WholeExpressionResult = WholeExpression | NotWholeExpression;

/** A token the parse delivered: its label, and its span in the text given. */
export interface Lexeme {
  readonly label: string;
  readonly start: number;
  readonly end: number;
}

/** One parse of `(` + text, closed by `\n)` or left open. */
export interface ParenParse {
  /** Every token delivered, the wrapper's `(` first, at -1. */
  readonly lexemes: readonly Lexeme[];
  readonly comments: readonly ExpressionComment[];
  readonly program: ProgramNode | undefined;
  /** Where the parse failed, in the text given, not yet clamped to it. */
  readonly failure: ExpressionProblem | undefined;
}

/** The token labels that open and close a level of brackets. */
export const OPENERS: ReadonlySet<string> = new Set(['(', '[', '{', '${']);
export const CLOSERS: ReadonlySet<string> = new Set([')', ']', '}']);

/** acorn's `(line:column)` suffix, which counts in the wrapped text. */
const LOCATION = / \(\d+:\d+\)$/;

/**
 * Parses `(` + `text`, followed by `\n)` when `closed`, with the template's
 * `colonIdentifiers` and with `await` read, so that a walk of the tree can
 * name it (finding 9). A syntax error and a `RangeError` are a failure; any
 * other throw leaves.
 */
export const parseInParens = (text: string, colonIdentifiers: boolean, closed: boolean): ParenParse => {
  const lexemes: Lexeme[] = [];
  const comments: ExpressionComment[] = [];
  try {
    // With `extractExpressions` unset, `parse` returns the program.
    const program = parse(`(${text}${closed ? '\n)' : ''}`, {
      colonIdentifiers,
      allowAwaitOutsideFunction: true,
      onToken: (token) => {
        lexemes.push({ label: token.type.label, start: token.start - 1, end: token.end - 1 });
      },
      onComment: (block, _text, start, end) => {
        comments.push({ block, start: start - 1, end: end - 1 });
      },
    }) as ProgramNode;
    return { lexemes, comments, program, failure: undefined };
  } catch (error) {
    return { lexemes, comments, program: undefined, failure: failureOf(error) };
  }
};

const failureOf = (error: unknown): ExpressionProblem => {
  // A stack overflow acorn does not catch itself (finding 8).
  if (error instanceof RangeError) {
    return { code: 'too-deep', offset: 0, message: 'The expression nests too deeply to parse.' };
  }
  if (error instanceof SyntaxError) {
    // acorn's `pos` counts the wrapper's `(`.
    const pos = (error as SyntaxError & { pos: number }).pos;
    return { code: 'syntax', offset: pos - 1, message: error.message.replace(LOCATION, '') };
  }
  throw error;
};

/**
 * Whether `text` is one whole expression: it parses in the wrapper, the
 * wrapper's parenthesis closes at the last token, and so the program is one
 * expression statement. Its commas at the top level and its comments, with
 * their kinds, come from the same parse.
 */
export const wholeExpression = (text: string, colonIdentifiers: boolean): WholeExpressionResult => {
  const run = parseInParens(text, colonIdentifiers, true);
  if (run.failure !== undefined) {
    return { ok: false, problem: settle(run.failure, run.lexemes, text) };
  }
  const tokens = run.lexemes.filter((lexeme) => lexeme.label !== 'eof');
  const commas: number[] = [];
  let depth = 0;
  for (let i = 0; i < tokens.length; i++) {
    const { label, start } = tokens[i];
    if (OPENERS.has(label)) {
      depth++;
    } else if (CLOSERS.has(label)) {
      depth--;
      if (depth === 0 && i !== tokens.length - 1) {
        return { ok: false, problem: { code: 'syntax', offset: start, message: 'Unexpected token' } };
      }
    } else if (label === ',' && depth === 1) {
      commas.push(start);
    }
  }
  // The wrapper's parenthesis closes at the last token, so the program is
  // that one parenthesised expression.
  const expression = extractExpression(run.program as ProgramNode) as ExpressionNode;
  return { ok: true, expression, commas, comments: run.comments };
};

/** The failure as the text's problem: an empty text, or an offset inside the text. */
const settle = (
  failure: ExpressionProblem,
  lexemes: readonly Lexeme[],
  text: string
): ExpressionProblem => {
  // The parse stopped at the wrapper's `)`, read as an empty `()`, and no
  // token it delivered starts inside the text: the text holds whitespace and
  // comments, and nothing else (Q32).
  if (
    failure.offset === text.length + 1 &&
    lexemes.every((lexeme) => lexeme.start < 0 || lexeme.start > text.length)
  ) {
    return { code: 'empty', offset: text.length, message: 'The expression is empty.' };
  }
  // A failure at the wrapper's `)` is one at the text's end.
  return { ...failure, offset: Math.min(failure.offset, text.length) };
};
