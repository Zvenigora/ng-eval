import { Component, Injector, OnDestroy, inject } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { bindFieldProperties } from '@zvenigora/ng-eval-forms/reactive';
import { DATA, EXPRESSION } from '../../example-tokens';

interface Inbox {
  name: string;
  unread: number;
  urgent: boolean;
}

@Component({
  selector: 'demo-reactive-template-class-style',
  template: `
    <p [class]="inbox.class?.()" [style]="inbox.style?.()">{{ inbox.template?.() }}</p>
    <dl>
      <dt>fields['inbox'].template()</dt>
      <dd><output class="template">{{ inbox.template?.() }}</output></dd>
      <dt>fields['inbox'].class()</dt>
      <dd><output class="class">{{ json(inbox.class?.()) }}</output></dd>
      <dt>fields['inbox'].style()</dt>
      <dd><output class="style">{{ json(inbox.style?.()) }}</output></dd>
    </dl>
    <button type="button" (click)="toggleUrgent()">urgent: {{ form.controls.urgent.value ? 'on' : 'off' }}</button>
  `,
})
export class ReactiveTemplateClassStyleExample implements OnDestroy {
  private readonly injector = inject(Injector);
  private readonly expression = inject(EXPRESSION);
  private readonly data = inject(DATA) as Inbox;

  readonly form = new FormGroup({
    name: new FormControl(this.data.name),
    unread: new FormControl(this.data.unread),
    urgent: new FormControl(this.data.urgent),
  });

  readonly binding = bindFieldProperties(
    [
      {
        name: 'inbox',
        template: this.expression,
        class: "({ badge: unread > 0, 'badge-urgent': urgent })",
        style: "({ color: urgent ? 'red' : 'gray', 'font-weight': 700, position: 'fixed' })",
      },
    ],
    this.form,
    { injector: this.injector, styleProperties: ['color', 'font-weight'] }
  );

  readonly inbox = this.binding.fields['inbox'];

  json(value: unknown): string {
    return JSON.stringify(value);
  }

  toggleUrgent(): void {
    const urgent = this.form.controls.urgent;
    urgent.setValue(!urgent.value);
  }

  ngOnDestroy() {
    this.binding.destroy();
  }
}
