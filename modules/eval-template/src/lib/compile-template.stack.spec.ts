import { compileTemplate } from './compile-template';

// What `compileTemplate` makes of a stack that runs out (finding 8, Q-a of
// Step 4's gate): a `RangeError` from the parse, from the walk of the checks or
// from `compile` is a `parse-error`, each with a message of its own, at the
// expression's start, and the scan goes on. T2's chain raises none on this host
// (step 3), so each throw is a mock: delegating mocks of `eval-core`'s barrel
// and of `acorn-walk`, as in `macro-end.cost.spec.ts`, which throw the given
// error for the given text, and otherwise count the calls. `jest.mock` hoists
// to file scope, so these rows have a file of their own.
const mockParsed: string[] = [];
const mockCompiled: unknown[] = [];
const mockParseThrows = new Map<string, unknown>();
/** The `start` of the node whose walk, or whose `compile`, throws, in the wrapped text. */
const mockWalkThrows = new Map<number, unknown>();
const mockCompileThrows = new Map<number, unknown>();

jest.mock('@zvenigora/ng-eval-core', () => {
  const actual = jest.requireActual<typeof import('@zvenigora/ng-eval-core')>('@zvenigora/ng-eval-core');
  return {
    ...actual,
    parse: (...args: Parameters<typeof actual.parse>) => {
      mockParsed.push(args[0]);
      if (mockParseThrows.has(args[0])) {
        throw mockParseThrows.get(args[0]);
      }
      return actual.parse(...args);
    },
    compile: (...args: Parameters<typeof actual.compile>) => {
      mockCompiled.push(args[0]);
      const start = (args[0] as { start: number } | undefined)?.start ?? -1;
      if (mockCompileThrows.has(start)) {
        throw mockCompileThrows.get(start);
      }
      return actual.compile(...args);
    },
  };
});

jest.mock('acorn-walk', () => {
  const actual = jest.requireActual<typeof import('acorn-walk')>('acorn-walk');
  return {
    ...actual,
    fullAncestor: (...args: Parameters<typeof actual.fullAncestor>) => {
      const start = (args[0] as { start: number }).start;
      if (mockWalkThrows.has(start)) {
        throw mockWalkThrows.get(start);
      }
      return actual.fullAncestor(...args);
    },
  };
});

const overflow = () => new RangeError('Maximum call stack size exceeded');

beforeEach(() => {
  mockParsed.length = 0;
  mockCompiled.length = 0;
  mockParseThrows.clear();
  mockWalkThrows.clear();
  mockCompileThrows.clear();
});

describe('a RangeError is a parse-error, and the scan goes on', () => {
  // `{{ deep }}{{ b + }}`: `deep` starts at 3, so at 1 in the wrapped `(deep\n)`.
  const text = '{{ deep }}{{ b + }}';
  const after = { code: 'parse-error', offset: 17, message: 'The expression does not parse: Unexpected token.' };

  /**
   * The nearest valid template: with the mock removed, the same text gives the
   * second macro's problem alone, and `{{ deep }}` by itself compiles.
   */
  const withoutTheMock = (): void => {
    mockParseThrows.clear();
    mockWalkThrows.clear();
    mockCompileThrows.clear();
    expect(compileTemplate(text).problems).toEqual([after]);
    expect(compileTemplate('{{ deep }}').ok).toBe(true);
  };

  it('from the parse', () => {
    mockParseThrows.set('(deep \n)', overflow());
    expect(compileTemplate(text).problems).toEqual([
      { code: 'parse-error', offset: 3, message: 'The expression nests too deeply to parse.' },
      after,
    ]);
    withoutTheMock();
  });

  it('from the walk of the checks', () => {
    mockWalkThrows.set(1, overflow());
    expect(compileTemplate(text).problems).toEqual([
      { code: 'parse-error', offset: 3, message: 'The expression nests too deeply to check.' },
      after,
    ]);
    withoutTheMock();
  });

  it('from compile', () => {
    mockCompileThrows.set(1, overflow());
    expect(compileTemplate(text).problems).toEqual([
      { code: 'parse-error', offset: 3, message: 'The expression nests too deeply to compile.' },
      after,
    ]);
    withoutTheMock();
  });

  it('from the walk, at a named tag, whose block still opens (finding 18)', () => {
    // `{{#if deep}}`: `deep` starts at 6, so at 1 in the wrapped text.
    mockWalkThrows.set(1, overflow());
    expect(compileTemplate('{{#if deep}}x{{/if}}').problems).toEqual([
      { code: 'parse-error', offset: 6, message: 'The expression nests too deeply to check.' },
    ]);
  });

  it('lets any other error from the walk or compile leave, as it was thrown', () => {
    const fromWalk = new TypeError('not a stack');
    mockWalkThrows.set(1, fromWalk);
    expect(() => compileTemplate(text)).toThrow(fromWalk);
    mockWalkThrows.clear();
    const fromCompile = new TypeError('not a stack either');
    mockCompileThrows.set(1, fromCompile);
    expect(() => compileTemplate(text)).toThrow(fromCompile);
  });
});

describe('each expression is parsed once and compiled once', () => {
  it('parses each macro once, and compiles each value once', () => {
    const result = compileTemplate("{{ a }}{{#switch s}}{{#case 'x', 'y'}}{{#default}}{{/switch}}");
    expect(result.ok).toBe(true);
    // Each expression starts after the whitespace that follows `start` or the tag's name.
    expect(mockParsed).toEqual(['(a \n)', '(s\n)', "('x', 'y'\n)"]);
    // `a`, `s`, and each of the case's two values.
    expect(mockCompiled).toHaveLength(4);
  });

  it('compiles nothing for a macro with a problem', () => {
    compileTemplate('{{ toString }}');
    expect(mockCompiled).toEqual([]);
  });
});
