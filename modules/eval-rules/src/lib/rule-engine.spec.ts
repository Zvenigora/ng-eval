import type { RuleEngineErrorInfo, RuleEngineReport } from './engine-report';
import { compileRule } from './compile-rule';
import { createRuleEngine, type RuleEngine, type RuleEngineOptions } from './rule-engine';
import type { RuleEffect } from './rule-result';

/**
 * `createRuleEngine`, `load`, `emit` and `init`: the Phase 13 plan's § 3.2 to
 * § 3.8, its steps 2 to 6's exit criteria, and R8 through the engine's
 * `effects`; `engine-batch.spec.ts` holds the conflict check's own rows.
 */

const facts = (): Record<string, unknown> => ({});
const sink = (): void => undefined;
const PORTS = { facts, sink };

/** Options of a shape the type refuses, past the compiler. */
const create = (options: unknown) => createRuleEngine(options as RuleEngineOptions);

/** What `attempt` threw: its class and its message are each asserted. */
const thrown = (attempt: () => unknown): Error => {
  try {
    attempt();
  } catch (error) {
    return error as Error;
  }
  throw new Error('expected a throw, and nothing was thrown');
};

/** A rule that compiles with no option. */
const rule = (id: string): Record<string, unknown> => ({ id, calculations: [{ name: 'x', value: '1' }] });

/** A rule whose one problem is `empty-expression` at `calculations[0].value`. */
const broken = (id: string): Record<string, unknown> => ({ id, calculations: [{ name: 'x', value: '' }] });
const EMPTY = 'The expression is empty.';

describe('createRuleEngine: the options (§ 3.2)', () => {
  it('returns a frozen engine whose members are load, emit and init, from facts and sink alone', () => {
    const engine = createRuleEngine(PORTS);
    expect(Object.keys(engine)).toEqual(['load', 'emit', 'init']);
    expect(typeof engine.load).toBe('function');
    expect(typeof engine.emit).toBe('function');
    expect(typeof engine.init).toBe('function');
    expect(Object.isFrozen(engine)).toBe(true);
  });

  it('accepts every option it defines, and reads an own field whose value is undefined as absent', () => {
    expect(() =>
      createRuleEngine({
        ...PORTS,
        functions: { twice: (n: number) => n * 2 },
        effects: { notify: {}, setValue: { key: (args) => args[0] } },
        statements: true,
        colonIdentifiers: true,
        maxDepth: 1,
        onConflict: 'error',
        onRun: () => undefined,
        onError: () => undefined,
      })
    ).not.toThrow();
    expect(() =>
      create({
        ...PORTS,
        functions: undefined,
        effects: undefined,
        statements: undefined,
        colonIdentifiers: undefined,
        maxDepth: undefined,
        onConflict: undefined,
        onRun: undefined,
        onError: undefined,
      })
    ).not.toThrow();
  });

  it('throws a TypeError for options that are not a plain object, naming the shape', () => {
    const rows: readonly (readonly [unknown, string])[] = [
      [undefined, 'undefined'],
      [null, 'null'],
      [[], 'an array'],
      [5, 'a number'],
      [new (class Options {})(), 'an instance of Options'],
    ];
    for (const [options, shape] of rows) {
      const error = thrown(() => create(options));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toBe(
        'createRuleEngine takes its options as a plain object, { facts, sink, functions?, effects?, ' +
        `statements?, colonIdentifiers?, maxDepth?, onConflict?, onRun?, onError? }: this is ${shape}.`
      );
    }
  });

  it('throws a TypeError for an own key it does not define, a symbol or a non-enumerable one included', () => {
    const message = (key: string): string =>
      `createRuleEngine's options have no field ${key}: they are facts, sink, functions, effects, statements, ` +
      'colonIdentifiers, maxDepth, onConflict, onRun and onError.';
    const hidden = Object.defineProperty({ ...PORTS }, 'caseInsensitive', { value: true, enumerable: false });
    const rows: readonly (readonly [unknown, string])[] = [
      [{ ...PORTS, logger: () => undefined }, 'logger'],
      [{ ...PORTS, [Symbol('s')]: 1 }, 'Symbol(s)'],
      [hidden, 'caseInsensitive'],
    ];
    for (const [options, key] of rows) {
      const error = thrown(() => create(options));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toBe(message(key));
    }
  });

  it('throws a TypeError for a facts or a sink that is absent or not a function', () => {
    const rows: readonly (readonly [unknown, string, string])[] = [
      [{ sink }, 'facts', 'undefined'],
      [{ facts }, 'sink', 'undefined'],
      [{ facts: undefined, sink }, 'facts', 'undefined'],
      [{ facts: {}, sink }, 'facts', 'a plain object'],
      [{ facts, sink: null }, 'sink', 'null'],
    ];
    for (const [options, key, shape] of rows) {
      const error = thrown(() => create(options));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toBe(`createRuleEngine's option ${key} is a function, and required: this is ${shape}.`);
    }
  });

  it('throws a TypeError for an onRun or an onError that is present and not a function', () => {
    const rows: readonly (readonly [Record<string, unknown>, string])[] = [
      [{ onRun: 1 }, "createRuleEngine's option onRun is a function: this is a number."],
      [{ onError: null }, "createRuleEngine's option onError is a function: this is null."],
      [{ onError: {} }, "createRuleEngine's option onError is a function: this is a plain object."],
    ];
    for (const [option, message] of rows) {
      const error = thrown(() => create({ ...PORTS, ...option }));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toBe(message);
    }
  });

  it("throws a TypeError for an onConflict that is present and not 'report' or 'error', naming it", () => {
    const rows: readonly (readonly [unknown, string])[] = [
      ['warn', '"warn"'],
      ['Error', '"Error"'],
      [null, 'null'],
      [true, 'a boolean'],
    ];
    for (const [onConflict, shape] of rows) {
      const error = thrown(() => create({ ...PORTS, onConflict }));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toBe(`createRuleEngine's option onConflict is 'report' or 'error': this is ${shape}.`);
    }
  });

  it("reads each declaration's key once, as the engine is created, and keeps what it read", () => {
    let reads = 0;
    const keys: string[] = [];
    const engine = createRuleEngine({
      ...PORTS,
      effects: {
        setValue: {
          get key() {
            reads++;
            return reads === 1
              ? (args: readonly unknown[]) => {
                  keys.push(String(args[0]));
                  return args[0];
                }
              : 'not a function';
          },
        } as unknown as { key: (args: readonly unknown[]) => unknown },
      },
    });
    expect(reads).toBe(1);
    const loaded = engine.load([
      {
        id: 'a',
        triggers: [{ event: 'save' }],
        decisions: [{ name: 'd', cases: [{ value: 'go' }] }],
        outputs: [{ on: { decision: 'd', is: 'go' }, items: ['setValue("f", 1)'] }],
      },
    ]);
    expect(loaded.ok).toBe(true);
    engine.emit('save');
    expect(reads).toBe(1);
    expect(keys).toEqual(['f']);
  });

  it("throws compileRule's message for a declaration's throwing accessor field, and before a later throwing declaration", () => {
    const field = () => ({
      setValue: {
        get foo(): unknown {
          throw new Error('getter foo');
        },
      },
    });
    const later = () => ({
      a: { foo: 1 },
      get b(): unknown {
        throw new Error('getter b');
      },
    });
    for (const effects of [field, later]) {
      const expected = thrown(() => compileRule({ id: 'x' }, { effects: effects() as RuleEngineOptions['effects'] }));
      expect(expected.message).toMatch(/declares "foo"/);
      expect(thrown(() => create({ ...PORTS, effects: effects() })).message).toBe(expected.message);
    }
  });

  it('never calls a key that a declaration only inherits', () => {
    let calls = 0;
    const engine = (() => {
      Reflect.defineProperty(Object.prototype, 'key', {
        value: () => {
          calls++;
          return 'k';
        },
        configurable: true,
        writable: true,
      });
      try {
        return createRuleEngine({ ...PORTS, effects: { setValue: {} } });
      } finally {
        Reflect.deleteProperty(Object.prototype, 'key');
      }
    })();
    const loaded = engine.load([
      {
        id: 'a',
        triggers: [{ event: 'save' }],
        decisions: [{ name: 'd', cases: [{ value: 'go' }] }],
        outputs: [{ on: { decision: 'd', is: 'go' }, items: ['setValue("f", 1)', 'setValue("f", 2)'] }],
      },
    ]);
    expect(loaded.ok).toBe(true);
    engine.emit('save');
    expect(calls).toBe(0);
  });

  it('throws a TypeError for a maxDepth that is present and not a positive integer, naming it', () => {
    const rows: readonly (readonly [unknown, string])[] = [
      [0, '0'],
      [-1, '-1'],
      [1.5, '1.5'],
      [Number.NaN, 'NaN'],
      [Number.POSITIVE_INFINITY, 'Infinity'],
      ['3', 'a string'],
      [null, 'null'],
    ];
    for (const [maxDepth, shape] of rows) {
      const error = thrown(() => create({ ...PORTS, maxDepth }));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toBe(`createRuleEngine's option maxDepth is a positive integer: this is ${shape}.`);
    }
  });

  it('throws a TypeError for the first name in functions or effects that compileRule refuses to declare, with its message (M2)', () => {
    const rows: readonly (readonly [Record<string, unknown>, string])[] = [
      [
        { functions: { calc: () => 1 } },
        'createRuleEngine\'s option functions declares "calc", which compileRule refuses: A function cannot be ' +
        'declared as "calc": calc is a reserved name.',
      ],
      [
        { functions: { twice: () => 2, run: () => 1, calc: () => 1 }, effects: { error: {} } },
        'createRuleEngine\'s option functions declares "run", which compileRule refuses: A function cannot be ' +
        'declared as "run": run is a reserved name.',
      ],
      [
        { functions: { notify: () => 1 }, effects: { setValue: {}, notify: {} } },
        'createRuleEngine\'s option effects declares "notify", which compileRule refuses: "notify" is declared at ' +
        'options.functions[0] too: a name is one function or one effect.',
      ],
    ];
    for (const [option, message] of rows) {
      const error = thrown(() => create({ ...PORTS, ...option }));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toBe(message);
    }
  });

  it('throws a TypeError for functions that are not a plain object, or that name an implementation by a symbol or hold one that is not a function', () => {
    const hidden = Object.defineProperty({}, 'twice', { value: 2, enumerable: false });
    const rows: readonly (readonly [unknown, string])[] = [
      [[], "createRuleEngine's option functions is a plain object of implementations by name: this is an array."],
      [null, "createRuleEngine's option functions is a plain object of implementations by name: this is null."],
      [
        { [Symbol('f')]: () => 1 },
        "createRuleEngine's option functions names an implementation by the symbol Symbol(f): a function's name is " +
        'a string.',
      ],
      [{ twice: 2 }, "createRuleEngine's option functions holds twice as a number, not a function."],
      [hidden, "createRuleEngine's option functions holds twice as a number, not a function."],
    ];
    for (const [functions, message] of rows) {
      const error = thrown(() => create({ ...PORTS, functions }));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toBe(message);
    }
  });

  it('throws what compileRule throws for statements, colonIdentifiers and effects, with its message', () => {
    const rows: readonly (readonly [Record<string, unknown>, ErrorConstructor, string])[] = [
      [{ statements: 'yes' }, TypeError, 'compileRule: the option statements is a boolean'],
      [{ colonIdentifiers: null }, TypeError, 'compileRule: the option colonIdentifiers is a boolean'],
      [{ effects: [] }, TypeError, 'compileRule: the option effects is an object, from each name to its declaration'],
      [
        { effects: { setValue: { key: 1 } } },
        TypeError,
        'compileRule: the effect "setValue" declares key, which is a function of the effect\'s arguments',
      ],
      [
        { effects: { setValue: { kye: () => 1 } } },
        Error,
        'compileRule: the effect "setValue" declares "kye", which this release does not define. ' +
        'An effect\'s declaration is {} or { key }, its key a function.',
      ],
    ];
    for (const [option, type, message] of rows) {
      const error = thrown(() => create({ ...PORTS, ...option }));
      expect(error).toBeInstanceOf(type);
      expect(error.message).toBe(message);
    }
  });
});

