import { type CompiledRule, compiledRuleInternals } from './compile-rule';
import type { RuleEngineBatchReport, RuleEngineNodeReport, RuleEngineSequenceReport } from './engine-report';
import type { LoadedNode, LoadedSequence } from './workflow';

/**
 * A workflow's run: the Phase 14 plan's § 3.4 for a sequence, a rule and an
 * array of rules, with R5, R11, R12, D6, D8 and D12, each a row of
 * `workflow-run.spec.ts`.
 */

/**
 * Runs the rules of a node, a rule or an array of rules, as one batch, and
 * gives the node's report: one call of `facts`, each rule's run, the batch
 * and its `onError` batch, as the top-level rules of an event run.
 * `sequence` is the `id` of the sequence the node is a child of, which the
 * info of each failure names. Internal.
 */
export type RunBatch = (
  kind: 'rule' | 'rules',
  id: string | undefined,
  rules: readonly CompiledRule[],
  sequence: string
) => RuleEngineBatchReport;

const isActive = (rule: CompiledRule): boolean => compiledRuleInternals(rule)?.active === true;

/**
 * A child of a sequence, run: `undefined` for a child that does not run, an
 * inactive rule or sequence, an array none of whose rules is active, or a
 * branch, which a later step runs.
 */
const runNode = (node: LoadedNode, parent: string, batch: RunBatch): RuleEngineNodeReport | undefined => {
  switch (node.kind) {
    case 'rule':
      return isActive(node.rule) ? batch('rule', node.rule.id, [node.rule], parent) : undefined;
    case 'rules': {
      const rules = node.rules.map((one) => one.rule).filter(isActive);
      return rules.length === 0 ? undefined : batch('rules', undefined, rules, parent);
    }
    case 'sequence':
      return node.active ? runSequence(node, batch) : undefined;
    default:
      return undefined;
  }
};

/**
 * Runs a sequence, an active one, its children in order (D6, R11, R12, D12):
 * a child that does not run is not in the report's `nodes`; after a child
 * that failed, under `'stop'` no later child runs, and under `'continue'` the
 * next one does. The sequence has failed when a child failed, under either.
 * Exported to `rule-engine.ts`, and not from the barrel.
 */
export const runSequence = (sequence: LoadedSequence, batch: RunBatch): RuleEngineSequenceReport => {
  const nodes: RuleEngineNodeReport[] = [];
  let failed = false;
  let stopped = false;
  for (const child of sequence.nodes) {
    const report = runNode(child, sequence.id, batch);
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
