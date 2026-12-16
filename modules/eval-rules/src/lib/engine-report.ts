import type { RuleEffect, RuleResult } from './rule-result';

/**
 * The engine's report and the values its callbacks are handed: the Phase 13
 * plan's § 3.6 and § 3.9. Each is a value a host reads and does not build, so
 * a later release can add an optional field to it.
 */

/**
 * An event, as every rule that runs for it reads it as `event`: its name and
 * its payload, `undefined` when `emit` was given none. One per event, frozen;
 * the payload is the one given to `emit`, neither copied nor frozen.
 */
export interface RuleEngineEvent {
  readonly name: string;
  readonly payload: unknown;
}

/** A rule that ran for an event: its `id`, and the result `evaluateRule` gave. */
export interface RuleEngineRun {
  readonly id: string;
  readonly result: RuleResult;
}

/**
 * What became of an event's batch. Open: a later release may add one, so a
 * host handles an outcome it does not know.
 *
 * - `'none'`: the sink was not called, as the batch is empty, the event
 *   ended before it, or the loop guard refused the event.
 * - `'committed'`: the sink returned, and returned no thenable.
 * - `'failed'`: the sink threw, or returned a thenable: what it committed is
 *   unknown.
 * - `'refused'`: the engine refused the batch, as an effect's `key` threw, or
 *   as the batch holds a conflict and `onConflict` is `'error'`: the sink was
 *   not called, and nothing was committed.
 */
export type RuleEngineOutcome = 'none' | 'committed' | 'failed' | 'refused';

/**
 * Effects of one name, in one batch, whose declaration's `key` gave the same
 * value for each (`Object.is`), and whose arguments are not all equal: two
 * differ in their count, or in an element that is not `Object.is` to its
 * partner. Frozen, each element too.
 *
 * `key` is that value. `effects` holds every effect of the batch with that
 * name and key, in the batch's order: its `index` in the report's
 * `effects`, and the `id` of the rule whose run gave it.
 */
export interface RuleEngineConflict {
  readonly name: string;
  readonly key: unknown;
  readonly effects: readonly { readonly index: number; readonly rule: string }[];
}

/**
 * What `onRun` is handed, once for each event the engine runs, and for each it
 * does not run as its chain of causes holds `maxDepth` events; an event `emit`
 * throws for, instead of queuing or running it, has no report. Frozen.
 *
 * `depth` is how many events the event's chain of causes holds: 0 for an
 * event emitted while the engine was idle, and one more than its cause's for
 * an event emitted while the engine ran its cause. `runs` holds each rule
 * that ran, in the set's order. `effects` is the
 * batch, the effects of every completed run in that order, each rule's in its
 * own order, frozen: the array the sink was handed, if it was; it is empty
 * when the event ended before its batch. `conflicts` holds the batch's
 * conflicts, in the order of each one's first effect, frozen: empty when it
 * has none, when the event ended before its batch, and when an effect's
 * `key` threw. `error` is what refused or ended the event, or failed or
 * refused its batch, and absent otherwise.
 */
export interface RuleEngineReport {
  readonly event: RuleEngineEvent;
  readonly depth: number;
  readonly runs: readonly RuleEngineRun[];
  readonly effects: readonly RuleEffect[];
  readonly conflicts: readonly RuleEngineConflict[];
  readonly outcome: RuleEngineOutcome;
  readonly error?: unknown;
}

/**
 * Where the engine's `onError` heard of a failure. Open: a later release may
 * add one, so a host handles a phase it does not know.
 *
 * - `'match'`: a trigger's `match` threw as it read the payload; the event
 *   ends, and no rule runs.
 * - `'facts'`: the facts port threw; the facts are not a plain object, or
 *   threw, as the engine checked them, or again as a rule's run checked them;
 *   or they threw as a filter's `match` read them. The event ends, and its
 *   batch is not committed.
 * - `'evaluate'`: a rule's run failed; `rule` names it, and the other rules'
 *   effects stay in the batch.
 * - `'commit'`: the batch failed, or the engine refused it (see
 *   {@link RuleEngineOutcome}).
 * - `'loop'`: the loop guard refused the event, as its chain of causes holds
 *   `maxDepth` events; it does not run, and `chain` names them.
 */
export type RuleEngineErrorPhase = 'match' | 'facts' | 'evaluate' | 'commit' | 'loop';

/** What the engine's `onError` is handed with the error. Frozen. */
export interface RuleEngineErrorInfo {
  readonly phase: RuleEngineErrorPhase;
  readonly event: RuleEngineEvent;
  /** The `id` of the rule whose run failed, for the phase `'evaluate'` alone. */
  readonly rule?: string;
  /**
   * For the phase `'loop'` alone: the events that caused the refused one,
   * oldest first, it not included, each with its name and the `id` of each
   * rule that ran for it, in the set's order. Frozen, each element too.
   */
  readonly chain?: readonly { readonly name: string; readonly rules: readonly string[] }[];
}
