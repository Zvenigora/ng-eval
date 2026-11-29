import { Component, inject } from '@angular/core';
import { RuleProblem, RuleResult, compileRule, evaluateRule } from '@zvenigora/ng-eval-rules';
import { DATA } from '../example-tokens';

interface Survey {
  /** The rule, as JSON would hold it. */
  rule: unknown;
  /** The answers by question, under names such as `Q1:1`. */
  answers: Record<string, unknown>;
}

@Component({
  selector: 'demo-survey-rule',
  template: `
    @if (result; as run) {
      <dl>
        <dt>status</dt>
        <dd><output class="status">{{ run.status }}</output></dd>
        <dt>calc</dt>
        <dd><output class="calc">{{ json(run.calc) }}</output></dd>
        <dt>labels</dt>
        <dd><output class="labels">{{ json(run.labels) }}</output></dd>
      </dl>
    } @else {
      <ul class="problems">
        @for (problem of problems; track $index) {
          <li>{{ problem.code }} at {{ problem.path }}: {{ problem.message }}</li>
        }
      </ul>
    }
  `,
})
export class SurveyRuleExample {
  private readonly data = inject(DATA) as Survey;

  readonly problems: readonly RuleProblem[];
  readonly result: RuleResult | undefined;

  constructor() {
    const compiled = compileRule(this.data.rule, { colonIdentifiers: true });
    this.problems = compiled.problems;
    this.result = compiled.ok ? evaluateRule(compiled.rule, { facts: this.data.answers }) : undefined;
  }

  json(value: unknown): string {
    return JSON.stringify(value);
  }
}
