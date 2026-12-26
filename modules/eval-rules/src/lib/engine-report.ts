import type { RuleEffect, RuleResult } from './rule-result';

/**
 * The engine's report and the values its callbacks are handed: the Phase 13
 * plan's § 3.6 and § 3.9, and the Phase 14 plan's § 3.6 and D11. Each is a
 * value a host reads and does not build, so a later release can add an
 * optional field to it.
 */

/**
 * An event, as every rule that runs for it reads it as `event`: its name and
 * its payload, `undefined` when `emit` was given none. One per event, frozen;
 * the payload is the one given to `emit`, neither copied nor frozen. An
 * `init()` call has none.
 */
export interface RuleEngineEvent {
  readonly name: string;
  readonly payload: unknown;
}

/**
 * A rule that ran for an event, at the top level or in a workflow: its `id`,
 * and the result of its run, as `evaluateRule` gives it, or
 * `evaluateRuleAsync` for a rule with an `await`; for an `init()` call, the
 * result as `evaluateInit` gives it. The status of a run the event's signal
 * ended is `'cancelled'`.
 */
export interface RuleEngineRun {
  readonly id: string;
  readonly result: RuleResult;
}

/**
 * What became of a batch: an event's top-level rules', a workflow node's, an
 * `onError` batch, or an `init()` call's. Open: a later release may add one,
 * so a host handles an outcome it does not know.
 *
 * - `'none'`: the sink was not called with the batch, as it is empty; as the
 *   event, its top-level rules' part or the workflow's node ended before it; as
 *   the event was cancelled before the sink's call; or as the loop guard
 *   refused the event or the `init()` call.
 * - `'committed'`: the sink returned, and returned no thenable; or, for an
 *   engine of `createAsyncRuleEngine`, returned one whose fulfilment ended the
 *   engine's wait.
 * - `'failed'`: the sink threw, or returned a thenable, which for an engine of
 *   `createAsyncRuleEngine` is one whose rejection, or the event's signal,
 *   ended the engine's wait: what it committed is unknown. The signal ends the
 *   wait for a thenable that was fulfilled a moment before it aborted, too.
 * - `'refused'`: the engine refused the batch, as an effect's `key` threw, or
 *   as the batch holds a conflict and `onConflict` is `'error'`: the sink was
 *   not called, and nothing was committed.
 */
export type RuleEngineOutcome = 'none' | 'committed' | 'failed' | 'refused';

/**
 * A rule whose `onError` section ran: its `id`; the phase its items read as
 * `error.phase`, `'evaluate'` when the rule's run failed and `'commit'` when
 * the batch, with an effect of the rule in it, failed or was refused;
 * and the result of running its items, a `RuleResult` with no calculation and
 * no label, `'completed'` or `'failed'`. Frozen.
 */
export interface RuleEngineErrorRun {
  readonly id: string;
  readonly phase: 'evaluate' | 'commit';
  readonly result: RuleResult;
}

/**
 * Effects of one name, in one batch, whose declaration's `key` gave the same
 * value for each (`Object.is`), and whose arguments are not all equal: two
 * differ in their count, or in an element that is not `Object.is` to its
 * partner. Frozen, each element too.
 *
 * `key` is that value. `effects` holds every effect of the batch with that
 * name and key, in the batch's order: its `index` in the `effects` of the
 * batch the conflict is listed with, a report's, a node's or an `onError`
 * batch's, and the `id` of the rule whose run gave it.
 */
export interface RuleEngineConflict {
  readonly name: string;
  readonly key: unknown;
  readonly effects: readonly { readonly index: number; readonly rule: string }[];
}

/**
 * A batch's `onError` batch, the top-level rules' or a workflow node's: the
 * `onError` sections that ran after the batch's outcome was known, and what
 * became of their effects. Frozen.
 *
 * `runs` holds each rule whose section ran, in the set's order. `effects`,
 * `conflicts`, `outcome` and `error` are as the report's own are for the
 * top-level rules' batch: `effects` the effects of every completed section in that
 * order, the array the sink was handed, if it was; `error` what failed or
 * refused it, or, when it has effects and the event was cancelled before the
 * sink's call, the reason of its signal, and absent otherwise. When no section ran, `runs` and
 * `effects` are empty, and the outcome is `'none'`.
 */
export interface RuleEngineErrorBatch {
  readonly runs: readonly RuleEngineErrorRun[];
  readonly effects: readonly RuleEffect[];
  readonly conflicts: readonly RuleEngineConflict[];
  readonly outcome: RuleEngineOutcome;
  readonly error?: unknown;
}

