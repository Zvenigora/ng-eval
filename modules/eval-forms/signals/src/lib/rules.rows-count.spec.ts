import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { applyEach, form, schema } from '@angular/forms/signals';

// Declared before `jest.mock` and read only when the wrapped function runs, as
// in `rules.invocation-count.spec.ts`, which says why such a mock has a file of
// its own.
const mockPlaces: unknown[] = [];

jest.mock('./model-source', () => {
  const actual = jest.requireActual<typeof import('./model-source')>('./model-source');
  return {
    ...actual,
    createModelSource: (...args: Parameters<typeof actual.createModelSource>) => {
      const source = actual.createModelSource(...args);

      return {
        ...source,
        createRuleContext: (...ruleArgs: Parameters<typeof source.createRuleContext>) => {
          mockPlaces.push(ruleArgs[2]);
          return source.createRuleContext(...ruleArgs);
        },
      };
    },
  };
});

import { createExpressionRules } from './rules';
import { TEXT } from './text-key';

interface Line { x: string; sku: string }

/**
 * The contexts of a rule that runs in rows (`docs/forms/phase-21-plan.md`
 * § 3.3): one at registration, and one for each field in a row, kept while the
 * field is.
 */
describe('createExpressionRules - the contexts of the rows (Phase 21 step 4)', () => {

  it('should be one at registration, and one more for each row it runs for, made once', () => {
    TestBed.configureTestingModule({});
    mockPlaces.length = 0;
    const line = (sku: string): Line => ({ x: '', sku });
    const model = signal({ x: '', lines: [line('a'), line('b')] });
    const f = TestBed.runInInjectionContext(() =>
      form(model, schema<{ x: string; lines: Line[] }>((p) => {
        const rules = createExpressionRules(model);
        rules.evalText(p.x, 'lines.length');
        applyEach(p.lines, (item) => rules.evalText(item.x, 'sku + $index'));
      })));
    const read = (): (string | undefined)[] => [
      f.x().metadata(TEXT)?.(),
      ...model().lines.map((_, index) => f.lines[index].x().metadata(TEXT)?.()),
    ];
    expect(mockPlaces).toEqual([undefined, undefined]);

    expect(read()).toEqual(['2', 'a0', 'b1']);
    expect(mockPlaces).toHaveLength(4);
    expect(new Set(mockPlaces.slice(2)).size).toBe(2);

    model.update(({ x, lines: [a, b] }) => ({ x, lines: [b, { ...a, sku: 'A' }] }));
    expect(read()).toEqual(['2', 'b0', 'A1']);
    expect(mockPlaces).toHaveLength(4);

    model.update(({ x, lines }) => ({ x, lines: [line('z'), ...lines] }));
    expect(read()).toEqual(['3', 'z0', 'b1', 'A2']);
    expect(mockPlaces).toHaveLength(5);
  });
});
