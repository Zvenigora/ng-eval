import {
  type CompiledRule,
  type CompiledRuleInternals,
  type RuleEffectDeclaration,
  type RuleProblem,
  type Settings,
  compiledRuleInternals,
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
  RuleEngineNodeReport,
  RuleEngineOutcome,
  RuleEngineReport,
  RuleEngineRun,
} from './engine-report';
import { type CheckedInput, evaluateOnError, initSteps, ruleSteps } from './evaluate-rule';
import { isPlainObject, matchesPattern } from './pattern';
import { checkFacts, describeShape } from './rule-context';
import type { RuleEffect, RuleResult } from './rule-result';
import { type Segment, type Steps, runAsync, runSync, signalOf } from './run-steps';
import { type LoadedWorkflow, loadSet } from './workflow';
import { type RunBatch, type RunGuards, evaluateGuard, runWorkflow } from './workflow-run';

/**
 * `createRuleEngine`: the Phase 13 plan's § 3, each exit criterion of whose
 * steps is a row of `rule-engine.spec.ts`; and `createAsyncRuleEngine`, the
 * Phase 16 plan's § 3, whose rows are in `rule-engine-async.spec.ts`. An event
 * is one definition, `createCore`'s `run`, written as steps (that plan's D8):
 * each factory has the queue, and the driver, of its own.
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
 * every problem found, each path the node's from the set down,
 * `[1].nodes[0].decisions[0].cases[1].if`, and a node's own problem at its
 * path, `[2]`.
 */
export interface RuleEngineLoadResult {
  readonly ok: boolean;
  readonly problems: readonly RuleProblem[];
}

