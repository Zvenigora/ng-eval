import { Component, inject } from '@angular/core';
import { RuleTest, RuleTestResult, compileRule, runRuleTest } from '@zvenigora/ng-eval-rules';
import { DATA } from '../../example-tokens';

@Component({
  selector: 'demo-rules-testing',
  template: `
    <dl>
      <dt>passed</dt>
      <dd><output class="passed">{{ outcome.passed }}</output></dd>
      @if (outcome.difference; as difference) {
        <dt>difference.path</dt>
        <dd><output class="path">{{ difference.path }}</output></dd>
        <dt>difference.expected</dt>
        <dd><output class="expected">{{ json(difference.expected) }}</output></dd>
        <dt>difference.actual</dt>
        <dd><output class="actual">{{ json(difference.actual) }}</output></dd>
      }
    </dl>
  `,
})
export class RulesTestingExample {
  private readonly test = inject(DATA) as RuleTest;

  readonly outcome: RuleTestResult;

  constructor() {
    const compiled = compileRule({
      id: 'discount',
      calculations: [{ name: 'discount', value: 'total >= 100 ? 10 : 0' }],
    });
    if (!compiled.ok) {
      throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
    }

    this.outcome = runRuleTest(compiled.rule, this.test);
  }

  json(value: unknown): string {
    return JSON.stringify(value);
  }
}
