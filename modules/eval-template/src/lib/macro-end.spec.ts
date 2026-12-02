import { MacroEndResult, findMacroEnd } from './macro-end';
import { wholeExpression } from './whole-expression';

// § 3.3's search (docs/eval-template/plan.md), against the rule implemented as
// written, the oracle: the macro's expression ends at the first `end` before
// which the text is one whole expression. The expected values are the
// prototype's rows, T1 and T5b of the plan's § 1.3 (results/t1-macro-end.txt
// and results/t5-comments.txt), which are N's: a value is a prediction until
// its row runs.

const MODES = [
  { mode: 'plain', colon: false },
  { mode: 'colon', colon: true },
] as const;

type Outcome =
  | { endAt: number; type: string; commas: number[]; comments: number[] }
  | { code: string; offset: number; message?: string };

const outcomeOf = (result: MacroEndResult): Outcome =>
  result.ok
    ? {
        endAt: result.endAt,
        type: result.expression.type,
        commas: [...result.commas],
        comments: result.comments.map((comment) => comment.start),
      }
    : { code: result.problem.code, offset: result.problem.offset, message: result.problem.message };

/** The rule as written (Q34): each `end` in the text, in turn. */
const oracle = (text: string, from: number, end: string, colon: boolean): Outcome => {
  let first: Outcome | undefined;
  for (let at = text.indexOf(end, from); at !== -1; at = text.indexOf(end, at + 1)) {
    const result = wholeExpression(text.slice(from, at), colon);
    if (result.ok) {
      return {
        endAt: at,
        type: result.expression.type,
        commas: result.commas.map((comma) => from + comma),
        comments: result.comments.map((comment) => from + comment.start),
      };
    }
    if (first === undefined) {
      first = { code: result.problem.code, offset: from + result.problem.offset, message: result.problem.message };
    }
  }
  return first ?? { code: 'unclosed', offset: from, message: expect.any(String) };
};

const search = (text: string, from: number, end: string, colon: boolean): Outcome =>
  outcomeOf(findMacroEnd(text, from, end, colon));

type Expected = { endAt: number; type: string; comments?: number[] } | { code: string; offset: number };
const at = (endAt: number, type: string, comments?: number[]): Expected =>
  comments === undefined ? { endAt, type } : { endAt, type, comments };
const problem = (code: string, offset: number): Expected => ({ code, offset });

// [start, end, text, plain parser, colon parser when it differs]
type Row = [string, string, string, Expected, Expected?];

