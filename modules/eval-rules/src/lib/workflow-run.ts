import { type CompiledRule, compiledRuleInternals } from './compile-rule';
import type { RuleEngineBatchReport, RuleEngineNodeReport, RuleEngineSequenceReport } from './engine-report';
import type { LoadedNode, LoadedSequence } from './workflow';

/**
 * A workflow's run: the Phase 14 plan's § 3.4 for a sequence, a rule and an
 * array of rules, with R5, R6, R11, R12, D6, D8, D9 and D12, each a row of
 * `workflow-run.spec.ts`.
 */

/**
 * Runs the rules of a node, a rule or an array of rules, as one batch, and
 * gives the node's report: one call of `facts`, each rule's run, the batch
 * and its `onError` batch, as the top-level rules of an event run.
 * `sequence` is the `id` of the sequence the node is a child of, which the
 * info of each failure names; `run` is what each of its rules reads as `run`,
 * a plain object. Internal.
 */
export type RunBatch = (
  kind: 'rule' | 'rules',
  id: string | undefined,
  rules: readonly CompiledRule[],
  sequence: string,
  run: Readonly<Record<string, unknown>>
) => RuleEngineBatchReport;

/**
 * What a node's rules read as `run`, a plain copy of the workflow's exports,
 * and what they add once the node has ended: the exports of each run that
 * completed, whatever became of the node's batch (R6, D9).
 */
const runBatch = (
  kind: 'rule' | 'rules',
  id: string | undefined,
  rules: readonly CompiledRule[],
  parent: string,
  batch: RunBatch,
  run: Record<string, unknown>
): RuleEngineBatchReport => {
  const report = batch(kind, id, rules, parent, { ...run });
  for (const one of report.runs) {
    if (one.result.status === 'completed') {
      const exports = one.result.exports ?? {};
      for (const name of Object.keys(exports)) {
        run[name] = exports[name];
      }
    }
  }
  return report;
};

const isActive = (rule: CompiledRule): boolean => compiledRuleInternals(rule)?.active === true;

/**
 * A child of a sequence, run: `undefined` for a child that does not run, an
 * inactive rule or sequence, an array none of whose rules is active, or a
 * branch, which a later step runs.
 */
const runNode = (
  node: LoadedNode,
  parent: string,
  batch: RunBatch,
  run: Record<string, unknown>
): RuleEngineNodeReport | undefined => {
  switch (node.kind) {
    case 'rule':
      return isActive(node.rule) ? runBatch('rule', node.rule.id, [node.rule], parent, batch, run) : undefined;
    case 'rules': {
      const rules = node.rules.map((one) => one.rule).filter(isActive);
      return rules.length === 0 ? undefined : runBatch('rules', undefined, rules, parent, batch, run);
    }
    case 'sequence':
      return node.active ? runSequence(node, batch, run) : undefined;
    default:
      return undefined;
  }
};

/**
 * Runs a sequence, an active one, its children in order (D6, R11, R12, D12):
 * a child that does not run is not in the report's `nodes`; after a child
 * that failed, under `'stop'` no later child runs, and under `'continue'` the
 * next one does. The sequence has failed when a child failed, under either.
 * `run` is the top-level workflow's, which every node of it reads and adds
 * to (R6). Exported to `rule-engine.ts`, and not from the barrel.
 */
export const runSequence = (
  sequence: LoadedSequence,
  batch: RunBatch,
  run: Record<string, unknown>
): RuleEngineSequenceReport => {
  const nodes: RuleEngineNodeReport[] = [];
  let failed = false;
  let stopped = false;
  for (const child of sequence.nodes) {
    const report = runNode(child, sequence.id, batch, run);
    if (report !== undefined) {
      nodes.push(report);
      if (report.failed) {
        failed = true;
        if (sequence.onError === 'stop') {
          stopped = true;
          break;
        }
      }
    }
  }
  return Object.freeze({ kind: 'sequence', id: sequence.id, failed, nodes: Object.freeze(nodes), stopped });
};