describe('RuleEngine.load (§ 3.3, D3)', () => {
  it('loads a set whose rules compile, and returns ok and no problem', () => {
    expect(createRuleEngine(PORTS).load([rule('a'), rule('b')])).toEqual({ ok: true, problems: [] });
  });

  it('loads an empty set', () => {
    expect(createRuleEngine(PORTS).load([])).toEqual({ ok: true, problems: [] });
  });

  it('returns a problem of the third rule with its path prefixed [2], and is not ok', () => {
    expect(createRuleEngine(PORTS).load([rule('a'), rule('b'), broken('c')])).toEqual({
      ok: false,
      problems: [{ code: 'empty-expression', path: '[2].calculations[0].value', message: EMPTY }],
    });
  });

  it("returns every rule's problems in the order of the set, a rule's own problem at its index", () => {
    expect(createRuleEngine(PORTS).load([5, rule('b'), broken('c')]).problems).toEqual([
      { code: 'invalid-field', path: '[0]', message: 'A rule is an object.' },
      { code: 'empty-expression', path: '[2].calculations[0].value', message: EMPTY },
    ]);
  });

  it('gives duplicate-id at [i].id for each rule whose id an earlier rule that compiled has', () => {
    const duplicate = (index: number) => ({
      code: 'duplicate-id',
      path: `[${index}].id`,
      message: 'The id "a" is also the id of the rule at [0]: the nodes of a set, at any depth, have distinct ids.',
    });
    expect(createRuleEngine(PORTS).load([rule('a'), rule('b'), rule('a'), rule('a')])).toEqual({
      ok: false,
      problems: [duplicate(2), duplicate(3)],
    });
  });

  it('compares the id of a rule that compiled with those of the earlier rules that compiled, and no other id', () => {
    expect(createRuleEngine(PORTS).load([broken('a'), rule('a')]).problems).toEqual([
      { code: 'empty-expression', path: '[0].calculations[0].value', message: EMPTY },
    ]);
    expect(createRuleEngine(PORTS).load([rule('a'), broken('a')]).problems).toEqual([
      { code: 'empty-expression', path: '[1].calculations[0].value', message: EMPTY },
    ]);
  });

  it("compiles each rule with the engine's effects, statements and colonIdentifiers", () => {
    const effect = { id: 'r', onInit: ['notify(1)'] };
    expect(createRuleEngine({ ...PORTS, effects: { notify: {} } }).load([effect])).toEqual({ ok: true, problems: [] });
    expect(createRuleEngine(PORTS).load([effect]).problems.map((problem) => [problem.code, problem.path])).toEqual([
      ['invalid-effect-item', '[0].onInit[0]'],
    ]);
    const statements = { id: 'r', calculations: [{ name: 'x', value: 'let a = 1; a' }] };
    expect(createRuleEngine({ ...PORTS, statements: true }).load([statements])).toEqual({ ok: true, problems: [] });
    expect(createRuleEngine(PORTS).load([statements]).problems.map((problem) => problem.code)).toEqual([
      'not-one-expression',
    ]);
    const colon = { id: 'r', calculations: [{ name: 'x', value: 'Q1:1' }] };
    expect(createRuleEngine({ ...PORTS, colonIdentifiers: true }).load([colon])).toEqual({ ok: true, problems: [] });
    expect(createRuleEngine(PORTS).load([colon]).problems.map((problem) => problem.code)).toEqual([
      'not-one-expression',
    ]);
  });

  it('loads a rule whose effect is declared with a function key (R8)', () => {
    const engine = createRuleEngine({ ...PORTS, effects: { setValue: { key: (args) => args[0] } } });
    expect(engine.load([{ id: 'r', onInit: ['setValue("f", 1)'] }])).toEqual({ ok: true, problems: [] });
  });

  it('throws a TypeError for rules that are not an array, naming the shape', () => {
    const engine = createRuleEngine(PORTS);
    const rows: readonly (readonly [unknown, string])[] = [
      [undefined, 'undefined'],
      [null, 'null'],
      [{ length: 1, 0: rule('a') }, 'a plain object'],
      ['a', 'a string'],
    ];
    for (const [rules, shape] of rows) {
      const error = thrown(() => engine.load(rules as readonly unknown[]));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toBe(`RuleEngine.load takes the nodes as an array: this is ${shape}.`);
    }
  });
});

/** A rule triggered by `save` whose one output runs `items`, with `fields` added. */
const firing = (id: string, items: readonly string[], fields: Record<string, unknown> = {}) => ({
  id,
  triggers: [{ event: 'save' }],
  decisions: [{ name: 'd', cases: [{ value: 'go' }] }],
  outputs: [{ on: { decision: 'd', is: 'go' }, items }],
  ...fields,
});

/** An engine whose sink, onRun and onError record what they are handed. */
const recorded = (options: Record<string, unknown> = {}) => {
  const batches: (readonly RuleEffect[])[] = [];
  const reports: RuleEngineReport[] = [];
  const errors: [unknown, RuleEngineErrorInfo][] = [];
  const counts = { facts: 0 };
  const engine = create({
    facts: () => {
      counts.facts++;
      return { total: 5 };
    },
    sink: (effects: readonly RuleEffect[]) => {
      batches.push(effects);
    },
    effects: { notify: {} },
    onRun: (report: RuleEngineReport) => reports.push(report),
    onError: (error: unknown, info: RuleEngineErrorInfo) => errors.push([error, info]),
    ...options,
  });
  return { engine, batches, reports, errors, counts };
};

const names = (batch: readonly RuleEffect[] | undefined) => batch?.map((effect) => effect.args[0]);

