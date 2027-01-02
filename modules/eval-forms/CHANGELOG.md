# Changelog — `@zvenigora/ng-eval-forms`

All notable changes to `@zvenigora/ng-eval-forms` are documented in this file. The other packages in this repository keep their own, listed in the [root changelog](../../CHANGELOG.md).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

### Added
- **`/signals`: a rule in a row reads the row's names.** In a rule inside Angular's `applyEach` over
  an array, `price` is the row's `price` in the model where the row has that key, then that of the
  row around it, then the model's own, and `$index` is the row's place, from 0. In every rule
  `$form.country` reads the model's own `country`, and `$form.country$touched` names that field's
  state, as `country$touched` does in a rule of no row.
  [The Phase 21 plan](../../docs/forms/phase-21-plan.md).
- **`/signals`: a rule in a row reads the states of the row's fields.** `price$touched`, and the
  four other states, are those of the row's `price` where the row has that key, and
  `$form.price$touched` that of the form's own. They are read through `root`, the root path of the
  schema. [The Phase 21 plan](../../docs/forms/phase-21-plan.md).
- **`/reactive`: rules for the rows of a `FormArray`.** `{ name: 'lines', rows: [ … ] }` in a schema
  binds the fields of `rows` once for each row, and `binding.fields['lines'].rows()`, a signal,
  holds one `RowBinding` a row, with its `fields` and its `group`. It follows rows that are added,
  taken out or moved. In a row a name is the row's control, then one of the row around it, then the
  form's, and `$index` is the row's place, from 0. `RowBinding` is a new export, and `rows` a new
  optional member of `FieldSchema` and of `FieldProperties`.
  [The Phase 21 plan](../../docs/forms/phase-21-plan.md).
- **`/reactive`: a `FormArray` is read as a value.** `bindFieldProperties` takes a group that holds
  one, and an array added or swapped in later is mirrored; 0.13.0 refuses both. A rule or a template
  reads it as an array of its rows' values, each at its row's place, the disabled ones too:
  Angular's `getRawValue()`, where the array's `value` can leave those out. `lines$touched` and the
  four other states are those of the array itself, and while it is disabled `lines$valid` is `true`
  and the others are `false`. A nested `FormGroup` in the group is still refused, by a message that
  says `is not a FormControl or a FormArray`.
  [The Phase 21 plan](../../docs/forms/phase-21-plan.md).
- **`/reactive`: `$form` reads the form's own names.** `$form.country` reads the control `country`,
  and `$form.country$touched` its state, or a mirrored control that has that whole name. A mirrored
  control named `$form` is read instead of either. In 0.13.0 the name was a key only where a control
  had it, so a rule that holds it can give another result.

### Changed
- **`/signals`: a name that a row has is the row's, and not the model's.** In 0.13.0 a rule inside
  `applyEach` reads the model's names and not the row's: where a line and the order both have a
  `price`, its `price` is the order's there, and the line's now. `$form.price` is the order's. And
  `$index`, in a row, and `$form` have a value, where 0.13.0 reads them as absent unless the model
  has a key of the name, which is still read.
- **`/signals`: a state's name in a row goes with the name.** Where a line has a `price`,
  `price$touched` in a rule inside `applyEach`, given `root`, is the state of the line's `price`. In
  0.13.0 it is that of the order's, or absent where the order has no `price`. So an `evalVisible` or
  `evalDisabled` rule on the line's `price` that names `price$valid`, which 0.13.0 accepts in both
  cases, throws when it runs: the state is that of its own field. `$form.price$valid` is the
  order's, and such a rule can name it. The error for a state that depends on the rule ends in "or
  of a field inside it", where it spoke of a rule on the whole form.
- **`createControlSource` holds a `FormArray` as every row it has**, as a rule reads it, and holds
  one that is added or swapped in later. 0.13.0 holds the array's `value`, which can lack the
  disabled rows and controls, and only for an array that was in the group at the call.

