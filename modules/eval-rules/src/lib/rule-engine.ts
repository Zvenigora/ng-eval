import {
  type CompiledRule,
  type RuleEffectDeclaration,
  type RuleProblem,
  type Settings,
  compiledRuleInternals,
  compileWithSettings,
  declarationProblems,
  readOptions,
} from './compile-rule';
import type {
  RuleEngineErrorInfo,
  RuleEngineErrorPhase,
  RuleEngineEvent,
  RuleEngineOutcome,
  RuleEngineReport,
  RuleEngineRun,
} from './engine-report';
import { evaluateRule } from './evaluate-rule';
import { isPlainObject, matchesPattern } from './pattern';
import { checkFacts, describeShape } from './rule-context';
import type { RuleEffect, RuleResult } from './rule-result';

/**
 * `createRuleEngine`: the Phase 13 plan's § 3, each exit criterion of whose
 * steps is a row of `rule-engine.spec.ts`.
 */

/**
 * What `createRuleEngine` takes. Any other own key throws, a symbol or a
 * non-enumerable one included, and an own field whose value is `undefined`
 * is absent.
 */
export interface RuleEngineOptions {
  /** The facts port, a function. Required. */
  readonly facts: () => Readonly<Record<string, unknown>>;
  /** The commit port, a function. Required. */
  readonly sink: (effects: readonly RuleEffect[]) => void;
  /**
   * The host's functions, implementations by name: each name is declared to
   * `compileRule` for every rule the engine loads.
   */
  readonly functions?: Readonly<Record<string, (...args: never[]) => unknown>>;
  /** The effects declared to `compileRule` for every rule the engine loads. */
  readonly effects?: Readonly<Record<string, RuleEffectDeclaration>>;
  /** Handed to `compileRule` for every rule the engine loads. Default `false`. */
  readonly statements?: boolean;
  /** Handed to `compileRule` for every rule the engine loads. Default `false`. */
  readonly colonIdentifiers?: boolean;
  /** Called with the report, once for each event the engine runs. */
  readonly onRun?: (report: RuleEngineReport) => void;
  /** Called for each failure an event meets, with what failed and where. */
  readonly onError?: (error: unknown, info: RuleEngineErrorInfo) => void;
}

/**
 * What `load` returns: `ok` and no problem when the set loaded, and otherwise
 * every problem found, each path prefixed by its rule's index in the set,
 * `[2].decisions[0].cases[1].if`, and a rule's own problem at `[2]`.
 */
export interface RuleEngineLoadResult {
  readonly ok: boolean;
  readonly problems: readonly RuleProblem[];
}

/** An engine `createRuleEngine` returned. */
export interface RuleEngine {
  /**
   * Compiles each rule with the engine's options. When none has a problem,
   * and no rule's `id` is that of an earlier rule, the rules become the
   * engine's set, in their order; otherwise nothing loads. The result holds
   * every problem `compileRule` gave, and a `duplicate-id` problem at
   * `[i].id` for each rule that compiled whose `id` an earlier rule that
   * compiled has: a rule that did not compile is compared with none. An empty
   * array loads an empty set.
   *
   * @param rules the rules, each as `compileRule` takes one
   * @throws TypeError for `rules` that is not an array
   */
  load(rules: readonly unknown[]): RuleEngineLoadResult;
  /**
   * Runs an event against the engine's set. The rules whose trigger names the
   * event, and whose `match`, if any, the payload matches, run once each, in
   * the set's order, an inactive rule never; with none, the event ends there.
   * Then `facts` is called once, and every rule that runs reads what it gave,
   * and the event as `event`. A payload that throws as a trigger's `match`
   * reads it, a `facts` that throws or gives facts that are not a plain object,
   * and facts that throw as a filter's `match` reads them each end the event,
   * and nothing is committed. Otherwise the effects of every completed run, in
   * that order, are the batch, handed to `sink` once unless the batch is empty:
   * a sink that throws or returns a thenable, whose `then` is not called, fails
   * it, and what it committed is unknown. `onError` hears of each failure, and
   * `onRun` is called with the report last.
   *
   * @param name the event's name
   * @param payload what a trigger's `match` tests, and a rule reads as
   *   `event.payload`
   * @throws TypeError for a `name` that is not a string, or is empty; and,
   *   once the event is done, the first value `onRun` or `onError` threw
   */
  emit(name: string, payload?: unknown): void;
}