/**
 * What `onRun` is handed, once for each event the engine runs, and for each it
 * does not run as its chain of causes holds `maxDepth` events; an event `emit`
 * throws for, instead of queuing or running it, has no report. The same holds
 * for each `init()` call, whose report has no `event`. Frozen.
 *
 * `event` is the event, absent for an `init()` call. `depth` is how many
 * events the event's chain of causes holds: 0 for an
 * event emitted while the engine was idle, and one more than its cause's for
 * an event emitted while the engine ran its cause; an `init()` call counts as
 * an event. For an engine of `createAsyncRuleEngine`, its `emit` says which
 * emits a running event causes, and an event of any other is at depth 0.
 * `runs`, `effects`, `conflicts`, `outcome`, `onError` and `error`
 * are the top-level rules': `runs` holds each top-level rule that ran, in
 * the set's order. `effects` is their
 * batch, the effects of every completed run in that order, each rule's in its
 * own order, frozen: the array the sink was handed, if it was, or would have
 * been, for an event cancelled at its batch; it is empty when the event, or its
 * top-level rules' part, ended before the batch.
 * `conflicts` holds the batch's conflicts, in the order of each one's first
 * effect, frozen: empty when it has none, when the event or the part ended
 * before the batch, when the event was cancelled before the effects' keys were
 * read, and when an effect's `key` threw. `onError` is the
 * batch's `onError` batch, present on every report, and with no run when
 * the event or the part ended before the batch, and for an `init()` call.
 * `error` is what refused or ended the event, or ended its top-level rules'
 * part or failed or refused their batch, and absent otherwise. `cancelled` is
 * `true` for an event, or an `init()` call, its signal cancelled, and absent
 * otherwise: `error` is then the signal's `reason`, whatever became of the
 * top-level rules' batch, which `outcome` says. `workflows`
 * holds the report of each top-level workflow that ran, in the set's order,
 * frozen: present on every report an engine gives, and empty when none ran and
 * for an `init()` call.
 */
export interface RuleEngineReport {
  readonly event?: RuleEngineEvent;
  readonly depth: number;
  readonly runs: readonly RuleEngineRun[];
  readonly effects: readonly RuleEffect[];
  readonly conflicts: readonly RuleEngineConflict[];
  readonly outcome: RuleEngineOutcome;
  readonly onError: RuleEngineErrorBatch;
  readonly error?: unknown;
  readonly cancelled?: true;
  readonly workflows?: readonly RuleEngineNodeReport[];
}

/**
 * A rule, or an array of rules, that ran as a node of a workflow: as the
 * top-level rules of an event run, one call of `facts`, the run of each of its
 * active rules, its batch and its `onError` batch, which `runs`, `effects`,
 * `conflicts`, `outcome`, `onError` and `error` hold as the report's own hold
 * the top-level rules'. Frozen.
 *
 * `kind` is `'rule'` for a rule and `'rules'` for an array of rules. `id` is
 * the rule's, and absent for an array. `failed` is `true` when a run failed,
 * the batch failed or was refused, the facts ended the node before its batch,
 * as they end the top-level rules' part of an event, or the cancellation of the
 * event ended it before the sink's call.
 */
export interface RuleEngineBatchReport {
  readonly kind: 'rule' | 'rules';
  readonly id?: string;
  readonly failed: boolean;
  readonly runs: readonly RuleEngineRun[];
  readonly effects: readonly RuleEffect[];
  readonly conflicts: readonly RuleEngineConflict[];
  readonly outcome: RuleEngineOutcome;
  readonly onError: RuleEngineErrorBatch;
  readonly error?: unknown;
}

/**
 * A sequence that ran: its `id`; `nodes`, the report of each child that ran,
 * in order, frozen, an inactive child, and each child after a stop or after
 * the event was cancelled, not in it; `stopped`, `true` when a child failed and the sequence's `onError` is
 * `'stop'`, so that no later child ran; and `failed`, `true` when a child
 * failed, under `'continue'` too. Frozen.
 */
export interface RuleEngineSequenceReport {
  readonly kind: 'sequence';
  readonly id: string;
  readonly failed: boolean;
  readonly nodes: readonly RuleEngineNodeReport[];
  readonly stopped: boolean;
}

/**
 * A branch that ran: its `id`; `case`, the index in its `cases` of the case
 * that held, absent when none held or the facts or a guard failed the
 * branch; `node`, the report of that case's node, absent when it did not run,
 * as it is inactive or the event was cancelled before it; `failed`, `true` when the facts or a guard failed the
 * branch, or its node failed; and `error`, what the facts or the guard threw,
 * or the reason of the event's signal when it had aborted by then, present only
 * when they failed the branch. A branch no case of which held ran nothing, and has not
 * failed. Frozen.
 */
