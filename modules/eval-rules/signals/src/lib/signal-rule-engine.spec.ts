import { Injector, type Signal, computed, signal } from '@angular/core';
import {
  type RuleEffect,
  type RuleEngine,
  type RuleEngineErrorInfo,
  type RuleEngineOptions,
  type RuleEngineReport,
  createRuleEngine,
} from '@zvenigora/ng-eval-rules';
import { type SignalRuleEngineOptions, createSignalRuleEngine } from './signal-rule-engine';

/**
 * `createSignalRuleEngine`: the options, the default facts and the engine it
 * returns, the Phase 15 plan's D3 to D5, R1, R2 and R8, its step 2's exit
 * criteria. Nothing here watches a signal: that is its step 3.
 */

const sink = (): void => undefined;
const total: Signal<number> = signal(1);
const PORTS = { signals: { total }, sink };

/** Options of a shape the type refuses, past the compiler. */
const create = (options: unknown) => createSignalRuleEngine(options as SignalRuleEngineOptions);

/** What `attempt` threw: its class and its message are each asserted. */
const thrown = (attempt: () => unknown): Error => {
  try {
    attempt();
  } catch (error) {
    return error as Error;
  }
  throw new Error('expected a throw, and nothing was thrown');
};

/** Asserts that `options` are refused with a `TypeError` of this message. */
const refuses = (options: unknown, message: string): void => {
  const error = thrown(() => create(options));
  expect(error).toBeInstanceOf(TypeError);
  expect(error.message).toBe(message);
};

/** A rule triggered by `save` whose one output runs `items`, with `fields` added. */
const firing = (id: string, items: readonly string[], fields: Record<string, unknown> = {}) => ({
  id,
  triggers: [{ event: 'save' }],
  decisions: [{ name: 'd', cases: [{ value: 'go' }] }],
  outputs: [{ on: { decision: 'd', is: 'go' }, items }],
  ...fields,
});

/** Loads `nodes`, and throws with the problems when they do not load. */
const loaded = (engine: RuleEngine, nodes: readonly unknown[]): void => {
  const result = engine.load(nodes);
  if (!result.ok) {
    throw new Error(`expected the nodes to load: ${JSON.stringify(result.problems)}`);
  }
};

/** An engine over `signals` whose sink records the arguments of each `log`, and hands each `put` to `put`. */
const recorded = (
  signals: SignalRuleEngineOptions['signals'],
  options: Partial<SignalRuleEngineOptions> = {},
  put: (value: unknown) => void = () => undefined
) => {
  const logs: (readonly unknown[])[] = [];
  const errors: [unknown, RuleEngineErrorInfo][] = [];
  const engine = createSignalRuleEngine({
    signals,
    sink: (effects: readonly RuleEffect[]) => {
      for (const { name, args } of effects) {
        if (name === 'put') {
          put(args[0]);
        } else {
          logs.push(args);
        }
      }
    },
    effects: { log: {}, put: {} },
    onError: (error, info) => errors.push([error, info]),
    ...options,
  });
  return { engine, logs, errors };
};

