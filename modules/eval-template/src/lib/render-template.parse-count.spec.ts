import { compileTemplate } from './compile-template';
import { renderTemplate } from './render-template';

// Rendering never parses (docs/eval-template/plan.md § 3.8, Step 5): a
// delegating `jest.mock` of `eval-core`'s barrel, as `eval-rules`'
// `compile-rule.parse-count.spec.ts` built it, counts the calls of `parse` and
// of `compile`. The records are declared before the mock under names starting
// `mock`, since the factory hoists above every declaration and reads them only
// when a call runs. `jest.mock` hoists to file scope, so these rows have a file
// of their own.
const mockParsed: string[] = [];
let mockCompiled = 0;

jest.mock('@zvenigora/ng-eval-core', () => {
  const actual = jest.requireActual<typeof import('@zvenigora/ng-eval-core')>('@zvenigora/ng-eval-core');
  return {
    ...actual,
    parse: (...args: Parameters<typeof actual.parse>) => {
      mockParsed.push(args[0]);
      return actual.parse(...args);
    },
    compile: (...args: Parameters<typeof actual.compile>) => {
      mockCompiled += 1;
      return actual.compile(...args);
    },
  };
});

describe('renderTemplate parses nothing and compiles nothing', () => {
  it('compiles each expression of a template once, and two renders of it parse and compile none', () => {
    const result = compileTemplate(
      'A{{ a }}{{#raw b }}{{#if a == 1}}x{{#elseif b}}y{{#else}}z{{/if}}{{#switch a}}{{#case 1, 2}}c{{#default}}d{{/switch}}'
    );
    if (!result.ok) {
      throw new Error(JSON.stringify(result.problems));
    }
    // The compile side, so the mock is seen to count: seven expressions, each
    // compiled once, `#case`'s two values apart.
    expect(mockCompiled).toBe(7);
    expect(mockParsed.length).toBeGreaterThan(0);

    mockParsed.length = 0;
    mockCompiled = 0;
    expect(renderTemplate(result.template, { a: 1, b: 'B' })).toBe('A1Bxc');
    expect(renderTemplate(result.template, { a: 2, b: '' }, { onErrorPrint: '?' })).toBe('A2zc');
    expect(mockParsed).toEqual([]);
    expect(mockCompiled).toBe(0);
  });
});
