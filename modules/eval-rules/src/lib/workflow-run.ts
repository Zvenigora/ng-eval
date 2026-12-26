import { EvalState, call } from '@zvenigora/ng-eval-core';
import { type CompiledGuard, type CompiledRule, type RuleLabel, compiledRuleInternals } from './compile-rule';
import type {
  RuleEngineBatchReport,
  RuleEngineBranchReport,
  RuleEngineEvent,
  RuleEngineNodeReport,
  RuleEngineSequenceReport,
} from './engine-report';
import { createRuleContext } from './rule-context';
import type { Steps } from './run-steps';
import type { LoadedBranch, LoadedNode, LoadedSequence, LoadedWorkflow } from './workflow';

/**
 * A workflow's run: the Phase 14 plan's § 3.4 for a sequence, a branch, a
 * rule and an array of rules, with D4, R5 to R8, R11, R12, D6, D8, D9 and
 * D12, each a row of `workflow-run.spec.ts`. It is written as steps, which
 * wait where a node's batch does (the Phase 16 plan's D8).
 */

/** Each rule's labels, by the rule's `id`, as a guard reads them as `labels`. Internal. */
export type WorkflowLabels = Readonly<Record<string, Readonly<Record<string, RuleLabel>>>>;

/**
 * Runs the rules of a node, a rule or an array of rules, as one batch, and
 * gives the node's report: one call of `facts`, each rule's run, the batch
 * and its `onError` batch, as the top-level rules of an event run.
 * `parent` is the `id` of the sequence or branch the node is a child of,
 * which the info of each failure names; `run` is what each of its rules reads
 * as `run`, a plain object. Internal.
 */
export type RunBatch = (
  kind: 'rule' | 'rules',
  id: string | undefined,
  rules: readonly CompiledRule[],
  parent: string,
  run: Readonly<Record<string, unknown>>
) => Steps<RuleEngineBatchReport>;

/**
 * Chooses a branch's case (D4, R5, R8): its guards in order, each read
 * against one call of `facts`, made before the first guard, with `run` and
 * `labels`, until one is truthy; a case with no `if` holds when it is
 * reached. Gives the case's index, none when no case held, or what failed
 * the branch, the facts or a guard, which the engine's `onError` has heard
 * of. Internal.
 */
export type RunGuards = (
  branch: LoadedBranch,
  run: Readonly<Record<string, unknown>>,
  labels: WorkflowLabels
) => { readonly failed: false; readonly case?: number } | { readonly failed: true; readonly error: unknown };

/**
 * Whether the event is cancelled, read before a child of the sequence or
 * branch `parent` runs (the Phase 16 plan's R11). Internal.
 */
export type RunCancelledIn = (parent: string) => boolean;

/** What every node of one top-level workflow's run reads and adds to. */
interface Flow {
  readonly batch: RunBatch;
  readonly guards: RunGuards;
  readonly cancelled: RunCancelledIn;
  /** The exports of each run that completed, by name (R6). */
  readonly run: Record<string, unknown>;
  /** The labels of each run that completed, by its rule's `id` (R7). */
  readonly labels: Record<string, Readonly<Record<string, RuleLabel>>>;
}

/** A frozen copy, with a null prototype, of `record`'s own enumerable properties. */
const frozen = <T>(record: Readonly<Record<string, T>>): Readonly<Record<string, T>> =>
  Object.freeze(Object.assign(Object.create(null) as Record<string, T>, record));

/**
 * The rules of a node run as one batch; then each run that completed adds its
 * exports to the workflow's `run`, and its labels to its `labels`, whatever
 * became of the node's batch (R6, R7, D9). The rules read a plain copy of
 * `run`, taken as the node starts.
 */
const runBatch = function* (
  kind: 'rule' | 'rules',
  id: string | undefined,
  rules: readonly CompiledRule[],
  parent: string,
  flow: Flow
): Steps<RuleEngineBatchReport> {
  const report = yield* flow.batch(kind, id, rules, parent, { ...flow.run });
  for (const one of report.runs) {
    if (one.result.status === 'completed') {
      const exports = one.result.exports ?? {};
      for (const name of Object.keys(exports)) {
        flow.run[name] = exports[name];
      }
      flow.labels[one.id] = one.result.labels;
    }
  }
  return report;
};

const isActive = (rule: CompiledRule): boolean => compiledRuleInternals(rule)?.active === true;

/** Whether a child runs: not an inactive rule, sequence or branch, nor an array none of whose rules is active. */
const runs = (node: LoadedNode): boolean => {
  switch (node.kind) {
    case 'rule':
      return isActive(node.rule);
    case 'rules':
      return node.rules.some((one) => isActive(one.rule));
    default:
      return node.active;
  }
};

