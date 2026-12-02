import { findMacroEnd } from './macro-end';
import { wholeExpression } from './whole-expression';

// What a macro costs to end, as a count of calls of `eval-core`'s `parse`
// (docs/eval-template/plan.md § 3.3, § 4 step 3), which does not move between
// runs as a time does. The mechanism is `eval-rules`'
// `compile-rule.parse-count.spec.ts`: a delegating `jest.mock` of the barrel
// that records each text `parse` is given, declared before the mock under a
// name starting `mock`, since the factory hoists above every declaration.
// `jest.mock` hoists to file scope, so these rows have a file of their own.
// A whole-expression parse is of `(` + text + `\n)`; a guided parse is of `(`
// + a window, with no closing parenthesis. The same mock throws a given error
// for a given text, for the rows on what the parse throws.
const mockParsed: string[] = [];
const mockThrows = new Map<string, unknown>();

jest.mock('@zvenigora/ng-eval-core', () => {
  const actual = jest.requireActual<typeof import('@zvenigora/ng-eval-core')>(
    '@zvenigora/ng-eval-core'
  );
  return {
    ...actual,
    parse: (...args: Parameters<typeof actual.parse>) => {
      mockParsed.push(args[0]);
      if (mockThrows.has(args[0])) {
        throw mockThrows.get(args[0]);
      }
      return actual.parse(...args);
    },
  };
});

/** The parses of one search: the whole-expression parses, and each window's length. */
const parses = () => ({
  wholes: mockParsed.filter((text) => text.endsWith('\n)')).length,
  windows: mockParsed.filter((text) => !text.endsWith('\n)')).map((text) => text.length),
});

// T2's shapes (results/t2-cost.txt), at n = 1,000.
const H1 = `{{ '` + '}}'.repeat(1000);
const H4 = '$( ' + 'f('.repeat(1000) + 'x' + ')'.repeat(1000) + ' )';
const h5 = (n: number) => '{{ x ? ' + '1 + '.repeat(n) + '1 : 0 +';

describe('findMacroEnd counts its parses', () => {
  beforeEach(() => {
    mockParsed.length = 0;
    mockThrows.clear();
  });

  it('parses an ordinary macro once', () => {
    expect(findMacroEnd('{{ a }}', 2, '}}', false)).toMatchObject({ ok: true, endAt: 5 });
    expect(mockParsed).toEqual(['( a \n)']);
  });

  // The first `end` sits in an open string, and so does every later one: the
  // rule as written parses before each of the 1,999.
  it('H1, one tag of 1,000 ends in an open string: one confirmation and one parse per window', () => {
    expect(findMacroEnd(H1, 2, '}}', false)).toMatchObject({ ok: false, problem: { code: 'syntax', offset: 3 } });
    expect(parses()).toEqual({ wholes: 1, windows: [257, 513, 1025, 2003] });
  });

  // Whether acorn parses 1,000 nested calls depends on the host's stack: the
  // prototype's Node did, and Jest here does not, so the first `end`'s parse
  // and the last window's both stop with acorn's stack message. The row
  // asserts what holds either way: one parse per window, and at most the two
  // confirmations a parse that reaches the last `)` makes.
  it('H4, one tag of 1,000 nested calls under the end `)`: at most two confirmations and one parse per window', () => {
    findMacroEnd(H4, 2, ')', false);
    const counted = parses();
    expect(counted.windows).toEqual([257, 513, 1025, 2049, 3005]);
    expect(counted.wholes).toBeGreaterThanOrEqual(1);
    expect(counted.wholes).toBeLessThanOrEqual(2);
  });

  it('H4 at n = 100: the guided parse finds the last `)`, in two confirmations', () => {
    const text = '$( ' + 'f('.repeat(100) + 'x' + ')'.repeat(100) + ' )';
    expect(findMacroEnd(text, 2, ')', false)).toMatchObject({ ok: true, endAt: 305, expression: { type: 'CallExpression' } });
    expect(parses()).toEqual({ wholes: 2, windows: [257, 305] });
  });

  it('H5, one tag of 1,000 `+` under the end `+`: 100 confirmations, and the too-many-ends problem', () => {
    expect(findMacroEnd(h5(1000), 2, '+', false)).toMatchObject({ ok: false, problem: { code: 'too-many-ends' } });
    expect(parses()).toEqual({ wholes: 100, windows: [257, 513] });
  });

  // 63 of the 70 `+` before the last are in the first window. A candidate
  // tried there is not tried again in the second, so the last `+` is the
  // 71st confirmation, under the bound; tried again, it would be past it.
  it('H5 at n = 70 tries a candidate once across windows, and finds the end', () => {
    expect(findMacroEnd(h5(70), 2, '+', false)).toMatchObject({
      ok: true,
      endAt: 293,
      expression: { type: 'ConditionalExpression' },
    });
    expect(parses()).toEqual({ wholes: 71, windows: [257, 293] });
  });
});

describe('what the parse throws', () => {
  beforeEach(() => {
    mockParsed.length = 0;
    mockThrows.clear();
  });

  it('turns a RangeError into a problem', () => {
    mockThrows.set('(deep\n)', new RangeError('Maximum call stack size exceeded'));
    expect(wholeExpression('deep', false)).toEqual({
      ok: false,
      problem: { code: 'too-deep', offset: 0, message: 'The expression nests too deeply to parse.' },
    });
  });

  it('lets any other error leave, as it was thrown', () => {
    const thrown = new TypeError('not a parse problem');
    mockThrows.set('(odd\n)', thrown);
    let caught: unknown;
    try {
      wholeExpression('odd', false);
    } catch (error) {
      caught = error;
    }
    expect(caught).toBe(thrown);
  });
});
