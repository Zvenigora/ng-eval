import type { RuleEngineErrorInfo, RuleEngineReport } from './engine-report';
import {
  type AsyncRuleEngine,
  type AsyncRuleEngineOptions,
  type AsyncRuleSinkContext,
  type RuleEngine,
  type RuleEngineOptions,
  createAsyncRuleEngine,
  createRuleEngine,
} from './rule-engine';
import type { RuleEffect } from './rule-result';

// The Phase 16 plan's step 3: the async engine, without cancellation. No row
// waits on a clock: each wait is a promise the row settles, and `flush` lets
// the engine run to its next wait.

interface Deferred {
  readonly promise: Promise<unknown>;
  readonly resolve: (value?: unknown) => void;
  readonly reject: (error: unknown) => void;
}

const deferred = (): Deferred => {
  let resolve!: (value?: unknown) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<unknown>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
};

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** What `attempt` threw at the call. */
const thrown = (attempt: () => unknown): Error => {
  try {
    attempt();
  } catch (error) {
    return error as Error;
  }
  throw new Error('expected a throw, and nothing was thrown');
};

/** A rule with no triggers whose one output records `items`. */
const act = (id: string, items: readonly string[], fields: Record<string, unknown> = {}) => ({
  id,
  decisions: [{ name: 'd', cases: [{ value: 'go' }] }],
  outputs: [{ on: { decision: 'd', is: 'go' }, items }],
  ...fields,
});

/** A rule triggered by `event` that records `log("<id>")`. */
const on = (event: string, id: string = event, fields: Record<string, unknown> = {}) =>
  act(id, [`log("${id}")`], { triggers: [{ event }], ...fields });

const calc = (value: string) => ({ calculations: [{ name: 'x', value }] });

/** A top-level sequence that runs for the event `event`. */
const flow = (event: string, id: string, nodes: readonly unknown[], fields: Record<string, unknown> = {}) => ({
  kind: 'sequence',
  id,
  triggers: [{ event }],
  nodes,
  ...fields,
});

type Sink = (effects: readonly RuleEffect[], context: AsyncRuleSinkContext) => unknown;

/** The first argument of a batch's first effect, which names the rule that gave it. */
const first = (effects: readonly RuleEffect[]) => effects[0].args[0];

/** An async engine that records each batch, report and failure, and, in `log`, their order. */
const setup = (nodes: readonly unknown[], options: Partial<AsyncRuleEngineOptions> = {}) => {
  const log: string[] = [];
  const batches: (readonly RuleEffect[])[] = [];
  const reports: RuleEngineReport[] = [];
  const errors: [unknown, RuleEngineErrorInfo][] = [];
  const { sink, onRun, onError, ...rest } = options;
  const engine = createAsyncRuleEngine({
    facts: () => ({}),
    effects: { log: {} },
    ...rest,
    sink: (effects, context) => {
      batches.push(effects);
      log.push(`sink ${String(first(effects))}`);
      return sink?.(effects, context);
    },
    onRun: (report) => {
      reports.push(report);
      log.push(`run ${report.event?.name ?? 'init'}`);
      return onRun?.(report);
    },
    onError: (error, info) => {
      errors.push([error, info]);
      return onError?.(error, info);
    },
  });
  const result = engine.load(nodes);
  if (!result.ok) {
    throw new Error(`the fixture does not load: ${JSON.stringify(result.problems)}`);
  }
  /** Emits, and logs when the promise resolved, or what it rejected with. */
  const emit = (name: string, payload?: unknown): Promise<void> =>
    engine.emit(name, payload).then(
      () => void log.push(`${name} settled`),
      (error: unknown) => void log.push(`${name} rejected ${String(error)}`)
    );
  const depths = () => reports.map((report) => [report.event?.name ?? 'init', report.depth]);
  return { engine, emit, log, batches, reports, errors, depths };
};