/** An engine `createRuleEngine` returned. */
export interface RuleEngine {
  /**
   * Reads each node, a rule or a workflow node, a sequence or a branch, to a
   * depth of 32, the top-level node the first, and compiles each rule it reads
   * with the engine's options. When no node has a problem, the nodes become the
   * engine's set, in their order; otherwise nothing loads. The result holds
   * every problem `compileRule` gave for a rule read, every problem of the
   * tree's own checks, and a `duplicate-id` problem at the `id` of each node
   * read whose `id` an earlier node has, a node before its children: a rule
   * that did not compile is compared with none, and neither is a workflow node
   * whose own fields have a problem. A node 33 deep is `invalid-field`, and
   * neither its fields nor what it holds are read. A workflow node, a case, a
   * `nodes` or `cases` array or an array of rules that is the same object at
   * two paths is `invalid-field` at the second, and is not read there. When
   * nothing else is wrong, each `run.<name>` read and each label a guard reads
   * is checked against the nodes able to run before it, `unknown-export`,
   * `unknown-rule` or `unknown-decision` when none provides it. An empty array
   * loads an empty set.
   *
   * @param nodes the nodes, each a rule as `compileRule` takes one, a
   *   sequence or a branch
   * @throws TypeError for `nodes` that is not an array
   */
  load(nodes: readonly unknown[]): RuleEngineLoadResult;
  /**
   * Runs an event against the engine's set: its top-level rules, then its
   * top-level workflows. The top-level rules whose trigger names the event,
   * and whose `match`, if any, the payload matches, run once each, in the
   * set's order, an inactive rule never; then each active top-level workflow,
   * a sequence or a branch, one of whose triggers does, in the set's order.
   * With neither, the event ends there. A payload that throws as a trigger's
   * `match` reads it ends the event, and nothing runs.
   *
   * When a top-level rule runs, `facts` is called once, and every such rule
   * reads what it gave, and the event as `event`. A `facts` that throws,
   * facts that are not a plain object, or that throw, as the engine checks
   * them or as a rule's run checks them again, and facts that throw as a
   * filter's `match` reads them each end the top-level rules' part of the
   * event, and nothing of it is committed; the workflows still run. Otherwise
   * the effects of every completed run, in that order, are the batch. An empty
   * batch is not handed to `sink`. Otherwise the `key` of each of its effects
   * whose declaration has one is called once, with the effect's arguments, in
   * the batch's order, until one throws: effects of one name whose keys are the
   * same value (`Object.is`), and whose arguments are not all equal, a
   * different count or an element not `Object.is` to its partner, are a
   * conflict, which the report lists. A `key` that throws refuses the batch,
   * and so does a conflict when `onConflict` is `'error'`: the sink is not
   * called, and nothing is committed. Otherwise the batch is handed to `sink`
   * once: a sink that throws or returns a thenable, whose `then` is not called,
   * fails it, and what it committed is unknown.
   *
   * Then the `onError` batch: the `onError` items of each rule whose run
   * failed, which read `error.phase` as `'evaluate'`, and, when the batch
   * failed or was refused, of each rule with an effect in it, which read it as
   * `'commit'`, each rule's in its own order, the rules in the set's order, a
   * rule with no `onError` item contributing nothing. `error` is a frozen
   * `{ phase, message }`: `message` is the thrown value's `message` when that
   * is an object or a function whose `message` is a string, and the value as a
   * string otherwise, or a fixed text when reading either throws. The items
   * run with the batch's facts and the event, and no filter. A section that
   * fails contributes no effect. The effects of the others are a batch, checked
   * and handed to `sink` as the first is; when it fails or is refused, no
   * `onError` section runs for it. A part that ends before its batch runs no
   * `onError` section.
   *
   * A sequence runs its children in order, an inactive one never. A child that
   * is a rule, or an array of rules, runs as the top-level rules do, its
   * active rules alone, which hold no triggers: its own call of `facts`, made
   * once the node before it has ended, so that it reads what that node
   * committed, its own batch, handed to `sink` as one, and its own `onError`
   * batch. Each of its rules reads, as `run.<name>`, the exports of each run
   * that completed in a node of its top-level workflow that ran before it, at
   * any depth, whatever became of that node's batch: a name no such run
   * exported, as its rule failed, was skipped or did not run, reads
   * `undefined`, and each top-level workflow's run starts with no export, for
   * each event. A child fails when a run in it fails, its batch fails or is
   * refused, or the facts end it; a sequence fails when a child of it fails.
   * After a child fails, a sequence whose `onError` is `'stop'`, the default,
   * runs no later child, and one whose `onError` is `'continue'` runs the
   * next.
   *
   * A branch reads its cases in order, and runs the node of the first that
   * holds, as a sequence runs a child, an inactive one never; no later case's
   * guard is evaluated. A case with no `if` holds when it is reached, and a
   * case with a guard when the guard's value is truthy. Before the first
   * guard, `facts` is called once, and each guard reads those facts,
   * read-only, as a rule's run does; the event as `event`; as `run.<name>`
   * the exports a rule in the branch's place reads; the engine's functions;
   * and as `labels.<ruleId>.<decision>` the label the rule of that `id` gave
   * once its run completed in a node of its top-level workflow that ran
   * before the branch: a rule whose run failed, was skipped or did not run,
   * and a decision that matched no case, read `undefined`, and a top-level
   * workflow's run starts with no label, for each event. When no case holds,
   * the branch runs nothing, and has not failed. A guard that throws, as one
   * that writes into the facts does, or whose value is a `Promise`, and facts
   * that fail before the first guard, fail the branch, phase `'guard'` or
   * `'facts'`, and so does the node it ran when that node fails.
   *
   * A workflow that fails ends alone: the event's later workflows run.
   * `onError` hears of each failure, its `info` naming, as `node`, the
   * sequence or branch of the child that failed, or the branch whose facts or
   * guard failed; it does not hear again of a sequence or branch that fails
   * because a child did; and `onRun` is called with the report last, once
   * for the event.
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
   * @throws TypeError for a `name` that is not a string, or is empty
   * @throws for an `emit` made while the engine is idle, once the queue is
   *   empty, the first value `onRun` or `onError` threw for any of its events,
   *   as it was thrown, whatever its type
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

/**
 * What the sink of an async engine is handed beside the batch. Frozen. A later
 * release may add a field.
 */
export interface AsyncRuleSinkContext {
  /**
   * Queues an event caused by the one whose batch the sink was handed, one
   * level deeper in its chain, before an `await` of the sink's and after one.
   * It returns nothing to wait for. It works until that event has ended, once
   * its `onRun` has returned.
   *
   * @throws TypeError for a `name` that is not a string, or is empty, and for
   *   a third argument other than `undefined`
   * @throws RangeError once the event has ended
   */
  readonly emit: (name: string, payload?: unknown) => void;
  /**
   * The signal of the event's chain, for the sink to hand to what it calls:
   * the one given to the `emit` or `init()` call that started the chain, and
   * `undefined` when it was given none.
   */
  readonly signal: AbortSignal | undefined;
}

/**
 * What `createAsyncRuleEngine` takes: the options of `createRuleEngine`, but
 * for what the sink is handed and may return. Any other own key throws.
 */
export interface AsyncRuleEngineOptions extends Omit<RuleEngineOptions, 'sink'> {
  /**
   * The commit port, a function. Required. The engine waits for a thenable it
   * returns, and ignores any other value.
   */
  readonly sink: (effects: readonly RuleEffect[], context: AsyncRuleSinkContext) => unknown;
}

/** An engine `createAsyncRuleEngine` returned. */
export interface AsyncRuleEngine {
  /**
   * Loads a set as {@link RuleEngine.load} does, and takes a rule with a
   * calculation whose whole `value` is an `await`. A set loaded while an event
   * runs or waits is the next event's: that one ends with the set it started
   * with.
   *
   * @param nodes the nodes, as {@link RuleEngine.load} takes them
   * @throws TypeError for `nodes` that is not an array
   */
  load(nodes: readonly unknown[]): RuleEngineLoadResult;
  /**
   * Runs an event as {@link RuleEngine.emit} does, and waits where that one
   * does not: for a calculation that is an `await`, the rules one after
   * another in the set's order; and for a thenable the sink returns, before
   * the `onError` batch and before a workflow's next node, whose facts are
   * read once it has settled. One that rejects fails its batch, as a sink
   * that throws does. What `facts` gave is not copied: a field that runs
   * after a wait reads what the host has changed in it since. A promise from
   * `facts` is not a plain object, and ends the part, phase `'facts'`; one
   * from `onRun` or `onError` is not waited for.
   *
   * Events run one at a time, first in first out, each to its end, its waits
   * included, before the next starts. The first event starts before its `emit`
   * returns, and so does one emitted once the promise of every earlier call
   * that started a chain has settled. One emitted sooner is queued, and starts
   * after its `emit` has returned, though the event before it waited for
   * nothing. A wait that never ends holds the queue for good, unless the
   * signal of the event that waits aborts.
   *
   * An event is caused by the running one, and is one level deeper in its
   * chain, when its `emit` is the one the sink was handed, or when this
   * `emit` is called while the running one runs and does not wait: in a port,
   * a host function or a callback, for example, before it returns, and, in an
   * async one, before its first `await`. Called so, this `emit` returns a
   * promise that is already resolved, and does not wait for its event. Any
   * other call starts a chain of its own, at depth 0, one made after an
   * `await` in a sink or a host function included, and one made in the `then`
   * of a thenable the engine waits for: `maxDepth` does not stop a loop made
   * that way. An async sink that makes such a call and awaits it waits for an
   * event that waits for the sink, so neither ends unless the signal of the
   * sink's own event aborts.
   *
   * `options.signal` cancels the event, and with it each event of its chain
   * that has not ended, as they keep it. It is read, among other places,
   * before a rule, a call of the sink or a workflow's node; after each
   * calculation whose `value` ran, the last one included; while an `await` or
   * the sink is waited for; and where something the host threw, or rejected
   * with, would be reported as a failure. A field or a function that
   * is running is not interrupted. Once the event is cancelled, no later rule,
   * node or `onError` section of it runs, and no batch is handed to the sink:
   * `onError` hears of it once, phase `'cancel'`, with the signal's `reason`,
   * and `onRun` is handed a report whose `cancelled` is `true`. A cancellation
   * does not reject the promise. A sink that is waited for is waited
   * for no longer: its batch is `'failed'`, as what it committed is unknown,
   * and it goes on working while the next event runs, if it does not heed the
   * signal it was handed. An event that is still queued when its signal aborts
   * is reported when its turn comes, and the promise of its chain settles no
   * sooner; one the loop guard refuses is reported as refused, its signal
   * unread. An event
   * whose signal aborts after the last place it is read there, in its `onRun`
   * for example, is not cancelled. For a timeout, `AbortSignal.timeout(ms)`.
   *
   * @param name the event's name
   * @param payload what a trigger's `match` tests, and a rule reads as
   *   `event.payload`
   * @param options `signal`, an `AbortSignal`, for an event that starts a chain
   * @returns a promise: already resolved for an event the running one causes,
   *   and for any other one that settles once the event has ended, and with it
   *   every event of its chain. A rule or a batch that fails does not reject
   *   it. What `onRun` or `onError` throws for one of those events does: it
   *   rejects with the first value thrown, as it was thrown
   * @throws TypeError at the call, not as a rejection, for a `name` that is
   *   not a string, or is empty; for options that are not a plain object, that
   *   hold another own key, or whose `signal` is not an `AbortSignal`; and for
   *   a `signal` given for an event the running one causes
   * @throws RangeError at the call, for an `emit` made while the engine calls
   *   `onRun` or `onError` for an event, or an `init()` call, the loop guard
   *   refused
   */
  emit(name: string, payload?: unknown, options?: { readonly signal?: AbortSignal }): Promise<void>;
  /**
   * Runs the `onInit` items of the engine's set as {@link RuleEngine.init}
   * does, and waits for a thenable the sink returns. It is queued, its chain
   * counted, and its signal read, as an `emit`'s is.
   *
   * @param options as {@link AsyncRuleEngine.emit} takes them
   * @returns a promise, as {@link AsyncRuleEngine.emit} returns one
   * @throws TypeError at the call, for options {@link AsyncRuleEngine.emit}
   *   throws for
   * @throws RangeError at the call, as {@link AsyncRuleEngine.emit} does
   */
  init(options?: { readonly signal?: AbortSignal }): Promise<void>;
}

const OPTION_KEYS: readonly string[] = [
  'facts', 'sink', 'functions', 'effects', 'statements', 'colonIdentifiers', 'maxDepth', 'onConflict', 'onRun',
  'onError',
];
const MAX_DEPTH = 16;
const THENABLE =
  'The sink returned a thenable, which this engine does not wait for: a batch is committed synchronously, so ' +
  'what this one committed is unknown. An engine of createAsyncRuleEngine waits for one.';

/** The options, checked and copied. Internal. */
interface EngineSettings {
  readonly facts: () => unknown;
  readonly sink: (effects: readonly RuleEffect[], context?: AsyncRuleSinkContext) => unknown;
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
 * `caller` is the factory, which each message names; `asyncCalculations` is
 * its own, and no option of the host's (the Phase 16 plan's R1).
 */
const readEngineOptions = (options: unknown, caller: string, asyncCalculations: boolean): EngineSettings => {
  if (!isPlainObject(options)) {
    throw new TypeError(
      `${caller} takes its options as a plain object, { facts, sink, functions?, effects?, statements?, ` +
      `colonIdentifiers?, maxDepth?, onConflict?, onRun?, onError? }: this is ${describeShape(options)}.`
    );
  }
  for (const key of Reflect.ownKeys(options)) {
    if (typeof key !== 'string' || !OPTION_KEYS.includes(key)) {
      throw new TypeError(
        `${caller}'s options have no field ${String(key)}: they are facts, sink, functions, effects, ` +
        `statements, colonIdentifiers, maxDepth, onConflict, onRun and onError.`
      );
    }
  }
  const port = (key: 'facts' | 'sink'): unknown => {
    const value = ownField(options, key);
    if (typeof value !== 'function') {
      throw new TypeError(`${caller}'s option ${key} is a function, and required: this is ${describeShape(value)}.`);
    }
    return value;
  };
  const facts = port('facts') as () => unknown;
  const sink = port('sink') as EngineSettings['sink'];
  const callback = (key: 'onRun' | 'onError'): unknown => {
    const value = ownField(options, key);
    if (value !== undefined && typeof value !== 'function') {
      throw new TypeError(`${caller}'s option ${key} is a function: this is ${describeShape(value)}.`);
    }
    return value;
  };
  const onRun = callback('onRun') as EngineSettings['onRun'];
  const onError = callback('onError') as EngineSettings['onError'];
  const depth = ownField(options, 'maxDepth');
  if (depth !== undefined && (typeof depth !== 'number' || !Number.isInteger(depth) || depth < 1)) {
    throw new TypeError(
      `${caller}'s option maxDepth is a positive integer: this is ` +
      `${typeof depth === 'number' ? String(depth) : describeShape(depth)}.`
    );
  }
  const maxDepth = depth === undefined ? MAX_DEPTH : depth;
  const conflict = ownField(options, 'onConflict');
  if (conflict !== undefined && conflict !== 'report' && conflict !== 'error') {
    throw new TypeError(
      `${caller}'s option onConflict is 'report' or 'error': this is ` +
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
        `${caller}'s option functions is a plain object of implementations by name: this is ${describeShape(given)}.`
      );
    }
    for (const name of Reflect.ownKeys(given)) {
      if (typeof name !== 'string') {
        throw new TypeError(
          `${caller}'s option functions names an implementation by the symbol ${String(name)}: a function's name ` +
          `is a string.`
        );
      }
      const implementation: unknown = given[name];
      if (typeof implementation !== 'function') {
        throw new TypeError(
          `${caller}'s option functions holds ${name} as ${describeShape(implementation)}, not a function.`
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
      asyncCalculations,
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
      `${caller}'s option ${option} declares ${JSON.stringify(name)}, which compileRule refuses: ${problem.message}`
    );
  }
  return { facts, sink, functions: Object.freeze(functions), compile, maxDepth, keys, onConflict, onRun, onError };
};

/** Whether a top-level node runs for an event (R6, R4): active, and a trigger that names it and matches. */
const triggered = (
  active: boolean,
  triggers: CompiledRuleInternals['triggers'],
  name: string,
  payload: unknown
): boolean =>
  active &&
  triggers.some(
    (trigger) => trigger.event === name && (trigger.match === undefined || matchesPattern(trigger.match, payload))
  );

/** Whether a top-level rule runs for an event (R6). */
const runsFor = (rule: CompiledRule, name: string, payload: unknown): boolean => {
  const internals = compiledRuleInternals(rule);
  return internals !== undefined && triggered(internals.active, internals.triggers, name, payload);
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

/**
 * The top-level rules' part of an event, or a workflow node's: its batch,
 * what became of it, what ended the part or failed or refused its batch, as
 * the one element of an array, and its `onError` batch.
 */
interface Part extends Committed {
  readonly effects: readonly RuleEffect[];
  readonly sections: RuleEngineErrorBatch;
}

/** A part that ran nothing. */
const NONE: Part = {
  effects: NO_EFFECT,
  conflicts: NO_CONFLICT,
  outcome: 'none',
  failed: [],
  sections: NO_ERROR_BATCH,
};
const NO_TREE: readonly RuleEngineNodeReport[] = Object.freeze([]);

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
  /** Each top-level rule that ran for it, as it runs. */
  readonly runs: RuleEngineRun[];
  /** The `id` of each rule that ran for it, a workflow's included, in the order they ran. */
  readonly ran: string[];
  /** Whether the loop guard refused it. */
  refused: boolean;
  /** The signal that cancels it, an async engine's alone. */
  readonly signal?: AbortSignal;
}

/** A link of a chain, as `onError`'s `info` holds it. */
type ChainLink = NonNullable<RuleEngineErrorInfo['chain']>[number];

/**
 * What caused an event: each event of its chain, oldest first, its name, none
 * for an `init()` call, and the ids of the rules that ran for it, in the
 * order they ran.
 */
const chainOf = (event: Queued): readonly ChainLink[] => {
  const links: ChainLink[] = [];
  for (let cause = event.cause; cause !== undefined; cause = cause.cause) {
    links.unshift(
      Object.freeze({
        ...(cause.name === undefined ? {} : { name: cause.name }),
        rules: Object.freeze([...cause.ran]),
      })
    );
  }
  return Object.freeze(links);
};

/** How a message names a queued event: `the event "save"`, or `the init() call`. */
const nameOf = (queued: { readonly name: string | undefined }): string =>
  queued.name === undefined ? 'the init() call' : `the event ${JSON.stringify(queued.name)}`;

/** What an engine's own messages call it. */
type EngineName = 'RuleEngine' | 'AsyncRuleEngine';

/** Checks an event's name, for the `emit` the message names as `caller`. */
const checkName = (name: unknown, caller: string): void => {
  if (typeof name !== 'string' || name === '') {
    throw new TypeError(
      `${caller} takes the event's name as a string that is not empty: this is ` +
      `${name === '' ? 'the empty string' : describeShape(name)}.`
    );
  }
};

/** What a call made from a callback of an event the loop guard refused throws (D13). */
const afterRefusal = (
  engine: EngineName,
  caller: 'emit' | 'init',
  queued: Pick<Queued, 'name'>,
  current: Queued
): RangeError =>
  new RangeError(
    `${engine}.${caller} does not queue ${queued.name === undefined ? 'an init() call' : nameOf(queued)}: ` +
    `${nameOf(current)}, whose callback ${caller === 'emit' ? 'emits' : 'calls'} it, was refused by the loop guard.`
  );

/**
 * What the two engines share: the loaded set, and one event's run, as steps.
 * `hand` calls the sink with a batch, and gives what the run then waits for,
 * if anything. It throws what fails the batch.
 */
const createCore = <Q extends Queued>(
  settings: EngineSettings,
  engine: EngineName,
  hand: (effects: readonly RuleEffect[], queued: Q) => { readonly wait: unknown } | undefined
) => {
  // The set the engine runs, replaced whole by a load that succeeds: its
  // top-level rules, and its top-level workflows.
  const state: { rules: readonly CompiledRule[]; workflows: readonly LoadedWorkflow[] } = {
    rules: Object.freeze([]),
    workflows: Object.freeze([]),
  };

  const load = (nodes: readonly unknown[]): RuleEngineLoadResult => {
    if (!Array.isArray(nodes)) {
      throw new TypeError(`${engine}.load takes the nodes as an array: this is ${describeShape(nodes)}.`);
    }
    const loaded = loadSet(nodes, settings.compile);
    if (loaded.problems.length > 0) {
      return Object.freeze({ ok: false, problems: Object.freeze([...loaded.problems]) });
    }
    state.rules = Object.freeze([...loaded.rules]);
    state.workflows = Object.freeze([...loaded.workflows]);
    return Object.freeze({ ok: true, problems: Object.freeze([]) });
  };

  /**
   * One event, run to its end (the plan's § 3.4), against the set current
   * when it starts (R14), or one `init()` call (§ 3.8), which has no event
   * (D19). What the host's callbacks throw goes to `caught`, and the event
   * goes on (D9).
   */
  const run = function* (queued: Q, caught: (thrown: unknown) => void): Steps<void> {
    const { rules, workflows } = state;
    const { name, payload, depth, runs, ran, signal } = queued;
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
      more: Pick<RuleEngineErrorInfo, 'rule' | 'node' | 'chain'> = {}
    ): void => {
      const { onError } = settings;
      if (onError !== undefined) {
        const info: RuleEngineErrorInfo = { phase, ...about, ...more };
        host(() => onError(error, Object.freeze(info)));
      }
    };
    // Once the event is cancelled: the signal's reason, as it was then.
    let stop: { readonly reason: unknown } | undefined;
    /**
     * Whether the event is cancelled, read wherever something of it is still to
     * run and wherever a host's call failed it (the Phase 16 plan's R11), or
     * `heard`, when a wait or a run has ended for the signal. `onError` hears
     * of it once, with `at`, where it was first found (R12).
     */
    const cancelled = (at: Pick<RuleEngineErrorInfo, 'rule' | 'node'> = {}, heard = false): boolean => {
      if (stop === undefined && signal !== undefined && (heard || signal.aborted)) {
        stop = { reason: signal.reason };
        failure('cancel', stop.reason, at);
      }
      return stop !== undefined;
    };
    /** What failed a part or a batch: the signal's reason once the event is cancelled. */
    const cause = (error?: unknown): readonly unknown[] => [stop === undefined ? error : stop.reason];
    // The report of the top-level rules' part, and each top-level workflow's.
    const report = (part: Part, trees: readonly RuleEngineNodeReport[] = NO_TREE): void => {
      const { onRun } = settings;
      if (onRun !== undefined) {
        const value: RuleEngineReport = Object.freeze({
          ...about,
          depth,
          runs: Object.freeze(runs),
          effects: part.effects,
          conflicts: part.conflicts,
          outcome: part.outcome,
          onError: part.sections,
          ...(stop !== undefined
            ? { error: stop.reason, cancelled: true }
            : part.failed.length === 0
              ? {}
              : { error: part.failed[0] }),
          workflows: trees,
        });
        host(() => onRun(value));
      }
    };
    /**
     * A batch, checked (§ 3.7) and handed to the sink: an empty one is not.
     * `onError` hears of a refusal (D15) or a failure in `phase`, with `at`.
     */
    const commit = function* (
      effects: readonly RuleEffect[],
      owners: readonly string[],
      phase: RuleEngineErrorPhase,
      at: Pick<RuleEngineErrorInfo, 'node'>
    ): Steps<Committed> {
      if (effects.length === 0) {
        return { conflicts: NO_CONFLICT, outcome: 'none', failed: [] };
      }
      if (cancelled(at)) {
        return { conflicts: NO_CONFLICT, outcome: 'none', failed: cause() };
      }
      const { conflicts, thrown } = checkBatch(effects, owners, settings.keys);
      if (cancelled(at)) {
        // An effect's key aborted the signal: the batch is neither handed over nor refused.
        return { conflicts, outcome: 'none', failed: cause() };
      }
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
        failure(phase, refusal[0], at);
        return { conflicts, outcome: 'refused', failed: refusal };
      }
      let failed: readonly unknown[] = [];
      try {
        const handed = hand(effects, queued);
        if (handed !== undefined) {
          const settled = yield handed.wait;
          if ('cancelled' in settled) {
            cancelled(at, true);
            failed = cause();
          } else if ('error' in settled) {
            failed = [settled.error];
          }
        }
      } catch (thrown) {
        failed = [thrown];
      }
      if (failed.length > 0) {
        if (!cancelled(at)) {
          failure(phase, failed[0], at);
        }
        return { conflicts, outcome: 'failed', failed: cause(failed[0]) };
      }
      return { conflicts, outcome: 'committed', failed: [] };
    };
    /**
     * The rules of the top-level part, or of a workflow's node, run as one
     * batch (§ 3.4, R5): one call of `facts`, each rule's run, pushed to
     * `into` and to the chain's `ran`, the batch, and its `onError` batch.
     * `at` names the node's sequence or branch in each failure's info; `run`,
     * for a workflow's node, is what its rules read as `run` (R6).
     */
    const batch = function* (
      matching: readonly CompiledRule[],
      into: RuleEngineRun[],
      at: Pick<RuleEngineErrorInfo, 'node'>,
      run?: Readonly<Record<string, unknown>>
    ): Steps<Part> {
      if (cancelled(at)) {
        return { ...NONE, failed: cause() };
      }
      let facts: Record<string, unknown>;
      try {
        facts = checkFacts(settings.facts(), 'RuleEngine');
      } catch (error) {
        if (!cancelled(at)) {
          failure('facts', error, at);
        }
        return { ...NONE, failed: cause(error) };
      }
      const functions = settings.functions as RuleEngineOptions['functions'];
      for (const rule of matching) {
        if (cancelled(at)) {
          return { ...NONE, failed: cause() };
        }
        let result: RuleResult;
        try {
          // An init() call's rules read `event` as undefined (D19).
          result =
            event === undefined
              ? yield* initSteps(rule, { facts, functions }, signal)
              : yield* ruleSteps(
                  rule,
                  run === undefined ? { facts, event, functions } : { facts, event, functions, run },
                  signal
                );
        } catch (error) {
          // The engine gives ruleSteps and initSteps an input they accept
          // but for the facts, which they check again: what they throw here, the
          // facts threw or were refused as they were checked, or threw as a
          // filter's match read them.
          if (!cancelled(at)) {
            failure('facts', error, at);
          }
          return { ...NONE, failed: cause(error) };
        }
        into.push(Object.freeze({ id: rule.id, result }));
        ran.push(rule.id);
        if (result.status === 'cancelled') {
          cancelled({ rule: rule.id, ...at }, true);
          return { ...NONE, failed: cause() };
        }
        if (result.status === 'failed') {
          failure(event === undefined ? 'init' : 'evaluate', result.error, { rule: rule.id, ...at });
        }
      }
      const effects: readonly RuleEffect[] = Object.freeze(into.flatMap((one) => one.result.effects));
      const owners = into.flatMap((one) => one.result.effects.map(() => one.id));
      const committed = yield* commit(effects, owners, event === undefined ? 'init' : 'commit', at);
      const done: Part = { effects, ...committed, sections: NO_ERROR_BATCH };
      if (event === undefined) {
        // D7: an init() call runs no onError section.
        return done;
      }

      // The onError batch (R11, D5, D10, D17, D18): the sections of the rules
      // whose run failed, and, when the batch failed or was refused, of those
      // with an effect in it, in the set's order. The commit's message is read
      // once, when a section first needs it.
      const input: CheckedInput = { facts, event, functions: settings.functions };
      let commitMessage: string | undefined;
      const sections: RuleEngineErrorRun[] = [];
      for (const [index, rule] of matching.entries()) {
        const { result } = into[index];
        const phase =
          result.status === 'failed'
            ? 'evaluate'
            : committed.failed.length > 0 && result.effects.length > 0
              ? 'commit'
              : undefined;
        if (phase === undefined || (compiledRuleInternals(rule) as CompiledRuleInternals).onError.length === 0) {
          continue;
        }
        if (cancelled(at)) {
          break;
        }
        const message =
          phase === 'evaluate' ? messageOf(result.error) : (commitMessage ??= messageOf(committed.failed[0]));
        const sectionRun = evaluateOnError(rule, input, Object.freeze({ phase, message }));
        sections.push(Object.freeze({ id: rule.id, phase, result: sectionRun }));
        if (sectionRun.status === 'failed' && !cancelled({ rule: rule.id, ...at })) {
          failure('onError', sectionRun.error, { rule: rule.id, ...at });
        }
      }
      if (sections.length === 0) {
        return done;
      }
      const sectionEffects: readonly RuleEffect[] = Object.freeze(sections.flatMap((one) => one.result.effects));
      const after = yield* commit(
        sectionEffects,
        sections.flatMap((one) => one.result.effects.map(() => one.id)),
        'onError',
        at
      );
      return {
        ...done,
        sections: Object.freeze({
          runs: Object.freeze(sections),
          effects: sectionEffects,
          conflicts: after.conflicts,
          outcome: after.outcome,
          ...(after.failed.length === 0 ? {} : { error: after.failed[0] }),
        }),
      };
    };
    /** A rule, or an array of rules, of a workflow, run as one batch (D8), and its report (D11). */
    const node: RunBatch = function* (kind, id, members, parent, run) {
      const own: RuleEngineRun[] = [];
      const part = yield* batch(members, own, { node: parent }, run);
      return Object.freeze({
        kind,
        ...(id === undefined ? {} : { id }),
        failed: part.failed.length > 0 || own.some((one) => one.result.status === 'failed'),
        runs: Object.freeze(own),
        effects: part.effects,
        conflicts: part.conflicts,
        outcome: part.outcome,
        onError: part.sections,
        ...(part.failed.length === 0 ? {} : { error: part.failed[0] }),
      });
    };
    /**
     * A branch's case, chosen (D4, R5, R8): `facts` is called once, before the
     * first guard, so a case with no `if` reached first calls it not; each
     * guard reads those facts, the event, `run` and `labels`, in order, until
     * one is truthy. The facts failing, or a guard throwing, fails the branch,
     * and `onError` hears of it, phase `'facts'` or `'guard'`, naming it.
     */
    const guards: RunGuards = (branch, run, labels) => {
      let facts: Record<string, unknown> | undefined;
      for (let index = 0; index < branch.cases.length; index++) {
        const { guard, path } = branch.cases[index];
        if (guard === undefined) {
          return { failed: false, case: index };
        }
        try {
          facts ??= checkFacts(settings.facts(), 'RuleEngine');
        } catch (error) {
          if (!cancelled({ node: branch.id })) {
            failure('facts', error, { node: branch.id });
          }
          return { failed: true, error: cause(error)[0] };
        }
        let held: unknown;
        try {
          held = evaluateGuard(guard, path, { facts, event, functions: settings.functions, run, labels });
        } catch (error) {
          if (!cancelled({ node: branch.id })) {
            failure('guard', error, { node: branch.id });
          }
          return { failed: true, error: cause(error)[0] };
        }
        if (held) {
          return { failed: false, case: index };
        }
      }
      return { failed: false };
    };

    if (depth >= settings.maxDepth) {
      queued.refused = true;
      const named = nameOf(queued);
      const error = new RangeError(
        `${named.charAt(0).toUpperCase()}${named.slice(1)} was not run: its chain of causes holds ${depth} ` +
        `events, and maxDepth is ${settings.maxDepth}.`
      );
      failure('loop', error, { chain: chainOf(queued) });
      return report({ ...NONE, failed: [error] });
    }
    // After the loop guard, which so bounds a chain of cancelled events too.
    if (cancelled()) {
      return report(NONE);
    }
    let matching: CompiledRule[];
    let flows: LoadedWorkflow[] = [];
    if (event === undefined) {
      // R13: every active rule with an onInit item, whatever its triggers.
      matching = rules.filter((rule) => {
        const internals = compiledRuleInternals(rule);
        return internals !== undefined && internals.active && internals.onInit.length > 0;
      });
    } else {
      try {
        matching = rules.filter((rule) => runsFor(rule, event.name, payload));
        // D2, R4: the top-level workflows, a sequence or a branch, after the rules.
        flows = workflows.filter((workflow) => triggered(workflow.active, workflow.triggers, event.name, payload));
      } catch (error) {
        if (!cancelled()) {
          failure('match', error);
        }
        return report({ ...NONE, failed: [error] });
      }
    }
    // D2: with no top-level rule, nothing is called for them.
    const top = matching.length === 0 ? NONE : yield* batch(matching, runs, {});
    const trees: RuleEngineNodeReport[] = [];
    for (const flow of flows) {
      if (cancelled()) {
        break;
      }
      // R6, R7: each top-level workflow's run starts with no export and no label.
      trees.push(yield* runWorkflow(flow, node, guards, (parent) => cancelled({ node: parent })));
    }
    return report(top, Object.freeze(trees));
  };

