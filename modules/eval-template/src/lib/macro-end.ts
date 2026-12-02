import {
  CLOSERS,
  ExpressionComment,
  ExpressionNode,
  ExpressionProblemCode,
  OPENERS,
  WholeExpression,
  parseInParens,
  wholeExpression,
} from './whole-expression';

// Where a macro ends (docs/eval-template/plan.md § 3.3). The rule is Q34's:
// the expression ends at the first `end` before which the text is one whole
// expression. The search answers in a bounded number of parses, and every end
// it returns has a whole expression before it. Its differential rows assert
// that it gives the rule's end and node type, or a problem where the rule
// gives one, for an `end` that § 8 q2 admits and a tag with no line comment;
// its contrast rows show where it differs outside that. Nothing here is
// exported from the package.

/** Candidate ends tried in one tag, the first `end` among them (§ 8 q5): not an option. */
export const MAX_CANDIDATE_ENDS = 100;

/** The first window of the guided parse, in characters; it doubles. */
const FIRST_WINDOW = 256;

export type MacroEndProblemCode = ExpressionProblemCode | 'unclosed' | 'too-many-ends';

export interface MacroEndProblem {
  readonly code: MacroEndProblemCode;
  /** In the template text. */
  readonly offset: number;
  readonly message: string;
}

/** Where the macro ends, and its expression. Every offset is the template text's. */
export interface MacroEnd {
  readonly ok: true;
  /** Where `end` starts. */
  readonly endAt: number;
  readonly expression: ExpressionNode;
  readonly commas: readonly number[];
  readonly comments: readonly ExpressionComment[];
}

export interface NoMacroEnd {
  readonly ok: false;
  readonly problem: MacroEndProblem;
}

export type MacroEndResult = MacroEnd | NoMacroEnd;

/**
 * Where the macro whose expression starts at `from` ends, by § 3.3's search:
 * the first `end`, and then the candidates of a guided parse of a window that
 * doubles, each confirmed in order. With nothing confirmed, the problem is the
 * first `end`'s.
 */
export const findMacroEnd = (
  text: string,
  from: number,
  end: string,
  colonIdentifiers: boolean
): MacroEndResult => {
  const first = text.indexOf(end, from);
  if (first === -1) {
    return refuse('unclosed', from, `No ${end} closes this tag.`);
  }
  const direct = wholeExpression(text.slice(from, first), colonIdentifiers);
  if (direct.ok) {
    return ended(direct, from, first);
  }
  // Each end is confirmed once, across windows, and the first `end` counts as
  // one of the 100: a larger window delivers a smaller one's candidates again.
  const tried = new Set<number>([first]);
  for (let width = FIRST_WINDOW; ; width *= 2) {
    const stop = Math.min(text.length, from + width);
    for (const at of candidates(text, from, stop, end, colonIdentifiers)) {
      if (tried.has(at)) {
        continue;
      }
      if (tried.size === MAX_CANDIDATE_ENDS) {
        return refuse(
          'too-many-ends',
          from,
          `None of the first ${MAX_CANDIDATE_ENDS} possible ends of this tag closes one whole expression.`
        );
      }
      tried.add(at);
      const whole = wholeExpression(text.slice(from, at), colonIdentifiers);
      if (whole.ok) {
        return ended(whole, from, at);
      }
    }
    if (stop === text.length) {
      return refuse(direct.problem.code, from + direct.problem.offset, direct.problem.message);
    }
  }
};

/**
 * § 3.3's candidates in the window `text[from, stop)`, in position order:
 * where the text starts with `end` at a token the guided parse delivered at
 * the wrapper's own depth; at a comment it reported at that depth before the
 * last token, since `end` itself can read as one (Revision 6); and, past the
 * last token delivered, at each comment's start and at the first text after
 * whitespace and comments: the token the parse had read and not consumed, or
 * could not read (finding 20). The parse's failure position is not a source.
 * Tokens and comments are read as one stream, both in the order the parse
 * reported them, each once.
 */
const candidates = (
  text: string,
  from: number,
  stop: number,
  end: string,
  colonIdentifiers: boolean
): number[] => {
  const windowText = text.slice(from, stop);
  const run = parseInParens(windowText, colonIdentifiers, false);
  const comments = run.comments;
  const found: number[] = [];
  let depth = 0;
  let after = 0;
  let next = 0;
  for (const lexeme of run.lexemes) {
    for (; next < comments.length && comments[next].start < lexeme.start; next++) {
      if (depth === 1 && text.startsWith(end, from + comments[next].start)) {
        found.push(from + comments[next].start);
      }
    }
    if (depth === 1 && text.startsWith(end, from + lexeme.start)) {
      found.push(from + lexeme.start);
    }
    if (OPENERS.has(lexeme.label)) {
      depth++;
    } else if (CLOSERS.has(lexeme.label)) {
      depth--;
    }
    after = lexeme.end;
  }
  // The comments after the last token are walked once: an `end` at a
  // comment's start is a candidate before the comment is stepped over. The
  // first text after the last token is read in the window: where the window
  // cuts the text, the parse ran out of it rather than stopped there, and an
  // `end` past the edge is the next window's to find.
  for (let at = after; ; ) {
    while (at < windowText.length && /\s/.test(windowText.charAt(at))) {
      at++;
    }
    while (next < comments.length && comments[next].start < at) {
      next++;
    }
    if (windowText.startsWith(end, at)) {
      found.push(from + at);
    }
    if (next === comments.length || comments[next].start !== at) {
      break;
    }
    at = comments[next].end;
    next++;
  }
  return found;
};

const ended = (whole: WholeExpression, from: number, endAt: number): MacroEnd => ({
  ok: true,
  endAt,
  expression: whole.expression,
  commas: whole.commas.map((comma) => from + comma),
  comments: whole.comments.map((comment) => ({
    block: comment.block,
    start: from + comment.start,
    end: from + comment.end,
  })),
});

const refuse = (code: MacroEndProblemCode, offset: number, message: string): NoMacroEnd => ({
  ok: false,
  problem: { code, offset, message },
});