describe('createSignalRuleEngine: the options (R1)', () => {
  it('returns a frozen engine with load, emit and init, from signals and sink alone', () => {
    const engine = createSignalRuleEngine(PORTS);
    expect([typeof engine.load, typeof engine.emit, typeof engine.init]).toEqual(['function', 'function', 'function']);
    expect(Object.isFrozen(engine)).toBe(true);
  });

  it('accepts every option it defines, and reads an own field whose value is undefined as absent', () => {
    expect(() =>
      createSignalRuleEngine({
        ...PORTS,
        facts: () => ({}),
        functions: { twice: (n: number) => n * 2 },
        effects: { notify: {} },
        statements: true,
        colonIdentifiers: true,
        maxDepth: 1,
        onConflict: 'error',
        onRun: () => undefined,
        onError: () => undefined,
        injector: Injector.create({ providers: [] }),
      })
    ).not.toThrow();
    expect(() =>
      create({
        ...PORTS,
        facts: undefined,
        functions: undefined,
        effects: undefined,
        statements: undefined,
        colonIdentifiers: undefined,
        maxDepth: undefined,
        onConflict: undefined,
        onRun: undefined,
        onError: undefined,
        injector: undefined,
      })
    ).not.toThrow();
  });

  it('defines every option createRuleEngine defines, as its message for an unknown one lists them', () => {
    const { message } = thrown(() => createRuleEngine({ facts: () => ({}), sink, nope: 1 } as RuleEngineOptions));
    const listed = message.slice(message.indexOf('they are ') + 'they are '.length, -1).split(/, | and /);
    expect(listed).toContain('sink');
    expect(listed).toContain('onError');
    for (const key of listed) {
      expect(() => create({ [key]: undefined, ...PORTS })).not.toThrow();
    }
  });

  it('throws a TypeError for options that are not a plain object, naming the shape', () => {
    const rows: readonly (readonly [unknown, string])[] = [
      [undefined, 'undefined'],
      [null, 'null'],
      [[], 'an array'],
      [5, 'a number'],
      [() => undefined, 'a function'],
      [new (class Options {})(), 'an object that is not plain'],
    ];
    for (const [options, shape] of rows) {
      refuses(
        options,
        'createSignalRuleEngine takes its options as a plain object, { signals, sink, facts?, functions?, effects?, ' +
        `statements?, colonIdentifiers?, maxDepth?, onConflict?, onRun?, onError?, injector? }: this is ${shape}.`
      );
    }
  });

  it('throws a TypeError for an own key it does not define, a symbol or a non-enumerable one included', () => {
    const rest =
      'they are signals, sink, facts, functions, effects, statements, colonIdentifiers, maxDepth, onConflict, ' +
      'onRun, onError, injector.';
    refuses({ ...PORTS, signal: total }, `createSignalRuleEngine's options have no field signal: ${rest}`);
    refuses({ ...PORTS, toString: 1 }, `createSignalRuleEngine's options have no field toString: ${rest}`);
    refuses({ ...PORTS, [Symbol('s')]: 1 }, `createSignalRuleEngine's options have no field Symbol(s): ${rest}`);
    refuses(
      Object.defineProperty({ ...PORTS }, 'hidden', { value: 1, enumerable: false }),
      `createSignalRuleEngine's options have no field hidden: ${rest}`
    );
  });

  it('throws a TypeError for signals that are absent or not a plain object', () => {
    const rows: readonly (readonly [unknown, string])[] = [
      [undefined, 'undefined'],
      [null, 'null'],
      [[total], 'an array'],
      [total, 'a function'],
      [new Map([['total', total]]), 'an object that is not plain'],
    ];
    refuses(
      { sink },
      "createSignalRuleEngine's option signals is a plain object of signals by name, and required: this is undefined."
    );
    for (const [signals, shape] of rows) {
      refuses(
        { signals, sink },
        `createSignalRuleEngine's option signals is a plain object of signals by name, and required: this is ${shape}.`
      );
    }
  });

  it('throws a TypeError for signals that hold no name', () => {
    refuses({ signals: {}, sink }, "createSignalRuleEngine's option signals is empty: it names at least one signal.");
  });

  it('throws a TypeError for a signal named by a symbol, or by a name that is not enumerable, naming it', () => {
    refuses(
      { signals: { total, [Symbol('s')]: total }, sink },
      "createSignalRuleEngine's option signals names a signal by the symbol Symbol(s): a signal's name is a string."
    );
    refuses(
      { signals: Object.defineProperty({ total }, 'hidden', { value: total, enumerable: false }), sink },
      "createSignalRuleEngine's option signals holds hidden as a property that is not enumerable."
    );
  });

  it('throws a TypeError for a value that is not a signal, naming its key and its shape', () => {
    const rows: readonly (readonly [unknown, string])[] = [
      [undefined, 'undefined'],
      [null, 'null'],
      [1, 'a number'],
      [() => 1, 'a function'],
      [{ total }, 'a plain object'],
    ];
    for (const [value, shape] of rows) {
      refuses(
        { signals: { total, other: value }, sink },
        `createSignalRuleEngine's option signals holds other as ${shape}, not a signal.`
      );
    }
  });

  it('throws a TypeError for an injector that is present and has no get method', () => {
    const rows: readonly (readonly [unknown, string])[] = [
      [null, 'null'],
      [1, 'a number'],
      [{}, 'a plain object, with no get method'],
      [{ get: 1 }, 'a plain object, with no get method'],
    ];
    for (const [injector, shape] of rows) {
      refuses(
        { ...PORTS, injector },
        `createSignalRuleEngine's option injector is an Angular injector, an object with a get method: this is ${shape}.`
      );
    }
  });

  it('hands each other option to createRuleEngine, whose own error a wrong one gets', () => {
    const rows: readonly (readonly [string, unknown])[] = [
      ['sink', 1],
      ['facts', null],
      ['functions', []],
      ['effects', { notify: { nope: 1 } }],
      ['statements', 1],
      ['colonIdentifiers', 1],
      ['maxDepth', 0],
      ['onConflict', 'ignore'],
      ['onRun', 1],
      ['onError', 1],
    ];
    for (const [key, value] of rows) {
      const own = thrown(() => createRuleEngine({ facts: () => ({}), sink, [key]: value } as RuleEngineOptions));
      const error = thrown(() => create({ ...PORTS, [key]: value }));
      expect([error.constructor, error.message]).toEqual([own.constructor, own.message]);
    }
  });

  it('reads no option through the prototype: an inherited facts, signals or injector is absent', () => {
    /** Runs `attempt` while `Object.prototype` holds `key`. */
    const inheriting = <T>(key: string, value: unknown, attempt: () => T): T => {
      // Writable, since the specs compile to ES2016, where an object spread is an assignment.
      Object.defineProperty(Object.prototype, key, { value, configurable: true, writable: true });
      try {
        return attempt();
      } finally {
        Reflect.deleteProperty(Object.prototype, key);
      }
    };
    const logs = inheriting('facts', () => ({ total: 'inherited' }), () => {
      const made = recorded({ total });
      loaded(made.engine, [firing('r', ['log(total)'])]);
      made.engine.emit('save');
      return made.logs;
    });
    expect(logs).toEqual([[1]]);
    const error = inheriting('signals', { total }, () => thrown(() => create({ sink })));
    expect(error.message).toBe(
      "createSignalRuleEngine's option signals is a plain object of signals by name, and required: this is undefined."
    );
    expect(() => inheriting('injector', 1, () => create(PORTS))).not.toThrow();
  });

  it('hands on an option that is not enumerable', () => {
    const batches: (readonly RuleEffect[])[] = [];
    const engine = create(
      Object.defineProperty({ signals: { total }, effects: { log: {} } }, 'sink', {
        value: (effects: readonly RuleEffect[]) => batches.push(effects),
        enumerable: false,
      })
    );
    loaded(engine, [firing('r', ['log(total)'])]);
    engine.emit('save');
    expect(batches.map((batch) => batch.map(({ args }) => args))).toEqual([[[1]]]);
  });

  it('reads each option and each signal of the record once, as it is created', () => {
    const reads: string[] = [];
    const once = (values: Record<string, unknown>) =>
      Object.defineProperties(
        {},
        Object.fromEntries(
          Object.entries(values).map(([key, value]) => [
            key,
            {
              enumerable: true,
              get: () => {
                reads.push(key);
                return value;
              },
            },
          ])
        )
      );
    const engine = create(once({ signals: once({ total }), sink, effects: { log: {} } }));
    loaded(engine, [firing('r', ['log(total)'])]);
    engine.emit('save');
    expect(reads.sort()).toEqual(['effects', 'signals', 'sink', 'total']);
  });
});