describe('createAsyncRuleEngine: the options and load (D1, R1)', () => {
  const PORTS = { facts: () => ({}), sink: () => undefined };
  const create = (options: unknown): unknown => createAsyncRuleEngine(options as AsyncRuleEngineOptions);

  it('returns a frozen engine whose members are load, emit and init', () => {
    const engine = createAsyncRuleEngine(PORTS);
    expect(Object.keys(engine)).toEqual(['load', 'emit', 'init']);
    expect(Object.isFrozen(engine)).toBe(true);
  });

  it('throws what createRuleEngine throws, by its own name, and defines no asyncCalculations', () => {
    const rows: readonly (readonly [unknown, string])[] = [
      [undefined, 'createAsyncRuleEngine takes its options as a plain object'],
      [{ ...PORTS, asyncCalculations: true }, "createAsyncRuleEngine's options have no field asyncCalculations"],
      [{ ...PORTS, sink: undefined }, "createAsyncRuleEngine's option sink is a function, and required"],
      [{ ...PORTS, maxDepth: 0 }, "createAsyncRuleEngine's option maxDepth is a positive integer: this is 0."],
    ];
    for (const [options, message] of rows) {
      const error = thrown(() => create(options));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toContain(message);
    }
  });

  it("loads a rule with an await, which createRuleEngine's load refuses", () => {
    const functions = { load: () => undefined };
    const nodes = [{ id: 'a', ...calc('await load()') }];
    expect(createAsyncRuleEngine({ ...PORTS, functions }).load(nodes)).toEqual({ ok: true, problems: [] });
    const refused = createRuleEngine({ ...PORTS, functions }).load(nodes);
    expect(refused.ok).toBe(false);
    expect(refused.problems.map(({ code, path }) => [code, path])).toEqual([
      ['async-expression', '[0].calculations[0].value'],
    ]);
  });

  it('refuses an await in another field, and nodes that are not an array', () => {
    const engine = createAsyncRuleEngine({ ...PORTS, functions: { load: () => undefined } });
    const loaded = engine.load([{ id: 'a', filter: { when: 'await load()' } }]);
    expect(loaded.problems.map(({ code, path }) => [code, path])).toEqual([['async-expression', '[0].filter.when']]);
    expect(thrown(() => engine.load('a' as never)).message).toBe(
      'AsyncRuleEngine.load takes the nodes as an array: this is a string.'
    );
  });
});

