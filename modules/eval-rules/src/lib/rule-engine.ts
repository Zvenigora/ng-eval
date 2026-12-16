import {
  type CompiledRule,
  type CompiledRuleInternals,
  type RuleEffectDeclaration,
  type RuleProblem,
  type Settings,
  compiledRuleInternals,
  compileWithSettings,
  declarationProblems,
  readOptions,
} from './compile-rule';
import { type EffectKey, checkBatch } from './engine-batch';
import type {
  RuleEngineConflict,
  RuleEngineErrorBatch,
  RuleEngineErrorInfo,
  RuleEngineErrorPhase,
  RuleEngineErrorRun,
  RuleEngineEvent,
  RuleEngineOutcome,
  RuleEngineReport,
  RuleEngineRun,
} from './engine-report';
import { type CheckedInput, evaluateInit, evaluateOnError, evaluateRule } from './evaluate-rule';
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
  /**
   * The effects declared to `compileRule` for every rule the engine loads.
   * `createRuleEngine` reads each declaration's `key` once, and the engine
   * calls it to find a batch's conflicts (see `emit`).
   */
  readonly effects?: Readonly<Record<string, RuleEffectDeclaration>>;
  /** Handed to `compileRule` for every rule the engine loads. Default `false`. */
  readonly statements?: boolean;
  /** Handed to `compileRule` for every rule the engine loads. Default `false`. */
  readonly colonIdentifiers?: boolean;
  /**
   * The loop guard: an event whose chain of causes holds this many events is
   * not run. A positive integer. Default 16.
   */
  readonly maxDepth?: number;
  /**
   * What a conflict in a batch does: `'report'`, the default, lists it in the
   * report, and the batch is handed to the sink; `'error'` lists it, and
   * refuses the batch. Any other value throws; a later release may define one.
   */
  readonly onConflict?: 'report' | 'error';
  /**
   * Called with the report, once for each event the engine runs, and for each
   * it does not run as its chain of causes holds `maxDepth` events; an event
   * `emit` throws for, instead of queuing or running it, has no report. The
   * same holds for each `init()` call.
   */
  readonly onRun?: (report: RuleEngineReport) => void;
  /**
   * Called for each failure an event or an `init()` call meets, with what
   * failed and where.
   */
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
   * reads it, a `facts` that throws, facts that are not a plain object, or that
   * throw, as the engine checks them or as a rule's run checks them again, and
   * facts that throw as a filter's `match` reads them each end the event, and
   * nothing is committed. Otherwise the effects of every completed run, in that
   * order, are the batch. An empty batch is not handed to `sink`. Otherwise
   * the `key` of each of its effects whose declaration has
   * one is called once, with the effect's arguments, in the batch's order,
   * until one throws: effects of one name whose keys are the same value
   * (`Object.is`), and whose arguments are not all equal, a different count or
   * an element not `Object.is` to its partner, are a conflict, which the report
   * lists. A `key` that throws refuses the batch, and so does a conflict when
   * `onConflict` is `'error'`: the sink is not called, and nothing is
   * committed. Otherwise the batch is handed to `sink` once: a sink that throws
   * or returns a thenable, whose `then` is not called, fails it, and what it
   * committed is unknown.
   *
   * Then the `onError` batch: the `onError` items of each rule whose run
   * failed, which read `error.phase` as `'evaluate'`, and, when the batch
   * failed or was refused, of each rule with an effect in it, which read it as
   * `'commit'`, each rule's in its own order, the rules in the set's order, a
   * rule with no `onError` item contributing nothing. `error` is a frozen
   * `{ phase, message }`: `message` is the thrown value's `message` when that
   * is an object or a function whose `message` is a string, and the value as a
   * string otherwise, or a fixed text when reading either throws. The items
   * run with the event's facts and the event, and no filter. A section that
   * fails contributes no effect. The effects of the others are a batch, checked
   * and handed to `sink` as the event's is; when it fails or is refused, no
   * `onError` section runs for it. An event that ends before its batch runs no
   * `onError` section. `onError` hears of each failure, and `onRun` is called with the
   * report last.
   *
   * An `emit` made while the engine runs an event, from a port, the payload, a
   * host function, an effect's `key` or a callback, is caused by that event:
   * it queues its own, one level deeper in the chain, and returns, unless that
   * event was refused by the loop guard (see `@throws`). An `emit` made while
   * the engine is idle starts a chain, runs its event, then the queue, first
   * in first out, each event to its end before the next, and returns when the
   * queue is empty. An event whose chain of causes holds `maxDepth` events is
   * not run: `onError` hears of it, phase `'loop'`, with the chain, and `onRun`
   * with its report. An `init()` call is an event of the queue and of a chain,
   * as an `emit` is.
   *
   * @param name the event's name
   * @param payload what a trigger's `match` tests, and a rule reads as
   *   `event.payload`
   * @throws TypeError for a `name` that is not a string, or is empty; and,
   *   for an `emit` made while the engine is idle, once the queue is empty, the
   *   first value `onRun` or `onError` threw for any of its events
   * @throws RangeError for an `emit` made while the engine calls `onRun` or
   *   `onError` for an event, or an `init()` call, the loop guard refused
   */
  emit(name: string, payload?: unknown): void;
  /**
   * Runs the `onInit` items of the engine's set: each active rule with an
   * `onInit` item, in the set's order, whatever its triggers, as
   * `evaluateInit` runs it, the filter included. With none, the call ends
   * there, and `facts` is not called. Otherwise `facts` is called once, and
   * each rule reads what it gave; `event` reads `undefined`. A `facts` that
   * throws, facts that are not a plain object, or that throw, as the engine
   * checks them or as a rule's run checks them again, and facts that throw as
   * a filter's `match` reads them each end the call, phase `'facts'`, and
   * nothing is committed. Otherwise the effects of every completed run are one
   * batch, checked and handed to `sink` as an event's is. A run that fails,
   * and a batch that fails or is refused, run no `onError` section: `onError`
   * hears of each, phase `'init'`, naming the rule for a run. `onRun` is
   * called last, with a report that has no `event`. Calling `init()` again
   * runs the items again.
   *
   * An `init()` call is queued, and its chain counted, as an `emit` is: made
   * while the engine runs an event, it queues and returns; made while the
   * engine is idle, it runs, then the queue, and returns when the queue is
   * empty.
   *
   * @throws for a call made while the engine is idle, once the queue is
   *   empty, the first value `onRun` or `onError` threw for any of its events,
   *   as `emit` does
   * @throws RangeError for a call made while the engine calls `onRun` or
   *   `onError` for an event, or an `init()` call, the loop guard refused
   */
  init(): void;
}