describe('RuleEngine.emit (§ 3.4, R4 to R7, R10, D9)', () => {
  it("runs a rule for its trigger's event and not for another", () => {
    const { engine, batches, reports } = recorded();
    engine.load([firing('a', ['notify("a")'])]);
    engine.emit('load');
    expect(batches).toEqual([]);
    expect(reports[0].runs).toEqual([]);
    engine.emit('save');
    expect(batches).toEqual([[{ name: 'notify', args: ['a'] }]]);
  });

  it("lets a trigger's match on the payload decide, by 0.1.x's matcher (finding 2)", () => {
    const { engine, batches } = recorded();
    engine.load([firing('a', ['notify("a")'], { triggers: [{ event: 'save', match: { kind: ['x', 'y'] } }] })]);
    engine.emit('save', { kind: 'z' });
    engine.emit('save');
    expect(batches).toEqual([]);
    engine.emit('save', { kind: 'y', other: 1 });
    expect(names(batches[0])).toEqual(['a']);
  });

  it('runs a rule by a trigger with a match, an empty one included, only for a payload that is an object, not an array or a function (finding 2)', () => {
    const { engine, reports, counts } = recorded();
    engine.load([firing('a', ['notify("a")'], { triggers: [{ event: 'save', match: {} }] })]);
    const payloads: unknown[] = [undefined, null, 5, 'x', [1], () => 1, {}];
    payloads.forEach((payload) => engine.emit('save', payload));
    expect(reports.map((report) => report.runs.length)).toEqual([0, 0, 0, 0, 0, 0, 1]);
    expect(counts.facts).toBe(1);
  });

  it("runs a chosen rule's filter, its when included, on every event that chooses it, and on no other (R16)", () => {
    let checks = 0;
    const { engine, batches } = recorded({ functions: { check: () => ++checks } });
    engine.load([firing('a', ['notify("a")'], { filter: { when: 'check() > 1' } })]);
    engine.emit('save');
    engine.emit('load');
    engine.emit('save');
    expect(checks).toBe(2);
    expect(batches).toEqual([[{ name: 'notify', args: ['a'] }]]);
  });

  it("hands the sink each effect's arguments as the run recorded them: in a frozen array, an object by reference, and a function the rule made, which reads the facts' calc (R15)", () => {
    const item = { n: 1 };
    const batches: (readonly RuleEffect[])[] = [];
    const engine = create({
      facts: () => ({ item, calc: { k: 'facts' } }),
      sink: (effects: readonly RuleEffect[]) => {
        batches.push(effects);
      },
      effects: { put: {} },
    });
    engine.load([
      firing('a', ['put(item, () => calc.k)'], { calculations: [{ name: 'k', value: '"run"' }] }),
    ]);
    engine.emit('save');
    const [effect] = batches[0];
    expect(Object.isFrozen(effect.args)).toBe(true);
    expect(effect.args[0]).toBe(item);
    const made = effect.args[1] as () => unknown;
    expect(typeof made).toBe('function');
    expect(made()).toBe('facts');
  });

  it('runs a rule with two matching triggers once', () => {
    const { engine, batches, reports } = recorded();
    engine.load([firing('a', ['notify("a")'], { triggers: [{ event: 'save' }, { event: 'save', match: {} }] })]);
    engine.emit('save', {});
    expect(reports[0].runs.map((run) => run.id)).toEqual(['a']);
    expect(names(batches[0])).toEqual(['a']);
  });

  it('never runs a rule with no triggers, nor an inactive rule (R6)', () => {
    const { engine, batches, reports, counts } = recorded();
    const untriggered = {
      id: 'a',
      decisions: [{ name: 'd', cases: [{ value: 'go' }] }],
      outputs: [{ on: { decision: 'd', is: 'go' }, items: ['notify("a")'] }],
    };
    engine.load([untriggered, firing('b', ['notify("b")'], { active: false })]);
    engine.emit('save');
    expect(reports[0].runs).toEqual([]);
    expect(batches).toEqual([]);
    expect(counts.facts).toBe(0);
  });

  it('calls facts once for an event some rule runs for, and not for one none runs for (R4)', () => {
    const { engine, counts } = recorded();
    engine.load([firing('a', ['notify(total)']), firing('b', ['notify(total)'])]);
    engine.emit('load');
    expect(counts.facts).toBe(0);
    engine.emit('save');
    expect(counts.facts).toBe(1);
    engine.emit('save');
    expect(counts.facts).toBe(2);
  });

  it('hands every rule the same frozen event, { name, payload }, the payload by reference (R5, D2)', () => {
    const { engine, batches, reports } = recorded();
    const payload = { id: 7 };
    engine.load([firing('a', ['notify(event)']), firing('b', ['notify(event, event.name, event.payload.id)'])]);
    engine.emit('save', payload);
    const [first, second] = batches[0];
    expect(second.args[0]).toBe(first.args[0]);
    expect(first.args[0]).toBe(reports[0].event);
    expect(reports[0].event).toEqual({ name: 'save', payload });
    expect(Object.isFrozen(reports[0].event)).toBe(true);
    expect(reports[0].event?.payload).toBe(payload);
    expect(Object.isFrozen(payload)).toBe(false);
    expect(second.args.slice(1)).toEqual(['save', 7]);
    engine.emit('save');
    expect(Object.prototype.hasOwnProperty.call(reports[1].event, 'payload')).toBe(true);
    expect(reports[1].event?.payload).toBeUndefined();
  });

  it("makes the batch of every completed run's effects, in the set's order, each rule's in its own (R7)", () => {
    const { engine, batches, reports } = recorded();
    engine.load([
      firing('b', ['notify("b1")', 'notify("b2")']),
      firing('a', ['notify("a1")']),
      firing('c', ['notify("c1")']),
    ]);
    engine.emit('save');
    expect(names(batches[0])).toEqual(['b1', 'b2', 'a1', 'c1']);
    expect(reports[0].runs.map((run) => run.id)).toEqual(['b', 'a', 'c']);
  });

  it('does not call the sink for an empty batch, and reports the outcome none', () => {
    const { engine, batches, reports } = recorded();
    engine.load([{ id: 'a', triggers: [{ event: 'save' }], calculations: [{ name: 'x', value: '1' }] }]);
    engine.emit('save');
    expect(batches).toEqual([]);
    expect(reports[0].outcome).toBe('none');
    expect(reports[0].runs.map((run) => run.result.status)).toEqual(['completed']);
  });

  it('calls onRun once per event, with a frozen report of the event, the runs, the batch and the outcome', () => {
    const { engine, batches, reports } = recorded();
    engine.load([firing('a', ['notify("a")'])]);
    engine.emit('save', 1);
    expect(reports).toHaveLength(1);
    const [report] = reports;
    expect(Object.isFrozen(report)).toBe(true);
    expect(Object.keys(report)).toEqual([
      'event', 'depth', 'runs', 'effects', 'conflicts', 'outcome', 'onError', 'workflows',
    ]);
    expect(report.workflows).toEqual([]);
    expect(report.onError).toEqual({ runs: [], effects: [], conflicts: [], outcome: 'none' });
    expect('error' in report.onError).toBe(false);
    expect(Object.isFrozen(report.onError)).toBe(true);
    expect(Object.isFrozen(report.onError.runs)).toBe(true);
    expect(Object.isFrozen(report.onError.effects)).toBe(true);
    expect(Object.isFrozen(report.onError.conflicts)).toBe(true);
    expect(report.conflicts).toEqual([]);
    expect(Object.isFrozen(report.conflicts)).toBe(true);
    expect(report.depth).toBe(0);
    expect(report.effects).toBe(batches[0]);
    expect(Object.isFrozen(report.effects)).toBe(true);
    expect(report.outcome).toBe('committed');
    expect(report.runs).toHaveLength(1);
    expect(report.runs[0].id).toBe('a');
    expect(report.runs[0].result.status).toBe('completed');
    expect(report.runs[0].result.effects).toEqual([{ name: 'notify', args: ['a'] }]);
    expect(Object.isFrozen(report.runs)).toBe(true);
    expect(Object.isFrozen(report.runs[0])).toBe(true);
    engine.emit('load');
    expect(reports).toHaveLength(2);
    expect(reports[1].runs).toEqual([]);
    expect(reports[1].outcome).toBe('none');
  });

  it('runs no rule before the first load, and calls onRun with no run', () => {
    const { engine, reports, counts } = recorded();
    engine.emit('save');
    expect(reports).toHaveLength(1);
    expect(reports[0].runs).toEqual([]);
    expect(counts.facts).toBe(0);
  });

  it('keeps running the set loaded before a load that returned problems', () => {
    const { engine, batches } = recorded();
    engine.load([firing('a', ['notify("a")'])]);
    expect(engine.load([firing('b', ['notify("b")']), broken('c')]).ok).toBe(false);
    engine.emit('save');
    expect(names(batches[0])).toEqual(['a']);
  });

  it('fails the batch when the sink throws: what it committed is unknown, and the next emit runs', () => {
    const boom = new Error('boom');
    let calls = 0;
    const { engine, reports, errors } = recorded({
      sink: () => {
        calls++;
        if (calls === 1) {
          throw boom;
        }
      },
    });
    engine.load([firing('a', ['notify("a")'])]);
    engine.emit('save');
    expect(reports[0].outcome).toBe('failed');
    expect(reports[0].error).toBe(boom);
    expect(errors).toEqual([[boom, { phase: 'commit', event: reports[0].event }]]);
    expect(Object.isFrozen(errors[0][1])).toBe(true);
    engine.emit('save');
    expect(calls).toBe(2);
    expect(reports[1].outcome).toBe('committed');
    expect('error' in reports[1]).toBe(false);
  });

  it("fails the batch when the sink returns a thenable, with D1's message, and does not call its then (R10)", () => {
    let then = 0;
    const { engine, reports, errors } = recorded({
      sink: () => ({
        then: () => {
          then++;
        },
      }),
    });
    engine.load([firing('a', ['notify("a")'])]);
    engine.emit('save');
    expect(then).toBe(0);
    expect(reports[0].outcome).toBe('failed');
    const error = reports[0].error as Error;
    expect(error).toBeInstanceOf(TypeError);
    expect(error.message).toBe(
      'The sink returned a thenable, which this engine does not wait for: a batch is committed synchronously, so ' +
      'what this one committed is unknown. An engine of createAsyncRuleEngine waits for one.'
    );
    expect(errors).toEqual([[error, { phase: 'commit', event: reports[0].event }]]);
  });

  it("reports a failed run to onError, phase evaluate, naming the rule, and still commits the others' effects", () => {
    const boom = new Error('boom');
    const { engine, batches, reports, errors } = recorded({
      functions: {
        fail: () => {
          throw boom;
        },
      },
    });
    engine.load([
      firing('a', ['notify("a")'], { calculations: [{ name: 'x', value: 'fail()' }] }),
      firing('b', ['notify("b")']),
    ]);
    engine.emit('save');
    expect(reports[0].runs.map((run) => run.result.status)).toEqual(['failed', 'completed']);
    expect(errors).toEqual([[reports[0].runs[0].result.error, { phase: 'evaluate', event: reports[0].event, rule: 'a' }]]);
    expect(names(batches[0])).toEqual(['b']);
    expect(reports[0].outcome).toBe('committed');
  });

  it('ends the event, phase facts, when the facts port throws or gives facts that are not a plain object', () => {
    const boom = new Error('boom');
    for (const [facts, check] of [
      [
        () => {
          throw boom;
        },
        (error: unknown) => expect(error).toBe(boom),
      ],
      [
        () => [],
        (error: unknown) => {
          expect(error).toBeInstanceOf(TypeError);
          expect((error as Error).message).toBe(
            'RuleEngine takes facts that are a plain object, whose prototype is Object.prototype: these are an array.'
          );
        },
      ],
    ] as const) {
      const { engine, batches, reports, errors } = recorded({ facts });
      engine.load([firing('a', ['notify("a")'])]);
      engine.emit('save');
      expect(batches).toEqual([]);
      expect(reports[0].runs).toEqual([]);
      expect(reports[0].outcome).toBe('none');
      check(reports[0].error);
      expect(errors).toEqual([[reports[0].error, { phase: 'facts', event: reports[0].event }]]);
    }
  });

  it("ends the event, phase facts, when the facts throw as a filter's match reads them, and commits nothing", () => {
    const boom = new Error('boom');
    const { engine, batches, reports, errors } = recorded({
      facts: () => ({
        get total(): number {
          throw boom;
        },
      }),
    });
    engine.load([firing('a', ['notify("a")']), firing('b', ['notify("b")'], { filter: { match: { total: 1 } } })]);
    engine.emit('save');
    expect(batches).toEqual([]);
    expect(reports[0].runs.map((run) => run.id)).toEqual(['a']);
    expect(reports[0].runs[0].result.effects).toEqual([{ name: 'notify', args: ['a'] }]);
    expect(reports[0].effects).toEqual([]);
    expect(reports[0].outcome).toBe('none');
    expect(reports[0].error).toBe(boom);
    expect(errors).toEqual([[boom, { phase: 'facts', event: reports[0].event }]]);
  });

  it("ends the event, phase facts, when the facts throw as the engine checks them, or throw or are refused as a rule's run checks them again", () => {
    const boom = new Error('boom');
    // Facts whose prototype read gives what `answer` gives for its count: the
    // engine reads it once, and each rule's run once again.
    const proxied = (answer: (count: number) => object | null) => {
      let count = 0;
      return () => new Proxy({}, { getPrototypeOf: () => answer(++count) });
    };
    const rows = [
      {
        facts: proxied(() => {
          throw boom;
        }),
        ran: [],
        check: (error: unknown) => expect(error).toBe(boom),
      },
      {
        facts: proxied((count) => (count < 2 ? Object.prototype : null)),
        ran: [],
        check: (error: unknown) => {
          expect(error).toBeInstanceOf(TypeError);
          expect((error as Error).message).toBe(
            'evaluateRule takes facts that are a plain object, whose prototype is Object.prototype: these are an ' +
            'object with a null prototype.'
          );
        },
      },
      {
        facts: proxied((count) => {
          if (count === 3) {
            throw boom;
          }
          return Object.prototype;
        }),
        ran: ['a'],
        check: (error: unknown) => expect(error).toBe(boom),
      },
    ];
    for (const { facts, ran, check } of rows) {
      const { engine, batches, reports, errors } = recorded({ facts });
      engine.load([firing('a', ['notify("a")']), firing('b', ['notify("b")'])]);
      engine.emit('save');
      expect(batches).toEqual([]);
      expect(reports[0].runs.map((run) => run.id)).toEqual(ran);
      expect(reports[0].outcome).toBe('none');
      check(reports[0].error);
      expect(errors).toEqual([[reports[0].error, { phase: 'facts', event: reports[0].event }]]);
    }
  });

  it("ends the event, phase match, when a trigger's match throws as it reads the payload, before facts", () => {
    const boom = new Error('boom');
    const { engine, batches, reports, errors, counts } = recorded();
    engine.load([firing('a', ['notify("a")'], { triggers: [{ event: 'save', match: { kind: 'x' } }] })]);
    const payload = {
      get kind(): string {
        throw boom;
      },
    };
    engine.emit('save', payload);
    expect(counts.facts).toBe(0);
    expect(batches).toEqual([]);
    expect(reports[0].runs).toEqual([]);
    expect(reports[0].error).toBe(boom);
    expect(errors).toEqual([[boom, { phase: 'match', event: reports[0].event }]]);
  });

  it('runs with neither onRun nor onError, a failed run and a failed batch included (SR19)', () => {
    let calls = 0;
    const engine = create({
      ...PORTS,
      sink: () => {
        calls++;
        throw new Error('sink');
      },
      effects: { notify: {} },
      functions: {
        fail: () => {
          throw new Error('fail');
        },
      },
    });
    engine.load([
      firing('a', ['notify("a")'], { calculations: [{ name: 'x', value: 'fail()' }] }),
      firing('b', ['notify("b")']),
    ]);
    engine.emit('save');
    expect(calls).toBe(1);
    engine.emit('save');
    expect(calls).toBe(2);
  });

  it('finishes the event when onRun or onError throws, then throws the first such value from emit (D9)', () => {
    const first = new Error('first');
    const second = new Error('second');
    const order: string[] = [];
    const engine = create({
      ...PORTS,
      sink: () => {
        order.push('sink');
        throw new Error('sink');
      },
      effects: { notify: {} },
      onError: () => {
        order.push('onError');
        throw first;
      },
      onRun: () => {
        order.push('onRun');
        throw second;
      },
    });
    engine.load([firing('a', ['notify("a")'])]);
    expect(thrown(() => engine.emit('save'))).toBe(first);
    expect(order).toEqual(['sink', 'onError', 'onRun']);
    const alone = create({
      ...PORTS,
      onRun: () => {
        throw second;
      },
    });
    expect(thrown(() => alone.emit('save'))).toBe(second);
  });

  it("runs each rule with the engine's functions, each the implementation given", () => {
    const { engine, batches } = recorded({ functions: { twice: (n: number) => n * 2 } });
    engine.load([firing('a', ['notify(twice(total))'])]);
    engine.emit('save');
    expect(batches).toEqual([[{ name: 'notify', args: [10] }]]);
  });

  it('throws a TypeError for a name that is not a string, or is empty, and runs nothing', () => {
    const { engine, reports } = recorded();
    const rows: readonly (readonly [unknown, string])[] = [
      [undefined, 'undefined'],
      ['', 'the empty string'],
      [1, 'a number'],
      [{ name: 'save' }, 'a plain object'],
    ];
    for (const [name, shape] of rows) {
      const error = thrown(() => engine.emit(name as string));
      expect(error).toBeInstanceOf(TypeError);
      expect(error.message).toBe(`RuleEngine.emit takes the event's name as a string that is not empty: this is ${shape}.`);
    }
    expect(reports).toEqual([]);
  });
  describe('the queue and the loop guard (§ 3.5, R1 to R3, R14, D11 to D13)', () => {
    /** An engine whose sink and onRun call `sink` and `onRun` with the engine, and record what they are handed. */
    const looping = (
      options: {
        readonly sink?: (engine: RuleEngine, effects: readonly RuleEffect[]) => void;
        readonly onRun?: (engine: RuleEngine, report: RuleEngineReport) => void;
        readonly onError?: (engine: RuleEngine, error: unknown, info: RuleEngineErrorInfo) => void;
      } & Record<string, unknown> = {}
    ) => {
      const { sink: onSink, onRun, onError, ...rest } = options;
      const batches: (readonly RuleEffect[])[] = [];
      const reports: RuleEngineReport[] = [];
      const errors: [unknown, RuleEngineErrorInfo][] = [];
      const engine: RuleEngine = create({
        facts: () => ({}),
        sink: (effects: readonly RuleEffect[]) => {
          batches.push(effects);
          onSink?.(engine, effects);
        },
        effects: { notify: {} },
        onRun: (report: RuleEngineReport) => {
          reports.push(report);
          onRun?.(engine, report);
        },
        onError: (error: unknown, info: RuleEngineErrorInfo) => {
          errors.push([error, info]);
          onError?.(engine, error, info);
        },
        ...rest,
      });
      return { engine, batches, reports, errors };
    };

    /** A rule triggered by `event` that emits `notify(<id>)`. */
    const on = (event: string, id: string = event) => firing(id, [`notify("${id}")`], { triggers: [{ event }] });

    const events = (reports: readonly RuleEngineReport[]) => reports.map((report) => [report.event?.name, report.depth]);

    it('queues an emit from a host function, onError, the sink and onRun, runs each after the event, in order, and returns when the queue is empty (R1, R2)', () => {
      const log: string[] = [];
      const { engine, reports } = looping({
        functions: {
          ping: () => {
            engine.emit('fromFunction');
            log.push(`function ${reports.length}`);
            return 1;
          },
          fail: () => {
            throw new Error('fail');
          },
        },
        onError: (self, _error, info) => {
          self.emit('fromError');
          log.push(`error ${info.phase} ${reports.length}`);
        },
        sink: (self) => {
          self.emit('fromSink');
          log.push(`sink ${reports.length}`);
        },
        onRun: (self, report) => {
          if (report.event?.name === 'save') {
            self.emit('fromRun');
          }
          log.push(`run ${report.event?.name}`);
        },
      });
      engine.load([
        firing('a', ['notify("a")'], { calculations: [{ name: 'x', value: 'ping()' }] }),
        firing('b', ['notify("b")'], { calculations: [{ name: 'x', value: 'fail()' }] }),
      ]);
      expect(engine.emit('save')).toBeUndefined();
      expect(log).toEqual([
        'function 0',
        'error evaluate 0',
        'sink 0',
        'run save',
        'run fromFunction',
        'run fromError',
        'run fromSink',
        'run fromRun',
      ]);
      expect(events(reports)).toEqual([
        ['save', 0],
        ['fromFunction', 1],
        ['fromError', 1],
        ['fromSink', 1],
        ['fromRun', 1],
      ]);
    });

    it("queues an emit from the facts port and from a payload a trigger's match reads, as caused by the event (R1)", () => {
      const { engine, reports } = looping({
        facts: () => {
          engine.emit('fromFacts');
          return {};
        },
      });
      engine.load([firing('a', ['notify("a")'], { triggers: [{ event: 'save', match: { kind: 'x' } }] })]);
      engine.emit('save', {
        get kind(): string {
          engine.emit('fromMatch');
          return 'x';
        },
      });
      expect(events(reports)).toEqual([
        ['save', 0],
        ['fromMatch', 1],
        ['fromFacts', 1],
      ]);
      expect(reports[0].outcome).toBe('committed');
    });

    it("throws a TypeError to its own caller for a re-entrant emit's bad name, and queues nothing", () => {
      const caught: unknown[] = [];
      const { engine, reports } = looping({
        sink: (self) => {
          try {
            self.emit('');
          } catch (error) {
            caught.push(error);
          }
        },
      });
      engine.load([on('save')]);
      engine.emit('save');
      expect(caught).toHaveLength(1);
      expect(caught[0]).toBeInstanceOf(TypeError);
      expect((caught[0] as Error).message).toBe(
        "RuleEngine.emit takes the event's name as a string that is not empty: this is the empty string."
      );
      expect(events(reports)).toEqual([['save', 0]]);
    });

    it('runs a queued event against the set current when it starts, and the running one against its own (R14)', () => {
      const { engine, reports } = looping({
        functions: {
          swap: () => {
            engine.load([on('save', 'b')]);
            return 1;
          },
        },
        sink: (self, effects) => {
          if (effects[0].args[0] === 'a') {
            self.emit('save');
            self.load([on('save', 'd')]);
          }
        },
      });
      engine.load([firing('a', ['notify("a")'], { calculations: [{ name: 'x', value: 'swap()' }] }), on('save', 'c')]);
      engine.emit('save');
      expect(reports.map((report) => report.runs.map((run) => run.id))).toEqual([['a', 'c'], ['d']]);
    });

    it('stops a chain at maxDepth, phase loop, with its events and their rules, and reports the refused event (R3, D11, D12)', () => {
      let calls = 0;
      const { engine, batches, reports, errors } = looping({
        maxDepth: 4,
        // The test's own bound, past which the sink stops emitting.
        sink: (self, effects) => {
          if (++calls < 20) {
            self.emit(effects[0].args[0] === 'ping' ? 'pong' : 'ping');
          }
        },
      });
      engine.load([on('ping'), on('pong')]);
      engine.emit('ping');
      expect(batches).toHaveLength(4);
      expect(events(reports)).toEqual([
        ['ping', 0],
        ['pong', 1],
        ['ping', 2],
        ['pong', 3],
        ['ping', 4],
      ]);
      const refused = reports[4];
      expect(refused.runs).toEqual([]);
      expect(refused.effects).toEqual([]);
      expect(refused.outcome).toBe('none');
      expect(refused.error).toBeInstanceOf(RangeError);
      expect((refused.error as Error).message).toBe(
        'The event "ping" was not run: its chain of causes holds 4 events, and maxDepth is 4.'
      );
      expect(errors).toEqual([
        [
          refused.error,
          {
            phase: 'loop',
            event: refused.event,
            chain: [
              { name: 'ping', rules: ['ping'] },
              { name: 'pong', rules: ['pong'] },
              { name: 'ping', rules: ['ping'] },
              { name: 'pong', rules: ['pong'] },
            ],
          },
        ],
      ]);
      const { chain } = errors[0][1];
      expect(Object.isFrozen(chain)).toBe(true);
      expect(chain?.every((link) => Object.isFrozen(link) && Object.isFrozen(link.rules))).toBe(true);
    });

    it('stops a chain at 16 events by default, and an emit while idle starts a chain at depth 0', () => {
      let calls = 0;
      const { engine, batches, reports } = looping({
        sink: (self) => {
          if (++calls < 50) {
            self.emit('tick');
          }
        },
      });
      engine.load([on('tick')]);
      engine.emit('tick');
      expect(batches).toHaveLength(16);
      expect(reports.map((report) => report.depth)).toEqual([...Array(17).keys()]);
      engine.emit('tick');
      expect(batches).toHaveLength(32);
      expect(reports[17].depth).toBe(0);
    });

    it('bounds the length of a chain, and not how many events one emit runs: two emits from each event run 2 ** maxDepth - 1 events, and 2 ** maxDepth are refused', () => {
      const { engine, reports, errors } = looping({
        maxDepth: 3,
        sink: (self) => {
          self.emit('tick');
          self.emit('tick');
        },
      });
      engine.load([on('tick')]);
      engine.emit('tick');
      expect(reports.filter((report) => report.outcome === 'committed').map((report) => report.depth)).toEqual([
        0, 1, 1, 2, 2, 2, 2,
      ]);
      expect(errors.map(([, info]) => info.phase)).toEqual(Array(8).fill('loop'));
      expect(reports).toHaveLength(15);
    });

    it('goes on past a refused event to the next one in the queue, and the next emit runs', () => {
      const { engine, reports, errors } = looping({
        maxDepth: 1,
        onRun: (self, report) => {
          if (report.event?.name === 'save') {
            self.emit('a');
            self.emit('b');
          }
        },
      });
      engine.load([on('save')]);
      engine.emit('save');
      expect(events(reports)).toEqual([
        ['save', 0],
        ['a', 1],
        ['b', 1],
      ]);
      expect(errors.map(([, info]) => [info.phase, info.event?.name, info.chain])).toEqual([
        ['loop', 'a', [{ name: 'save', rules: ['save'] }]],
        ['loop', 'b', [{ name: 'save', rules: ['save'] }]],
      ]);
      engine.emit('save');
      expect(events(reports).slice(3)).toEqual([
        ['save', 0],
        ['a', 1],
        ['b', 1],
      ]);
    });

    it('throws a RangeError from an emit made while onRun or onError is called for a refused event, and emit throws it once the queue is empty', () => {
      const caught: unknown[] = [];
      const { engine, reports } = looping({
        maxDepth: 1,
        sink: (self) => self.emit('again'),
        onError: (self, _error, info) => {
          if (info.event?.name === 'again') {
            try {
              self.emit('alarm');
            } catch (error) {
              caught.push(error);
            }
          }
        },
        onRun: (self, report) => {
          if (report.event?.name === 'again') {
            self.emit('alarm');
          }
        },
      });
      engine.load([on('save')]);
      const error = thrown(() => engine.emit('save'));
      const message =
        'RuleEngine.emit does not queue the event "alarm": the event "again", whose callback emits it, was refused by ' +
        'the loop guard.';
      expect(caught).toHaveLength(1);
      expect(caught[0]).toBeInstanceOf(RangeError);
      expect((caught[0] as Error).message).toBe(message);
      expect(error).toBeInstanceOf(RangeError);
      expect(error.message).toBe(message);
      expect(events(reports)).toEqual([
        ['save', 0],
        ['again', 1],
      ]);
    });

    it('throws the value onRun or onError threw as it was thrown, whatever its type, a string among them', () => {
      const value: unknown = 'nope';
      const onRun = createRuleEngine({
        ...PORTS,
        onRun: () => {
          throw value;
        },
      });
      expect(thrown(() => onRun.emit('save'))).toBe('nope');
      const onError = createRuleEngine({
        facts: () => {
          throw new Error('facts');
        },
        sink,
        onError: () => {
          throw value;
        },
      });
      onError.load([{ id: 'a', triggers: [{ event: 'save' }] }]);
      expect(thrown(() => onError.emit('save'))).toBe('nope');
    });

    it('throws, once the queue is empty, the first value onRun threw for any of its events (D9)', () => {
      const x = new Error('x');
      const { engine, reports } = looping({
        sink: (self) => {
          self.emit('x');
          self.emit('y');
        },
        onRun: (_self, report) => {
          if (report.event?.name !== 'save') {
            throw report.event?.name === 'x' ? x : new Error('y');
          }
        },
      });
      engine.load([on('save')]);
      expect(thrown(() => engine.emit('save'))).toBe(x);
      expect(events(reports)).toEqual([
        ['save', 0],
        ['x', 1],
        ['y', 1],
      ]);
    });
  });

  describe('conflicts (§ 3.7, D8, D14 to D16, R9)', () => {
    /** setValue keyed on its first argument, and notify with no key. */
    const keyed = (options: Record<string, unknown> = {}) =>
      recorded({ effects: { setValue: { key: (args: readonly unknown[]) => args[0] }, notify: {} }, ...options });

    it('flags two setValue effects with one key and different arguments, and commits both, in order', () => {
      const { engine, batches, reports, errors } = keyed();
      engine.load([firing('a', ['setValue("f", 1)']), firing('b', ['setValue("g", 5)', 'setValue("f", 2)'])]);
      engine.emit('save');
      expect(batches).toEqual([
        [
          { name: 'setValue', args: ['f', 1] },
          { name: 'setValue', args: ['g', 5] },
          { name: 'setValue', args: ['f', 2] },
        ],
      ]);
      expect(reports[0].outcome).toBe('committed');
      expect(reports[0].conflicts).toEqual([
        { name: 'setValue', key: 'f', effects: [{ index: 0, rule: 'a' }, { index: 2, rule: 'b' }] },
      ]);
      expect(errors).toEqual([]);
    });

    it("refuses the batch under onConflict 'error': the sink is not called, and onError hears of it, phase commit", () => {
      const { engine, batches, reports, errors } = keyed({ onConflict: 'error' });
      engine.load([firing('a', ['setValue("f", 1)', 'notify("a")']), firing('b', ['setValue("f", 2)'])]);
      engine.emit('save');
      expect(batches).toEqual([]);
      const [report] = reports;
      expect(report.outcome).toBe('refused');
      expect(report.effects).toHaveLength(3);
      expect(report.conflicts).toEqual([
        { name: 'setValue', key: 'f', effects: [{ index: 0, rule: 'a' }, { index: 2, rule: 'b' }] },
      ]);
      const error = report.error as Error;
      expect(error).toBeInstanceOf(Error);
      expect(error.message).toBe(
        "The batch was not committed, as onConflict is 'error': the effects \"setValue\" at [0] and [2] of the " +
        'batch have the same key, and not all the same arguments.'
      );
      expect(errors).toEqual([[error, { phase: 'commit', event: report.event }]]);
    });

    it("commits a batch with no conflict under onConflict 'error', and one whose keyed effects repeat the same arguments", () => {
      const { engine, batches, reports } = keyed({ onConflict: 'error' });
      engine.load([firing('a', ['setValue("f", 1)', 'setValue("g", 1)']), firing('b', ['setValue("f", 1)'])]);
      engine.emit('save');
      expect(batches).toHaveLength(1);
      expect(reports[0].outcome).toBe('committed');
      expect(reports[0].conflicts).toEqual([]);
    });

    it('flags equal-looking objects, and not the same object (D8)', () => {
      const shared = { n: 1 };
      const { engine, reports } = keyed({ functions: { shared: () => shared } });
      engine.load([
        firing('a', ['setValue("f", { n: 1 })', 'setValue("s", shared())']),
        firing('b', ['setValue("f", { n: 1 })', 'setValue("s", shared())']),
      ]);
      engine.emit('save');
      expect(reports[0].conflicts.map((conflict) => conflict.key)).toEqual(['f']);
    });

    it('never checks an effect with no key, under either value of onConflict', () => {
      for (const onConflict of ['report', 'error']) {
        const { engine, batches, reports } = keyed({ onConflict });
        engine.load([firing('a', ['notify("a", 1)']), firing('b', ['notify("a", 2)'])]);
        engine.emit('save');
        expect(batches).toHaveLength(1);
        expect(reports[0].conflicts).toEqual([]);
      }
    });

    it('refuses the batch when a key throws, under either value of onConflict, and the next emit runs (R9)', () => {
      for (const onConflict of ['report', 'error']) {
        const boom = new Error('boom');
        let calls = 0;
        const { engine, batches, reports, errors } = recorded({
          effects: {
            setValue: {
              key: () => {
                calls++;
                if (calls === 1) {
                  throw boom;
                }
                return 'k';
              },
            },
          },
          onConflict,
        });
        engine.load([firing('a', ['setValue("f", 1)'])]);
        engine.emit('save');
        expect(batches).toEqual([]);
        expect(reports[0].outcome).toBe('refused');
        expect(reports[0].error).toBe(boom);
        expect(reports[0].conflicts).toEqual([]);
        expect(errors).toEqual([[boom, { phase: 'commit', event: reports[0].event }]]);
        engine.emit('save');
        expect(batches).toHaveLength(1);
        expect(reports[1].outcome).toBe('committed');
      }
    });

    it('lists no conflict for an event that ends before its batch, frozen', () => {
      const { engine, reports } = keyed({
        facts: () => {
          throw new Error('facts');
        },
      });
      engine.load([firing('a', ['setValue("f", 1)']), firing('b', ['setValue("f", 2)'])]);
      engine.emit('load');
      engine.emit('save');
      expect(reports.map((report) => [report.event?.name, report.outcome, report.conflicts])).toEqual([
        ['load', 'none', []],
        ['save', 'none', []],
      ]);
      expect(Object.isFrozen(reports[1].conflicts)).toBe(true);
    });

    it('calls each key with this undefined', () => {
      const seen: unknown[] = [];
      const { engine } = recorded({
        effects: {
          setValue: {
            key(this: unknown, args: readonly unknown[]) {
              seen.push(this);
              return args[0];
            },
          },
        },
      });
      engine.load([firing('a', ['setValue("f", 1)', 'setValue("g", 2)'])]);
      engine.emit('save');
      expect(seen).toStrictEqual([undefined, undefined]);
    });

    it("queues an emit made from an effect's key, one level deeper (R1)", () => {
      const holder: { engine?: RuleEngine } = {};
      const { engine, reports } = recorded({
        effects: {
          setValue: {
            key: (args: readonly unknown[]) => {
              holder.engine?.emit('keyed');
              return args[0];
            },
          },
        },
      });
      holder.engine = engine;
      engine.load([firing('a', ['setValue("f", 1)'])]);
      engine.emit('save');
      expect(reports.map((report) => [report.event?.name, report.depth, report.outcome])).toEqual([
        ['save', 0, 'committed'],
        ['keyed', 1, 'none'],
      ]);
    });
  });
  describe('the onError batch (§ 3.6, D5, D10, D17, D18, R11)', () => {
    const boom = new Error('boom');
    /** An engine whose `fail()` throws boom, and whose `see(value)` records the value and returns it. */
    const failing = (options: Record<string, unknown> = {}) => {
      const seen: unknown[] = [];
      const parts = recorded({
        functions: {
          fail: () => {
            throw boom;
          },
          see: (value: unknown) => {
            seen.push(value);
            return value;
          },
        },
        ...options,
      });
      return { ...parts, seen };
    };
    /** A rule triggered by `save` whose run fails, as its calculation calls `fail()`. */
    const failed = (id: string, onError: readonly string[], fields: Record<string, unknown> = {}) =>
      firing(id, [`notify("${id}")`], { calculations: [{ name: 'x', value: 'fail()' }], onError, ...fields });
    /** A sink that records each batch, and throws `value` for its first `throws` calls. */
    const throwing = (value: unknown, throws = 1) => {
      const batches: (readonly RuleEffect[])[] = [];
      const sink = (effects: readonly RuleEffect[]): void => {
        batches.push(effects);
        if (batches.length <= throws) {
          throw value;
        }
      };
      return { batches, sink };
    };

    it("runs a failed run's onError items after the batch, as a batch of their own, reading error.phase 'evaluate' and the message", () => {
      const { engine, batches, reports, errors, seen, counts } = failing();
      engine.load([
        failed('a', ['notify(error.phase, error.message)', 'notify(see(error))', 'notify(event.name, total)']),
        firing('b', ['notify("b")']),
      ]);
      engine.emit('save');
      const [error] = seen;
      expect(batches).toEqual([
        [{ name: 'notify', args: ['b'] }],
        [
          { name: 'notify', args: ['evaluate', 'boom'] },
          { name: 'notify', args: [error] },
          { name: 'notify', args: ['save', 5] },
        ],
      ]);
      expect(error).toEqual({ phase: 'evaluate', message: 'boom' });
      expect(Object.keys(error as object)).toEqual(['phase', 'message']);
      expect(Object.isFrozen(error)).toBe(true);
      expect(counts.facts).toBe(1);
      const [report] = reports;
      expect(reports).toHaveLength(1);
      expect(report.outcome).toBe('committed');
      expect(Object.keys(report.onError)).toEqual(['runs', 'effects', 'conflicts', 'outcome']);
      expect(report.onError.effects).toBe(batches[1]);
      expect(report.onError.outcome).toBe('committed');
      expect(report.onError.runs.map(({ id, phase, result }) => [id, phase, result.status])).toEqual([
        ['a', 'evaluate', 'completed'],
      ]);
      expect(report.onError.runs[0].result.effects).toEqual(batches[1]);
      expect(Object.isFrozen(report.onError)).toBe(true);
      expect(Object.isFrozen(report.onError.runs)).toBe(true);
      expect(Object.isFrozen(report.onError.runs[0])).toBe(true);
      expect(Object.isFrozen(report.onError.effects)).toBe(true);
      expect(Object.isFrozen(report.onError.conflicts)).toBe(true);
      expect(errors).toEqual([[boom, { phase: 'evaluate', event: report.event, rule: 'a' }]]);
    });

    it('runs no filter for an onError section: the rule passed it for this event', () => {
      let checks = 0;
      const { engine, batches } = failing({
        functions: {
          fail: () => {
            throw boom;
          },
          check: () => ++checks,
        },
      });
      engine.load([failed('a', ['notify("a!")'], { filter: { when: 'check() > 0' } })]);
      engine.emit('save');
      expect(checks).toBe(1);
      expect(batches).toEqual([[{ name: 'notify', args: ['a!'] }]]);
    });

    it("runs the onError items of every rule with an effect in a failed batch, reading 'commit' and the sink's message, and of no other", () => {
      const { batches, sink } = throwing(boom);
      const { engine, reports, errors } = failing({ sink });
      engine.load([
        firing('a', ['notify("a")'], { onError: ['notify("a!", error.phase, error.message)'] }),
        { id: 'b', triggers: [{ event: 'save' }], onError: ['notify("b!")'] },
        firing('c', ['notify("c")']),
        firing('d', ['notify("d")'], { onError: ['notify("d!", error.phase)'] }),
        firing('e', ['notify("e")'], { active: false, onError: ['notify("e!")'] }),
      ]);
      engine.emit('save');
      expect(batches).toEqual([
        [
          { name: 'notify', args: ['a'] },
          { name: 'notify', args: ['c'] },
          { name: 'notify', args: ['d'] },
        ],
        [
          { name: 'notify', args: ['a!', 'commit', 'boom'] },
          { name: 'notify', args: ['d!', 'commit'] },
        ],
      ]);
      const [report] = reports;
      expect(report.runs.map((run) => run.id)).toEqual(['a', 'b', 'c', 'd']);
      expect(report.outcome).toBe('failed');
      expect(report.error).toBe(boom);
      expect(report.onError.runs.map(({ id, phase }) => [id, phase])).toEqual([
        ['a', 'commit'],
        ['d', 'commit'],
      ]);
      expect(report.onError.outcome).toBe('committed');
      expect('error' in report.onError).toBe(false);
      expect(errors).toEqual([[boom, { phase: 'commit', event: report.event }]]);
    });

    it("runs them for a refused batch too, reading the refusal's message", () => {
      const { engine, batches, reports } = recorded({
        effects: { setValue: { key: (args: readonly unknown[]) => args[0] }, notify: {} },
        onConflict: 'error',
      });
      const section = ['notify(error.phase, error.message)'];
      engine.load([
        firing('a', ['setValue("f", 1)'], { onError: section }),
        firing('b', ['setValue("f", 2)'], { onError: section }),
      ]);
      engine.emit('save');
      const message =
        "The batch was not committed, as onConflict is 'error': the effects \"setValue\" at [0] and [1] of the " +
        'batch have the same key, and not all the same arguments.';
      expect((reports[0].error as Error).message).toBe(message);
      expect(reports[0].outcome).toBe('refused');
      expect(batches).toEqual([
        [
          { name: 'notify', args: ['commit', message] },
          { name: 'notify', args: ['commit', message] },
        ],
      ]);
      expect(reports[0].onError.runs.map((run) => run.id)).toEqual(['a', 'b']);
    });

    it('reports a failed onError batch to onError, phase onError, with no rule, and runs nothing further', () => {
      const { batches, sink } = throwing(boom, 2);
      const { engine, reports, errors } = failing({ sink });
      engine.load([firing('a', ['notify("a")'], { onError: ['notify("a!")'] })]);
      engine.emit('save');
      expect(batches).toEqual([[{ name: 'notify', args: ['a'] }], [{ name: 'notify', args: ['a!'] }]]);
      const [report] = reports;
      expect(report.onError.runs).toHaveLength(1);
      expect(report.onError.outcome).toBe('failed');
      expect(report.onError.error).toBe(boom);
      expect(errors).toEqual([
        [boom, { phase: 'commit', event: report.event }],
        [boom, { phase: 'onError', event: report.event }],
      ]);
      expect(Object.isFrozen(errors[1][1])).toBe(true);
    });

    it("reports a section that fails to onError, phase onError, naming its rule, and commits the others' effects", () => {
      const { engine, batches, reports, errors } = failing();
      engine.load([failed('a', ['notify("a!")', 'notify(fail())']), failed('b', ['notify("b!")'])]);
      engine.emit('save');
      const [report] = reports;
      expect(report.outcome).toBe('none');
      expect(batches).toEqual([[{ name: 'notify', args: ['b!'] }]]);
      expect(report.onError.runs.map(({ id, result }) => [id, result.status, result.effects])).toEqual([
        ['a', 'failed', []],
        ['b', 'completed', [{ name: 'notify', args: ['b!'] }]],
      ]);
      expect(errors.map(([, info]) => [info.phase, info.rule])).toEqual([
        ['evaluate', 'a'],
        ['evaluate', 'b'],
        ['onError', 'a'],
      ]);
      expect(errors[2][0]).toBe(report.onError.runs[0].result.error);
    });

    it("checks the onError batch's conflicts as the event's batch's, and refuses it under onConflict 'error', phase onError", () => {
      const { batches, sink } = throwing(boom, 0);
      const { engine, reports, errors } = failing({
        sink,
        effects: { setValue: { key: (args: readonly unknown[]) => args[0] }, notify: {} },
        onConflict: 'error',
      });
      engine.load([failed('a', ['setValue("f", 1)']), failed('b', ['setValue("f", 2)'])]);
      engine.emit('save');
      expect(batches).toEqual([]);
      const [report] = reports;
      expect(report.onError.outcome).toBe('refused');
      expect(Object.isFrozen(report.onError.conflicts)).toBe(true);
      expect(report.onError.conflicts).toEqual([
        { name: 'setValue', key: 'f', effects: [{ index: 0, rule: 'a' }, { index: 1, rule: 'b' }] },
      ]);
      expect(errors.map(([, info]) => info.phase)).toEqual(['evaluate', 'evaluate', 'onError']);
      expect(errors[2][0]).toBe(report.onError.error);
    });

    it("checks the onError batch and hands it to the sink as the event's: conflicts listed under 'report', and a key that throws or a thenable from the sink fails it", () => {
      const pair = [failed('a', ['setValue("f", 1)']), failed('b', ['setValue("f", 2)'])];
      const listed = failing({ effects: { setValue: { key: (args: readonly unknown[]) => args[0] }, notify: {} } });
      listed.engine.load(pair);
      listed.engine.emit('save');
      expect(listed.batches).toEqual([
        [
          { name: 'setValue', args: ['f', 1] },
          { name: 'setValue', args: ['f', 2] },
        ],
      ]);
      expect(listed.reports[0].onError.outcome).toBe('committed');
      expect(listed.reports[0].onError.conflicts).toEqual([
        { name: 'setValue', key: 'f', effects: [{ index: 0, rule: 'a' }, { index: 1, rule: 'b' }] },
      ]);
      const keyed = new Error('the key threw');
      const throwingKey = failing({
        effects: {
          setValue: {
            key: () => {
              throw keyed;
            },
          },
          notify: {},
        },
      });
      throwingKey.engine.load(pair);
      throwingKey.engine.emit('save');
      expect(throwingKey.batches).toEqual([]);
      expect(throwingKey.reports[0].onError.outcome).toBe('refused');
      expect(throwingKey.reports[0].onError.error).toBe(keyed);
      expect(throwingKey.errors.map(([error, info]) => [error, info.phase])).toEqual([
        [boom, 'evaluate'],
        [boom, 'evaluate'],
        [keyed, 'onError'],
      ]);
      const thenable = failing({ sink: () => ({ then: () => undefined }) });
      thenable.engine.load([failed('a', ['notify("a!")'])]);
      thenable.engine.emit('save');
      const [report] = thenable.reports;
      expect(report.onError.outcome).toBe('failed');
      expect(report.onError.error).toBeInstanceOf(TypeError);
      expect(thenable.errors.map(([error, info]) => [error, info.phase])).toEqual([
        [boom, 'evaluate'],
        [report.onError.error, 'onError'],
      ]);
    });

    it('runs no onError section for an event that ends before its batch', () => {
      const { engine, batches, reports, errors } = failing({
        facts: () => ({
          get tier(): string {
            throw new Error('the host fact threw');
          },
        }),
      });
      engine.load([failed('a', ['notify("a!")']), firing('b', ['notify("b")'], { filter: { match: { tier: 'gold' } } })]);
      engine.emit('save');
      expect(batches).toEqual([]);
      expect(reports[0].onError.runs).toEqual([]);
      expect(errors.map(([, info]) => info.phase)).toEqual(['evaluate', 'facts']);
    });

    it.each([
      ['an Error', new TypeError('typed'), 'typed'],
      ['a string', 'plain', 'plain'],
      ['undefined', undefined, 'undefined'],
      ['an object whose message is a string', { message: 'own' }, 'own'],
      ['a function whose message is a string', Object.assign(() => undefined, { message: 'fn' }), 'fn'],
      ['an object whose message is not a string', { message: 5 }, '[object Object]'],
      ['a null-prototype object', Object.create(null) as unknown, 'The thrown value could not be read as text.'],
      [
        'an object whose message throws as it is read',
        {
          get message(): string {
            throw new Error('unreadable');
          },
        },
        'The thrown value could not be read as text.',
      ],
    ])('gives an onError item the message of %s the sink throws (D10)', (_shape, value, message) => {
      const { batches, sink } = throwing(value);
      const { engine, reports } = recorded({ sink });
      engine.load([firing('a', ['notify("a")'], { onError: ['notify(error.message)'] })]);
      engine.emit('save');
      expect(reports[0].error).toBe(value);
      expect(batches[1]).toEqual([{ name: 'notify', args: [message] }]);
    });

    it("queues an emit made from an onError section's host function, one level deeper (R1)", () => {
      const holder: { engine?: RuleEngine } = {};
      const { engine, reports } = failing({
        functions: {
          fail: () => {
            throw boom;
          },
          again: () => holder.engine?.emit('again'),
        },
      });
      holder.engine = engine;
      engine.load([failed('a', ['notify(again())'])]);
      engine.emit('save');
      expect(reports.map((report) => [report.event?.name, report.depth])).toEqual([
        ['save', 0],
        ['again', 1],
      ]);
    });
  });
});