describe('createSignalRuleEngine: the default facts (D5, R8)', () => {
  it("gives a rule each signal's value by name, a computed's included", () => {
    const count = signal(3);
    const order = { id: 7 };
    const { engine, logs } = recorded({ count, twice: computed(() => count() * 2), order: signal(order) });
    loaded(engine, [firing('r', ['log(count, twice, order)'])]);
    engine.emit('save');
    expect(logs).toEqual([[3, 6, order]]);
    expect(logs[0][2]).toBe(order);
  });

  it('gives a signal named with a colon to a rule under colonIdentifiers', () => {
    const { engine, logs } = recorded({ 'order:total': signal(4) }, { colonIdentifiers: true });
    loaded(engine, [firing('r', ['log(order:total)'])]);
    engine.emit('save');
    expect(logs).toEqual([[4]]);
  });

  it('holds each value as an own property, one named __proto__ included', () => {
    const signals = JSON.parse('{ "__proto__": null }');
    Object.defineProperty(signals, '__proto__', { value: signal(1), enumerable: true });
    const { engine, logs } = recorded(signals);
    loaded(engine, [firing('r', ['log("matched")'], { filter: { match: JSON.parse('{ "__proto__": 1 }') } })]);
    engine.emit('save');
    expect(logs).toEqual([['matched']]);
  });

  it('reads the signals again at each call of the facts: for each event, and for an init() call', () => {
    const count = signal(1);
    const { engine, logs } = recorded({ count });
    loaded(engine, [firing('r', ['log(count)'], { onInit: ['log("init", count)'] })]);
    engine.emit('save');
    count.set(2);
    engine.emit('save');
    count.set(3);
    engine.init();
    expect(logs).toEqual([[1], [2], ['init', 3]]);
  });

  it('gives a new object at each call: a function an event made reads the values of its own', () => {
    const count = signal(1);
    const { engine, logs } = recorded({ count });
    loaded(engine, [firing('r', ['log(() => count)'])]);
    engine.emit('save');
    count.set(2);
    engine.emit('save');
    expect(logs.map(([read]) => (read as () => unknown)())).toEqual([1, 2]);
  });

  it("gives a workflow's second node what the sink wrote for its first", () => {
    const count = signal(1);
    const { engine, logs } = recorded({ count }, {}, (value) => count.set(value as number));
    const node = (id: string, items: readonly string[]) => firing(id, items, { triggers: undefined });
    loaded(engine, [
      {
        kind: 'sequence',
        id: 'flow',
        triggers: [{ event: 'save' }],
        nodes: [node('first', ['put(count + 10)']), node('second', ['log(count)'])],
      },
    ]);
    engine.emit('save');
    expect(logs).toEqual([[11]]);
  });

  it("keeps the record it read at creation: a name added, replaced or deleted later changes nothing", () => {
    const signals: Record<string, Signal<unknown>> = { a: signal('a'), b: signal('b') };
    const { engine, logs } = recorded(signals);
    signals['added'] = signal('added');
    signals['a'] = signal('replaced');
    delete signals['b'];
    loaded(engine, [firing('r', ['log(a, b, added)'])]);
    engine.emit('save');
    expect(logs).toEqual([['a', 'b', undefined]]);
  });

  it('is facts that throw when a signal throws as it is read, and the next event reads it again', () => {
    const count = signal(0);
    const checked = computed(() => {
      if (count() === 0) {
        throw new Error('no count');
      }
      return count();
    });
    const { engine, logs, errors } = recorded({ checked });
    loaded(engine, [firing('r', ['log(checked)'])]);
    engine.emit('save');
    expect(logs).toEqual([]);
    expect(errors.map(([error, { phase }]) => [(error as Error).message, phase])).toEqual([['no count', 'facts']]);
    count.set(2);
    engine.emit('save');
    expect(logs).toEqual([[2]]);
  });

  it("is replaced whole by the host's facts: a name in signals is a fact only where they hold it", () => {
    const { engine, logs } = recorded({ count: signal(1), other: signal(2) }, { facts: () => ({ count: 'host' }) });
    loaded(engine, [firing('r', ['log(count, other)'])]);
    engine.emit('save');
    expect(logs).toEqual([['host', undefined]]);
  });
});

