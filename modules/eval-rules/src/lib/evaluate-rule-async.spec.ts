import * as vm from 'node:vm';
import { type CompileRuleOptions, type CompiledRule, compileRule } from './compile-rule';
import { evaluateInit, evaluateRule, evaluateRuleAsync } from './evaluate-rule';
import type { RuleResult } from './rule-result';
import { RuleRegistry } from './rule-registry';
import { type RuleTest, runRuleTest, runRuleTestAsync } from './rule-test';

// The Phase 16 plan's step 2: an `await` compiled, and run without an engine.
// No row waits on a clock: each wait is a promise the row settles.

const ASYNC = { functions: ['load', 'next'], effects: { save: {} }, asyncCalculations: true } as const;

const compiled = (rule: unknown, options: CompileRuleOptions = ASYNC): CompiledRule => {
  const result = compileRule(rule, options);
  if (!result.ok) {
    throw new Error(`the fixture does not compile: ${JSON.stringify(result.problems)}`);
  }
  return result.rule;
};

interface Deferred {
  readonly promise: Promise<unknown>;
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: unknown) => void;
}

const deferred = (): Deferred => {
  let resolve!: (value: unknown) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<unknown>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};

/** Lets every microtask, and zone.js's report of an unhandled rejection, run. */
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** `a` waits, `b` reads it, a decision matches, and an effect takes `b`. */
const WAITS = {
  id: 'r',
  calculations: [
    { name: 'a', value: 'await load(id)' },
    { name: 'b', value: 'next(calc.a)' },
  ],
  decisions: [{ name: 'd', cases: [{ value: 'go' }] }],
  outputs: [{ on: { decision: 'd', is: 'go' }, items: ['save(calc.b)'] }],
};

const noop = (): undefined => undefined;

/** One calculation, `a`, `await load()`, over what `load` does. */
const runLoad = (load: () => unknown): Promise<RuleResult> =>
  evaluateRuleAsync(
    compiled({ id: 'r', calculations: [{ name: 'a', value: 'await load()' }], onInit: ['save(1)'] }),
    { facts: {}, functions: { load, next: noop } }
  );

const paths = (result: RuleResult): string[] => result.trace.entries.map((entry) => `${entry.kind} ${entry.path}`);

describe('compileRule and an await (the Phase 16 plan\'s R1)', () => {
  const VALUE = 'calculations[0].value';
  const calc = (value: string): unknown => ({ id: 'r', calculations: [{ name: 'a', value }] });
  const problemsOf = (rule: unknown, options: CompileRuleOptions): string[] =>
    compileRule(rule, options).problems.map((problem) => `${problem.code} ${problem.path}`);

  it.each<readonly [string, unknown, CompileRuleOptions]>([
    ['await load()', calc('await load()'), {}],
    ['(await load())', calc('(await load())'), {}],
    ['await load(order:id) with colonIdentifiers on', calc('await load(order:id)'), { colonIdentifiers: true }],
    ['await load() with statements on', calc('await load()'), { statements: true }],
  ])('takes %s under asyncCalculations, and not without it', (_title, rule, more) => {
    expect(problemsOf(rule, { ...ASYNC, ...more })).toEqual([]);
    expect(problemsOf(rule, { ...ASYNC, ...more, asyncCalculations: false })).toEqual([`async-expression ${VALUE}`]);
    expect(problemsOf(rule, { functions: ['load'], ...more })).toEqual([`async-expression ${VALUE}`]);
  });

  it.each<readonly [string, unknown, string, CompileRuleOptions]>([
    ['an await as an operand', calc('(await load()) + 1'), VALUE, {}],
    ['an await of an await', calc('await await load()'), VALUE, {}],
    ['an await in an argument', calc('await load(await load())'), VALUE, {}],
    ['an await as a last statement after another', calc('let q = 1; await load(q)'), VALUE, { statements: true }],
    ['an await in a when', { id: 'r', calculations: [{ name: 'a', when: 'await load()', value: '1' }] }, 'calculations[0].when', {}],
    [
      'an await in a case\'s if',
      { id: 'r', decisions: [{ name: 'd', cases: [{ if: 'await load()', value: 1 }] }] },
      'decisions[0].cases[0].if',
      {},
    ],
    ['an await in the filter', { id: 'r', filter: { when: 'await load()' } }, 'filter.when', {}],
    ['an await in an effect\'s argument', { id: 'r', onInit: ['save(await load())'] }, 'onInit[0]', {}],
    ['an await in an export', { id: 'r', exports: [{ name: 'x', value: 'await load()' }] }, 'exports[0].value', {}],
    ['an async function', calc('(async () => 1)()'), VALUE, {}],
    ['an async function that is awaited', calc('await (async () => 1)()'), VALUE, {}],
  ])('refuses %s, with the option as without it', (_title, rule, path, more) => {
    expect(problemsOf(rule, { ...ASYNC, ...more })).toEqual([`async-expression ${path}`]);
    expect(problemsOf(rule, { ...ASYNC, ...more, asyncCalculations: false })).toContain(`async-expression ${path}`);
  });

  it('takes the option through a RuleRegistry', () => {
    const text = JSON.stringify(calc('await load()'));
    expect(new RuleRegistry({ compile: ASYNC }).compile(text).ok).toBe(true);
    expect(new RuleRegistry({ compile: { ...ASYNC, asyncCalculations: false } }).compile(text).ok).toBe(false);
  });
});

