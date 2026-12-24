import { Component, computed, inject, signal } from '@angular/core';
import { createSignalRuleEngine } from '@zvenigora/ng-eval-rules/signals';
import type { RuleEngineReport } from '@zvenigora/ng-eval-rules';
import { DATA } from '../../example-tokens';

/** An event's name, its payload if it has one, and its depth. */
const line = ({ event, depth }: RuleEngineReport): string =>
  `${event?.name}${event?.payload === undefined ? '' : ` ${JSON.stringify(event.payload)}`}, depth ${depth}`;

@Component({
  selector: 'demo-rules-signals',
  template: `
    <p>
      <label>Total <input #totalBox class="total" type="number" [value]="data.total" (input)="setTotal(totalBox.value)" /></label>
    </p>
    <dl>
      <dt>The signal <code>discount</code>, as <code>setDiscount</code> set it</dt>
      <dd class="discount">{{ discount() }}</dd>
      <dt>The events since the last edit</dt>
      <dd>
        <ul class="events">
          @for (event of events(); track $index) {
            <li>{{ event }}</li>
          }
        </ul>
      </dd>
    </dl>
  `,
})
export class RulesSignalsExample {
  readonly data = inject(DATA) as { total: number };

  readonly order = signal({ total: this.data.total });
  readonly discount = signal(0);
  readonly events = signal<string[]>([]);

  private readonly engine = createSignalRuleEngine({
    signals: { total: computed(() => this.order().total), discount: this.discount },
    sink: (effects) => {
      for (const { args } of effects) {
        this.discount.set(args[0] as number);
      }
    },
    effects: { setDiscount: {} },
    onRun: (report) => {
      this.events.update((lines) => [...lines, line(report)]);
    },
  });

  constructor() {
    const loaded = this.engine.load([
      {
        id: 'discount',
        triggers: [{ event: 'opened' }, { event: 'valueChanged', match: { keys: ['total'] } }],
        decisions: [
          { name: 'tier', cases: [{ if: 'total >= 500', value: 'gold' }, { value: 'standard' }] },
        ],
        outputs: [
          { on: { decision: 'tier', is: 'gold' }, items: ['setDiscount(total / 10)'] },
          { on: { decision: 'tier', is: 'standard' }, items: ['setDiscount(0)'] },
        ],
      },
    ]);
    if (!loaded.ok) {
      throw new Error(loaded.problems.map((problem) => problem.message).join('\n'));
    }
    this.engine.emit('opened');
  }

  /** Sets the signal alone: the engine emits the event. */
  setTotal(total: string): void {
    this.events.set([]);
    this.order.set({ total: Number(total) });
  }
}