const CALLER = 'createRuleEngine';
const OPTION_KEYS: readonly string[] = [
  'facts', 'sink', 'functions', 'effects', 'statements', 'colonIdentifiers', 'onRun', 'onError',
];
const THENABLE =
  'The sink returned a thenable, which this release does not await: a batch is committed synchronously, so ' +
  'what this one committed is unknown. Async commit is planned for a later release.';

/** The options, checked and copied. Internal. */
interface EngineSettings {
  readonly facts: () => unknown;
  readonly sink: (effects: readonly RuleEffect[]) => void;
  readonly functions: Readonly<Record<string, unknown>>;
  readonly compile: Settings;
  readonly onRun: ((report: RuleEngineReport) => void) | undefined;
  readonly onError: ((error: unknown, info: RuleEngineErrorInfo) => void) | undefined;
}

/** A field of the options, read once, as an own property; `undefined` is absent. */
const ownField = (value: object, key: string): unknown =>
  Object.prototype.hasOwnProperty.call(value, key) ? (value as Record<string, unknown>)[key] : undefined;

/**
 * The options, checked: a mistake here is the caller's code, so it throws.
 * Each implementation is read once, checked and copied in that reading.
 * `statements`, `colonIdentifiers` and `effects` go to `compileRule`'s own
 * reader, with the names of the functions, and what it throws passes through.
 */
const readEngineOptions = (options: unknown): EngineSettings => {
  if (!isPlainObject(options)) {
    throw new TypeError(
      `${CALLER} takes its options as a plain object, { facts, sink, functions?, effects?, statements?, ` +
      `colonIdentifiers?, onRun?, onError? }: this is ${describeShape(options)}.`
    );
  }
  for (const key of Reflect.ownKeys(options)) {
    if (typeof key !== 'string' || !OPTION_KEYS.includes(key)) {
      throw new TypeError(
        `${CALLER}'s options have no field ${String(key)}: they are facts, sink, functions, effects, ` +
        `statements, colonIdentifiers, onRun and onError.`
      );
    }
  }
  const port = (key: 'facts' | 'sink'): unknown => {
    const value = ownField(options, key);
    if (typeof value !== 'function') {
      throw new TypeError(`${CALLER}'s option ${key} is a function, and required: this is ${describeShape(value)}.`);
    }
    return value;
  };
  const facts = port('facts') as () => unknown;
  const sink = port('sink') as (effects: readonly RuleEffect[]) => void;
  const callback = (key: 'onRun' | 'onError'): unknown => {
    const value = ownField(options, key);
    if (value !== undefined && typeof value !== 'function') {
      throw new TypeError(`${CALLER}'s option ${key} is a function: this is ${describeShape(value)}.`);
    }
    return value;
  };
  const onRun = callback('onRun') as EngineSettings['onRun'];
  const onError = callback('onError') as EngineSettings['onError'];
  const given = ownField(options, 'functions');
  const functions: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  const names: string[] = [];
  if (given !== undefined) {
    if (!isPlainObject(given)) {
      throw new TypeError(
        `${CALLER}'s option functions is a plain object of implementations by name: this is ${describeShape(given)}.`
      );
    }
    for (const name of Reflect.ownKeys(given)) {
      if (typeof name !== 'string') {
        throw new TypeError(
          `${CALLER}'s option functions names an implementation by the symbol ${String(name)}: a function's name ` +
          `is a string.`
        );
      }
      const implementation: unknown = given[name];
      if (typeof implementation !== 'function') {
        throw new TypeError(
          `${CALLER}'s option functions holds ${name} as ${describeShape(implementation)}, not a function.`
        );
      }
      functions[name] = implementation;
      names.push(name);
    }
  }
  const compile = readOptions({
    statements: ownField(options, 'statements') as boolean | undefined,
    colonIdentifiers: ownField(options, 'colonIdentifiers') as boolean | undefined,
    functions: names,
    effects: ownField(options, 'effects') as Readonly<Record<string, RuleEffectDeclaration>> | undefined,
  });
  // The declared names are checked once, here, as every compile would: a
  // name compileRule refuses is the caller's code (step 2's review, M2).
  const [problem] = declarationProblems(compile);
  if (problem !== undefined) {
    const index = /^options\.functions\[(\d+)\]$/.exec(problem.path);
    const [option, name] =
      index === null
        ? ['effects', problem.path.slice('options.effects.'.length)]
        : ['functions', compile.functions[Number(index[1])]];
    throw new TypeError(
      `${CALLER}'s option ${option} declares ${JSON.stringify(name)}, which compileRule refuses: ${problem.message}`
    );
  }
  return { facts, sink, functions: Object.freeze(functions), compile, onRun, onError };
};