describe('a synchronous run of a rule with an await (R2)', () => {
  const functions = { load: jest.fn(noop), next: jest.fn(noop) };
  const rule = compiled({ ...WAITS, onInit: ['save(1)'] });

  it('throws from evaluateRule, names the async version, and calls nothing', () => {
    const attempt = (): unknown => evaluateRule(rule, { facts: { id: 1 }, functions });
    expect(attempt).toThrow(TypeError);
    expect(attempt).toThrow(
      'evaluateRule waits for nothing, and a calculation of the rule "r" is an await: evaluateRuleAsync runs it.'
    );
    expect(functions.load).not.toHaveBeenCalled();
    expect(functions.next).not.toHaveBeenCalled();
  });

  it('runs its onInit items by evaluateInit', () => {
    const result = evaluateInit(rule, { facts: { id: 1 }, functions });
    expect(result.status).toBe('completed');
    expect(result.effects).toEqual([{ name: 'save', args: [1] }]);
  });

  it('gives an inactive one its status', () => {
    expect(evaluateRule(compiled({ ...WAITS, active: false }), { facts: {} }).status).toBe('inactive');
  });

  it('throws from runRuleTest, names the async version, and calls nothing', () => {
    const attempt = (): unknown => runRuleTest(rule, { ruleId: 'r', given: { facts: { id: 1 } }, expect: {} }, functions);
    expect(attempt).toThrow(TypeError);
    expect(attempt).toThrow(
      'runRuleTest waits for nothing, and a calculation of the rule "r" is an await: runRuleTestAsync runs it.'
    );
    expect(functions.load).not.toHaveBeenCalled();
  });
});

