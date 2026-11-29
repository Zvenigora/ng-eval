import { Component, inject } from '@angular/core';
import { RuleResult, compileRule, evaluateRule } from '@zvenigora/ng-eval-rules';
import { DATA } from '../../example-tokens';

@Component({
  selector: 'demo-rules-quick-start',
  template: `
    <dl>
      <dt>status</dt>
      <dd><output class="status">{{ result.status }}</output></dd>
      <dt>calc</dt>
      <dd><output class="calc">{{ json(result.calc) }}</output></dd>
      <dt>labels</dt>
      <dd><output class="labels">{{ json(result.labels) }}</output></dd>
      <dt>effects</dt>
      <dd><output class="effects">{{ json(result.effects) }}</output></dd>
    </dl>
  `,
})
export class RulesQuickStartExample {
  private readonly facts = inject(DATA) as Record<string, unknown>;

  readonly result: RuleResult;

  constructor() {
    const compiled = compileRule(
      {
        id: 'order-discount',
        filter: { match: { order: { status: 'open' } }, when: 'order.total > 0' },
        calculations: [
          { name: 'discount', value: 'order.total >= 100 ? 10 : 0' },
          { name: 'net', value: 'order.total - order.total * calc.discount / 100' },
        ],
        decisions: [
          { name: 'tier', cases: [{ if: 'calc.net >= 500', value: 'gold' }, { value: 'standard' }] },
        ],
        outputs: [{ on: { decision: 'tier', is: 'gold' }, items: ['notify("vip", order.id)'] }],
      },
      { effects: { notify: {} } },
    );
    if (!compiled.ok) {
      throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
    }

    this.result = evaluateRule(compiled.rule, { facts: this.facts });
  }

  json(value: unknown): string {
    return JSON.stringify(value);
  }
}
