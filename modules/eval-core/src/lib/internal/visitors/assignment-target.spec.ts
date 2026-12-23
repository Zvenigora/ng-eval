import { AnyNode, AssignmentExpression, ExpressionStatement, Identifier, Program } from 'acorn';
import { EvalContext, EvalHooks, EvalKnownOptions, EvalScope, EvalState, createDependencyTracker } from '../classes/eval';
import { Registry } from '../classes/common';
import { evaluate, parse } from '../functions';

/**
 * A characterisation of assignment targets: what a target evaluates, reads,
 * calls, reports and writes (`docs/a45/plan.md`; `docs/backlog.md` A45 part 2
 * and A44). From 0.14.0 a target is not walked and is evaluated once, before
 * the right side; `=` reads nothing of it, a compound or logical operator reads
 * it once, and under `caseInsensitive` a member write reaches the key the
 * lookup matched.
 *
 * Nothing else in the three suites pins this. The plan's prototype of the
 * change left every existing case green (its M4), so this spec was written
 * first, pinning 0.13.3, and the plan's steps 2 and 3 rewrote the rows each
 * changed, 1:1. Each row's expectations are recorded by hand, from the plan's
 * measurements, and never computed from the implementation.
 *
 * Every row runs in both case modes, and carries per mode:
 *
 * - `today`, the outcome the evaluator gives;
 * - `js`, JavaScript's outcome, checked against the native arm: the row's own
 *   source run natively, or under `caseInsensitive` a case-variant row's
 *   `nativeAs`, the same assignment written by hand in the data's spelling.
 *   A row JavaScript has no answer for says so, with its reason;
 * - its marks. `held` names the register entry that keeps a row from
 *   JavaScript's outcome, with the outcome it keeps, and `design` the decision
 *   a deviation is. The marks are in each case's name.
 *
 * The native arm runs the source in sloppy mode under `with`, over a proxy that
 * holds every name, so a name the data lacks reads as `undefined` and is
 * written onto the data, as the evaluator does, and nothing reaches a global.
 * `this` is the data. The evaluator's context is built from the data as a
 * caller builds one, so under `caseInsensitive` a plain object is copied into a
 * `Registry`, and the store is read back through the context.
 */