export interface RuleEngineBranchReport {
  readonly kind: 'branch';
  readonly id: string;
  readonly failed: boolean;
  readonly case?: number;
  readonly node?: RuleEngineNodeReport;
  readonly error?: unknown;
}

/** The report of a workflow node that ran, by its `kind`. Open: a later release may add a kind. */
export type RuleEngineNodeReport = RuleEngineBatchReport | RuleEngineSequenceReport | RuleEngineBranchReport;

/**
 * Where the engine's `onError` heard of a failure. Open: a later release may
 * add one, so a host handles a phase it does not know.
 *
 * - `'match'`: a trigger's `match` threw as it read the payload; the event
 *   ends, and no rule runs.
 * - `'facts'`: the facts port threw; the facts are not a plain object, or
 *   threw, as the engine checked them, or again as a rule's run checked them;
 *   or they threw as a filter's `match` read them. The top-level rules' part
 *   of the event, the workflow's node, or the `init()` call, ends, and its
 *   batch is not committed; a branch, whose facts are read before its first
 *   guard, has failed, and no case's node runs.
 * - `'evaluate'`: a rule's run failed; `rule` names it, the other rules'
 *   effects stay in the batch, and the rule's `onError` section runs, unless
 *   the facts end its part of the event or its node before the batch, or the
 *   event is cancelled first.
 * - `'commit'`: a batch, the top-level rules' or a workflow node's, failed,
 *   or the engine refused it (see {@link RuleEngineOutcome}); the `onError`
 *   section of each rule with an effect in it runs, unless the event is
 *   cancelled first.
 * - `'onError'`: a rule's `onError` section failed, and `rule` names it; or
 *   an `onError` batch failed, or the engine refused it. No `onError` section
 *   runs for either.
 * - `'init'`: an `init()` call's run of a rule's `onInit` items failed, and
 *   `rule` names it; or its batch failed, or the engine refused it. No
 *   `onError` section runs.
 * - `'loop'`: the loop guard refused the event, or the `init()` call, as its
 *   chain of causes holds `maxDepth` events; it does not run, and `chain`
 *   names them.
 * - `'guard'`: a branch's guard threw, or gave a `Promise`; `node` names the
 *   branch, which has failed: no later case's guard is evaluated, and no
 *   case's node runs.
 * - `'cancel'`: the signal of the event, or of the `init()` call, had aborted
 *   where an engine of `createAsyncRuleEngine` reads it; the error is the
 *   signal's `reason`, and no later rule, workflow node or `onError` section
 *   of the event runs. Heard once for each event cancelled, and in place of
 *   the failure when what the host threw is what ended it.
 */
export type RuleEngineErrorPhase =
  | 'match'
  | 'facts'
  | 'evaluate'
  | 'commit'
  | 'onError'
  | 'init'
  | 'loop'
  | 'guard'
  | 'cancel';

/** What the engine's `onError` is handed with the error. Frozen. */
export interface RuleEngineErrorInfo {
  readonly phase: RuleEngineErrorPhase;
  /** The event, absent for an `init()` call. */
  readonly event?: RuleEngineEvent;
  /**
   * The `id` of a rule: for the phase `'evaluate'`, the rule whose run failed;
   * for `'init'`, the rule whose run of its `onInit` items failed, absent when
   * the batch failed or was refused; for `'onError'`, the rule whose `onError`
   * section failed, absent when the `onError` batch failed or was refused;
   * for `'cancel'`, the rule whose run has the status `'cancelled'`, or whose
   * `onError` section failed once the signal had aborted, and absent for a
   * cancellation found anywhere else.
   */
  readonly rule?: string;
  /**
   * For a failure in a workflow: the `id` of the sequence or branch whose
   * child, a rule or an array of rules, failed, or of the branch whose facts
   * or guard failed; for `'cancel'`, of the one the event was in. Absent for a
   * failure or a cancellation of the top-level rules, of an `init()` call or
   * before a workflow, and for the phases `'match'` and `'loop'`.
   */
  readonly node?: string;
  /**
   * For the phase `'loop'` alone: the events that caused the refused one,
   * oldest first, it not included, each with its name, absent for an
   * `init()` call, and the `id` of each rule that ran for it, in the order
   * they ran: the top-level rules, in the set's order, then each workflow's.
   * Frozen, each element too.
   */
  readonly chain?: readonly { readonly name?: string; readonly rules: readonly string[] }[];
}
