import { WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SchemaPathTree, form } from '@angular/forms/signals';
import { createFieldContext } from '@zvenigora/ng-eval-forms';
import { ExpressionRuleOptions, ExpressionRules, createExpressionRules } from './rules';
import { TEXT } from './text-key';

/**
 * `eval.caseInsensitive` is a boolean (`docs/backlog-retired.md` A73). Up to
 * then the string `'false'` matched a model's keys as `true` does.
 */
interface Model {
  count: number;
  label: string;
}

type Paths = SchemaPathTree<Model>;
type Registrar = 'evalVisible' | 'evalText' | 'evalDisabled' | 'evalClass' | 'evalStyle';

describe('createExpressionRules - an eval.caseInsensitive that is not a boolean (A73)', () => {

  const VALUES: [string, unknown, string][] = [
    ['null', null, 'null'],
    ['0', 0, 'number'],
    ['1', 1, 'number'],
    ["'false'", 'false', 'string'],
  ];

  const MESSAGE = (kind: string): string => `The option caseInsensitive must be a boolean, not ${kind}.`;

  const POLICIES = [undefined, 'throw', 'undefined', () => 'handled'] as const;

  beforeEach(() => TestBed.configureTestingModule({}));

  const build = (
    model: WritableSignal<Model>,
    register: (rules: ExpressionRules, p: Paths) => void,
    factory?: ExpressionRuleOptions
  ) => {
    const rules = createExpressionRules(model, factory);
    return TestBed.runInInjectionContext(() => form(model, (p) => register(rules, p)));
  };

  describe.each<[Registrar]>([['evalVisible'], ['evalText'], ['evalDisabled'], ['evalClass'], ['evalStyle']])('%s', (registrar) => {

    it.each(VALUES)('should refuse %s from form(), at either level and whatever onError is', (_what, value, kind) => {
      for (const onError of POLICIES) {
        const options = { eval: { caseInsensitive: value }, onError };
        const factory = () =>
          build(signal({ count: 1, label: '' }), (rules, p) => rules[registrar](p.label, 'count'), options);
        const registration = () =>
          build(signal({ count: 1, label: '' }), (rules, p) => rules[registrar](p.label, 'count', options));

        expect(factory).toThrow(MESSAGE(kind));
        expect(factory).toThrow(TypeError);
        expect(registration).toThrow(MESSAGE(kind));
        expect(registration).toThrow(TypeError);
      }
    });
  });

  it.each<[string, unknown, string]>([
    ['true', true, '1'],
    ['false', false, ''],
    ['undefined', undefined, ''],
  ])('should take %s', (_what, value, text) => {
    const f = build(signal({ count: 1, label: '' }), (rules, p) =>
      rules.evalText(p.label, 'COUNT', { eval: { caseInsensitive: value } }));

    expect(f.label().metadata(TEXT)?.()).toBe(text);
  });

  it('should refuse a factory\'s only for a rule that takes it', () => {
    const f = build(
      signal({ count: 1, label: '' }),
      (rules, p) => rules.evalText(p.label, 'count', { eval: {} }),
      { eval: { caseInsensitive: 'false' } }
    );

    expect(f.label().metadata(TEXT)?.()).toBe('1');
  });

  it.each(VALUES)('should refuse %s in createFieldContext', (_what, value, kind) => {
    expect(() => createFieldContext({ count: 1 }, {}, { caseInsensitive: value })).toThrow(MESSAGE(kind));
  });
});
