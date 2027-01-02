import { InjectionToken, Type } from '@angular/core';

/** One example: its page, its file, the values its boxes start from, and its README section. */
export interface RegistryEntry {
  /** The route's path. */
  readonly path: string;
  /** The page's title, and its link in the navigation. */
  readonly title: string;
  /** What the example does, shown under the title. */
  readonly summary: string;
  /** The example's file, as a path under `src/app`; the build copies it to `source/`. */
  readonly file: string;
  /** The example's component, by a dynamic import, so that each example is its own chunk. */
  readonly load: () => Promise<Type<unknown>>;
  /**
   * The expression box's first value, or `null` for an example that reads no expression, whose
   * page shows no expression box.
   */
  readonly expression: string | null;
  /** The data box's first value, as JSON text. */
  readonly data: string;
  /** The README section the page links, as a path from the repository's root and a heading slug. */
  readonly readme: { readonly file: string; readonly anchor: string };
  /** The guide page that shows the example, if one does, as a path from the repository's root. */
  readonly guide?: string;
}

/** The data box of both order-rules pages: one order, and one set of stored rules. */
const ORDER_RULES = `{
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
}`;

export const REGISTRY: readonly RegistryEntry[] = [
  {
    path: 'try',
    title: 'Try an expression',
    summary: 'Evaluates the expression against the data with `EvalService.simpleEval`.',
    file: 'try/core-eval.example.ts',
    load: () => import('./try/core-eval.example').then((m) => m.CoreEvalExample),
    expression: '2 + 3 * a',
    data: '{ "a": 10 }',
    readme: { file: 'modules/eval-core/README.md', anchor: 'evaluation--evalservice' },
  },
  {
    path: 'features/core/evaluate',
    title: 'Evaluate and compile',
    summary: 'Evaluates the expression against the data twice: with `EvalService.simpleEval`, and by '
      + 'compiling it with `CompilerService.compile` and calling the result with `simpleCall`.',
    file: 'features/core/evaluate.example.ts',
    load: () => import('./features/core/evaluate.example').then((m) => m.EvaluateExample),
    expression: 'x + y',
    data: '{ "x": 1, "y": 2 }',
    readme: { file: 'modules/eval-core/README.md', anchor: 'compilation--compilerservice' },
  },
  {
    path: 'features/core/scopes',
    title: 'Scopes and case-insensitive lookup',
    summary: 'Evaluates the expression case-insensitively, over a context built from the data and a '
      + 'prior scope under the namespace `cat`, whose methods are called with a `thisArg`.',
    file: 'features/core/scopes.example.ts',
    load: () => import('./features/core/scopes.example').then((m) => m.ScopesExample),
    expression: 'CAT.action(ARGS, cat.NUM, "times")',
    data: '{ "args": ["says", "meow"] }',
    readme: {
      file: 'modules/eval-core/README.md',
      anchor: 'scopes--evalcontext-evalscope-evalscopeoptions',
    },
  },
  {
    path: 'features/core/hooks',
    title: 'Hooks and trace',
    summary: 'Evaluates the expression with `EvalService.eval` over a state built from the data, '
      + 'lists each context read an `onRead` hook reported, and lists the state\'s trace, one line '
      + 'per node, with the node\'s type.',
    file: 'features/core/hooks.example.ts',
    load: () => import('./features/core/hooks.example').then((m) => m.HooksExample),
    expression: '2 + 3 * a',
    data: '{ "a": 10 }',
    readme: { file: 'modules/eval-core/README.md', anchor: 'evaluation-hooks' },
  },
  {
    path: 'features/signals/signal',
    title: 'Expression to Signal',
    summary: 'Makes a signal of the expression with `createEvalSignal`, over the signals `price`, '
      + '`quantity` and `shipping`, which start from the data. The button sets `quantity` one '
      + 'higher, and the value recomputes.',
    file: 'features/signals/signal.example.ts',
    load: () => import('./features/signals/signal.example').then((m) => m.SignalExample),
    expression: 'price * quantity',
    data: '{ "price": 10, "quantity": 3, "shipping": 5 }',
    readme: { file: 'modules/eval-signals/README.md', anchor: 'quick-start' },
    guide: 'guide/choose-a-package.md',
  },
  {
    path: 'features/signals/dependencies',
    title: 'Dependency introspection',
    summary: 'Makes a signal of the expression with `trackDependencies: true`, and shows its value '
      + 'and the keys its last recompute read.',
    file: 'features/signals/dependencies.example.ts',
    load: () => import('./features/signals/dependencies.example').then((m) => m.DependenciesExample),
    expression: 'price * quantity',
    data: '{ "price": 10, "quantity": 3, "shipping": 5 }',
    readme: { file: 'modules/eval-signals/README.md', anchor: 'dependency-introspection' },
  },
  {
    path: 'features/signals/async',
    title: 'Async expressions',
    summary: 'Makes an async signal of the expression with `createEvalSignalAsync`, and shows its '
      + 'status and the name of the user it resolved to. `loadUser` is defined in the example\'s '
      + 'file and resolves after 10 ms.',
    file: 'features/signals/async.example.ts',
    load: () => import('./features/signals/async.example').then((m) => m.AsyncExample),
    expression: 'loadUser(id)',
    data: '{ "id": 1 }',
    readme: { file: 'modules/eval-signals/README.md', anchor: 'async-expressions' },
  },
  {
    path: 'features/forms-reactive/quick-start',
    title: 'The field schema quick start',
    summary: 'Binds a schema whose `state` field has the expression as its `visible` rule, with '
      + '`bindFieldProperties`, over a `FormGroup` whose controls start from the data. The state '
      + 'input is shown while the rule is true, and typing in the country input recomputes it.',
    file: 'features/forms-reactive/quick-start.example.ts',
    load: () => import('./features/forms-reactive/quick-start.example').then((m) => m.QuickStartExample),
    expression: "country === 'US'",
    data: '{ "country": "CA", "state": "" }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'quick-start--reactive-forms-reactive' },
    guide: 'guide/choose-a-package.md',
  },
  {
    path: 'features/forms-reactive/rule-fails',
    title: 'When a rule fails',
    summary: 'Binds the expression as one field\'s `text` rule three times, over a `FormGroup` whose '
      + 'controls start from the data: with the default `onError`, with a function that returns '
      + '`—`, and with `\'throw\'`. Each line shows the value as JSON, or the message its read threw.',
    file: 'features/forms-reactive/rule-fails.example.ts',
    load: () => import('./features/forms-reactive/rule-fails.example').then((m) => m.RuleFailsExample),
    expression: 'customer.name.toUpperCase()',
    data: '{ "customer": null }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'when-a-rule-fails' },
  },
  {
    path: 'features/forms-reactive/validation',
    title: 'Schema and expression validation at bind',
    summary: 'Binds a schema of one field, `city`, with the expression as its `visible` rule, over '
      + 'a `FormGroup` whose controls start from the data, and shows the rule\'s value. `city` has '
      + 'no control: the rule reads the form\'s values, such as `country`. With the first '
      + 'expression, `constructor`, `bindFieldProperties` throws, and the block shows its message, '
      + 'which names the expression.',
    file: 'features/forms-reactive/validation.example.ts',
    load: () => import('./features/forms-reactive/validation.example').then((m) => m.ValidationExample),
    expression: 'constructor',
    data: '{ "country": "CA" }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'it-is-validated-when-you-bind' },
    guide: 'guide/check-text-before-storing.md',
  },
  {
    path: 'features/forms-reactive/template-class-style',
    title: 'Template, class and style',
    summary: 'Binds a schema of one field, `inbox`, with the expression box\'s text as its `template` '
      + 'and two fixed rules as its `class` and `style`, with `bindFieldProperties` and '
      + '`styleProperties` of `color` and `font-weight`, over a `FormGroup` whose controls start from '
      + 'the data. A paragraph binds the three, and the list shows each value. The button toggles '
      + '`urgent` and shows it.',
    file: 'features/forms-reactive/template-class-style.example.ts',
    load: () => import('./features/forms-reactive/template-class-style.example')
      .then((m) => m.ReactiveTemplateClassStyleExample),
    expression: '{{ name }} has {{ unread }} new{{#if urgent }}, one urgent{{/if}}.',
    data: '{ "name": "Ann", "unread": 3, "urgent": true }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'template-class-and-style' },
  },
  {
    path: 'features/forms-reactive/field-state',
    title: 'A field\'s state',
    summary: 'Binds the expression as the `text` rule of `email`, with `bindFieldProperties`, over a '
      + '`FormGroup` whose one control is required and starts from the data. The line under the input '
      + 'is the rule\'s text. Enter the input and leave it empty, and the message appears; fill it, '
      + 'and the message goes. The list shows the control\'s own `touched` and `invalid`.',
    file: 'features/forms-reactive/field-state.example.ts',
    load: () => import('./features/forms-reactive/field-state.example').then((m) => m.ReactiveFieldStateExample),
    expression: "email$touched && email$invalid ? 'Enter an email address' : ''",
    data: '{ "email": "" }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'a-fields-state' },
  },
  {
    path: 'features/forms-reactive/rows',
    title: 'The rows of a FormArray',
    summary: 'Binds the expression as a `text` rule of each line, by `rows` in the schema of '
      + '`bindFieldProperties`, over a `FormGroup` with a `currency` and a `FormArray` of lines that '
      + 'start from the data. The third column is the rule\'s text: `price` and `quantity` are the '
      + 'line\'s, `$index` is its place, and `currency` is the form\'s. The buttons add a line and '
      + 'take one out.',
    file: 'features/forms-reactive/rows.example.ts',
    load: () => import('./features/forms-reactive/rows.example').then((m) => m.ReactiveRowsExample),
    expression: "'Line ' + ($index + 1) + ': ' + price * quantity + ' ' + currency",
    data: '{ "currency": "EUR", "lines": [{ "price": 2, "quantity": 3 }, { "price": 5, "quantity": 1 }] }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'the-rows-of-a-formarray' },
  },
  {
    path: 'features/forms-signals/registrars',
    title: 'Visible, text and disabled, and their polarity',
    summary: 'Registers rules in a Signal Forms schema with `createExpressionRules`: the expression '
      + 'by `evalVisible` on `state`, a label by `evalText` on `state` and on `zip`, State and ZIP '
      + 'for the US or Province and Postal code otherwise, and `evalDisabled` on `zip` until `state` '
      + 'is filled, with a fixed reason. The inputs are bound by Angular\'s `FormField`, and the '
      + 'list shows what the field state reads back. The button switches the country between US '
      + 'and CA and shows it. These rules differ from the README\'s block.',
    file: 'features/forms-signals/registrars.example.ts',
    load: () => import('./features/forms-signals/registrars.example').then((m) => m.RegistrarsExample),
    expression: "country === 'US' || country === 'CA'",
    data: '{ "country": "US", "state": "", "zip": "" }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'visible-text-and-disabled-and-their-polarity' },
  },
  {
    path: 'features/forms-signals/schema-function',
    title: 'Reusing a schema function',
    summary: 'Calls one schema function, which registers the expression by `evalVisible` on '
      + '`state`, once per form: for two models, from the data\'s `a` and `b`, each with its own '
      + '`createExpressionRules`. It shows each form\'s `state().hidden()`.',
    file: 'features/forms-signals/schema-function.example.ts',
    load: () => import('./features/forms-signals/schema-function.example').then((m) => m.SchemaFunctionExample),
    expression: "country === 'US'",
    data: '{ "a": { "country": "US", "state": "" }, "b": { "country": "CA", "state": "" } }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'reuse-a-schema-function-not-a-schema-value' },
  },
  {
    path: 'features/forms-signals/error-policy',
    title: 'The error policy',
    summary: 'Registers the expression by `evalText` on three fields of one Signal Forms schema: '
      + 'with the default `onError`, with a function that returns `—`, and with `\'throw\'`. The '
      + 'model\'s `customer` comes from the data. Each line shows the value as JSON, or the '
      + 'message its read threw.',
    file: 'features/forms-signals/error-policy.example.ts',
    load: () => import('./features/forms-signals/error-policy.example').then((m) => m.ErrorPolicyExample),
    expression: 'customer.name.toUpperCase()',
    data: '{ "customer": null }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'when-a-rule-fails' },
  },
  {
    path: 'features/forms-signals/template-class-style',
    title: 'Template, class and style',
    summary: 'Registers the expression box\'s text by `evalTemplate` on `name`, and two fixed rules by '
      + '`evalClass` and `evalStyle` on `unread`, with `createExpressionRules` given `styleProperties` '
      + 'of `color` and `font-weight`. The model comes from the data. A paragraph binds what '
      + '`TEMPLATE`, `CLASS` and `STYLE` read back, and the list shows each value. The button '
      + 'toggles `urgent` and shows it.',
    file: 'features/forms-signals/template-class-style.example.ts',
    load: () => import('./features/forms-signals/template-class-style.example')
      .then((m) => m.SignalsTemplateClassStyleExample),
    expression: '{{ name }} has {{ unread }} new{{#if urgent }}, one urgent{{/if}}.',
    data: '{ "name": "Ann", "unread": 3, "urgent": true }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'template-class-and-style-rules' },
  },
  {
    path: 'features/forms-signals/field-state',
    title: 'A field\'s state, and root',
    summary: 'Registers the expression by `evalText` on `email`, with `createExpressionRules` given the '
      + 'schema\'s root path as `root`, in a Signal Forms schema where `email` is required. The model '
      + 'comes from the data. The line under the input is the rule\'s text. Enter the input and leave '
      + 'it empty, and the message appears; fill it, and the message goes. The list shows the field\'s '
      + 'own `touched()` and `invalid()`.',
    file: 'features/forms-signals/field-state.example.ts',
    load: () => import('./features/forms-signals/field-state.example').then((m) => m.SignalsFieldStateExample),
    expression: "email$touched && email$invalid ? 'Enter an email address' : ''",
    data: '{ "email": "" }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'a-fields-state-and-root' },
  },
  {
    path: 'features/forms-signals/rows',
    title: 'Rules in a row',
    summary: 'Registers the expression by `evalText` on each line, inside Angular\'s `applyEach`, in a '
      + 'Signal Forms schema. The model, a `currency` and an array of lines, comes from the data. The '
      + 'third column is the rule\'s text: `price` and `quantity` are the line\'s, `$index` is its '
      + 'place, and `currency` is the form\'s. The buttons add a line and take one out.',
    file: 'features/forms-signals/rows.example.ts',
    load: () => import('./features/forms-signals/rows.example').then((m) => m.SignalsRowsExample),
    expression: "'Line ' + ($index + 1) + ': ' + price * quantity + ' ' + currency",
    data: '{ "currency": "EUR", "lines": [{ "price": 2, "quantity": 3 }, { "price": 5, "quantity": 1 }] }',
    readme: { file: 'modules/eval-forms/README.md', anchor: 'rules-in-a-row' },
  },
  {
    path: 'features/rules/quick-start',
    title: 'Compile and evaluate a rule',
    summary: 'Compiles a rule with `compileRule`, with `notify` declared as an effect, and runs it '
      + 'with `evaluateRule` against the data as its facts. It shows the result\'s `status`, and its '
      + '`calc`, `labels` and `effects` as JSON.',
    file: 'features/rules/quick-start.example.ts',
    load: () => import('./features/rules/quick-start.example').then((m) => m.RulesQuickStartExample),
    expression: null,
    data: '{ "order": { "id": 7, "status": "open", "total": 600 } }',
    readme: { file: 'modules/eval-rules/README.md', anchor: 'quick-start' },
    guide: 'guide/choose-a-package.md',
  },
  {
    path: 'features/rules/trace',
    title: 'The trace',
    summary: 'Compiles a rule with `compileRule`, runs it with `evaluateRule` against the data as its '
      + 'facts, and lists the result\'s trace, one line per entry, with its `kind` and `path`.',
    file: 'features/rules/trace.example.ts',
    load: () => import('./features/rules/trace.example').then((m) => m.RulesTraceExample),
    expression: null,
    data: '{ "order": { "express": false, "total": 40 } }',
    readme: { file: 'modules/eval-rules/README.md', anchor: 'the-trace' },
  },
  {
    path: 'features/rules/testing',
    title: 'Testing a rule',
    summary: 'Compiles a rule with `compileRule`, and runs the data as a `RuleTest` of it with '
      + '`runRuleTest`. It shows whether the test passed, and, when there is a difference, its '
      + '`path`, and its `expected` and `actual` values as JSON.',
    file: 'features/rules/testing.example.ts',
    load: () => import('./features/rules/testing.example').then((m) => m.RulesTestingExample),
    expression: null,
    data: '{ "ruleId": "discount", "given": { "facts": { "total": 50 } }, "expect": { "calc": { "discount": 10 } } }',
    readme: { file: 'modules/eval-rules/README.md', anchor: 'testing--runruletest' },
  },
  {
    path: 'features/rules/engine',
    title: 'Events and the sink',
    summary: 'Creates an engine with `createRuleEngine` and loads the README\'s two rules, `tier` and '
      + '`vip`, with `load`. It emits `order-changed` with `emit` once as it opens, and again on each '
      + 'edit of the total or the source, with `{ source }` as the payload and the order\'s `id` and '
      + '`total` as the facts. The sink applies the batch: `setField` writes a field, which the list '
      + 'shows, and `notify` adds its arguments as JSON. It shows the last report\'s `depth`, the `id` '
      + 'of each rule that ran, its `outcome`, and its `effects` as JSON.',
    file: 'features/rules/engine.example.ts',
    load: () => import('./features/rules/engine.example').then((m) => m.RulesEngineExample),
    expression: null,
    data: '{ "id": 7, "total": 600, "source": "checkout" }',
    readme: { file: 'modules/eval-rules/README.md', anchor: 'events--emit' },
  },
  {
    path: 'features/rules/workflow',
    title: 'A workflow: a sequence and a branch',
    summary: 'Creates an engine with `createRuleEngine` and loads the README\'s workflow, `checkout`, '
      + 'with `load`: a sequence of the rule `discount` and the branch `route`. It emits '
      + '`order-placed` once as it opens, and again on each edit of the total, each time for a new '
      + 'order with no discount. `route` chooses its case by the label `discount` gave, and the rule '
      + '`vip` reads the discount the sink has written and the total `discount` exported. It shows '
      + 'the order\'s discount, the notifications, and the report\'s tree: each node that ran, with a '
      + 'rule\'s outcome and effects.',
    file: 'features/rules/workflow.example.ts',
    load: () => import('./features/rules/workflow.example').then((m) => m.RulesWorkflowExample),
    expression: null,
    data: '{ "total": 600 }',
    readme: { file: 'modules/eval-rules/README.md', anchor: 'workflows' },
  },
  {
    path: 'features/rules/signals',
    title: 'Signals: an event when one changes',
    summary: 'Creates an engine with `createSignalRuleEngine`, which watches two signals, `total` and '
      + '`discount`, and loads one rule, which sets the discount from the total. The page emits '
      + '`opened` once as it opens. An edit of the total only sets the signal: the engine emits '
      + '`valueChanged`, the rule runs, and a discount that differs is a second `valueChanged`, one '
      + 'level deeper. It shows the discount, and the events since the last edit, each with its '
      + 'payload and its depth.',
    file: 'features/rules/signals.example.ts',
    load: () => import('./features/rules/signals.example').then((m) => m.RulesSignalsExample),
    expression: null,
    data: '{ "total": 600 }',
    readme: { file: 'modules/eval-rules/README.md', anchor: 'signals--createsignalruleengine' },
  },
  {
    path: 'features/rules/async-engine',
    title: 'The async engine: waits and cancellation',
    summary: 'Creates an engine with `createAsyncRuleEngine` and loads one rule, `limit`, whose '
      + 'calculation is an `await` of `score`. Both `score` and the sink\'s save are timers, set by '
      + '`scoreMs` and `saveMs` in the data. The page emits `order-changed` once as it opens, and '
      + 'again on each press of the button, with a signal that the event\'s Cancel button aborts, and '
      + 'the timeout too if the box holds one. Once saved, the sink emits `limit-saved`, for which no '
      + 'rule runs. The table has a line for each event, in the order they were emitted, with its '
      + 'depth and its state: queued, and whether its signal has aborted meanwhile; what it waits '
      + 'for; or, from its report, the `outcome`, and the name of the signal\'s reason if it was '
      + 'cancelled.',
    file: 'features/rules/async-engine.example.ts',
    load: () => import('./features/rules/async-engine.example').then((m) => m.RulesAsyncEngineExample),
    expression: null,
    data: '{ "id": "A7", "scoreMs": 1500, "saveMs": 1500 }',
    readme: { file: 'modules/eval-rules/README.md', anchor: 'the-async-engine--createasyncruleengine' },
  },
  {
    path: 'features/template/quick-start',
    title: 'Compile and render a template',
    summary: 'Compiles the README\'s Quick start template with `compileTemplate`, and renders it '
      + 'with `renderTemplate` over the data.',
    file: 'features/template/quick-start.example.ts',
    load: () => import('./features/template/quick-start.example').then((m) => m.TemplateQuickStartExample),
    expression: null,
    data: '{ "user": { "name": "Ann", "unread": 3 } }',
    readme: { file: 'modules/eval-template/README.md', anchor: 'quick-start' },
    guide: 'guide/choose-a-package.md',
  },
  {
    path: 'features/template/problems',
    title: 'Compile problems',
    summary: 'Compiles the expression box\'s text with `compileTemplate`, with the data as its '
      + 'options, and lists each problem\'s `code`, `offset` and `message`, or says there are none.',
    file: 'features/template/problems.example.ts',
    load: () => import('./features/template/problems.example').then((m) => m.TemplateProblemsExample),
    expression: '{{#if a }}x{{#else}}y{{#else}}z{{/if}} {{ toString }} {{ a, b }}',
    data: '{}',
    readme: { file: 'modules/eval-template/README.md', anchor: 'problem-codes' },
  },
  {
    path: 'features/template/error-policy',
    title: 'Render with an error policy',
    summary: 'Compiles the expression box\'s text with `compileTemplate`, and renders it over the '
      + 'data with `renderTemplate`, with an `onError` function that lists each failure\'s message '
      + 'and `onErrorPrint` set to `?`.',
    file: 'features/template/error-policy.example.ts',
    load: () => import('./features/template/error-policy.example').then((m) => m.TemplateErrorPolicyExample),
    expression: '{{ name.toUpperCase() }} has {{ count }} items.',
    data: '{ "name": "Ann", "count": 3 }',
    readme: { file: 'modules/eval-template/README.md', anchor: 'rendering--rendertemplate' },
  },
  {
    path: 'use-cases/configured-form',
    title: 'A form driven by configuration',
    summary: 'Builds a form from the field list in the data box, as it would arrive from a server: '
      + 'one control per field, a drop-down for a field with `options` and an input otherwise, and '
      + 'the list bound as the schema with `bindFieldProperties`. `options` is this form\'s own key; '
      + 'the binding reads `name`, `visible` and `text`. A field with a `visible` rule is shown '
      + 'while the rule is true, and a field is labelled by its `text` rule, or by its name when it '
      + 'has none. Choosing a country recomputes the rules that read it.',
    file: 'use-cases/configured-form.example.ts',
    load: () => import('./use-cases/configured-form.example').then((m) => m.ConfiguredFormExample),
    expression: null,
    data: `[
  { "name": "country", "text": "'Country'", "options": ["US", "CA", "GB"] },
  { "name": "state", "visible": "country === 'US'", "text": "'State'" },
  { "name": "province", "visible": "country === 'CA'", "text": "'Province'" },
  { "name": "zip", "text": "country === 'US' ? 'ZIP code' : 'Postal code'" }
]`,
    readme: { file: 'modules/eval-forms/README.md', anchor: 'the-field-schema' },
  },
  {
    path: 'use-cases/order-rules-signals',
    title: 'Rules and Signal Forms together',
    summary: 'Builds a Signal Form from the data\'s `order`. Two expressions, registered with '
      + '`createExpressionRules`, say how a field looks: the state is shown while the country is US, '
      + 'and the shipping has a text. The data\'s `rules` say what to do when a value changes: they '
      + 'run on an engine of `createSignalRuleEngine`, which watches the country and the total, and '
      + 'whose sink writes to the form\'s model. One rule sets the shipping, as the page opens and '
      + 'when the country or the total changes; the other clears the state when the country changes '
      + 'to one that is not US.',
    file: 'use-cases/order-rules-signals.example.ts',
    load: () => import('./use-cases/order-rules-signals.example').then((m) => m.OrderRulesSignalsExample),
    expression: null,
    data: ORDER_RULES,
    readme: { file: 'modules/eval-rules/README.md', anchor: 'signals--createsignalruleengine' },
    guide: 'guide/rules-and-a-form.md',
  },
  {
    path: 'use-cases/order-rules-reactive',
    title: 'Rules and Reactive Forms together',
    summary: 'Runs the order and the rules of the Signal Forms page over a `FormGroup`. The two '
      + 'expressions are a schema bound with `bindFieldProperties`. The engine of '
      + '`createSignalRuleEngine` watches the country and the total by a `toSignal` of each control\'s '
      + '`valueChanges`, and its sink calls `setValue` on the control of the shipping or of the '
      + 'state.',
    file: 'use-cases/order-rules-reactive.example.ts',
    load: () => import('./use-cases/order-rules-reactive.example').then((m) => m.OrderRulesReactiveExample),
    expression: null,
    data: ORDER_RULES,
    readme: { file: 'modules/eval-rules/README.md', anchor: 'signals--createsignalruleengine' },
    guide: 'guide/rules-and-a-form.md',
  },
  {
    path: 'use-cases/formula-fields',
    title: 'Formula fields',
    summary: 'Makes a signal with `createEvalSignal` of each formula in the data box, in order. A '
      + 'formula reads the price and quantity inputs and the formulas before it, so typing in an '
      + 'input recomputes the formulas that read it.',
    file: 'use-cases/formula-fields.example.ts',
    load: () => import('./use-cases/formula-fields.example').then((m) => m.FormulaFieldsExample),
    expression: null,
    data: JSON.stringify(
      {
        price: 25,
        quantity: 4,
        formulas: {
          subtotal: 'price * quantity',
          discount: 'subtotal >= 100 ? subtotal * 0.1 : 0',
          tax: '(subtotal - discount) * 0.13',
          total: 'subtotal - discount + tax',
        },
      },
      null,
      2
    ),
    readme: { file: 'modules/eval-signals/README.md', anchor: 'how-it-fits-together' },
  },
  {
    path: 'use-cases/row-filter',
    title: 'A filter the user writes',
    summary: 'Compiles the expression once with `CompilerService.compile`, calls it with '
      + '`simpleCall` once per row of the data, and shows the rows it is truthy for.',
    file: 'use-cases/row-filter.example.ts',
    load: () => import('./use-cases/row-filter.example').then((m) => m.RowFilterExample),
    expression: "price > 100 && category == 'books'",
    data: `[
  { "title": "Dune", "category": "books", "price": 120 },
  { "title": "Atlas", "category": "books", "price": 80 },
  { "title": "Desk lamp", "category": "home", "price": 150 },
  { "title": "Encyclopedia", "category": "books", "price": 300 },
  { "title": "Mug", "category": "home", "price": 12 }
]`,
    readme: { file: 'modules/eval-core/README.md', anchor: 'compilation--compilerservice' },
    guide: 'guide/choose-a-package.md',
  },
  {
    path: 'use-cases/check-text',
    title: 'Check text before storing it',
    summary: 'Takes a text of each kind from the data, an expression, a rule and a template, and tests '
      + 'each in two steps. The check reads the text alone, with its package\'s own call: '
      + '`findUnsupportedStatement` over what `ParserService.parse` gives, `compileRule` or '
      + '`compileTemplate`. If it finds nothing, the text is run over the data\'s `sample`, and what '
      + 'it gives is compared with `expect`. As the page opens, the expression is right. The rule '
      + 'misspells `order.total` as `order.totl`: the check finds nothing, as it does not know the '
      + 'data, and the run gives a wrong discount. The template has a tag that is not closed, which '
      + 'the check finds.',
    file: 'use-cases/check-text.example.ts',
    load: () => import('./use-cases/check-text.example').then((m) => m.CheckTextExample),
    expression: null,
    data: `{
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
}`,
    readme: { file: 'modules/eval-core/README.md', anchor: 'how-statements-differ-from-javascript' },
    guide: 'guide/check-text-before-storing.md',
  },
  {
    path: 'use-cases/survey-rule',
    title: 'A survey rule over colon-joined answers',
    summary: 'Compiles the data\'s `rule` with `compileRule` and `colonIdentifiers: true`. With '
      + 'problems, it lists each one\'s `code`, `path` and `message`; otherwise it runs the rule with '
      + '`evaluateRule`, with the data\'s `answers` as its facts, and shows the result\'s `status`, '
      + 'and its `calc` and `labels` as JSON.',
    file: 'use-cases/survey-rule.example.ts',
    load: () => import('./use-cases/survey-rule.example').then((m) => m.SurveyRuleExample),
    expression: null,
    data: `{
  "rule": {
    "id": "follow-up",
    "calculations": [{ "name": "x", "value": "Q2:12" }],
    "decisions": [{ "name": "next", "cases": [{ "if": "Q1:1 > 3 && calc.x == 1", "value": "follow-up" }, { "value": "done" }] }]
  },
  "answers": { "Q1:1": 4, "Q2:12": 1 }
}`,
    readme: { file: 'modules/eval-rules/README.md', anchor: 'problem-codes' },
  },
  {
    path: 'use-cases/survey-message',
    title: 'A survey message over colon-joined answers',
    summary: 'Compiles the data\'s `template` with `compileTemplate` and `colonIdentifiers: true`. '
      + 'With problems, it lists each one\'s `code`, `offset` and `message`; otherwise it renders '
      + 'the template with `renderTemplate` over the data\'s `answers`, and binds the result to an '
      + 'element\'s `innerHTML`.',
    file: 'use-cases/survey-message.example.ts',
    load: () => import('./use-cases/survey-message.example').then((m) => m.SurveyMessageExample),
    expression: null,
    data: `{
  "template": "Thanks, {{ name }}. {{#switch Q1:1 }}{{#case 1, 2 }}We are sorry to hear that.{{#case 4, 5 }}Glad you liked it!{{#default}}Noted.{{/switch}}",
  "answers": { "name": "<b>Ann</b>", "Q1:1": 5 }
}`,
    readme: { file: 'modules/eval-template/README.md', anchor: 'compilation--compiletemplate' },
  },
];

/** The entry a page shows, provided by its route. */
export const ENTRY = new InjectionToken<RegistryEntry>('ENTRY');

/** The entry's README section on GitHub. */
export function readmeUrl(entry: RegistryEntry): string {
  return `https://github.com/Zvenigora/ng-eval/blob/master/${entry.readme.file}#${entry.readme.anchor}`;
}

/** The entry's guide page on GitHub, or `null` for an entry with none. */
export function guideUrl(entry: RegistryEntry): string | null {
  return entry.guide === undefined ? null : `https://github.com/Zvenigora/ng-eval/blob/master/${entry.guide}`;
}