// T1's 61 texts but the eight outside the rule: Revision 1's 52, and
// `{{ a /* }} */ }}`, inside it by § 8 q3.
const STACK = '{{ ' + '('.repeat(5000) + 'a' + ')'.repeat(5000) + ' }}';
const T1_INSIDE: Row[] = [
  ['{{', '}}', '{{ count }} pens', at(9, 'Identifier')],
  ['{{', '}}', "{{ '}}' }}", at(8, 'Literal')],
  ['{{', '}}', '{{ {a: {b: 1}}.a.b }}', at(19, 'MemberExpression')],
  ['{{', '}}', '{{ a }} and {{ b }}', at(5, 'Identifier')],
  ['{{', '}}', '{{ (a) }}', at(7, 'Identifier')],
  ['{{', '}}', '{{ a; b }}', problem('syntax', 4)],
  ['{{', '}}', "{{ 'done', 'closed' }}", at(20, 'SequenceExpression')],
  ['{{', '}}', '{{ /}}/.test(x) }}', at(16, 'CallExpression')],
  ['{{', '}}', '{{ `${a}}` }}', at(11, 'TemplateLiteral')],
  ['{{', '}}', '{{ a /* }} */ }}', at(14, 'Identifier', [5])],
  ['{{', '}}', '{{ a + }}', problem('syntax', 7)],
  ['{{', '}}', '{{ a }} }}', at(5, 'Identifier')],
  ['{{', '}}', '{{ a ) + ( b }}', problem('syntax', 5)],
  ['{{', '}}', '{{ }}', problem('empty', 3)],
  ['{{', '}}', '{{ a', problem('unclosed', 2)],
  ['{{', '}}', "{{ 'abc }}", problem('syntax', 3)],
  ['{{', '}}', '{{ x => { return 1 }}}', at(20, 'ArrowFunctionExpression')],
  ['{{', '}}', '{{ items.map(i => i.name).join(", ") }}', at(37, 'CallExpression')],
  ['{{', '}}', '{{ flag ? a : b }}', at(16, 'ConditionalExpression')],
  ['{{', '}}', '{{ Q1:1 + Q2:12 }}', problem('syntax', 5), at(16, 'BinaryExpression')],
  ['{{', '}}', '{{ flag ? (Q1:1) : Q2:12 }}', problem('syntax', 13), at(25, 'ConditionalExpression')],
  ['{{', '}}', '{{ {Q1:1} }}', at(10, 'ObjectExpression'), problem('syntax', 4)],
  ['[=', ']', '[= list[0] ]', at(11, 'MemberExpression')],
  ['[=', ']', '[= [1, 2][0] ] and ]', at(13, 'MemberExpression')],
  ['[=', ']', '[= a[b[c]] ]', at(11, 'MemberExpression')],
  ['<%', '%>', '<% a %>', at(5, 'Identifier')],
  ['<%', '%>', '<% a % b %>', at(9, 'BinaryExpression')],
  ['<%', '%>', '<% a %> and <% b %>', at(5, 'Identifier')],
  ['<?', '?>', '<? a ?>', at(5, 'Identifier')],
  ['<?', '?>', '<? a ? b : c ?>', at(13, 'ConditionalExpression')],
  ['<!--', '-->', '<!-- a -->', at(7, 'Identifier')],
  ['<!--', '-->', '<!-- a-- -->', at(9, 'UpdateExpression')],
  ['[=', '=]', '[= a =]', at(5, 'Identifier')],
  ['[=', '=]', '[= a == b =]', at(10, 'BinaryExpression')],
  ['$(', ')', '$( f(x) )', at(8, 'CallExpression')],
  ['$(', ')', '$( (a) )', at(7, 'Identifier')],
  ['{', '}', '{ {a: 1}.a }', at(11, 'MemberExpression')],
  ['<<', '>>', '<< a >>', at(5, 'Identifier')],
  ['<<', '>>', '<< a >> b >>', at(5, 'Identifier')],
  ['((', '))', '(( (a) ))', at(7, 'Identifier')],
  ['((', '))', '(( f(g(x)) ))', at(11, 'CallExpression')],
  ['|', '|', '| a |', at(4, 'Identifier')],
  ['|', '|', '| a || b |', at(4, 'Identifier')],
  ['{{', '+', '{{ x ? 1 + 2 : 3 +', at(17, 'ConditionalExpression')],
  ['{{', "'}", "{{ a + 'b' '}", at(11, 'BinaryExpression')],
  ['{{', '+}', '{{ a+++}', at(6, 'UpdateExpression')],
  ['{{', '/}', '{{ (a) /}', at(7, 'Identifier')],
  ['{{', '/}', '{{ a + /}', problem('syntax', 7)],
  ['{{', '=>', '{{ a => b =>', at(5, 'Identifier')],
  ['{{', '}}', '{{ a\n  + b\n}}', at(11, 'BinaryExpression')],
  ['{{', '}}', '{{ "' + 'x'.repeat(600) + '" }}', at(606, 'Literal')],
  ['{{', '}}', '{{ [' + '1, '.repeat(300) + '1].length }}', at(914, 'MemberExpression')],
];

