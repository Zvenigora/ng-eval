import { Component, Injector, OnDestroy, inject } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { bindFieldProperties } from '@zvenigora/ng-eval-forms/reactive';
import { DATA, EXPRESSION } from '../../example-tokens';

interface Line {
  price: number;
  quantity: number;
}

interface Order {
  currency: string;
  lines: Line[];
}

function lineGroup(line: Line) {
  return new FormGroup({
    price: new FormControl(line.price),
    quantity: new FormControl(line.quantity),
  });
}

@Component({
  selector: 'demo-reactive-rows',
  imports: [ReactiveFormsModule],
  template: `
    <div [formGroup]="form">
      <label>currency <input class="currency" formControlName="currency" /></label>
      <table>
        <thead>
          <tr><th>price</th><th>quantity</th><th>the rule's text</th><th></th></tr>
        </thead>
        <tbody>
          @for (row of binding.fields['lines'].rows?.(); track row) {
            <tr [formGroup]="row.group">
              <td>
                <input class="price" type="number" aria-label="price" formControlName="price" />
              </td>
              <td>
                <input class="quantity" type="number" aria-label="quantity" formControlName="quantity" />
              </td>
              <td class="text">{{ row.fields['total'].text?.() }}</td>
              <td><button type="button" class="remove" (click)="remove($index)">Remove</button></td>
            </tr>
          }
        </tbody>
      </table>
      <p><button type="button" class="add" (click)="add()">Add a line</button></p>
    </div>
  `,
  styles: 'td input { width: 5rem; }',
})
export class ReactiveRowsExample implements OnDestroy {
  private readonly injector = inject(Injector);
  private readonly expression = inject(EXPRESSION);
  private readonly data = inject(DATA) as Order;

  readonly form = new FormGroup({
    currency: new FormControl(this.data.currency),
    lines: new FormArray(this.data.lines.map(lineGroup)),
  });

  readonly binding = bindFieldProperties(
    [{ name: 'lines', rows: [{ name: 'total', text: this.expression }] }],
    this.form,
    { injector: this.injector }
  );

  add() {
    this.form.controls.lines.push(lineGroup({ price: 1, quantity: 1 }));
  }

  remove(index: number) {
    this.form.controls.lines.removeAt(index);
  }

  ngOnDestroy() {
    this.binding.destroy();
  }
}