describe('evaluateRuleAsync (R3 to R5, R15, R16)', () => {
  it('waits, then runs the fields after the await, which read its value', async () => {
    const wait = deferred();
    const load = jest.fn<Promise<unknown>, [number]>(() => wait.promise);
    const next = jest.fn((value: number) => value + 1);
    const pending = evaluateRuleAsync(compiled(WAITS), { facts: { id: 7 }, functions: { load, next } });
    // Started before the call returned, and waiting.
    expect(load.mock.calls).toEqual([[7]]);
    await flush();
    expect(next).not.toHaveBeenCalled();
    wait.resolve(41);
    const result = await pending;
    expect(result.status).toBe('completed');
    expect(result.calc).toEqual({ a: 41, b: 42 });
    expect(result.effects).toEqual([{ name: 'save', args: [42] }]);
    expect('error' in result).toBe(false);
  });

  it.each<readonly [string, () => unknown]>([
    ['a promise', () => Promise.resolve(7)],
    ['a value', () => 7],
    ['a thenable', () => ({ then: (resolve: (value: number) => void): void => resolve(7) })],
    ['a promise of another realm', () => vm.runInNewContext('Promise.resolve(7)')],
  ])('gives the value of %s', async (_title, load) => {
    const result = await runLoad(load);
    expect(result.status).toBe('completed');
    expect(result.calc).toEqual({ a: 7 });
  });

  it('fails the run with what the operand was rejected with, or threw, as it is', async () => {
    const error = new Error('refused');
    const rejected = await runLoad(() => Promise.reject(error));
    expect([rejected.status, rejected.effects]).toEqual(['failed', []]);
    expect(rejected.error).toBe(error);
    expect((await runLoad(() => Promise.reject('a text'))).error).toBe('a text');
    const thrown = await runLoad(() => {
      throw error;
    });
    expect(thrown.error).toBe(error);
    const nothing = await runLoad(() => Promise.reject(undefined));
    expect([nothing.status, 'error' in nothing, nothing.error]).toEqual(['failed', true, undefined]);
  });

  it('gives an object as it is, not a copy, and leaves a promise in it', async () => {
    const inner = Promise.resolve(1);
    const given = { inner };
    expect((await runLoad(() => given)).calc['a']).toBe(given);
    expect((await runLoad(() => Promise.resolve(given))).calc['a']).toBe(given);
    expect(given.inner).toBe(inner);
  });

  it('fails a run whose field gives a Promise with no await, and names the way to wait', async () => {
    const rule = compiled({ id: 'r', calculations: [{ name: 'a', value: 'load()' }] });
    const result = await evaluateRuleAsync(rule, {
      facts: {},
      functions: { load: () => Promise.resolve(1), next: noop },
    });
    expect(result.status).toBe('failed');
    expect((result.error as Error).message).toBe(
      'The field calculations[0].value gave a Promise, and a run waits only for a calculation whose whole value is an ' +
        'await, compiled under asyncCalculations.'
    );
  });

  it.each<readonly [string, unknown]>([
    ['Function', Function],
    ['eval', eval],
  ])('refuses %s in a promise as eval-core refuses it as a result, and keeps it out of calc', async (_title, value) => {
    const inPromise = await runLoad(() => Promise.resolve(value));
    const returned = evaluateRule(compiled({ id: 'r', calculations: [{ name: 'a', value: 'load()' }] }), {
      facts: {},
      functions: { load: () => value, next: noop },
    });
    expect([inPromise.status, returned.status]).toEqual(['failed', 'failed']);
    expect((inPromise.error as Error).message).toBe((returned.error as Error).message);
    expect(inPromise.calc).toEqual({});
  });

  it('awaits nothing where the calculation\'s when is falsy', async () => {
    const load = jest.fn(() => new Promise(noop));
    const rule = compiled({ id: 'r', calculations: [{ name: 'a', when: 'false', value: 'await load()' }] });
    const result = await evaluateRuleAsync(rule, { facts: {}, functions: { load, next: noop } });
    expect([result.status, load.mock.calls.length]).toEqual(['completed', 0]);
    expect(paths(result)).toEqual(['field calculations[0].when', 'skipped calculations[0].value']);
  });

  it('reads the facts\' own object after a wait: a change in place is seen', async () => {
    const wait = deferred();
    const facts = { n: 1 };
    const rule = compiled({
      id: 'r',
      calculations: [
        { name: 'before', value: 'n' },
        { name: 'waited', value: 'await load()' },
        { name: 'after', value: 'n' },
      ],
    });
    const pending = evaluateRuleAsync(rule, { facts, functions: { load: () => wait.promise, next: noop } });
    facts.n = 2;
    wait.resolve(0);
    expect((await pending).calc).toEqual({ before: 1, waited: 0, after: 2 });
  });

  it('keeps two runs of one rule that wait at the same time apart', async () => {
    const waits = [deferred(), deferred()];
    const rule = compiled(WAITS);
    const functions = { load: (id: number) => waits[id].promise, next: (value: string) => `${value}!` };
    const first = evaluateRuleAsync(rule, { facts: { id: 0 }, functions });
    const second = evaluateRuleAsync(rule, { facts: { id: 1 }, functions });
    waits[1].resolve('one');
    expect((await second).calc).toEqual({ a: 'one', b: 'one!' });
    waits[0].resolve('zero');
    expect((await first).calc).toEqual({ a: 'zero', b: 'zero!' });
  });

  it('runs a rule with no await as evaluateRule does, one compiled without the option too', async () => {
    const rule = { id: 'r', calculations: [{ name: 'a', value: 'n + 1' }], exports: [{ name: 'x', value: 'calc.a' }] };
    const plain = compiled(rule, {});
    const input = { facts: { n: 1 } };
    const sync = evaluateRule(plain, input);
    const given = await evaluateRuleAsync(plain, input);
    // Each trace holds times, so its paths are compared.
    expect({ ...given, trace: paths(given) }).toEqual({ ...sync, trace: paths(sync) });
    expect(given.exports).toEqual({ x: 2 });
  });

  it('gives an inactive and a skipped rule their statuses, and runs nothing of them', async () => {
    const load = jest.fn(noop);
    const functions = { load, next: noop };
    const off = await evaluateRuleAsync(compiled({ ...WAITS, active: false }), { facts: null as never });
    expect([off.status, off.trace.entries]).toEqual(['inactive', []]);
    const skipped = await evaluateRuleAsync(compiled({ ...WAITS, filter: { match: { id: 2 } } }), {
      facts: { id: 1 },
      functions,
    });
    expect([skipped.status, load.mock.calls.length]).toEqual(['skipped', 0]);
  });

  it('writes one entry for an awaited field, when its wait has ended, under debug too', async () => {
    for (const debug of [false, true]) {
      const result = await evaluateRuleAsync(compiled({ ...WAITS, debug }), {
        facts: { id: 7 },
        functions: { load: () => Promise.resolve(41), next: (value: number) => value },
      });
      expect(paths(result)).toEqual([
        'field calculations[0].value',
        'field calculations[1].value',
        'matched decisions[0].cases[0]',
        'field outputs[0].items[0]',
      ]);
      const [awaited] = result.trace.entries;
      expect(awaited).toMatchObject({ value: 41, ...(debug ? { namesRead: ['id'] } : {}) });
      expect('error' in awaited).toBe(false);
      expect('namesRead' in awaited).toBe(debug);
      expect(Object.isFrozen(awaited)).toBe(true);
    }
    const error = new Error('refused');
    const failed = await runLoad(() => Promise.reject(error));
    expect(failed.trace.entries).toHaveLength(1);
    expect('value' in failed.trace.entries[0]).toBe(false);
    expect((failed.trace.entries[0] as { error?: unknown }).error).toBe(error);
  });

  it('throws at the call for a rule, an input and options it does not take', () => {
    const rule = compiled(WAITS);
    const input = { facts: { id: 1 }, functions: { load: noop, next: noop } };
    const attempts: readonly (readonly [() => unknown, string])[] = [
      [() => evaluateRuleAsync({ id: 'r' } as never, input), 'evaluateRuleAsync takes a rule compileRule returned'],
      [() => evaluateRuleAsync(rule, { facts: [] as never }), 'evaluateRuleAsync takes facts that are a plain object'],
      [() => evaluateRuleAsync(rule, input, null as never), 'evaluateRuleAsync takes its options as a plain object, { signal? }'],
      // A signal the options inherit is refused, not left unread: a controller has one.
      [
        () => evaluateRuleAsync(rule, input, new AbortController()),
        'evaluateRuleAsync takes its options as a plain object, { signal? }',
      ],
      [
        () => evaluateRuleAsync(rule, input, Object.create({ signal: new AbortController().signal })),
        'evaluateRuleAsync takes its options as a plain object, { signal? }',
      ],
      [
        () => evaluateRuleAsync(rule, input, { timeout: 5 } as never),
        'evaluateRuleAsync\'s options have no field timeout: they take signal.',
      ],
      [
        () => evaluateRuleAsync(rule, input, { signal: null as never }),
        'evaluateRuleAsync\'s option signal is an AbortSignal: this is null.',
      ],
      [
        () => evaluateRuleAsync(rule, input, { signal: new AbortController() as never }),
        'evaluateRuleAsync\'s option signal is an AbortSignal',
      ],
      [
        () => evaluateRuleAsync(compiled({ ...WAITS, active: false }), input, { signal: 1 as never }),
        'evaluateRuleAsync\'s option signal is an AbortSignal',
      ],
    ];
    for (const [attempt, message] of attempts) {
      expect(attempt).toThrow(TypeError);
      expect(attempt).toThrow(message);
    }
    // And what the facts throw as the filter's match reads them, before any wait.
    const facts = Object.defineProperty({}, 'id', {
      enumerable: true,
      get: () => {
        throw new RangeError('unreadable');
      },
    });
    expect(() => evaluateRuleAsync(compiled({ ...WAITS, filter: { match: { id: 1 } } }), { ...input, facts })).toThrow(
      'unreadable'
    );
  });
});

