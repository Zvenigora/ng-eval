import { Component, Injector, OnDestroy, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { bindFieldProperties } from '@zvenigora/ng-eval-forms/reactive';
import { DATA, EXPRESSION } from '../../example-tokens';

interface Contact {
  email: string;
}

@Component({
  selector: 'demo-reactive-field-state',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <label>email <input class="email" formControlName="email" /></label>
      <p class="message">{{ binding.fields['email'].text?.() }}</p>
    </form>
    <dl>
      <dt>controls.email.touched</dt>
      <dd class="touched">{{ form.controls.email.touched }}</dd>
      <dt>controls.email.invalid</dt>
      <dd class="invalid">{{ form.controls.email.invalid }}</dd>
    </dl>
  `,
})
export class ReactiveFieldStateExample implements OnDestroy {
  private readonly injector = inject(Injector);
  private readonly expression = inject(EXPRESSION);
  private readonly data = inject(DATA) as Contact;

  readonly form = new FormGroup({
    email: new FormControl(this.data.email, Validators.required),
  });

  readonly binding = bindFieldProperties(
    [{ name: 'email', text: this.expression }],
    this.form,
    { injector: this.injector }
  );

  ngOnDestroy() {
    this.binding.destroy();
  }
}
