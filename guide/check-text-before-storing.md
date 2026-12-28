# Check text before storing it

An editor in your application lets someone write an expression, a rule or a template, and you store
it to run later. This page looks for what is wrong with the text while its author is still there, in
two steps:

1. **Check it** with the package that will run it. The check reads the text alone. It finds a text
   that does not parse, for example.
2. **Run it** over sample data whose answer you know, and compare. The run finds a text that is well
   formed and gives the wrong answer: one with a misspelled name, for example.

Read [`SECURITY.md`](../SECURITY.md) first: the second step runs what the author wrote.

The code is taken from two examples of the demo application:

- [`use-cases/check-text.example.ts`](../apps/demo/src/app/use-cases/check-text.example.ts)
  ([run it](https://zvenigora.github.io/ng-eval/#/use-cases/check-text))
- for a form's field,
  [`features/forms-reactive/validation.example.ts`](../apps/demo/src/app/features/forms-reactive/validation.example.ts)
  ([run it](https://zvenigora.github.io/ng-eval/#/features/forms-reactive/validation))

## A check for each package

| The text | The package that runs it | Its check |
| :--- | :--- | :--- |
| An expression | `@zvenigora/ng-eval-core`, or `@zvenigora/ng-eval-signals` | [`ParserService.parse`, then `findUnsupportedStatement`](#an-expression) |
| A rule | `@zvenigora/ng-eval-rules` | [`compileRule`](#a-rule) |
| A template | `@zvenigora/ng-eval-template` | [`compileTemplate`](#a-template) |
| An expression or a template of a form's field | `@zvenigora/ng-eval-forms` | [Binding it](#the-text-of-a-forms-field) |

The checks differ, so use the one of the package that will run the text. In the example, the name
`constructor` passes the check of an expression, and the check of a template refuses it.

## The texts, and a sample

The example takes three texts, the sample they are run over, and what each should give:

```json
{
  "expression": "order.total >= 100",
  "rule": {
    "id": "discount",
    "calculations": [{ "name": "discount", "value": "order.totl >= 100 ? 10 : 0" }]
  },
  "template": "Thank you, {{ order.name }.",
  "sample": { "order": { "name": "Ann", "total": 120 } },
  "expect": {
    "expression": true, "rule": { "calc": { "discount": 10 } },
    "template": "Thank you, Ann."
  }
}
```

It shows three different answers:

- The expression is right. Its check finds nothing, and the run gives `true` as expected.
- The rule misspells `order.total` as `order.totl`. Its check finds nothing, and the run gives a
  discount of 0 where 10 is expected.
- The template has a tag that is not closed. Its check says so, with the place in the text, and it
  is not run.

Why does the check not find `order.totl`? It reads the text and not your data, so it cannot know
that an order has a `total` and no `totl`. The run does not fail either: a property that is not
there is `undefined`, `undefined >= 100` is false, and the discount is 0. Only the answer you
expected shows the mistake.

## An expression

```ts
private expressionProblems(text: string): string[] {
  try {
    const program = this.parser.parse(text, { extractExpressions: false });
    const found = findUnsupportedStatement(program);
    return found ? [found.message] : [];
  } catch (error) {
    return [messageOf(error)];
  }
}
```

`this.parser` is the `ParserService`. A text that does not parse throws. `findUnsupportedStatement`
then looks for a statement that `eval-core` does not evaluate, such as a `while`. The option
matters: `findUnsupportedStatement` reads a whole program, which `parse` returns with
`extractExpressions: false`. See
[How statements differ from JavaScript](../modules/eval-core/README.md#how-statements-differ-from-javascript).

The run is `EvalService`'s `simpleEval`:

```ts
const run = this.compare(
  () => this.service.simpleEval(text, this.draft.sample),
  this.draft.expect.expression
);
```

`compare` is the example's own. It compares the value with the one expected, and gives the message
if the run throws.

## A rule

```ts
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
```

Each problem has a `path` into the rule, such as `calculations[0].value`, and a `code`: see
[Problem codes](../modules/eval-rules/README.md#problem-codes). Give `compileRule` the options your
application gives it when it runs the rule, the effects it declares among them.

`runRuleTest` runs the rule over the sample and compares what `expect` names. When the two differ,
`difference` says where: see [Testing](../modules/eval-rules/README.md#testing--runruletest).

If an engine will run the rule, its `load` checks the whole set, and answers with problems of the
same form: see [Loading](../modules/eval-rules/README.md#loading--load).

## A template

```ts
const compiled = compileTemplate(text);
if (!compiled.ok) {
  const problems = compiled.problems.map(({ offset, message }) => `at ${offset}: ${message}`);
  return { kind: 'template', problems };
}
const run = this.compare(
  () => renderTemplate(compiled.template, this.draft.sample, { onError: 'throw' }),
  this.draft.expect.template
);
```

Each problem has an `offset` into the text, and a `code`: see
[Problem codes](../modules/eval-template/README.md#problem-codes). With `onError: 'throw'`, a macro
that fails over the sample throws, and the example shows its message: see
[Rendering](../modules/eval-template/README.md#rendering--rendertemplate).

## The text of a form's field

`eval-forms` checks a field's texts when they are bound, and throws for one it refuses. The second
example binds an expression over a small form:

```ts
readonly binding = bindFieldProperties(
  [{ name: 'city', visible: this.expression }],
  this.form,
  { injector: this.injector }
);
```

With `constructor` as the expression, the message names it, and nothing is bound. An editor can bind
the text over a form with the same controls, catch what is thrown, and destroy the binding it gets.
For the second step, give the form the sample's values and read what the binding gives, as the
example does. What is checked is in
[It is validated when you bind](../modules/eval-forms/README.md#it-is-validated-when-you-bind); for
Signal Forms, see [Signal Forms](../modules/eval-forms/README.md#signal-forms--signals).
