import { Component, Injector, OnDestroy, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { bindFieldProperties } from '@zvenigora/ng-eval-forms/reactive';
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
  selector: 'demo-order-rules-reactive',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <label>
        Country
        <select class="country" formControlName="country">
          <option value="US">US</option>
          <option value="CA">CA</option>
        </select>
      </label>
      @if (binding.fields['state'].visible?.()) {
        <label>
          State
          <input class="state" formControlName="state" />
        </label>
      }
      <label>
        Total
        <input class="total" type="number" formControlName="total" />
      </label>
    </form>
    <p class="shipping">{{ binding.fields['shipping'].text?.() }}</p>
  `,
})
export class OrderRulesReactiveExample implements OnDestroy {
  private readonly injector = inject(Injector);

  /** The order and the rules, as they would arrive from a server. */
  private readonly stored = inject(DATA) as { order: Order; rules: Rule[] };
  private readonly order = this.stored.order;
  private readonly rules = this.stored.rules;

  readonly form = new FormGroup({
    country: new FormControl(this.order.country, { nonNullable: true }),
    state: new FormControl(this.order.state, { nonNullable: true }),
    total: new FormControl<number | null>(this.order.total),
    shipping: new FormControl(this.order.shipping, { nonNullable: true }),
  });

  readonly binding = bindFieldProperties(
    [
      { name: 'state', visible: "country === 'US'" },
      { name: 'shipping', text: "shipping === 0 ? 'Free shipping' : 'Shipping: ' + shipping" },
    ],
    this.form,
    { injector: this.injector }
  );

  private readonly engine = createSignalRuleEngine({
    signals: {
      country: toSignal(this.form.controls.country.valueChanges, { initialValue: this.order.country }),
      total: toSignal(this.form.controls.total.valueChanges, { initialValue: this.order.total }),
    },
    effects: { setShipping: {}, clearState: {} },
    sink: (effects) => {
      for (const { name, args } of effects) {
        if (name === 'setShipping') {
          this.form.controls.shipping.setValue(args[0] as number);
        } else if (name === 'clearState') {
          this.form.controls.state.setValue('');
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

  ngOnDestroy() {
    this.binding.destroy();
  }
}
