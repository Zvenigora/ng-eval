# Choose a package

Start from what your application has to do. A package's row leads to a section with a short use of
it, taken from an example you can run on the [demo site](https://zvenigora.github.io/ng-eval/).

| You want to | Package |
| :--- | :--- |
| Get the value of an expression, once or for each of many records | [`@zvenigora/ng-eval-core`](#the-value-of-an-expression) |
| Have that value follow Angular signals | [`@zvenigora/ng-eval-signals`](#a-value-that-follows-signals) |
| Show, label or style the fields of a form by expressions | [`@zvenigora/ng-eval-forms`](#the-look-of-a-forms-fields) |
| Decide something from data, or act when an event happens | [`@zvenigora/ng-eval-rules`](#a-decision-from-data) |
| Write a text with values in it | [`@zvenigora/ng-eval-template`](#a-text-with-values-in-it) |
| Change one field of a form when another changes | `@zvenigora/ng-eval-forms` and `@zvenigora/ng-eval-rules`: [Rules and a form together](rules-and-a-form.md) |

The packages are for expressions, rules and templates that reach your application as data while it
runs: from a server, from a database, or from a user. To keep the examples short, some of them hold
that data in their code. If a user writes it, read [`SECURITY.md`](../SECURITY.md) first.

If you know a condition as you write the application, write it in TypeScript. For a form,
`eval-forms`' README says more, in
[When *not* to use this library](../modules/eval-forms/README.md#when-not-to-use-this-library).

## The value of an expression

Package: [`@zvenigora/ng-eval-core`](../modules/eval-core/README.md). Example:
[`use-cases/row-filter.example.ts`](../apps/demo/src/app/use-cases/row-filter.example.ts)
([run it](https://zvenigora.github.io/ng-eval/#/use-cases/row-filter)).

```ts
private readonly fn = this.service.compile(this.expression);
readonly matches = this.rows.filter((row) => this.service.simpleCall(this.fn, row));
```

`this.service` is the `CompilerService`. The example compiles a filter once, such as
`price > 100 && category == 'books'`, and calls it with each row. For a single value there is
[`EvalService`](../modules/eval-core/README.md#evaluation--evalservice).

## A value that follows signals

Package: [`@zvenigora/ng-eval-signals`](../modules/eval-signals/README.md). Example:
[`features/signals/signal.example.ts`](../apps/demo/src/app/features/signals/signal.example.ts)
([run it](https://zvenigora.github.io/ng-eval/#/features/signals/signal)).

```ts
readonly total = createEvalSignal(this.expression, {
  price: this.price,
  quantity: this.quantity,
  shipping: this.shipping,
});
```

The expression is `price * quantity`, over a signal for each name. `total` is a signal too, and its
value is computed again when `quantity` changes. See
[Quick start](../modules/eval-signals/README.md#quick-start).

## The look of a form's fields

Package: [`@zvenigora/ng-eval-forms`](../modules/eval-forms/README.md). Example:
[`features/forms-reactive/quick-start.example.ts`](../apps/demo/src/app/features/forms-reactive/quick-start.example.ts)
([run it](https://zvenigora.github.io/ng-eval/#/features/forms-reactive/quick-start)).

```ts
readonly binding = bindFieldProperties(
  [{ name: 'state', visible: this.expression }],
  this.form,
  { injector: this.injector }
);
```

```html
@if (binding.fields['state'].visible?.()) {
  <label>
    state
    <input class="state" formControlName="state" />
  </label>
}
```

The expression is `country === 'US'`, over the controls of the form's group, so the state's input is
shown while the country is US. The example is one of Reactive Forms: see
[Quick start](../modules/eval-forms/README.md#quick-start--reactive-forms-reactive). For Signal
Forms, see [Signal Forms](../modules/eval-forms/README.md#signal-forms--signals).

## A decision from data

Package: [`@zvenigora/ng-eval-rules`](../modules/eval-rules/README.md). Example:
[`features/rules/quick-start.example.ts`](../apps/demo/src/app/features/rules/quick-start.example.ts)
([run it](https://zvenigora.github.io/ng-eval/#/features/rules/quick-start)).

```ts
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
```

With these facts the rule decides `gold`, and `notify` is in the result's `effects`, for your own
code to carry out:

```json
{ "order": { "id": 7, "status": "open", "total": 600 } }
```

To run a set of rules as events happen, see
[The engine](../modules/eval-rules/README.md#the-engine--createruleengine).

## A text with values in it

Package: [`@zvenigora/ng-eval-template`](../modules/eval-template/README.md). Example:
[`features/template/quick-start.example.ts`](../apps/demo/src/app/features/template/quick-start.example.ts)
([run it](https://zvenigora.github.io/ng-eval/#/features/template/quick-start)).

```ts
const compiled = compileTemplate(
  'Hello, {{ user.name }}! {{#if user.unread > 0 }}{{ user.unread }} new.{{#else}}Nothing new.{{/if}}'
);
if (!compiled.ok) {
  throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
}

this.text = renderTemplate(compiled.template, this.context);
```

Over this data the text is `Hello, Ann! 3 new.`:

```json
{ "user": { "name": "Ann", "unread": 3 } }
```

See [The template format](../modules/eval-template/README.md#the-template-format).