/** A child of a sequence or a branch, one that runs, run. */
const runNode = function* (node: LoadedNode, parent: string, flow: Flow): Steps<RuleEngineNodeReport> {
  switch (node.kind) {
    case 'rule':
      return yield* runBatch('rule', node.rule.id, [node.rule], parent, flow);
    case 'rules':
      return yield* runBatch('rules', undefined, node.rules.map((one) => one.rule).filter(isActive), parent, flow);
    case 'sequence':
      return yield* runSequence(node, flow);
    case 'branch':
      return yield* runBranch(node, flow);
  }
};

/**
 * Runs a sequence, an active one, its children in order (D6, R11, R12, D12):
 * a child that does not run is not in the report's `nodes`; after a child
 * that failed, under `'stop'` no later child runs, and under `'continue'` the
 * next one does. The sequence has failed when a child failed, under either.
 * Once the event is cancelled no later child runs, under either.
 */
const runSequence = function* (sequence: LoadedSequence, flow: Flow): Steps<RuleEngineSequenceReport> {
  const nodes: RuleEngineNodeReport[] = [];
  let failed = false;
  let stopped = false;
  for (const child of sequence.nodes) {
    if (!runs(child)) {
      continue;
    }
    if (flow.cancelled(sequence.id)) {
      break;
    }
    const report = yield* runNode(child, sequence.id, flow);
    nodes.push(report);
    if (report.failed) {
      failed = true;
      if (sequence.onError === 'stop') {
        stopped = true;
        break;
      }
    }
  }
  return Object.freeze({ kind: 'sequence', id: sequence.id, failed, nodes: Object.freeze(nodes), stopped });
};

/**
 * Runs a branch, an active one (D4, R12): the case `guards` chose runs its
 * node, and no other case's does. The branch has failed when the facts or a
 * guard failed it, or when the node it ran failed; with no case held, it ran
 * nothing, and has not failed. A held case whose node does not run, as it is
 * inactive or the event is cancelled, is the report's `case`, with no `node`.
 */
const runBranch = function* (branch: LoadedBranch, flow: Flow): Steps<RuleEngineBranchReport> {
  const chosen = flow.guards(branch, frozen(flow.run), frozen(flow.labels));
  if (chosen.failed) {
    return Object.freeze({ kind: 'branch', id: branch.id, failed: true, error: chosen.error });
  }
  if (chosen.case === undefined) {
    return Object.freeze({ kind: 'branch', id: branch.id, failed: false });
  }
  const held = branch.cases[chosen.case].node;
  const node = runs(held) && !flow.cancelled(branch.id) ? yield* runNode(held, branch.id, flow) : undefined;
  return Object.freeze({
    kind: 'branch',
    id: branch.id,
    failed: node?.failed === true,
    case: chosen.case,
    ...(node === undefined ? {} : { node }),
  });
};

/**
 * Runs a top-level workflow, a sequence or a branch, for one event: its run
 * starts with no export and no label (R6, R7), which each node of it reads
 * and adds to. Exported to `rule-engine.ts`, and not from the barrel.
 */
export const runWorkflow = function* (
  workflow: LoadedWorkflow,
  batch: RunBatch,
  guards: RunGuards,
  cancelled: RunCancelledIn
): Steps<RuleEngineSequenceReport | RuleEngineBranchReport> {
  const flow: Flow = { batch, guards, cancelled, run: Object.create(null), labels: Object.create(null) };
  return workflow.kind === 'sequence' ? yield* runSequence(workflow, flow) : yield* runBranch(workflow, flow);
};

/** What a guard reads, beside the facts' own names. Internal. */
export interface GuardInput {
  readonly facts: Record<string, unknown>;
  readonly event: RuleEngineEvent | undefined;
  readonly functions: Readonly<Record<string, unknown>>;
  readonly run: Readonly<Record<string, unknown>>;
  readonly labels: WorkflowLabels;
}

/**
 * A case's guard, evaluated (R8), `path` the case's: one walk over the facts, read-only as a
 * rule's run reads them, with a pushed scope holding `event`, `run`,
 * `labels` and the host's functions, which answers before the facts. A
 * value that is an instance of `Promise` throws, the promise its `cause`, as
 * a rule's field fails its run. Exported to `rule-engine.ts`, and not from
 * the barrel.
 */
export const evaluateGuard = (guard: CompiledGuard, path: string, input: GuardInput): unknown => {
  const context = createRuleContext(input.facts);
  // A plain object, as a rule's scope is: `eval-core` reads a context only
  // when it is an instance of this realm's `Object`.
  const scope: Record<string, unknown> = {};
  scope['event'] = input.event;
  scope['run'] = input.run;
  scope['labels'] = input.labels;
  for (const name of Object.keys(input.functions)) {
    scope[name] = input.functions[name];
  }
  context.push(scope);
  const value = call(guard.expression.run, EvalState.fromContext(context, { maxTraceItems: 0 }));
  if (value instanceof Promise) {
    const error = new Error(`The guard ${path}.if gave a Promise: this release does not await a guard's value.`);
    Object.defineProperty(error, 'cause', { value, configurable: true, writable: true });
    throw error;
  }
  return value;
};
