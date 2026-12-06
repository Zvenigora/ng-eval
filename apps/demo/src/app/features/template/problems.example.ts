import { Component, inject } from '@angular/core';
import { CompileTemplateOptions, TemplateProblem, compileTemplate } from '@zvenigora/ng-eval-template';
import { DATA, EXPRESSION } from '../../example-tokens';

@Component({
  selector: 'demo-template-problems',
  template: `
    @if (problems.length > 0) {
      <ul class="problems">
        @for (problem of problems; track $index) {
          <li>{{ problem.code }} at {{ problem.offset }}: {{ problem.message }}</li>
        }
      </ul>
    } @else {
      <p class="none">No problems.</p>
    }
  `,
})
export class TemplateProblemsExample {
  private readonly text = inject(EXPRESSION);
  private readonly options = inject(DATA) as CompileTemplateOptions;

  readonly problems: readonly TemplateProblem[] = compileTemplate(this.text, this.options).problems;
}