describe('assignment targets (A45 part 2, A44): today, pinned', () => {

  /** Parses to the whole `Program` at ES2022, where logical assignment is. */
  const programOf = (source: string): AnyNode =>
    parse(source, { ecmaVersion: 2022, extractExpressions: false }) as AnyNode;

  type Mode = 'cs' | 'ci';
  type PerMode<T> = { cs: T; ci: T };
  type Outcome = Record<string, unknown>;

  /** One run, and what can be read of it afterwards. */
  interface Ran {
    value?: unknown;
    threw?: string;
    /** A key, read through the context or, natively, off the data. */
    read: (key: string) => unknown;
    /** The store's own keys: the data, or the `caseInsensitive` copy. */
    keys: () => unknown[];
    /** Whether `key` is an own JavaScript property of a `Registry` store, beside its map. */
    stray: (key: string) => boolean;
    /** A second source, run on the same context or data. */
    later: (source: string) => unknown;
  }

  interface Engine {
    native: boolean;
    /**
     * `arm` runs after the context is built and before the source runs. A
     * host-built AST, in place of a source, has no native run.
     */
    run(source: string | AnyNode, data: Record<string, unknown>, options: EvalKnownOptions,
      arm?: (context?: EvalContext, state?: EvalState) => void): Ran;
  }

  const attempt = (run: () => unknown): { value?: unknown; threw?: string } => {
    try {
      return { value: run() };
    } catch (error) {
      return { threw: error instanceof Error ? error.message : String(error) };
    }
  };

  const evaluator: Engine = {
    native: false,
    run: (source, data, options, arm) => {
      const context = EvalContext.fromContext(data, options);
      const state = EvalState.fromContext(context, options);
      arm?.(context, state);
      const ran = attempt(() => evaluate(typeof source === 'string' ? programOf(source) : source, state));
      const store = context.original;
      return {
        ...ran,
        read: key => context.get(key),
        keys: () => store instanceof Registry ? [...store.keys] : Object.keys(store),
        stray: key => store instanceof Registry && Object.prototype.hasOwnProperty.call(store, key),
        later: text => evaluate(programOf(text), EvalState.fromContext(context, options)),
      };
    },
  };

  const nativeEngine: Engine = {
    native: true,
    run: (source, data, _options, arm) => {
      if (typeof source !== 'string') {
        throw new Error('A host-built AST has no native run');
      }
      const scope = new Proxy(data, { has: (_target, key) => typeof key === 'string' });
      const run = (text: string): unknown =>
        new Function('scope', `with (scope) { return (${text}); }`).call(data, scope);
      arm?.();
      return {
        ...attempt(() => run(source)),
        read: key => data[key],
        keys: () => Object.keys(data),
        stray: () => false,
        later: text => run(text),
      };
    },
  };

  /** A row's fixture, built fresh per call, run on `engine`, and what it observed. */
  type Observe = (engine: Engine, source: string, options: EvalKnownOptions) => Outcome;

  type Js = { native: Outcome } | { none: string };

  /** A row whose outcome after its step is still not JavaScript's, and the entry that keeps it so. */
  interface Hold {
    under: 'A56';
    after: Outcome;
  }

  interface Row {
    source: string;
    observe: Observe;
    today: PerMode<Outcome>;
    js: PerMode<Js>;
    /** Under `caseInsensitive`, the assignment in the data's spelling, written by hand. */
    nativeAs?: string;
    held?: Partial<PerMode<Hold>>;
    design?: Partial<PerMode<string>>;
    /** The fixture, where two rows of a group share a source, so that every case's name is its own. */
    label?: string;
  }

  const both = <T>(value: T): PerMode<T> => ({ cs: value, ci: value });
  const native = (outcome: Outcome): Js => ({ native: outcome });
  const none = (reason: string): Js => ({ none: reason });

  const outcome = (ran: Ran, shown: (value: unknown) => unknown = value => value): Outcome =>
    ran.threw !== undefined ? { threw: ran.threw } : { value: shown(ran.value) };

  /**
   * The native arm. Probe (iii) replaces its body with
   * `row.observe(evaluator, row.source, options)`, the evaluator's own result,
   * so every row whose `today` differs from JavaScript's goes red: the arm is a
   * separate producer, and not the evaluator read twice.
   */
  const nativeArm = (row: Row, source: string, options: EvalKnownOptions): Outcome =>
    row.observe(nativeEngine, source, options);

  const dangerousProperty = (name: string) => `Access to dangerous property "${name}" is blocked for security reasons`;
  const dangerousFunction = 'Access to dangerous function "fetch" is blocked for security reasons';
  const contextWrite = 'Write to the evaluation context is blocked for security reasons';
  const scopeWrite = 'Write to an evaluation scope is blocked';
  const nonObject = (type: string) => `Cannot set property on non-object: ${type}`;
  const copied = 'a write into the caseInsensitive copy';
  const copiedRead = 'a read of the caseInsensitive copy, the getter read once when it was made';
  const scopeRefused = 'A51, a write to an evaluation scope refused';
  const limit = 'A49, a documented limit: a getter or lookup count is not the contract';

  /** A class instance whose `g` is an accessor on its prototype, logging each call. */
  const accessorInstance = (log: string[], initial: unknown): object => {
    let held = initial;
    class C {
      get g(): unknown { log.push('get g'); return held; }
      set g(value: unknown) { log.push(`set g=${String(value)}`); held = value; }
    }
    return new C();
  };

  /**
   * `observe` with a read hook registered, one that does nothing. Up to 0.16.3
   * an identifier read dispatched to a hook resolved its key again, so a getter
   * or a lookup on the way was called once more (`docs/backlog-retired.md` A49);
   * since A68 the counts here are those without a hook. JavaScript has no hooks;
   * the native arm runs as without one.
   */
  const withReadHook = (observe: Observe): Observe => (engine, source, options) => {
    const hooks = new EvalHooks();
    hooks.onRead(() => undefined);
    return observe(engine, source, { ...options, hooks } as EvalKnownOptions);
  };

  /**
   * An accessor on the context itself, `name` holding `initial`, counting its
   * calls once armed. Under `caseInsensitive` the copy reads it before the walk,
   * so the counts start after the context is built.
   */
  const contextAccessor = (name: string, initial: unknown): Observe => (engine, source, options) => {
    const counts = { get: 0, set: 0 };
    let held = initial;
    let armed = false;
    const data: Record<string, unknown> = {};
    Object.defineProperty(data, name, {
      get: () => { counts.get += armed ? 1 : 0; return held; },
      set: (value: unknown) => { counts.set += armed ? 1 : 0; held = value; },
      enumerable: true,
      configurable: true,
    });
    const ran = engine.run(source, data, options, () => { armed = true; });
    return { ...outcome(ran), ...counts };
  };

  // --- E (M1a): getters, setters, calls and order ---------------------------

  /**
   * `o.g` an own accessor holding `initial`; `t` a proxy over `{ x: 10 }`
   * logging `get` and `set`; `getObj` returning `t`, `k` returning `'x'` and `f`
   * returning `5`, each logging its call.
   */
  const effects = (initial: number): Observe => (engine, source, options) => {
    const log: string[] = [];
    let held: unknown = initial;
    const o = {
      get g(): unknown { log.push('get g'); return held; },
      set g(value: unknown) { log.push(`set g=${String(value)}`); held = value; },
    };
    const t = new Proxy({ x: 10 } as Record<string, unknown>, {
      get: (target, key, receiver) => {
        if (typeof key === 'string') {
          log.push(`get ${key}`);
        }
        return Reflect.get(target, key, receiver);
      },
      set: (target, key, value, receiver) => {
        log.push(`set ${String(key)}=${String(value)}`);
        return Reflect.set(target, key, value, receiver);
      },
    });
    const getObj = () => { log.push('getObj'); return t; };
    const k = () => { log.push('k'); return 'x'; };
    const f = () => { log.push('f'); return 5; };
    const ran = engine.run(source, { o, t, getObj, k, f }, options);
    return { ...outcome(ran), log };
  };

  const E: Row[] = [
    {
      source: 'o.g = 1', observe: effects(1),
      today: both({ value: 1, log: ['set g=1'] }),
      js: both(native({ value: 1, log: ['set g=1'] })),
    },
    {
      source: 'o.g += 1', observe: effects(1),
      today: both({ value: 2, log: ['get g', 'set g=2'] }),
      js: both(native({ value: 2, log: ['get g', 'set g=2'] })),
    },
    {
      source: 'o.g &&= 1', observe: effects(1),
      today: both({ value: 1, log: ['get g', 'set g=1'] }),
      js: both(native({ value: 1, log: ['get g', 'set g=1'] })),
    },
    {
      source: 'o.g ||= 1', observe: effects(0),
      today: both({ value: 1, log: ['get g', 'set g=1'] }),
      js: both(native({ value: 1, log: ['get g', 'set g=1'] })),
    },
    {
      source: 'o.g ??= 1', observe: effects(1),
      today: both({ value: 1, log: ['get g'] }),
      js: both(native({ value: 1, log: ['get g'] })),
    },
    {
      source: 'getObj().x = 1', observe: effects(1),
      today: both({ value: 1, log: ['getObj', 'set x=1'] }),
      js: both(native({ value: 1, log: ['getObj', 'set x=1'] })),
    },
    {
      source: 't[k()] = f()', observe: effects(1),
      today: both({ value: 5, log: ['k', 'f', 'set x=5'] }),
      js: both(native({ value: 5, log: ['k', 'f', 'set x=5'] })),
    },
    {
      source: 'getObj()[k()] = f()', observe: effects(1),
      today: both({ value: 5, log: ['getObj', 'k', 'f', 'set x=5'] }),
      js: both(native({ value: 5, log: ['getObj', 'k', 'f', 'set x=5'] })),
    },
    {
      source: 'getObj()[k()] += f()', observe: effects(1),
      today: both({ value: 15, log: ['getObj', 'k', 'get x', 'f', 'set x=15'] }),
      js: both(native({ value: 15, log: ['getObj', 'k', 'get x', 'f', 'set x=15'] })),
    },
    {
      source: 'getObj()[k()] ||= f()', observe: effects(1),
      today: both({ value: 10, log: ['getObj', 'k', 'get x'] }),
      js: both(native({ value: 10, log: ['getObj', 'k', 'get x'] })),
    },
    {
      source: 'getObj()[k()] &&= f()', observe: effects(1),
      today: both({ value: 5, log: ['getObj', 'k', 'get x', 'f', 'set x=5'] }),
      js: both(native({ value: 5, log: ['getObj', 'k', 'get x', 'f', 'set x=5'] })),
    },
    {
      source: 'getObj().x++', observe: effects(1),
      today: both({ value: 10, log: ['getObj', 'get x', 'set x=11'] }),
      js: both(native({ value: 10, log: ['getObj', 'get x', 'set x=11'] })),
    },
  ];

  // --- F (M1b): a listed function as the target -----------------------------

  /**
   * `fetch`, and `obj.fetch`, a listed function. jsdom has no global `fetch`,
   * so it is one bound under the listed name, which the funnel refuses by its
   * name, as part 1's pin does. `fetch ||= 1` is not here: part 1 pins it.
   */
  const funnelled: Observe = (engine, source, options) => {
    const listed = function fetch(): void { return undefined; }.bind(null);
    const obj: Record<string, unknown> = { fetch: listed };
    const shown = (value: unknown) => value === listed ? 'the listed function' : value;
    const ran = engine.run(source, { fetch: listed, obj }, options);
    return { ...outcome(ran, shown), fetch: shown(ran.read('fetch')), objFetch: shown(obj['fetch']) };
  };

  const listed = 'the listed function';
  const listedPlusOne = 'function () { [native code] }1';

  const F: Row[] = [
    {
      source: 'fetch = 1', observe: funnelled,
      today: both({ value: 1, fetch: 1, objFetch: listed }),
      js: both(native({ value: 1, fetch: 1, objFetch: listed })),
    },
    {
      source: 'obj.fetch = 1', observe: funnelled,
      today: both({ value: 1, fetch: listed, objFetch: 1 }),
      js: both(native({ value: 1, fetch: listed, objFetch: 1 })),
    },
    {
      source: 'fetch += 1', observe: funnelled,
      today: both({ threw: dangerousFunction, fetch: listed, objFetch: listed }),
      js: both(native({ value: listedPlusOne, fetch: listedPlusOne, objFetch: listed })),
      design: both('the funnel'),
    },
    {
      source: 'obj.fetch += 1', observe: funnelled,
      today: both({ threw: dangerousFunction, fetch: listed, objFetch: listed }),
      js: both(native({ value: listedPlusOne, fetch: listed, objFetch: listedPlusOne })),
      design: both('the funnel'),
    },
    {
      source: 'obj.fetch ||= 1', observe: funnelled,
      today: both({ threw: dangerousFunction, fetch: listed, objFetch: listed }),
      js: both(native({ value: listed, fetch: listed, objFetch: listed })),
      design: both('the funnel'),
    },
    {
      source: 'obj.fetch &&= 1', observe: funnelled,
      today: both({ threw: dangerousFunction, fetch: listed, objFetch: listed }),
      js: both(native({ value: 1, fetch: listed, objFetch: 1 })),
      design: both('the funnel'),
    },
    {
      source: 'fetch++', observe: funnelled,
      today: both({ value: NaN, fetch: NaN, objFetch: listed }),
      js: both(native({ value: NaN, fetch: NaN, objFetch: listed })),
    },
    {
      source: 'obj.fetch++', observe: funnelled,
      today: both({ value: NaN, fetch: listed, objFetch: NaN }),
      js: both(native({ value: NaN, fetch: listed, objFetch: NaN })),
    },
  ];

  // --- B (M1c, M8a-M8c): blocklisted names, the resolver's edges -----------

  /**
   * `o` an empty object, `s` a string, `n` `null`, `u` `undefined`, `fn` a
   * function with an own `x`, and `f` returning `5` and counting its calls.
   * `keys` is the store's keys, and `caller` the caller's own object's: the
   * same object case-sensitive, and under `caseInsensitive` the object the
   * copy was made from.
   */
  const blocked: Observe = (engine, source, options) => {
    const o: Record<string, unknown> = {};
    const fn = Object.assign(() => undefined, { x: 1 });
    const f = Object.assign(() => { f.calls += 1; return 5; }, { calls: 0 });
    const data: Record<string, unknown> = { o, s: 'str', n: null, u: undefined, fn, f };
    const ran = engine.run(source, data, options);
    return {
      ...outcome(ran), calls: f.calls, o: Object.keys(o), fn: Object.keys(fn), keys: ran.keys(), caller: Object.keys(data),
    };
  };

  const keys = ['o', 's', 'n', 'u', 'fn', 'f'];
  const untouched = { calls: 0, o: [], fn: ['x'], keys, caller: keys };
  /** `name` written onto the caller's object, which is the store. */
  const wrote = (name: string) => ({ keys: [...keys, name], caller: [...keys, name] });
  /** `name` written into the `caseInsensitive` copy, and the caller's object left as it was. */
  const intoCopy = (name: string) => ({ keys: [...keys, name], caller: keys });

  /**
   * The data `make` builds, beside `f` returning `5` and counting its calls.
   * `o` is the keys of the data's `o`, if it holds one, and `caller` the
   * caller's own object's keys.
   */
  const beforeRight = (make: () => Record<string, unknown>): Observe => (engine, source, options) => {
    const f = Object.assign(() => { f.calls += 1; return 5; }, { calls: 0 });
    const data: Record<string, unknown> = { ...make(), f };
    const ran = engine.run(source, data, options);
    const o = data['o'];
    return { ...outcome(ran), calls: f.calls, o: o ? Object.keys(o as object) : [], caller: Object.keys(data) };
  };

  const B: Row[] = [
    {
      source: 'constructor = 1', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('constructor') }),
      js: both(native({ ...untouched, value: 1, ...wrote('constructor') })),
      design: both('the blocklist'),
    },
    {
      source: '__proto__ = 1', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('__proto__') }),
      js: both(native({ ...untouched, value: 1 })),
      design: both('the blocklist'),
    },
    {
      source: 'toString = 1', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('toString') }),
      js: both(native({ ...untouched, value: 1, ...wrote('toString') })),
      design: both('the blocklist'),
    },
    {
      source: 'constructor += 1', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('constructor') }),
      js: both(native({ ...untouched, value: 'function Object() { [native code] }1', ...wrote('constructor') })),
      design: both('the blocklist'),
    },
    {
      source: 'o.constructor = 1', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('constructor') }),
      js: both(native({ ...untouched, value: 1, o: ['constructor'] })),
      design: both('the blocklist'),
    },
    {
      source: 'o.__proto__ = 1', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('__proto__') }),
      js: both(native({ ...untouched, value: 1 })),
      design: both('the blocklist'),
    },
    {
      source: 'o["__proto__"] = 1', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('__proto__') }),
      js: both(native({ ...untouched, value: 1 })),
      design: both('the blocklist'),
    },
    {
      source: 'o.constructor++', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('constructor') }),
      js: both(native({ ...untouched, value: NaN, o: ['constructor'] })),
      design: both('the blocklist'),
    },
    {
      // Up to 0.13.3 it wrote onto the caller's object case-sensitive, and
      // into the copy under `caseInsensitive`: an update checked no name (D8).
      source: 'constructor++', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('constructor') }),
      js: both(native({ ...untouched, value: NaN, ...wrote('constructor') })),
      design: both('the blocklist'),
    },
    {
      // Up to 0.13.3 the copy, a `Registry`, took `__proto__` as a map key
      // like any other under `caseInsensitive`.
      source: '__proto__++', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('__proto__') }),
      js: both(native({ ...untouched, value: NaN })),
      design: both('the blocklist'),
    },
    {
      source: 'toString++', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('toString') }),
      js: both(native({ ...untouched, value: NaN, ...wrote('toString') })),
      design: both('the blocklist'),
    },
    {
      // Not a blocklisted name, and the copy holds no `constructor` to match.
      source: 'CONSTRUCTOR = 1', observe: blocked,
      today: {
        cs: { ...untouched, value: 1, ...wrote('CONSTRUCTOR') },
        ci: { ...untouched, value: 1, ...intoCopy('CONSTRUCTOR') },
      },
      js: both(native({ ...untouched, value: 1, ...wrote('CONSTRUCTOR') })),
      design: { ci: copied },
    },
    {
      // Under `caseInsensitive` the lookup matches `constructor` on the
      // prototype, and the resolved-key check refuses it.
      source: 'o.CONSTRUCTOR = 1', observe: blocked, nativeAs: 'o.constructor = 1',
      today: {
        cs: { ...untouched, value: 1, o: ['CONSTRUCTOR'] },
        ci: { ...untouched, threw: dangerousProperty('constructor') },
      },
      js: {
        cs: native({ ...untouched, value: 1, o: ['CONSTRUCTOR'] }),
        ci: native({ ...untouched, value: 1, o: ['constructor'] }),
      },
      design: { ci: 'the resolved-key check' },
    },
    {
      source: 's.constructor = 1', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('constructor') }),
      js: both(native({ ...untouched, value: 1 })),
      design: both('the primitive blocklist'),
    },
    {
      source: 's.x = 1', observe: blocked,
      today: both({ ...untouched, threw: nonObject('string') }),
      js: both(native({ ...untouched, value: 1 })),
      design: both("safeSetProperty's message"),
    },
    {
      // Under `caseInsensitive` `n` read as `undefined` up to 0.13.3, so the
      // message said `undefined` there (A52). It reads as `null` in both modes.
      source: 'n.x = 1', observe: blocked,
      today: both({ ...untouched, threw: nonObject('object') }),
      js: both(native({ ...untouched, threw: "Cannot set properties of null (setting 'x')" })),
      design: both("safeSetProperty's message"),
    },
    {
      source: 'u.x = 1', observe: blocked,
      today: both({ ...untouched, threw: nonObject('undefined') }),
      js: both(native({ ...untouched, threw: "Cannot set properties of undefined (setting 'x')" })),
      design: both("safeSetProperty's message"),
    },
    {
      // A function's key is never matched, on the read path either: the
      // lookup runs for an object only. So `X` is created beside `x` in both
      // modes, and the native arm is the row's own source.
      source: 'fn.X = 1', observe: blocked,
      today: both({ ...untouched, value: 1, fn: ['x', 'X'] }),
      js: both(native({ ...untouched, value: 1, fn: ['x', 'X'] })),
    },
    {
      source: 'o.__proto__ = f()', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('__proto__') }),
      js: both(native({ ...untouched, value: 5, calls: 1 })),
      design: both('the blocklist, before the right side'),
    },
    {
      source: 'o.constructor = f()', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('constructor') }),
      js: both(native({ ...untouched, value: 5, calls: 1, o: ['constructor'] })),
      design: both('the blocklist, before the right side'),
    },
    {
      source: 'this.constructor = f()', observe: blocked,
      today: both({ ...untouched, threw: dangerousProperty('constructor') }),
      js: both(native({ ...untouched, value: 5, calls: 1, ...wrote('constructor') })),
      design: both('the blocklist, before the right side'),
    },
    // Step 3's review, W3: the resolver's three checks that `safeSetProperty`
    // repeats after the right side, so only `f`'s call count attributes them.
    {
      // The `EvalScope` branch's blocklist check. Natively a primitive
      // assigned to `__proto__` is ignored.
      source: 'ns.__proto__ = f()', observe: beforeRight(() => ({ ns: new EvalScope({ k: 1 }, { global: true }) })),
      today: both({ threw: dangerousProperty('__proto__'), calls: 0, o: [], caller: ['ns', 'f'] }),
      js: both(native({ value: 5, calls: 1, o: [], caller: ['ns', 'f'] })),
      design: both('the blocklist, before the right side'),
    },
    {
      // The plain branch's matched-key check: under `caseInsensitive` the key
      // matches `constructor` on `o`'s prototype. Case-sensitive it is
      // another name, and written.
      source: 'o.CONSTRUCTOR = f()', observe: beforeRight(() => ({ o: {} })), nativeAs: 'o.constructor = f()',
      today: {
        cs: { value: 5, calls: 1, o: ['CONSTRUCTOR'], caller: ['o', 'f'] },
        ci: { threw: dangerousProperty('constructor'), calls: 0, o: [], caller: ['o', 'f'] },
      },
      js: {
        cs: native({ value: 5, calls: 1, o: ['CONSTRUCTOR'], caller: ['o', 'f'] }),
        ci: native({ value: 5, calls: 1, o: ['constructor'], caller: ['o', 'f'] }),
      },
      design: { ci: 'the resolved-key check, before the right side' },
    },
    {
      // The context branch's matched-key check: under `caseInsensitive`
      // `getKey` matches the context's own `constructor`. Case-sensitive the
      // context holds no `CONSTRUCTOR`, so the write reaches the context
      // itself, after the right side (A42).
      source: 'this.CONSTRUCTOR = f()', observe: beforeRight(() => ({ constructor: 1 })),
      nativeAs: 'this.constructor = f()',
      today: {
        cs: { threw: contextWrite, calls: 1, o: [], caller: ['constructor', 'f'] },
        ci: { threw: dangerousProperty('constructor'), calls: 0, o: [], caller: ['constructor', 'f'] },
      },
      js: {
        cs: native({ value: 5, calls: 1, o: [], caller: ['constructor', 'f', 'CONSTRUCTOR'] }),
        ci: native({ value: 5, calls: 1, o: [], caller: ['constructor', 'f'] }),
      },
      design: { cs: 'A42, a write to the context', ci: 'the resolved-key check, before the right side' },
    },
  ];

  // --- A (M1e, M1f's c.G = 1): the key a member write reaches ---------------

  /** `obj` holding `x`, and `c` an instance with a prototype accessor `g`. */
  const matched: Observe = (engine, source, options) => {
    const log: string[] = [];
    const obj: Record<string, unknown> = { x: 1 };
    const c = accessorInstance(log, 1);
    const ran = engine.run(source, { obj, c }, options);
    return { ...outcome(ran), obj: { ...obj }, c: Object.keys(c), log };
  };

  const plain = { obj: { x: 1 }, c: [], log: [] };
  const created = { ...plain, obj: { x: 1, X: 2 } };
  const corrected = { ...plain, obj: { x: 2 } };
  const readUndefined = "Cannot read properties of undefined (reading 'X')";

  const A: Row[] = [
    {
      source: 'OBJ.X = 2', observe: matched, nativeAs: 'obj.x = 2',
      today: { cs: { ...plain, threw: nonObject('undefined') }, ci: { ...corrected, value: 2 } },
      js: {
        cs: native({ ...plain, threw: "Cannot set properties of undefined (setting 'X')" }),
        ci: native({ ...corrected, value: 2 }),
      },
      design: { cs: "safeSetProperty's message" },
    },
    {
      source: 'obj.X = 2', observe: matched, nativeAs: 'obj.x = 2',
      today: { cs: { ...created, value: 2 }, ci: { ...corrected, value: 2 } },
      js: { cs: native({ ...created, value: 2 }), ci: native({ ...corrected, value: 2 }) },
    },
    {
      source: 'obj["X"] = 2', observe: matched, nativeAs: 'obj["x"] = 2',
      today: { cs: { ...created, value: 2 }, ci: { ...corrected, value: 2 } },
      js: { cs: native({ ...created, value: 2 }), ci: native({ ...corrected, value: 2 }) },
    },
    {
      source: 'OBJ.X += 1', observe: matched, nativeAs: 'obj.x += 1',
      today: { cs: { ...plain, threw: nonObject('undefined') }, ci: { ...corrected, value: 2 } },
      js: { cs: native({ ...plain, threw: readUndefined }), ci: native({ ...corrected, value: 2 }) },
      design: { cs: "safeSetProperty's message" },
    },
    {
      source: '++OBJ.X', observe: matched, nativeAs: '++obj.x',
      today: { cs: { ...plain, threw: nonObject('undefined') }, ci: { ...corrected, value: 2 } },
      js: { cs: native({ ...plain, threw: readUndefined }), ci: native({ ...corrected, value: 2 }) },
      design: { cs: "safeSetProperty's message" },
    },
    {
      source: 'OBJ.X++', observe: matched, nativeAs: 'obj.x++',
      today: { cs: { ...plain, threw: nonObject('undefined') }, ci: { ...corrected, value: 1 } },
      js: { cs: native({ ...plain, threw: readUndefined }), ci: native({ ...corrected, value: 1 }) },
      design: { cs: "safeSetProperty's message" },
    },
    {
      source: 'obj.X &&= 2', observe: matched, nativeAs: 'obj.x &&= 2',
      today: { cs: { ...plain, value: undefined }, ci: { ...corrected, value: 2 } },
      js: { cs: native({ ...plain, value: undefined }), ci: native({ ...corrected, value: 2 }) },
    },
    {
      source: 'obj.X ||= 2', observe: matched, nativeAs: 'obj.x ||= 2',
      today: { cs: { ...created, value: 2 }, ci: { ...plain, value: 1 } },
      js: { cs: native({ ...created, value: 2 }), ci: native({ ...plain, value: 1 }) },
    },
    {
      source: 'obj.Y = 2', observe: matched,
      today: both({ ...plain, value: 2, obj: { x: 1, Y: 2 } }),
      js: both(native({ ...plain, value: 2, obj: { x: 1, Y: 2 } })),
    },
    {
      source: 'c.G = 1', observe: matched, nativeAs: 'c.g = 1',
      today: {
        cs: { ...plain, value: 1, c: ['G'] },
        ci: { ...plain, value: 1, log: ['set g=1'] },
      },
      js: {
        cs: native({ ...plain, value: 1, c: ['G'] }),
        ci: native({ ...plain, value: 1, log: ['set g=1'] }),
      },
    },
    {
      source: 'obj.x = 2', observe: matched,
      today: both({ ...corrected, value: 2 }),
      js: both(native({ ...corrected, value: 2 })),
    },
  ];

  // --- R (M2): read events, node hooks and the trace ------------------------

  /**
   * Reads as `kind:key@path`, the dependency set, the node-hook sequence and
   * the trace's types, `Program` and `ExpressionStatement` left out.
   */
  const observed = (make: () => Record<string, unknown>): Observe => (engine, source, options) => {
    const reads: string[] = [];
    const nodes: string[] = [];
    const tracker = createDependencyTracker();
    let traced: EvalState | undefined;
    const kept = (type: string) => type !== 'Program' && type !== 'ExpressionStatement';
    const ran = engine.run(source, make(), options, (_context, state) => {
      if (!state) {
        return;
      }
      traced = state;
      state.hooks.onRead(event =>
        reads.push(`${event.kind}:${String(event.key)}@${event.path ?? '-'}${event.scoped ? ' scoped' : ''}`));
      state.hooks.on('before', '*', event => { if (kept(event.node.type)) nodes.push(`before ${event.node.type}`); });
      state.hooks.on('after', '*', event => { if (kept(event.node.type)) nodes.push(`after ${event.node.type}`); });
      tracker.install(state.hooks);
    });
    const trace = Array.from(traced?.result.trace ?? [], item => item.type).filter(kept);
    return { ...outcome(ran), reads, dependencies: [...tracker.dependencies], nodes, trace };
  };

  const onX = observed(() => ({ x: 0 }));
  const onAB = observed(() => ({ a: { b: 0 } }));
  const onABC = observed(() => ({ a: { b: { c: 0 } } }));
  const onAK = observed(() => ({ a: { b: 0 }, k: 'b' }));
  const noHooks = none('read events, node hooks and the trace are the evaluator\'s own; the plan\'s § 3.6 makes M2\'s prototype column the contract');

  /** An `=` target, not walked and not read: M2's prototype column. */
  const identifierWritten = {
    reads: [],
    dependencies: [],
    nodes: ['before AssignmentExpression', 'before Literal', 'after Literal', 'after AssignmentExpression'],
    trace: ['Literal', 'AssignmentExpression'],
  };
  const memberWritten = {
    reads: ['identifier:a@a'],
    dependencies: ['a'],
    nodes: ['before AssignmentExpression', 'before Identifier', 'after Identifier', 'before Literal',
      'after Literal', 'after AssignmentExpression'],
    trace: ['Identifier', 'Literal', 'AssignmentExpression'],
  };
  const chainWritten = {
    reads: ['identifier:a@a', 'member:b@a.b'],
    dependencies: ['a', 'a.b'],
    nodes: ['before AssignmentExpression', 'before MemberExpression', 'before Identifier', 'after Identifier',
      'after MemberExpression', 'before Literal', 'after Literal', 'after AssignmentExpression'],
    trace: ['Identifier', 'MemberExpression', 'Literal', 'AssignmentExpression'],
  };
  const computedWritten = {
    reads: ['identifier:a@a', 'identifier:k@k'],
    dependencies: ['a', 'k'],
    nodes: ['before AssignmentExpression', 'before Identifier', 'after Identifier', 'before Identifier',
      'after Identifier', 'before Literal', 'after Literal', 'after AssignmentExpression'],
    trace: ['Identifier', 'Identifier', 'Literal', 'AssignmentExpression'],
  };
  /** An identifier update, which reads its operand once (D9) and walks nothing. */
  const identifierUpdated = {
    reads: ['identifier:x@x'],
    dependencies: ['x'],
    nodes: ['before UpdateExpression', 'after UpdateExpression'],
    trace: ['UpdateExpression'],
  };
  /** A compound target read once and not walked: M2's prototype column. */
  const identifierRead = {
    reads: ['identifier:x@x'],
    dependencies: ['x'],
    nodes: ['before AssignmentExpression', 'before Literal', 'after Literal', 'after AssignmentExpression'],
    trace: ['Literal', 'AssignmentExpression'],
  };
  const memberReadOnce = {
    reads: ['identifier:a@a', 'member:b@a.b'],
    dependencies: ['a', 'a.b'],
    nodes: ['before AssignmentExpression', 'before Identifier', 'after Identifier', 'before Literal',
      'after Literal', 'after AssignmentExpression'],
    trace: ['Identifier', 'Literal', 'AssignmentExpression'],
  };
  const chainReadOnce = {
    reads: ['identifier:a@a', 'member:b@a.b', 'member:c@a.b.c'],
    dependencies: ['a', 'a.b', 'a.b.c'],
    nodes: ['before AssignmentExpression', 'before MemberExpression', 'before Identifier', 'after Identifier',
      'after MemberExpression', 'before Literal', 'after Literal', 'after AssignmentExpression'],
    trace: ['Identifier', 'MemberExpression', 'Literal', 'AssignmentExpression'],
  };
  const computedReadOnce = {
    reads: ['identifier:a@a', 'identifier:k@k', 'member:b@-'],
    dependencies: ['a', 'k'],
    nodes: ['before AssignmentExpression', 'before Identifier', 'after Identifier', 'before Identifier',
      'after Identifier', 'before Literal', 'after Literal', 'after AssignmentExpression'],
    trace: ['Identifier', 'Identifier', 'Literal', 'AssignmentExpression'],
  };

  const R: Row[] = [
    { source: 'x = 1', observe: onX, today: both({ value: 1, ...identifierWritten }), js: both(noHooks) },
    { source: 'x += 1', observe: onX, today: both({ value: 1, ...identifierRead }), js: both(noHooks) },
    { source: 'x ||= 1', observe: onX, today: both({ value: 1, ...identifierRead }), js: both(noHooks) },
    { source: 'x++', observe: onX, today: both({ value: 0, ...identifierUpdated }), js: both(noHooks) },
    { source: '++x', observe: onX, today: both({ value: 1, ...identifierUpdated }), js: both(noHooks) },
    { source: 'a.b = 1', observe: onAB, today: both({ value: 1, ...memberWritten }), js: both(noHooks) },
    { source: 'a.b += 1', observe: onAB, today: both({ value: 1, ...memberReadOnce }), js: both(noHooks) },
    { source: 'a.b ||= 1', observe: onAB, today: both({ value: 1, ...memberReadOnce }), js: both(noHooks) },
    {
      source: 'a.b++', observe: onAB,
      today: both({
        value: 0,
        reads: ['identifier:a@a', 'member:b@a.b'],
        dependencies: ['a', 'a.b'],
        nodes: ['before UpdateExpression', 'before Identifier', 'after Identifier', 'after UpdateExpression'],
        trace: ['Identifier', 'UpdateExpression'],
      }),
      js: both(noHooks),
    },
    { source: 'a.b.c = 1', observe: onABC, today: both({ value: 1, ...chainWritten }), js: both(noHooks) },
    { source: 'a.b.c += 1', observe: onABC, today: both({ value: 1, ...chainReadOnce }), js: both(noHooks) },
    {
      source: 'a.b.c++', observe: onABC,
      today: both({
        value: 0,
        reads: ['identifier:a@a', 'member:b@a.b', 'member:c@a.b.c'],
        dependencies: ['a', 'a.b', 'a.b.c'],
        nodes: ['before UpdateExpression', 'before MemberExpression', 'before Identifier', 'after Identifier',
          'after MemberExpression', 'after UpdateExpression'],
        trace: ['Identifier', 'MemberExpression', 'UpdateExpression'],
      }),
      js: both(noHooks),
    },
    { source: 'a[k] = 1', observe: onAK, today: both({ value: 1, ...computedWritten }), js: both(noHooks) },
    { source: 'a[k] += 1', observe: onAK, today: both({ value: 1, ...computedReadOnce }), js: both(noHooks) },
    {
      source: 'this.x = 1', observe: onX,
      today: both({
        value: 1,
        reads: [],
        dependencies: [],
        nodes: ['before AssignmentExpression', 'before ThisExpression', 'after ThisExpression',
          'before Literal', 'after Literal', 'after AssignmentExpression'],
        trace: ['ThisExpression', 'Literal', 'AssignmentExpression'],
      }),
      js: both(noHooks),
    },
    {
      source: 'y = x', observe: observed(() => ({ x: 0, y: 0 })),
      today: both({
        value: 0,
        reads: ['identifier:x@x'],
        dependencies: ['x'],
        nodes: ['before AssignmentExpression', 'before Identifier', 'after Identifier',
          'after AssignmentExpression'],
        trace: ['Identifier', 'AssignmentExpression'],
      }),
      js: both(noHooks),
    },
  ];

  // --- S (M1d, M1h): `this.k`, and an `EvalScope` held as a value ------------

  /**
   * The context holds `k`. `stray` is an own `k` on the `caseInsensitive` copy,
   * beside its map, and `caller` the `k` of the caller's own object.
   */
  const throughThis: Observe = (engine, source, options) => {
    const data: Record<string, unknown> = { k: 1 };
    const ran = engine.run(source, data, options);
    return { ...outcome(ran), k: ran.read('k'), K: ran.read('K'), stray: ran.stray('k'), caller: data['k'] };
  };

  /**
   * The context holds `ns`, a global `EvalScope` over `{ k: 1 }`. `later` is
   * `ns.k` run afterwards on the same context, and `own` whether the write
   * left an own `k` on the instance. Natively the instance is all there is.
   * From 0.16.0 the write is refused (`docs/backlog-retired.md` A51); up to
   * 0.15.1 it set an own `k`, and `ns.k` read `1`.
   */
  const throughScope: Observe = (engine, source, options) => {
    const ns = new EvalScope({ k: 1 }, { global: true });
    const ran = engine.run(source, { ns }, options);
    return { ...outcome(ran), later: ran.later('ns.k'), own: Object.prototype.hasOwnProperty.call(ns, 'k') };
  };

  const toData = { k: 1, K: undefined, stray: false, caller: 1 };
  /**
   * Under `caseInsensitive`, the copy after a write through `this` to `k`: its
   * map holds `value`, read as `k` and `K`, and the caller's object keeps `1`.
   * Up to 0.15.1 the write set an own `k` on the copy's instance and its map
   * kept `1` (`docs/backlog-retired.md` A50).
   */
  const inCopy = (value: unknown) => ({ k: value, K: value, stray: false, caller: 1 });

  const S: Row[] = [
    {
      source: 'this.k = 5', observe: throughThis,
      today: { cs: { ...toData, value: 5, k: 5, caller: 5 }, ci: { ...inCopy(5), value: 5 } },
      js: both(native({ ...toData, value: 5, k: 5, caller: 5 })),
      design: { ci: copied },
    },
    {
      source: 'this.k += 5', observe: throughThis,
      today: { cs: { ...toData, value: 6, k: 6, caller: 6 }, ci: { ...inCopy(6), value: 6 } },
      js: both(native({ ...toData, value: 6, k: 6, caller: 6 })),
      design: { ci: copied },
    },
    {
      source: 'this.K = 5', observe: throughThis, nativeAs: 'this.k = 5',
      today: { cs: { ...toData, threw: contextWrite }, ci: { ...inCopy(5), value: 5 } },
      js: { cs: native({ ...toData, value: 5, K: 5 }), ci: native({ ...toData, value: 5, k: 5, caller: 5 }) },
      design: { cs: 'A42, a write to the context', ci: copied },
    },
    {
      source: 'this.k++', observe: throughThis,
      today: { cs: { ...toData, value: 1, k: 2, caller: 2 }, ci: { ...inCopy(2), value: 1 } },
      js: both(native({ ...toData, value: 1, k: 2, caller: 2 })),
      design: { ci: copied },
    },
    {
      source: 'this.z = 5', observe: throughThis,
      today: { cs: { ...toData, threw: contextWrite }, ci: { ...inCopy(1), threw: contextWrite } },
      js: both(native({ ...toData, value: 5 })),
      design: both('A42, a write to the context'),
    },
    {
      source: 'ns.k = 5', observe: throughScope,
      today: both({ threw: scopeWrite, later: 1, own: false }),
      js: both(native({ value: 5, later: 5, own: true })),
      design: both(scopeRefused),
    },
    {
      source: 'ns.k += 5', observe: throughScope,
      today: both({ threw: scopeWrite, later: 1, own: false }),
      js: both(native({ value: NaN, later: NaN, own: true })),
      design: both(scopeRefused),
    },
  ];

  // --- J (A51): a member write to an `EvalScope` held as a value -------------

  type ScopeShape = 'global' | 'namespaced' | 'subclass';

  /**
   * The context holds `ns`, an `EvalScope` over `{ k: initial }`: global,
   * namespaced as `n`, or a subclass's global instance; and `f`, which logs its
   * call. `later` is `ns.k` run afterwards on the same context, `own` the
   * instance's own names beside the scope's three fields, `scope` its context
   * object as it stands, and `intact` whether those three fields still hold
   * what the scope was made with. From 0.16.0 every write to the instance is
   * refused, after the right side (`docs/backlog-retired.md` A51); natively the
   * instance is all there is, and the write lands on it.
   */
  const heldScope = (shape: ScopeShape, initial: unknown = 1): Observe => (engine, source, options) => {
    const log: string[] = [];
    const f = () => { log.push('f'); return 7; };
    const inner: Record<string, unknown> = { k: initial };
    const scopeOptions = shape === 'namespaced' ? { namespace: 'n' } : { global: true };
    class Sub extends EvalScope {}
    const ns = shape === 'subclass' ? new Sub(inner, scopeOptions) : new EvalScope(inner, scopeOptions);
    const made = { context: ns.context, options: ns.options, type: ns.type };
    const ran = engine.run(source, { ns, f }, options);
    const fields = ['type', '_context', '_options'];
    return {
      ...outcome(ran), log, later: ran.later('ns.k'),
      own: Object.keys(ns).filter(name => !fields.includes(name)), scope: { ...inner },
      intact: ns.context === made.context && ns.options === made.options && ns.type === made.type,
    };
  };

  /**
   * An `EvalScope` as a global prior scope's `thisArg`, beside that scope's
   * `{ k: 10 }`: `this.k` answers the `thisArg` as the receiver (A56), and the
   * write is refused there too. `k` is read back through the context. A prior
   * scope is the evaluator's, so JavaScript has no answer.
   */
  const scopeAsThisArg: Observe = (engine, source, options) => {
    const target = new EvalScope({ k: 't' }, { global: true });
    const ran = engine.run(source, {}, options, context => {
      context?.priorScopes.push(new EvalScope({ k: 10 }, { global: true, thisArg: target }));
    });
    return { ...outcome(ran), k: ran.read('k'), own: Object.keys(target).filter(name => !['type', '_context', '_options'].includes(name)) };
  };

  /**
   * A context whose class defines `checkMemberWrite`, allowing or refusing,
   * each call logged after `f`'s: the policy is asked after the right side
   * and before the refusal, which therefore runs only for a write the policy
   * allows (`docs/a48/plan.md`, P-1). A policy is the evaluator's, so
   * JavaScript has no answer, and the native engine is not run.
   */
  const scopeUnderPolicy = (allows: boolean): Observe => (_engine, source, options) => {
    const log: string[] = [];
    const f = () => { log.push('f'); return 7; };
    class Policed extends EvalContext {
      override checkMemberWrite(write: { key: unknown }): void {
        log.push(`policy:${String(write.key)}`);
        if (!allows) {
          throw new Error('the policy refuses');
        }
      }
    }
    const ns = new EvalScope({ k: 1 }, { global: true });
    const context = new Policed({ ns, f }, options);
    const ran = attempt(() => evaluate(programOf(source), EvalState.fromContext(context, options)));
    return { ...ran, log, own: Object.prototype.hasOwnProperty.call(ns, 'k') };
  };

  const kept = { log: [], later: 1, own: [], scope: { k: 1 }, intact: true };
  const keptNamespaced = { ...kept, later: undefined };
  const onScope = (value: unknown, own: string[], later: unknown) =>
    ({ value, log: [], later, own, scope: { k: 1 }, intact: true });
  const evaluatorsOwn = none('a prior scope and a write policy are the evaluator\'s');

  const J: Row[] = [
    {
      source: 'ns.k++', observe: heldScope('global'),
      today: both({ ...kept, threw: scopeWrite }),
      js: both(native(onScope(NaN, ['k'], NaN))),
      design: both(scopeRefused),
    },
    {
      source: '++ns.k', observe: heldScope('global'),
      today: both({ ...kept, threw: scopeWrite }),
      js: both(native(onScope(NaN, ['k'], NaN))),
      design: both(scopeRefused),
    },
    {
      source: 'ns["k"] = 5', observe: heldScope('global'),
      today: both({ ...kept, threw: scopeWrite }),
      js: both(native(onScope(5, ['k'], 5))),
      design: both(scopeRefused),
    },
    {
      source: 'ns.K = 5', observe: heldScope('global'),
      today: both({ ...kept, threw: scopeWrite }),
      js: both(native(onScope(5, ['K'], undefined))),
      design: both(scopeRefused),
    },
    {
      source: 'ns.z = 5', observe: heldScope('global'),
      today: both({ ...kept, threw: scopeWrite }),
      js: both(native(onScope(5, ['z'], undefined))),
      design: both(scopeRefused),
    },
    {
      source: 'ns.k = f()', observe: heldScope('global'),
      today: both({ ...kept, log: ['f'], threw: scopeWrite }),
      js: both(native({ ...onScope(7, ['k'], 7), log: ['f'] })),
      design: both(scopeRefused),
    },
    {
      source: 'ns._context = 9', observe: heldScope('global'),
      today: both({ ...kept, threw: scopeWrite }),
      js: both(native({ ...onScope(9, [], undefined), intact: false })),
      design: both(scopeRefused),
    },
    {
      source: 'ns._options = 9', observe: heldScope('global'),
      today: both({ ...kept, threw: scopeWrite }),
      js: both(native({ ...onScope(9, [], undefined), intact: false })),
      design: both(scopeRefused),
    },
    {
      source: 'ns.type = 9', observe: heldScope('global'),
      today: both({ ...kept, threw: scopeWrite }),
      js: both(native({ ...onScope(9, [], undefined), intact: false })),
      design: both(scopeRefused),
    },
    {
      source: 'ns.__proto__ = f()', observe: heldScope('global'),
      today: both({ ...kept, threw: dangerousProperty('__proto__') }),
      js: both(native({ ...onScope(7, [], undefined), log: ['f'] })),
      design: both('the blocklist, before the right side'),
    },
    {
      source: 'ns.k ||= 5', observe: heldScope('global', 1), label: 'k set',
      today: both({ ...kept, value: 1 }),
      js: both(native(onScope(5, ['k'], 5))),
      design: both('an EvalScope is read through its get'),
    },
    {
      source: 'ns.k ||= 5', observe: heldScope('global', 0), label: 'k falsy',
      today: both({ ...kept, scope: { k: 0 }, later: 0, threw: scopeWrite }),
      js: both(native({ ...onScope(5, ['k'], 5), scope: { k: 0 } })),
      design: both(scopeRefused),
    },
    {
      source: 'ns.k = 5', observe: heldScope('namespaced'), label: 'namespaced',
      today: both({ ...keptNamespaced, threw: scopeWrite }),
      js: both(native(onScope(5, ['k'], 5))),
      design: both(scopeRefused),
    },
    {
      source: 'ns.n.k = 7', observe: heldScope('namespaced'), label: 'namespaced',
      today: both({ ...keptNamespaced, value: 7, scope: { k: 7 } }),
      js: both(native({ threw: 'Cannot set properties of undefined (setting \'k\')', log: [], later: undefined, own: [], scope: { k: 1 }, intact: true })),
      design: both('an EvalScope is read through its get'),
    },
    {
      source: 'ns.k = 5', observe: heldScope('subclass'), label: 'a subclass',
      today: both({ ...kept, threw: scopeWrite }),
      js: both(native(onScope(5, ['k'], 5))),
      design: both(scopeRefused),
    },
    {
      source: 'this.k = 2', observe: scopeAsThisArg, label: 'a prior scope\'s thisArg',
      today: both({ threw: scopeWrite, k: 10, own: [] }),
      js: both(evaluatorsOwn),
    },
    {
      source: 'ns.k = f()', observe: scopeUnderPolicy(true), label: 'a policy that allows',
      today: both({ threw: scopeWrite, log: ['f', 'policy:k'], own: false }),
      js: both(evaluatorsOwn),
    },
    {
      source: 'ns.k = f()', observe: scopeUnderPolicy(false), label: 'a policy that refuses',
      today: both({ threw: 'the policy refuses', log: ['f', 'policy:k'], own: false }),
      js: both(evaluatorsOwn),
    },
  ];

  // --- G (M1g): an identifier target with an accessor on the context --------

  const onAccessorX = contextAccessor('x', 0);

  const G: Row[] = [
    {
      source: 'x = 1', observe: onAccessorX,
      today: { cs: { value: 1, get: 0, set: 1 }, ci: { value: 1, get: 0, set: 0 } },
      js: both(native({ value: 1, get: 0, set: 1 })),
      design: { ci: copied },
    },
    {
      source: 'x += 1', observe: onAccessorX,
      today: { cs: { value: 1, get: 1, set: 1 }, ci: { value: 1, get: 0, set: 0 } },
      js: both(native({ value: 1, get: 1, set: 1 })),
      design: { ci: copied },
    },
    {
      source: 'x ||= 1', observe: onAccessorX,
      today: { cs: { value: 1, get: 1, set: 1 }, ci: { value: 1, get: 0, set: 0 } },
      js: both(native({ value: 1, get: 1, set: 1 })),
      design: { ci: copied },
    },
    {
      source: 'x++', observe: onAccessorX,
      today: { cs: { value: 0, get: 1, set: 1 }, ci: { value: 0, get: 0, set: 0 } },
      js: both(native({ value: 0, get: 1, set: 1 })),
      design: { ci: copied },
    },
  ];

  // --- P (M1f): a prototype accessor -----------------------------------------

  const onInstance: Observe = (engine, source, options) => {
    const log: string[] = [];
    const ran = engine.run(source, { c: accessorInstance(log, 1) }, options);
    return { ...outcome(ran), log };
  };

  const P: Row[] = [
    {
      source: 'c.g', observe: onInstance,
      today: both({ value: 1, log: ['get g'] }),
      js: both(native({ value: 1, log: ['get g'] })),
    },
    {
      source: 'c.g = 1', observe: onInstance,
      today: both({ value: 1, log: ['set g=1'] }),
      js: both(native({ value: 1, log: ['set g=1'] })),
    },
    {
      source: 'c.g += 1', observe: onInstance,
      today: both({ value: 2, log: ['get g', 'set g=2'] }),
      js: both(native({ value: 2, log: ['get g', 'set g=2'] })),
    },
    {
      source: 'c.g++', observe: onInstance,
      today: both({ value: 1, log: ['get g', 'set g=2'] }),
      js: both(native({ value: 1, log: ['get g', 'set g=2'] })),
    },
  ];

  // --- L (M1j): a lookup function answering the name --------------------------

  /**
   * The context is empty, and a lookup answers `x` and `X` with `0`, counting
   * its calls. A lookup is a resolver JavaScript has no counterpart for, so
   * the native arm stands an accessor in for it, on both spellings, counting
   * its reads: the calls JavaScript would make are the reads it makes.
   */
  const looked: Observe = (engine, source, options) => {
    let calls = 0;
    if (engine.native) {
      const data: Record<string, unknown> = {};
      for (const name of ['x', 'X']) {
        let held: unknown = 0;
        Object.defineProperty(data, name, {
          get: () => { calls += 1; return held; },
          set: (value: unknown) => { held = value; },
          enumerable: true,
        });
      }
      return { ...outcome(engine.run(source, data, options)), calls };
    }
    const ran = engine.run(source, {}, options, context => {
      context?.lookups.push(key => {
        calls += 1;
        return key === 'x' || key === 'X' ? 0 : undefined;
      });
    });
    return { ...outcome(ran), calls };
  };

  const L: Row[] = [
    {
      source: 'x = 1', observe: looked,
      today: { cs: { value: 1, calls: 0 }, ci: { value: 1, calls: 1 } },
      js: both(native({ value: 1, calls: 0 })),
      design: { ci: limit },
    },
    {
      source: 'X = 1', observe: looked,
      today: { cs: { value: 1, calls: 0 }, ci: { value: 1, calls: 1 } },
      js: both(native({ value: 1, calls: 0 })),
      design: { ci: limit },
    },
    {
      source: 'x += 1', observe: looked,
      today: { cs: { value: 1, calls: 1 }, ci: { value: 1, calls: 2 } },
      js: both(native({ value: 1, calls: 1 })),
      design: { ci: limit },
    },
    {
      source: 'x = 1', observe: withReadHook(looked), label: 'a read hook',
      today: { cs: { value: 1, calls: 0 }, ci: { value: 1, calls: 1 } },
      js: both(native({ value: 1, calls: 0 })),
      design: { ci: limit },
    },
    {
      source: 'x += 1', observe: withReadHook(looked), label: 'a read hook',
      today: { cs: { value: 1, calls: 1 }, ci: { value: 1, calls: 2 } },
      js: both(native({ value: 1, calls: 1 })),
      design: { ci: limit },
    },
  ];

  // --- C (M1j): an accessor on the context, through `this` ----------------------

  const onAccessorG = contextAccessor('g', 1);

  const C: Row[] = [
    {
      source: 'this.g = 1', observe: onAccessorG,
      today: { cs: { value: 1, get: 1, set: 1 }, ci: { value: 1, get: 0, set: 0 } },
      js: both(native({ value: 1, get: 0, set: 1 })),
      design: { cs: limit, ci: copied },
    },
    {
      source: 'g = 1', observe: onAccessorG,
      today: { cs: { value: 1, get: 0, set: 1 }, ci: { value: 1, get: 0, set: 0 } },
      js: both(native({ value: 1, get: 0, set: 1 })),
      design: { ci: copied },
    },
    {
      source: 'this.g += 1', observe: onAccessorG,
      today: { cs: { value: 2, get: 2, set: 1 }, ci: { value: 2, get: 0, set: 0 } },
      js: both(native({ value: 2, get: 1, set: 1 })),
      design: { cs: limit, ci: copied },
    },
    {
      source: 'g', observe: withReadHook(onAccessorG), label: 'a read hook',
      today: { cs: { value: 1, get: 1, set: 0 }, ci: { value: 1, get: 0, set: 0 } },
      js: both(native({ value: 1, get: 1, set: 0 })),
      design: { ci: copiedRead },
    },
    {
      source: 'this.g = 1', observe: withReadHook(onAccessorG), label: 'a read hook',
      today: { cs: { value: 1, get: 1, set: 1 }, ci: { value: 1, get: 0, set: 0 } },
      js: both(native({ value: 1, get: 0, set: 1 })),
      design: { cs: limit, ci: copied },
    },
    {
      source: 'this.g += 1', observe: withReadHook(onAccessorG), label: 'a read hook',
      today: { cs: { value: 2, get: 2, set: 1 }, ci: { value: 2, get: 0, set: 0 } },
      js: both(native({ value: 2, get: 1, set: 1 })),
      design: { cs: limit, ci: copied },
    },
  ];

  // --- Q (A49): a getter on a global prior scope's object ------------------------

  /**
   * An empty context and a global prior scope whose object has `g`, an accessor
   * holding 1, its get and set calls counted. How many times an expression calls
   * it is not part of the contract (`docs/backlog-retired.md` A49).
   * Case-sensitively a getter on the context's own object is called as often;
   * under `caseInsensitive` that one is read only when the context is copied,
   * and this one is called more: `this.g` three times. A prior scope is the
   * evaluator's, so JavaScript has no answer.
   */
  const onPriorGetter: Observe = (engine, source, options) => {
    const counts = { get: 0, set: 0 };
    let held: unknown = 1;
    const inner = {};
    Object.defineProperty(inner, 'g', {
      get: () => { counts.get += 1; return held; },
      set: (value: unknown) => { counts.set += 1; held = value; },
      enumerable: true, configurable: true,
    });
    const ran = engine.run(source, {}, options, context => {
      context?.priorScopes.push(new EvalScope(inner, { global: true }));
    });
    return { ...outcome(ran), ...counts };
  };

  const priorScopeOnly = none('a prior scope is the evaluator\'s; the count is A49\'s documented limit');

  const Q: Row[] = [
    {
      source: 'this.g', observe: onPriorGetter,
      today: { cs: { value: 1, get: 2, set: 0 }, ci: { value: 1, get: 3, set: 0 } },
      js: both(priorScopeOnly),
    },
    {
      source: 'g += 1', observe: onPriorGetter,
      today: { cs: { value: 2, get: 1, set: 0 }, ci: { value: 2, get: 2, set: 0 } },
      js: both(priorScopeOnly),
    },
  ];

  // --- H (A50): a Registry that is the context's original, through `this` --

  /**
   * A host's `Registry` holding `k` as `initial`, passed as the context, so it
   * is the context's original in both modes. `k` is read back through the
   * context, `map` is the `Registry`'s own `get('k')`, and `stray` an own `k`
   * on the instance, beside its map, where up to 0.15.1 the write landed
   * (`docs/backlog-retired.md` A50). JavaScript has no map to write.
   */
  const throughHost = (initial: unknown): Observe => (engine, source, options) => {
    const host = new Registry<string, unknown>([['k', initial]], options);
    const ran = engine.run(source, host as unknown as Record<string, unknown>, options);
    return { ...outcome(ran), k: ran.read('k'), map: host.get('k'), stray: ran.stray('k') };
  };

  /** `r`, a `Registry` holding `k: 1`, held as a value: an object like any other. */
  const registryValue: Observe = (engine, source, options) => {
    const r = new Registry<string, unknown>([['k', 1]], options);
    const ran = engine.run(source, { r }, options);
    return { ...outcome(ran), map: r.get('k'), own: Object.prototype.hasOwnProperty.call(r, 'k') };
  };

  /**
   * The host's `Registry` as the context, and held in its own data as `self`:
   * reached as a value, `self.k` or `this.self.k`, it is written as any object
   * is, an own property, and read back as one, as up to 0.15.1; only a receiver
   * the context branch chose goes through the map. `self` is `self.k` read
   * afterwards, `k` the context's.
   */
  const heldByHost: Observe = (engine, source, options) => {
    const host = new Registry<string, unknown>([['k', 1]], options);
    host.set('self', host);
    const ran = engine.run(source, host as unknown as Record<string, unknown>, options);
    return { ...outcome(ran), k: ran.read('k'), self: ran.later('self.k'), map: host.get('k'), stray: ran.stray('k') };
  };

  const noMap = none('a Registry original is written through its map, which JavaScript does not have');
  const asValue = (value: unknown) => ({ k: 1, self: value, map: 1, stray: true });
  const inMap = (value: unknown) => ({ k: value, map: value, stray: false });

  const H: Row[] = [
    {
      source: 'this.k = 5', observe: throughHost(1),
      today: both({ ...inMap(5), value: 5 }),
      js: both(noMap),
    },
    {
      source: 'this.k += 5', observe: throughHost(1),
      today: both({ ...inMap(6), value: 6 }),
      js: both(noMap),
    },
    {
      source: 'this.k++', observe: throughHost(1),
      today: both({ ...inMap(2), value: 1 }),
      js: both(noMap),
    },
    {
      source: 'this.k ||= 5', observe: throughHost(0),
      today: both({ ...inMap(5), value: 5 }),
      js: both(noMap),
    },
    {
      source: 'this.K = 5', observe: throughHost(1),
      today: { cs: { ...inMap(1), threw: contextWrite }, ci: { ...inMap(5), value: 5 } },
      js: both(noMap),
    },
    {
      source: 'this.z = 5', observe: throughHost(1),
      today: both({ ...inMap(1), threw: contextWrite }),
      js: both(noMap),
    },
    {
      source: 'r.k = 5', observe: registryValue,
      today: both({ value: 5, map: 1, own: true }),
      js: both(native({ value: 5, map: 1, own: true })),
    },
    // The original itself, reached as a value: by the origin, not the identity.
    {
      source: 'self.k = 5', observe: heldByHost,
      today: both({ ...asValue(5), value: 5 }),
      js: both(noMap),
    },
    {
      source: 'self.k += 5', observe: heldByHost,
      today: both({ ...asValue(NaN), value: NaN }),
      js: both(noMap),
    },
    {
      source: 'self.k++', observe: heldByHost,
      today: both({ ...asValue(NaN), value: NaN }),
      js: both(noMap),
    },
    {
      source: 'this.self.k = 5', observe: heldByHost,
      today: both({ ...asValue(5), value: 5 }),
      js: both(noMap),
    },
    {
      source: 'this["k"] = 5', observe: heldByHost,
      today: both({ k: 5, self: undefined, map: 5, stray: false, value: 5 }),
      js: both(noMap),
    },
  ];

  // --- K (A50): a blocked name on a Registry original ------------------------

  /**
   * A host's `Registry` holding the blocked names `__proto__`, `constructor`
   * and `prototype`, beside `k`, and `f`, which logs its call. `map` is what the
   * `Registry` holds under the three names, and `strays` those set as own
   * properties of the instance. `writeMemberTarget` refuses a blocked name on
   * this branch, which bypasses `safeSetProperty`; `resolveMemberTarget`, or for
   * an update the read, refuses it first, before the right side runs.
   */
  const blockedOnHost: Observe = (engine, source, options) => {
    const log: string[] = [];
    const f = () => { log.push('f'); return 7; };
    const names = ['__proto__', 'constructor', 'prototype'];
    const host = new Registry<string, unknown>([...names.map(name => [name, 1] as [string, unknown]), ['k', 1], ['f', f]], options);
    const ran = engine.run(source, host as unknown as Record<string, unknown>, options);
    return { ...outcome(ran), log, map: names.map(name => host.get(name)), strays: names.filter(name => ran.stray(name)) };
  };

  /** A plain context holding `constructor` and `f`: under `caseInsensitive` its copy is the original. */
  const blockedOnCopy: Observe = (engine, source, options) => {
    const log: string[] = [];
    const f = () => { log.push('f'); return 7; };
    const data: Record<string, unknown> = { constructor: 1, f };
    const ran = engine.run(source, data, options);
    return { ...outcome(ran), log, caller: data['constructor'] };
  };

  const keptOnHost = { log: [], map: [1, 1, 1], strays: [] };

  const K: Row[] = [
    {
      source: 'this.__proto__ = f()', observe: blockedOnHost,
      today: both({ ...keptOnHost, threw: dangerousProperty('__proto__') }),
      js: both(noMap),
    },
    {
      source: 'this["__proto__"] = f()', observe: blockedOnHost,
      today: both({ ...keptOnHost, threw: dangerousProperty('__proto__') }),
      js: both(noMap),
    },
    {
      source: 'this.constructor += f()', observe: blockedOnHost,
      today: both({ ...keptOnHost, threw: dangerousProperty('constructor') }),
      js: both(noMap),
    },
    {
      source: 'this.constructor++', observe: blockedOnHost,
      today: both({ ...keptOnHost, threw: dangerousProperty('constructor') }),
      js: both(noMap),
    },
    {
      source: 'this.prototype = f()', observe: blockedOnHost,
      today: both({ ...keptOnHost, threw: dangerousProperty('prototype') }),
      js: both(noMap),
    },
    {
      source: 'this.CONSTRUCTOR = f()', observe: blockedOnHost,
      today: {
        cs: { ...keptOnHost, log: ['f'], threw: contextWrite },
        ci: { ...keptOnHost, threw: dangerousProperty('constructor') },
      },
      js: both(noMap),
    },
    {
      source: 'this.constructor = f()', observe: blockedOnCopy,
      today: both({ threw: dangerousProperty('constructor'), log: [], caller: 1 }),
      js: both(native({ value: 7, log: ['f'], caller: 7 })),
      design: both('the blocklist, before the right side'),
    },
  ];

  // --- Y (A50, A56): a prior scope's `thisArg` that is a `Registry` ----------

  type ThisArgShape = 'the original' | 'the copy' | 'another Registry';

  /**
   * A global prior scope `{ k: 10 }` whose `thisArg` is a `Registry`, the
   * context's own object holding `a` and not `k`, so `this.k = v` writes to
   * the `thisArg` (A56). `the original` is a host's `Registry` passed as the
   * context, in both modes its original; `the copy` is the context's original
   * of a plain `{ a: 1 }`, under `caseInsensitive` the copy `fromContext` makes
   * and case-sensitively the caller's own object; `another Registry` is not
   * the original. `k` is read back through the context, `map` is the
   * `thisArg`'s `get('k')` when it is a `Registry`, `stray` an own `k` on it,
   * and `caller` the plain object's `k`.
   *
   * The original, reached so, is written through its map from 0.16.0, as
   * through the context itself (`docs/backlog-retired.md` A50); up to 0.15.1
   * it took an own `k`, and `k` read 10. Another `Registry` keeps that shape,
   * held under A56.
   */
  const registryThisArg = (shape: ThisArgShape): Observe => (engine, source, options) => {
    const data: Record<string, unknown> = { a: 1 };
    const host = new Registry<string, unknown>([['a', 1]], options);
    const other = new Registry<string, unknown>([['q', 0]], options);
    let target: unknown;
    const ran = engine.run(source, shape === 'the original' ? host as unknown as Record<string, unknown> : data, options,
      context => {
        target = shape === 'the original' ? host : shape === 'the copy' ? context?.original : other;
        context?.priorScopes.push(new EvalScope({ k: 10 }, { global: true, thisArg: target }));
      });
    return {
      ...outcome(ran), k: ran.read('k'),
      map: target instanceof Registry ? target.get('k') : 'not a Registry',
      stray: target instanceof Registry && Object.prototype.hasOwnProperty.call(target, 'k'),
      ...(shape === 'the copy' ? { caller: data['k'] } : {}),
    };
  };

  const throughThisArg = none('a prior scope and its thisArg are the evaluator\'s');
  const missed = (value: unknown) => ({ value, k: 10, map: undefined, stray: true });

  const Y: Row[] = [
    {
      source: 'this.k = 2', observe: registryThisArg('the original'), label: 'the original',
      today: both({ ...inMap(2), value: 2 }),
      js: both(throughThisArg),
    },
    {
      source: 'this.k += 2', observe: registryThisArg('the original'), label: 'the original',
      today: both({ ...inMap(12), value: 12 }),
      js: both(throughThisArg),
    },
    {
      source: 'this.k++', observe: registryThisArg('the original'), label: 'the original',
      today: both({ ...inMap(11), value: 10 }),
      js: both(throughThisArg),
    },
    {
      source: 'this.k = 2', observe: registryThisArg('the copy'), label: 'the copy',
      today: {
        cs: { value: 2, k: 2, map: 'not a Registry', stray: false, caller: 2 },
        ci: { ...inMap(2), value: 2, caller: undefined },
      },
      js: both(throughThisArg),
    },
    {
      source: 'this.k = 2', observe: registryThisArg('another Registry'), label: 'another Registry',
      today: both(missed(2)),
      js: both(throughThisArg),
      held: both({ under: 'A56', after: missed(2) }),
    },
    {
      source: 'this.k += 2', observe: registryThisArg('another Registry'), label: 'another Registry',
      today: both(missed(12)),
      js: both(throughThisArg),
      held: both({ under: 'A56', after: missed(12) }),
    },
  ];

  // --- N (M9, M11): an identifier holding `null` ------------------------------

  const onNull: Observe = (engine, source, options) => {
    const ran = engine.run(source, { x: null, o: { x: null } }, options);
    return { ...outcome(ran), x: ran.read('x') };
  };

  const N: Row[] = [
    {
      source: 'x += 1', observe: onNull,
      today: both({ value: 1, x: 1 }),
      js: both(native({ value: 1, x: 1 })),
    },
    {
      source: 'x++', observe: onNull,
      today: both({ value: 0, x: 1 }),
      js: both(native({ value: 0, x: 1 })),
    },
    {
      source: 'x === null', observe: onNull,
      today: both({ value: true, x: null }),
      js: both(native({ value: true, x: null })),
    },
  ];

  // --- T (M12): `this` as an identifier target ------------------------------

  /**
   * The row's source with `this` spelled `self` for the parser, which refuses
   * `this` as a target, and the target renamed back: an AST only a host builds.
   */
  const hostBuilt = (source: string): Program => {
    const program = programOf(source.replace('this', 'self')) as Program;
    const expression = (program.body[0] as ExpressionStatement).expression;
    const target = expression.type === 'UpdateExpression'
      ? expression.argument
      : (expression as AssignmentExpression).left;
    (target as Identifier).name = 'this';
    return program;
  };

  /**
   * The context is `{ k: 1 }`. `keys` is the store's keys, and `caller` the
   * caller's own object's, as group B reports them.
   */
  const thisTarget = (host: boolean): Observe => (engine, source, options) => {
    const data: Record<string, unknown> = { k: 1 };
    const ran = engine.run(host ? hostBuilt(source) : source, data, options);
    return { ...outcome(ran), keys: ran.keys(), caller: Object.keys(data) };
  };

  const thisRefused = 'Access to "this" outside a member access is blocked for security reasons';
  const alone = { keys: ['k'], caller: ['k'] };
  /** `name` written onto the caller's object, which is the store. */
  const beside = (name: string) => ({ keys: ['k', name], caller: ['k', name] });
  const notATarget = none('`this` is not an assignment target in JavaScript: the parser refuses it');

  /**
   * Case-sensitive, `This` is an ordinary name. Under `caseInsensitive` it is
   * `this`, refused outside a member's object, on every identifier target path
   * (D11): by the operand walk up to 0.13.3, and from 0.14.0 by
   * `refuseIdentifierTarget`. An update walked nothing and refused nothing up
   * to 0.13.3, so `This++` wrote. These rows are witnessed by steps 2 and 3's
   * probes, not by the pinned prototype, which predates D11.
   */
  const T: Row[] = [
    {
      source: 'This = 1', observe: thisTarget(false),
      today: { cs: { value: 1, ...beside('This') }, ci: { threw: thisRefused, ...alone } },
      js: both(native({ value: 1, ...beside('This') })),
      design: { ci: 'the this refusal' },
    },
    {
      source: 'This += 1', observe: thisTarget(false),
      today: { cs: { value: NaN, ...beside('This') }, ci: { threw: thisRefused, ...alone } },
      js: both(native({ value: NaN, ...beside('This') })),
      design: { ci: 'the this refusal' },
    },
    {
      source: 'This ||= 1', observe: thisTarget(false),
      today: { cs: { value: 1, ...beside('This') }, ci: { threw: thisRefused, ...alone } },
      js: both(native({ value: 1, ...beside('This') })),
      design: { ci: 'the this refusal' },
    },
    {
      source: 'This++', observe: thisTarget(false),
      today: { cs: { value: NaN, ...beside('This') }, ci: { threw: thisRefused, ...alone } },
      js: both(native({ value: NaN, ...beside('This') })),
      design: { ci: 'the this refusal' },
    },
    {
      source: '++This', observe: thisTarget(false),
      today: { cs: { value: NaN, ...beside('This') }, ci: { threw: thisRefused, ...alone } },
      js: both(native({ value: NaN, ...beside('This') })),
      design: { ci: 'the this refusal' },
    },
    {
      source: 'this = 1', observe: thisTarget(true),
      today: both({ threw: thisRefused, ...alone }),
      js: both(notATarget),
    },
    {
      source: 'this += 1', observe: thisTarget(true),
      today: both({ threw: thisRefused, ...alone }),
      js: both(notATarget),
    },
    {
      source: 'this++', observe: thisTarget(true),
      today: both({ threw: thisRefused, ...alone }),
      js: both(notATarget),
    },
  ];

  // --- V (step 2's review, W1): a foreign EvalContext as the target --------

  /**
   * `f`, and `o.f`, an `EvalContext` other than the walk's own, which the
   * funnel refuses wherever it is read. A compound or logical target is read
   * and not pushed from step 2, so these rows witness the funnel's context test
   * at that call site: a function test alone would let each one combine or
   * overwrite the context.
   */
  const foreignContext: Observe = (engine, source, options) => {
    const context = EvalContext.fromContext({ k: 1 }, {});
    const o: Record<string, unknown> = { f: context };
    const shown = (value: unknown) => value === context ? 'the foreign context' : value;
    const ran = engine.run(source, { f: context, o }, options);
    return { ...outcome(ran, shown), f: shown(ran.read('f')), oF: shown(o['f']) };
  };

  const foreign = 'the foreign context';
  const contextRead = 'Access to the evaluation context is blocked for security reasons';
  const foreignPlusOne = '[object Object]1';

  const V: Row[] = [
    {
      source: 'f += 1', observe: foreignContext,
      today: both({ threw: contextRead, f: foreign, oF: foreign }),
      js: both(native({ value: foreignPlusOne, f: foreignPlusOne, oF: foreign })),
      design: both('the funnel'),
    },
    {
      source: 'o.f += 1', observe: foreignContext,
      today: both({ threw: contextRead, f: foreign, oF: foreign }),
      js: both(native({ value: foreignPlusOne, f: foreign, oF: foreignPlusOne })),
      design: both('the funnel'),
    },
    {
      source: 'f &&= 2', observe: foreignContext,
      today: both({ threw: contextRead, f: foreign, oF: foreign }),
      js: both(native({ value: 2, f: 2, oF: foreign })),
      design: both('the funnel'),
    },
    {
      source: 'o.f &&= 2', observe: foreignContext,
      today: both({ threw: contextRead, f: foreign, oF: foreign }),
      js: both(native({ value: 2, f: foreign, oF: 2 })),
      design: both('the funnel'),
    },
  ];

  const GROUPS: [string, Row[]][] = [
    ['E (M1a): getters, setters, calls and order', E],
    ['F (M1b): a listed function as the target', F],
    ['B (M1c, M8a-M8c): blocklisted names and the resolver\'s edges', B],
    ['A (M1e, M1f): the key a member write reaches under caseInsensitive', A],
    ['R (M2): read events, node hooks and the trace', R],
    ['S (M1d, M1h): this.k, and an EvalScope held as a value', S],
    ['J (A51): a member write to an EvalScope held as a value', J],
    ['G (M1g): an identifier target with an accessor on the context', G],
    ['P (M1f): a prototype accessor', P],
    ['L (M1j): a lookup answering the name', L],
    ['C (M1j): an accessor on the context, through this', C],
    ['H (A50): a Registry that is the context\'s original, through this', H],
    ['K (A50): a blocked name on a Registry original', K],
    ['Q (A49): a getter on a global prior scope\'s object', Q],
    ['Y (A50, A56): a prior scope\'s thisArg that is a Registry', Y],
    ['N (M9, M11): an identifier holding null', N],
    ['T (M12): this as an identifier target, written This or host-built', T],
    ['V (step 2, W1): a foreign EvalContext as a compound target', V],
  ];

  /** The row's source and its marks in `mode`, which name the case. */
  const title = (row: Row, mode: Mode): string => {
    const marks: string[] = [];
    const held = row.held?.[mode];
    const design = row.design?.[mode];
    if (held) {
      marks.push(`held under ${held.under}`);
    }
    if (design) {
      marks.push(`design: ${design}`);
    }
    return [row.label ? `${row.source} (${row.label})` : row.source, ...marks].join(' · ');
  };

  describe.each<[string, Mode, EvalKnownOptions]>([
    ['case-sensitive', 'cs', {}],
    ['caseInsensitive', 'ci', { caseInsensitive: true }],
  ])('%s', (_label, mode, options) => {

    describe.each(GROUPS)('%s', (_group, rows) => {

      it.each(rows.map(row => [title(row, mode), row] as [string, Row]))('%s', (_title, row) => {
        const js = row.js[mode];
        const ran = 'native' in js
          ? nativeArm(row, mode === 'ci' && row.nativeAs ? row.nativeAs : row.source, options)
          : undefined;

        // The table's own claim, before the evaluator is run: a held row's
        // `today` is the outcome it is held at, and an unmarked row's is its
        // native arm's. A design-marked row differs from JavaScript by
        // decision, and a row with no native arm has nothing to equal.
        const held = row.held?.[mode];
        if (held) {
          expect(row.today[mode]).toEqual(held.after);
        } else if (!row.design?.[mode] && ran) {
          expect(row.today[mode]).toEqual(ran);
        }

        expect(row.observe(evaluator, row.source, options)).toEqual(row.today[mode]);

        if ('native' in js) {
          expect(ran).toEqual(js.native);
        }
      });
    });
  });
});