describe('an async engine that waits for nothing, beside createRuleEngine', () => {
  interface Fixture {
    readonly nodes: readonly unknown[];
    readonly options?: Partial<RuleEngineOptions>;
    /** The events, emitted once each has settled; `undefined` is an `init()` call. */
    readonly events: readonly (readonly [string, unknown?] | undefined)[];
    /** Called by the sink, with the engine's own `emit`. */
    readonly sink?: (effects: readonly RuleEffect[], emit: (name: string) => unknown) => void;
  }

  const boom = new Error('boom');
  const fail = (): never => {
    throw boom;
  };

  const FIXTURES: readonly (readonly [string, Fixture])[] = [
    [
      'rules by their triggers and matches, one skipped, one failed with an onError section',
      {
        nodes: [
          on('save'),
          on('save', 'matched', { triggers: [{ event: 'save', match: { n: 1 } }] }),
          on('save', 'skipped', { filter: { when: 'false' } }),
          on('save', 'failed', { ...calc('fail()'), onError: ['log(error.phase, error.message)'] }),
        ],
        options: { functions: { fail } },
        events: [['save', { n: 1 }], ['save', { n: 2 }], ['other']],
      },
    ],
    [
      'a conflict refused, and a sink that throws, each with an onError section',
      {
        nodes: [
          on('save', 'a', { onError: ['log(error.message)'] }),
          act('b', ['set("k", 1)', 'set("k", 2)'], { triggers: [{ event: 'clash' }], onError: ['log(error.message)'] }),
        ],
        options: { effects: { log: {}, set: { key: (args) => args[0] } }, onConflict: 'error' },
        sink: (effects) => {
          if (first(effects) === 'a') {
            fail();
          }
        },
        events: [['save'], ['clash']],
      },
    ],
    [
      'a sequence with exports and a failing child, and a branch with guards',
      {
        nodes: [
          flow('save', 's', [
            { id: 'one', exports: [{ name: 'n', value: '2' }] },
            [act('two', ['log(run.n)']), { id: 'three', ...calc('fail()') }],
            act('four', ['log("four")']),
          ], { onError: 'continue' }),
          {
            kind: 'branch',
            id: 'b',
            triggers: [{ event: 'save' }],
            cases: [
              { if: 'event.payload === 1', node: act('five', ['log("five")']) },
              { if: 'fail()', node: act('six', ['log("six")']) },
            ],
          },
        ],
        options: { functions: { fail } },
        events: [['save', 1], ['save', 2]],
      },
    ],
    [
      'facts that throw',
      {
        nodes: [on('save'), flow('save', 's', [act('one', ['log("one")'])])],
        options: { facts: fail },
        events: [['save']],
      },
    ],
    [
      'facts that are not a plain object',
      {
        nodes: [on('save'), flow('save', 's', [act('one', ['log("one")'])])],
        options: { facts: () => [] as never },
        events: [['save']],
      },
    ],
    [
      'an init() call, and events the sink causes until the loop guard refuses one',
      {
        nodes: [on('save', 'a', { onInit: ['log("start")'] }), on('again', 'b')],
        options: { maxDepth: 3 },
        sink: (_effects, emit) => {
          emit('again');
        },
        events: [undefined, ['save']],
      },
    ],
  ];

  /** A copy of a report or an info whose trace holds no time. */
  const timeless = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map(timeless);
    }
    if (typeof value !== 'object' || value === null || value instanceof Error) {
      return value;
    }
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, key === 'at' ? 'a time' : timeless(item)])
    );
  };

  /** The options that record into `calls`, in the order the engine makes the calls. */
  const recording = (fixture: Fixture, calls: unknown[], emit: () => (name: string) => unknown): RuleEngineOptions => ({
    facts: () => ({ n: 1 }),
    effects: { log: {} },
    ...fixture.options,
    sink: (effects) => {
      calls.push(['sink', timeless(effects)]);
      fixture.sink?.(effects, emit());
    },
    onRun: (report) => void calls.push(['onRun', timeless(report)]),
    onError: (error, info) => void calls.push(['onError', error, timeless(info)]),
  });

  it.each(FIXTURES)('makes the same calls, with the same reports, for %s', async (_title, fixture) => {
    const sync: unknown[] = [];
    const one: RuleEngine = createRuleEngine(recording(fixture, sync, () => one.emit));
    const waits: unknown[] = [];
    const other: AsyncRuleEngine = createAsyncRuleEngine(recording(fixture, waits, () => other.emit));
    expect(one.load(fixture.nodes).problems).toEqual([]);
    expect(other.load(fixture.nodes).problems).toEqual([]);
    for (const event of fixture.events) {
      if (event === undefined) {
        one.init();
        await other.init();
      } else {
        one.emit(...event);
        await other.emit(...event);
      }
    }
    expect(sync.length).toBeGreaterThan(fixture.events.length);
    expect(waits).toEqual(sync);
  });
});

