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
import { type CheckedInput, evaluateInit, evaluateOnError, evaluateRule } from './evaluate-rule';
import { isPlainObject, matchesPattern } from './pattern';
import { checkFacts, describeShape } from './rule-context';
import type { RuleEffect, RuleResult } from './rule-result';
import { type LoadedWorkflow, loadSet } from './workflow';
import { type RunBatch, type RunGuards, evaluateGuard, runWorkflow } from './workflow-run';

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
   * `'facts'`, and so does the node it ran when that node fails. A label of a
   * rule whose `id` `eval-core` refuses, as it refuses `toString`, throws,
   * whether that rule ran or not.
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
  // The set the engine runs, replaced whole by a load that succeeds: its
  // top-level rules, and its top-level workflows.
  const state: { rules: readonly CompiledRule[]; workflows: readonly LoadedWorkflow[] } = {
    rules: Object.freeze([]),
    workflows: Object.freeze([]),
  };
  // The events emitted while the engine runs one, first in first out, and the
  // event it runs, `undefined` while it is idle.
  const queue: Queued[] = [];
  let current: Queued | undefined;

  const load = (nodes: readonly unknown[]): RuleEngineLoadResult => {
    if (!Array.isArray(nodes)) {
      throw new TypeError(`RuleEngine.load takes the nodes as an array: this is ${describeShape(nodes)}.`);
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
  const run = (queued: Queued, caught: (thrown: unknown) => void): void => {
    const { rules, workflows } = state;
    const { name, payload, depth, runs, ran } = queued;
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
          ...(part.failed.length === 0 ? {} : { error: part.failed[0] }),
          workflows: trees,
        });
        host(() => onRun(value));
      }
    };
    /**
     * A batch, checked (§ 3.7) and handed to the sink: an empty one is not.
     * `onError` hears of a refusal (D15) or a failure in `phase`, with `at`.
     */
    const commit = (
      effects: readonly RuleEffect[],
      owners: readonly string[],
      phase: RuleEngineErrorPhase,
      at: Pick<RuleEngineErrorInfo, 'node'>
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
        failure(phase, refusal[0], at);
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
        failure(phase, failed[0], at);
        return { conflicts, outcome: 'failed', failed };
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
    const batch = (
      matching: readonly CompiledRule[],
      into: RuleEngineRun[],
      at: Pick<RuleEngineErrorInfo, 'node'>,
      run?: Readonly<Record<string, unknown>>
    ): Part => {
      let facts: Record<string, unknown>;
      try {
        facts = checkFacts(settings.facts(), 'RuleEngine');
      } catch (error) {
        failure('facts', error, at);
        return { ...NONE, failed: [error] };
      }
      const functions = settings.functions as RuleEngineOptions['functions'];
      for (const rule of matching) {
        let result: RuleResult;
        try {
          // An init() call's rules read `event` as undefined (D19).
          result =
            event === undefined
              ? evaluateInit(rule, { facts, functions })
              : evaluateRule(rule, run === undefined ? { facts, event, functions } : { facts, event, functions, run });
        } catch (error) {
          // The engine gives evaluateRule and evaluateInit an input they accept
          // but for the facts, which they check again: what they throw here, the
          // facts threw or were refused as they were checked, or threw as a
          // filter's match read them.
          failure('facts', error, at);
          return { ...NONE, failed: [error] };
        }
        into.push(Object.freeze({ id: rule.id, result }));
        ran.push(rule.id);
        if (result.status === 'failed') {
          failure(event === undefined ? 'init' : 'evaluate', result.error, { rule: rule.id, ...at });
        }
      }
      const effects: readonly RuleEffect[] = Object.freeze(into.flatMap((one) => one.result.effects));
      const owners = into.flatMap((one) => one.result.effects.map(() => one.id));
      const committed = commit(effects, owners, event === undefined ? 'init' : 'commit', at);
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
      matching.forEach((rule, index) => {
        const { result } = into[index];
        const phase =
          result.status === 'failed'
            ? 'evaluate'
            : committed.failed.length > 0 && result.effects.length > 0
              ? 'commit'
              : undefined;
        if (phase === undefined || (compiledRuleInternals(rule) as CompiledRuleInternals).onError.length === 0) {
          return;
        }
        const message =
          phase === 'evaluate' ? messageOf(result.error) : (commitMessage ??= messageOf(committed.failed[0]));
        const sectionRun = evaluateOnError(rule, input, Object.freeze({ phase, message }));
        sections.push(Object.freeze({ id: rule.id, phase, result: sectionRun }));
        if (sectionRun.status === 'failed') {
          failure('onError', sectionRun.error, { rule: rule.id, ...at });
        }
      });
      if (sections.length === 0) {
        return done;
      }
      const sectionEffects: readonly RuleEffect[] = Object.freeze(sections.flatMap((one) => one.result.effects));
      const after = commit(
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
    const node: RunBatch = (kind, id, members, parent, run) => {
      const own: RuleEngineRun[] = [];
      const part = batch(members, own, { node: parent }, run);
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
          failure('facts', error, { node: branch.id });
          return { failed: true, error };
        }
        let held: unknown;
        try {
          held = evaluateGuard(guard, path, { facts, event, functions: settings.functions, run, labels });
        } catch (error) {
          failure('guard', error, { node: branch.id });
          return { failed: true, error };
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
        failure('match', error);
        return report({ ...NONE, failed: [error] });
      }
    }
    // D2: with no top-level rule, nothing is called for them.
    const top = matching.length === 0 ? NONE : batch(matching, runs, {});
    const trees: RuleEngineNodeReport[] = [];
    for (const flow of flows) {
      // R6, R7: each top-level workflow's run starts with no export and no label.
      trees.push(runWorkflow(flow, node, guards));
    }
    return report(top, Object.freeze(trees));
  };

  /**
   * Runs `queued` and drains the queue, when the engine is idle; queues it,
   * when the engine runs an event (R1, R2), unless the loop guard refused that
   * event (D13).
   */
  const submit = (queued: Omit<Queued, 'depth' | 'cause' | 'runs' | 'ran' | 'refused'>, caller: string): void => {
    if (current !== undefined) {
      if (current.refused) {
        throw new RangeError(
          `RuleEngine.${caller} does not queue ${queued.name === undefined ? 'an init() call' : nameOf(queued)}: ` +
          `${nameOf(current)}, whose callback ${caller === 'emit' ? 'emits' : 'calls'} it, was refused by the loop guard.`
        );
      }
      queue.push({ ...queued, depth: current.depth + 1, cause: current, runs: [], ran: [], refused: false });
      return;
    }
    const thrown: unknown[] = [];
    queue.push({ ...queued, depth: 0, cause: undefined, runs: [], ran: [], refused: false });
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