  return { load, run };
};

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
  const settings = readEngineOptions(options, 'createRuleEngine', false);
  const { load, run } = createCore(settings, 'RuleEngine', (effects) => {
    if (isThenable(settings.sink(effects))) {
      throw new TypeError(THENABLE);
    }
    return undefined;
  });
  // The events emitted while the engine runs one, first in first out, and the
  // event it runs, `undefined` while it is idle.
  const queue: Queued[] = [];
  let current: Queued | undefined;

  /**
   * Runs `queued` and drains the queue, when the engine is idle; queues it,
   * when the engine runs an event (R1, R2), unless the loop guard refused that
   * event (D13).
   */
  const submit = (queued: Pick<Queued, 'name' | 'payload'>, caller: 'emit' | 'init'): void => {
    if (current !== undefined) {
      if (current.refused) {
        throw afterRefusal('RuleEngine', caller, queued, current);
      }
      queue.push({ ...queued, depth: current.depth + 1, cause: current, runs: [], ran: [], refused: false });
      return;
    }
    const thrown: unknown[] = [];
    queue.push({ ...queued, depth: 0, cause: undefined, runs: [], ran: [], refused: false });
    try {
      for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
        current = next;
        runSync(run(next, (value) => thrown.push(value)));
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
    checkName(name, 'RuleEngine.emit');
    submit({ name, payload }, 'emit');
  };

  const init = (): void => {
    submit({ name: undefined, payload: undefined }, 'init');
  };

  return Object.freeze({ load, emit, init });
};