/** A set's rule's problem: its path prefixed by the rule's index. */
const atIndex = (index: number, problem: RuleProblem): RuleProblem =>
  Object.freeze({
    code: problem.code,
    path: problem.path === '' ? `[${index}]` : `[${index}].${problem.path}`,
    message: problem.message,
  });

/** Whether a rule runs for an event (R6): active, and a trigger that names it and matches. */
const runsFor = (rule: CompiledRule, name: string, payload: unknown): boolean => {
  const internals = compiledRuleInternals(rule);
  return (
    internals !== undefined &&
    internals.active &&
    internals.triggers.some(
      (trigger) => trigger.event === name && (trigger.match === undefined || matchesPattern(trigger.match, payload))
    )
  );
};

/** A value with a `then` that is a function, read once. */
const isThenable = (value: unknown): boolean =>
  ((typeof value === 'object' && value !== null) || typeof value === 'function') &&
  typeof (value as { then?: unknown }).then === 'function';

const NO_EFFECT: readonly RuleEffect[] = Object.freeze([]);

/**
 * Creates a rule engine, with no rule loaded.
 *
 * @param options `facts` and `sink`, the ports, each a function and required;
 *   `functions`, the host's implementations by name; `effects`,
 *   `statements` and `colonIdentifiers`, which every compile uses; and
 *   `onRun` and `onError`, the host's callbacks, each optional
 * @returns the engine, frozen
 * @throws TypeError for options that are not a plain object, or that hold an
 *   own key it does not define, a symbol or a non-enumerable one included;
 *   for a `facts` or a `sink` that is not a function, absent included; for
 *   an `onRun` or an `onError` that is present and not a function; for
 *   `functions` that is not a plain object, or whose own keys include a
 *   symbol or a name whose implementation is not a function; and for the
 *   first name in `functions` or `effects` that `compileRule` refuses to
 *   declare, with its message, so `load` never gives a problem of the
 *   options. What `compileRule` throws for `statements`,
 *   `colonIdentifiers` and `effects` passes through, with its message.
 */