### Fixed
- **`/reactive`: a control that is added in an `effect` is mirrored**
  ([D15](../../docs/backlog-retired.md#d15)). In 0.13.0 it was not, until a later event of the form,
  and Angular's error NG0602 was reported out of band. `createControlSource`'s record had the same
  defect.
- **A `text` rule's value that cannot become a string is a failure of the rule, at both entry
  points** ([D16](../../docs/backlog-retired.md#d16)). `String` throws for such a value,
  `{ "toString": "x" }` from JSON being one, and `onError` now decides: under the default the text
  is `''`. In 0.13.0 the error was thrown by the read of the text, whatever `onError` was, and a
  function was not called.
- **`/reactive`: `invalidate()` shows an object changed in place that is the whole value of a
  `text`, `class` or `style` rule** ([D17](../../docs/backlog-retired.md#d17)), as the README says.
  In 0.13.0 `text: 'tags'` over a control that holds `['a']` stayed `'a'` after a `push('b')` and
  `invalidate()`, and is now `'a,b'`.

### Documentation
- The README has a section on rows for both entry points,
  [Rows of an array](README.md#rows-of-an-array), one on
  [the rows of a `FormArray`](README.md#the-rows-of-a-formarray), and an example for each entry
  point. The table of what the two entry points answer differently gains an array's own `touched`,
  and a field whose value is `undefined`.
- The README says that an object changed in place, and set again after another value, can go unseen
  if nothing read the control in between. It named a read of that property alone, and a read of
  another property of the binding that reads the control's value counts too.

---

## [0.13.0] - 2026-12-31

**A rule at `/signals` whose `eval.caseInsensitive` is not a boolean is refused, and the ranges of
`eval-core`, `eval-signals` and `eval-template` are raised.** A minor that changes behaviour
([A73](../../docs/backlog-retired.md#a73)). No declaration or member in 0.12.0's `.d.ts` files
changes.

### Changed
- **`/signals`: a rule whose `eval.caseInsensitive` is not a boolean, nor `undefined`, is refused**
  ([A73](../../docs/backlog-retired.md#a73)): `form()` throws when the rule registers, whatever
  `onError` is, whether the value is the factory's or the registration's. `createFieldContext`
  refuses one in its `options` too. Up to 0.12.0 a template rule refused such a value. Elsewhere one
  that is truthy turned the option on in some places and not in others: under `'false'`, a rule read
  `COUNT` as the model's `count`, and `ITEM` as `undefined` in `let item = 7; ITEM`. One that is
  falsy left it off.
- **The ranges are `>=0.17.0 <0.18.0` for `eval-core`, `>=0.11.0 <0.12.0` for `eval-signals` and
  `>=0.2.0 <0.3.0` for `eval-template`**, where they were `>=0.16.6 <0.17.0`, `>=0.10.0 <0.11.0` and
  `>=0.1.0 <0.2.0`. Over `eval-core` 0.16.6 `createFieldContext`, and a rule other than a template
  rule, would take a `caseInsensitive` that is not a boolean.
- **The error of a template rule under a case-insensitive `eval` names no version**: it ends in
  `@zvenigora/ng-eval-template renders over a case-sensitive signal context only.`, where it named
  `eval-template` 0.1.0.

---

## [0.12.0] - 2026-12-31

**A rule or a template can read a field's state, `email$touched` and four more, at both entry
points.** A minor that can change what a rule gives. In 0.11.0 such a name read as absent where
nothing held it. At `/reactive` it now answers for the control `email`, where the group has one. At
`/signals` it answers through a new option, `root`, and with no `root` reading a state throws. A
rule at `/reactive` also sees a value put back after a silent write. No peer range moves, and with
comments removed the `.d.ts` files differ from 0.11.0's by one member, `root` of
`ExpressionRuleOptions`.

### Added
- **`/reactive`: a control's state in an expression.** For a control `email` of the group, a rule or
  a template of `bindFieldProperties` reads `email$touched`, `email$dirty`, `email$valid`,
  `email$invalid` and `email$pending`, each `true` or `false`, and recomputes when an event of the
  control changes the one it read. A disabled control reads as not touched, not dirty and valid. A
  mirrored control that has the whole name, `email$touched`, is read instead of the state. In 0.11.0
  such a name was a key only where a control had it, so a rule that holds one can give another
  result. `/reactive`'s declarations do not change, and `createControlSource`'s record holds no
  state. [The Phase 7 plan](../../docs/forms/phase-7-plan.md).
- **`/signals`: a field's state in an expression, through a new option, `root`.** Given the root
  path of the schema, on the factory or on a registration,
  `createExpressionRules(model, { root: p })`, a rule or a template reads the same five names for a
  top-level field `email` of the model, as Angular's field state has them. A model key that has the
  whole name is read instead of the state. **With no `root`, reading a state throws, whatever
  `onError` is**: from `form()`, or when the name is read, as in a template. In 0.11.0 the name read
  as absent, so a schema with a rule that reads one can now throw from `form()`. An `evalVisible` or
  `evalDisabled` rule that, as it runs, reads by name the state of its own field, of a group or an
  array that holds the field or, for a rule on the whole form, of any field, throws too.
  `eval-forms` looks for no other loop: where two rules wait on each other, the form can read as
  valid, with no error. `ExpressionRuleOptions` gains `root`.
  [The Phase 7 plan](../../docs/forms/phase-7-plan.md).

### Fixed
- **`/reactive`: a rule sees a value put back after a silent write.** A rule that had read a
  control's value after a `{ emitEvent: false }` write, by `invalidate()` or for the first time, did
  not run again when an event put the earlier value back: over `'CA'`,
  `setValue('US', { emitEvent: false })`, `invalidate()` and `setValue('CA')` left it at `'US'`, and
  now it reads `'CA'`. So does a `computed` over `createControlSource`'s record.
  [D14](../../docs/backlog-retired.md#d14).

### Documentation
- The README has a section on a field's state at each entry point, with what differs between the
  two. It says that Angular's own directives can change a state at `/reactive` with no event, when
  they are set up.
- The README says that at `/reactive` an object changed in place and set again can go unseen, as it
  could in 0.11.0, and that `invalidate()` shows it.

---

## [0.11.0] - 2026-12-29

**A rule's assignment refused because its target's name is on `eval-core`'s blocklist throws under
every error policy, and the floors are `eval-core` 0.16.6 and `eval-signals` 0.10.0.** A minor that
changes behaviour, at `/reactive` and at `/signals` ([A67](../../docs/backlog-retired.md#a67)): the
read throws that refusal, where the policy handled it. No declaration or member in 0.10.0's `.d.ts`
files changes but for documentation comments.

### Changed
- **A rule's assignment refused by its target's name throws under every error policy**, at
  `/reactive` and at `/signals`. Where `eval-core` refuses an assignment or an update because its
  target's name is on its blocklist of dangerous names, as for `address.constructor = 'x'`, the read
  now throws its `BlockedWriteError` whatever `onError` is, as it does a `SignalContextWriteError`,
  and so does a `template` whose macro makes the write. `applyErrorPolicy` rethrows the class. Up to
  0.10.0 the policy routed it, so the default rendered a blank, or printed `onErrorPrint` at a
  template, and a function was called with it. A bare name that `guardIdentifiers` refuses,
  `constructor = 'x'`, still throws when the rule is registered. A refused read,
  `address.constructor`, still goes through the policy. [A67](../../docs/backlog-retired.md#a67).
- **The `eval-core` floor is 0.16.6**, the first release that exports `BlockedWriteError`:
  `>=0.16.6 <0.17.0`, where it was `>=0.16.2 <0.17.0`.
- **The `eval-signals` range is `>=0.10.0 <0.11.0`**, where it was `>=0.9.0 <0.10.0`. At
  `/reactive`, `visible`, `text`, `class` and `style` are signals `eval-signals` makes, and its
  0.9.0 still routes that error through `onError`.

### Documentation
- **The README links the [guide](../../guide/README.md), and no longer links the backlog or a
  plan.** The guide starts from a task and states no contract: the README stays the reference.

---

## [0.10.0] - 2026-12-13

**The `template`, `class` and `style` properties, at `/reactive` and at `/signals`.** A minor
([the Phase 18 plan](../../docs/forms/phase-18-plan.md)): no declaration or member in 0.9.0's
`.d.ts` files is removed or changed but for documentation comments, and the declarations added are
the coercions and `FieldTemplateOptions` at the root; `FieldSchema`'s and `FieldProperties`' new
keys and `bindFieldProperties`' new options at `/reactive`; and at `/signals`, `ExpressionRules`'
and `ExpressionRuleOptions`' new members and the keys `CLASS`, `STYLE` and `TEMPLATE`.
`ExpressionRules` is a returned shape: a consumer who implements it, rather than reading it from
`createExpressionRules`, has more to implement. The package now needs `@zvenigora/ng-eval-template`,
a new required peer, and `@zvenigora/ng-eval-core` 0.16.2 or later, which `eval-template` 0.1.0
requires; the `eval-signals` range is unchanged.

### Added
- **`toClassList(value)` and `toStyleMap(value, allowed)`**, exported from the package's root.
  `toClassList` gives a `readonly string[]` of class names, each once, in the order it first
  appears: from a string, split on HTML's ASCII whitespace (TAB, LF, FF, CR and space); from an
  array of strings, each element split the same way; from an object that is neither an array nor a
  function, its own enumerable string keys whose values are truthy, each split the same way. Empty
  names are dropped, and any other value, a function and an array holding anything but strings
  among them, gives `[]`. `toStyleMap` gives, from an object that is neither an array nor a
  function, its own enumerable string keys that `allowed` holds, matched exactly, with a string
  value as it is and a number as `String(value)`; a key holding any other value is dropped. Any
  other value, a function and an array among them, gives `{}`, and so does an `allowed` that is
  absent, empty or not an array. Neither throws.
- **`/reactive`: the `class` and `style` properties.** `FieldSchema` gains `class` and `style`,
  expressions checked at bind as `visible` is, and `FieldProperties` gains `class`, an
  `EvalSignal<readonly string[]>` coerced by `toClassList`, and `style`, an
  `EvalSignal<Readonly<Record<string, string>>>` coerced by `toStyleMap`. `bindFieldProperties`' new
  option `styleProperties` lists the names a `style` map may hold, and is read once, at bind: a
  value other than `undefined` that is not an array, or an entry that is not a string, throws there,
  and without it every `style` property is `{}`. A rule's error is handled as `visible`'s is, and a
  value of the wrong shape is coerced, never passed to `onError`. A `computed` that reads `class` or
  `style` does not run again when the new value equals the last one: a list compared element by
  element, in order, and a map key by key, in any order.
- **`/reactive`: the `template` property.** `FieldSchema` gains `template`, a template text of
  `@zvenigora/ng-eval-template`'s, compiled once, at bind, and `FieldProperties` gains `template`,
  an `EvalSignal<string>` that renders it over the field's context and recomputes when a value a
  macro read changes; its `dependencies` is an empty set. `bindFieldProperties`' new option
  `template` holds the compile options and `onErrorPrint`, typed by the root's new
  `FieldTemplateOptions`: `contextReadOnly`, `caseInsensitive` and `colonIdentifiers` are the
  package's, and any of them set throws at bind. A template reads colon-joined names when the rules
  do, under `eval-core`'s `provideColonIdentifiers()`. A text that is not a string, or that does
  not compile, throws at bind, the message listing each problem. Under the default `onError` a
  failed macro prints `onErrorPrint` and the rest renders; under `'throw'` the read throws; a
  function is called with each error the policy handles, and `onErrorPrint` is printed, not what it
  returns. An assignment the field's context refuses throws `SignalContextWriteError` from the read
  under every policy, and reaches no function; a write `eval-core` refuses first, such as one to a
  name on its blocklist, is handled by the policy like any other failure.
  [A67](../../docs/backlog.md#a67).
- **`/signals`: `evalClass` and `evalStyle`.** Two registrars write `metadata(path, CLASS, …)` and
  `metadata(path, STYLE, …)`, the rule's value coerced by `toClassList` and by `toStyleMap`;
  `CLASS` and `STYLE` are new exported keys, read back as `field().metadata(CLASS)?.()`. A
  `computed` reading either does not run again when the new value equals the last one — a list
  compared element by element, in order, and a map key by key, in any order — on a field and on
  each item of an array field. `ExpressionRuleOptions` gains `styleProperties`: the factory's is
  read when the factory is created, and a registration's when `evalStyle` registers, replacing the
  factory's; absent at both, every map is `{}`; anything but an array of strings throws there,
  when the factory is created or when `evalStyle` registers, and no other registrar reads it. The
  coercion runs outside the policy, so a value of the wrong shape reaches no
  `onError`; as at `evalText`, a `SignalContextWriteError` leaves the read past a function
  `onError`.
- **`/signals`: `evalTemplate`.** A registrar writes `metadata(path, TEMPLATE, …)`: a template
  text of `@zvenigora/ng-eval-template`'s, compiled once per registration, when `form()` runs the
  schema body, and rendered over the rule's context, so it renders again when a value a macro read
  changes; `TEMPLATE` is a new exported key, read back as `field().metadata(TEMPLATE)?.()`. A text
  that is not a string, or that does not compile, throws at registration, the message listing each
  problem. `ExpressionRuleOptions` gains `template`, the compile options and `onErrorPrint`, typed
  by `FieldTemplateOptions` as at `/reactive`: `contextReadOnly`, `caseInsensitive` and
  `colonIdentifiers` are the package's, and any of them set throws. The factory's is read when the
  factory is created, and a registration's when `evalTemplate` registers, replacing the factory's
  whole; no other registrar reads it. A template reads colon-joined names when the rule's resolved
  `colonIdentifiers` is on. A resolved `eval.caseInsensitive` other than `undefined` or `false`
  throws when `evalTemplate` registers: `eval-template` 0.1.0 renders over a case-sensitive context
  only. [E13](../../docs/backlog.md#e13). Under the default `onError` a failed macro prints
  `onErrorPrint` and the rest renders; under `'throw'` the read throws; a function is called with
  each error the policy handles, and `onErrorPrint` is printed, not what it returns. An assignment
  the rule's context refuses throws `SignalContextWriteError` from the read under every policy, and
  reaches no function; a write `eval-core` refuses first, such as one to a name on its blocklist,
  is handled by the policy like any other failure.

### Changed
- **Peer dependencies: `@zvenigora/ng-eval-template` `>=0.1.0 <0.2.0`, new and required, and
  `@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0`**, where it was `>=0.16.0 <0.17.0`: `eval-template`
  0.1.0 requires `eval-core` 0.16.2 or later.

### Fixed
- **Documentation: what the write refusal covers.** The README's "Not caught" named a method you
  wrote and a regex's `lastIndex`: it now says only the rule's own writes and calls are asked
  about, and that a write by any other route is not.
  [A64](../../docs/backlog.md#a64). No code changes.
- **Documentation: not every refused write is a `SignalContextWriteError`.** The README said an
  assignment throws `SignalContextWriteError` in every mode. `eval-core` may refuse a write
  itself first, with its own error, which the policy routes like any other: under the default the
  field renders a blank. The README and the JSDoc of `ExpressionErrorPolicy` and
  `applyErrorPolicy` now say so. [A67](../../docs/backlog.md#a67). No code changes.

---

## [0.9.0] - 2026-11-08

**A getter that throws reaches a rule's error policy at `/reactive`, and both `@zvenigora` floors
rise.** A breaking minor ([A55](../../docs/backlog-retired.md#a55); the
[A48 plan](../../docs/a48/plan.md)): no symbol of this package changes shape, and **no shipped code
of it changes**, so its three `.d.ts` files are byte-identical to 0.8.0's. What changes is the
behaviour it forwards from `@zvenigora/ng-eval-core` 0.16.0. Both entry points evaluate a rule with
that release, over a signal context from `eval-signals`. That release's other changes to a member
read reach a rule's reads as well, the `caseInsensitive` ones at `/signals` only, since `/reactive`
takes no evaluation options; its CHANGELOG lists them. Its changes to a member write do not reach a
rule: the signal context's write guard refuses a member write to any object the evaluation did not
create first, as before, with a `SignalContextWriteError`, so neither
[A50](../../docs/backlog-retired.md#a50)'s write through `this` nor
[A51](../../docs/backlog-retired.md#a51)'s refusal of a write to an `EvalScope` is seen.

### Breaking
- **A getter that throws reaches a rule's error policy.** At `/reactive`, over a control whose value
  is an object with an inherited getter `t` that throws, a `text` rule `user.t` rendered `''` under
  every policy, so `onError: 'throw'` threw nothing and a function policy never saw the error. Under
  `'throw'` it now throws the getter's error, and a function policy receives it and gives its
  result; the default policy still renders `''`.
- **Both `@zvenigora` floors raised.** `@zvenigora/ng-eval-core`: `>=0.15.0 <0.16.0` →
  `>=0.16.0 <0.17.0`. `@zvenigora/ng-eval-signals`: `>=0.8.0 <0.9.0` → `>=0.9.0 <0.10.0`. **The
  floors rise rather than only the ceilings**: the behaviour above exists only in `eval-core` 0.16.0,
  and `eval-signals` below 0.9.0 requires `eval-core` below 0.16.0, so it cannot sit beside this
  release. The README's Install and Versions quote both.

---

## [0.8.0] - 2026-10-31

**A rule holding a statement `eval-core` does not evaluate is refused at registration, and both
`@zvenigora` floors rise.** A breaking minor ([D13](../../docs/backlog-retired.md#d13); the
[A24 plan](../../docs/a24/plan.md)): no symbol of this package changes shape. Its core `.d.ts`
differs from 0.7.1's in `guardIdentifiers`' JSDoc and its `/reactive` `.d.ts` in
`bindFieldProperties`' `@param schema`, documentation only; its `/signals` `.d.ts` is
byte-identical. `guardIdentifiers` calls `@zvenigora/ng-eval-core` 0.15.0's new
`findUnsupportedStatement`, so this release needs it. Both entry points evaluate a rule with
that release, so its changes reach a rule too, an `await` and a tagged template among them; its
CHANGELOG lists them.

### Breaking
- **A rule holding a statement `eval-core` does not evaluate is refused at registration, wherever
  the statement sits, at both entry points** ([D13](../../docs/backlog-retired.md#d13)) —
  `guardIdentifiers` asks `eval-core`'s `findUnsupportedStatement`, new in `eval-core` 0.15.0,
  before it checks identifiers, in place of its own look at the rule's top-level statements for a
  label. Up to 0.7.1 only a top-level label was refused. A label inside a block or inside a function
  the rule defines, and every other such statement, a `while` or a `switch`, registered: it threw
  each time evaluation reached it, a blank under the default `onError`, and in an untaken branch or
  a function never called it threw nothing, so such a rule evaluated normally. Each now throws at
  `bindFieldProperties` and from `form()`: a rule whose refused statement sat in code that never
  ran, and which rendered a value, now fails to bind. A label keeps its message, which names the label and each entry point's switch. Any
  other statement's names the rule and the statement's type, and quotes `eval-core`'s message:
  `Expression 'while (false) {}': it holds a WhileStatement, which eval-core does not evaluate
  (Unsupported statement type: WhileStatement). A rule is refused for it wherever it sits, in a
  function or branch that may never run too.` This reverses the
  [Phase 9 plan](../../docs/colon-identifiers/phase-9-plan.md)'s § 3.8, which left a label in a
  function body alone. No symbol changes shape.

### Changed
- `guardIdentifiers`' JSDoc, `bindFieldProperties`' `@param schema` and the README say what is
  refused: every statement `eval-core` does not evaluate, anywhere in the rule, not only a top-level
  label. `evaluateRule`'s comment, internal to `/signals`, says an arrow function's body runs
  `eval-core`'s `walkWithoutResult`, not `evaluate()`, as it has since `eval-core` 0.15.0.
  Documentation only.
- **Both `@zvenigora` floors raised.** `@zvenigora/ng-eval-core`: `>=0.14.0 <0.15.0` →
  `>=0.15.0 <0.16.0`. `@zvenigora/ng-eval-signals`: `>=0.7.0 <0.8.0` → `>=0.8.0 <0.9.0`. **The
  floors rise rather than only the ceilings**: `findUnsupportedStatement` exists only in `eval-core`
  0.15.0, and `eval-signals` below 0.8.0 requires `eval-core` below 0.15.0, so it cannot sit beside
  this release. The README's Install and Versions quote both.

---

## [0.7.1] - 2026-10-29

### Changed
- **The README's Development section names both shared sections whose blocks the `/reactive` spec
  executes**, Coercion and When a rule fails; it named Coercion only. It also names every block no
  case executes, where it named the template and manifest blocks only. Documentation only.
- **The README is ordered by entry point**, with a contents list: the package's sections, then the
  ones both adapters share, then `/reactive`, then `/signals`. Every heading keeps its text, so
  every link into it still resolves. Two passages about `/reactive` alone moved out of the shared
  sections, When a rule fails says where each adapter throws a rule that does not parse, and two
  facts stated on both adapters' sides are stated once. Documentation only.

---

## [0.7.0] - 2026-10-26

**Both `@zvenigora` floors rise, and a rule is recomputed for the keys it reads.** A breaking minor:
no symbol of this package changes shape, and **no shipped code of it changes**, so all three
`.d.ts` files are byte-identical to 0.6.1's. What changes is the behaviour it forwards from
`@zvenigora/ng-eval-core` 0.14.0, which evaluates an assignment's target as JavaScript does
([A45](../../docs/backlog-retired.md#a45) part 2, [A44](../../docs/backlog-retired.md#a44),
[A52](../../docs/backlog-retired.md#a52)).

### Breaking
- **A case-sensitive rule that only assigns to a key is not recomputed when that key changes.**
  `count = 5`, as a `/reactive` `visible` or `text` rule over a control `count`, was recomputed
  when `count` changed, and now is not. On `/signals` the same rule ran again after `count`
  changed, and now does not. Under `caseInsensitive`, which only `/signals` takes, it still does,
  since resolving the write's key reads `count` ([A49](../../docs/backlog-retired.md#a49)), so the change is
  case-sensitive only. Such a rule throws `SignalContextWriteError` on every run, in every mode.
  Where the rule spells its key as the data does, the error is unchanged: its class, `kind`, `key`,
  and the `expression` and message each entry point gives it; a case-variant member key under
  `caseInsensitive` is the second entry under Fixed. A rule that reads the key it writes,
  `count += 5` or `x++`, is recomputed as before, and `/reactive`'s `dependencies` stay empty, since
  `bindFieldProperties` turns no tracking on. No case in this package's suite changed for it.

### Fixed
- **Under `caseInsensitive`, a model key holding `null` reads as `null` on `/signals`**, where it
  read as `undefined`: over `{ nul: null }`, `evalVisible(p.city, 'nul === null')` shows the field
  where it hid it, and `evalText(p.city, 'nul + 1')` gives `'1'` where it gave `'NaN'`. This change
  is `caseInsensitive` only, so it does not reach `/reactive`, which takes no evaluator options.
- **Under `caseInsensitive`, a member write spelled differently from its target names the key the
  target holds, on `/signals`**: over `{ user: { name: 'a' } }`, `user.NAME = "Bob"`,
  `user.NAME += "x"` and `user.NAME++` throw `SignalContextWriteError` with `key` `name` and a
  message naming `'name'`, where up to 0.6.1 both named `NAME`, the key as the rule spelled it
  (A44). Case-sensitive, the key is as written, and `/reactive` takes no evaluator options.

### Changed
- **The README's three recompute sentences say "reads"**: the quick start's "the expression reads
  `country`", Reactivity's "a control it reads", and Signal Forms' "a rule that reads
  `country`", where each said the rule *named* the key. A rule that only assigns to a key names it
  without reading it. No code change.
- **Both `@zvenigora` floors raised.** `@zvenigora/ng-eval-core`: `>=0.13.0 <0.14.0` →
  `>=0.14.0 <0.15.0`. `@zvenigora/ng-eval-signals`: `>=0.6.0 <0.7.0` → `>=0.7.0 <0.8.0`.
  **The floors rise rather than only the ceilings**: the entries above describe behaviour that
  exists only with `eval-core` 0.14.0, and `eval-signals` below 0.7.0 requires `eval-core` below
  0.14.0, so it cannot sit beside this release.

---

## [0.6.1] - 2026-10-22

### Changed
- **The README opens with Install, Sibling packages and Security**, as `eval-core`'s does, and
  Install quotes each peer range verbatim. A case checks every quoted range against the manifest.
  Expression syntax and the evaluator's options are documented in `eval-core`'s README, which
  this one now points to in place of the repository README. "When *not* to use this library" no
  longer calls the evaluator sandboxed: it is not a sandbox, as the new Security section says.
  No code change.

---

## [0.6.0] - 2026-10-20

**Both `@zvenigora` floors rise, and a rule's `this` no longer reaches the evaluation context.** A
breaking minor: no symbol of this package changes shape, and **no shipped code of it changes** —
only the specs named below — so all three `.d.ts` files are byte-identical to 0.5.0's. What changes
is the behaviour it forwards from `@zvenigora/ng-eval-core` 0.13.0, which closes a route that
reached a dangerous function through the context ([A39](../../docs/backlog-retired.md#a39),
[A42](../../docs/backlog-retired.md#a42)). That release does not close every route; `SECURITY.md`'s
[documented limits](../../SECURITY.md#documented-limits) state the ones that stay open in every
version.

### Breaking
- **A rule cannot reach its evaluation context through `this`.** `eval-core` 0.13.0 evaluates
  `this` only as the object of a member access — `this.k`, `this["k"]`, `this.fn()`, which resolve
  against the context as before — and throws anywhere else, so a rule using `this` as a value, an
  argument or an operand now fails where it used to yield the context. A function the context
  holds is also called with a guarded view of the context rather than the context itself. Both
  apply at **both** entry points, `/reactive` and `/signals`, since both evaluate through
  `eval-core`. No rule shape this package documents uses either route.
- **The assertions it changes**: three, all test-only, made in `eval-core` 0.13.0's own work and
  carried here — one in `reactive/src/lib/field-schema.spec.ts` and two in
  `signals/src/lib/rules.spec.ts`, one `it.each` over `caseInsensitive`. Each reached a rule's
  `EvalContext` by evaluating `this`
  outside a member access, to read the lookups composed onto it
  ([D5](../../docs/backlog-retired.md#d5)). Each now takes that context where it is built, with a
  spy on its defining module, and keeps its `lookups` assertion. This package's suite is
  otherwise unchanged, 375 cases.

### Changed
- **Both `@zvenigora` floors raised.** `@zvenigora/ng-eval-core`: `>=0.12.0 <0.13.0` →
  `>=0.13.0 <0.14.0`. `@zvenigora/ng-eval-signals`: `>=0.5.1 <0.6.0` → `>=0.6.0 <0.7.0`.
  **The floors rise rather than only the ceilings** for two reasons: the entry above describes
  behaviour that exists only with `eval-core` 0.13.0, and a fresh install of this release must not
  be able to resolve an `eval-core` the advisory for A39 lists as affected. `eval-signals` below
  0.6.0 requires `eval-core` below 0.13.0, so it cannot sit beside this release either.

---

## [0.5.0] - 2026-10-14

**Colon-joined names at both entry points, and a rule that parses as a label refused — Phase 9
([plan](../../docs/colon-identifiers/phase-9-plan.md)).** A breaking minor: a schema holding a rule
that parses as a top-level labeled statement, which rendered blank, now fails to bind at
`/reactive` and to register at `/signals`, as [D2](../../docs/backlog-retired.md#d2)'s refusal did
in 0.3.0. The `.d.ts` differs from 0.4.1 by `/signals`' `ExpressionRuleOptions.colonIdentifiers`
and documentation comments. The `eval-core` floor rises to 0.12.0, which adds the option this
release passes it, and the `eval-signals` floor to 0.5.1, the first that can sit beside it.

### Breaking
- **A rule that parses as a labeled statement is refused at registration, at both entry points**
  — `guardIdentifiers` checks the rule's top-level statements before its identifiers. Such a rule
  never evaluated: `eval-core` throws `Unsupported statement type` for every label, so under the
  default `onError` the field rendered blank, with nothing reported. It is what a rule starting
  with a colon-joined name parses as when `colonIdentifiers` is off — `Q1:1 == 1` is the label
  `Q1` over `1 == 1` — so the message names the rule, the label and each entry point's switch.
  A label inside a function the rule defines, or inside a block, is not refused; the other
  statements `eval-core` does not evaluate are [D13](../../docs/backlog-retired.md#d13).

### Added
- **`/signals`: `ExpressionRuleOptions.colonIdentifiers`**, on the factory and per registration,
  resolved like the other keys: registration wins, per key. It parses the rule with
  `eval-core`'s `colonIdentifiers`, so a colon-joined name such as `Q1:1:3` reads the model's
  `'Q1:1:3'` key.
- **`/reactive` follows `eval-core`'s `provideColonIdentifiers()`** in the application's root
  providers, with nothing passed to `bindFieldProperties`: it checks and compiles every rule
  through the root `ParserService`, which the provider configures.

### Changed
- `applyErrorPolicy`'s JSDoc cites `createEvalSignal`'s re-throw of `SignalContextWriteError` by
  where it is, the `catch` in its `compute`, rather than by a line of `eval-signal.ts` that had
  moved ([F18](../../docs/backlog-retired.md#f18)). Documentation only.
- **`/reactive`'s bind-time check parses a rule through `ParserService`**, with the options its
  compile uses, rather than with the exported `parse`. It reads the tree that is compiled, so
  `guardIdentifiers` runs on every rule that compiles: under the provider, the exported `parse`
  would fail on a rule holding a colon-joined name that the compile reads, and the check would be
  skipped for it ([phase 9 plan](../../docs/colon-identifiers/phase-9-plan.md) § 1.2 finding 11).
  Without the provider the tree is the one the exported `parse` gives. `bindFieldProperties`
  resolves its injector's services before it checks the schema, so an error resolving them now
  precedes the schema's: a caller with no `injector`, outside an injection context, sees NG0203
  even when its schema is invalid, and one passing a destroyed injector NG0205, where each saw
  the schema's error.
- **Peer ranges raised.** `@zvenigora/ng-eval-core`: `>=0.11.0 <0.12.0` → `>=0.12.0 <0.13.0`.
  `/signals`' `colonIdentifiers` hands `eval-core`'s parser an option 0.11 would ignore, and an
  option that does nothing should not be installable. `@zvenigora/ng-eval-signals`:
  `>=0.4.0 <0.6.0` → `>=0.5.1 <0.6.0`, because `eval-signals` below 0.5.1 requires `eval-core`
  below 0.12.0, so it cannot sit beside this release. The `peerDependencies` block quoted in the
  README shows the new ranges.
- `bindFieldProperties`' `@param schema` JSDoc names the expression checks it has made since
  0.3.0 and omitted: a rule `guardIdentifiers` refuses — an identifier naming an
  `Object.prototype` member, and since this release a top-level label — throws at the bind.
  Documentation only.

---

## [0.4.1] - 2026-10-10

Released because `eval-signals` 0.5.0 falls outside 0.4.0's declared peer range. No code in this
package changes.

### Changed
- **Peer range widened.** `@zvenigora/ng-eval-signals`: `>=0.4.0 <0.5.0` → `>=0.4.0 <0.6.0`. The
  lower bound is unchanged, and so are the other peers. The `peerDependencies` block quoted in
  the README shows the new range.

---

## [0.4.0] - 2026-10-07

**A rule's call of a built-in method that would write into the form's data is refused, by
consequence of `eval-signals` 0.4.0 — [C4](../../docs/backlog-retired.md#c4).** A breaking minor
with no code change in this package. Of the three `.d.ts` files, `/reactive`'s and `/signals`'
are byte-identical to 0.3.1's, and the core entry point's differs in one documentation comment,
`guardIdentifiers`'s, which no longer says that `constructor` resolves off the prototype. The
peer ranges move to the versions that refuse the call.

### Breaking
- **A rule's call of a built-in method that would write into the form's data throws
  `SignalContextWriteError`**, with `kind` `'method'`, in every mode, at both entry points — by
  consequence of `eval-signals` 0.4.0 ([C4](../../docs/backlog-retired.md#c4)). `tags.push('x')`
  over a control's value or the `/signals` model pushed into the array Angular holds, from inside
  a derivation; so did `sort`, `splice`, `Map#set`, a `Date`'s setters and, where the context
  supplies `Object`, `Object.assign`, called directly or through `call`, `apply` or `bind`
  ([C5](../../docs/backlog-retired.md#c5)). Like a member write, it bypasses `onError`. On a copy
  the rule made the call still works: `[...tags].sort()`. The README's "When a rule fails" says
  so, and what is still not caught: a method you wrote, and `lastIndex` on a regex you supplied.

### Changed
- **Peer ranges**: `@zvenigora/ng-eval-core` `>=0.11.0 <0.12.0`, from `>=0.10.0 <0.11.0`, and
  `@zvenigora/ng-eval-signals` `>=0.4.0 <0.5.0`, from `>=0.3.0 <0.4.0`.

### Security
- **The `eval-core` floor, 0.11.0, brings its fix for [B6](../../docs/backlog-retired.md#b6) to
  rule evaluation**: a rule no longer resolves a name on `eval-core`'s prototype-pollution
  blocklist against its context. `guardIdentifiers` already refused such an identifier at
  registration; `this.constructor`, which it does not check, now throws too, where it was truthy.

---

## [0.3.1] - 2026-10-04

**Two fixes in how a rule's context is built, [D5](../../docs/backlog-retired.md#d5) and
[D3](../../docs/backlog-retired.md#d3), and a worked example for `/signals`.** A patch: no exported
symbol changes shape, and the `.d.ts` files differ from 0.3.0's in three documentation comments
only, on `bindFieldProperties`, `ExpressionRuleOptions.eval` and `createExpressionRules`. The peer
ranges are unchanged.

### Fixed
- **eval-forms, both entry points, no dead resolvers ahead of the live one.** A rule's context
  carried lookups over empty records, which could never answer and ran ahead of the one that does
  on every identifier: two at `/signals` and one at `/reactive`. They are removed, so each
  identifier makes one resolver call, where `/signals` made three and `/reactive` two. Under
  `caseInsensitive` the removed `/signals` lookups also allocated an `Object.keys({})` per read. No
  answer changes. [D5](../../docs/backlog-retired.md#d5).
- **eval-forms `/signals`, a per-registration `caseInsensitive` reaches every lever.** Set on one
  registration, it corrected that rule's *property* names and left its *identifier* keys on the
  factory's setting, so `Country + address.NAME` over `{ country: 'US', address: { name: 'HQ' } }`
  read `'undefinedHQ'`. The rule's context is now built from the registration's resolved options,
  and the factory's memo holds one entry per key and casing rule, so the expression reads `'USHQ'`
  and two registrations naming one key under different settings each resolve it under their own.
  A registration's `eval: {}` now turns a factory's `caseInsensitive` off for that rule. The
  README section "`caseInsensitive` is in practice a factory option" is now "`caseInsensitive` per
  registration". [D3](../../docs/backlog-retired.md#d3).

### Added
- **The README's `/signals` section links a worked example**,
  [`docs/forms/worked-example-signals.md`](../../docs/forms/worked-example-signals.md): the
  `/reactive` example's checkout form under Signal Forms, every block of it executed by the suite.
  [D11](../../docs/backlog-retired.md#d11).

---

## [0.3.0] - 2026-10-04

**A rule may write into what it created, and not into the form's data — by consequence of
`eval-signals` 0.3.0 ([C1](../../docs/backlog-retired.md#c1)) — and `/reactive` refuses a
prototype-shadowed identifier, as `/signals` does ([D2](../../docs/backlog-retired.md#d2)).** A
breaking minor: a rule that wrote a member of a control's value or of the `/signals` model now
throws, a `/reactive` rule naming a member of `Object.prototype` now throws at bind time, a
control added later under such a name, or added or swapped in as a nested group or `FormArray`,
is refused rather than mirrored ([D1](../../docs/backlog-retired.md#d1)), and both peer floors
rise.

### Breaking
- **A member write into the form's data throws `SignalContextWriteError`**, in every mode, in
  both adapters. `address.city = "x"` over a control holding `{ city: 'Rome' }` (`/reactive`), or
  over the `/signals` model, wrote into the very object Angular holds; it now throws with `kind`
  `'member'`, and nothing is written. `/reactive` raises it through `createEvalSignal`'s bypass,
  and `/signals` through `applyErrorPolicy`, which rethrows it under any policy. A rule writing
  into what it created — `let o = {}; o.a = 1` — is unaffected.
- **Peer ranges:** `@zvenigora/ng-eval-core` `>=0.3.0 <0.10.0` → `>=0.10.0 <0.11.0`, and
  `@zvenigora/ng-eval-signals` `>=0.1.0 <0.3.0` → `>=0.3.0 <0.4.0`. The `eval-core` floor matches
  `eval-signals`' new one. The README's `peerDependencies` block shows the new ranges.
- **`/reactive` refuses an expression that names a member of `Object.prototype`** as an
  identifier — [D2](../../docs/backlog-retired.md#d2). `bindFieldProperties` now walks every
  `visible` and `text` expression in the validation pass that checks field and control names,
  and throws `Expression '…': identifier 'constructor' is a member of Object.prototype …`, the
  message `/signals` already gave. Up to 0.2.7, `visible: 'constructor'` bound cleanly and
  rendered a field with no data: the identifier read the prototype's function, which is truthy.
  The check's bounds are `/signals`' — a member expression such as `user.constructor` is not
  checked, and a name the expression binds itself, as an arrow parameter or a `let`, is
  refused. No refused expression ever produced a value from your data. One that *reads* such a
  name read the prototype's function, because a field or a control carrying the name was
  already refused. One that *binds* such a name bound at `bindFieldProperties` but threw on
  every evaluation — `eval-core` refuses to bind those names — which the default `onError`
  rendered as a blank. What changes for both is that the schema now fails at bind time instead;
  for the second kind, rename the binding. `/signals` refuses these bindings at registration
  too, since the guard is shared — including one never read, such as `[1].map(valueOf => 1)`,
  `let toString = 1; 2` or `(({ valueOf }) => 1)({})`, which used to register there and then
  throw on every evaluation; and an assignment to such a name, `toString = 1`, now throws the
  guard's `Error` at registration or bind time at both entry points, where it threw
  `SignalContextWriteError` (`kind` `'key'`) on evaluation.
- **A control added after `bindFieldProperties` under a name off `Object.prototype` is refused**
  — [D1](../../docs/backlog-retired.md#d1). Up to 0.2.7 the mirror took it in unchecked, though
  no expression could read it. Now it is not mirrored, and the mirror reports it with the
  construction-time message, `Control 'constructor' is a member of Object.prototype …`, once.
  `addControl` still returns normally: the mirror runs in a `group.events` subscriber, so rxjs
  reports the error from a timer, after the rest of that change has been mirrored — to
  `config.onUnhandledError` when one is set, otherwise rethrown from the timer, where the host's
  global error handling receives it (rxjs 7.8.2's `reportUnhandledError`). Later changes are
  mirrored as before. A nested `FormGroup` or a `FormArray` added or swapped in later is refused
  the same way, with construction's `Control '…' is not a FormControl …` message, where it used
  to be mirrored as its aggregate value. A key `setControl` swaps one into stops being mirrored,
  until a `FormControl` is swapped back.

### Added
- **`guardIdentifiers(expression, node)`**, at the core entry point: the identifier guard both
  adapters now call, moved out of `/signals`, where it was module-private.

### Known limitation
- **A mutating method is not caught** — [C4](../../docs/backlog-retired.md#c4): `tags.push('x')` in a
  rule still mutates the value. Documented in the README, under "When a rule fails".

---

## [0.2.7] - 2026-10-03

Released because `eval-core` 0.9.0 falls outside 0.2.6's declared peer range. No code in this
package changes.

### Changed
- **Peer range widened.** `@zvenigora/ng-eval-core`: `>=0.3.0 <0.9.0` → `>=0.3.0 <0.10.0`. The
  lower bound is unchanged. `@zvenigora/ng-eval-signals` stays `>=0.1.0 <0.3.0`, which already
  admits 0.2.1. The `peerDependencies` block quoted in the README shows the new range.
- **With `eval-core` 0.9.0, a rule expression that reads `constructor`, `__proto__`,
  `prototype` or one of the four accessor definers off a string, number or boolean is refused
  by `eval-core`**, as a member read off an object already was. Nothing in this package reads
  one of those names off a primitive, so its own behaviour is unchanged, and the README's bound
  — a member expression is `eval-core`'s guard's business — still describes it.

---

## [0.2.6] - 2026-10-02

Released because `eval-core` 0.8.0 and `eval-signals` 0.2.0 both fall outside 0.2.5's declared
peer ranges. No code in this package changes.

### Changed
- **Peer ranges widened.** `@zvenigora/ng-eval-core`: `>=0.3.0 <0.8.0` → `>=0.3.0 <0.9.0`.
  `@zvenigora/ng-eval-signals`: `^0.1.0` → `>=0.1.0 <0.3.0`, since on a `0.x` version `^0.1.0`
  stops short of 0.2.0. Both lower bounds are unchanged. The `peerDependencies` block quoted in
  the README shows the new ranges.
- **With `eval-core` 0.8.0 and `eval-signals` 0.2.0, a write error under `caseInsensitive` names
  the key.** It named `'undefined'`. Through `createFieldContext`, a field-half key is named as
  the field source spells it (`NAME = 1` over `{ name }` → `'name'`); a form-half key as the
  expression wrote it (`COUNTRY = 1` → `'COUNTRY'`), because the form half is resolved by a
  borrowed lookup rather than by the field context's own source. A `/signals` rule names the key
  as written. `applyErrorPolicy` rethrows the error as before; only `key` and the message differ.
  `/reactive` builds its field contexts case-sensitively and is unaffected.
  Measured on eval-core 0.7.0 / eval-signals 0.1.4: both keys named 'undefined'.
  [A4](../../docs/backlog-retired.md#a4), [C3](../../docs/backlog-retired.md#c3).

---

## [0.2.5] - 2026-10-01

Released because `eval-core` 0.7.0 falls outside 0.2.4's declared peer range. No exported symbol
changes, and the `.d.ts` files are byte-identical to 0.2.4's.

### Changed
- **Peer range widened** to admit `@zvenigora/ng-eval-core` 0.7.0:
  `>=0.3.0 <0.7.0` → `>=0.3.0 <0.8.0`. The lower bound is unchanged, so 0.3.0 to 0.6.1 remain
  supported. The `peerDependencies` block quoted in the README shows the new range. The
  `"@zvenigora/ng-eval-signals": "^0.1.0"` range is unchanged: it already admits 0.1.4.
- **With `eval-core` 0.7.0, a write nested inside a call is rethrown by `applyErrorPolicy`, in
  every mode.** `[1].map(x => (country = 'CA'))` now reaches it as `SignalContextWriteError`,
  like a direct assignment, where it arrived as a plain `Error` and was routed by the policy —
  under the default `'undefined'`, a blank field with nothing in the console. `/reactive` gets the
  same through `createEvalSignal`'s own bypass. The README's "When a rule fails" no longer
  describes this as the guarantee's one boundary, and says the boundary returns with an
  `eval-core` older than 0.7.0. [A6](../../docs/backlog-retired.md#a6).
- **`LICENSE` ships in the package** for the first time.

---

## [0.2.4] - 2026-09-30

**Two `/signals` fixes that bring its model lookup into line with `createSignalContext`,
[D6](../../docs/backlog-retired.md#d6) and [D4](../../docs/backlog-retired.md#d4).** A patch: no
exported symbol changes, and the `.d.ts` files are byte-identical to 0.2.3's. `/reactive` and the
shared core entry point are unchanged. The peer ranges are unchanged, and
`>=0.3.0 <0.7.0` already admits `eval-core` 0.6.1.

### Fixed
- **eval-forms `/signals`, number keys**: `this[42]` against a model holding `"42"` resolved
  `undefined`, where `/reactive` and `createSignalContext` resolve the value. A number key now
  resolves as its string spelling, through the same memo entry as `this["42"]`, with or without
  `caseInsensitive`. A symbol key still resolves `undefined`.
  [D6](../../docs/backlog-retired.md#d6).
- **eval-forms `/signals`, a top-level key holding a signal**: `{ ready: signal(false) }`
  resolved `ready` to the signal function itself, which is truthy whatever it holds, where
  `createSignalContext` resolves it to `false`. The value is now called, as upstream does, and a
  rule naming `ready` re-runs when that signal changes. A plain function value is still returned
  uncalled. The README's note on the nested-signal diagnostic now separates this top-level case
  from the nested one, which is unchanged. [D4](../../docs/backlog-retired.md#d4).

### Changed
- **Built with Angular 22.1.** Unlike `eval-core`, this package's `.d.ts` carries no `ɵprov`
  declaration, so the upgrade changes none of its types.
- **`CHANGELOG.md` now ships in the package**, beside `README.md`. Its links into the repository's
  `docs/` resolve on GitHub, not on npm.

---

## [0.2.3] - 2026-09-26

Released because `eval-core` 0.6.0 falls outside 0.2.2's declared peer range, so installing it
beside 0.2.2 raises a peer-dependency conflict. The range is the whole of the release.

### Changed

- **Peer range widened** to admit `@zvenigora/ng-eval-core` 0.6.0:
  `>=0.3.0 <0.6.0` → `>=0.3.0 <0.7.0`. Manifest only — no code, no exported symbol and no
  behaviour of this package changes, and all three entry points (`@zvenigora/ng-eval-forms`,
  `/reactive`, `/signals`) are untouched. The lower bound is unchanged, so 0.3.0 to 0.5.0 remain
  supported. The `peerDependencies` block quoted in the README now shows the new range. It had
  shown `>=0.3.0 <0.5.0` since 0.2.1, because 0.2.2 widened the manifest and not the README.

The `"@zvenigora/ng-eval-signals": "^0.1.0"` range is unchanged: it already admits 0.1.3.

---

## [0.2.2] - 2026-09-17

### Changed

- **Peer range widened** to admit `@zvenigora/ng-eval-core` 0.5.0:
  `>=0.3.0 <0.5.0` → `>=0.3.0 <0.6.0`. Manifest only — no code, no exported symbol and no
  behaviour of this package changes. The lower bound is unchanged, so 0.3.0 and 0.4.0 remain
  supported.

---

## [0.2.1] - 2026-09-16

### Changed

- **Peer range widened** to admit `@zvenigora/ng-eval-core` 0.4.0:
  `"@zvenigora/ng-eval-core": "^0.3.0"` → `">=0.3.0 <0.5.0"`, for the reason given under
  `eval-signals` 0.1.1. **0.3.0 remains supported.**

The `"@zvenigora/ng-eval-signals": "^0.1.0"` range is **unchanged** and needs no change: `^0.1.0`
resolves to `>=0.1.0 <0.2.0`, which already admits `eval-signals` 0.1.1.

Nothing else changed — no source file, no export, no behaviour, and all three entry points
(`@zvenigora/ng-eval-forms`, `/reactive`, `/signals`) are untouched. `/signals` still requires
Angular 22; `/reactive` still works from Angular 19. The depth-mark unwind in `evaluateRule` is
retained, for the same two reasons given under `eval-signals` 0.1.1.

---

## [0.2.0] - 2026-09-06

Phase 6 of the [roadmap](../../ROADMAP.md): a third entry point, `@zvenigora/ng-eval-forms/signals`, driving Angular [Signal Forms](https://angular.dev/guide/forms/signals) field properties from **string** expressions resolved at runtime — the same proposition as `/reactive`, against Angular's schema-and-model API rather than `FormGroup`. Design, measurements and the questions it settles are in `docs/forms/phase-6-plan.md`; consumer documentation in the [package README](README.md). **`/signals` requires Angular 22 or later.** `/reactive` is unchanged and the shared core changes only additively — one new export, `applyErrorPolicy`, called out below; both still work from Angular 19.

**Two things in this release reach a consumer who never imports `/signals`**, and they are named first because everything else lands behind an entry point that has no consumers yet — a reader skimming for "does this affect me" would otherwise reasonably conclude the released surface was untouched. They are the `peerDependencies` addition and `applyErrorPolicy`, both below.

### Added
- **⚠️ `acorn-walk ^8.3.0` in `peerDependencies`** — a manifest change to a published package, and the first of the two things that reach an existing consumer. **It imposes no new install**: a consumer of this package already peer-depends on `@zvenigora/ng-eval-core`, whose own peers include `acorn-walk ^8.3.0`, so npm 7+ has already placed it, and a strict consumer who satisfied `eval-core`'s peers by hand needs nothing further. It is declared because `/signals` imports `acorn-walk`'s `simple` directly, and an undeclared import resolves today by accident of hoisting and would not resolve at all under pnpm's isolated layout. `acorn` itself is deliberately **not** declared: this package imports no `acorn` symbol, and `acorn-walk` depends on it directly, so an `acorn` peer would be surface with no caller.
- **⚠️ `applyErrorPolicy(run, policy?)`** (core, at the primary entry point) — the second, and the only new export on the already-released surface. Runs `run` under an `ExpressionErrorPolicy` and **rethrows a `SignalContextWriteError` whatever the policy says**, because an expression that assigns is statically illegal on every recompute with every dataset and swallowing it under the default policy hands you a silent blank for a bug in the rule itself. It lives in the core rather than in `/signals` so that `/reactive`'s eventual version cannot drift from it and the two end up disagreeing about the one error that must never be swallowed. Deferred from 0.1.0's release notes as "a matching helper deferred to the `/signals` phase, which is its only caller" — it is still that caller's only use, but it is a permanent addition to a package at 0.1.0 and is called out as one.
- **`createExpressionRules(model, options?)`** (`/signals`): the primary API. A **factory**, not free functions, because Angular's `LogicFn` cannot recover the source — a rule on `p.city` evaluating `country === "US"` has no route to `country` from inside the callback, so the model must be closed over at registration. Returns `evalVisible`, `evalText` and `evalDisabled`, called from inside a `schema()` body beside Angular's own rules.
- **`disabled`, which `/reactive` does not ship.** Under Reactive Forms it means calling `control.disable()` — a write back into the form, an emission on `valueChanges` that re-enters a rule naming its own field, and a value removed from the parent aggregate. Under Signal Forms it is a schema rule over derived state and none of the three exists. `evalDisabled` takes a **static** `reason?: string`, never expression-derived: Angular's `when` returns `boolean | string` and a truthy string is *both* "disabled" and "the reason", so forwarding an expression's value raw would disable a field on the string `'false'` **with the reason `"false"`**.
- **`TEXT`** (`/signals`): the metadata key `evalText` writes through and `field().metadata(TEXT)` reads back. `text` has no dedicated Signal Forms primitive the way `hidden` and `disabled` do, so it is Angular's own `metadata` mechanism rather than a second one beside it.
- **`ExpressionRules` / `ExpressionRuleOptions`** (`/signals`): the three registrars' shape, and `{ eval?, onError? }` accepted at the factory and per registration, **registration winning per key** with no deep merge.
- **Prototype-shadowed identifiers are rejected at registration** (`/signals`). An expression naming an own property of `Object.prototype` — `constructor`, `toString`, `valueOf` and the nine others — throws, naming the expression and the identifier. Without it the identifier resolves off the prototype to a *function*, a function is truthy, and `evalVisible` renders precisely the field that has no data with nothing logged. The subject is the **expression**, not the field name: `/signals`' paths are compile-time tokens and the library never sees a name it could validate, which is the mirror image of `/reactive`'s construction-time name check.

### Notes
- **⚠️ `/reactive` and `/signals` now disagree about one authored string, deliberately.** `visible: "constructor"` throws under `/signals` and, under `/reactive`, binds cleanly and renders a data-less field — `/reactive` validates field and control *names*, never expressions. Closing the gap would make an expression that registers today start throwing, which is a breaking change to a released entry point, so it is logged as a question for a later major in [`ROADMAP.md`](../../ROADMAP.md) and is **not** decided here. Documented in the README from **both** sections, because the reader who does not know is the one reading `/reactive`'s.
- **Limitations at `/signals`, all documented in the README**: a schema **value** shared across models silently renders form B against form A's data, so the supported reuse shape is a schema *function* of the rules, called per form; `caseInsensitive` is in practice a **factory** option, since a per-registration value reaches the walk but not the factory's key memo or its context, and one expression then obeys two casing rules; the nested-signal diagnostic from `@zvenigora/ng-eval-signals` does not reach this entry point at all; the form's key set is not enumerable from upstream, deliberately; the identifier guard over-rejects a name an expression *binds* itself, deliberately; and the `SignalContextWriteError` bypass does **not** survive a call frame, so an assignment nested inside a call is routed by `onError` like any other failure and appears as a blank field.
- **There is no `destroy()` at `/signals`, and nothing to call one on.** No `EvalSignal` is created and nothing registers with a `DestroyRef`: Angular owns the field tree's lifetime and the rules die with the schema. This is the one place the two adapters differ in obligation rather than in API.
- **`readme-examples.spec.ts` now exists under both adapters**, executing this release's documented `/signals` examples as well as `/reactive`'s. It still runs the code rather than reading the markdown, and template and manifest blocks remain uncovered.
- Nothing was added to `@zvenigora/ng-eval-core` or `@zvenigora/ng-eval-signals`; both are consumed at their published surfaces.

---

## [0.1.0] - 2026-08-20

Phase 4 of the [roadmap](../../ROADMAP.md): the first release of `@zvenigora/ng-eval-forms`, which drives Angular form field properties from **string** expressions resolved at runtime — for schemas served by an API, authored in a form-builder UI, or versioned separately from the application. Design and rationale in `docs/forms/phase-4-plan.md`; consumer documentation in the [package README](README.md), with a [worked example](../../docs/forms/worked-example.md). Requires `@angular/core >=19`, `@angular/forms >=19`, `rxjs ^7.8`, `@zvenigora/ng-eval-core ^0.3.0` and `@zvenigora/ng-eval-signals ^0.1.0`.

**If your conditions are known at compile time and you are on Angular 22, use Angular's own Signal Forms schema instead.** This library exists for the cases where the rule is not knowable when the application is compiled; the README says so first, before the API.

### Added
- **Two entry points, both shipped from one package.** `@zvenigora/ng-eval-forms` is the shared core and imports nothing from `@angular/core` or `@angular/forms`; `@zvenigora/ng-eval-forms/reactive` is the Angular Reactive Forms adapter. A `/signals` entry point for Signal Forms is designed (plan § 9) and not built — placing `/reactive` at the primary entry point now would have made adding it a breaking move of every symbol.
- **`bindFieldProperties(schema, group, options)`** (`/reactive`): the primary API. Validates the schema, mirrors the `FormGroup`, and returns a `FormBinding` — one `EvalSignal` per rule, recomputing when a control the rule actually *named* changes. `options.injector` is **required**: every signal it creates is built with an explicit injector and therefore takes no `DestroyRef` registration of its own, so an optional one would silently vary when teardown runs.
- **`FieldSchema`** (`/reactive`): `{ name, visible?, text? }`, and deliberately not a schema *language*. A field need not name a control.
- **`FormBinding`** (`/reactive`): `{ fields: Record<string, FieldProperties>; destroy(): void }`. One `destroy()` releases every property signal and both halves of the mirror; it is idempotent, and a `DestroyRef` registration on the caller's injector is the net under it rather than a substitute for calling it.
- **`FieldProperties`** (`/reactive`): `{ visible?: EvalSignal<boolean>; text?: EvalSignal<string> }` — `EvalSignal` rather than `Signal`, because both extra members are reachable API here: `invalidate()` is the documented hatch for a `{ emitEvent: false }` write and for a control-set change, and `destroy()` is what teardown counts.
- **`createControlSource(group, options)`** (`/reactive`): the mirror on its own, for callers composing contexts by hand. One subscription **per control, never to the group** — a disabled control is excluded from its parent's aggregate value and there is no `rawValueChanges`, so a group-backed mirror would lose a field the moment anything disabled it. The returned record holds live values behind accessors and must be passed by reference; `{ ...source }` flattens it and silently freezes every property built over the copy.
- **`createFieldContext(formSource, fieldSource, options?)`** (core): composes one `EvalContext` per field from a form-wide and a field-local source, as two live lookups rather than a joined record — so a key added to either source after construction resolves, with nothing to keep in sync.
- **`toVisible` / `toText`** (core): the two coercions. `visible` is JavaScript truthiness, so the string `'false'` is **visible**; `text` is `String(value)` with `null` and `undefined` mapping to `''`, so `0` stringifies to `'0'` rather than blanking.
- **`ExpressionErrorPolicy`** (core): `'throw' | 'undefined' | ((error) => unknown)`. **The default is `'undefined'` — the opposite of `eval-signals`' default**, because the expression's author may be an end user rather than the developer, and the right response to a bad rule is a field that does not render. A matching `applyErrorPolicy` helper is deferred to the `/signals` phase, which is its only caller.
- **Construction-time schema validation.** A duplicate field name, a non-string rule, a name that is a member of `Object.prototype`, and a control that is not a `FormControl` all throw from `bindFieldProperties`. The prototype check is the one no other layer can make: `FormGroup` accepts a control named `constructor`, and an expression naming it reads the prototype's value — a function, which is truthy — so `visible` would render precisely the field that has no data, with no error anywhere.

### Changed
- **⚠️ `bindFieldProperties` returns `FormBinding`, not a bare `Record<string, FieldProperties>`.** The only shape change to an exported symbol in this release, and it is called out rather than folded into "adds the `/reactive` adapter" — nothing has been published, so no released shape breaks, but the entry exists so the change is found by reading. `destroy()` is nested under `fields` rather than written onto the record because the record's keys are *field names*, `destroy` is a legal one, and those names arrive from a server: a flat shape would put a silent collision between the consumer's data and this library's API in the one case where the consumer controls the names least.

### Notes
- **Limitations, all documented in the README**: a `{ emitEvent: false }` write freezes a property until `invalidate()` (the observable is the only signal there is); the *key set* is not reactive, so `addControl` / `removeControl` needs one `invalidate()` on the rules that name the affected key; those same methods called with `{ emitEvent: false }` suppress `group.events` and have **no** hatch; an empty `FormControl` is indistinguishable from an absent key; and the binding must be constructed outside a reactive context, since `toSignal` opens with `assertNotInReactiveContext`.
- **Deferred deliberately**: `disabled` (it writes back into the form, it emits on `valueChanges` so a rule naming its own field re-enters its own input, and it removes the value from the parent aggregate); `required` and validators; form-state keys (`touched` / `dirty` / `valid`); `FormArray` and nested `FormGroup`, which are rejected at bind time rather than left to misbehave.
- **`peerDependencies` are per package, not per entry point**, so the manifest declares one range at the floor. `/reactive` works from Angular 19; when `/signals` ships it will need Angular 22, and an older consumer importing it gets `Cannot find module '@angular/forms/signals'` from Angular's own `exports` map. Narrowing the manifest to `>=22` would add no diagnostic and would break every Reactive Forms consumer on 19–21.
- **`readme-examples.spec.ts` executes the runnable examples** in the README and the worked example, so a documented example that stops working fails the suite. Template and manifest blocks are not covered, and it is narrower than the documented-symbol drift gate the roadmap still defers: it runs the code, it does not read the markdown.
- Nothing was added to `@zvenigora/ng-eval-core` or `@zvenigora/ng-eval-signals`; both are consumed at their published surfaces.