describe('AsyncRuleEngine.emit: what an event waits for (D5, R5)', () => {
  it('runs the rules one after another, each waited for, then hands the sink one batch', async () => {
    const waits: Record<string, Deferred> = { a: deferred(), b: deferred(), c: deferred() };
    const started: string[] = [];
    const load = (id: string) => {
      started.push(id);
      return waits[id].promise;
    };
    const rule = (id: string) =>
      act(id, ['log(calc.x)'], { triggers: [{ event: 'save' }], ...calc(`await load("${id}")`) });
    const { emit, batches, reports, log } = setup([rule('a'), rule('b'), rule('c')], { functions: { load } });
    const done = emit('save');
    waits['c'].resolve('C');
    await flush();
    expect(started).toEqual(['a']);
    waits['a'].resolve('A');
    await flush();
    expect(started).toEqual(['a', 'b']);
    expect(log).toEqual([]);
    waits['b'].resolve('B');
    await done;
    expect(started).toEqual(['a', 'b', 'c']);
    expect(batches.map((batch) => batch.map((effect) => effect.args))).toEqual([[['A'], ['B'], ['C']]]);
    expect(reports[0].runs.map((run) => run.result.status)).toEqual(['completed', 'completed', 'completed']);
  });

  it("reports an await that rejects as a failed run, phase evaluate, and commits the other rules' effects", async () => {
    const no = new Error('no');
    const { emit, reports, errors, batches } = setup([on('save', 'a', calc('await load()')), on('save', 'b')], {
      functions: { load: () => Promise.reject(no) },
    });
    await emit('save');
    expect(errors).toEqual([[no, { phase: 'evaluate', event: reports[0].event, rule: 'a' }]]);
    expect(batches.map(first)).toEqual(['b']);
    expect(reports[0].outcome).toBe('committed');
  });

  it('calls facts once for its rules, and a rule after a wait reads what the host has changed in them', async () => {
    const wait = deferred();
    const store = { n: 1 };
    const facts = jest.fn(() => store);
    const reads = (id: string, more: Record<string, unknown> = {}) =>
      act(id, ['log(n)'], { triggers: [{ event: 'save' }], ...more });
    const { emit, batches } = setup([reads('a'), reads('b', calc('await load()'))], {
      facts,
      functions: { load: () => wait.promise },
    });
    const done = emit('save');
    store.n = 2;
    wait.resolve();
    await done;
    expect(facts).toHaveBeenCalledTimes(1);
    expect(batches[0].map((effect) => effect.args)).toEqual([[1], [2]]);
  });

  it('waits for a thenable the sink returns, and for no other value', async () => {
    const wait = deferred();
    const values: unknown[] = [7, { then: (yes: () => void) => void wait.promise.then(yes) }];
    const { emit, log, reports } = setup([on('save')], { sink: () => values.shift() });
    await emit('save');
    const second = emit('save');
    await flush();
    expect(log).toEqual(['sink save', 'run save', 'save settled', 'sink save']);
    wait.resolve();
    await second;
    expect(reports.map((report) => report.outcome)).toEqual(['committed', 'committed']);
  });

  it('fails the batch of a sink that rejects, and waits for the batch of its onError sections', async () => {
    const boom = new Error('boom');
    const wait = deferred();
    const sink: Sink = (effects) => (first(effects) === 'a' ? Promise.reject(boom) : wait.promise);
    const { emit, log, reports, errors } = setup(
      [on('save', 'a', { onError: ['log(error.phase, error.message)'] })],
      { sink }
    );
    const done = emit('save');
    await flush();
    expect(log).toEqual(['sink a', 'sink commit']);
    wait.reject('late');
    await done;
    expect(log).toEqual(['sink a', 'sink commit', 'run save', 'save settled']);
    const { event, outcome, error, onError } = reports[0];
    expect([outcome, error]).toEqual(['failed', boom]);
    expect(onError.effects.map((effect) => effect.args)).toEqual([['commit', 'boom']]);
    expect([onError.outcome, onError.error]).toEqual(['failed', 'late']);
    expect(errors).toEqual([
      [boom, { phase: 'commit', event }],
      ['late', { phase: 'onError', event }],
    ]);
  });

  it("reads the facts of a workflow's next node, and of a branch's guard, once the sink has settled", async () => {
    let store: Record<string, unknown> = { n: 0 };
    const sink: Sink = async () => {
      await flush();
      store = { n: (store['n'] as number) + 1 };
    };
    const { emit, batches, reports } = setup(
      [
        flow('save', 's', [
          act('one', ['log(n)'], { exports: [{ name: 'x', value: 'calc.x' }], ...calc('await load()') }),
          act('two', ['log(n, run.x)']),
          { kind: 'branch', id: 'b', cases: [{ if: 'n === 2', node: act('three', ['log(n)']) }] },
        ]),
      ],
      { facts: () => store, functions: { load: () => Promise.resolve('X') }, sink }
    );
    await emit('save');
    expect(batches.map((batch) => batch[0].args)).toEqual([[0], [1, 'X'], [2]]);
    expect(reports[0].workflows?.map((tree) => tree.failed)).toEqual([false]);
  });

  it('ends the part for a facts that returns a promise, phase facts', async () => {
    const { emit, errors, reports, batches } = setup([on('save')], {
      facts: (() => Promise.resolve({})) as never,
    });
    await emit('save');
    expect(batches).toEqual([]);
    expect(errors.map(([error, info]) => [(error as Error).message, info.phase])).toEqual([
      [
        'RuleEngine takes facts that are a plain object, whose prototype is Object.prototype: these are an instance ' +
          `of ${Promise.resolve().constructor.name}.`,
        'facts',
      ],
    ]);
    expect(reports[0].outcome).toBe('none');
  });

  it('does not wait for a promise from onRun or onError (R14)', async () => {
    const never = (): never => new Promise(() => undefined) as never;
    const { emit, log } = setup([on('save', 'a', calc('missing.x()'))], { onRun: never, onError: never });
    await emit('save');
    expect(log).toEqual(['run save', 'save settled']);
  });
});