// T5b's 11 texts: the first `end` in, or after, a block comment.
const T5B: Row[] = [
  ['{{', '}}', '{{ a /* note */ }}', at(16, 'Identifier', [5])],
  ['{{', '}}', '{{ a /* }} */ }}', at(14, 'Identifier', [5])],
  ['{{', '}}', '{{ /* }} */ a }}', at(14, 'Identifier', [3])],
  ['{{', '}}', '{{ a /* }} */ + b }}', at(18, 'BinaryExpression', [5])],
  ['{{', '}}', '{{ f(a /* }} */) }}', at(17, 'CallExpression', [7])],
  ['{{', '}}', '{{ a /* x */ /* }} */ }}', at(22, 'Identifier', [5, 13])],
  ['{{', '}}', "{{ '}}' /* }} */ }}", at(17, 'Literal', [8])],
  ['{{', '}}', '{{ a /* }} */\n /* }} */ }}', at(24, 'Identifier', [5, 15])],
  ['[=', ']', '[= list[0] /* ] */ ]', at(19, 'MemberExpression', [11])],
  ['<%', '%>', '<% a /* %> */ %>', at(14, 'Identifier', [5])],
  ['{{', '}}', '{{ a /* }} }}', problem('syntax', 5)],
];

// T1's seven rows outside the rule, where the oracle gives an end and the
// search none or a later one: what § 8 q2 (`end`'s first character) and q3 (a
// line comment) refuse, which step 4's rows refuse. [start, end, text, mode,
// the oracle, the search]
const CONTRAST: [string, string, string, 'plain' | 'colon', Expected, Expected][] = [
  ['{{', 'x}', "{{ 'x}' + max}", 'plain', at(12, 'BinaryExpression'), problem('syntax', 3)],
  ['{{', 'x}', "{{ 'x}' + max}", 'colon', at(12, 'BinaryExpression'), problem('syntax', 3)],
  ['{{', '.}', "{{ '.}' + 1.}", 'plain', at(11, 'BinaryExpression'), problem('syntax', 3)],
  ['{{', '.}', "{{ '.}' + 1.}", 'colon', at(11, 'BinaryExpression'), problem('syntax', 3)],
  ['{{', ':1}', "{{ ':1}' + Q1:1}", 'colon', at(13, 'BinaryExpression'), problem('syntax', 3)],
  ['{{', '}}', "{{ '}}' // c }} \n }}", 'plain', at(13, 'Literal'), at(18, 'Literal')],
  ['{{', '}}', "{{ '}}' // c }} \n }}", 'colon', at(13, 'Literal'), at(18, 'Literal')],
];

// Revision 6 (step 3's review, C1): an `end` the guided parse reads as the
// start of a comment. The review's five texts, [from, end, text, the rule's end].
const COMMENT_START: [number, string, string, Expected][] = [
  [4, '-->', "<!--\n  label + ' --> next'\n-->", at(27, 'BinaryExpression')],
  [4, '-->', '<!-- items.filter(x => x --> 0)\n-->', at(32, 'CallExpression')],
  [2, '//', "{{ '//' + a //", at(12, 'BinaryExpression')],
  [2, '<!', "{{ '<!' + a <!-- x", at(12, 'BinaryExpression')],
  [4, '-->', "<!-- '-->' +\n a\n-->\n + b -->", at(16, 'BinaryExpression')],
];

// And a table of them: each `end` after each body, once after a space and once
// after a newline, with a later `end` after it. A row whose `end` the options
// would refuse (§ 3.4, § 8 q2) is left out; none of these is.
const TABLE_START = '{{';
const TABLE_ENDS = ['//', '/*', '<!--', '<!', '-->', '--', '-', '/', '<', '*/'];
const refusedEnd = (end: string): boolean =>
  end === '' || end === TABLE_START || /[\s\\]/.test(end) || /^[A-Za-z0-9_$.:]/.test(end) || end.charCodeAt(0) > 0x7f;
const TABLE: [string, string][] = TABLE_ENDS.filter((end) => !refusedEnd(end)).flatMap((end) =>
  ['a', `'${end}' + a`, 'f(a, b)', 'a /* c */', '[a, b]'].flatMap((body) =>
    [' ', '\n'].map((gap): [string, string] => [end, `${TABLE_START} ${body}${gap}${end} + b ${end}`])
  )
);

/** Same end and node type, or both a problem. */
const kind = (outcome: Outcome): { endAt: number; type: string } | { problem: true } =>
  'endAt' in outcome ? { endAt: outcome.endAt, type: outcome.type } : { problem: true };

