import { Component, inject } from '@angular/core';
import { compileRule, evaluateRule } from '@zvenigora/ng-eval-rules';
import { DATA } from '../../example-tokens';

@Component({
  selector: 'demo-rules-trace',
  template: `
    <ul class="trace">
      @for (line of lines; track $index) {
        <li>{{ line }}</li>
      }
    </ul>
  `,
})
export class RulesTraceExample {
  private readonly facts = inject(DATA) as Record<string, unknown>;

  readonly lines: string[];

  constructor() {
    const compiled = compileRule({
      id: 'order-size',
      calculations: [
        { name: 'fee', when: 'order.express', value: '5' },
        { name: 'total', value: 'order.total' },
      ],
      decisions: [{ name: 'size', cases: [{ if: 'calc.total > 100', value: 'large' }, { value: 'small' }] }],
    });
    if (!compiled.ok) {
      throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
    }

    const result = evaluateRule(compiled.rule, { facts: this.facts });
    this.lines = result.trace.entries.map((entry) => `${entry.kind}: ${entry.path}`);
  }
}