describe('evaluateRuleAsync and its signal (R10 to R12, for one rule)', () => {
  /** A signal by shape, which counts its listeners. */
  const counted = () => {
    const listeners = new Set<() => void>();
    const signal = {
      aborted: false,
      reason: undefined as unknown,
      addEventListener: (_type: string, listener: () => void): void => void listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void): void => void listeners.delete(listener),
    };
    return {
      signal: signal as unknown as AbortSignal,
      listeners,
      /** Aborts, and calls no listener yet: a browser runs microtasks between a timeout's listeners. */
      mark: (reason: unknown): void => {
        signal.aborted = true;
        signal.reason = reason;
      },
      abort: (reason: unknown): void => {
        signal.aborted = true;
        signal.reason = reason;
        for (const listener of [...listeners]) {
          listener();
        }
      },
    };
  };

  const isCancelled = (result: RuleResult, reason: unknown): void => {
    expect(result.status).toBe('cancelled');
    expect(result.error).toBe(reason);
    expect(result.effects).toEqual([]);
    expect(result.exports).toEqual({});
  };

  it('runs nothing under a signal that has aborted, the filter included', async () => {
    const load = jest.fn(noop);
    const controller = new AbortController();
    controller.abort('early');
    const result = await evaluateRuleAsync(
      compiled({ ...WAITS, filter: { when: 'load(0)' } }),
      { facts: { id: 1 }, functions: { load, next: noop } },
      { signal: controller.signal }
    );
    isCancelled(result, 'early');
    expect([load.mock.calls.length, result.trace.entries.length]).toEqual([0, 0]);
  });

  it('ends a wait when the signal aborts, though what it waits for never settles', async () => {
    const next = jest.fn(noop);
    const { signal, listeners, abort } = counted();
    const pending = evaluateRuleAsync(
      compiled(WAITS),
      { facts: { id: 1 }, functions: { load: () => new Promise(noop), next } },
      { signal }
    );
    expect(listeners.size).toBe(1);
    const reason = { why: 'the user left' };
    abort(reason);
    const result = await pending;
    isCancelled(result, reason);
    expect(result.calc).toEqual({});
    expect(next).not.toHaveBeenCalled();
    expect(paths(result)).toEqual(['field calculations[0].value']);
    expect((result.trace.entries[0] as { error?: unknown }).error).toBe(reason);
    expect(listeners.size).toBe(0);
  });

  it('ends the run after a calculation in which a host function aborts, one that is awaited or not', async () => {
    for (const value of ['load()', 'await load()']) {
      const { signal, listeners, abort } = counted();
      const next = jest.fn(noop);
      const rule = compiled({ ...WAITS, calculations: [{ name: 'a', value }, { name: 'b', value: 'next(1)' }] });
      const load = (): number => {
        abort('inside');
        return 5;
      };
      const result = await evaluateRuleAsync(rule, { facts: {}, functions: { load, next } }, { signal });
      isCancelled(result, 'inside');
      expect(next).not.toHaveBeenCalled();
      expect(result.calc).toEqual(value === 'load()' ? { a: 5 } : {});
      expect(listeners.size).toBe(0);
    }
  });

  it("is cancelled where the host's own rejection arrives before the run hears the signal", async () => {
    const wait = deferred();
    const { signal, listeners, mark } = counted();
    const pending = evaluateRuleAsync(
      compiled(WAITS),
      { facts: { id: 1 }, functions: { load: () => wait.promise, next: noop } },
      { signal }
    );
    const hosts = new Error('the host gave up');
    mark('timed out');
    wait.reject(hosts);
    const result = await pending;
    isCancelled(result, 'timed out');
    expect((result.trace.entries[0] as { error?: unknown }).error).toBe(hosts);
    expect(listeners.size).toBe(0);
  });

  it('is cancelled where a host function throws once the signal has aborted, in a field of any kind', async () => {
    const rules: readonly unknown[] = [
      { id: 'r', calculations: [{ name: 'a', value: 'load()' }] },
      { id: 'r', calculations: [{ name: 'a', value: 'await load()' }] },
      { id: 'r', filter: { when: 'load()' } },
      { id: 'r', decisions: [{ name: 'd', cases: [{ if: 'load()', value: 1 }] }] },
    ];
    for (const rule of rules) {
      const { signal, listeners, abort } = counted();
      const load = (): never => {
        abort('inside');
        throw new Error('thrown after');
      };
      const result = await evaluateRuleAsync(compiled(rule), { facts: {}, functions: { load, next: noop } }, { signal });
      isCancelled(result, 'inside');
      expect(listeners.size).toBe(0);
    }
  });

  it("resolves, and leaves no listener, for a promise whose own members throw", async () => {
    const own = (key: 'constructor' | 'then'): Promise<number> =>
      Object.defineProperty(Promise.resolve(1), key, {
        get: () => {
          throw new Error(`no ${key}`);
        },
      });
    for (const key of ['constructor', 'then'] as const) {
      const { signal, listeners } = counted();
      const rule = compiled({ id: 'r', calculations: [{ name: 'a', value: 'await load()' }] });
      const result = await evaluateRuleAsync(rule, { facts: {}, functions: { load: () => own(key), next: noop } }, { signal });
      // JavaScript's `await` reads `constructor`, and not an own `then`; compiled to ES2016, as here, it reads both.
      expect(['completed', 'failed']).toContain(result.status);
      if (key === 'constructor') {
        expect((result.error as Error).message).toBe('no constructor');
      }
      expect(listeners.size).toBe(0);
    }
  });

  it('completes under a signal that does not abort, and leaves no listener after two waits', async () => {
    const { signal, listeners } = counted();
    const rule = compiled({
      id: 'r',
      calculations: [
        { name: 'a', value: 'await load(1)' },
        { name: 'b', value: 'await load(2)' },
      ],
    });
    const load = (value: number): Promise<number> => Promise.resolve(value);
    const result = await evaluateRuleAsync(rule, { facts: {}, functions: { load, next: noop } }, { signal });
    expect([result.status, result.calc]).toEqual(['completed', { a: 1, b: 2 }]);
    expect(listeners.size).toBe(0);
  });

  describe('a rejection after the run was cancelled', () => {
    // Read through zone.js's own hook, as eval-signals' async spec explains
    // (F17); the control keeps the other row from passing for no reason.
    type ZoneGlobal = { __symbol__(name: string): string } & Record<string, unknown>;
    const zone = (globalThis as unknown as { Zone: ZoneGlobal }).Zone;
    const hook = zone.__symbol__('unhandledPromiseRejectionHandler');
    let unhandled: unknown[];
    let previous: unknown;

    beforeEach(() => {
      unhandled = [];
      previous = zone[hook];
      zone[hook] = (error: unknown): void => {
        unhandled.push(error);
      };
    });

    afterEach(() => {
      zone[hook] = previous;
    });

    it('is seen when nothing handles it (the control)', async () => {
      const wait = deferred();
      wait.reject(new Error('late'));
      await flush();
      expect(unhandled).toHaveLength(1);
    });

    it('is not an unhandled one', async () => {
      const wait = deferred();
      const controller = new AbortController();
      const functions = { load: () => wait.promise, next: noop };
      const pending = evaluateRuleAsync(compiled(WAITS), { facts: { id: 1 }, functions }, { signal: controller.signal });
      controller.abort('over');
      expect((await pending).status).toBe('cancelled');
      const early = deferred();
      const aborting = new AbortController();
      const load = (): Promise<unknown> => {
        aborting.abort('over');
        return early.promise;
      };
      const second = evaluateRuleAsync(
        compiled(WAITS),
        { facts: { id: 1 }, functions: { load, next: noop } },
        { signal: aborting.signal }
      );
      expect((await second).status).toBe('cancelled');
      wait.reject(new Error('late'));
      early.reject(new Error('late'));
      await flush();
      expect(unhandled).toEqual([]);
    });
  });
});

