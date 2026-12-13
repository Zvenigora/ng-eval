import { Component, inject, signal } from '@angular/core';
import { form, schema } from '@angular/forms/signals';
import { CLASS, STYLE, TEMPLATE, createExpressionRules } from '@zvenigora/ng-eval-forms/signals';
import { DATA, EXPRESSION } from '../../example-tokens';

interface Inbox {
  name: string;
  unread: number;
  urgent: boolean;
}

@Component({
  selector: 'demo-signals-template-class-style',
  template: `
    <p [class]="f.unread().metadata(CLASS)?.()" [style]="f.unread().metadata(STYLE)?.()">{{ f.name().metadata(TEMPLATE)?.() }}</p>
    <dl>
      <dt>name().metadata(TEMPLATE)</dt>
      <dd><output class="template">{{ f.name().metadata(TEMPLATE)?.() }}</output></dd>
      <dt>unread().metadata(CLASS)</dt>
      <dd><output class="class">{{ json(f.unread().metadata(CLASS)?.()) }}</output></dd>
      <dt>unread().metadata(STYLE)</dt>
      <dd><output class="style">{{ json(f.unread().metadata(STYLE)?.()) }}</output></dd>
    </dl>
    <button type="button" (click)="toggleUrgent()">urgent: {{ inbox().urgent ? 'on' : 'off' }}</button>
  `,
})
export class SignalsTemplateClassStyleExample {
  private readonly expression = inject(EXPRESSION);
  private readonly data = inject(DATA) as Inbox;

  readonly CLASS = CLASS;
  readonly STYLE = STYLE;
  readonly TEMPLATE = TEMPLATE;

  readonly inbox = signal<Inbox>({ ...this.data });

  readonly rules = createExpressionRules(this.inbox, { styleProperties: ['color', 'font-weight'] });

  readonly inboxSchema = schema<Inbox>((p) => {
    this.rules.evalTemplate(p.name, this.expression);
    this.rules.evalClass(p.unread, "({ badge: unread > 0, 'badge-urgent': urgent })");
    this.rules.evalStyle(
      p.unread,
      "({ color: urgent ? 'red' : 'gray', 'font-weight': 700, position: 'fixed' })"
    );
  });

  readonly f = form(this.inbox, this.inboxSchema);

  json(value: unknown): string {
    return JSON.stringify(value);
  }

  toggleUrgent(): void {
    this.inbox.update((value) => ({ ...value, urgent: !value.urgent }));
  }
}