describe('RuleEngine.init (§ 3.8, D7, D19, R13)', () => {
  it("commits one batch of the onInit items of every active rule that has one, whatever its triggers, against one facts()", () => {
    const { engine, batches, reports, counts } = recorded();
    engine.load([
      { id: 'a', onInit: ['notify("a", total, event)'] },
      { id: 'b', onInit: ['notify("b")'], active: false },
      rule('c'),
      { id: 'd', onInit: ['notify("d")'], filter: { when: 'total > 10' } },
      firing('e', ['notify("e!")'], { onInit: ['notify("e")'] }),
    ]);
    engine.init();
    expect(counts.facts).toBe(1);
    expect(batches).toEqual([
      [
        { name: 'notify', args: ['a', 5, undefined] },
        { name: 'notify', args: ['e'] },
      ],
    ]);
    expect(reports).toHaveLength(1);
    const [report] = reports;
    expect(Object.keys(report)).toEqual(['depth', 'runs', 'effects', 'conflicts', 'outcome', 'onError', 'workflows']);
    expect(report.workflows).toEqual([]);
    expect(report.depth).toBe(0);
    expect(report.runs.map(({ id, result }) => [id, result.status])).toEqual([
      ['a', 'completed'],
      ['d', 'skipped'],
      ['e', 'completed'],
    ]);
    expect(report.effects).toBe(batches[0]);
    expect(report.outcome).toBe('committed');
    expect(report.onError).toEqual({ runs: [], effects: [], conflicts: [], outcome: 'none' });
    expect(Object.isFrozen(report)).toBe(true);
  });

  it('runs the onInit items again on a second call', () => {
    const { engine, batches, reports, counts } = recorded();
    engine.load([{ id: 'a', onInit: ['notify("a")'] }]);
    engine.init();
    engine.init();
    expect(batches).toEqual([[{ name: 'notify', args: ['a'] }], [{ name: 'notify', args: ['a'] }]]);
    expect(counts.facts).toBe(2);
    expect(reports.map((report) => report.outcome)).toEqual(['committed', 'committed']);
  });

  it("runs no onError section for a failing onInit run, and calls onError with 'init', naming the rule, and no event (D7)", () => {
    const { engine, batches, reports, errors } = recorded({
      functions: {
        fail: () => {
          throw new Error('boom');
        },
      },
    });
    engine.load([
      { id: 'a', onInit: ['notify(fail())'], onError: ['notify("a!")'] },
      { id: 'b', onInit: ['notify("b")'] },
    ]);
    engine.init();
    expect(batches).toEqual([[{ name: 'notify', args: ['b'] }]]);
    const [report] = reports;
    expect(report.runs.map(({ result }) => result.status)).toEqual(['failed', 'completed']);
    expect(report.onError.runs).toEqual([]);
    expect(errors).toEqual([[report.runs[0].result.error, { phase: 'init', rule: 'a' }]]);
    expect('event' in errors[0][1]).toBe(false);
  });

  it("runs no onError section for a failed or refused batch, and calls onError with 'init', no rule (D7)", () => {
    const boom = new Error('boom');
    const { engine, reports, errors } = recorded({
      sink: () => {
        throw boom;
      },
    });
    engine.load([{ id: 'a', onInit: ['notify("a")'], onError: ['notify("a!")'] }]);
    engine.init();
    expect(reports[0].outcome).toBe('failed');
    expect(reports[0].error).toBe(boom);
    expect(reports[0].onError.runs).toEqual([]);
    expect(errors).toEqual([[boom, { phase: 'init' }]]);
    const refusing = recorded({ effects: { setValue: { key: () => 'k' } }, onConflict: 'error' });
    refusing.engine.load([{ id: 'a', onInit: ['setValue(1)', 'setValue(2)'], onError: ['setValue(3)'] }]);
    refusing.engine.init();
    expect(refusing.batches).toEqual([]);
    expect(refusing.reports[0].outcome).toBe('refused');
    expect(refusing.reports[0].onError.runs).toEqual([]);
    expect(refusing.errors.map(([, info]) => info)).toEqual([{ phase: 'init' }]);
    const thenable = recorded({ sink: () => ({ then: () => undefined }) });
    thenable.engine.load([{ id: 'a', onInit: ['notify("a")'], onError: ['notify("a!")'] }]);
    thenable.engine.init();
    expect(thenable.reports[0].outcome).toBe('failed');
    expect(thenable.reports[0].error).toBeInstanceOf(TypeError);
    expect(thenable.reports[0].onError.runs).toEqual([]);
    expect(thenable.errors).toEqual([[thenable.reports[0].error, { phase: 'init' }]]);
  });

  it('ends there with no rule to run: facts is not called, and onRun hears of it with no run', () => {
    const { engine, batches, reports, counts } = recorded();
    engine.load([rule('c'), firing('e', ['notify("e")'])]);
    engine.init();
    expect(counts.facts).toBe(0);
    expect(batches).toEqual([]);
    expect(reports).toHaveLength(1);
    expect(reports[0].runs).toEqual([]);
    expect(reports[0].outcome).toBe('none');
  });

  it("ends the call, phase facts, when the facts port throws, gives facts that are not a plain object, or gives facts that throw as a filter's match reads them, and commits nothing", () => {
    const boom = new Error('boom');
    const { engine, batches, reports, errors } = recorded({
      facts: () => {
        throw boom;
      },
    });
    engine.load([{ id: 'a', onInit: ['notify("a")'] }]);
    engine.init();
    expect(batches).toEqual([]);
    expect(reports[0].outcome).toBe('none');
    expect(reports[0].error).toBe(boom);
    expect(errors).toEqual([[boom, { phase: 'facts' }]]);
    const array = recorded({ facts: () => [] });
    array.engine.load([{ id: 'a', onInit: ['notify("a")'] }]);
    array.engine.init();
    expect(array.batches).toEqual([]);
    expect(array.reports[0].error).toBeInstanceOf(TypeError);
    expect(array.errors).toEqual([[array.reports[0].error, { phase: 'facts' }]]);
    const fact = new Error('the host fact threw');
    const getter = recorded({
      facts: () => ({
        get tier(): string {
          throw fact;
        },
      }),
    });
    getter.engine.load([
      { id: 'a', onInit: ['notify("a")'] },
      { id: 'b', onInit: ['notify("b")'], filter: { match: { tier: 'gold' } } },
    ]);
    getter.engine.init();
    expect(getter.batches).toEqual([]);
    expect(getter.reports[0].error).toBe(fact);
    expect(getter.errors).toEqual([[fact, { phase: 'facts' }]]);
  });

  it('finishes the call when onRun throws, then throws that value from init() (D9)', () => {
    const thrown = new Error('onRun threw');
    const { engine, batches } = recorded({
      onRun: () => {
        throw thrown;
      },
    });
    engine.load([{ id: 'a', onInit: ['notify("a")'] }]);
    expect(() => engine.init()).toThrow(thrown);
    expect(batches).toEqual([[{ name: 'notify', args: ['a'] }]]);
  });

  it('queues an init() made while the engine runs an event, one level deeper, and an emit made while it runs one (R13)', () => {
    const holder: { engine?: RuleEngine } = {};
    const { engine, reports } = recorded({
      onRun: (report: RuleEngineReport) => {
        reports.push(report);
        if (report.event?.name === 'save') {
          holder.engine?.init();
        } else if (report.event === undefined && report.depth === 1) {
          holder.engine?.emit('after');
        }
      },
    });
    holder.engine = engine;
    engine.load([firing('a', ['notify("a")'], { onInit: ['notify("i")'] })]);
    engine.emit('save');
    expect(reports.map((report) => [report.event?.name, report.depth, report.outcome])).toEqual([
      ['save', 0, 'committed'],
      [undefined, 1, 'committed'],
      ['after', 2, 'none'],
    ]);
  });

  it('stops an init() at maxDepth, phase loop, with no event, and names an init() in a chain by its rules alone', () => {
    const holder: { engine?: RuleEngine } = {};
    const { engine, reports, errors } = recorded({
      maxDepth: 2,
      onRun: (report: RuleEngineReport) => {
        reports.push(report);
        if (report.depth < 2) {
          holder.engine?.init();
        }
      },
    });
    holder.engine = engine;
    engine.load([firing('a', ['notify("a")'], { onInit: ['notify("i")'] })]);
    engine.emit('save');
    expect(reports.map((report) => [report.event?.name, report.depth, report.outcome])).toEqual([
      ['save', 0, 'committed'],
      [undefined, 1, 'committed'],
      [undefined, 2, 'none'],
    ]);
    const [error, info] = errors[0];
    expect(errors).toHaveLength(1);
    expect(error).toBeInstanceOf(RangeError);
    expect((error as Error).message).toBe(
      'The init() call was not run: its chain of causes holds 2 events, and maxDepth is 2.'
    );
    expect(info).toEqual({ phase: 'loop', chain: [{ name: 'save', rules: ['a'] }, { rules: ['a'] }] });
    expect('event' in info).toBe(false);
    expect('name' in (info.chain ?? [])[1]).toBe(false);
    expect(reports[2].error).toBe(error);
  });

  it('throws a RangeError from an init() made while a callback runs for a refused event, and from an emit made while one runs for a refused init()', () => {
    const holder: { engine?: RuleEngine } = {};
    const messages: string[] = [];
    const attempt = (call: () => void): void => {
      try {
        call();
      } catch (error) {
        messages.push((error as Error).message);
      }
    };
    const { engine } = recorded({
      maxDepth: 1,
      onError: (_error: unknown, info: RuleEngineErrorInfo) => {
        if (info.phase === 'loop') {
          attempt(() => holder.engine?.init());
          attempt(() => holder.engine?.emit('x'));
        }
      },
      onRun: (report: RuleEngineReport) => {
        if (report.depth === 0 && report.event === undefined) {
          holder.engine?.init();
        } else if (report.depth === 0) {
          holder.engine?.emit('next');
        } else if (report.event !== undefined) {
          attempt(() => holder.engine?.init());
        }
      },
    });
    holder.engine = engine;
    engine.load([firing('a', ['notify("a")'], { onInit: ['notify("i")'] })]);
    engine.emit('save');
    engine.init();
    expect(messages).toEqual([
      'RuleEngine.init does not queue an init() call: the event "next", whose callback calls it, was refused ' +
        'by the loop guard.',
      'RuleEngine.emit does not queue the event "x": the event "next", whose callback emits it, was refused by ' +
        'the loop guard.',
      'RuleEngine.init does not queue an init() call: the event "next", whose callback calls it, was refused ' +
        'by the loop guard.',
      'RuleEngine.init does not queue an init() call: the init() call, whose callback calls it, was refused by ' +
        'the loop guard.',
      'RuleEngine.emit does not queue the event "x": the init() call, whose callback emits it, was refused by ' +
        'the loop guard.',
    ]);
  });
});
