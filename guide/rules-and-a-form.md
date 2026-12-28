# Rules and a form together

Two kinds of text can drive a form:

- **A field expression** says how a field looks for the values there are: whether it is shown, or
  the text beside it. `@zvenigora/ng-eval-forms` binds it to the form.
- **A rule** says what to do when a value changes: set another value, or clear one.
  `@zvenigora/ng-eval-rules` runs it.

This page takes one order form that has both, first with Signal Forms and then with Reactive Forms.
The state is shown while the country is US, and a rule clears it when the country changes to another
one. A rule sets the shipping from the country and the total, and an expression turns it into a
text. Here the rules arrive as JSON, as they would from a server, and the expressions are in the
code.

The code is taken from two examples of the demo application:

- [`order-rules-signals.example.ts`](../apps/demo/src/app/use-cases/order-rules-signals.example.ts)
  ([run it](https://zvenigora.github.io/ng-eval/#/use-cases/order-rules-signals))
- [`order-rules-reactive.example.ts`](../apps/demo/src/app/use-cases/order-rules-reactive.example.ts)
  ([run it](https://zvenigora.github.io/ng-eval/#/use-cases/order-rules-reactive))

To install the packages, see [`eval-forms`' Install](../modules/eval-forms/README.md#install) and
[`eval-rules`' Install](../modules/eval-rules/README.md#install).

## The order and the rules, as they are stored

```json
{
  "order": { "country": "US", "state": "NY", "total": 80, "shipping": 0 },
  "rules": [
    {
      "id": "shipping",
      "triggers": [
        { "event": "opened" },
        { "event": "valueChanged", "match": { "keys": ["country", "total"] } }
      ],
      "decisions": [
        {
          "name": "free",
          "cases": [{ "if": "country === 'US' && total >= 100", "value": true }, { "value": false }]
        }
      ],
      "outputs": [
        { "on": { "decision": "free", "is": true }, "items": ["setShipping(0)"] },
        { "on": { "decision": "free", "is": false }, "items": ["setShipping(15)"] }
      ]
    },
    {
      "id": "clear-state",
      "triggers": [{ "event": "valueChanged", "match": { "keys": ["country"] } }],
      "decisions": [
        { "name": "clear", "cases": [{ "if": "country !== 'US'", "value": true }] }
      ],
      "outputs": [{ "on": { "decision": "clear", "is": true }, "items": ["clearState()"] }]
    }
  ]
}
```

The component reads it as `this.order` and `this.rules`.

Each rule names the events it runs for. `opened` is an event of this form's own, which it emits
once. `valueChanged` is the engine's: it emits one when a value it watches has changed, and `match`
names the values the rule is for. A rule then decides, and its outputs are calls of effects:
`setShipping` and `clearState`. The format is in
[The rule format](../modules/eval-rules/README.md#the-rule-format).

## The form and its expressions

```ts
readonly model = signal<Order>({ ...this.order });

private readonly expressions = createExpressionRules(this.model);

readonly f = form(this.model, schema<Order>((p) => {
  this.expressions.evalVisible(p.state, "country === 'US'");
  this.expressions.evalText(p.shipping, "shipping === 0 ? 'Free shipping' : 'Shipping: ' + shipping");
}));
```

The template reads their results from the state of each field:

```html
@if (!f.state().hidden()) {
  <label>
    State
    <input class="state" [formField]="f.state" />
  </label>
}
```

```html
<p class="shipping">{{ f.shipping().metadata(TEXT)?.() }}</p>
```

The registrars, `evalVisible` and `evalText` among them, are in
[Signal Forms](../modules/eval-forms/README.md#signal-forms--signals).

## The engine

```ts
private readonly engine = createSignalRuleEngine({
  signals: {
    country: computed(() => this.model().country),
    total: computed(() => this.model().total),
  },
  effects: { setShipping: {}, clearState: {} },
  sink: (effects) => {
    for (const { name, args } of effects) {
      if (name === 'setShipping') {
        this.model.update((order) => ({ ...order, shipping: args[0] as number }));
      } else if (name === 'clearState') {
        this.model.update((order) => ({ ...order, state: '' }));
      }
    }
  },
});
```

- `signals` holds the signals whose values the rules read by name, and the engine watches them. A
  field of the model is a `computed`.
- `effects` declares the effects a rule may call. This form has one for each thing a rule does to
  it.
- `sink` is handed the calls, and writes to the model. The form shows the new values, and the
  expressions that read them are evaluated again.

The engine is described in
[Signals](../modules/eval-rules/README.md#signals--createsignalruleengine).

## Loading the rules

```ts
constructor() {
  const loaded = this.engine.load(this.rules);
  if (!loaded.ok) {
    throw new Error(loaded.problems.map((problem) => problem.message).join('\n'));
  }
  this.engine.emit('opened');
}
```

`load` checks the rules and says what is wrong with them. If one of these rules called
`dropState()`, which this form does not declare, the message would name it. What `load` answers is
in [Loading](../modules/eval-rules/README.md#loading--load), and each code is in
[Problem codes](../modules/eval-rules/README.md#problem-codes).

The form then emits `opened`, so the shipping is set for the values it opens with.

## With Reactive Forms

The stored order and rules, the effects and the loading are the same. The expressions are a schema,
bound to the form's group:

```ts
readonly binding = bindFieldProperties(
  [
    { name: 'state', visible: "country === 'US'" },
    { name: 'shipping', text: "shipping === 0 ? 'Free shipping' : 'Shipping: ' + shipping" },
  ],
  this.form,
  { injector: this.injector }
);
```

The engine watches a control through a signal of its `valueChanges`, made by Angular's `toSignal`:

```ts
signals: {
  country: toSignal(this.form.controls.country.valueChanges, { initialValue: this.order.country }),
  total: toSignal(this.form.controls.total.valueChanges, { initialValue: this.order.total }),
},
```

And the sink writes to the controls:

```ts
sink: (effects) => {
  for (const { name, args } of effects) {
    if (name === 'setShipping') {
      this.form.controls.shipping.setValue(args[0] as number);
    } else if (name === 'clearState') {
      this.form.controls.state.setValue('');
    }
  }
},
```

The binding is destroyed with the component:

```ts
ngOnDestroy() {
  this.binding.destroy();
}
```

The schema is in [The field schema](../modules/eval-forms/README.md#the-field-schema), and what the
binding needs at its end is in [Lifetime](../modules/eval-forms/README.md#lifetime).

## If users write the rules

Read [`SECURITY.md`](../SECURITY.md) before you store or run text that a user wrote.