const CALLER = 'createRuleEngine';
const OPTION_KEYS: readonly string[] = [
  'facts', 'sink', 'functions', 'effects', 'statements', 'colonIdentifiers', 'maxDepth', 'onConflict', 'onRun',
  'onError',
];
const MAX_DEPTH = 16;
const THENABLE =
  'The sink returned a thenable, which this release does not await: a batch is committed synchronously, so ' +
  'what this one committed is unknown. Async commit is planned for a later release.';

/** The options, checked and copied. Internal. */
interface EngineSettings {
  readonly facts: () => unknown;
  readonly sink: (effects: readonly RuleEffect[]) => void;
  readonly functions: Readonly<Record<string, unknown>>;
  readonly compile: Settings;
  readonly maxDepth: number;
  /** Each effect name's `key`, for the names whose declaration has one. */
  readonly keys: ReadonlyMap<string, EffectKey>;
  readonly onConflict: 'report' | 'error';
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
      `colonIdentifiers?, maxDepth?, onConflict?, onRun?, onError? }: this is ${describeShape(options)}.`
    );
  }
  for (const key of Reflect.ownKeys(options)) {
    if (typeof key !== 'string' || !OPTION_KEYS.includes(key)) {
      throw new TypeError(
        `${CALLER}'s options have no field ${String(key)}: they are facts, sink, functions, effects, ` +
        `statements, colonIdentifiers, maxDepth, onConflict, onRun and onError.`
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
  const depth = ownField(options, 'maxDepth');
  if (depth !== undefined && (typeof depth !== 'number' || !Number.isInteger(depth) || depth < 1)) {
    throw new TypeError(
      `${CALLER}'s option maxDepth is a positive integer: this is ` +
      `${typeof depth === 'number' ? String(depth) : describeShape(depth)}.`
    );
  }
  const maxDepth = depth === undefined ? MAX_DEPTH : depth;
  const conflict = ownField(options, 'onConflict');
  if (conflict !== undefined && conflict !== 'report' && conflict !== 'error') {
    throw new TypeError(
      `${CALLER}'s option onConflict is 'report' or 'error': this is ` +
      `${typeof conflict === 'string' ? JSON.stringify(conflict) : describeShape(conflict)}.`
    );
  }
  const onConflict = conflict === undefined ? 'report' : conflict;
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
  // compileRule's reader reads each key once, to check it, and hands it here.
  const keys = new Map<string, EffectKey>();
  const compile = readOptions(
    {
      statements: ownField(options, 'statements') as boolean | undefined,
      colonIdentifiers: ownField(options, 'colonIdentifiers') as boolean | undefined,
      functions: names,
      effects: ownField(options, 'effects') as Readonly<Record<string, RuleEffectDeclaration>> | undefined,
    },
    keys
  );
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
  return { facts, sink, functions: Object.freeze(functions), compile, maxDepth, keys, onConflict, onRun, onError };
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
const NO_CONFLICT: readonly RuleEngineConflict[] = Object.freeze([]);
const NO_SECTION: readonly RuleEngineErrorRun[] = Object.freeze([]);
/** The `onError` batch of an event that ran no `onError` section, and of an `init()` call. */
const NO_ERROR_BATCH: RuleEngineErrorBatch = Object.freeze({
  runs: NO_SECTION,
  effects: NO_EFFECT,
  conflicts: NO_CONFLICT,
  outcome: 'none',
});
const UNREADABLE = 'The thrown value could not be read as text.';

/**
 * The `message` an `onError` item reads in `error` (D10): the thrown value's
 * `message` when it is an object or a function whose `message` is a string,
 * the value as a string otherwise, and a fixed text when reading either
 * throws.
 */
const messageOf = (thrown: unknown): string => {
  try {
    if ((typeof thrown === 'object' && thrown !== null) || typeof thrown === 'function') {
      const message: unknown = (thrown as { readonly message?: unknown }).message;
      if (typeof message === 'string') {
        return message;
      }
    }
    return String(thrown);
  } catch {
    return UNREADABLE;
  }
};

/** What became of a batch: its conflicts, its outcome, and what failed or refused it, as the one element of an array. */
interface Committed {
  readonly conflicts: readonly RuleEngineConflict[];
  readonly outcome: RuleEngineOutcome;
  readonly failed: readonly unknown[];
}

/** The positions of a conflict's effects in the batch: `[0] and [2]`, `[0], [1] and [3]`. */
const positions = (conflict: RuleEngineConflict): string => {
  const list = conflict.effects.map((effect) => `[${effect.index}]`);
  return `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;
};

/** An event `emit` or `init` queued: run, or refused by the loop guard, in its turn. Internal. */
interface Queued {
  /** The event's name, absent for an `init()` call. */
  readonly name: string | undefined;
  readonly payload: unknown;
  /** How many events its chain of causes holds: 0 for an event emitted while the engine was idle. */
  readonly depth: number;
  /** The event that was running when it was emitted, absent at depth 0. */
  readonly cause: Queued | undefined;
  /** Each rule that ran for it, as it runs. */
  readonly runs: RuleEngineRun[];
  /** Whether the loop guard refused it. */
  refused: boolean;
}

/** A link of a chain, as `onError`'s `info` holds it. */
type ChainLink = NonNullable<RuleEngineErrorInfo['chain']>[number];

/**
 * What caused an event: each event of its chain, oldest first, its name, none
 * for an `init()` call, and the ids of the rules that ran for it.
 */
const chainOf = (event: Queued): readonly ChainLink[] => {
  const links: ChainLink[] = [];
  for (let cause = event.cause; cause !== undefined; cause = cause.cause) {
    links.unshift(
      Object.freeze({
        ...(cause.name === undefined ? {} : { name: cause.name }),
        rules: Object.freeze(cause.runs.map((one) => one.id)),
      })
    );
  }
  return Object.freeze(links);
};

/** How a message names a queued event: `the event "save"`, or `the init() call`. */
const nameOf = (queued: { readonly name: string | undefined }): string =>
  queued.name === undefined ? 'the init() call' : `the event ${JSON.stringify(queued.name)}`;

/**
 * Creates a rule engine, with no rule loaded.
 *
 * @param options `facts` and `sink`, the ports, each a function and required;
 *   `functions`, the host's implementations by name; `effects`,
 *   `statements` and `colonIdentifiers`, which every compile uses;
 *   `maxDepth`, the loop guard's bound; `onConflict`, what a conflict in a
 *   batch does; and `onRun` and `onError`, the host's callbacks, each
 *   optional
 * @returns the engine, frozen
 * @throws TypeError for options that are not a plain object, or that hold an
 *   own key it does not define, a symbol or a non-enumerable one included;
 *   for a `facts` or a `sink` that is not a function, absent included; for
 *   an `onRun` or an `onError` that is present and not a function; for a
 *   `maxDepth` that is present and not a positive integer; for an
 *   `onConflict` that is present and not `'report'` or `'error'`; for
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
  // The events emitted while the engine runs one, first in first out, and the
  // event it runs, `undefined` while it is idle.
  const queue: Queued[] = [];
  let current: Queued | undefined;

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
   * One event, run to its end (the plan's § 3.4), against the set current
   * when it starts (R14), or one `init()` call (§ 3.8), which has no event
   * (D19). What the host's callbacks throw goes to `caught`, and the event
   * goes on (D9).
   */
  const run = (queued: Queued, caught: (thrown: unknown) => void): void => {
    const rules = state.rules;
    const { name, payload, depth, runs } = queued;
    const event: RuleEngineEvent | undefined = name === undefined ? undefined : Object.freeze({ name, payload });
    // The event, as the report and the info hold it: absent for an init() call.
    const about: { readonly event?: RuleEngineEvent } = event === undefined ? {} : { event };
    const host = (call: () => void): void => {
      try {
        call();
      } catch (thrown) {
        caught(thrown);
      }
    };
    const failure = (
      phase: RuleEngineErrorPhase,
      error: unknown,
      more: Pick<RuleEngineErrorInfo, 'rule' | 'chain'> = {}
    ): void => {
      const { onError } = settings;
      if (onError !== undefined) {
        const info: RuleEngineErrorInfo = { phase, ...about, ...more };
        host(() => onError(error, Object.freeze(info)));
      }
    };
    // `failed` holds what ended the event or failed its batch, as the one
    // element of an array, so a thrown `undefined` is still present.
    const report = (
      effects: readonly RuleEffect[],
      conflicts: readonly RuleEngineConflict[],
      outcome: RuleEngineOutcome,
      failed: readonly unknown[],
      sections: RuleEngineErrorBatch = NO_ERROR_BATCH
    ): void => {
      const { onRun } = settings;
      if (onRun !== undefined) {
        const value: RuleEngineReport = Object.freeze({
          ...about,
          depth,
          runs: Object.freeze(runs),
          effects,
          conflicts,
          outcome,
          onError: sections,
          ...(failed.length === 0 ? {} : { error: failed[0] }),
        });
        host(() => onRun(value));
      }
    };
    /**
     * A batch, checked (§ 3.7) and handed to the sink: an empty one is not.
     * `onError` hears of a refusal (D15) or a failure in `phase`.
     */
    const commit = (
      effects: readonly RuleEffect[],
      owners: readonly string[],
      phase: RuleEngineErrorPhase
    ): Committed => {
      if (effects.length === 0) {
        return { conflicts: NO_CONFLICT, outcome: 'none', failed: [] };
      }
      const { conflicts, thrown } = checkBatch(effects, owners, settings.keys);
      let refusal: readonly unknown[] = thrown;
      if (refusal.length === 0 && conflicts.length > 0 && settings.onConflict === 'error') {
        const [first] = conflicts;
        refusal = [
          new Error(
            `The batch was not committed, as onConflict is 'error': the effects ${JSON.stringify(first.name)} at ` +
            `${positions(first)} of the batch have the same key, and not all the same arguments.`
          ),
        ];
      }
      if (refusal.length > 0) {
        failure(phase, refusal[0]);
        return { conflicts, outcome: 'refused', failed: refusal };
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
        failure(phase, failed[0]);
        return { conflicts, outcome: 'failed', failed };
      }
      return { conflicts, outcome: 'committed', failed: [] };
    };

    if (depth >= settings.maxDepth) {
      queued.refused = true;
      const named = nameOf(queued);
      const error = new RangeError(
        `${named.charAt(0).toUpperCase()}${named.slice(1)} was not run: its chain of causes holds ${depth} ` +
        `events, and maxDepth is ${settings.maxDepth}.`
      );
      failure('loop', error, { chain: chainOf(queued) });
      return report(NO_EFFECT, NO_CONFLICT, 'none', [error]);
    }
    let matching: CompiledRule[];
    if (event === undefined) {
      // R13: every active rule with an onInit item, whatever its triggers.
      matching = rules.filter((rule) => {
        const internals = compiledRuleInternals(rule);
        return internals !== undefined && internals.active && internals.onInit.length > 0;
      });
    } else {
      try {
        matching = rules.filter((rule) => runsFor(rule, event.name, payload));
      } catch (error) {
        failure('match', error);
        return report(NO_EFFECT, NO_CONFLICT, 'none', [error]);
      }
    }
    if (matching.length === 0) {
      return report(NO_EFFECT, NO_CONFLICT, 'none', []);
    }
    let facts: Record<string, unknown>;
    try {
      facts = checkFacts(settings.facts(), 'RuleEngine');
    } catch (error) {
      failure('facts', error);
      return report(NO_EFFECT, NO_CONFLICT, 'none', [error]);
    }
    const functions = settings.functions as RuleEngineOptions['functions'];
    for (const rule of matching) {
      let result: RuleResult;
      try {
        // An init() call's rules read `event` as undefined (D19).
        result =
          event === undefined ? evaluateInit(rule, { facts, functions }) : evaluateRule(rule, { facts, event, functions });
      } catch (error) {
        // The engine gives evaluateRule and evaluateInit an input they accept
        // but for the facts, which they check again: what they throw here, the
        // facts threw or were refused as they were checked, or threw as a
        // filter's match read them.
        failure('facts', error);
        return report(NO_EFFECT, NO_CONFLICT, 'none', [error]);
      }
      runs.push(Object.freeze({ id: rule.id, result }));
      if (result.status === 'failed') {
        failure(event === undefined ? 'init' : 'evaluate', result.error, { rule: rule.id });
      }
    }
    const effects: readonly RuleEffect[] = Object.freeze(runs.flatMap((one) => one.result.effects));
    const owners = runs.flatMap((one) => one.result.effects.map(() => one.id));
    const batch = commit(effects, owners, event === undefined ? 'init' : 'commit');
    if (event === undefined) {
      // D7: an init() call runs no onError section.
      return report(effects, batch.conflicts, batch.outcome, batch.failed);
    }

    // The onError batch (R11, D5, D10, D17, D18): the sections of the rules
    // whose run failed, and, when the batch failed or was refused, of those
    // with an effect in it, in the set's order. The commit's message is read
    // once, when a section first needs it.
    const input: CheckedInput = { facts, event, functions: settings.functions };
    let commitMessage: string | undefined;
    const sections: RuleEngineErrorRun[] = [];
    matching.forEach((rule, index) => {
      const { result } = runs[index];
      const phase =
        result.status === 'failed'
          ? 'evaluate'
          : batch.failed.length > 0 && result.effects.length > 0
            ? 'commit'
            : undefined;
      if (phase === undefined || (compiledRuleInternals(rule) as CompiledRuleInternals).onError.length === 0) {
        return;
      }
      const message = phase === 'evaluate' ? messageOf(result.error) : (commitMessage ??= messageOf(batch.failed[0]));
      const ran = evaluateOnError(rule, input, Object.freeze({ phase, message }));
      sections.push(Object.freeze({ id: rule.id, phase, result: ran }));
      if (ran.status === 'failed') {
        failure('onError', ran.error, { rule: rule.id });
      }
    });
    if (sections.length === 0) {
      return report(effects, batch.conflicts, batch.outcome, batch.failed);
    }
    const sectionEffects: readonly RuleEffect[] = Object.freeze(sections.flatMap((one) => one.result.effects));
    const done = commit(
      sectionEffects,
      sections.flatMap((one) => one.result.effects.map(() => one.id)),
      'onError'
    );
    return report(
      effects,
      batch.conflicts,
      batch.outcome,
      batch.failed,
      Object.freeze({
        runs: Object.freeze(sections),
        effects: sectionEffects,
        conflicts: done.conflicts,
        outcome: done.outcome,
        ...(done.failed.length === 0 ? {} : { error: done.failed[0] }),
      })
    );
  };

  /**
   * Runs `queued` and drains the queue, when the engine is idle; queues it,
   * when the engine runs an event (R1, R2), unless the loop guard refused that
   * event (D13).
   */
  const submit = (queued: Omit<Queued, 'depth' | 'cause' | 'runs' | 'refused'>, caller: string): void => {
    if (current !== undefined) {
      if (current.refused) {
        throw new RangeError(
          `RuleEngine.${caller} does not queue ${queued.name === undefined ? 'an init() call' : nameOf(queued)}: ` +
          `${nameOf(current)}, whose callback ${caller === 'emit' ? 'emits' : 'calls'} it, was refused by the loop guard.`
        );
      }
      queue.push({ ...queued, depth: current.depth + 1, cause: current, runs: [], refused: false });
      return;
    }
    const thrown: unknown[] = [];
    queue.push({ ...queued, depth: 0, cause: undefined, runs: [], refused: false });
    try {
      for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
        current = next;
        run(next, (value) => thrown.push(value));
      }
    } finally {
      // So that a throw `run` does not expect leaves the engine idle.
      current = undefined;
      queue.length = 0;
    }
    if (thrown.length > 0) {
      throw thrown[0];
    }
  };

  const emit = (name: string, payload?: unknown): void => {
    if (typeof name !== 'string' || name === '') {
      throw new TypeError(
        `RuleEngine.emit takes the event's name as a string that is not empty: this is ` +
        `${name === '' ? 'the empty string' : describeShape(name)}.`
      );
    }
    submit({ name, payload }, 'emit');
  };

  const init = (): void => {
    submit({ name: undefined, payload: undefined }, 'init');
  };

  return Object.freeze({ load, emit, init });
};
