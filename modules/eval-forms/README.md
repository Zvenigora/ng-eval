# @zvenigora/ng-eval-forms

Angular form field properties — `visible`, `text`, `template`, `class` and `style`, plus
`disabled` at the `/signals` entry point — driven by **string** expressions resolved at
runtime.

```ts
{ name: 'state', visible: "country === 'US'" }
```

That rule is a string. It can be fetched from an API, typed into a form-builder UI by an
administrator, or stored in a database and versioned separately from your application —
because nothing about it is compiled in.

The [demo site](https://zvenigora.github.io/ng-eval/) runs examples of this package in the browser,
each page with a link to the README section that documents it.

The [guide](https://github.com/zvenigora/ng-eval/blob/master/guide/README.md)
starts from a task, such as choosing a package or using two together.

**Contents**, by entry point — the package's own sections, then what both adapters share, then
each adapter's:

- **The package**
  - [Install](#install)
  - [Sibling packages](#sibling-packages)
  - [Security](#security)
  - [When *not* to use this library](#when-not-to-use-this-library)
  - [Entry points](#entry-points)
  - [Versions](#versions)
  - [What is not here](#what-is-not-here) and [Development](#development), at the end of the file
- **Shared by both adapters**
  - [How it fits together](#how-it-fits-together)
  - [Coercion](#coercion)
    - [Class names](#class-names)
    - [Style maps](#style-maps)
  - [When a rule fails](#when-a-rule-fails)
    - [At a template](#at-a-template)
  - [The `template` option](#the-template-option)
  - [Rows of an array](#rows-of-an-array)
- **`/reactive`**
  - [Quick start — Reactive Forms (`/reactive`)](#quick-start--reactive-forms-reactive)
  - [The field schema](#the-field-schema)
    - [It is validated when you bind](#it-is-validated-when-you-bind)
    - [Expressions are validated too](#expressions-are-validated-too)
  - [Template, class and style](#template-class-and-style)
  - [The rows of a `FormArray`](#the-rows-of-a-formarray)
  - [What an expression can name](#what-an-expression-can-name)
    - [A field's state](#a-fields-state)
    - [An empty control reads as absent](#an-empty-control-reads-as-absent)
    - [Colon-joined names](#colon-joined-names)
  - [Reactivity, and its limits](#reactivity-and-its-limits)
    - [`{ emitEvent: false }` freezes a value](#-emitevent-false--freezes-a-value)
    - [The key **set** is not reactive](#the-key-set-is-not-reactive)
  - [Lifetime](#lifetime)
    - [Constructed, not computed](#constructed-not-computed)
- **`/signals`**
  - [Signal Forms — `/signals`](#signal-forms--signals)
    - [A field's state, and `root`](#a-fields-state-and-root)
    - [Rules in a row](#rules-in-a-row)
    - [Visible, text and disabled, and their polarity](#visible-text-and-disabled-and-their-polarity)
    - [Template, class and style rules](#template-class-and-style-rules)
    - [Lifetime — there is nothing to destroy](#lifetime--there-is-nothing-to-destroy)
    - [Reuse a schema *function*, not a schema *value*](#reuse-a-schema-function-not-a-schema-value)
    - [Prototype-shadowed identifiers are rejected](#prototype-shadowed-identifiers-are-rejected)
    - [`caseInsensitive` per registration](#caseinsensitive-per-registration)
    - [Colon-joined names, per factory or registration](#colon-joined-names-per-factory-or-registration)
    - [Two things that are not available here](#two-things-that-are-not-available-here)

## Install

```sh
npm install @zvenigora/ng-eval-forms @zvenigora/ng-eval-signals @zvenigora/ng-eval-template @zvenigora/ng-eval-core
```

Peer dependencies: `@angular/core >=19.0.0`, `@angular/forms >=19.0.0`, `rxjs ^7.8.0`,
`acorn-walk ^8.3.0`, `@zvenigora/ng-eval-core >=0.17.0 <0.18.0`,
`@zvenigora/ng-eval-signals >=0.11.0 <0.12.0` and `@zvenigora/ng-eval-template >=0.2.0 <0.3.0`.
[Versions](#versions) gives the manifest, the reasons for its Angular, `eval-core`, `eval-signals`,
`eval-template` and `acorn-walk` entries, and why it cannot say that `/signals` requires
Angular 22.

## Sibling packages

- [`@zvenigora/ng-eval-core`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-core#readme)
  — the expression evaluator. Expression syntax and the evaluator's own options are documented in
  its README.
- [`@zvenigora/ng-eval-signals`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-signals#readme)
  — an expression over a context of signals as an Angular `Signal`. Reactivity and the
  `EvalSignal` type are documented in its README.
- [`@zvenigora/ng-eval-template`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-template#readme)
  — text with macros, each macro an `eval-core` expression. `/reactive` compiles and renders a
  field's template with it, and `/signals` a template rule's.
- [`@zvenigora/ng-eval-rules`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-rules#readme)
  — rules for `eval-core` expressions: a rule compiled once and evaluated to a result.

The sources for each are in the [@zvenigora/ng-eval](https://github.com/zvenigora/ng-eval)
repository. This file documents the forms library.

## Security

**ng-eval is not a sandbox.** A rule reaches whatever its evaluation context holds, and every
function in that context runs with the host's privileges — which matters most here, where the rule
is a string that may come from an API, a database or an administrator.
[`SECURITY.md`](https://github.com/zvenigora/ng-eval/blob/master/SECURITY.md) covers the threat
model, the protections the code has, and their
[documented limits](https://github.com/zvenigora/ng-eval/blob/master/SECURITY.md#documented-limits)
— read it before registering a rule you did not write. It also records
[reviewed external advisories](https://github.com/zvenigora/ng-eval/blob/master/SECURITY.md#reviewed-external-advisories)
— advisories raised against related projects and whether this library shares the defect.

## When *not* to use this library

Angular 22 ships [Signal Forms](https://angular.dev/guide/forms/signals), whose schema
already expresses conditional `disabled`, `hidden`, `readonly`, `required` and arbitrary
per-field metadata. Every one of those rules is a `LogicFn` — a TypeScript closure,
compiled into your bundle.

**If your conditions are known at compile time and you are on Angular 22, use Signal
Forms' schema and not this library.** It will be faster, fully typed, and one dependency
lighter.

What this library adds is the one thing a closure cannot be: **a condition that is a
string, resolved at runtime.** That covers form definitions served by an API, rules
authored by an end user, and rules versioned independently of the application release.
Against the obvious alternative for those cases — `new Function(…)` — it brings what
`@zvenigora/ng-eval-core` already is: an evaluator with no `eval`, so it runs under a strict
CSP, with prototype-pollution blocking, dependency introspection and case-insensitive
resolution. It is not a sandbox: see [Security](#security).

## Entry points

| Import | Contains | Requires |
| :--- | :--- | :--- |
| `@zvenigora/ng-eval-forms` | The shared core — context composition and the coercion and error-policy rules every adapter uses. Imports nothing from `@angular/core` or `@angular/forms`. | — |
| `@zvenigora/ng-eval-forms/reactive` | The Angular **Reactive Forms** adapter — `FormGroup` / `FormControl`. `visible`, `text`, `template`, `class` and `style`. | Angular 19+ |
| `@zvenigora/ng-eval-forms/signals` | The Angular **[Signal Forms](https://angular.dev/guide/forms/signals)** adapter — `schema()` / `form()`. `visible`, `text`, `template`, `class`, `style` and `disabled`. | **Angular 22+** |

**Pick the adapter that matches the forms API you already use.** The two are independent, and
neither imports the other. An expression over a form's values means the same thing at both. One that
names a field's state, such as `email$touched`, needs the `root` option at `/signals`, and can
answer differently there, for a hidden field among others ([A field's state](#a-fields-state)).

## Versions

`peerDependencies` are declared per **package**, not per entry point, so the manifest holds one
set of ranges covering both adapters:

```json
"peerDependencies": {
  "@angular/core": ">=19.0.0",
  "@angular/forms": ">=19.0.0",
  "rxjs": "^7.8.0",
  "acorn-walk": "^8.3.0",
  "@zvenigora/ng-eval-core": ">=0.17.0 <0.18.0",
  "@zvenigora/ng-eval-signals": ">=0.11.0 <0.12.0",
  "@zvenigora/ng-eval-template": ">=0.2.0 <0.3.0"
}
```

**The Angular range is at the floor, and the floor is `/reactive`'s.** `/signals` requires
**Angular 22 or later** — that is when `@angular/forms/signals` ships — and the manifest cannot
say so: narrowing it to `>=22.0.0` would break every Reactive Forms consumer on 19–21 to add a
diagnostic for an entry point they do not import. An older consumer importing `/signals` gets
`Cannot find module '@angular/forms/signals'` from Angular's own `exports` map rather than
anything this library declares.

**The `eval-core` floor is 0.17.0, for its refusal of a `caseInsensitive` that is not a boolean**,
which `createFieldContext` meets, and a rule at `/signals` when it registers, but for a template
rule, which has a check of its own: see
[`caseInsensitive` per registration](#caseinsensitive-per-registration). **The `eval-signals` floor,
0.11.0, and the `eval-template` floor, 0.2.0, are there for the same release**: `eval-signals`
0.10.0 and `eval-template` 0.1.0 require `eval-core` below 0.17.0, so neither can be installed
beside it. From 0.11.0 to 0.12.0 the floors were 0.16.6 and 0.10.0, for `eval-core`'s
`BlockedWriteError`, which this package matches and no earlier `eval-core` exports: see
[When a rule fails](#when-a-rule-fails); and at `/reactive`, where a field's `visible`, `text`,
`class` and `style` are signals `eval-signals` makes, `eval-signals` 0.10.0 is the first release
that throws that error whatever the policy. In this package's 0.10.0 the `eval-core` floor was
0.16.2, `eval-template`'s own: `eval-template` 0.1.0 requires `eval-core` 0.16.2 or later. In 0.9.0
it was 0.16.0, for that release of `eval-core`, in which a member read lets a getter's throw reach a
rule's error policy: at `/reactive` a `text` rule `user.t`, over an inherited getter `t` that
throws, throws under `'throw'` and hands a function policy its error, where it rendered `''` under
every policy. In both the `eval-signals` floor was 0.9.0, for that same release, 0.16.0, and that
reason was transitive: every earlier `eval-signals` requires `eval-core` below 0.16.0, so none could
be installed beside it. In 0.8.0 the floors were 0.15.0 and 0.8.0, for that release's
`findUnsupportedStatement`, which `guardIdentifiers` asks for a statement `eval-core` does not
evaluate anywhere in a rule, and which no earlier one exports. From 0.7.0 to 0.7.1 the floors were
0.14.0 and 0.7.0, for the release that evaluates an assignment's target as JavaScript does: a
case-sensitive rule that only assigns to a key no longer reads it, so it is not recomputed when that
key changes. From 0.6.0 to 0.6.1 they were 0.13.0 and 0.6.0, for the release that closed a route by
which a rule reached its evaluation context through `this`. In 0.5.0 they were 0.12.0 and 0.5.1 —
the first set directly by `/signals`' `colonIdentifiers` option, which 0.11 would have ignored, and
the second transitively, as in 0.9.0. `eval-core` 0.17.0 and `eval-signals` 0.11.0 keep what each of
these releases brought.

**`eval-template` is a required peer, for the `template` property**: `/reactive` compiles and
renders a field's template with it, and `/signals` a template rule's. Its range stops below
0.3.0, as the `eval-core` and `eval-signals` ranges stop below their next minor.

**`acorn-walk` is new in 0.2.0 and imposes no new install.** Both adapters walk the parsed
expression with it, through the shared `guardIdentifiers` — `/signals` since 0.2.0, `/reactive`
since 0.3.0. A consumer of this package already peer-depends on
`@zvenigora/ng-eval-core`, whose own manifest declares `acorn-walk` as a peer as well, so npm 7+
has already placed it; it is declared here because importing it undeclared resolves today by accident of
hoisting and would not resolve at all under pnpm's isolated layout. `acorn` itself is
deliberately **not** declared — this package imports no `acorn` symbol, and `acorn-walk`
depends on it directly.

## How it fits together

| Symbol | Entry point | What it is |
| :--- | :--- | :--- |
| `bindFieldProperties(schema, group, options)` | `/reactive` | The primary API. Validates the schema, mirrors the group, returns a `FormBinding`. |
| `FormBinding` | `/reactive` | `{ fields: Record<string, FieldProperties>; destroy(): void }`. |
| `FieldSchema` | `/reactive` | `{ name, visible?, text?, template?, class?, style?, rows? }` — one field's rules, and those of its rows. |
| `FieldProperties` | `/reactive` | `{ visible?: EvalSignal<boolean>; text?: EvalSignal<string>; template?: EvalSignal<string>; class?: EvalSignal<readonly string[]>; style?: EvalSignal<Readonly<Record<string, string>>>; rows?: Signal<readonly RowBinding[]> }`. Each optional, because the schema's rules are. |
| `RowBinding` | `/reactive` | `{ fields: Record<string, FieldProperties>; group: FormGroup }` — one row of a `FormArray`, an entry of `rows()`. |
| `createControlSource(group, options)` | `/reactive` | The mirror of the controls' values on its own, for callers composing contexts by hand. It holds no control's state. |
| `createFieldContext(formSource, fieldSource, options?)` | core | Composes one `EvalContext` out of a form-wide and a field-local source. |
| `toVisible(value)` / `toText(value)` / `toClassList(value)` / `toStyleMap(value, allowed)` | core | The coercions, exported so an adapter or a test can apply the same rule — see [Coercion](#coercion). |
| `FieldTemplateOptions` | core | The type of the `template` option at both entry points — see [The `template` option](#the-template-option). |
| `ExpressionErrorPolicy` | core | `'throw' \| 'undefined' \| ((error) => unknown)`. |
| `applyErrorPolicy(run, policy?)` | core | Runs `run` under a policy, **new in 0.2.0**. Rethrows a `SignalContextWriteError`, or `eval-core`'s `BlockedWriteError`, whatever the policy says — see [When a rule fails](#when-a-rule-fails). Exported so an adapter applies the rule rather than reimplementing it. |
| `guardIdentifiers(expression, node)` | core | Throws if a parsed expression names a member of `Object.prototype` as an identifier, **new in 0.3.0**, or holds a statement `eval-core` does not evaluate anywhere in it — a label at the top level since 0.5.0, and anywhere, with every other such statement, **since 0.8.0** — see [Colon-joined names](#colon-joined-names). Both adapters call it before compiling — see [Prototype-shadowed identifiers are rejected](#prototype-shadowed-identifiers-are-rejected). Exported for the same reason as `applyErrorPolicy`. |
| `createExpressionRules(model, options?)` | `/signals` | The primary API. Binds one model signal and returns `evalVisible` / `evalText` / `evalTemplate` / `evalClass` / `evalStyle` / `evalDisabled`. |
| `ExpressionRules` | `/signals` | The registrars, each `(path, expression, options?) => void`, `evalTemplate`'s second argument a template text. |
| `ExpressionRuleOptions` | `/signals` | `{ eval?: EvalOptions; onError?: ExpressionErrorPolicy; colonIdentifiers?: boolean; styleProperties?: readonly string[] }`, `template`, the options a template rule is compiled and rendered with, and `root`, the path a field's state is read through, accepted by the factory and per registration. |
| `TEXT` | `/signals` | The metadata key `evalText` writes through and `field().metadata(TEXT)` reads back. |
| `TEMPLATE` / `CLASS` / `STYLE` | `/signals` | The metadata keys `evalTemplate`, `evalClass` and `evalStyle` write through, read back the same way — see [Template, class and style rules](#template-class-and-style-rules). |

`FieldProperties` members but `rows` are `EvalSignal`, not plain `Signal`, and both extra members
matter here: `invalidate()` is the escape hatch described under
[Reactivity](#reactivity-and-its-limits), and `destroy()` is what
[Lifetime](#lifetime) counts.

## Coercion

`visible` is **JavaScript truthiness, and nothing cleverer**:

```ts
toVisible(undefined);   // => false — an empty or missing field is not visible
toVisible(0);           // => false
toVisible('false');     // => true  — a non-empty string
```

That third line is the one to know about, and it is the one a form-builder UI storing every
value as a string will hit. It is truthiness rather than parsing: a coercion that read
`'false'` as false would then owe an answer for `'no'`, `'0'` and `'off'`, and JavaScript
has one for none of them. Write `visible: "flag === 'true'"` if that is what you mean.

`text` is `String(value)`, with `null` and `undefined` mapping to `''`:

```ts
toText(null);        // => ''    — never the literal text "null"
toText(undefined);   // => ''
toText(0);           // => '0'   — not ''
toText(false);       // => 'false'
```

Every *other* falsy value stringifies normally. Mapping all falsy values to `''` is the
obvious way to write this rule wrongly, and it blanks a field whose value is legitimately
zero.

Where `String(value)` throws, `toText` does: a `TypeError` for `Object.create(null)`, and for
`{ "toString": "x" }` from JSON. In a `text` rule that is a failure of the rule, and `onError`
decides: see [When a rule fails](#when-a-rule-fails).

### Class names

`class` is a list of class names, each once, in the order it first appears, by `toClassList`:

```ts
toClassList('btn  btn-primary');                 // => ['btn', 'btn-primary']
toClassList(['btn', 'btn wide']);                // => ['btn', 'wide']
toClassList({ btn: true, hidden: 0, 'a b': 1 }); // => ['btn', 'a', 'b']
toClassList('a\u00a0b');                         // => ['a\u00a0b'] — one name
toClassList(['btn', 1]);                         // => []
toClassList(['a', , 'b']);                       // => [] — a hole reads as undefined
toClassList(null);                               // => []
```

A string is split on HTML's ASCII whitespace, which is TAB, LF, FF, CR and space, and empty names
are dropped; any other character, a no-break space or a vertical tab among them, is part of a name.
An array of strings has each element split the same way, and an array holding anything but strings
gives `[]` for the whole value. An array is read by iterating it, so a hole reads as `undefined`,
and an array with its own `Symbol.iterator` gives the names that iterator yields. An object that is
neither an array nor a function gives each own enumerable string key whose value `toVisible` reads
as true, each key split the same way. Every other value, a number and a function among them, gives
`[]`, and so does a value whose read throws, a getter's or a `Proxy`'s: `toClassList` never throws,
so a value of the wrong shape is not a failure, and reaches no `onError`.

### Style maps

`style` is a map of style properties to values, by `toStyleMap`, over the property names the host
allows:

```ts
const allowed = ['color', 'font-weight'];

toStyleMap({ color: 'red', 'font-weight': 700 }, allowed); // => { color: 'red', 'font-weight': '700' }
toStyleMap({ color: 'red', position: 'fixed' }, allowed);  // => { color: 'red' }
toStyleMap({ Color: 'red', fontWeight: 700 }, allowed);    // => {} — matched exactly
toStyleMap({ color: true }, allowed);                      // => {}
toStyleMap('color: red', allowed);                         // => {} — not an object
toStyleMap({ color: 'red' });                              // => {} — nothing allowed
```

An object that is neither an array nor a function gives its own enumerable string keys that the
allow-list holds, **matched exactly**: no change of case, and no `camelCase` to `kebab-case`. A key
off the list is dropped silently, and so is a key whose value is neither a string nor a number; a
string is kept as it is, and a number becomes `String(value)`, with no unit added. Any other value,
CSS text in a string among them, gives `{}`, and so does an allow-list that is absent, empty or not
an array. The result is a new plain object, and `toStyleMap` never throws, by the same reading as
`toClassList`.

Each adapter takes the allow-list as `styleProperties`: at `/reactive` an option of
`bindFieldProperties` ([Template, class and style](#template-class-and-style)), and at `/signals` an
option of `createExpressionRules` and of an `evalStyle` registration. Without it every `style` is
`{}`, and its absence throws nothing.

**A value is not restricted.** The allow-list names properties, not values: an allowed property
takes any string. An allowed `background-image` holding `url(…)` may make the browser request that
URL, as an `<img src>` in a template can. Angular passes its `[style]` binding no sanitizer, so the
allow-list is the only restriction a `style` map passes through.

## When a rule fails

`options.onError` decides, and **the default is `'undefined'`** — the opposite of
`@zvenigora/ng-eval-signals`' default:

| Value | Effect |
| :--- | :--- |
| `'undefined'` *(default)* | The property resolves `undefined`, which coerces to `false`, `''`, `[]` or `{}`. Not at a template: see [At a template](#at-a-template). |
| `'throw'` | Rethrow. |
| `(error) => unknown` | Your function's return value becomes the property's value, coerced as any other. At a `text` rule, one that `toText` cannot convert throws. Not at a template: see [At a template](#at-a-template). |

The default differs from upstream's because the author differs. An expression that fails in
`@zvenigora/ng-eval-signals` was written by the developer reading the stack trace; an
expression that fails here may have been typed into a form builder by an end user, and the
right response to "the administrator wrote a bad rule" is a field that does not render, not
an application that throws on every change-detection pass.

`applyErrorPolicy` is that decision on its own, exported so an adapter applies the rule rather
than reimplementing it — and so you can apply it to a rule invocation you drive yourself:

```ts
import { applyErrorPolicy } from '@zvenigora/ng-eval-forms';
// Neither adapter re-exports it, so it comes from its own package.
import { SignalContextWriteError } from '@zvenigora/ng-eval-signals';

const boom = () => { throw new Error('bad rule'); };

applyErrorPolicy(boom);              // undefined — the default
applyErrorPolicy(boom, 'undefined'); // undefined
applyErrorPolicy(boom, () => '—');   // '—'
applyErrorPolicy(boom, 'throw');     // rethrows Error('bad rule')
applyErrorPolicy(() => 'fine');      // 'fine' — nothing thrown, nothing to police

// A write violation is rethrown whatever the policy says:
const write = () => { throw new SignalContextWriteError('country', 'country = "CA"'); };

applyErrorPolicy(write, 'undefined'); // throws SignalContextWriteError
```

Two things are **not** routed through `options.onError`, in either adapter:

- **A parse error throws at registration**, whatever the policy. Expressions are compiled
  eagerly: at `/reactive` it throws from `bindFieldProperties` itself, so
  `visible: 'country ==='` fails at bind time, and at `/signals` from `form()`, where the
  schema body that registers the rule runs. A template that does not compile throws there too
  ([The `template` option](#the-template-option)).
- **An assignment the context refuses throws `SignalContextWriteError`, in every mode.**
  Expression keys are read-only, and a write violation is *static* — illegal on every recompute
  with every dataset. Swallowing it under the default would hand you a silent blank for a syntax
  bug in the rule itself.

  **So does a rule's own assignment into the form's data, since 0.3.0.**
  A rule's assignment may write into what it created — object, array and regex literals, rest
  values, arrow functions — and not into anything it was given. `address.city = 'x'`, over a
  control whose value is `{ city: 'Rome' }` or over the `/signals` model, throws
  `SignalContextWriteError` with `kind` `'member'`, in every mode; up to 0.2.x it wrote into
  the very object Angular holds.

  **So does a call the rule makes of a built-in method in `eval-core`'s table of writers into it,
  since 0.4.0.** `tags.push('x')`,
  `tags.sort()`, `splice`, `Map#set`, a `Date`'s setters and, where the context supplies
  `Object`, `Object.assign`, over a control's value or the `/signals` model, throw
  `SignalContextWriteError` with `kind` `'method'`, in every mode, naming the method and what to
  call instead — `toSorted`, `toReversed`, `toSpliced`, `with`, or a spread into a literal. So
  does each one reached through `call`, `apply` or `bind`. Up to 0.3.x the call went through and
  mutated the form's data. On a copy the rule made they still work: `[...tags].sort()`. Only the
  rule's own writes and calls are asked about; a write by any other route is not, such as a
  method you wrote.

  **It holds through a call too.** An assignment **nested inside a call**,
  `[1].map(x => (country = 'CA'))`, reaches the bypass as `SignalContextWriteError` and is
  rethrown like a direct one. Up to `eval-core` 0.6.x the evaluator's own call wrapper
  re-raised it as a plain `Error`, which lost the class the bypass matches on, so it was routed
  by `onError` like any other failure: under the default, a blank field with nothing in the
  console. The peer range admitted those versions until 0.3.0 raised its `eval-core` floor to
  0.10.0.

  **An assignment or update refused because its target's name is on `eval-core`'s blocklist of
  dangerous names throws in every mode too, since 0.11.0.** For `address.constructor = 'x'` the
  error is `eval-core`'s own `BlockedWriteError`, exported from `@zvenigora/ng-eval-core`, which
  refuses the name before the context is asked. On a string, `eval-core` leaves
  `country.toString = 'x'` to the context, whose error is a `SignalContextWriteError`. Up to 0.10.0
  the policy routed the first of the two, and the default rendered a blank. Any other error with
  which `eval-core` itself refuses a write, such as one to a `const`, is routed by the policy like
  any runtime failure.

At `/signals`, neither is the error for a field's state that a rule or a template may not read, with
no `root`, through a wrong one, or where the state depends on the rule
([Signal Forms](#signal-forms--signals)). Under `caseInsensitive` an assignment to such a name
throws it too, in place of `SignalContextWriteError`: the name is looked up before it is written.

### At a template

A template holds an expression in each macro, and the policy is applied to each macro's failure, not
to the property:

| Value | Effect at a template |
| :--- | :--- |
| `'undefined'` *(default)* | The macro that failed prints `onErrorPrint`, `''` unless [the `template` option](#the-template-option) sets it, and the rest of the text renders. |
| `'throw'` | The read throws the macro's error. |
| `(error) => unknown` | Your function is called with the error, and `onErrorPrint` is printed, as under `'undefined'`. **What it returns is not printed**: at a template a function observes. |

An assignment the context refuses throws `SignalContextWriteError` from the read under every policy,
and reaches no function, as at a rule; one `eval-core` refuses for a name on its blocklist throws
its `BlockedWriteError` the same way, and so, at `/signals`, does the error for a field's state that
the template may not read. What counts as a failure, and what a block whose condition fails prints,
is `@zvenigora/ng-eval-template`'s rule: see its
[Rendering](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-template#rendering--rendertemplate).

## The `template` option

A field's `template` is a text of
[`@zvenigora/ng-eval-template`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-template#readme)'s:
text with `{{ … }}` macros, each an expression, and `#if` and `#switch` blocks, rendered to one
string. It is compiled once, with the `template` option, at `/reactive` when you bind and at
`/signals` when `form()` runs the schema body. A text that is not a string throws there, and so does
a text that does not compile, its message listing each problem as its code, its offset and its
message, one to a line; the example under [Template, class and style](#template-class-and-style)
shows one.

The option's type is `FieldTemplateOptions`: `compileTemplate`'s options `start`, `end`, `output`,
`nestedBlocks`, `nestedValues`, `stopOnErrorCount` and `maxNestedLevel`, and `renderTemplate`'s
`onErrorPrint`, each with `eval-template`'s default, so a value a macro prints is escaped as HTML
unless `output` is `'text'` or the macro is `#raw`. An unknown key, or a wrong value for one of
`compileTemplate`'s options, throws with `eval-template`'s own message; an `onErrorPrint` that is
not a string, and an option that is not a plain object, throw with this package's. The option is not
a place for `onError`: a template follows the binding's or the rule's `onError`
([At a template](#at-a-template)), and `compileTemplate` refuses the key with a message that names
`renderTemplate`'s options.

Three of `compileTemplate`'s options are this package's, and the option throws when any of them
holds a value other than `undefined`:

- `contextReadOnly`, which it sets `false`: a template renders over the field's signal context,
  which refuses a write itself, as it does for a rule.
- `caseInsensitive`, which it sets `false`: `eval-template` renders over a case-sensitive signal
  context only.
- `colonIdentifiers`, which it sets as the rules beside the template are parsed: a template reads
  colon-joined names when they do.

## Rows of an array

A form can hold rows, such as the lines of an order: an array of objects in the model at `/signals`,
and a `FormArray` of `FormGroup`s at `/reactive`. A rule can be given to each row, at `/reactive` by
[`rows` in the schema](#the-rows-of-a-formarray), and at `/signals`
[under Angular's `applyEach`](#rules-in-a-row). What it can name is the same at both:

| In a rule of a line | What it reads |
| :--- | :--- |
| `price` | The line's, where the line has a `price`, and else the form's. Where the lines are in the rows of another array, that row's comes before the form's. |
| `price$touched`, and the four other states | The state of the field that `price` is. At `/signals` it is read through [`root`](#a-fields-state-and-root). |
| `$index` | The line's place in its array, from 0. |
| `$form.price`, `$form.price$touched` | The form's own, whatever the line has. |
| `lines`, `lines[0].price`, `lines.length` | The array, the disabled rows among the others. |

**A row has a name where it has a control of that name, or a key of it in the model, whatever the
value.** Where a line's `price` is `undefined` or `null`, so is `price`, and the form's does not
show through. The state of an `undefined` one is [not the same at both](#a-fields-state). A name
that the line lacks is looked for further out, with no error: a line with no `discount` reads the
order's `discount`.

A control or a key that has the whole name `price$touched`, of the line or further out, is read
instead of the state; at `/signals` one of a row is so [given `root`](#rules-in-a-row). One that is
named `$index` or `$form` is read instead of what the table says of that name.

`$form` can be named in a rule of no row too, and reads the same there; `$index` is absent there.
`$form` has the names of the form, with their states, and no others: `$form.$index` is absent. It
cannot be written to, and a rule that makes a string of it, as `'' + $form` does,
[fails](#when-a-rule-fails).

In rows of rows, `$index` is the place of the inner row, and `$form` is the whole form still. So two
things have no name of their own: the place of the outer row, and a field of the outer row where the
inner row has one of the same name.

**Name the field of the row, and not the array, where either would do.** A rule that names `price`
does not run again for a write to another line's. One that reads the array, as `lines[$index].price`
does, can run again for a write in any line.

## Quick start — Reactive Forms (`/reactive`)

Everything from here to [Constructed, not computed](#constructed-not-computed) is the
`/reactive` adapter. The sections both adapters share are above it, from
[How it fits together](#how-it-fits-together), and Signal Forms has
[its own section](#signal-forms--signals) below.

```ts
import { Injectable, Injector, OnDestroy, inject } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { bindFieldProperties } from '@zvenigora/ng-eval-forms/reactive';

@Injectable()
export class OrderFormService implements OnDestroy {
  private readonly injector = inject(Injector);

  readonly form = new FormGroup({
    country: new FormControl('CA'),
    state: new FormControl(''),
  });

  readonly binding = bindFieldProperties(
    [{ name: 'state', visible: "country === 'US'" }],
    this.form,
    { injector: this.injector }
  );

  ngOnDestroy() {
    this.binding.destroy();
  }
}
```

Reading the bound property — `form` and `binding` are the service's, and the `injector` in
the later examples is the same one it injected:

```ts
binding.fields['state'].visible?.();   // => false

form.controls.country.setValue('US');

binding.fields['state'].visible?.();   // => true
```

In a template, where `orderForm` is the injected `OrderFormService`:

```html
<form [formGroup]="orderForm.form">
  <select formControlName="country"> … </select>

  @if (orderForm.binding.fields['state'].visible?.()) {
    <input formControlName="state" />
  }
</form>
```

The recompute is Angular's own dependency tracking, per key: the expression reads
`country`, so it recomputes when `country` changes and not when any other control does. A
worked example of a whole form is in
[docs/forms/worked-example.md](https://github.com/zvenigora/ng-eval/blob/master/docs/forms/worked-example.md).

## The field schema

```ts
interface FieldSchema {
  readonly name: string;
  readonly visible?: string;   // coerced by truthiness
  readonly text?: string;      // coerced to a string
  readonly template?: string;  // a template, rendered to a string
  readonly class?: string;     // coerced to a list of class names
  readonly style?: string;     // coerced to a style map of the names styleProperties lists
  readonly rows?: readonly FieldSchema[];  // the fields of each row of a FormArray
}
```

That is the whole descriptor. It is deliberately **not** a schema language — see
[What is not here](#what-is-not-here).

A field does **not** have to name a control. `{ name: 'state', … }` is legal on a form with
no `state` control; the name is how you look the properties up in `binding.fields`, and
rules naming a missing field resolve `undefined`.

**`rows` gives rules to each row of a `FormArray`**: see
[The rows of a `FormArray`](#the-rows-of-a-formarray).

### It is validated when you bind

A schema that arrives from a server can be malformed in ways an expression cannot be, so
`bindFieldProperties` checks these things and **throws** rather than letting them surface
later as an evaluation result nobody can trace:

| Rejected | Why it is not a warning |
| :--- | :--- |
| A duplicate field name | The second would silently replace the first. |
| A `visible`, `text`, `template`, `class` or `style` that is not a string | Reaches the compiler as something it cannot parse. |
| A `template` that does not compile | It cannot be rendered, and the message lists each problem with its code and offset. |
| A `template` option that is not a plain object, sets `contextReadOnly`, `caseInsensitive` or `colonIdentifiers`, or holds a key or a value `compileTemplate` refuses, or an `onErrorPrint` that is not a string | The package sets those three itself, and every template is compiled with the option, so it is read once, here, whether or not a field has a template. |
| A `styleProperties` that is not an array of strings | Every `style` property reads it, and it is read once, here, rather than on each evaluation. |
| A field name that is a member of `Object.prototype` | See below. |
| A control in the group that is neither a `FormControl` nor a `FormArray` | Nested groups are out of scope; the alternative is a group's *aggregate object* arriving where a value was expected. |
| A `rows` that is not an array, or one for a control that is not a `FormArray`, or for an array with a row that is not a `FormGroup` | There is nothing to bind the fields to. A name with no control is accepted: it has no rows until a `FormArray` of that name is added. |
| An expression naming a member of `Object.prototype` | The same failure as the name, reached through the expression — see [Expressions are validated too](#expressions-are-validated-too). |
| An expression holding a statement `eval-core` does not evaluate — a label, a `while`, a `switch` — anywhere in it, a function body or an untaken branch included | Such a statement throws each time evaluation reaches it, so the rule would render blank; one in a branch or a function that never runs is code that can never evaluate, and is refused at the bind rather than left to a later evaluation. A rule that starts with a colon-joined name parses as a label when colon-joined names are off — see [Colon-joined names](#colon-joined-names). |

A rule that does not parse ([When a rule fails](#when-a-rule-fails)) throws from
`bindFieldProperties` too, after the fields before it are built, and the binding releases everything
it had already built before rethrowing.

The fields of `rows` are checked when you bind as well, whether or not the array has a row yet: each
of them as the table says, and for a rule that does not parse. So are the controls of each row there
is.

**Field and control names may not be `constructor`, `toString`, `valueOf`,
`hasOwnProperty`, `__proto__` or any other member of `Object.prototype`.** `FormGroup`
accepts such a key — it rejects only names containing a dot — and an expression naming one
cannot read it. With `@zvenigora/ng-eval-core` up to 0.10.x it read the prototype's value,
which is a *function*, which is truthy, so a `visible` rule would render precisely the field
that has no data, with no error anywhere; since 0.11.0 the evaluator refuses the name. This is
checked over the schema's names *and* the group's controls, because the two are different sets
and the second is worse: the control exists and its value is unreadable.

**A control added later is checked too, for its name and its class.** Since 0.3.0, an
`addControl` whose name is a member of `Object.prototype`, or whose control is a nested
`FormGroup`, leaves the control unmirrored and the mirror reports it with the construction-time
message above, once. A `setControl` that swaps a nested group in for a mirrored control is refused
the same way: the key stops being mirrored, until a `FormControl` or a `FormArray` is swapped in.
That report is not a throw from `addControl` or `setControl`, which has already returned: the
mirror runs in a `group.events` subscriber, so rxjs reports the error from a timer — to
`config.onUnhandledError` when one is set, otherwise by rethrowing it from that timer, where
your host's global error handling receives it (rxjs 7.8.2's `reportUnhandledError`). The rest
of that change is applied first, and later changes are still mirrored.

For a field with `rows`, a row added later that is not a `FormGroup` is reported the same way, and
the rows beside it are bound; and a control that is not a `FormArray`, swapped in for the array, is
reported and leaves `rows()` empty. The controls of a later row are checked as the form's are.

### Expressions are validated too

**Since 0.3.0, `bindFieldProperties` also refuses a `visible` or `text` expression that names a
member of `Object.prototype`** as an identifier — with the rule and the message `/signals` uses,
because it is the same function, `guardIdentifiers`:

```ts
const form = new FormGroup({ country: new FormControl('CA') });

bindFieldProperties(
  [{ name: 'city', visible: 'constructor' }],
  form,
  { injector }
);   // throws: Expression 'constructor': identifier 'constructor' is a member of Object.prototype …
```

Without it, with `@zvenigora/ng-eval-core` up to 0.10.x, the identifier resolved off
`Object.prototype` to a *function*, a function is truthy, and truthiness means visible: the same
failure the field-name check above prevents, reached through the expression instead of through the
name. Since `eval-core` 0.11.0 the evaluator refuses the identifier too, but each time the rule
runs, where `onError` decides what a refused read becomes; this check refuses it once, when the rule
is bound. Up to 0.2.x this bound without complaint and rendered the field — against a form with no
`city` and no `constructor`, with nothing logged — while `/signals` threw on the same string. **Both
entry points now refuse it.**

No rule it refuses ever produced a value from your data. One that *reads* such a name read the
prototype's function: for it to read data, a field or a control would have to carry the name,
and both are refused above. One that *binds* such a name itself — an arrow parameter,
`[1].some(valueOf => valueOf)`, or a `let` — bound here, but threw on every evaluation, because
`@zvenigora/ng-eval-core` refuses to bind those names
(`Access to dangerous property "valueOf" is blocked …`), and the default `onError` rendered that
as a blank. What changes is that such a schema now fails at bind time instead. Rename the
binding. The check's bounds are `/signals`' too — see
[Prototype-shadowed identifiers are rejected](#prototype-shadowed-identifiers-are-rejected). A
rule that does not parse is not checked here; it throws when it is compiled, as before.

The check parses a rule as it is compiled, through `@zvenigora/ng-eval-core`'s `ParserService`, so
it reads the tree that is compiled and follows `provideColonIdentifiers()` as the compile does. Up
to 0.4.x it parsed with the exported `parse`, which no provider reaches: under the provider, a rule
holding a colon-joined name would have failed to parse here, skipped the check, and compiled.

A `class` or `style` expression is checked as a `visible` one is. A `template` is not an expression,
and `eval-template` makes the check when it compiles: a macro naming a member of `Object.prototype`
is the problem `prototype-name`, so the template does not compile, and throws when you bind.

## Template, class and style

`template`, `class` and `style` are keys of a field too, each read off `binding.fields` like
`visible` and `text`:

```ts
const form = new FormGroup({
  name: new FormControl('Ann'),
  unread: new FormControl(3),
  urgent: new FormControl(true),
});

const binding = bindFieldProperties(
  [
    {
      name: 'inbox',
      template: '{{ name }} has {{ unread }} new{{#if urgent }}, one urgent{{/if}}.',
      class: "({ badge: unread > 0, 'badge-urgent': urgent })",
      style: "({ color: urgent ? 'red' : 'gray', 'font-weight': 700, position: 'fixed' })",
    },
  ],
  form,
  { injector, styleProperties: ['color', 'font-weight'] }
);

const inbox = binding.fields['inbox'];

inbox.template?.();   // => 'Ann has 3 new, one urgent.'
inbox.class?.();      // => ['badge', 'badge-urgent']
inbox.style?.();      // => { color: 'red', 'font-weight': '700' }, and no position

form.controls.urgent.setValue(false);

inbox.template?.();   // => 'Ann has 3 new.'
inbox.class?.();      // => ['badge']
inbox.style?.();      // => { color: 'gray', 'font-weight': '700' }
```

In a component's template they bind as Angular's own:

```html
<p [class]="inbox.class?.()" [style]="inbox.style?.()">{{ inbox.template?.() }}</p>
```

`class` and `style` are expressions, coerced by `toClassList` and `toStyleMap`
([Class names](#class-names), [Style maps](#style-maps)). An object literal is written in
parentheses, `({ … })`: a rule that starts with `{` parses as a block, not an object. Most such
rules throw when you bind, and one that does not gives the block's value: `{ name }` reads `name`'s
value, where `({ name })` gives the class `name`. The coercion runs after `onError`, so a value of
the wrong shape is never a failure. A `computed` that reads `class` or `style` does not run again
when the new value equals the last one: a list compared element by element, in order, and a map key
by key, in any order.

`styleProperties` is the allow-list, read once, when you bind: a value other than `undefined` that
is not an array, or an entry that is not a string, throws there, and without it every `style` is
`{}`. The allow-list restricts names, not values: see [Style maps](#style-maps).

`template` is compiled when you bind ([The `template` option](#the-template-option)), and rendered
over the field's context, the one its `visible`, `text`, `class` and `style` read. It renders again
when a value a macro read changes, and a branch not taken reads nothing. A template reads
colon-joined names under `provideColonIdentifiers()`, as the rules do
([Colon-joined names](#colon-joined-names)). The property is an `EvalSignal<string>` this package
builds: `invalidate()` renders it again, `destroy()` makes it `''`, and its `dependencies` is empty,
as every property's is here.

The `template` option is read once, when you bind, whether or not a field has a template, and every
template of the binding is compiled with it. Under the default `onError` a macro that fails prints
the option's `onErrorPrint` and the rest renders, and a function policy observes
([At a template](#at-a-template)):

```ts
const form = new FormGroup({ name: new FormControl('Ann') });

const seen: string[] = [];

const binding = bindFieldProperties(
  [{ name: 'greeting', template: 'Hi {{ name }}{{ missing() }}!' }],
  form,
  {
    injector,
    onError: (error) => {
      seen.push(String(error));
      return 'unused';
    },
    template: { onErrorPrint: '[?]' },
  }
);

binding.fields['greeting'].template?.();   // => 'Hi Ann[?]!', and not 'unused'
seen.length;                               // => 1

bindFieldProperties([{ name: 'greeting', template: 'Hi {{ name ' }], form, { injector });
// throws: Field 'greeting': the template does not compile:
//         unclosed-tag at offset 6: No }} closes this tag.
```

## The rows of a `FormArray`

`rows`, in the field of the schema that is named for the array, gives rules to each of its rows,
which are `FormGroup`s. What the rules can name is in [Rows of an array](#rows-of-an-array):

```ts
const line = (price: number, quantity: number) =>
  new FormGroup({ price: new FormControl(price), quantity: new FormControl(quantity) });

const lines = new FormArray([line(2, 3), line(5, 1)]);
const form = new FormGroup({ currency: new FormControl('EUR'), lines });

const binding = bindFieldProperties(
  [
    {
      name: 'lines',
      rows: [
        { name: 'total', text: "price * quantity + ' ' + currency" },
        { name: 'label', text: "'Line ' + ($index + 1) + ' of ' + lines.length" },
      ],
    },
  ],
  form,
  { injector }
);

const read = (name: string) =>
  binding.fields['lines'].rows?.().map((row) => row.fields[name].text?.());

read('total');   // => ['6 EUR', '5 EUR']
read('label');   // => ['Line 1 of 2', 'Line 2 of 2']

lines.at(1).controls.quantity.setValue(4);
lines.insert(0, line(1, 1));

read('total');   // => ['1 EUR', '6 EUR', '20 EUR']
read('label');   // => ['Line 1 of 3', 'Line 2 of 3', 'Line 3 of 3']
```

`rows` is a signal, and `rows()` a list with one `RowBinding` for each `FormGroup` in the array, in
the array's order. Its `fields` are the row's own properties, read as `binding.fields` is, and its
`group` is the row's `FormGroup`, for the row's inputs. In a template, where `orderForm` holds the
`form` and the `binding` above:

```html
<form [formGroup]="orderForm.form">
  @for (row of orderForm.binding.fields['lines'].rows?.(); track row) {
    <p [formGroup]="row.group">
      <input type="number" formControlName="quantity" /> {{ row.fields['total'].text?.() }}
    </p>
  }
</form>
```

It follows a row that is added, taken out or moved. A row has the same `RowBinding` until the
binding finds its `FormGroup` gone from the array of that name: taken out of it, or gone with the
array itself, or with a row that holds the array. So with `track row` a row keeps its elements while
others are added and taken out. A row that `removeAt` takes out and `insert` puts back, each with
its event, gets a new `RowBinding`, and new elements.

A field of a row can have `rows` too, for an array that the row holds. An array whose field has no
`rows`, or that the schema does not name, is a value as
[any other control's](#what-an-expression-can-name), and can hold bare controls, which one with
`rows` cannot. What else is refused, when you bind and later, is under
[It is validated when you bind](#it-is-validated-when-you-bind).

**Inside a subscriber of the array itself**, such as `lines.valueChanges`, `rows()` and the rules of
the rows can still be as before the change, or partly so, `$index` the old one and `lines` the new:
the array tells its own subscribers before the form hears of it. It can be so in a subscriber of the
form's `events` too, if it was there before the binding. An `effect` and a template read them after
that. A row added with `{ emitEvent: false }` is not in `rows()` until a later event of the group
that holds the array, though a rule that reads the array can see it before that: see
[The key **set** is not reactive](#the-key-set-is-not-reactive).

## What an expression can name

**The values of the form's controls, by control name.** Every control is mirrored,
including disabled ones — a disabled control is excluded from its parent's aggregate value,
but its own value is still readable here.

**A `FormArray` is read as an array of its rows' values**, each at its row's place. A disabled row
is among them, and so is a disabled control in a row, so `lines[1].sku` is the `sku` of the second
row while the first is disabled. This is Angular's `getRawValue()`, and not the array's `value`,
which can leave both out. A write that Angular keeps from the array, such as
`setValue(…, { onlySelf: true })` on a control in a row, can go unseen through it, after
`invalidate()` too, until another write reaches the array. The array is kept, and the binding's
other rules read the same one, so a function of yours that is handed it has to change a copy.

**A field's state**, by the field's name, a `$` and the state's, such as `email$touched`: see
[A field's state](#a-fields-state).

**In a rule of a row**, the names are those of the row's controls first, and `$index` is the row's
place: see [Rows of an array](#rows-of-an-array).

Not addressable in this release:

- **Any other state.** `pristine`, `untouched` and `status` are not among the five of
  [A field's state](#a-fields-state), and neither is a state of the form as a whole.
- **Nested groups.** A `FormGroup` in the group is refused, which is enforced rather than documented
  — see the validation table above. In a row of a `FormArray` one is part of the array's value,
  unless the schema gives the array `rows`: then it is refused too.
- **Field-local keys.** `createFieldContext` takes a second, field-local source and the
  `/reactive` binding passes `{}`. What a field-local key set should *contain* is not
  specified anywhere yet, and inventing keys to fill a parameter is how a public surface
  acquires members nobody chose.

### A field's state

A rule or a template can read five states of a field: `email$touched`, `email$dirty`, `email$valid`,
`email$invalid` and `email$pending`, each `true` or `false`. This message is blank until the field
has been touched:

```ts
const form = new FormGroup({ email: new FormControl('', Validators.required) });

const binding = bindFieldProperties(
  [{ name: 'email', text: "email$touched && email$invalid ? 'Enter an email address' : ''" }],
  form,
  { injector }
);

binding.fields['email'].text?.();   // => ''

form.controls.email.markAsTouched();

binding.fields['email'].text?.();   // => 'Enter an email address'
```

**At `/reactive`, the field is a control of the group.** A disabled control reads as not touched,
not dirty and valid, whatever its own `touched`, `dirty` and `valid` are. A mirrored control that
has the whole name, `email$touched`, is read instead of the state, even while its value is
`undefined`. Where the group has no such control the state reads as absent, and a control added or
removed after a property was read is seen after `invalidate()`, as
[its value is](#the-key-set-is-not-reactive).

**At `/signals`, the field is a top-level key of the model**, and a rule or a template is given the
schema's root path as `root`: see [A field's state, and `root`](#a-fields-state-and-root).

A name is split at its last `$`, so `a$b$touched` is whether `a$b` is touched. A name that ends in
none of the five, such as `email$tuched`, is an ordinary name: where nothing holds it, it reads as
absent, with no error.

The same name can answer differently at the two entry points:

| A field that is | `/reactive` | `/signals`, in a form made by `form()` |
| :--- | :--- | :--- |
| hidden by its `visible` rule | As its control is: the rule changes nothing in the form | Not touched, not dirty and valid |
| first marked as touched while it is disabled, and then enabled | Touched | Not touched |
| read-only | Reactive Forms has no such state | Not touched, not dirty and valid |
| one whose value is `undefined`, in a row or not | As its control is | Absent: each of the five reads as `undefined` |
| an array, when the one row that was touched is taken out | Still touched | Not touched |
| an array on which `markAsTouched()` is called | Touched, and its rows as they were | Touched, and its rows too |
| an array, when a field of a row is first marked as touched while that field is disabled | Touched | Not touched |

### An empty control reads as absent

`EvalContext.get` treats `undefined` as absent at every step, and there is no way to tell
"no such key" from "key bound to `undefined`". An empty `FormControl` therefore behaves as
though the field were not there:

- `visible: "promoCode"` on an empty `promoCode` is `false`.
- Where a field-local key and a form key collide, the field wins **while its value is not
  `undefined`** — an empty field falls through and the form value shows through instead.

This is a limitation, not a design goal; distinguishing the two would need a sentinel
threaded through `EvalContext.get`, which belongs to `@zvenigora/ng-eval-core`.

In a row an empty control is still the row's, and the form's value does not show through: see
[Rows of an array](#rows-of-an-array).

### Colon-joined names

Some form definitions name their fields `Q1:1` or `VP14:0`. `FormGroup` accepts such a control
name, and with `@zvenigora/ng-eval-core`'s `colonIdentifiers` on, a rule names it as written:
`visible: 'Q1:1 == 1'` reads the control `Q1:1`. The switch here is `eval-core`'s
`provideColonIdentifiers()`, in the application's **root** providers. `bindFieldProperties` checks
a rule and compiles it through the root `ParserService`, which the provider configures, so nothing
is passed to the binding. How a colon-joined name is written — no space around the colon,
parentheses around one in a conditional's consequent, a quoted key for a colon-named property — is
`eval-core`'s rule, not this package's.

```ts
import { provideColonIdentifiers } from '@zvenigora/ng-eval-core';

// app.config.ts: the application's root providers, not a lazy route's
export const appConfig = { providers: [provideColonIdentifiers()] };

// in a service of that application
const form = new FormGroup({
  'Q1:1': new FormControl(0),
  comments: new FormControl(''),
});

const binding = bindFieldProperties(
  [{ name: 'comments', visible: 'Q1:1 == 1' }],
  form,
  { injector }
);

binding.fields['comments'].visible?.();   // => false
form.controls['Q1:1'].setValue(1);
binding.fields['comments'].visible?.();   // => true
```

**A rule that parses as a labeled statement is refused when it is bound.** With the switch off,
`Q1:1 == 1` is JavaScript's label `Q1` over `1 == 1`, which `eval-core` never evaluates: up to 0.4.x
such a rule bound, and under the default `onError` the field rendered blank, with nothing reported.
`bindFieldProperties` now throws instead, naming the rule, the label and the switch. So it does for
a label written with a space, `Q1: 1`, which is a label with the switch on too. Since 0.8.0 a label
is refused anywhere in the rule, inside a block or a function the rule defines as well, and so is
every other statement `eval-core` does not evaluate, with a message that names its type and quotes
the message `eval-core`'s `findUnsupportedStatement` reports: such a statement throws each time
evaluation reaches it,
and one in a branch or a function that never runs is still code that can never evaluate. A
colon-joined name anywhere else — `x + Q1:1 > 0` — is a syntax error with the switch off, thrown
when the rule is compiled, as before.

## Reactivity, and its limits

A property recomputes when an event of a control changes a value or a state that it reads. The
mirror subscribes **per control, never to the group**, so a disabled control stays readable, and
tracking is per key rather than per form.

Values are compared with `Object.is` when the property is next read, so an object changed in place
can go unseen: setting the same object again is no change, and neither is setting another value and
then the object, if nothing read the control in between. Call `invalidate()` after changing one in
place.

There are further cases that the mirror cannot see. A write in a row that Angular keeps from its
`FormArray` is one, and `invalidate()` does not reach it: see
[What an expression can name](#what-an-expression-can-name). The two below take the same hatch —
`invalidate()` — and there is one corner at the end of the second that no hatch reaches:

### `{ emitEvent: false }` freezes a value

`setValue`, `patchValue`, `reset`, `enable` and `disable` all accept it, and so do `markAsTouched`
and `markAsDirty`, and it does what it says: no event, so no recompute, so a stale property with no
error. There is no fix available from this side — the observable is the only signal there is.
`invalidate()` is the documented hatch for exactly this case:

```ts
const form = new FormGroup({ country: new FormControl('CA') });

const binding = bindFieldProperties(
  [{ name: 'country', text: 'country' }],
  form,
  { injector }
);

binding.fields['country'].text?.();   // => 'CA'

form.controls.country.setValue('US', { emitEvent: false });

binding.fields['country'].text?.();   // => 'CA'  — stale

binding.fields['country'].text?.invalidate();

binding.fields['country'].text?.();   // => 'US'
```

(The first read is not decoration. A property is a `computed()`, so one that has never been
read has nothing cached and answers with whatever the form holds *now* — the staleness
starts at the first read, not at the write.)

**Angular passes it too, though your application never does.** Directives such as `formControl`,
`formControlName` and `formGroup` run validators again with `{ emitEvent: false }` when they are set
up, and `formGroup` those of a control with no input too. An async validator that had settled can so
start again, and settle, with no event. A property that read `email$pending` in between can stay at
`true` after that, until it is computed again, which `invalidate()` does.

### The key **set** is not reactive

Values are reactive; the *set of keys* is not. A property that already read `age` recorded
a dependency on that key, and `removeControl('age')` does not itself produce a recompute:

```ts
// A control set that changes at runtime needs an index-signature type:
// `addControl` / `removeControl` on a group typed from an object literal
// accept only the keys that literal had.
const form = new FormGroup<{ [key: string]: AbstractControl }>({
  age: new FormControl(30),
});

const binding = bindFieldProperties([{ name: 'age', text: 'age' }], form, { injector });

binding.fields['age'].text?.();   // => '30'

form.removeControl('age');

binding.fields['age'].text?.();   // => '30'  — the value it last read

binding.fields['age'].text?.invalidate();

binding.fields['age'].text?.();   // => ''    — the key is gone
```

From the next recompute onward it is reactive again against whatever now holds the key, so
one `invalidate()` per structural change is the whole obligation. **The properties to
invalidate are the ones whose expressions name the affected key.**

The rows of an array are another matter: `rows()` is a signal, and what reads it runs again when a
row is added, taken out or moved, with no `invalidate()`. So does a rule that reads the array.

And there is one corner with **no hatch at all**: `addControl` / `removeControl` /
`setControl` called with `{ emitEvent: false }` suppress `group.events`, so the mirror does not
learn that the control set changed, until a later event of that group: the form, or the row whose
controls changed. `invalidate()` cannot rescue that — re-running the expression finds the same stale
mirror. So it is with `rows()` and a `push`, or any other change of an array's rows, with
`{ emitEvent: false }`, until a later event of the group that holds the array. An event elsewhere in
the form is not enough for a row. Do not pass `{ emitEvent: false }` to the control-set methods on a
mirrored group, or on an array whose rows are bound.

## Lifetime

**`destroy()` is yours to call.** Every signal a binding creates is built with an explicit
injector, which means none of them registers its own teardown:

```ts
const binding = bindFieldProperties(schema, form, { injector });

// …

binding.destroy();   // releases every property signal and every subscription
```

It is idempotent, and it releases the whole mirror — every per-control subscription and the
`group.events` one, and those of each row — in a single call. What is bound for a row ends with the
row too, when its `FormGroup` is taken out of the array.

There is a **net** under that, and it is a net rather than a substitute: the binding
registers its teardown on the `DestroyRef` of the injector you passed, so a binding wired to
a component or route injector is released when that injector dies even if nobody called
`destroy()`. A binding built on the *root* injector is released at the end of the
application and no sooner.

The [coercion](#coercion) sits in front of the signal rather than inside the walk, so a
**destroyed** `visible`, `text`, `class` or `style` still answers `false`, `''`, `[]` or `{}` rather
than leaking `undefined` into a template, and a destroyed `template` answers `''`.

### Constructed, not computed

**Build the binding in a service or a factory, and call `destroy()` from the same place.**
`bindFieldProperties` uses `toSignal` internally, which opens with
`assertNotInReactiveContext` — so calling it from inside an `effect()` or a `computed()`
throws, with an error naming `toSignal` and nothing naming this library. If you see
`NG0602` and no `toSignal` of your own, this is why.

`options.injector` is **required** for the same reason it is required upstream: an optional
one would silently pick up the ambient injection context when there is one, and teardown
would then run at a time that varied with where the call happened to sit.

## Signal Forms — `/signals`

**Requires Angular 22 or later.** Import from `@zvenigora/ng-eval-forms/signals`.

One factory, bound to one model signal, returning registrars you call from inside a
`schema()` body beside Angular's own rules:

```ts
import { signal } from '@angular/core';
import { form, schema } from '@angular/forms/signals';
import { TEXT, createExpressionRules } from '@zvenigora/ng-eval-forms/signals';

interface Order {
  country: string;
  state: string;
  zip: string;
  orderTotal: number;
}

const model = signal<Order>({ country: 'CA', state: '', zip: '', orderTotal: 80 });

const rules = createExpressionRules(model);

const orderSchema = schema<Order>((p) => {
  rules.evalVisible(p.state, "country === 'US'");
  rules.evalText(p.zip, "orderTotal >= 100 ? 'Free shipping' : 'Standard'");
  rules.evalDisabled(p.zip, "country !== 'US'", { reason: 'ZIP is US-only' });
});

const f = form(model, orderSchema);
```

There is no `FormBinding` here and nothing to look a field up in: the rules register through
Angular's own primitives, so you read them back off Angular's field state.

```ts
f.state().hidden();                                // => true
f.zip().metadata(TEXT)?.();                        // => 'Standard'
f.zip().disabled();                                // => true
f.zip().disabledReasons().map((r) => r.message);   // => ['ZIP is US-only']

model.set({ country: 'US', state: '', zip: '', orderTotal: 120 });

f.state().hidden();                                // => false
f.zip().metadata(TEXT)?.();                        // => 'Free shipping'
f.zip().disabled();                                // => false
```

Recompute is Angular's own dependency tracking, per key: a rule that reads `country`
re-evaluates when `country` changes and not when any other key does. A worked example of a whole
form is in
[docs/forms/worked-example-signals.md](https://github.com/zvenigora/ng-eval/blob/master/docs/forms/worked-example-signals.md).

### A field's state, and `root`

```ts
const contact = signal({ email: '' });

const contactForm = form(contact, (p) => {
  const rules = createExpressionRules(contact, { root: p });

  required(p.email);
  rules.evalText(p.email, "email$touched && email$invalid ? 'Enter an email address' : ''");
});

contactForm.email().metadata(TEXT)?.();   // => ''

contactForm.email().markAsTouched();

contactForm.email().metadata(TEXT)?.();   // => 'Enter an email address'
```

A rule or a template reads the state of a top-level field: `email$touched`, `email$dirty`,
`email$valid`, `email$invalid` and `email$pending`, each `true` or `false`. They are Angular's own
field state, so in a form made by `form()` a field that is hidden, disabled or read-only reads as
not touched, not dirty and valid. They are read through `root`, the root path of the schema:
`createExpressionRules(model, { root: p })` inside the schema function, or `{ root: p }` on a
registration. A model key that has the whole name, `email$touched`, is read instead of the state,
even while its value is `undefined`, and the state of a field that the model lacks, or holds as
`undefined`, reads as absent.

A top-level group or array has a state too, Angular's for the whole of it, such as
`address$touched`. Under `caseInsensitive`, the field is found as a model key is, by its exact
spelling first, and the state's name in any case, so `EMAIL$TOUCHED` reads the state of `email`. In
a rule of a row, such a name can be that of a row's field: see [Rules in a row](#rules-in-a-row).

**With no `root`, reading a state throws, whatever `onError` is.** It throws from `form()` where a
rule reads the name as a variable and neither binds nor assigns it, though the model has no such
field. Otherwise, as in a template or for `this.email$touched`, it throws when the name is read. A
`root` has to stand for the whole of the form: where its value in the form is not the object that
the factory's model holds, as for a path below the root or one of another form, reading a state of a
field that the model has throws, whatever `onError` is.

**An `evalVisible` or `evalDisabled` rule cannot name a state that depends on the rule**: that of
its own field, of a group or an array that holds the field, or of a field inside it, as any field is
for a rule on the whole form. In a form made by `form()`, whether a field is hidden or disabled is
part of these states, so such a rule would wait on itself. Naming one throws, whatever `onError` is:
from `form()` or when the rule runs, where the rule reads the name as a variable and neither binds
nor assigns it, though the branch it takes does not read it, and otherwise when the name is read
while the rule runs. `evalText`, `evalClass`, `evalStyle` and `evalTemplate` can read such a state.

**Two rules that wait on each other are not detected**, such as `!city$valid` as an `evalVisible`
rule on `email` and `!email$valid` as one on `city`. Angular throws its error for a cycle where a
read meets it. That can be in the form's own `valid()`, or inside one of the two rules, where
`onError` handles it as it does any failure: under the default policy the form can then read as
valid, with no error. Nor is a rule refused a state that depends on it and that it reaches through a
function which another rule hands out: the check is on the names in the rule itself.

### Rules in a row

```ts
const cart = signal({
  currency: 'EUR',
  lines: [{ price: 2, quantity: 3 }, { price: 5, quantity: 1 }],
});

const cartForm = form(cart, (p) => {
  const rules = createExpressionRules(cart, { root: p });

  applyEach(p.lines, (line) => {
    rules.evalText(line.quantity, "price * quantity + ' ' + currency");
    rules.evalText(line.price, "price$dirty ? 'Line ' + ($index + 1) + ' was changed' : ''");
  });
});

cartForm.lines[1].quantity().metadata(TEXT)?.();   // => '5 EUR'

cartForm.lines[1].price().value.set(6);
cartForm.lines[1].price().markAsDirty();

cartForm.lines[1].quantity().metadata(TEXT)?.();   // => '6 EUR'
cartForm.lines[1].price().metadata(TEXT)?.();      // => 'Line 2 was changed'
cartForm.lines[0].price().metadata(TEXT)?.();      // => ''
```

A rule inside Angular's `applyEach` over an array is a rule of each row, and
[Rows of an array](#rows-of-an-array) says what it can name. What a row has here is the own keys of
its object in the model.

A row is an item of an array. An item that is a string or an array has no names of its own, and has
its `$index`. An entry of an object that `applyEach` goes through is not a row: a rule there reads
what a rule beside the object reads.

The states of a row's fields are read through `root`, which is the root path of the schema in a
row's rule too, and not the row's path. Given `root`, a key of a row that has the whole name is read
instead. A key of the model itself is, with `root` or without it.

With no `root`, a rule of a row that reads such a name as a variable throws from `form()`, as
[above](#a-fields-state-and-root), where no key of the model itself has the whole name. A key of a
row does not change that, since no row is known there.

An `evalVisible` or `evalDisabled` rule on `line.price` can name `quantity$valid`, the state of
another field of the line, and not `price$valid` or `lines$valid`. One on the line itself cannot
name the state of any of the line's fields. Given `root`, such a name throws when the rule runs, and
not from `form()`.

### Visible, text and disabled, and their polarity

| Registrar | Registers | A **true** expression means |
| :--- | :--- | :--- |
| `evalVisible(path, expression, options?)` | Angular's `hidden`, **inverted** | the field is **visible** |
| `evalText(path, expression, options?)` | `metadata(path, TEXT, …)` | — |
| `evalDisabled(path, expression, options?)` | Angular's `disabled`, uninverted | the field is **disabled** |

**`evalVisible` is named after the property, not after Angular's rule, and the inversion lives
inside the library.** That is the whole reason it exists rather than a thin `hidden` wrapper:
the same rule string means the same thing at both entry points, so `country === 'US'` is "show
it when the country is US" under `/reactive`'s `visible` and under `evalVisible` alike, with no
consumer's expression carrying a `!`. `evalDisabled` keeps Angular's polarity instead, because
`/reactive` ships no `disabled` — there is no second entry point for its expressions to agree
with, and `true` disabling is what an author expects.

**`reason` is a static string, never expression-derived.** Angular's `disabled` config is a
single field: `when` returns `boolean | string`, and a truthy string is *both* "disabled" and
"the reason". A registrar forwarding the expression's value raw would disable a field on the
string `'false'` **with the reason `"false"`** — [Coercion](#coercion)'s truthiness trap in a
new shape. Keeping the expression boolean and sourcing the reason from the registration is what
kills it. A *dynamic* reason is out of scope for the same reason.

### Template, class and style rules

`evalTemplate`, `evalClass` and `evalStyle` give a field the `template`, `class` and `style` that
[`/reactive`'s fields have](#template-class-and-style), through Angular's metadata, read back with
the keys `TEMPLATE`, `CLASS` and `STYLE`:

| Registrar | Registers | Its value |
| :--- | :--- | :--- |
| `evalTemplate(path, text, options?)` | `metadata(path, TEMPLATE, …)` | The text, rendered: a string. |
| `evalClass(path, expression, options?)` | `metadata(path, CLASS, …)` | The value, as `toClassList` reads it. |
| `evalStyle(path, expression, options?)` | `metadata(path, STYLE, …)` | The value, as `toStyleMap` reads it over `styleProperties`. |

```ts
import { CLASS, STYLE, TEMPLATE } from '@zvenigora/ng-eval-forms/signals';

interface Inbox {
  name: string;
  unread: number;
  urgent: boolean;
}

const inbox = signal<Inbox>({ name: 'Ann', unread: 3, urgent: true });

const rules = createExpressionRules(inbox, { styleProperties: ['color', 'font-weight'] });

const inboxSchema = schema<Inbox>((p) => {
  rules.evalTemplate(p.name, '{{ name }} has {{ unread }} new{{#if urgent }}, one urgent{{/if}}.');
  rules.evalClass(p.unread, "({ badge: unread > 0, 'badge-urgent': urgent })");
  rules.evalStyle(
    p.unread,
    "({ color: urgent ? 'red' : 'gray', 'font-weight': 700, position: 'fixed' })"
  );
});

const f = form(inbox, inboxSchema);

f.name().metadata(TEMPLATE)?.();     // => 'Ann has 3 new, one urgent.'
f.unread().metadata(CLASS)?.();      // => ['badge', 'badge-urgent']
f.unread().metadata(STYLE)?.();      // => { color: 'red', 'font-weight': '700' }, and no position
f.urgent().metadata(CLASS)?.();      // => undefined: no evalClass registers on this field

inbox.update((value) => ({ ...value, urgent: false }));

f.name().metadata(TEMPLATE)?.();     // => 'Ann has 3 new.'
f.unread().metadata(CLASS)?.();      // => ['badge']
f.unread().metadata(STYLE)?.();      // => { color: 'gray', 'font-weight': '700' }
```

`evalClass` and `evalStyle` are expression rules like `evalVisible`: parsed, checked and compiled
when `form()` runs the schema body, and their values coerced as at `/reactive`
([Class names](#class-names), [Style maps](#style-maps)), after `onError`, so a value of the wrong
shape is never a failure. A `computed` that reads a field's `CLASS` or `STYLE` does not run again
when the new list or map equals the last one, compared as at `/reactive`. `styleProperties` is read
where it is given: the factory's when the factory is created, and a registration's when `evalStyle`
registers, replacing the factory's whole; a value other than `undefined` that is not an array, or an
entry that is not a string, throws there. No other registrar reads it.

`evalTemplate` takes a text, compiled when `form()` runs the schema body, once per form, and
rendered over the rule's own context, again when a value a macro read changes. The `template` option
([The `template` option](#the-template-option)) is read where it is given: the factory's when the
factory is created, whether or not a rule is a template rule, and a registration's when
`evalTemplate` registers, replacing the factory's whole. No other registrar reads it. A macro's
failure meets the rule's resolved `onError` ([At a template](#at-a-template)), and a template reads
colon-joined names when the rule's resolved `colonIdentifiers` is true
([Colon-joined names, per factory or registration](#colon-joined-names-per-factory-or-registration)).

**A template rule refuses a case-insensitive `eval`.** `evalTemplate` throws at registration, from
`form()`, when the rule's resolved `eval.caseInsensitive` is anything but absent or `false`, whether
it came from the factory or from the registration: `eval-template` renders over a
case-sensitive signal context only. A registration's `eval: {}` lifts a factory's, as for any key.

```ts
const loose = createExpressionRules(inbox, { eval: { caseInsensitive: true } });

const greeting = schema<Inbox>((p) => {
  loose.evalTemplate(p.name, 'Hi {{ name }}');
});

form(inbox, greeting);
// throws: evalTemplate: a template rule's eval.caseInsensitive must be absent or false, and is
//         true: @zvenigora/ng-eval-template renders over a case-sensitive signal context only.
```

### Lifetime — there is nothing to destroy

Unlike [`/reactive`](#lifetime), this entry point creates no `EvalSignal`, registers nothing with a
`DestroyRef`, and has **no `destroy()`**. Angular owns the field tree's lifetime and the rules die
with the schema. What is retained, on three different clocks: **per factory**, one private memo of
`computed`s, bounded by the names the rules read and the casing rules they read them under, which
lives as long as the `createExpressionRules` value does, which for a factory built at module scope
is longer than any one form; **per rule per `form()`**, one evaluation context and one compiled
expression, or template, garbage when that form is; and **per field below the form's root**,
`computed`s that find the rows it is in and, in a row, one evaluation context more for each rule
that has run for it and `computed`s for the names those rules read, garbage when that field is.

### Reuse a schema *function*, not a schema *value*

The registrars close over the **factory's** model, and a factory is bound to one model. So the
supported way to share rules across forms is a function of the rules, called once per form:

```ts
import { ExpressionRules } from '@zvenigora/ng-eval-forms/signals';

const makeSchema = (rules: ExpressionRules) =>
  schema<Order>((p) => {
    rules.evalVisible(p.state, "country === 'US'");
  });

const modelA = signal<Order>({ country: 'US', state: '', zip: '', orderTotal: 0 });
const modelB = signal<Order>({ country: 'CA', state: '', zip: '', orderTotal: 0 });

const fA = form(modelA, makeSchema(createExpressionRules(modelA)));
const fB = form(modelB, makeSchema(createExpressionRules(modelB)));
```

**Sharing a schema *value* across models compiles, runs, and is wrong.** Angular re-invokes the
schema body once per `form()`, so each form does mint its own contexts — but every rule inside
them still reads the model the *factory* was given. A schema built from
`createExpressionRules(modelA)` and passed to `form(modelB, …)` yields a fully functional form B
rendering against form A's data, silently, with no error anywhere.

### Prototype-shadowed identifiers are rejected

An expression naming a member of `Object.prototype` — `constructor`, `toString`, `valueOf`,
`hasOwnProperty`, `isPrototypeOf`, `propertyIsEnumerable`, `toLocaleString`, and the five
`__proto__`-style accessors `Object.getOwnPropertyNames(Object.prototype)` also returns —
**throws**, naming the expression and the identifier:

```ts
const bad = schema<Order>((p) => {
  rules.evalVisible(p.state, 'constructor');
});

form(model, bad);   // throws: identifier 'constructor' is a member of Object.prototype …
```

What the identifier resolved to without the check, and what `eval-core` has done with it since
0.11.0, is the same at both entry points: see
[Expressions are validated too](#expressions-are-validated-too). The fix is to rename the model
key.

**The throw arrives from `form()`, not from `schema()`.** The schema body is what registers, and
Angular invokes that body once per `form()` — so building the schema is silent and every
`form()` made from it throws. `/reactive` makes the same check, beside its name-based ones, at
the `bindFieldProperties(…)` call instead, so **the two entry points reject at different times**.

Three bounds on the check, none of them obvious from the paragraph above:

- **It is the expression that is checked, never the model.** A model key named off
  `Object.prototype` that no expression names stays unreadable and unreported. That is
  harmless — a key is only ever read because some expression names it — but it is not covered,
  and it is the one thing `/reactive`'s control-name check catches that this does not.
- **A *member* expression is not this check's business.** `user.constructor` goes to
  `@zvenigora/ng-eval-core`'s prototype-pollution guard, under the rules documented there.
- **It refuses a name the expression *binds* itself, whether or not it reads it.**
  `'[1].map(valueOf => valueOf)'` and `'[1].map(valueOf => 1)'` both throw at registration,
  as do `'let toString = 1; 2'` and `'(({ valueOf }) => 1)({})'`. That costs nothing: such an
  expression could never evaluate, for the reason
  [Expressions are validated too](#expressions-are-validated-too) gives for an arrow parameter
  and a `let`, and a destructured name is refused the same way. Up to 0.2.x this bullet called
  the refusal an over-rejection, saying the parameter would have resolved correctly; measured, it
  does not. And up to 0.2.x a name bound and never read registered, because the walk did not
  visit a binding — then threw `Access to dangerous property …` on every evaluation. Rename the
  binding.

**`/reactive` makes the same check on its expressions**, since 0.3.0 — see
[Expressions are validated too](#expressions-are-validated-too).

`evalClass` and `evalStyle` are checked as `evalVisible` is. A template is not an expression, and
`eval-template` makes the check when it compiles: a macro naming a member of `Object.prototype` is
the problem `prototype-name`, so the template does not compile, and `form()` throws.

### `caseInsensitive` per registration

`ExpressionRuleOptions` —
`{ eval?, onError?, colonIdentifiers?, styleProperties?, template?, root? }` — is accepted by the
factory and by each registration, and **registration wins per key**: a registration supplying only
`onError` keeps the factory's `eval`, and vice versa. No key is deep-merged, so a registration's
`eval: {}` turns off a factory's `caseInsensitive` for that rule. A template rule refuses a
case-insensitive `eval` ([Template, class and style rules](#template-class-and-style-rules)).

`caseInsensitive` is a boolean. A rule whose resolved `eval.caseInsensitive` is any other value but
`undefined`, the string `'false'` among them, is refused when it registers, from `form()`, whatever
`onError` is.

The resolution is exact for every key. `caseInsensitive` has to reach three places — the
factory's key memo, the evaluation context each rule is given, and the walk — and a
registration's value reaches all three, so an *identifier* and a *property* name obey the same
rule:

```ts
interface Profile {
  country: string;
  address: { name: string };
  label: string;
}

const profile = signal<Profile>({ country: 'US', address: { name: 'HQ' }, label: '' });

const rules = createExpressionRules(profile);        // caseInsensitive off at the factory

const profileSchema = schema<Profile>((p) => {
  rules.evalText(p.label, 'Country + address.NAME', {
    eval: { caseInsensitive: true },                 // on for this registration
  });
});

form(profile, profileSchema).label().metadata(TEXT)?.();
// => 'USHQ'
//    Country       an *identifier* key, corrected through the memo and the context
//    address.NAME  a *property* name, corrected by the walk
```

The memo holds one entry per key **and casing rule**, so two registrations on one factory that
name the same key under different settings each resolve it under their own. Up to 0.3.0 only
the walk saw a registration's value: the memo and the context were built from the factory's
options, and the block above printed `'undefinedHQ'`, one expression obeying two casing rules.

### Colon-joined names, per factory or registration

`colonIdentifiers: true`, on the factory or on one registration, parses rules with
`@zvenigora/ng-eval-core`'s `colonIdentifiers`, so `rules.evalVisible(p.city, 'Q1:1 == 1')` reads
the model's `'Q1:1'` key. It resolves like the other keys: registration wins, so a registration's
`colonIdentifiers: false` turns a factory's `true` off for that rule, and a registration supplying
only `onError` keeps it. A template rule compiles its macros with the resolved value.

```ts
interface Survey {
  'Q1:1': number;
  comments: string;
}

const survey = signal<Survey>({ 'Q1:1': 0, comments: '' });

const rules = createExpressionRules(survey, { colonIdentifiers: true });

const surveySchema = schema<Survey>((p) => {
  rules.evalVisible(p.comments, 'Q1:1 == 1');
});

const f = form(survey, surveySchema);

f.comments().hidden();                    // => true
survey.set({ 'Q1:1': 1, comments: '' });
f.comments().hidden();                    // => false
```

`eval-core`'s `provideColonIdentifiers()` does **not** reach this entry point. It configures
`ParserService`, and `createExpressionRules` parses with the exported `parse`, which sees only the
options it is given, and has no injector to resolve a service with. So an application that provides
it for `/reactive` sets this option too, for one rule string to mean the same thing at both entry
points.

As at `/reactive`, a rule holding a labeled statement, anywhere in it, is refused at registration —
from `form()`, like the identifier check — naming the rule, the label and the switch, and so is a
rule holding any other statement `eval-core` does not evaluate. With the option off, a label is what
a rule starting with a colon-joined name parses as; see [Colon-joined names](#colon-joined-names).

### Two things that are not available here

Neither is about resolution. Every key an expression can name resolves, at any spelling
`caseInsensitive` allows, whether or not the model held it when the form was built — there is
no `invalidate()` at this entry point and nothing to call it on.

- **The nested-signal diagnostic does not reach `/signals`.** A *nested* property holding a
  signal — `{ user: { name: signal('a') } }` — is read un-called by the member visitor, and
  `@zvenigora/ng-eval-signals`' dev-mode warning never fires here. That shape is precisely what
  the upstream scan reports, so the check is neither switched off nor blind to it: it runs over
  the *source record* a context is built from, and this adapter hands it an empty one. Every
  model key resolves through a lookup instead, where nothing scans. Widening the scan would not
  recover it. A *top-level* key holding a signal is not this case: `{ ready: signal(false) }`
  resolves `ready` to `false`, as `createSignalContext` resolves it, and a rule naming `ready`
  re-runs when that signal changes. A key of a row is called too, where a rule of that
  row names it `ready`, and not where it is read as `lines[0].ready`.
- **The form's key set is not enumerable from upstream**, because the memo is deliberately
  private. That is the fix rather than the cost: an enumerable record is exactly what froze a
  case-insensitively matched key to its first spelling for the life of the form. It is the
  counterpart to [`/reactive`'s key-set caveat](#the-key-set-is-not-reactive) and the milder
  one — nothing here goes stale.

## What is not here

Deferred deliberately, each additive when it arrives:

- **`disabled` at `/reactive`.** It ships at
  [`/signals`](#visible-text-and-disabled-and-their-polarity)
  and not here, and the asymmetry is the point rather than a gap. Applying it to a
  `FormControl` means calling `control.disable()`, which is three problems at once: it is a
  write back into the form rather than derived state; it emits on `valueChanges` by default, so
  a rule naming its own field re-enters its own input and whether that converges depends on the
  expression; and it removes the value from the parent's aggregate. Under Signal Forms
  `disabled` is a schema rule over derived state and none of the three exists.
- **`required` and validators**, which affect form validity rather than presentation.
- **A template computed by an expression, and a `style` written as CSS text.** A `template` is a
  text, not an expression's value, and a `style` rule gives an object: CSS text in a string is `{}`.
- **Rules for each control of a `FormArray` of bare controls.** `rows` takes an array of
  `FormGroup`s, and a rule reads any other as a value.
- **Nested `FormGroup`s at `/reactive`, and field-local keys** — see
  [What an expression can name](#what-an-expression-can-name).
- **Anything asynchronous.** Every property is derived synchronously from the form's values and
  its fields' states. `@zvenigora/ng-eval-signals` has had an async signal since
  0.5.0, `createEvalSignalAsync`
  ([Async expressions](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-signals#async-expressions)),
  but this package has no async rule or binding at either entry point, and no `await` inside an
  expression.

## Development

```sh
npx nx test eval-forms
npx nx run eval-forms:build:production
```

Two `readme-examples.spec.ts` files execute the runnable examples in this document, and the
split is not quite by folder: the one under `reactive/src/lib/` covers the `/reactive` blocks,
the shared core's [Coercion](#coercion) blocks and its
[When a rule fails](#when-a-rule-fails) block, and the
[worked example](https://github.com/zvenigora/ng-eval/blob/master/docs/forms/worked-example.md);
the one under `signals/src/lib/` covers the `/signals` blocks and the `/signals`
[worked example](https://github.com/zvenigora/ng-eval/blob/master/docs/forms/worked-example-signals.md),
**plus the one `/reactive` block whose subject is the difference between the two entry points**,
because that claim is a pair and splitting it would let either half drift alone. The `html` block of
[The rows of a `FormArray`](#the-rows-of-a-formarray) is rendered. So a documented example that
stops working fails the suite rather than shipping. Not executed: the opening rule, the field
schema's interface and the Lifetime fragment, which are not programs, and the other template blocks,
the manifest and the `sh` blocks.