describe('createSignalRuleEngine: the engine (R2)', () => {
  it("runs the host's events as an engine of createRuleEngine with the same facts does, and reports the same", () => {
    const rules = [
      firing('ok', ['log(double(count))']),
      firing('bad', ['log(missing.call())'], { onError: ['log(error.phase)'] }),
    ];
    const run = (make: (options: Omit<RuleEngineOptions, 'facts'>) => RuleEngine) => {
      const reports: unknown[] = [];
      const errors: [unknown, RuleEngineErrorInfo][] = [];
      const engine = make({
        sink,
        effects: { log: { key: () => 'one' } },
        functions: { double: (n: number) => n * 2 },
        // A run's trace holds times, so a run is compared by its id and its status.
        onRun: ({ runs, onError, ...report }: RuleEngineReport) =>
          reports.push({
            ...report,
            runs: runs.map(({ id, result }) => [id, result.status]),
            onError: [onError.outcome, onError.effects],
          }),
        onError: (error, info) => errors.push([error, info]),
      });
      loaded(engine, rules);
      engine.emit('save', { by: 'host' });
      return { reports, errors };
    };
    const own = run((options) => createSignalRuleEngine({ ...options, signals: { count: signal(5) } }));
    expect(own.reports).toMatchObject([
      {
        runs: [['ok', 'completed'], ['bad', 'failed']],
        effects: [{ args: [10] }],
        onError: ['committed', [{ args: ['evaluate'] }]],
      },
    ]);
    expect(own.errors.map(([, info]) => [info.phase, info.rule])).toEqual([['evaluate', 'bad']]);
    expect(own).toEqual(run((options) => createRuleEngine({ ...options, facts: () => ({ count: 5 }) })));
  });
});
