import { Component, computed, inject, signal } from '@angular/core';
import { FormField, form, schema } from '@angular/forms/signals';
import { TEXT, createExpressionRules } from '@zvenigora/ng-eval-forms/signals';
import type { Rule } from '@zvenigora/ng-eval-rules';
import { createSignalRuleEngine } from '@zvenigora/ng-eval-rules/signals';
import { DATA } from '../example-tokens';

interface Order {
  country: string;
  state: string;
  total: number;
  shipping: number;
}

@Component({
  selector: 'demo-order-rules-signals',
  imports: [FormField],
  template: `
    <div class="fields">
      <label>
        Country
        <select class="country" [formField]="f.country">
          <option value="US">US</option>
          <option value="CA">CA</option>
        </select>
      </label>
      @if (!f.state().hidden()) {
        <label>
          State
          <input class="state" [formField]="f.state" />
        </label>
      }
      <label>
        Total
        <input class="total" type="number" [formField]="f.total" />
      </label>
    </div>
    <p class="shipping">{{ f.shipping().metadata(TEXT)?.() }}</p>
  `,
})
export class OrderRulesSignalsExample {
  /** The order and the rules, as they would arrive from a server. */
  private readonly stored = inject(DATA) as { order: Order; rules: Rule[] };
  private readonly order = this.stored.order;
  private readonly rules = this.stored.rules;

  readonly TEXT = TEXT;

  readonly model = signal<Order>({ ...this.order });

  private readonly expressions = createExpressionRules(this.model);

  readonly f = form(this.model, schema<Order>((p) => {
    this.expressions.evalVisible(p.state, "country === 'US'");
    this.expressions.evalText(p.shipping, "shipping === 0 ? 'Free shipping' : 'Shipping: ' + shipping");
  }));

  private readonly engine = createSignalRuleEngine({
    signals: {
      country: computed(() => this.model().country),
      total: computed(() => this.model().total),
    },
    effects: { setShipping: {}, clearState: {} },
    sink: (effects) => {
      for (const { name, args } of effects) {
        if (name === 'setShipping') {
          this.model.update((order) => ({ ...order, shipping: args[0] as number }));
        } else if (name === 'clearState') {
          this.model.update((order) => ({ ...order, state: '' }));
        }
      }
    },
  });

  constructor() {
    const loaded = this.engine.load(this.rules);
    if (!loaded.ok) {
      throw new Error(loaded.problems.map((problem) => problem.message).join('\n'));
    }
    this.engine.emit('opened');
  }
}
