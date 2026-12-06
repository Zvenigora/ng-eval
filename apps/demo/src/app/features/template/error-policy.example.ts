import { Component, inject } from '@angular/core';
import { compileTemplate, renderTemplate } from '@zvenigora/ng-eval-template';
import { DATA, EXPRESSION } from '../../example-tokens';

@Component({
  selector: 'demo-template-error-policy',
  template: `
    <output class="text">{{ text }}</output>
    <ul class="errors">
      @for (error of errors; track $index) {
        <li>{{ error }}</li>
      }
    </ul>
  `,
})
export class TemplateErrorPolicyExample {
  private readonly expression = inject(EXPRESSION);
  private readonly context = inject(DATA) as Record<string, unknown>;

  readonly errors: string[] = [];
  readonly text: string;

  constructor() {
    const compiled = compileTemplate(this.expression);
    if (!compiled.ok) {
      throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
    }

    this.text = renderTemplate(compiled.template, this.context, {
      onError: (error) => {
        this.errors.push(error instanceof Error ? error.message : String(error));
      },
      onErrorPrint: '?',
    });
  }
}
