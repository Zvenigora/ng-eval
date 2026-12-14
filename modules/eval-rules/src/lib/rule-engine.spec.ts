import { createRuleEngine, type RuleEngineOptions } from './rule-engine';

/**
 * `createRuleEngine` and `load`: the Phase 13 plan's § 3.2 and § 3.3, its
 * step 2's exit criteria, and R8 through the engine's `effects`.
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
  it('returns a frozen engine whose one member is load, from facts and sink alone', () => {
    const engine = createRuleEngine(PORTS);
    expect(Object.keys(engine)).toEqual(['load']);
    expect(typeof engine.load).toBe('function');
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
      })
    ).not.toThrow();
    expect(() =>
      create({ ...PORTS, functions: undefined, effects: undefined, statements: undefined, colonIdentifiers: undefined })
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
        `statements?, colonIdentifiers? }: this is ${shape}.`
      );
    }
  });

  it('throws a TypeError for an own key it does not define, a symbol or a non-enumerable one included', () => {
    const message = (key: string): string =>
      `createRuleEngine's options have no field ${key}: they are facts, sink, functions, effects, statements ` +
      'and colonIdentifiers.';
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
      message: 'The id "a" is also the id of the rule at [0]: the rules of a set have distinct ids.',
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

  it("compiles each rule with the engine's effects, functions, statements and colonIdentifiers", () => {
    const effect = { id: 'r', onInit: ['notify(1)'] };
    expect(createRuleEngine({ ...PORTS, effects: { notify: {} } }).load([effect])).toEqual({ ok: true, problems: [] });
    expect(createRuleEngine(PORTS).load([effect]).problems.map((problem) => [problem.code, problem.path])).toEqual([
      ['invalid-effect-item', '[0].onInit[0]'],
    ]);
    expect(createRuleEngine({ ...PORTS, functions: { calc: () => 1 } }).load([rule('a')]).problems).toEqual([
      {
        code: 'invalid-declaration',
        path: '[0].options.functions[0]',
        message: 'A function cannot be declared as "calc": calc is a reserved name.',
      },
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
      expect(error.message).toBe(`RuleEngine.load takes the rules as an array: this is ${shape}.`);
    }
  });
});
