import { Component, inject, signal } from '@angular/core';
import { createRuleEngine } from '@zvenigora/ng-eval-rules';
import type { RuleEngineReport } from '@zvenigora/ng-eval-rules';
import { DATA } from '../../example-tokens';

interface Order {
  id: number;
  total: number;
  source: string;
}

@Component({
  selector: 'demo-rules-engine',
  template: `
    <p>
      <label>Total <input #totalBox class="total" type="number" [value]="data.total" (input)="setTotal(totalBox.value)" /></label>
      <label>
        Source
        <select #sourceBox class="source" [value]="data.source" (change)="setSource(sourceBox.value)">
          <option value="checkout">checkout</option>
          <option value="store">store</option>
        </select>
      </label>
    </p>
    <dl>
      <dt>Fields, as <code>setField</code> wrote them</dt>
      <dd>
        <ul class="fields">
          @for (field of fields(); track field[0]) {
            <li>{{ field[0] }}: {{ field[1] }}</li>
          }
        </ul>
      </dd>
      <dt>Notifications, the arguments of each <code>notify</code></dt>
      <dd>
        <ul class="notifications">
          @for (line of notifications(); track $index) {
            <li>{{ line }}</li>
          }
        </ul>
      </dd>
      @if (report(); as last) {
        <dt>The last report's <code>depth</code></dt>
        <dd class="depth">{{ last.depth }}</dd>
        <dt>The rules that ran</dt>
        <dd class="runs">{{ idsOf(last) }}</dd>
        <dt>Its <code>outcome</code></dt>
        <dd class="outcome">{{ last.outcome }}</dd>
        <dt>Its <code>effects</code></dt>
        <dd class="effects">{{ json(last.effects) }}</dd>
      }
    </dl>
  `,
})
export class RulesEngineExample {
  readonly data = inject(DATA) as Order;

  private order: Order = { ...this.data };

  readonly fields = signal<[string, unknown][]>([]);
  readonly notifications = signal<string[]>([]);
  readonly report = signal<RuleEngineReport | null>(null);

  private readonly engine = createRuleEngine({
    facts: () => ({ order: { id: this.order.id, total: this.order.total } }),
    sink: (effects) => {
      for (const effect of effects) {
        if (effect.name === 'setField') {
          const [name, value] = effect.args;
          this.fields.update((fields) => [...fields.filter((field) => field[0] !== name), [String(name), value]]);
        } else {
          this.notifications.update((lines) => [...lines, JSON.stringify(effect.args)]);
        }
      }
    },
    effects: { setField: { key: (args) => args[0] }, notify: {} },
    onRun: (report) => {
      this.report.set(report);
    },
  });

  constructor() {
    const loaded = this.engine.load([
      {
        id: 'tier',
        triggers: [{ event: 'order-changed' }],
        decisions: [
          { name: 'tier', cases: [{ if: 'order.total >= 500', value: 'gold' }, { value: 'standard' }] },
        ],
        outputs: [
          { on: { decision: 'tier', is: 'gold' }, items: ['setField("tier", "gold")'] },
          { on: { decision: 'tier', is: 'standard' }, items: ['setField("tier", "standard")'] },
        ],
      },
      {
        id: 'vip',
        triggers: [{ event: 'order-changed', match: { source: 'checkout' } }],
        decisions: [
          { name: 'vip', cases: [{ if: 'order.total >= 500', value: 'yes' }, { value: 'no' }] },
        ],
        outputs: [
          { on: { decision: 'vip', is: 'yes' }, items: ['notify("vip", order.id, event.payload.source)'] },
        ],
      },
    ]);
    if (!loaded.ok) {
      throw new Error(loaded.problems.map((problem) => problem.message).join('\n'));
    }
    this.emit();
  }

  setTotal(value: string): void {
    this.order = { ...this.order, total: Number(value) };
    this.emit();
  }

  setSource(value: string): void {
    this.order = { ...this.order, source: value };
    this.emit();
  }

  idsOf(report: RuleEngineReport): string {
    return report.runs.map((run) => run.id).join(', ');
  }

  json(value: unknown): string {
    return JSON.stringify(value);
  }

  private emit(): void {
    this.engine.emit('order-changed', { source: this.order.source });
  }
}
