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
 * - `'none'`: the sink was not called, as the batch is empty or the event
 *   ended before it.
 * - `'committed'`: the sink returned, and returned no thenable.
 * - `'failed'`: the sink threw, or returned a thenable: what it committed is
 *   unknown.
 */
export type RuleEngineOutcome = 'none' | 'committed' | 'failed';

/**
 * What `onRun` is handed, once for each event the engine runs. Frozen.
 *
 * `runs` holds each rule that ran, in the set's order. `effects` is the
 * batch, the effects of every completed run in that order, each rule's in its
 * own order, frozen: the array the sink was handed, if it was; it is empty
 * when the event ended before its batch. `error` is what ended the event or
 * failed its batch, and absent otherwise.
 */
export interface RuleEngineReport {
  readonly event: RuleEngineEvent;
  readonly runs: readonly RuleEngineRun[];
  readonly effects: readonly RuleEffect[];
  readonly outcome: RuleEngineOutcome;
  readonly error?: unknown;
}

/**
 * Where the engine's `onError` heard of a failure. Open: a later release may
 * add one, so a host handles a phase it does not know.
 *
 * - `'match'`: a trigger's `match` threw as it read the payload; the event
 *   ends, and no rule runs.
 * - `'facts'`: the facts port threw, gave facts that are not a plain object,
 *   or the facts threw as a filter's `match` read them; the event ends, and
 *   its batch is not committed.
 * - `'evaluate'`: a rule's run failed; `rule` names it, and the other rules'
 *   effects stay in the batch.
 * - `'commit'`: the batch failed (see {@link RuleEngineOutcome}).
 */
export type RuleEngineErrorPhase = 'match' | 'facts' | 'evaluate' | 'commit';

/** What the engine's `onError` is handed with the error. Frozen. */
export interface RuleEngineErrorInfo {
  readonly phase: RuleEngineErrorPhase;
  readonly event: RuleEngineEvent;
  /** The `id` of the rule whose run failed, for the phase `'evaluate'` alone. */
  readonly rule?: string;
}
