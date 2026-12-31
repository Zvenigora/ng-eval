import { TestBed } from '@angular/core/testing';
import { CompilerService, EvalService } from '../../../actual/services';
import { EvalContext, EvalOptions, EvalResult, EvalScope, EvalScopeOptions, EvalState } from '../eval';
import { Registry } from './registry';
import { fromContext } from './context';

/**
 * `caseInsensitive` is a boolean, and a `Registry`'s options are fixed when it
 * is built (`docs/backlog-retired.md` A73). Until then a value that is not a
 * boolean was read as on in some places and as off in others, and a write's
 * spelling followed `options` that no longer said how the registry resolves.
 */
describe('the option caseInsensitive (A73)', () => {

  const CI = { caseInsensitive: true };

  const MESSAGE = (kind: string): string => `The option caseInsensitive must be a boolean, not ${kind}.`;

  /** Each place that takes the option, as a caller reaches it. */
  const PLACES: [string, (options?: EvalOptions) => unknown][] = [
    ['new Registry', (options) => new Registry([['count', 1]], options)],
    ['Registry.fromObject', (options) => Registry.fromObject({ count: 1 }, options)],
    ['fromContext, no context', (options) => fromContext(undefined, options)],
    ['fromContext, a record', (options) => fromContext({ count: 1 }, options)],
    ['fromContext, a Registry', (options) => fromContext(new Registry<unknown, unknown>(), options)],
    ['new EvalContext', (options) => new EvalContext({ count: 1 }, options as EvalOptions)],
    ['EvalContext.fromContext, no context', (options) => EvalContext.fromContext(undefined, options)],
    ['EvalContext.fromContext, a record', (options) => EvalContext.fromContext({ count: 1 }, options)],
    ['EvalContext.fromContext, an EvalContext', (options) => EvalContext.fromContext(new EvalContext({}, {}), options)],
    ['EvalContext.push', (options) => new EvalContext({}, {}).push({ count: 1 }, options)],
    ['new EvalScope', (options) => new EvalScope({ count: 1 }, options as EvalScopeOptions)],
    ['EvalScope.fromObject', (options) => EvalScope.fromObject({ count: 1 }, options as EvalScopeOptions)],
    ['new EvalState', (options) => {
      const context = new EvalContext({}, {});
      return new EvalState(context, new EvalResult(context), options);
    }],
    ['EvalState.fromContext, a record', (options) => EvalState.fromContext({ count: 1 }, options)],
    ['EvalState.fromContext, an EvalContext', (options) => EvalState.fromContext(new EvalContext({}, {}), options)],
    ['EvalService.createState', (options) => TestBed.inject(EvalService).createState({ count: 1 }, options)],
    ['EvalService.simpleEval, a record', (options) => TestBed.inject(EvalService).simpleEval('count', { count: 1 }, options)],
    ['EvalService.simpleEval, an EvalContext', (options) =>
      TestBed.inject(EvalService).simpleEval('count', new EvalContext({ count: 1 }, {}), options)],
    ['EvalService.simpleEvalAsync', (options) => TestBed.inject(EvalService).simpleEvalAsync('count', { count: 1 }, options)],
    ['CompilerService.simpleCall', (options) => {
      const compiler = TestBed.inject(CompilerService);
      return compiler.simpleCall(compiler.compile('count'), { count: 1 }, options);
    }],
  ];

  describe.each(PLACES)('%s', (_place, take) => {

    it.each<[string, unknown, string]>([
      ['null', null, 'null'],
      ['0', 0, 'number'],
      ['1', 1, 'number'],
      ['an empty string', '', 'string'],
      ["'true'", 'true', 'string'],
      ["'false'", 'false', 'string'],
      ['an object', {}, 'object'],
    ])('should refuse %s with a TypeError', (_what, value, kind) => {
      const refused = () => take({ caseInsensitive: value });

      expect(refused).toThrow(TypeError);
      expect(refused).toThrow(MESSAGE(kind));
    });

    it.each<[string, EvalOptions | undefined]>([
      ['true', { caseInsensitive: true }],
      ['false', { caseInsensitive: false }],
      ['undefined', { caseInsensitive: undefined }],
      ['no such key', {}],
      ['no options', undefined],
    ])('should take %s', (_what, options) => {
      expect(() => take(options)).not.toThrow();
    });
  });

  it('should reject the promise of CompilerService.simpleCallAsync, an async method, and take a boolean', async () => {
    const compiler = TestBed.inject(CompilerService);
    const run = (options: EvalOptions) =>
      compiler.simpleCallAsync(compiler.compileAsync('COUNT'), { count: 1 }, options);

    await expect(run({ caseInsensitive: 'false' })).rejects.toThrow(MESSAGE('string'));
    await expect(run({ caseInsensitive: 'false' })).rejects.toBeInstanceOf(TypeError);
    await expect(run(CI)).resolves.toBe(1);
  });

  describe("a Registry's options", () => {

    const held = (registry: Registry<string, unknown>): unknown[] => [...registry.entries];

    it('should be a frozen copy of those given, with caseInsensitive a boolean', () => {
      const given = { caseInsensitive: true, trackTime: false };
      const registry = Registry.fromObject({ count: 1 }, given);

      expect(registry.options).toEqual(given);
      expect(registry.options).not.toBe(given);
      expect(Object.isFrozen(registry.options)).toBe(true);
      expect(Object.isFrozen(given)).toBe(false);
      expect(new Registry(null, {}).options).toEqual({ caseInsensitive: false });
      expect(new Registry(null, { caseInsensitive: undefined }).options).toEqual({ caseInsensitive: false });
      expect(new Registry().options).toEqual({ caseInsensitive: false });
    });

    it('should throw for an assignment, and keep the mode', () => {
      const registry = Registry.fromObject<string, unknown>({ count: 1 }, CI);

      expect(() => {
        (registry as { options: unknown }).options = {};
      }).toThrow(TypeError);
      expect(registry.options).toEqual({ caseInsensitive: true });
      expect(registry.get('COUNT')).toBe(1);
    });

    // Each was `COUNT` where the caller's object had been set to false.
    it.each<[string, unknown]>([
      ['COUNT = 5', 5],
      ['this.COUNT = 5', 5],
      ['COUNT++', 2],
      ['COUNT += 1', 2],
    ])('should keep the stored spelling through %s, once the object given says false', (expression, value) => {
      const given = { caseInsensitive: true };
      const registry = Registry.fromObject<string, unknown>({ count: 1 }, given);
      given.caseInsensitive = false;

      TestBed.inject(EvalService).simpleEval(expression, registry as Registry<unknown, unknown>, CI);

      expect(held(registry)).toEqual([['count', value]]);
      expect(EvalContext.fromContext(registry as Registry<unknown, unknown>, CI).getKey('COUNT')).toBe('count');
    });

    it('should keep undefined read-only in every spelling, once the object given says false', () => {
      const given = { caseInsensitive: true };
      const registry = Registry.fromObject<string, unknown>({}, given);
      given.caseInsensitive = false;

      expect(() => TestBed.inject(EvalService).simpleEval('UNDEFINED = 1', registry as Registry<unknown, unknown>))
        .toThrow('Assignment to read-only name "UNDEFINED".');
      expect(held(registry)).toEqual([]);
    });

    it('should stay case-sensitive once the object given says true', () => {
      const given = { caseInsensitive: false };
      const registry = Registry.fromObject<string, unknown>({ count: 1 }, given);
      given.caseInsensitive = true;

      expect(registry.get('COUNT')).toBeUndefined();
      expect(TestBed.inject(EvalService).simpleEval('UNDEFINED = 1; undefined', registry as Registry<unknown, unknown>))
        .toBeUndefined();
    });
  });
});
