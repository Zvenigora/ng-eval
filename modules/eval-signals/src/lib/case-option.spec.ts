import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EvalContext, Registry } from '@zvenigora/ng-eval-core';
import { createEvalSignal } from './eval-signal';
import { createEvalSignalAsync } from './eval-signal-async';
import { EvalSignalService } from './eval-signal.service';
import { createSignalContext } from './signal-context';

/**
 * `caseInsensitive` is a boolean (`docs/backlog-retired.md` A73). Up to then
 * the string `'false'` matched a source's keys as `true` does.
 */
describe('eval.caseInsensitive that is not a boolean (A73)', () => {

  const VALUES: [string, unknown, string][] = [
    ['null', null, 'null'],
    ['0', 0, 'number'],
    ['1', 1, 'number'],
    ["'false'", 'false', 'string'],
  ];

  const MESSAGE = (kind: string): string => `The option caseInsensitive must be a boolean, not ${kind}.`;

  const SOURCES: [string, () => Record<string, unknown> | EvalContext][] = [
    ['a record', () => ({ count: signal(1) })],
    ['an EvalContext', () => new EvalContext({ count: 1 }, {})],
  ];

  const POLICIES = [undefined, 'throw', 'undefined', () => 'handled'] as const;

  beforeEach(() => TestBed.configureTestingModule({}));

  describe.each(SOURCES)('over %s', (_source, source) => {

    it.each(VALUES)('should refuse %s where the signal is created, whatever onError is', (_what, value, kind) => {
      const options = { eval: { caseInsensitive: value } };

      for (const onError of POLICIES) {
        const sync = () => TestBed.runInInjectionContext(() => createEvalSignal('count', source(), { ...options, onError }));
        const promised = () =>
          TestBed.runInInjectionContext(() => createEvalSignalAsync('count', source(), { ...options, onError }));

        expect(sync).toThrow(MESSAGE(kind));
        expect(sync).toThrow(TypeError);
        expect(promised).toThrow(MESSAGE(kind));
        expect(promised).toThrow(TypeError);
      }
    });

    it.each([undefined, false, true])('should take %p', (value) => {
      const read = TestBed.runInInjectionContext(() =>
        createEvalSignal('count', source(), { eval: { caseInsensitive: value } }));

      expect(read()).toBe(1);
    });
  });

  it.each(VALUES)('should refuse %s in createSignalContext', (_what, value, kind) => {
    expect(() => createSignalContext({ count: signal(1) }, { caseInsensitive: value })).toThrow(MESSAGE(kind));
  });

  it('should refuse it through the service', () => {
    const service = TestBed.inject(EvalSignalService);

    expect(() => service.create('count', { count: signal(1) }, { eval: { caseInsensitive: 'false' } }))
      .toThrow(MESSAGE('string'));
  });

  it('should meet onError once the options object is written to after the signal is created', () => {
    const options: Record<string, unknown> = {};
    const seen: unknown[] = [];
    const count = signal(1);
    const read = TestBed.runInInjectionContext(() =>
      createEvalSignal('count', { count }, { eval: options, onError: (error) => seen.push(error) }));

    expect(read()).toBe(1);

    options['caseInsensitive'] = 1;
    count.set(2);

    expect(read()).toBe(1); // what `push` returned
    expect(seen).toEqual([new TypeError(MESSAGE('number'))]);
    expect(seen[0]).toBeInstanceOf(TypeError);
  });

  it('should keep the spelling a caller\'s Registry holds, once the object its options came from says false', () => {
    const given = { caseInsensitive: true };
    const registry = Registry.fromObject<string, unknown>({ count: 1 }, given);
    given.caseInsensitive = false;
    const context = new EvalContext(registry as Registry<unknown, unknown>, { caseInsensitive: true });

    const read = TestBed.runInInjectionContext(() =>
      createEvalSignal('COUNT', context, { eval: { caseInsensitive: true }, trackDependencies: true }));

    expect(read()).toBe(1);
    expect([...read.dependencies]).toEqual(['count']);
  });
});
