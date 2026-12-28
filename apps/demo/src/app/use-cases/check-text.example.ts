import { Component, inject } from '@angular/core';
import { EvalService, ParserService, findUnsupportedStatement } from '@zvenigora/ng-eval-core';
import { RuleTest, compileRule, runRuleTest } from '@zvenigora/ng-eval-rules';
import { compileTemplate, renderTemplate } from '@zvenigora/ng-eval-template';
import { DATA } from '../example-tokens';

/** A text of each kind, as an editor would send them, and what each should give over the sample. */
interface Draft {
  expression: string;
  rule: unknown;
  template: string;
  sample: Record<string, unknown>;
  expect: { expression: unknown; rule: RuleTest['expect']; template: string };
}

/** What a text's check found, and what its run over the sample gave, if the check found nothing. */
interface Answer {
  kind: string;
  problems: string[];
  run?: string;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function unexpected(what: string, actual: unknown, expected: unknown): string {
  const wanted = expected === undefined ? '' : `, expected ${JSON.stringify(expected)}`;
  return `${what} is ${JSON.stringify(actual)}${wanted}`;
}

@Component({
  selector: 'demo-check-text',
  template: `
    <table>
      <thead>
        <tr><th>Text</th><th>The check found</th><th>The run over the sample</th></tr>
      </thead>
      <tbody>
        @for (answer of answers; track answer.kind) {
          <tr>
            <td>{{ answer.kind }}</td>
            <td>
              @for (problem of answer.problems; track $index) {
                <div>{{ problem }}</div>
              } @empty {
                nothing
              }
            </td>
            <td>{{ answer.run ?? 'not run' }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class CheckTextExample {
  private readonly parser = inject(ParserService);
  private readonly service = inject(EvalService);
  private readonly draft = inject(DATA) as Draft;

  readonly answers: Answer[] = [
    this.checkExpression(this.draft.expression),
    this.checkRule(this.draft.rule),
    this.checkTemplate(this.draft.template),
  ];

  private checkExpression(text: string): Answer {
    const problems = this.expressionProblems(text);
    if (problems.length > 0) {
      return { kind: 'expression', problems };
    }
    const run = this.compare(
      () => this.service.simpleEval(text, this.draft.sample),
      this.draft.expect.expression
    );
    return { kind: 'expression', problems, run };
  }

  private expressionProblems(text: string): string[] {
    try {
      const program = this.parser.parse(text, { extractExpressions: false });
      const found = findUnsupportedStatement(program);
      return found ? [found.message] : [];
    } catch (error) {
      return [messageOf(error)];
    }
  }

  private checkRule(rule: unknown): Answer {
    const compiled = compileRule(rule);
    if (!compiled.ok) {
      const problems = compiled.problems.map(({ path, message }) => `${path}: ${message}`);
      return { kind: 'rule', problems };
    }
    const { difference } = runRuleTest(compiled.rule, {
      ruleId: compiled.rule.id,
      given: { facts: this.draft.sample },
      expect: this.draft.expect.rule,
    });
    if (!difference) {
      return { kind: 'rule', problems: [], run: 'as expected' };
    }
    const { path, actual, expected } = difference;
    return { kind: 'rule', problems: [], run: unexpected(path, actual, expected) };
  }

  private checkTemplate(text: string): Answer {
    const compiled = compileTemplate(text);
    if (!compiled.ok) {
      const problems = compiled.problems.map(({ offset, message }) => `at ${offset}: ${message}`);
      return { kind: 'template', problems };
    }
    const run = this.compare(
      () => renderTemplate(compiled.template, this.draft.sample, { onError: 'throw' }),
      this.draft.expect.template
    );
    return { kind: 'template', problems: [], run };
  }

  /** That the run gives the value expected, or both values, or the message of what the run throws. */
  private compare(run: () => unknown, expected: unknown): string {
    try {
      const actual = run();
      return JSON.stringify(actual) === JSON.stringify(expected)
        ? 'as expected'
        : unexpected('the value', actual, expected);
    } catch (error) {
      return messageOf(error);
    }
  }
}
