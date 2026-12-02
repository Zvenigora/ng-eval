import { ExpressionComment, WholeExpressionResult, wholeExpression } from './whole-expression';

// Finding 2's parse (docs/eval-template/plan.md § 1.2, § 3.3): `eval-core`'s
// exported `parse` over `(` + text + a newline + `)`. The expected values are
// the prototype's rows, T1b and T5a of the plan's § 1.3
// (results/t1-macro-end.txt and results/t5-comments.txt), run here on the
// workspace `eval-core`; the messages of a syntax problem are acorn's.

const MODES = [
  { mode: 'plain', colon: false },
  { mode: 'colon', colon: true },
] as const;

type Shape =
  | { type: string; commas: number[]; comments: ExpressionComment[] }
  | { code: string; offset: number; message: string };

/** What a row compares: the node type, commas and comments, or the problem. */
const shape = (result: WholeExpressionResult): Shape =>
  result.ok
    ? {
        type: result.expression.type,
        commas: [...result.commas],
        comments: result.comments.map((comment) => ({ ...comment })),
      }
    : { ...result.problem };

const node = (type: string, commas: number[] = [], comments: ExpressionComment[] = []): Shape => ({
  type,
  commas,
  comments,
});
const syntax = (offset: number, message = 'Unexpected token'): Shape => ({ code: 'syntax', offset, message });
const empty = (offset: number): Shape => ({ code: 'empty', offset, message: 'The expression is empty.' });
const block = (start: number, end: number): ExpressionComment => ({ block: true, start, end });
const line = (start: number, end: number): ExpressionComment => ({ block: false, start, end });

// [text, plain parser, colon parser when it differs]
const T1B: [string, Shape, Shape?][] = [
  ['a', node('Identifier')],
  [' a ', node('Identifier')],
  ['(a)', node('Identifier')],
  ['{a: 1}.a', node('MemberExpression')],
  ['a) + (b', syntax(1)],
  ['a, b', node('SequenceExpression', [1])],
  ["f(a, b), 'c'", node('SequenceExpression', [7])],
  ["('a', 'b')", node('SequenceExpression')],
  ["'a',", syntax(4)],
  [',a', syntax(0)],
  ['', empty(0)],
  ['   ', empty(3)],
  ['a; b', syntax(1)],
  ['let x = 1', syntax(4)],
  ['a // c', node('Identifier', [], [line(2, 6)])],
  ['a /* c */', node('Identifier', [], [block(2, 9)])],
  ['a /* c', syntax(2, 'Unterminated comment')],
  ['/ab/.test(x)', node('CallExpression')],
  ['await a', node('AwaitExpression')],
  ['async () => 1', node('ArrowFunctionExpression')],
  ['(() => { let x = 1; x })()', node('CallExpression')],
  ["import('x')", node('ImportExpression')],
  ['a ? b : c', node('ConditionalExpression')],
  ['...a', syntax(0)],
  ['a = 1', node('AssignmentExpression')],
  ['this.a', node('MemberExpression')],
  ['Q1:1', syntax(2), node('Identifier')],
  ['x: 1', syntax(1)],
];

const T5A: [string, ExpressionComment[]][] = [
  ['a /* c */', [block(2, 9)]],
  ['a // c', [line(2, 6)]],
  ['/* c */ a', [block(0, 7)]],
  ['a /* x */ + /* y */ b', [block(2, 9), block(12, 19)]],
  ['a <!-- c', [line(2, 8)]],
  ['a /* c\n d */ + b // e', [block(2, 12), line(17, 21)]],
];

describe('wholeExpression', () => {
  describe.each(MODES)('T1b, in the $mode parser', ({ colon }) => {
    // Every row has three cells, or Jest reads the third parameter as `done`.
    it.each(T1B.map(([text, plain, colonShape]) => [text, plain, colonShape ?? plain] as const))(
      '%j',
      (text, plain, colonShape) => {
        expect(shape(wholeExpression(text, colon))).toEqual(colon ? colonShape : plain);
      }
    );
  });

  describe.each(MODES)('T5a, each comment with its kind and span, in the $mode parser', ({ colon }) => {
    it.each(T5A)('%j', (text, comments) => {
      const result = wholeExpression(text, colon);
      expect(result.ok).toBe(true);
      expect(result.ok && result.comments.map((comment) => ({ ...comment }))).toEqual(comments);
    });
  });

  describe.each(MODES)('beside T1b, in the $mode parser', ({ colon }) => {
    // A text holding a comment and nothing else is empty (§ 8 q3, Q32).
    it('reads a block comment and nothing else as empty', () => {
      expect(shape(wholeExpression('/* c */', colon))).toEqual(empty(7));
    });

    it('reads a line comment and nothing else as empty', () => {
      expect(shape(wholeExpression(' // c', colon))).toEqual(empty(5));
    });

    // The parse stops at the wrapper's own `)`, as it does for an empty text,
    // but the text holds tokens: a syntax problem at the text's end.
    it('reads a text whose own `)` closes the wrapper as a syntax problem at its end', () => {
      expect(shape(wholeExpression('a)', colon))).toEqual(syntax(2));
    });

    // § 1.2 finding 8: the offset of acorn's stack message moves between runs
    // and hosts, so this row asserts the kind of result only.
    // A stack exhaustion is acorn's `SyntaxError` or a `RangeError`.
    it('gives a problem, not a throw, for 5,000 nested parentheses', () => {
      const result = wholeExpression('('.repeat(5000) + 'a' + ')'.repeat(5000), colon);
      expect(result.ok ? 'ok' : result.problem.code).toMatch(/^(syntax|too-deep)$/);
    });

    // T2's 4,000-term chain: whole on one host, a problem on another, never a
    // throw. A `RangeError` from the parse is the cost spec's mocked row.
    it("returns for T2's 4,000-term chain", () => {
      expect(() => wholeExpression('1 + '.repeat(4000) + '1', colon)).not.toThrow();
    });
  });
});
