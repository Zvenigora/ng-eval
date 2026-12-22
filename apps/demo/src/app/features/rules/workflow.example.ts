import { Component, inject, signal } from '@angular/core';
import { createRuleEngine } from '@zvenigora/ng-eval-rules';
import type { RuleEngineNodeReport, RuleNode } from '@zvenigora/ng-eval-rules';
import { DATA } from '../../example-tokens';

/** A rule that hands `notify` to the sink each time it runs. */
const notice = (id: string, item: string) => ({
  id,
  decisions: [{ name: 'send', cases: [{ value: true }] }],
  outputs: [{ on: { decision: 'send', is: true }, items: [item] }],
});

const checkout: RuleNode = {
  kind: 'sequence',
  id: 'checkout',
  triggers: [{ event: 'order-placed' }],
  nodes: [
    {
      id: 'discount',
      decisions: [
        { name: 'tier', cases: [{ if: 'order.total >= 500', value: 'gold' }, { value: 'standard' }] },
      ],
      outputs: [{ on: { decision: 'tier', is: 'gold' }, items: ['setDiscount(10)'] }],
      exports: [{ name: 'gross', value: 'order.total' }],
    },
    {
      kind: 'branch',
      id: 'route',
      cases: [
        {
          if: "labels.discount.tier === 'gold'",
          node: notice('vip', 'notify("vip", run.gross * (100 - order.discount) / 100)'),
        },
        { node: notice('standard', 'notify("standard", run.gross)') },
      ],
    },
  ],
};

/** One line for the node, and one for each node that ran inside it, two spaces deeper. */
function tree(node: RuleEngineNodeReport, indent = ''): string[] {
  const inner = indent + '  ';
  switch (node.kind) {
    case 'sequence':
      return [`${indent}${node.id}: sequence`, ...node.nodes.flatMap((child) => tree(child, inner))];
    case 'branch':
      return [`${indent}${node.id}: branch, case ${node.case}`, ...(node.node ? tree(node.node, inner) : [])];
    case 'rule':
      return [`${indent}${node.id}: ${node.outcome} ${JSON.stringify(node.effects)}`];
    default:
      return [`${indent}${node.kind}`];
  }
}

@Component({
  selector: 'demo-rules-workflow',
  template: `
    <p>
      <label>Total <input #totalBox class="total" type="number" [value]="data.total" (input)="place(totalBox.value)" /></label>
    </p>
    <dl>
      <dt>The order's <code>discount</code>, as <code>setDiscount</code> wrote it</dt>
      <dd class="discount">{{ order().discount }}</dd>
      <dt>Notifications, the arguments of each <code>notify</code></dt>
      <dd>
        <ul class="notifications">
          @for (line of notifications(); track $index) {
            <li>{{ line }}</li>
          }
        </ul>
      </dd>
    </dl>
    <p>The report's <code>workflows</code>, one line per node that ran:</p>
    <pre><code class="hljs tree">{{ report() }}</code></pre>
  `,
})
export class RulesWorkflowExample {
  readonly data = inject(DATA) as { total: number };

  readonly order = signal({ total: this.data.total, discount: 0 });
  readonly notifications = signal<string[]>([]);
  readonly report = signal('');

  private readonly engine = createRuleEngine({
    facts: () => ({ order: { ...this.order() } }),
    sink: (effects) => {
      for (const { name, args } of effects) {
        if (name === 'setDiscount') {
          this.order.update((order) => ({ ...order, discount: args[0] as number }));
        } else {
          this.notifications.update((lines) => [...lines, JSON.stringify(args)]);
        }
      }
    },
    effects: { setDiscount: { key: () => 'discount' }, notify: {} },
    onRun: (report) => {
      this.report.set((report.workflows ?? []).flatMap((node) => tree(node)).join('\n'));
    },
  });

  constructor() {
    const loaded = this.engine.load([checkout]);
    if (!loaded.ok) {
      throw new Error(loaded.problems.map((problem) => problem.message).join('\n'));
    }
    this.engine.emit('order-placed');
  }

  /** A new order: its total, no discount and no notification yet. */
  place(total: string): void {
    this.order.set({ total: Number(total), discount: 0 });
    this.notifications.set([]);
    this.engine.emit('order-placed');
  }
}