describe('AsyncRuleEngine: the queue and the promises (R6, R7)', () => {
  it('starts an event before emit returns when it is idle, and again once a promise has settled', async () => {
    const facts = jest.fn(() => ({}));
    const { engine } = setup([on('save')], { facts });
    const done = engine.emit('save');
    expect(facts).toHaveBeenCalledTimes(1);
    await done;
    const again = engine.emit('save');
    expect(facts).toHaveBeenCalledTimes(2);
    await again;
  });

  it('runs an event to its end, its waits included, before the next, and a caused one after those in the queue', async () => {
    const waits: Record<string, Deferred> = { a: deferred(), b: deferred(), a2: deferred() };
    const sink: Sink = async (effects, { emit }) => {
      const id = first(effects) as string;
      await waits[id].promise;
      if (id === 'a') {
        emit('a2');
      }
    };
    const { emit, log } = setup([on('a'), on('b'), on('a2')], { sink });
    const all = Promise.all([emit('a'), emit('b')]);
    await flush();
    expect(log).toEqual(['sink a']);
    waits['a'].resolve();
    await flush();
    expect(log).toEqual(['sink a', 'run a', 'sink b']);
    waits['b'].resolve();
    await flush();
    // The promise of `b` settles at its end, and that of `a` waits for `a2`.
    expect(log.slice(3).sort()).toEqual(['b settled', 'run b', 'sink a2']);
    waits['a2'].resolve();
    await all;
    expect(log.slice(6)).toEqual(['run a2', 'a settled']);
  });

  it('rejects with the first of the values the callbacks threw for the chain', async () => {
    const sink: Sink = async (effects, { emit }) => {
      if (first(effects) === 'a') {
        await flush();
        emit('a2');
      }
    };
    const onRun = (report: RuleEngineReport): void => {
      if (report.event?.name === 'a2') {
        throw 'from a2';
      }
    };
    const onError = (): void => {
      throw 'from onError';
    };
    const { engine, emit, log } = setup([on('a'), on('b'), on('a2', 'a2'), on('a2', 'bad', calc('missing.x()'))], {
      sink,
      onRun,
      onError,
    });
    await Promise.all([emit('a'), emit('b')]);
    expect(log.filter((line) => !/^(sink|run)/.test(line))).toEqual(['b settled', 'a rejected from onError']);
    await expect(engine.emit('b')).resolves.toBeUndefined();
  });

  it("rejects the promise of a chain's first emit, and no other, for an onRun that throws for a caused event", async () => {
    const { emit, log, errors } = setup([on('a'), on('b'), on('a2')], {
      sink: async (effects, context) => {
        if (first(effects) === 'a') {
          await flush();
          context.emit('a2');
        }
      },
      onRun: (report) => {
        if (report.event?.name === 'a2') {
          throw 'from a2';
        }
      },
    });
    await Promise.all([emit('a'), emit('b')]);
    expect(errors).toEqual([]);
    expect(log.filter((line) => !/^(sink|run)/.test(line))).toEqual(['b settled', 'a rejected from a2']);
  });

  it('ends an event with the set it started with, and runs the next with the set loaded since', async () => {
    const wait = deferred();
    const { engine, emit, batches } = setup([on('save', 'a', calc('await load()')), on('save', 'b')], {
      functions: { load: () => wait.promise },
    });
    const done = emit('save');
    expect(engine.load([on('save', 'c')]).ok).toBe(true);
    wait.resolve();
    await done;
    await emit('save');
    expect(batches.map((batch) => batch.map((effect) => effect.args[0]))).toEqual([['a', 'b'], ['c']]);
  });

  it('waits for the sink of an init() call, and reports its rejection, phase init, with no onError section', async () => {
    const wait = deferred();
    const { engine, reports, errors, log } = setup(
      [{ id: 'a', onInit: ['log("start")'], onError: ['log("section")'] }],
      { sink: () => wait.promise }
    );
    const done = engine.init();
    await flush();
    expect(log).toEqual(['sink start']);
    wait.reject('no');
    await expect(done).resolves.toBeUndefined();
    expect(log).toEqual(['sink start', 'run init']);
    expect(errors).toEqual([['no', { phase: 'init' }]]);
    expect([reports[0].outcome, reports[0].error]).toEqual(['failed', 'no']);
  });
});

