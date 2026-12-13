import { Component, inject, signal } from '@angular/core';
import { FormField, form, schema } from '@angular/forms/signals';
import { TEXT, createExpressionRules } from '@zvenigora/ng-eval-forms/signals';
import { DATA, EXPRESSION } from '../../example-tokens';

interface Address {
  country: string;
  state: string;
  zip: string;
}

@Component({
  selector: 'demo-registrars',
  imports: [FormField],
  template: `
    @if (!f.state().hidden()) {
      <p><label>{{ f.state().metadata(TEXT)?.() }} <input class="state" [formField]="f.state" /></label></p>
    }
    <p><label>{{ f.zip().metadata(TEXT)?.() }} <input class="zip" [formField]="f.zip" /></label></p>
    <dl>
      <dt>state().hidden()</dt>
      <dd class="hidden">{{ f.state().hidden() }}</dd>
      <dt>state().metadata(TEXT)</dt>
      <dd class="state-text">{{ f.state().metadata(TEXT)?.() }}</dd>
      <dt>zip().metadata(TEXT)</dt>
      <dd class="text">{{ f.zip().metadata(TEXT)?.() }}</dd>
      <dt>zip().disabled()</dt>
      <dd class="disabled">{{ f.zip().disabled() }}</dd>
      <dt>zip().disabledReasons()</dt>
      <dd class="reasons">{{ reasons() }}</dd>
    </dl>
    <button type="button" (click)="toggleCountry()">country: {{ model().country }}</button>
  `,
})
export class RegistrarsExample {
  private readonly expression = inject(EXPRESSION);
  private readonly data = inject(DATA) as Address;

  readonly TEXT = TEXT;

  readonly model = signal<Address>({ ...this.data });

  readonly rules = createExpressionRules(this.model);

  readonly addressSchema = schema<Address>((p) => {
    this.rules.evalVisible(p.state, this.expression);
    this.rules.evalText(p.state, "country === 'US' ? 'State' : 'Province'");
    this.rules.evalText(p.zip, "country === 'US' ? 'ZIP' : 'Postal code'");
    this.rules.evalDisabled(p.zip, "state === ''", { reason: 'Fill in the state or province first' });
  });

  readonly f = form(this.model, this.addressSchema);

  reasons(): string {
    return this.f.zip().disabledReasons().map((r) => r.message).join(', ');
  }

  toggleCountry(): void {
    this.model.update((value) => ({ ...value, country: value.country === 'US' ? 'CA' : 'US' }));
  }
}
