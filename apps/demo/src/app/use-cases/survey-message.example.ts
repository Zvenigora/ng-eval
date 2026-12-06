import { Component, inject } from '@angular/core';
import { TemplateProblem, compileTemplate, renderTemplate } from '@zvenigora/ng-eval-template';
import { DATA } from '../example-tokens';

interface Survey {
  /** The message's template, as JSON would hold it. */
  template: string;
  /** The answers by question, under names such as `Q1:1`. */
  answers: Record<string, unknown>;
}

@Component({
  selector: 'demo-survey-message',
  template: `
    @if (message !== undefined) {
      <output class="message" [innerHTML]="message"></output>
    } @else {
      <ul class="problems">
        @for (problem of problems; track $index) {
          <li>{{ problem.code }} at {{ problem.offset }}: {{ problem.message }}</li>
        }
      </ul>
    }
  `,
})
export class SurveyMessageExample {
  private readonly data = inject(DATA) as Survey;

  readonly problems: readonly TemplateProblem[];
  readonly message: string | undefined;

  constructor() {
    const compiled = compileTemplate(this.data.template, { colonIdentifiers: true });
    this.problems = compiled.problems;
    this.message = compiled.ok ? renderTemplate(compiled.template, this.data.answers) : undefined;
  }
}
