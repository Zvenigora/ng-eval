import {
  ApplicationRef,
  Component,
  EnvironmentInjector,
  Injector,
  type Signal,
  type WritableSignal,
  computed,
  createEnvironmentInjector,
  effect,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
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
 * returns, and what the engine does as its signals change, the Phase 15 plan's
 * steps 2 and 3. `TestBed.tick()` runs Angular's effects.
 */

const sink = (): void => undefined;
const total: Signal<number> = signal(1);
const PORTS = { signals: { total }, sink };

/** Creates an engine in the test's injection context. */
const made = (options: SignalRuleEngineOptions) =>
  TestBed.runInInjectionContext(() => createSignalRuleEngine(options));

/** Options of a shape the type refuses, past the compiler. */
const create = (options: unknown) => made(options as SignalRuleEngineOptions);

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
  const engine = made({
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
  it('returns a frozen engine with load, emit, init and destroy, from signals and sink alone', () => {
    const engine = made(PORTS);
    expect(Object.entries(engine).map(([key, value]) => [key, typeof value])).toEqual([
      ['load', 'function'],
      ['emit', 'function'],
      ['init', 'function'],
      ['destroy', 'function'],
    ]);
    expect(Object.isFrozen(engine)).toBe(true);
  });

  it('accepts every option it defines, and reads an own field whose value is undefined as absent', () => {
    expect(() =>
      made({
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
        injector: TestBed.inject(Injector),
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

  it('throws a TypeError for an injector whose get gives no DestroyRef', () => {
    for (const [injector, shape] of [[new Map(), 'undefined'], [{ get: () => ({}) }, 'a plain object']]) {
      refuses(
        { ...PORTS, injector },
        `createSignalRuleEngine's option injector is an Angular injector, whose get method gives a DestroyRef: ` +
          `this one's gives ${shape}.`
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
      const { engine, logs: taken } = recorded({ total });
      loaded(engine, [firing('r', ['log(total)'])]);
      engine.emit('save');
      return taken;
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
    const own = run((options) => made({ ...options, signals: { count: signal(5) } }));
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

/** A rule that runs when `keys` match the names of the signals that changed. */
const onChange = (id: string, keys: unknown, items: readonly string[]) =>
  firing(id, items, { triggers: [{ event: 'valueChanged', match: { keys } }] });

/** A report as its event, its depth and its outcome: `valueChanged[a,b]@0 committed`. */
const line = ({ event, depth, outcome }: RuleEngineReport): string => {
  const keys = (event?.payload as { keys?: readonly string[] } | undefined)?.keys;
  return `${event?.name ?? 'init()'}${keys === undefined ? '' : `[${keys}]`}@${depth} ${outcome}`;
};

/** `recorded`, with each report's `line` in `events`, before `onRun` is called. */
const watched = (
  signals: SignalRuleEngineOptions['signals'],
  { onRun, ...options }: Partial<SignalRuleEngineOptions> = {},
  put?: (value: unknown) => void
) => {
  const events: string[] = [];
  const all = recorded(
    signals,
    {
      ...options,
      onRun: (report) => {
        events.push(line(report));
        onRun?.(report);
      },
    },
    put
  );
  return { ...all, events };
};

/** Adds one to `count`, `most` times: a chain the loop guard does not end ends there. */
const bump = (count: WritableSignal<number>, most = 60): (() => void) => {
  let left = most;
  return () => {
    if (left-- > 0) {
      count.update((n) => n + 1);
    }
  };
};

/** The events of a chain on `a` that `maxDepth` 3 ends. */
const REFUSED_AT_3 = (outcome: string) => [
  `valueChanged[a]@0 ${outcome}`,
  `valueChanged[a]@1 ${outcome}`,
  `valueChanged[a]@2 ${outcome}`,
  'valueChanged[a]@3 none',
];

describe('createSignalRuleEngine: the event of a change (D2, D6, D7, R4)', () => {
  it('emits nothing for the values the signals have as it is created', () => {
    const { events } = watched({ a: signal(1) });
    TestBed.tick();
    expect(events).toEqual([]);
  });

  it('emits one event for the signals changed since the last look, in the order of the record', () => {
    const [a, b, c] = [signal(1), signal(1), signal(1)];
    const { engine, logs, events } = watched({ a, b, c });
    loaded(engine, [onChange('r', ['a'], ['log(a, b, c, event.payload.keys)'])]);
    c.set(2);
    a.set(2);
    a.set(3);
    expect(events).toEqual([]);
    TestBed.tick();
    expect(events).toEqual(['valueChanged[a,c]@0 committed']);
    expect(logs).toEqual([[3, 1, 2, ['a', 'c']]]);
    b.set(2);
    TestBed.tick();
    expect(events.slice(1)).toEqual(['valueChanged[b]@0 none']);
    TestBed.tick();
    expect(events).toHaveLength(2);
  });

  it('gives a frozen payload of frozen keys, and nothing else', () => {
    const a = signal(1);
    const payloads: unknown[] = [];
    watched({ a }, { onRun: ({ event }) => payloads.push(event?.payload) });
    a.set(2);
    TestBed.tick();
    const [payload] = payloads as { keys: unknown }[];
    expect(payload).toEqual({ keys: ['a'] });
    expect([Object.isFrozen(payload), Object.isFrozen(payload.keys)]).toEqual([true, true]);
  });

  it("runs a rule whose trigger's match lists a changed signal, or that has none, and no other rule", () => {
    const [a, b] = [signal(1), signal(1)];
    const { engine, logs } = watched({ a, b });
    loaded(engine, [
      onChange('a', ['a'], ['log("a")']),
      onChange('b', ['b'], ['log("b")']),
      onChange('either', ['a', 'b'], ['log("either")']),
      onChange('string', 'a', ['log("string")']),
      firing('any', ['log("any")'], { triggers: [{ event: 'valueChanged' }] }),
    ]);
    a.set(2);
    TestBed.tick();
    expect(logs).toEqual([['a'], ['either'], ['any']]);
    b.set(2);
    a.set(3);
    TestBed.tick();
    expect(logs.slice(3)).toEqual([['a'], ['b'], ['either'], ['any']]);
  });

  it('compares by Object.is: set back, changed in place and NaN again are no change, and -0 after 0 is one', () => {
    const a = signal(1);
    const list = signal([1], { equal: () => false });
    const n = signal(NaN, { equal: () => false });
    const zero = signal(0, { equal: () => false });
    const { events } = watched({ a, list, n, zero });
    a.set(2);
    a.set(1);
    list.update((held) => {
      held.push(2);
      return held;
    });
    n.set(NaN);
    TestBed.tick();
    expect(events).toEqual([]);
    zero.set(-0);
    TestBed.tick();
    expect(events).toEqual(['valueChanged[zero]@0 none']);
  });

  it('watches a computed, by its value', () => {
    const model = signal({ total: 1, note: '' });
    const { events } = watched({ total: computed(() => model().total) });
    model.set({ total: 1, note: 'x' });
    TestBed.tick();
    expect(events).toEqual([]);
    model.set({ total: 2, note: 'x' });
    TestBed.tick();
    expect(events).toEqual(['valueChanged[total]@0 none']);
  });
});

describe('createSignalRuleEngine: what an event sets (R5, R6)', () => {
  it('ends a rule that sets the signal that triggers it at maxDepth, 16 by default, in one run of the effects', () => {
    const a = signal(0);
    const { engine, events, errors } = watched({ a }, {}, bump(a));
    loaded(engine, [onChange('r', ['a'], ['put(a)'])]);
    a.set(1);
    TestBed.tick();
    expect(events).toHaveLength(17);
    expect(events.slice(15)).toEqual(['valueChanged[a]@15 committed', 'valueChanged[a]@16 none']);
    expect(errors.map(([, { phase, chain }]) => [phase, chain?.length])).toEqual([['loop', 16]]);
    expect(a()).toBe(17);
    TestBed.tick();
    expect(events).toHaveLength(17);
  });

  it('ends it with no onRun as well', () => {
    const a = signal(0);
    const { engine, errors } = recorded({ a }, { maxDepth: 3 }, bump(a));
    loaded(engine, [onChange('r', ['a'], ['put(a)'])]);
    a.set(1);
    TestBed.tick();
    expect(errors.map(([, { phase, chain }]) => [phase, chain?.length])).toEqual([['loop', 3]]);
    expect(a()).toBe(4);
  });

  it('ends an onRun that sets a watched signal at each call, and what it set for the refused event is no event', () => {
    const [a, b] = [signal(0), signal(0)];
    const { events } = watched({ a, b }, { maxDepth: 3, onRun: bump(a) });
    a.set(1);
    TestBed.tick();
    expect(events).toEqual(REFUSED_AT_3('none'));
    TestBed.tick();
    expect(events).toHaveLength(4);
    expect(a()).toBe(5);
  });

  it('ends an onError that does, and a later change is an event', () => {
    const [a, b] = [signal(0), signal(0)];
    const { engine, events } = watched({ a, b }, { maxDepth: 3, onError: bump(a) });
    loaded(engine, [onChange('r', ['a'], ['log(missing.call())'])]);
    a.set(1);
    TestBed.tick();
    expect(events).toEqual(REFUSED_AT_3('none'));
    TestBed.tick();
    expect(events).toHaveLength(4);
    b.set(1);
    TestBed.tick();
    expect(events.slice(4)).toEqual(['valueChanged[b]@0 none']);
  });

  it('refuses an emit an onRun makes for the refused event, and emits nothing for what it set', () => {
    const a = signal(0);
    const set = bump(a);
    const thrownThere: unknown[] = [];
    const { engine, events } = watched(
      { a },
      {
        maxDepth: 1,
        onRun: ({ depth }) => {
          set();
          if (depth === 1) {
            thrownThere.push(thrown(() => engine.emit('save')));
            set();
          }
        },
      }
    );
    a.set(1);
    TestBed.tick();
    TestBed.tick();
    expect(events).toEqual(['valueChanged[a]@0 none', 'valueChanged[a]@1 none']);
    expect(thrownThere.map((error) => error instanceof RangeError)).toEqual([true]);
  });

  it('runs a rule on what another rule set one level deeper, once', () => {
    const [a, b] = [signal(1), signal(0)];
    const { engine, logs, events } = watched({ a, b }, {}, (value) => b.set(value as number));
    loaded(engine, [onChange('sets', ['a'], ['put(a * 10)']), onChange('reads', ['b'], ['log(b)'])]);
    a.set(2);
    TestBed.tick();
    TestBed.tick();
    expect(events).toEqual(['valueChanged[a]@0 committed', 'valueChanged[b]@1 committed']);
    expect(logs).toEqual([[20]]);
  });

  it("emits one event for what a workflow's nodes set, once its run has ended", () => {
    const [a, b, c] = [signal(0), signal(0), signal(0)];
    const set = new Map([['b', bump(b)], ['c', bump(c)]]);
    const put = (value: unknown) => set.get(value as string)?.();
    const { engine, logs, events } = watched({ a, b, c }, { maxDepth: 3 }, put);
    const node = (id: string, items: readonly string[]) => firing(id, items, { triggers: undefined });
    loaded(engine, [
      {
        kind: 'sequence',
        id: 'flow',
        triggers: [{ event: 'valueChanged' }],
        nodes: [node('b', ['put("b")']), node('c', ['put("c")']), node('log', ['log(b, c)'])],
      },
    ]);
    a.set(1);
    TestBed.tick();
    // Two for each event would be fifteen events here, and over a hundred thousand at the default maxDepth.
    expect(events.map((event) => event.split(' ')[0])).toEqual([
      'valueChanged[a]@0',
      'valueChanged[b,c]@1',
      'valueChanged[b,c]@2',
      'valueChanged[b,c]@3',
    ]);
    expect(logs).toEqual([[1, 1], [2, 2], [3, 3]]);
  });

  it("emits an event of its own for what a run of Angular's effects in the sink finds", () => {
    const [a, b, c] = [signal(0), signal(0), signal(0)];
    const { engine, events } = watched({ a, b, c }, {}, () => {
      b.set(1);
      TestBed.inject(ApplicationRef).tick();
      c.set(1);
    });
    loaded(engine, [onChange('r', ['a'], ['put(1)'])]);
    a.set(1);
    engine.emit('save');
    TestBed.tick();
    expect(events).toEqual([
      'valueChanged[a]@0 committed',
      'valueChanged[b]@1 none',
      'valueChanged[c]@1 none',
      'save@0 none',
    ]);
  });

  it('emits an event for what a sink set before it threw, and the batch is failed', () => {
    const [a, b] = [signal(0), signal(0)];
    const { engine, events, errors } = watched({ a, b }, {}, () => {
      b.set(1);
      throw new Error('no sink');
    });
    loaded(engine, [onChange('r', ['a'], ['put(1)'])]);
    a.set(1);
    TestBed.tick();
    expect(events).toEqual(['valueChanged[a]@0 failed', 'valueChanged[b]@1 none']);
    expect(errors.map(([error, { phase }]) => [(error as Error).message, phase])).toEqual([['no sink', 'commit']]);
  });

  it("emits an event caused by the init() call for what a rule's onInit set", () => {
    const a = signal(0);
    const { engine, events } = watched({ a }, {}, (value) => a.set(value as number));
    loaded(engine, [firing('r', [], { onInit: ['put(5)'] })]);
    engine.init();
    TestBed.tick();
    expect(events).toEqual(['init()@0 committed', 'valueChanged[a]@1 none']);
  });

  it('emits an event for what an onRun set before it threw, and its error is thrown by the run of the effects', () => {
    const [a, b] = [signal(0), signal(0)];
    const set = bump(b);
    const { events } = watched(
      { a, b },
      {
        onRun: ({ depth }) => {
          if (depth === 0) {
            set();
            throw new Error('no report');
          }
        },
      }
    );
    a.set(1);
    expect(thrown(() => TestBed.tick()).message).toBe('no report');
    expect(events).toEqual(['valueChanged[a]@0 none', 'valueChanged[b]@1 none']);
    a.set(2);
    expect(thrown(() => TestBed.tick()).message).toBe('no report');
    expect(events.slice(2)).toEqual(['valueChanged[a]@0 none', 'valueChanged[b]@1 none']);
  });
});

describe('createSignalRuleEngine: a signal that throws (R9)', () => {
  it("leaves a batch committed and hides no other signal's change, and Angular hears of the error once", () => {
    const [a, b] = [signal(0), signal(0)];
    const checked = computed(() => {
      if (b() === 1) {
        throw new Error('not one');
      }
      return b();
    });
    const put = (value: unknown) => b.set(value as number);
    const { engine, events, errors } = watched({ a, checked, b }, { facts: () => ({}) }, put);
    loaded(engine, [onChange('r', ['a'], ['put(1)'])]);
    a.set(1);
    expect(thrown(() => TestBed.tick()).message).toBe('not one');
    expect(events).toEqual(['valueChanged[a]@0 committed', 'valueChanged[b]@1 none']);
    expect(errors).toEqual([]);
    expect(() => TestBed.tick()).not.toThrow();
    b.set(0);
    TestBed.tick();
    // Its value is again the one last read.
    expect(events.slice(2)).toEqual(['valueChanged[b]@0 none']);
    b.set(2);
    TestBed.tick();
    expect(events.slice(3)).toEqual(['valueChanged[checked,b]@0 none']);
  });

  it.each(['onRun', 'onError'] as const)(
    "throws from the effect what %s threw in an event the look's event caused, in place of a signal's error",
    (callback) => {
      const [a, b] = [signal(0), signal(0)];
      const checked = computed(() => {
        if (a() === 1) {
          throw new Error('a signal');
        }
        return a();
      });
      const { engine, events } = watched(
        { a, checked, b },
        {
          facts: () => ({}),
          [callback]: (...args: unknown[]) => {
            // Each is handed the event last: in the report, and in the failure's info.
            const { event } = args[args.length - 1] as Pick<RuleEngineReport, 'event'>;
            if ((event?.payload as { keys: readonly string[] }).keys[0] === 'b') {
              throw new Error(callback);
            }
          },
        },
        () => b.set(1)
      );
      loaded(engine, [onChange('sets', ['a'], ['put(1)']), onChange('fails', ['b'], ['log(missing.call())'])]);
      a.set(1);
      expect(thrown(() => TestBed.tick()).message).toBe(callback);
      expect(events).toEqual(['valueChanged[a]@0 committed', 'valueChanged[b]@1 none']);
    }
  );

  it('takes the first value of a signal that threw as the engine was created for a change', () => {
    const ready = signal(false);
    const late = computed(() => {
      if (!ready()) {
        throw new Error('not ready');
      }
      return undefined;
    });
    const { engine, events } = watched({ late });
    expect(thrown(() => TestBed.tick()).message).toBe('not ready');
    engine.emit('save');
    expect(events).toEqual(['save@0 none']);
    ready.set(true);
    TestBed.tick();
    expect(events.slice(1)).toEqual(['valueChanged[late]@0 none']);
  });
});

describe('createSignalRuleEngine: emit and init (D9, R7, R10)', () => {
  it("gives a change its event before the host's, each the start of a chain", () => {
    const a = signal(1);
    const { engine, events } = watched({ a });
    a.set(2);
    engine.emit('save');
    expect(events).toEqual(['valueChanged[a]@0 none', 'save@0 none']);
    TestBed.tick();
    expect(events).toHaveLength(2);
  });

  it('queues both, in that order, for an emit made as the engine runs an event', () => {
    const [a, b] = [signal(1), signal(1)];
    const { engine, events } = watched({ a, b }, {}, () => {
      b.set(2);
      engine.emit('next');
    });
    loaded(engine, [onChange('r', ['a'], ['put(1)'])]);
    a.set(2);
    TestBed.tick();
    expect(events).toEqual(['valueChanged[a]@0 committed', 'valueChanged[b]@1 none', 'next@1 none']);
  });

  it("runs the host's event when an onRun throws for the change's, and throws the first value thrown", () => {
    const a = signal(1);
    const { engine, events } = watched(
      { a },
      {
        onRun: ({ event }) => {
          throw new Error(event?.name);
        },
      }
    );
    a.set(2);
    expect(thrown(() => engine.emit('save')).message).toBe('valueChanged');
    expect(events).toEqual(['valueChanged[a]@0 none', 'save@0 none']);
    expect(thrown(() => engine.emit('save')).message).toBe('save');
  });

  it('gives a change before init() its event after it, caused by the call', () => {
    const a = signal(1);
    const { engine, logs, events } = watched({ a });
    loaded(engine, [firing('r', [], { onInit: ['log(a)'] })]);
    a.set(2);
    engine.init();
    expect(events).toEqual(['init()@0 committed', 'valueChanged[a]@1 none']);
    expect(logs).toEqual([[2]]);
  });

  it("does not subscribe an effect of the host's that calls emit, or init, to what the engine reads", () => {
    const [a, rate, asked] = [signal(1), signal(1), signal(0)];
    const { engine, logs } = watched({ a }, { facts: () => ({ rate: rate() }) });
    loaded(engine, [firing('r', ['log("save", rate)'], { onInit: ['log("init", rate)'] })]);
    TestBed.runInInjectionContext(() => {
      effect(() => {
        asked();
        engine.emit('save');
      });
      effect(() => {
        asked();
        engine.init();
      });
    });
    TestBed.tick();
    expect(logs).toEqual([['save', 1], ['init', 1]]);
    rate.set(2);
    a.set(2);
    TestBed.tick();
    expect(logs).toHaveLength(2);
    asked.set(1);
    TestBed.tick();
    expect(logs.slice(2)).toEqual([['save', 2], ['init', 2]]);
  });
});

describe('createSignalRuleEngine: how long it watches (R3)', () => {
  /** An engine on an injector of its own, with a rule that sets `a` on `save`. */
  const child = () => {
    const a = signal(0);
    const injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    const all = watched({ a }, { injector }, bump(a, 1));
    loaded(all.engine, [firing('r', ['put(a)', 'log(a)'])]);
    return { ...all, a, injector };
  };
  /** Asserts that no change is an event any more, and that the host's events and `init()` still run. */
  const ended = ({ a, engine, events, logs }: ReturnType<typeof child>): void => {
    a.set(5);
    TestBed.tick();
    expect(events).toEqual([]);
    engine.emit('save');
    engine.init();
    TestBed.tick();
    expect(events).toEqual(['save@0 committed', 'init()@0 none']);
    expect(logs).toEqual([[5]]);
    expect(a()).toBe(6);
  };

  it('watches with the injector it is given, outside an injection context', () => {
    const { a, events } = child();
    a.set(5);
    TestBed.tick();
    expect(events).toEqual(['valueChanged[a]@0 none']);
  });

  it('stops at destroy(), and a second call does nothing', () => {
    const all = child();
    all.engine.destroy();
    all.engine.destroy();
    ended(all);
    all.injector.destroy();
  });

  it('stops as the injector is destroyed, and destroy() then does nothing', () => {
    const all = child();
    all.injector.destroy();
    ended(all);
    expect(() => all.engine.destroy()).not.toThrow();
  });

  it("reads its signals no more after destroy(): Angular hears of no signal's error", () => {
    const a = signal(0);
    const checked = computed(() => {
      if (a() === 1) {
        throw new Error('not one');
      }
      return a();
    });
    const { engine } = watched({ checked });
    TestBed.tick();
    engine.destroy();
    a.set(1);
    expect(() => TestBed.tick()).not.toThrow();
  });

  it('stops for the rest of the event when a sink calls destroy()', () => {
    const [a, b] = [signal(0), signal(0)];
    const { engine, events } = watched({ a, b }, {}, () => {
      b.set(1);
      engine.destroy();
    });
    loaded(engine, [onChange('r', ['a'], ['put(1)'])]);
    a.set(1);
    TestBed.tick();
    expect(events).toEqual(['valueChanged[a]@0 committed']);
  });

  it('watches from a component that creates it, until the component is destroyed', () => {
    const a = signal(0);
    const events: string[] = [];
    @Component({ template: '' })
    class Host {
      readonly engine = createSignalRuleEngine({ signals: { a }, sink, onRun: (report) => events.push(line(report)) });
    }
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    a.set(1);
    fixture.detectChanges();
    expect(events).toEqual(['valueChanged[a]@0 none']);
    fixture.destroy();
    a.set(2);
    TestBed.tick();
    fixture.componentInstance.engine.emit('save');
    expect(events.slice(1)).toEqual(['save@0 none']);
  });

  it("lets Angular's own error through: no injection context, inside a computed, a bare injector", () => {
    expect(thrown(() => createSignalRuleEngine(PORTS)).message).toContain(
      'createSignalRuleEngine() can only be used within an injection context'
    );
    const injector = TestBed.inject(Injector);
    const inside = computed(() => createSignalRuleEngine({ ...PORTS, injector }));
    expect(thrown(() => inside()).message).toContain('NG0602');
    const bare = Injector.create({ providers: [] });
    expect(thrown(() => create({ ...PORTS, injector: bare })).message).toContain('NG0201');
  });
});

describe("createSignalRuleEngine: what the loop guard does not bound (the README's Limits)", () => {
  /** A rule that asks the sink to `put`, for a change of `key`. */
  const answers = (key: string) => [onChange('r', [key], ['put(1)'])];

  it('starts a chain for what a promise the sink started sets', async () => {
    const a = signal(0);
    const set = bump(a, 3);
    const { engine, events } = watched({ a }, { maxDepth: 1 }, () => void Promise.resolve().then(set));
    loaded(engine, answers('a'));
    a.set(1);
    for (let flush = 0; flush < 6; flush++) {
      TestBed.tick();
      await Promise.resolve();
    }
    expect(events).toEqual(Array(4).fill('valueChanged[a]@0 committed'));
  });

  it("starts a chain for each write of a host's effect that answers a rule, in one run of the effects", () => {
    const [a, b] = [signal(0), signal(0)];
    const set = bump(a, 40);
    const { engine, events, errors } = watched({ a }, { maxDepth: 3 }, () => b.update((n) => n + 1));
    loaded(engine, answers('a'));
    TestBed.runInInjectionContext(() =>
      effect(() => {
        if (b() > 0) {
          set();
        }
      })
    );
    a.set(1);
    TestBed.tick();
    expect(events).toEqual(Array(41).fill('valueChanged[a]@0 committed'));
    expect(errors).toEqual([]);
  });

  it('starts a chain for each write of a second engine that answers the first, in one run of the effects', () => {
    const [a, b] = [signal(0), signal(0)];
    const set = bump(a, 40);
    const first = watched({ a }, { maxDepth: 3 }, () => b.update((n) => n + 1));
    const second = watched({ b }, { maxDepth: 3 }, set);
    loaded(first.engine, answers('a'));
    loaded(second.engine, answers('b'));
    a.set(1);
    TestBed.tick();
    expect(first.events).toEqual(Array(41).fill('valueChanged[a]@0 committed'));
    expect([...first.errors, ...second.errors]).toEqual([]);
  });

  it("gives each node's change an event when the sink calls emit for each batch, doubling them at each depth", () => {
    const changes = (emits: boolean): number => {
      const [a, b] = [signal(0), signal(0)];
      const set = bump(b, 200);
      const { engine, events } = watched({ a, b }, { maxDepth: 3 }, () => {
        set();
        if (emits) {
          engine.emit('audit');
        }
      });
      const node = (id: string) => firing(id, ['put(1)'], { triggers: undefined });
      loaded(engine, [
        { kind: 'sequence', id: 'flow', triggers: [{ event: 'valueChanged' }], nodes: [node('one'), node('two')] },
      ]);
      a.set(1);
      TestBed.tick();
      return events.filter((event) => event.startsWith('valueChanged')).length;
    };
    expect([changes(false), changes(true)]).toEqual([4, 15]);
  });
});