describe('AsyncRuleEngine: what an event causes, and the loop guard (D2, R8, R9)', () => {
  it('counts the handed emit, and its own made before a call returns, one level deeper, and any other at depth 0', async () => {
    const box: { engine?: AsyncRuleEngine } = {};
    const own = (name: string): void => void box.engine?.emit(name);
    const sink: Sink = async (effects, { emit }) => {
      if (first(effects) === 'save') {
        own('sink before');
        emit('handed before');
        await flush();
        own('sink after');
        emit('handed after');
      }
    };
    const load = async (): Promise<void> => {
      own('function before');
      await flush();
      own('function after');
    };
    const { engine, emit, depths } = setup([on('save', 'save', calc('await load()'))], {
      functions: { load },
      sink,
      onRun: (report) => {
        if (report.event?.name === 'save') {
          own('onRun');
        }
      },
    });
    box.engine = engine;
    await emit('save');
    await flush();
    expect(depths()).toEqual([
      ['save', 0],
      ['function before', 1],
      ['function after', 0],
      ['sink before', 1],
      ['handed before', 1],
      ['sink after', 0],
      ['handed after', 1],
      ['onRun', 1],
    ]);
  });

  it('links a call made wherever the event runs, and none made in the then of a thenable it waits for', async () => {
    const box: { engine?: AsyncRuleEngine } = {};
    const made = new Set<string>();
    const own = (name: string): void => {
      if (!made.has(name)) {
        made.add(name);
        void box.engine?.emit(name);
      }
    };
    /** An object whose getter `key` calls `own` with `name`, then gives `value`. */
    const getter = (key: string, name: string, value: unknown): Record<string, unknown> =>
      Object.defineProperty({}, key, {
        enumerable: true,
        get: () => {
          own(name);
          return value;
        },
      });
    const { engine, emit, depths } = setup(
      [
        act('a', ['log(n)'], { triggers: [{ event: 'save', match: { k: 1 } }] }),
        on('save', 'b', { ...calc('fail()'), onError: ['log(error.message)'] }),
      ],
      {
        facts: () => {
          own('facts');
          return getter('n', 'a getter of the facts', 1);
        },
        effects: {
          log: {
            key: () => {
              own('key');
              return 1;
            },
          },
        },
        functions: {
          fail: () => {
            throw getter('message', 'the message of a thrown value', 'no');
          },
        },
        sink: () =>
          getter('then', 'the then getter', (yes: () => void) => {
            own('then');
            yes();
          }),
        onError: () => own('onError'),
      }
    );
    box.engine = engine;
    await emit('save', getter('k', 'the payload', 1));
    await flush();
    expect(Object.fromEntries(depths())).toEqual({
      save: 0,
      'the payload': 1,
      facts: 1,
      'a getter of the facts': 1,
      key: 1,
      onError: 1,
      'the then getter': 1,
      then: 0,
      'the message of a thrown value': 1,
    });
  });

  it('links an init() call made while the event runs, whose promise is already resolved', async () => {
    const box: { engine?: AsyncRuleEngine } = {};
    const { engine, emit, log, depths } = setup([on('a', 'a', { onInit: ['log("start")'] })], {
      sink: (effects) => {
        if (first(effects) === 'a') {
          void box.engine?.init().then(() => log.push('init resolved'));
          return flush();
        }
        return undefined;
      },
    });
    box.engine = engine;
    await emit('a');
    expect(log).toEqual(['sink a', 'init resolved', 'run a', 'sink start', 'run init', 'a settled']);
    expect(depths()).toEqual([['a', 0], ['init', 1]]);
  });

  it.each(['handed, after an await', 'its own, before one'])('refuses an event at maxDepth, with its chain: %s', async (kind) => {
    const box: { engine?: AsyncRuleEngine } = {};
    const sink = jest.fn<unknown, Parameters<Sink>>(async (_effects, { emit }) => {
      if (kind.startsWith('handed')) {
        await flush();
        emit('save');
      } else {
        void box.engine?.emit('save');
        await flush();
      }
    });
    const { engine, emit, errors, reports } = setup([on('save')], { sink, maxDepth: 3 });
    box.engine = engine;
    await emit('save');
    expect(sink).toHaveBeenCalledTimes(3);
    expect(reports.map((report) => [report.depth, report.outcome])).toEqual([
      [0, 'committed'],
      [1, 'committed'],
      [2, 'committed'],
      [3, 'none'],
    ]);
    const link = { name: 'save', rules: ['save'] };
    expect(errors).toEqual([
      [
        new RangeError('The event "save" was not run: its chain of causes holds 3 events, and maxDepth is 3.'),
        { phase: 'loop', event: reports[3].event, chain: [link, link, link] },
      ],
    ]);
  });

  it('runs unrelated events emitted during the waits of others at depth 0', async () => {
    const wait = deferred();
    const { emit, errors, depths } = setup([on('save')], { sink: () => wait.promise, maxDepth: 2 });
    const all: Promise<void>[] = [];
    for (let index = 0; index < 5; index++) {
      all.push(emit('save'));
      await flush();
    }
    expect(depths()).toEqual([]);
    wait.resolve();
    await Promise.all(all);
    expect(depths()).toEqual(Array.from({ length: 5 }, () => ['save', 0]));
    expect(errors).toEqual([]);
  });

  it('resolves the promise of an emit made before an await at once, so a sink can wait for it', async () => {
    const box: { engine?: AsyncRuleEngine } = {};
    const { engine, emit, log } = setup([on('a'), on('b')], {
      sink: async (effects) => {
        if (first(effects) === 'a') {
          await box.engine?.emit('b');
          log.push('sink a resumed');
        }
      },
    });
    box.engine = engine;
    await emit('a');
    expect(log).toEqual(['sink a', 'sink a resumed', 'run a', 'sink b', 'run b', 'a settled']);
  });

  it('ends a sink that awaits an earlier event, and not one that awaits an emit it makes after an await', async () => {
    const box: { engine?: AsyncRuleEngine } = {};
    const earlier: Promise<void>[] = [];
    const { engine, emit, log } = setup([on('early'), on('late'), on('stuck'), on('b')], {
      sink: async (effects) => {
        await flush();
        if (first(effects) === 'late') {
          await earlier[0];
        } else if (first(effects) === 'stuck') {
          await box.engine?.emit('b');
        }
      },
    });
    box.engine = engine;
    earlier.push(emit('early'));
    await Promise.all([...earlier, emit('late')]);
    expect(log.slice(-2)).toEqual(['run late', 'late settled']);
    log.length = 0;
    void emit('stuck');
    await flush();
    await flush();
    await flush();
    expect(log).toEqual(['sink stuck']);
  });

  it('lets the handed emit queue until its event has ended, its onRun included, and throw from then on', async () => {
    let handed!: AsyncRuleSinkContext;
    const { emit, depths } = setup([on('a')], {
      sink: (_effects, context) => {
        handed ??= context;
      },
      onRun: (report) => {
        if (report.event?.name === 'a') {
          handed.emit('b', 1);
        }
      },
    });
    await emit('a');
    expect(Object.isFrozen(handed)).toBe(true);
    expect(depths()).toEqual([['a', 0], ['b', 1]]);
    const error = thrown(() => handed.emit('c'));
    expect(error).toBeInstanceOf(RangeError);
    expect(error.message).toBe(
      'The emit handed to the sink does not queue the event "c": the event "a", whose sink was handed it, has ended.'
    );
    await flush();
    expect(depths()).toHaveLength(2);
  });

  it('throws at the call for a wrong name and for an argument it does not take, and runs nothing', async () => {
    const calls: Error[] = [];
    const { engine, emit, reports } = setup([on('save')], {
      sink: (_effects, context) => {
        const handed = context.emit as (...args: unknown[]) => void;
        calls.push(thrown(() => handed('')), thrown(() => handed('b', 1, {})));
      },
    });
    const call = engine as unknown as Record<'emit' | 'init', (...args: unknown[]) => unknown>;
    calls.push(thrown(() => call.emit(5)), thrown(() => call.emit('save', 1, {})), thrown(() => call.init({})));
    expect(reports).toEqual([]);
    await emit('save');
    expect(calls.every((error) => error instanceof TypeError)).toBe(true);
    expect(calls.map((error) => error.message)).toEqual([
      "AsyncRuleEngine.emit takes the event's name as a string that is not empty: this is a number.",
      "AsyncRuleEngine.emit takes the event's name and its payload, and nothing more: this is a plain object.",
      'AsyncRuleEngine.init takes no argument: this is a plain object.',
      "The emit handed to the sink takes the event's name as a string that is not empty: this is the empty string.",
      "The emit handed to the sink takes the event's name and its payload, and nothing more: this is a plain object.",
    ]);
    expect(reports).toHaveLength(1);
  });

  it('throws at the call for an emit and an init() from a callback of an event the loop guard refused', async () => {
    const box: { engine?: AsyncRuleEngine } = {};
    const calls: Error[] = [];
    const { engine, emit, depths } = setup([on('save')], {
      maxDepth: 1,
      sink: (_effects, context) => context.emit('save'),
      onRun: (report) => {
        if (report.depth === 1) {
          calls.push(thrown(() => box.engine?.emit('b')), thrown(() => box.engine?.init()));
        }
      },
    });
    box.engine = engine;
    await emit('save');
    expect(calls.map((error) => [error instanceof RangeError, error.message])).toEqual([
      [
        true,
        'AsyncRuleEngine.emit does not queue the event "b": the event "save", whose callback emits it, was refused ' +
          'by the loop guard.',
      ],
      [
        true,
        'AsyncRuleEngine.init does not queue an init() call: the event "save", whose callback calls it, was refused ' +
          'by the loop guard.',
      ],
    ]);
    expect(depths()).toEqual([['save', 0], ['save', 1]]);
  });
});