const fromOf = (text: string, start: string): number => text.indexOf(start) + start.length;
const label = (text: string): string => (text.length > 60 ? `${JSON.stringify(text.slice(0, 40))}… (${text.length})` : JSON.stringify(text));

describe('findMacroEnd', () => {
  describe.each(MODES)('the differential rows, in the $mode parser', ({ colon }) => {
    it.each([...T1_INSIDE, ...T5B].map((row) => [label(row[2]), row] as const))(
      'T1 and T5b: %s',
      (_name, [start, end, text, plain, colonExpected]) => {
        const from = fromOf(text, start);
        const found = search(text, from, end, colon);
        expect(found).toEqual(oracle(text, from, end, colon));
        expect(found).toMatchObject(colon ? colonExpected ?? plain : plain);
      }
    );

    it.each(COMMENT_START.map((row) => [`${JSON.stringify(row[1])} ${JSON.stringify(row[2])}`, row] as const))(
      'an end read as a comment: %s',
      (_name, [from, end, text, expected]) => {
        const found = search(text, from, end, colon);
        expect(kind(found)).toEqual(kind(oracle(text, from, end, colon)));
        expect(found).toMatchObject(expected);
      }
    );

    it.each(TABLE.map(([end, text]) => [`${JSON.stringify(end)} ${JSON.stringify(text)}`, end, text] as const))(
      'the comment-start table: %s',
      (_name, end, text) => {
        const from = fromOf(text, TABLE_START);
        expect(kind(search(text, from, end, colon))).toEqual(kind(oracle(text, from, end, colon)));
      }
    );

    // The offset of acorn's stack message moves between runs and hosts
    // (§ 1.3, "Step 1's run"), so this row compares the kind of result only:
    // a stack exhaustion is acorn's `SyntaxError` or a `RangeError`.
    it('T1: 5,000 nested parentheses are a problem by the search and by the oracle', () => {
      const from = fromOf(STACK, '{{');
      const found = findMacroEnd(STACK, from, '}}', colon);
      expect(found.ok ? 'ok' : found.problem.code).toMatch(/^(syntax|too-deep)$/);
      const byOracle = oracle(STACK, from, '}}', colon);
      expect('code' in byOracle ? byOracle.code : 'ok').toMatch(/^(syntax|too-deep)$/);
    });
  });

  describe('the contrast rows, outside the rule', () => {
    it.each(CONTRAST.map((row) => [`${row[3]} ${JSON.stringify(row[2])}`, row] as const))(
      '%s',
      (_name, [start, end, text, mode, byOracle, bySearch]) => {
        const colon = mode === 'colon';
        const from = fromOf(text, start);
        expect(oracle(text, from, end, colon)).toMatchObject(byOracle);
        expect(search(text, from, end, colon)).toMatchObject(bySearch);
      }
    );
  });

  describe('its own problems', () => {
    it('reports a tag no `end` closes at the expression\'s start, naming the delimiter', () => {
      expect(findMacroEnd('ab {{ a', 5, '}}', false)).toEqual({
        ok: false,
        problem: { code: 'unclosed', offset: 5, message: 'No }} closes this tag.' },
      });
    });

    it('reports more than 100 candidate ends at the expression\'s start', () => {
      const text = '{{ x ? ' + '1 + '.repeat(1000) + '1 : 0 +';
      expect(findMacroEnd(text, 2, '+', false)).toEqual({
        ok: false,
        problem: {
          code: 'too-many-ends',
          offset: 2,
          message: 'None of the first 100 possible ends of this tag closes one whole expression.',
        },
      });
    });

    it('gives the commas and comments in the template\'s offsets', () => {
      const found = findMacroEnd("ab {{ f(a, b), /* c */ 'c' }}", 5, '}}', false);
      expect(found.ok && { commas: found.commas, comments: found.comments }).toEqual({
        commas: [13],
        comments: [{ block: true, start: 15, end: 22 }],
      });
    });
  });
});