export const createRuleEngine = (options: RuleEngineOptions): RuleEngine => {
  const settings = readEngineOptions(options);
  // The set the engine runs, replaced whole by a load that succeeds.
  const state: { rules: readonly CompiledRule[] } = { rules: Object.freeze([]) };

  const load = (rules: readonly unknown[]): RuleEngineLoadResult => {
    if (!Array.isArray(rules)) {
      throw new TypeError(`RuleEngine.load takes the rules as an array: this is ${describeShape(rules)}.`);
    }
    const problems: RuleProblem[] = [];
    const compiled: CompiledRule[] = [];
    // Each id that a rule compiled with, and the index of its first rule.
    const ids = new Map<string, number>();
    for (let index = 0; index < rules.length; index++) {
      const result = compileWithSettings(rules[index], settings.compile);
      if (!result.ok) {
        problems.push(...result.problems.map((problem) => atIndex(index, problem)));
        continue;
      }
      const { id } = result.rule;
      const first = ids.get(id);
      if (first !== undefined) {
        problems.push(
          atIndex(index, {
            code: 'duplicate-id',
            path: 'id',
            message: `The id ${JSON.stringify(id)} is also the id of the rule at [${first}]: the rules of a set have distinct ids.`,
          })
        );
        continue;
      }
      ids.set(id, index);
      compiled.push(result.rule);
    }
    if (problems.length > 0) {
      return Object.freeze({ ok: false, problems: Object.freeze(problems) });
    }
    state.rules = Object.freeze(compiled);
    return Object.freeze({ ok: true, problems: Object.freeze([]) });
  };

  /**
   * One event, run to its end (the plan's § 3.4). What the host's callbacks
   * throw goes to `caught`, and the event goes on (D9).
   */
  const run = (name: string, payload: unknown, caught: (thrown: unknown) => void): void => {
    const rules = state.rules;
    const event: RuleEngineEvent = Object.freeze({ name, payload });
    const runs: RuleEngineRun[] = [];
    const host = (call: () => void): void => {
      try {
        call();
      } catch (thrown) {
        caught(thrown);
      }
    };
    const failure = (phase: RuleEngineErrorPhase, error: unknown, rule?: string): void => {
      const { onError } = settings;
      if (onError !== undefined) {
        const info: RuleEngineErrorInfo = rule === undefined ? { phase, event } : { phase, event, rule };
        host(() => onError(error, Object.freeze(info)));
      }
    };
    // `failed` holds what ended the event or failed its batch, as the one
    // element of an array, so a thrown `undefined` is still present.
    const report = (effects: readonly RuleEffect[], outcome: RuleEngineOutcome, failed: readonly unknown[]): void => {
      const { onRun } = settings;
      if (onRun !== undefined) {
        const value: RuleEngineReport = Object.freeze({
          event,
          runs: Object.freeze(runs),
          effects,
          outcome,
          ...(failed.length === 0 ? {} : { error: failed[0] }),
        });
        host(() => onRun(value));
      }
    };

    let matching: CompiledRule[];
    try {
      matching = rules.filter((rule) => runsFor(rule, name, payload));
    } catch (error) {
      failure('match', error);
      return report(NO_EFFECT, 'none', [error]);
    }
    if (matching.length === 0) {
      return report(NO_EFFECT, 'none', []);
    }
    let facts: Record<string, unknown>;
    try {
      facts = checkFacts(settings.facts(), 'RuleEngine');
    } catch (error) {
      failure('facts', error);
      return report(NO_EFFECT, 'none', [error]);
    }
    const input = { facts, event, functions: settings.functions as RuleEngineOptions['functions'] };
    for (const rule of matching) {
      let result: RuleResult;
      try {
        result = evaluateRule(rule, input);
      } catch (error) {
        // The engine gives evaluateRule an input it accepts, so what it throws
        // here, the facts threw as a filter's match read them.
        failure('facts', error);
        return report(NO_EFFECT, 'none', [error]);
      }
      runs.push(Object.freeze({ id: rule.id, result }));
      if (result.status === 'failed') {
        failure('evaluate', result.error, rule.id);
      }
    }
    const effects: readonly RuleEffect[] = Object.freeze(runs.flatMap((one) => one.result.effects));
    if (effects.length === 0) {
      return report(effects, 'none', []);
    }
    let failed: readonly unknown[] = [];
    try {
      if (isThenable(settings.sink(effects))) {
        failed = [new TypeError(THENABLE)];
      }
    } catch (thrown) {
      failed = [thrown];
    }
    if (failed.length > 0) {
      failure('commit', failed[0]);
      return report(effects, 'failed', failed);
    }
    return report(effects, 'committed', []);
  };

  const emit = (name: string, payload?: unknown): void => {
    if (typeof name !== 'string' || name === '') {
      throw new TypeError(
        `RuleEngine.emit takes the event's name as a string that is not empty: this is ` +
        `${name === '' ? 'the empty string' : describeShape(name)}.`
      );
    }
    const thrown: unknown[] = [];
    run(name, payload, (value) => thrown.push(value));
    if (thrown.length > 0) {
      throw thrown[0];
    }
  };

  return Object.freeze({ load, emit });
};
