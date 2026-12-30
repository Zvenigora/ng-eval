import { Component, inject, signal } from '@angular/core';
import { FormField, form, required, schema } from '@angular/forms/signals';
import { TEXT, createExpressionRules } from '@zvenigora/ng-eval-forms/signals';
import { DATA, EXPRESSION } from '../../example-tokens';

interface Contact {
  email: string;
}

@Component({
  selector: 'demo-signals-field-state',
  imports: [FormField],
  template: `
    <label>email <input class="email" [formField]="f.email" /></label>
    <p class="message">{{ f.email().metadata(TEXT)?.() }}</p>
    <dl>
      <dt>email().touched()</dt>
      <dd class="touched">{{ f.email().touched() }}</dd>
      <dt>email().invalid()</dt>
      <dd class="invalid">{{ f.email().invalid() }}</dd>
    </dl>
  `,
})
export class SignalsFieldStateExample {
  private readonly expression = inject(EXPRESSION);
  private readonly data = inject(DATA) as Contact;

  readonly TEXT = TEXT;

  readonly model = signal<Contact>({ ...this.data });

  readonly contactSchema = schema<Contact>((p) => {
    const rules = createExpressionRules(this.model, { root: p });

    required(p.email);
    rules.evalText(p.email, this.expression);
  });

  readonly f = form(this.model, this.contactSchema);
}