/**
 * The events an `emit` or an `init()` call began: how many of them have not
 * ended, what the host's callbacks threw for them, and how its promise is
 * settled when none is left (the Phase 16 plan's R7).
 */
interface Chain {
  /** The signal given to that call, which every event of the chain keeps (R10). */
  readonly signal: AbortSignal | undefined;
  open: number;
  readonly thrown: unknown[];
  readonly settle: () => void;
}

/** An event of an async engine's queue. */
interface AsyncQueued extends Queued {
  readonly chain: Chain;
  /** Whether its last callback has returned: from then on the `emit` its sink was handed throws (R8). */
  ended: boolean;
}

const HANDED = 'The emit handed to the sink';

/**
 * Creates an async rule engine, with no rule loaded: it runs an event as an
 * engine of {@link createRuleEngine} does, and waits for a calculation whose
 * whole `value` is an `await` and for a sink that returns a thenable. See
 * {@link AsyncRuleEngine}.
 *
 * It compiles each rule with `asyncCalculations` on, which is not an option of
 * its own.
 *
 * @param options the options of {@link createRuleEngine}, the `sink` one that
 *   may return a thenable, and that is handed an `emit` and the event's
 *   signal beside the batch
 * @returns the engine, frozen
 * @throws TypeError as {@link createRuleEngine} does, its messages naming this
 *   factory; what `compileRule` throws for `statements`, `colonIdentifiers`
 *   and `effects` passes through, with its message
 */
