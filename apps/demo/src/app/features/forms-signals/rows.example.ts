import { Component, inject, signal } from '@angular/core';
import { FormField, applyEach, form, schema } from '@angular/forms/signals';
import { TEXT, createExpressionRules } from '@zvenigora/ng-eval-forms/signals';
import { DATA, EXPRESSION } from '../../example-tokens';

interface Line {
  price: number;
  quantity: number;
}

interface Order {
  currency: string;
  lines: Line[];
}

@Component({
  selector: 'demo-signals-rows',
  imports: [FormField],
  template: `
    <label>currency <input class="currency" [formField]="f.currency" /></label>
    <table>
      <thead>
        <tr><th>price</th><th>quantity</th><th>the rule's text</th><th></th></tr>
      </thead>
      <tbody>
        @for (line of f.lines; track line) {
          <tr>
            <td>
              <input class="price" type="number" aria-label="price" [formField]="line.price" />
            </td>
            <td>
              <input class="quantity" type="number" aria-label="quantity" [formField]="line.quantity" />
            </td>
            <td class="text">{{ line().metadata(TEXT)?.() }}</td>
            <td><button type="button" class="remove" (click)="remove($index)">Remove</button></td>
          </tr>
        }
      </tbody>
    </table>
    <p><button type="button" class="add" (click)="add()">Add a line</button></p>
  `,
  styles: 'td input { width: 5rem; }',
})
export class SignalsRowsExample {
  private readonly expression = inject(EXPRESSION);
  private readonly data = inject(DATA) as Order;

  readonly TEXT = TEXT;

  readonly model = signal<Order>({ ...this.data });

  readonly orderSchema = schema<Order>((p) => {
    const rules = createExpressionRules(this.model, { root: p });

    applyEach(p.lines, (line) => {
      rules.evalText(line, this.expression);
    });
  });

  readonly f = form(this.model, this.orderSchema);

  add() {
    this.model.update((order) => ({ ...order, lines: [...order.lines, { price: 1, quantity: 1 }] }));
  }

  remove(index: number) {
    this.model.update((order) => ({ ...order, lines: order.lines.filter((_, i) => i !== index) }));
  }
}