describe('runRuleTestAsync (R15)', () => {
  const rule = compiled(WAITS);
  const functions = { load: (id: number) => Promise.resolve(id * 2), next: (value: number) => value + 1 };
  const test = (expected: RuleTest['expect']): RuleTest => ({ ruleId: 'r', given: { facts: { id: 3 } }, expect: expected });

  it('passes a test the awaited run meets', async () => {
    const given = await runRuleTestAsync(
      rule,
      test({ calc: { a: 6 }, labels: { d: 'go' }, effects: [{ name: 'save', args: [7] }], skipped: false }),
      functions
    );
    expect(given.passed).toBe(true);
    expect('difference' in given).toBe(false);
    expect(given.result.calc).toEqual({ a: 6, b: 7 });
  });

  it('gives the first difference, and fails a failed run', async () => {
    const differs = await runRuleTestAsync(rule, test({ calc: { a: 6, b: 8 } }), functions);
    expect(differs.difference).toEqual({
      path: 'calc.b',
      message: 'calc.b is not the value the test expects.',
      expected: 8,
      actual: 7,
    });
    const failed = await runRuleTestAsync(rule, test({}), { ...functions, load: () => Promise.reject(new Error('no')) });
    expect([failed.passed, failed.difference?.path]).toEqual([false, 'status']);
  });

  it('throws at the call for what runRuleTest throws for, by its own name, and rejects with what the comparison throws', async () => {
    expect(() => runRuleTestAsync(rule, { ...test({}), ruleId: 'other' }, functions)).toThrow(
      'runRuleTestAsync takes a test of the rule it is given: the test\'s ruleId is "other", and the rule\'s id is "r".'
    );
    expect(() => runRuleTestAsync(rule, { ...test({}), signal: 1 } as never, functions)).toThrow(
      'runRuleTestAsync\'s test has no field signal'
    );
    const deep: Record<string, unknown> = {};
    deep['self'] = deep;
    const thrown = await runRuleTestAsync(rule, test({ calc: { a: deep } }), {
      load: () => Promise.resolve(deep),
      next: noop,
    }).then(noop, (error: unknown) => error);
    expect(thrown).toBeInstanceOf(RangeError);
    expect((thrown as Error).message).toContain('runRuleTestAsync compares values to a depth of 100');
  });
});