export const createAsyncRuleEngine = (options: AsyncRuleEngineOptions): AsyncRuleEngine => {
  const settings = readEngineOptions(options, 'createAsyncRuleEngine', true);
  // The events not started, first in first out; the event whose code runs now,
  // `undefined` while it waits (D2); and whether an event runs or waits.
  const queue: AsyncQueued[] = [];
  let current: AsyncQueued | undefined;
  let busy = false;

  const { load, run } = createCore<AsyncQueued>(settings, 'AsyncRuleEngine', (effects, queued) => {
    const given = settings.sink(effects, contextOf(queued));
    return isThenable(given) ? { wait: given } : undefined;
  });

  /** Queues an event caused by `cause`, in its chain. */
  const link = (queued: Pick<Queued, 'name' | 'payload'>, cause: AsyncQueued): void => {
    const { chain, depth } = cause;
    chain.open++;
    queue.push({
      ...queued, depth: depth + 1, cause, runs: [], ran: [], refused: false, chain, ended: false, signal: chain.signal,
    });
  };

  /** What the sink is handed for a batch of `event` (R8). */
  const contextOf = (event: AsyncQueued): AsyncRuleSinkContext =>
    Object.freeze({
      signal: event.signal,
      emit: (name: string, payload?: unknown, more?: unknown): void => {
        checkName(name, HANDED);
        if (more !== undefined) {
          throw new TypeError(
            `${HANDED} takes the event's name and its payload, and nothing more: this is ${describeShape(more)}.`
          );
        }
        if (event.ended) {
          throw new RangeError(
            `${HANDED} does not queue ${nameOf({ name })}: ${nameOf(event)}, whose sink was handed it, has ended.`
          );
        }
        link({ name, payload }, event);
      },
    });

  /**
   * One event, to its end. A throw `run` does not expect, none known, is
   * caught as a callback's is, so that the queue goes on.
   */
  const whole = function* (event: AsyncQueued): Steps<void> {
    const caught = (value: unknown): void => {
      event.chain.thrown.push(value);
    };
    try {
      yield* run(event, caught);
    } catch (thrown) {
      caught(thrown);
    } finally {
      event.ended = true;
    }
  };

  /** Runs the queue until it is empty, each event to its end before the next (R6). It never rejects. */
  const drain = async (): Promise<void> => {
    busy = true;
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      const event = next;
      const segment: Segment = (go) => {
        current = event;
        try {
          return go();
        } finally {
          current = undefined;
        }
      };
      await runAsync(whole(event), event.signal, segment);
      event.chain.open--;
      if (event.chain.open === 0) {
        event.chain.settle();
      }
    }
    busy = false;
  };

  /**
   * Links a call made while an event's code runs to that event, unless the
   * loop guard refused it (D2, R8, R9); any other call starts a chain, and the
   * engine, when it is idle.
   */
  const submit = (
    queued: Pick<Queued, 'name' | 'payload'>,
    caller: 'emit' | 'init',
    options: unknown
  ): Promise<void> => {
    const signal = signalOf(options, `AsyncRuleEngine.${caller}`);
    if (current !== undefined) {
      if (current.refused) {
        throw afterRefusal('AsyncRuleEngine', caller, queued, current);
      }
      if (signal !== undefined) {
        throw new TypeError(
          `AsyncRuleEngine.${caller} takes no signal for ${queued.name === undefined ? 'an init() call' : nameOf(queued)}: ` +
          `${nameOf(current)} causes it, and it keeps the signal of its chain.`
        );
      }
      link(queued, current);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const thrown: unknown[] = [];
      const settle = (): void => (thrown.length > 0 ? reject(thrown[0]) : resolve());
      const chain: Chain = { signal, open: 1, thrown, settle };
      queue.push({
        ...queued, depth: 0, cause: undefined, runs: [], ran: [], refused: false, chain, ended: false, signal,
      });
      if (!busy) {
        void drain();
      }
    });
  };

  const emit = (name: string, payload?: unknown, options?: { readonly signal?: AbortSignal }): Promise<void> => {
    checkName(name, 'AsyncRuleEngine.emit');
    return submit({ name, payload }, 'emit', options);
  };

  const init = (options?: { readonly signal?: AbortSignal }): Promise<void> =>
    submit({ name: undefined, payload: undefined }, 'init', options);

  return Object.freeze({ load, emit, init });
};
