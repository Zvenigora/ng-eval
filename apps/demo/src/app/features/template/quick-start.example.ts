import { Component, inject } from '@angular/core';
import { compileTemplate, renderTemplate } from '@zvenigora/ng-eval-template';
import { DATA } from '../../example-tokens';

@Component({
  selector: 'demo-template-quick-start',
  template: `<output class="text">{{ text }}</output>`,
})
export class TemplateQuickStartExample {
  private readonly context = inject(DATA) as Record<string, unknown>;

  readonly text: string;

  constructor() {
    const compiled = compileTemplate(
      'Hello, {{ user.name }}! {{#if user.unread > 0 }}{{ user.unread }} new.{{#else}}Nothing new.{{/if}}'
    );
    if (!compiled.ok) {
      throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
    }

    this.text = renderTemplate(compiled.template, this.context);
  }
}
