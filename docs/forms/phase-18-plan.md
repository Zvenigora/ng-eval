# Phase 18 Plan — `@zvenigora/ng-eval-forms` 0.10.0, the template, `class` and `style` properties

**Status: Revision 4, complete: steps 1 to 11 done, `eval-forms` 0.10.0 published
2026-12-13.** Step 1 ran this plan's measurements
again on the maintainer's machine, made the plan active and opened [E13](../backlog.md#e13).
Revision 2, in step 2, records P15 ([§ 2](#2-decisions--recorded-not-reopened)): `toClassList`
splits an object's key as it splits a string. Revision 3, in step 4, records P16: the template's
helpers live in `/reactive`, since no entry point can import the shared core's own files. Revision
4, in step 5, records P17: `/signals` writes `/reactive`'s helpers again.

The design is [`design-session.md`](../eval-template/design-session.md)'s
[§ 3](../eval-template/design-session.md#3-phase-18--an-eval-forms-minor), session 3 of 2026-12-09,
questions Q46 to Q54 and readings 11 to 18, and the plan's own questions, P8 to P14, decided on
2026-12-09, P15, decided on 2026-12-10 in step 2, and P16 and P17, decided on 2026-12-11 in steps 4
and 5, each recorded in that file's
[§ 4](../eval-template/design-session.md#4-the-questionnaire). This plan does not restate the
design: it cites a decision by its number, and adds what a plan needs: measurements, scope, steps,
exit criteria, and what goes red.

A statement here about how `eval-core`, `eval-template`, `eval-forms` or Angular behaves is a row of
[§ 1.3](#13-mechanism-questions-measured), or it says it is a prediction. Revision 1's rows ran in
the reviewing chat's sandbox, on bundles built from d3366da; step 1 ran them again on the
maintainer's machine, on the bundles its gate built, and pinned the scripts and their output in the
pack `m18-1a` ([SR47](../standing-rules.md#sr47)). No row changed.

**No question is open.** Session 3 left seven points to this plan (the record's
[§ 6](../eval-template/design-session.md#6-what-the-plans-measure-and-decide)); Revision 1's
measurements answered them, and two findings, F-a and F-b, came from reading the source after the
decisions. The maintainer decided P8 to P14 on 2026-12-09, each as recommended, and
[§ 2](#2-decisions--recorded-not-reopened) holds the decisions. In the reviewing chat they were
numbered P1 to P7; the record numbers them P8 to P14, after Phase 17's P1 to P7, at the maintainer's
choice.

This phase ships **one release, `eval-forms` 0.10.0**, and no other package's (Q54). It has a demo
step before its release step.

## 0. Rules the plan adds

- **P-1** is [SR51](../standing-rules.md#sr51), not restated here. Each use is marked **P-1** where
  it is made. Revision 1 makes none of its own: the refusals this phase ships are decisions of the
  design (Q46, Q48) and of § 2 (P8, P9, P10).

## 1. Current state

### 1.1 What exists today

- Published: `eval-core` 0.16.2, `eval-signals` 0.9.0, `eval-forms` 0.9.0, `eval-rules` 0.1.1 and
  `eval-template` 0.1.0. `eval-forms`' peers are `@angular/core` and `@angular/forms` `>=19.0.0`,
  `rxjs` `^7.8.0`, `acorn-walk` `^8.3.0`, `@zvenigora/ng-eval-core` `>=0.16.0 <0.17.0` and
  `@zvenigora/ng-eval-signals` `>=0.9.0 <0.10.0`. Its `/signals` entry point requires Angular 22,
  and its README says so; the manifest cannot.
- `/reactive`: `bindFieldProperties(schema, group, { injector, onError })`, where a `FieldSchema`
  holds `name`, `visible` and `text`, and a field's `FieldProperties` hold an `EvalSignal<boolean>`
  and an `EvalSignal<string>`. Each property is `createEvalSignal` over the field's context,
  `createFieldContext(formSource, {})` with its field lookup removed, put behind a coercion by
  `coerce`, a `computed` that keeps `invalidate`, `destroy` and `dependencies`. The check,
  `validate`, parses each rule through the injector's `ParserService` and runs `guardIdentifiers` on
  it.
- `/signals`: `createExpressionRules(model, { eval, onError, colonIdentifiers })` returns
  `evalVisible`, `evalText` and `evalDisabled`. A registration's options replace the factory's per
  key, and its `eval` whole. `prepare` parses with `eval-core`'s `parse`, runs `guardIdentifiers`,
  compiles, and builds the rule's context by `createRuleContext(resolved.eval)`; the closure calls
  `applyErrorPolicy` outermost. `evalText` writes `metadata(path, TEXT, …)`, `TEXT` a plain key
  created once at module scope.
- The shared core, `@zvenigora/ng-eval-forms`, exports `toVisible`, `toText`,
  `ExpressionErrorPolicy`, `applyErrorPolicy`, `createFieldContext` and `guardIdentifiers`.
  `applyErrorPolicy` rethrows a `SignalContextWriteError` before any policy, and returns a function
  policy's return.
- `eval-template` 0.1.0, Phase 17's [§ 9](../eval-template/plan.md#9-contract-after-this-lands):
  `compileTemplate(text, options?)` and
  `renderTemplate(template, context?, { onError, onErrorPrint })`; a template compiled with
  `contextReadOnly` on refuses a caller's `EvalContext`, and its case check refuses a
  case-insensitive signal context whichever mode the template was compiled in. Its
  [§ 3.8](../eval-template/plan.md#38-what-phase-18-needs-from-010s-shapes) is what this phase
  builds on.
- The gate at d3366da: `eval-core` 3566, `eval-signals` 478, `eval-forms` 397, `eval-rules` 620,
  `demo` 31 and `eval-template` 1151, 7 projects; doc-links 494 files, 3787 links, 27 published, 0
  dangling; release-tags 60 rows, 70 tags, 0 failing.

### 1.2 Findings that shape the plan

Each names the row of [§ 1.3](#13-mechanism-questions-measured) it is read from.

1. **`ParserService` says whether the provider is on** (M1). `parserOptions.colonIdentifiers` is
   `true` under `provideColonIdentifiers()`, and the key is absent without it. So `/reactive` can
   give the template the setting its rules are compiled under (reading 15) by reading
   `parserOptions.colonIdentifiers === true` once per bind.
2. **A case-sensitive template accepts `/signals`' rule context, and only while the rule's `eval`
   leaves `caseInsensitive` absent or `false`** (M2). `createRuleContext` builds the context
   `createFieldContext({}, {}, ruleOptions)` builds, its lookups replaced, and over it a
   case-sensitive template rendered for `eval` `undefined`, `{}` and `{ caseInsensitive: false }`,
   and threw for `true`, `0`, `null` and `1`: `eval-template` refuses at every render an own
   `caseInsensitive` that is set and not a boolean. A case-insensitive template threw for every one,
   since the store is not a `Registry`. Over an `EvalContext`, a template compiled with the default
   `contextReadOnly` threw. So P9: a template rule throws at registration for any resolved
   `eval.caseInsensitive` but `undefined` and `false`.
3. **No sanitizer applies to a style binding** (M4). Angular compiles `[style]` to its style-map
   instruction and `[style.background-image]` to its style-property instruction, neither passed a
   sanitizer; only `[attr.style]` is passed one, `ɵɵsanitizeStyle`. And
   `DomSanitizer.sanitize(SecurityContext.STYLE, …)` returned `url(javascript:alert(1))` and
   `url(https://x.test/a.png)` unchanged. So the allow-list of Q50 is the only restriction a `style`
   map passes through, and Q52's README sentence on `url(…)` stands as written.
4. **Three sets of whitespace differ** (M6). JavaScript's `\s` takes NBSP, U+3000, U+2028 and the
   BOM, and not U+0085, U+200B, U+001F or NUL. A test of `≤ U+0020`, the alternative P11 weighed as
   Angular's, takes U+001F and NUL and nothing above the space; the script computes it, and does not
   run Angular's class parser. HTML's ASCII whitespace is TAB, LF, FF, CR and space, and not VT. P11
   takes HTML's.
5. **A function policy at a template observes, and `'undefined'` contains a write error** (F-a, read
   from the source). `eval-forms`' function policy returns the property's value; `eval-template`'s
   is called and its return is not printed, `onErrorPrint` is. And `eval-template`'s `'undefined'`
   contains every failure, a `SignalContextWriteError` among them, where `applyErrorPolicy` rethrows
   one before any policy. So reading 14's "passed through" needs `eval-forms` to hand the render a
   policy of its own, P14 ([§ 3.5](#35-the-error-policy-at-a-template)). Phase 17's § 3.8 row 4
   anticipated the rethrow.
6. **A plain metadata key notifies on an equal list; a managed key need not** (F-b, M8). Each of the
   seven Angular 22 releases read builds a plain key's value as `computed(() => logic.compute(ctx))`
   with the default equality, so a fresh array equal to the last one notifies.
   `createManagedMetadataKey(create)`, public since 22.0, hands `create` that `computed` once per
   field node, in the node's injection context, and the key reads as what `create` returns: a
   `computed` over it with an equality of its own holds reading 17, for each item of an array field
   separately. A memo in the rule's logic does not: one logic serves every item of an array
   registration, and the items' lists displace each other ([§ 3.7](#37-equal-values-do-not-notify)).

### 1.3 Mechanism questions, measured

**Revision 1's run**, 2026-12-09, in the reviewing chat's sandbox, not pinned: Node v22.23.5, the
workspace's Angular 22.2.3, the bundles built from d3366da with
`npx nx build <pkg> --skip-nx-cache`, whose SHA-256 begin `e37e53f3bd3ec715` (`eval-core`, the
0.16.2 bundle of Phase 17's step 1), `01132b53425bb372` (`eval-template`), `e57fb7065e70f44a`
(`eval-forms`) and `f8ebd99eef3b84de` (`eval-signals`). Three scripts load the bundles through a
resolve hook: `reg.mjs` registers `hook.mjs`, which maps each `@zvenigora` package to its built
`fesm2022` file and resolves Angular, `rxjs` and `acorn` from the repository; `measure.mjs` runs M1,
M2, M4 and M6. A fourth, `measure-8.mjs`, runs M8 against the Angular a folder's `node_modules`
holds. Each prints and writes nothing. Step 1 ran them on the bundles its gate built and pinned the
scripts and their output in `m18-1a`, each file named with its SHA-256
([SR47](../standing-rules.md#sr47)).

**Step 1's run**, 2026-12-09, on the maintainer's machine, pinned in `m18-1a`: Node v26.4.0 on
Windows, the workspace's Angular 22.2.3, the bundles step 1's gate built at 695aace. Each of the
four bundles' SHA-256 begins with the prefix Revision 1's run printed. `measure.mjs` printed
Revision 1's output from its second line on, and `measure-8.mjs`, run with `NG_ROOT` the repository,
printed `angular 22.2.3 forms 22.2.3` on its first line and Revision 1's rows after it. No row
differs from Revision 1's, and none contradicts a decision of
[§ 2](#2-decisions--recorded-not-reopened). One line of `reg.mjs` changed before the run, so that it
loads the hook on Windows: it passes `register` the specifier `'./hook.mjs'` with `import.meta.url`,
where Revision 1's built a file URL from the hook URL's pathname. Step 1's commit body gives the
SHA-256 of the four scripts and of their output.

| # | Question | Answer | Script |
| :--- | :--- | :--- | :--- |
| M1 | Does `ParserService` expose the provider's colon-identifier setting? | Finding 1. `parserOptions` has no `colonIdentifiers` key without the provider, and `colonIdentifiers: true` under `provideColonIdentifiers()` | `measure.mjs` |
| M2 | Does a template accept `/signals`' rule context, for each `eval` a registration can resolve? | Finding 2. Seven `eval` values under each template mode: 3 of 14 rendered `a2b`, all case-sensitive; 11 threw a `TypeError`, each message naming what the case check read | `measure.mjs` |
| M3 | The refusal's message under `caseInsensitive`, and the entry for its lift | Not measured: P13, the message in [§ 3.4](#34-the-template-at-signals), and E13, opened by step 1 | — |
| M4 | What does Angular's style binding do with a `url(…)` value? | Finding 3. The compiled update block of a JIT component with four bindings, and `DomSanitizer.sanitize` over two values | `measure.mjs` |
| M5 | Where is the `style` allow-list given, and its type? | Not measured: P10 | — |
| M6 | Which whitespace does a `class` string split on? | Finding 4. Fourteen characters, each against `\s`, a `≤ U+0020` test and HTML's ASCII whitespace, the last two computed by the script | `measure.mjs` |
| M7 | The demo's pages | Not measured: P12 | — |
| M8 | Which metadata-key routes does each Angular that `/signals` supports offer, and which holds reading 17? | Finding 6. Read from seven `@angular/forms` tarballs, 22.0.0, 22.0.8, 22.1.8, 22.2.3, 22.2.7, 22.3.3 and 22.4.0-next.1: each exports `createManagedMetadataKey`, and each builds a plain key's `computed` and hands a managed key's `create` its own, by the same source lines in each. Run on 22.0.0 and 22.3.3, and by step 1 on the workspace's 22.2.3: below | `measure-8.mjs` |

M8's run, the same on 22.0.0, 22.2.3 and 22.3.3. Each row is a `computed` downstream of the key's
signal,
counting its runs over three reads: the first; after a change the rule reads whose list is equal;
after one whose list differs on the field `x`. The array field `items` has two items, each with its
own list.

| Key | Field | Runs after read 1, 2, 3 |
| :--- | :--- | :--- |
| Plain, `createMetadataKey()` | `x` | 1, 2, 3 |
| Managed, `create` returning `computed(() => data(), { equal })` | `x` | 1, 1, 2 |
| Plain, with a memo in the rule's logic | `x` | 1, 1, 2 |
| Managed | `items[0]`, `items[1]` | 1, 1, 1 each |
| Plain, with a memo in the rule's logic | `items[0]`, `items[1]` | 1, 2, 3 each |

The two items' managed signals are distinct objects.

## 2. Decisions — recorded, not reopened

From the design, session 3
([§ 3](../eval-template/design-session.md#3-phase-18--an-eval-forms-minor) and
[§ 4](../eval-template/design-session.md#4-the-questionnaire) of the record), by question:

| Decision | Q |
| :--- | :--- |
| `eval-forms` 0.10.0 alone; `eval-template` a required peer, `>=0.1.0 <0.2.0`; `eval-forms`' `eval-core` floor `>=0.16.2`; a demo step before the release step | Q53, Q54 |
| The three properties at both entry points: `FieldSchema` keys and `FieldProperties` signals at `/reactive`; `evalTemplate`, `evalClass` and `evalStyle`, with `TEMPLATE`, `CLASS` and `STYLE` beside `TEXT`, at `/signals` | Reading 11 |
| `toClassList` and `toStyleMap` exported from the package's root | Reading 12 |
| A template text, compiled once per binding or registration; a render never parses | Q13, Q26, reading 13 |
| One `template` options object, at `bindFieldProperties` and at `/signals`' factory and registration, a registration's replacing the factory's whole | Q47, narrowed by P8 |
| A template with compile problems is refused at binding or registration by an `Error` listing every problem; no new error class | Q48 |
| `contextReadOnly: false`; the field's signal context refuses a write, and `SignalContextWriteError` leaves every policy; `onError` passed through, default `'undefined'` | Reading 14, made exact by P14 |
| The template's colon-identifier setting follows the rules' switch at each entry point | Reading 15 |
| `/reactive`'s template signal built in `eval-forms`, with an empty `dependencies`; no `eval-signals` release | Reading 16 |
| A template rule under `caseInsensitive` at `/signals` throws at registration; a register entry for an `eval-template` minor that lifts it | Q46, made exact by P9 |
| `class`: a `readonly string[]`, deduplicated, first-seen order, from a string, an array of strings or an object's truthy keys, `[]` for anything else; never throws | Q49 |
| `style`: from an object only; keys matched exactly against the host's allow-list, others dropped silently; a string value kept, a number as `String(value)`, others dropped; never throws | Q50 |
| No allow-list gives `{}`, with no throw | Q51 |
| Values unrestricted; the README states the `url(…)` limit | Q52 |
| An equal list or map does not notify | Reading 17 |
| The plan at `docs/forms/phase-18-plan.md` | Reading 18 |

From this plan's measurements, decided by the maintainer on 2026-12-09, P8 to P13 at 20:26 in one
block and P14 at 20:28, each as recommended. The wording of each is Claude's; the alternative is the
one put with it.

| Decision | P |
| :--- | :--- |
| The `template` object omits `colonIdentifiers` too, as well as `contextReadOnly` and `caseInsensitive`; any of the three set to a value other than `undefined` throws at binding or registration, naming the key. It corrects Q47's wording, which named two. The alternative was a per-template override | P8 |
| A template rule throws at registration when its resolved `eval.caseInsensitive` is anything but `undefined` or `false`: `true` and every value that is not a boolean, since `eval-template` refuses `0`, `null` and `1` at every render (M2). The alternative refused only a truthy value and stripped a falsy one | P9 |
| The allow-list is `styleProperties: readonly string[]`, an option of `bindFieldProperties` and of `/signals`' factory and registration, a registration's replacing the factory's; `toStyleMap(value, allowed)`; absent gives `{}` (Q51); a value that is not an array, or an entry that is not a string, throws at binding or registration. The alternatives were a `ReadonlySet`, or a wrong type read as `{}` | P10 |
| `toClassList` splits on HTML's ASCII whitespace, TAB, LF, FF, CR and space, and drops empty names (M6). The alternatives were Angular's `≤ U+0020` and JavaScript's `\s` | P11 |
| Two new demo pages, "template, class and style", one under `forms-reactive` and one under `forms-signals`. The alternative was a configured-form use case | P12 |
| Claude writes the refusal's message ([§ 3.4](#34-the-template-at-signals)); step 1 opens E13, the lift by an `eval-template` minor. The wording approved said "the plan's first commit", written before Revision 1 became a commit of its own; the maintainer confirmed step 1 on 2026-12-09 | P13 |
| `eval-forms` hands `renderTemplate` a policy of its own: `'throw'` as `'throw'`; `'undefined'` as a function that rethrows a `SignalContextWriteError` and returns nothing; a function `f` as one that rethrows that error and otherwise calls `f`, its return ignored. At a template a function policy observes only, and the failed macro or block prints `onErrorPrint` (F-a). The alternative rendered with `'throw'` inside `applyErrorPolicy`, the function's return replacing the whole text, which loses per-macro containment and `onErrorPrint` | P14 |

Readings stated with them, which drew no objection: `/reactive` reads
`ParserService.parserOptions.colonIdentifiers === true` once per bind; at `/signals` a template
rule's `eval` reaches only its context, since the template's walks take the template's own compiled
options; and the README's `url(…)` sentence stands as Q52 has it.

From step 2, decided by the maintainer on 2026-12-10, as recommended. The wording is Claude's; the
alternative is the one put with it.

| Decision | P |
| :--- | :--- |
| `toClassList` splits each key of an object whose value is truthy as it splits a string, on HTML's ASCII whitespace, and drops an empty name, so `{ 'btn btn-primary': true }` gives `btn` and `btn-primary`. It corrects § 3.6's wording, which read each key as one name. The alternative kept that reading, whitespace and `''` included | P15 |

From step 4, decided by the maintainer on 2026-12-11, as recommended. The wording is Claude's; the
alternative is the one put with it.

| Decision | P |
| :--- | :--- |
| The three helpers of § 3.1 live in `/reactive`, unexported, and the root exports only `FieldTemplateOptions`; step 6 decides how `/signals` reaches the same behaviour. It corrects § 3.1, which put them in the shared core, unexported, where no entry point can import them: `m18-4a`'s probe B1 imports a file of the core's `src/lib` from `/reactive` by a relative path, and the build fails with TS6059, the file outside `rootDir`. The alternative exported the helpers from the root | P16 |

From step 5, decided by the maintainer on 2026-12-11, as recommended. The wording is Claude's; the
alternative is the one put with it.

| Decision | P |
| :--- | :--- |
| `/signals` writes again the helpers of `/reactive` it needs, with the same rows: step 3's equality functions for `class` and `style` at step 5, and step 4's template helpers at step 6. The alternative exported them from the root, as published functions | P17 |

## 3. Design of 0.10.0

The record's [§ 3](../eval-template/design-session.md#3-phase-18--an-eval-forms-minor) is the
design. This section adds where each part lives, and what P8 to P17 and the findings make exact.
File names under `src/lib/` are proposals until the step that writes them.

### 3.1 Where each part lives

- The shared core, `@zvenigora/ng-eval-forms`: `toClassList` and `toStyleMap` beside `toVisible` and
  `toText` (reading 12), and the type of the `template` object, `FieldTemplateOptions`. Revision 1
  put three internal helpers here too, unexported, for both entry points to call: one that reads a
  `template` object into compile and render options and throws for P8's keys, one that compiles a
  template text and throws Q48's `Error`, and one that turns an `ExpressionErrorPolicy` into the
  render's policy, P14. No entry point can import them there, so they live in `/reactive`'s
  `field-template.ts`, with the signal of § 3.3 (P16), and `/signals` writes them again, in its
  `template-rule.ts` (P17, step 6).
- `/reactive`: `FieldSchema` gains `template`, `class` and `style`; `FieldProperties` an
  `EvalSignal<string>`, an `EvalSignal<readonly string[]>` and an
  `EvalSignal<Readonly<Record<string, string>>>`; `bindFieldProperties`' options gain `template` and
  `styleProperties`.
- `/signals`: `ExpressionRuleOptions` gains `template` and `styleProperties`; `ExpressionRules`
  gains `evalTemplate`, `evalClass` and `evalStyle`; the module gains `TEMPLATE`, `CLASS` and
  `STYLE` beside `TEXT`.

### 3.2 The `template` object

`FieldTemplateOptions` holds `compileTemplate`'s keys but `contextReadOnly`, `caseInsensitive` and
`colonIdentifiers`, and `onErrorPrint`: `start`, `end`, `output`, `nestedBlocks`, `nestedValues`,
`stopOnErrorCount`, `maxNestedLevel` and `onErrorPrint` (Q47, P8). The helper takes `onErrorPrint`
out for the render, throws for any of P8's three keys whose value is not `undefined`, with a message
naming the key and saying `eval-forms` sets it, and hands the rest to `compileTemplate`, so an
unknown key and a value of the wrong type throw with `eval-template`'s own messages. It then sets
`contextReadOnly: false`, `caseInsensitive: false`, and `colonIdentifiers` from the entry point
(reading 15). A `template` value that is not a plain object throws at binding or registration.

A template text that is not a string throws at binding or registration, as a rule that is not a
string does at `/reactive` today. A text with problems throws Q48's `Error`: its message names the
field at `/reactive` and `evalTemplate` at `/signals`, and lists each problem as its `code`,
`offset` and `message`, one to a line, in the order `compileTemplate` returned them. No error class
is exported (Q48).

### 3.3 The template at `/reactive`

- Compiled at `bindFieldProperties`, in the check that runs before the mirror is built, so a refused
  template opens no subscription; its `colonIdentifiers` is
  `parser.parserOptions.colonIdentifiers === true`, read once per bind from the `ParserService` the
  rules are parsed through (finding 1, reading 15).
- The property is an `EvalSignal<string>` built in `eval-forms` (reading 16): a `computed` that
  reads a version signal and renders the compiled template over the field's context, with
  `renderTemplate`'s options `{ onError: P14's policy, onErrorPrint }`. `invalidate()` bumps the
  version; `destroy()` marks it destroyed, after which it reads `''`, as a destroyed `text` does
  through `toText`; `dependencies` is an empty set. Its reads are the signal context's, so a change
  to a value a macro read recomputes it, and an untaken branch reads nothing (Phase 17's finding
  16).
- The field's one context, which its `visible`, `text`, `class` and `style` signals share:
  `renderTemplate` unwinds the scope stack after each macro (Phase 17's finding 15), so a render
  leaves the context as it found it, as `eval-signals`' `eval-signal.ts` unwinds for a rule.
- `destroy()` of the binding reaches it as it reaches the others, through the `created` list.

### 3.4 The template at `/signals`

- `evalTemplate(path, text, options?)` compiles at registration, in `prepare`'s place, with
  `colonIdentifiers` from the resolved option (reading 15), and writes
  `metadata(path, TEMPLATE, () => …)`, `TEMPLATE` a plain key of `string`: a string's equality is
  `Object.is`, so an equal text does not notify.
- Before compiling, it reads the resolved `eval` (P9): a `caseInsensitive` that is neither
  `undefined` nor `false` throws, with the message below, Claude's (P13), where `<value>` is the
  value as `String` prints it. The check reads the resolved `eval`, so a factory's `caseInsensitive`
  reaches it and a registration's `eval: {}` lifts it, as a registration's `eval` replaces the
  factory's whole today.
- The context is `createRuleContext(resolved.eval)`, one per registration per `form()`; the render's
  options are `{ onError: P14's policy, onErrorPrint }`. The resolved `eval` reaches the context
  only: the template's walks take the options it was compiled with (the reading stated with P8 to
  P14).
- The `LogicFn` renders; it does not call `applyErrorPolicy`, since the render applies P14's policy
  per macro.

```text
evalTemplate: a template rule's eval.caseInsensitive must be absent or false, and is <value>:
@zvenigora/ng-eval-template 0.1.0 renders over a case-sensitive context only.
```

The message is one line: the fence breaks it at the space after the colon.

### 3.5 The error policy at a template

`eval-forms`' `onError` resolved as today, `'undefined'` by default, becomes the render's `onError`
(P14):

| `eval-forms`' policy | The render's policy |
| :--- | :--- |
| `'throw'` | `'throw'` |
| `'undefined'` | `(error) => { if (error instanceof SignalContextWriteError) throw error; }` |
| A function `f` | The same, then `f(error)`, its return ignored |

A `SignalContextWriteError` therefore leaves the render under every policy, as Phase 17's § 3.8 row
4 has a function policy's throw leave it, and leaves the property, as it leaves every property today
(reading 14). A failed macro or block prints `onErrorPrint`. What a function policy returns is not
printed: at a template it observes, where at a rule its return is the property's value, and the
README says so. The `instanceof` is `applyErrorPolicy`'s own, against the `eval-signals` the package
imports.

### 3.6 The `class` and `style` coercions

- `toClassList(value)`: a string is split on TAB, LF, FF, CR and space, and empty names are dropped
  (P11); an array of strings has each element split the same way, and an array holding anything else
  gives `[]`; any other object gives each own enumerable string key whose value `toVisible` reads as
  true, each key split the same way (P15); `null`, `undefined` and every other value give `[]`. The
  names are deduplicated in the order
  they first appear (Q49). It never throws (Q49): an object whose key read throws is read as a value
  of the wrong shape, and gives `[]`.
- `toStyleMap(value, allowed)`: an object that is not an array gives its own enumerable string keys
  that `allowed` holds, matched exactly; a string value is kept, a number becomes `String(value)`,
  and any other value drops its key. Anything but such an object gives `{}`, and `allowed` absent or
  empty gives `{}` (Q50, Q51). It never throws (Q50), by the same reading as `toClassList`. The
  result is a new plain object.
- At both entry points a `class` or `style` rule is an expression, checked and compiled as
  `visible`'s is, and its coercion runs downstream of its policy, so a value of the wrong shape
  reaches no `onError` (Q49).
- `styleProperties` is read once, at binding or registration (P10): not an array, or an entry that
  is not a string, throws there with a message naming the option.

### 3.7 Equal values do not notify

Reading 17, by entry point:

- `/reactive`: `coerce` gains an optional equality, and `class` and `style` pass one, element by
  element with `Object.is` for a list and key by key for a map; the outer `computed` then does not
  notify on an equal value.
- `/signals`: `CLASS` and `STYLE` are managed keys,
  `createManagedMetadataKey((state, data) => computed(() => data(), { equal }))`, so each field
  node, each item of an array field among them, holds one `computed` with that equality (finding 6,
  M8). The two equality functions are `/reactive`'s, written again in `/signals`'
  `class-style-keys.ts` (P17). A consumer reads `f.x().metadata(CLASS)()`, as it reads
  `TEXT`. The memo in the logic is not
  taken: M8's array rows notify on every read.

### 3.8 The package

- `package.json`'s peers gain `@zvenigora/ng-eval-template` `>=0.1.0 <0.2.0`, and
  `@zvenigora/ng-eval-core` becomes `>=0.16.2 <0.17.0` (Q53), in the step that first imports
  `eval-template`, step 4, with the README's `## Install`.
- The root `eslint.config.mjs` lets `scope:forms` depend on `scope:template`; the package's own
  `@nx/dependency-checks` reads the new peer. `tsconfig.base.json` already maps
  `@zvenigora/ng-eval-template`, and Jest resolves it from source.
- No `@angular/platform-browser` peer: the package sanitizes nothing, and a `style` map reaches
  Angular's `[style]` binding as the host writes it (finding 3).

### 3.9 Out of scope, and where it goes

| Not in 0.10.0 | Goes to |
| :--- | :--- |
| A template rule under `caseInsensitive` at `/signals` | [E13](../backlog.md#e13), opened by step 1: an `eval-template` minor that lifts its refusal of a case-insensitive signal context, then `eval-forms` lifts P9's ([SR51](../standing-rules.md#sr51)) |
| A template text from an expression, a `style` given as CSS text, a dynamic `disabled` reason | Nothing: none was asked, and each is additive later |
| What `eval-template` 0.1.0 refuses | [E12](../backlog.md#e12), as Phase 17 left it |

### 3.10 What a later minor needs from 0.10.0's shapes

| Later need | What 0.10.0 must already be | Where |
| :--- | :--- | :--- |
| E13's lift | A refusal at registration today (P9), so admitting a case-insensitive template is additive | Step 6's rows |
| A new template option | The `template` object handed to `compileTemplate`, which refuses an unknown key | § 3.2 |
| `caseInsensitive` or `colonIdentifiers` per template | Refused today (P8), so admitting either is additive | Step 4's and step 6's rows |
| A `class` or `style` shape now read as empty | The coercions never throw, so admitting a shape later changes a `[]` or `{}` into a value, which a consumer reading the type already handles | Step 2's rows |

## 4. Work breakdown

One step per session and per commit ([SR2](../standing-rules.md#sr2),
[SR34](../standing-rules.md#sr34)); the gate after each ([SR8](../standing-rules.md#sr8)); the
`code-reviewer` before each commit that changes a file under `modules/` or `tools/`
([SR33](../standing-rules.md#sr33)), but for the files under `apps/demo` in step 8
([SR49](../standing-rules.md#sr49)). Behaviour is written test-first
([SR13](../standing-rules.md#sr13)), and every new check gets a probe, applied alone and read case
by case ([SR15](../standing-rules.md#sr15), [SR16](../standing-rules.md#sr16)). `eval-forms`' count
moves in steps 2 to 7, and `demo`'s in step 8; the other projects' counts do not move
([SR10](../standing-rules.md#sr10)). No step times anything.

The `step` skill reads a plan's state from this table and from the last step with a recorded
**Outcome**: each step's section ends with that bullet, written in the step's own commit. Every
step's list holds this plan, the skill, and the lines that say which step is next, in `CLAUDE.md`,
`ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`. A step
that adds a line under the CHANGELOG's `[Unreleased]` names it in its Outcome
([SR11](../standing-rules.md#sr11)).

| Step | Subject | Files | Ships in |
| :--- | :--- | :--- | :--- |
| 1 | The measurements pinned, the plan active, E13 | This plan, `docs/eval-template/design-session.md`, the skill, `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog.md`, `docs/backlog-history.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | No package |
| 2 | The coercions | `modules/eval-forms/src/lib/coercion.ts`, `coercion.spec.ts`, the root barrel, `src/export-list.spec.ts` (`UNDOCUMENTED` until step 7), `CHANGELOG.md`; `docs/eval-template/design-session.md` for P15 (Revision 2) | `eval-forms` 0.10.0 |
| 3 | `/reactive`'s `class` and `style` | `reactive/src/lib/field-schema.ts`, its specs, `CHANGELOG.md`; the README's sentences and the root `README.md`'s row that the new properties make false ([SR31](../standing-rules.md#sr31)) | `eval-forms` 0.10.0 |
| 4 | `/reactive`'s template | `field-schema.ts` and its specs, the template's helpers (`reactive/src/lib/field-template.ts`, P16), `FieldTemplateOptions` (`src/lib/field-template-options.ts`), the root barrel and `src/export-list.spec.ts`, `package.json`, the README's `## Install` and `## Versions` and its sentences the new property makes false, the root `README.md`'s row and `## Install` ([SR31](../standing-rules.md#sr31)), the root `eslint.config.mjs`, `CHANGELOG.md`; this plan's § 2 and § 3.1 and `docs/eval-template/design-session.md` for P16 (Revision 3) | `eval-forms` 0.10.0 |
| 5 | `/signals`' `class` and `style` | `signals/src/lib/rules.ts`, `class-style-keys.ts` (a sibling of `text-key.ts`, holding `CLASS` and `STYLE`), `rules.spec.ts` and `rules.invocation-count.spec.ts`, the `/signals` barrel and its spec, `src/export-list.spec.ts`, the README's sentences the new registrars make false and the root `README.md`'s row ([SR31](../standing-rules.md#sr31)), `CHANGELOG.md`; this plan's § 2 and § 3.7 and `docs/eval-template/design-session.md` for P17 (Revision 4) | `eval-forms` 0.10.0 |
| 6 | `/signals`' template | `rules.ts`, `template-rule.ts` (the template's helpers, written again, P17), the comment in `/reactive`'s `field-template.ts` that names this step, the key file, their specs, the barrel's spec, `src/export-list.spec.ts`, the README's sentences the new registrar makes false and the root `README.md`'s row ([SR31](../standing-rules.md#sr31)), `CHANGELOG.md` | `eval-forms` 0.10.0 |
| 7 | The README | `modules/eval-forms/README.md`, both entry points' `readme-examples.spec.ts`, `src/export-list.spec.ts` (`UNDOCUMENTED` emptied, step 2's `pending-readme` reason removed), `CHANGELOG.md`, `SECURITY.md` if a limit is copied there, `tools/published-links.txt` if a link into the repository is added | `eval-forms` 0.10.0 |
| 8 | The demo pages | Under `apps/demo/src/app/`: two pages and their specs (P12), `registry.ts`, the files Phase 17's step 7 changed to add a page, and the registrars page and its spec (the maintainer's reading); the README's heading the registrars page links to, and a comment in its `/signals` block (8a); 8b's Outcome and progress sweep | No package: the demo ships in none |
| 9 | The release commit | The previous release commit's list (eval-forms 0.9.0's, 7d9d488, and `eval-template` 0.1.0's, 384c9ca), adapted: `package.json`, `CHANGELOG.md` (line 3, [SR52](../standing-rules.md#sr52)), the README's publication sentences and Sibling packages, the root `README.md` and `CHANGELOG.md`, `SECURITY.md`, `CONTRIBUTING.md`, `docs/release-history.md`, `CLAUDE.md`, `docs/backlog-history.md` | The release, `eval-forms` 0.10.0 |
| 10 | The post-publish record | `docs/backlog.md` (the Publication status row), `docs/backlog-history.md`, `docs/release-history.md`, `ROADMAP.md`, `CLAUDE.md`, `docs/README.md`, this plan, `docs/backlog-in-flight.md` | No package |
| 11 | The retrospect | § 9 and § 10 of this plan, `docs/standing-rules.md` if a rule is promoted, the state lines | No package |

### Step 1 — The measurements pinned, the plan active, E13

- Run `measure.mjs` on the bundles the gate builds, and `measure-8.mjs` with `NG_ROOT` the
  repository, on the maintainer's machine, each alone, output into `m18-1a`; pin the four scripts
  and the two outputs by SHA-256 in the step's commit body ([SR47](../standing-rules.md#sr47)).
  Write into § 1.3 any row that differs from Revision 1's, and read § 2 against the rows: a decision
  a row now contradicts goes back to the maintainer, and is not adjusted in place.
- Open [E13](../backlog.md#e13), Package forms and template, Kind decision, not scheduled
  ([SR48](../standing-rules.md#sr48)): P9's refusal, and the `eval-template` minor whose lift comes
  first. The live count moves from 33 to 34, in `docs/backlog-history.md`'s *Unreleased* row and
  `docs/backlog-in-flight.md`'s counts. The step greps the register for entries that send work to
  Phase 18.
- Point `CLAUDE.md` and the skill at this plan as the active one; `ROADMAP.md`, `docs/README.md`,
  `docs/release-history.md` and `docs/backlog-in-flight.md` name step 1 done and step 2 next.
- Record the gate's baseline counts.

**Exit criteria**: every row of § 1.3 ran on the gate's bundles, and each output's line 1 names its
Node and Angular; no decision of § 2 is contradicted, or the step stopped; E13 is in the register
with its index row; doc-links and release-tags are green; the gate is green with every project's
count unchanged.

**The wrong implementation** ([SR20](../standing-rules.md#sr20)): a row copied from Revision 1
without its script run on the gate's bundles; and `measure-8.mjs` run against an `@angular/forms`
other than the workspace's, which its first line names.

- **Outcome** (2026-12-10, Revision 1). Every row of § 1.3 ran again in `m18-1a` on the gate's
  bundles, built at 695aace, under Node v26.4.0 and Angular 22.2.3 (§ 1.3, "Step 1's run"): no row
  differs from Revision 1's, M8's rows on 22.2.3 are its rows on 22.0.0 and 22.3.3, and no decision
  of § 2 is contradicted. One line of `reg.mjs` changed so that it loads the hook on Windows. The
  register gains [E13](../backlog.md#e13), a template rule at `/signals` under a case-insensitive
  `eval`, refused by P9 until an `eval-template` minor renders over a case-insensitive signal
  context; it is not scheduled ([SR48](../standing-rules.md#sr48)), and the live entries go from 33
  to 34. No entry in the register sends work to this phase. `design-session.md`'s opening, its § 3.2
  bullet and its § 6 row 3 say the plan is active and step 1 opened E13. `CLAUDE.md`, the skill,
  `ROADMAP.md`, `docs/README.md`, `docs/release-history.md` and `docs/backlog-in-flight.md` name
  this plan active, step 1 done and step 2 next, and `ROADMAP.md`'s table of phases gains Phase 18's
  row. The gate on the final tree, the counts steps 2 to 11 start from: `eval-core` 3566,
  `eval-signals` 478, `eval-forms` 397, `eval-rules` 620, `demo` 31 and `eval-template` 1151,
  unchanged; doc-links 495 files, 3870 links, 27 published, 0 dangling; release-tags 60 rows, 70
  tags, all annotated, 0 failing. Ships in no package.

### Step 2 — The coercions

`toClassList` and `toStyleMap` in the shared core, by § 3.6, exported from the root.
`src/export-list.spec.ts`' `UNDOCUMENTED` names both until step 7's README documents them.

**Exit criteria**
- Each clause of § 3.6 has a row: each of the five whitespace characters splits, and VT, NBSP and
  U+3000 do not (P11); an empty name is dropped; first-seen order and deduplication across a string,
  an array and an object; an array holding a number gives `[]`; an object's falsy values are dropped
  as `toVisible` reads them; an object's key holding a space is split, and an empty key dropped
  (P15); a key the allow-list lacks, one differing only in case (`Color` against
  `color`), and one written as `camelCase` (`backgroundColor` against `background-color`), are
  dropped (Q50); a number value becomes `String(value)` with no unit, and a boolean, an object and
  `null` drop their key; no allow-list and an empty one give `{}` (Q51).
- Neither throws: a row per coercion over a value whose key read throws, a getter, and one over a
  `Proxy` whose `ownKeys` throws.
- The gate green, `eval-forms`' count up by the new rows only.

**The wrong implementation**: `\s` for the split, which a row over NBSP turns red; a key matched
case-insensitively, which the `Color` row turns red; a coercion that lets a getter's throw out,
which the getter rows turn red.

- **Outcome** (2026-12-10, Revision 2). `toClassList` and `toStyleMap` are in `src/lib/coercion.ts`,
  by § 3.6, after `toText`, and the root exports both: its barrel exports that file whole, so the
  barrel is unchanged. Revision 2 records P15 (§ 2), the maintainer's on 2026-12-10: `toClassList`
  splits an object's key as it splits a string, and drops an empty one; § 3.6, this step's exit
  criteria and the record's § 3.3 follow it. `coercion.spec.ts` gains a case for each clause of
  § 3.6, each exit criterion's row among them, and two for P15. Each new case was red under at least
  one probe in `m18-2a`, each probe a wrong implementation applied alone by `probe.py`, its red
  cases written before it ran, and reverted from the index: among them `\s` for the split, a space
  as the only separator, keys matched case-insensitively or by their `camelCase` spelling, a number
  given a unit, and either coercion without its `catch`. The code review stopped the first pack on
  three shipped sentences, R1 to R3: the CHANGELOG line said "own keys" and named no function, and
  `toStyleMap`'s JSDoc named no function. `m18-2b` re-cut them, with R5's getter clause, in comments
  and the CHANGELOG only, so the code the probes ran is unchanged. Recorded, not fixed: R4, how an
  array with a hole or its own `Symbol.iterator` is read, which step 7 states; R8, short lines in
  § 3.6 and the record's § 3.3. `src/export-list.spec.ts`' `UNDOCUMENTED` allowlists both names
  under `pending-readme`, a reason only this copy has, which step 7 removes with the entries. The
  README's table still calls `toVisible` and `toText` "the two coercions": step 7 rewrites that row.
  The CHANGELOG's *Unreleased* gains an Added line for both ([SR11](../standing-rules.md#sr11)). No
  register entry is opened or fixed. The gate on the final tree: `eval-core` 3566, `eval-signals`
  478, `eval-forms` 432, `eval-rules` 620, `demo` 31 and `eval-template` 1151; doc-links 495 files,
  3872 links, 27 published, 0 dangling; release-tags 60 rows, 70 tags, all annotated, 0 failing.
  Ships in `eval-forms` 0.10.0.

### Step 3 — `/reactive`'s `class` and `style`

`FieldSchema.class` and `FieldSchema.style`, each an expression checked by `validate` as `visible`
is; `FieldProperties.class` and `.style`, each `coerce`d with § 3.7's equality; `styleProperties` on
the options, checked once (P10).

**Exit criteria**
- A `class` and a `style` row each recompute when a value the expression read changes, and a
  downstream `computed` does not run again when the coerced value is equal (reading 17). A `style`
  rule with no `styleProperties` gives `{}` (Q51).
- `styleProperties` that is not an array, and one with a non-string entry, throw at bind with the
  option's name; a `class` or `style` rule that is not a string throws as `visible`'s does;
  `guardIdentifiers` refuses an `Object.prototype` name in each.
- A rule that throws goes to `onError`, and a value of the wrong shape does not reach it (Q49).
- `destroy()` releases the new signals; the teardown count rows count them.

**The wrong implementation**: `coerce` with no equality, which the downstream-count rows turn red;
`styleProperties` read per evaluation, which a row mutating the array after bind turns red.

- **Outcome** (2026-12-11, Revision 2). `FieldSchema` gains `class` and `style`, each an expression
  `validate` checks as it checks `visible`: a rule that is not a string throws, and
  `guardIdentifiers` refuses an `Object.prototype` name in it. `FieldProperties` gains `class`, an
  `EvalSignal<readonly string[]>` coerced by `toClassList`, and `style`, an
  `EvalSignal<Readonly<Record<string, string>>>` coerced by `toStyleMap` with the names the new
  option `styleProperties` lists. `coerce` gains an optional equality, and `class` and `style` pass
  § 3.7's: a list element by element, in order, and a map key by key, in any order, each value by
  `Object.is`. `styleProperties` is read once, after the schema's checks: `undefined` is absent, and
  anything else that is not an array, `null` among them, or an entry that is not a string, a hole
  among them, throws naming the option (P10); the bind keeps a copy. A rule's error is handled as
  `visible`'s is: the exit criterion's "goes to `onError`" holds for an error the rule's evaluation
  throws, while a write violation passes every policy, as the README's
  [When a rule fails](../../modules/eval-forms/README.md#when-a-rule-fails) says of every rule.
  `field-schema.spec.ts` gains a case for each exit criterion and one for the write violation, and
  its rows that reject a non-string rule and an `Object.prototype` identifier take `class` and
  `style`; the teardown fixture gains a `class` and a `style` rule, so the count rows count four
  properties a field, and `field-schema.teardown-throw.spec.ts` counts four signals. Each new or
  changed case was red under at least one probe, each a wrong implementation applied alone by
  `probe.py`, its red cases written before it ran, and reverted from the index: in `m18-3a`, the new
  specs over the old code, `coerce` with no equality, a list compared as a set, a map compared over
  one side's keys or by its JSON, `styleProperties` read per evaluation, left unchecked, `null` read
  as absent, a hole skipped, checked only beside a `style` rule, and absent read as no restriction;
  and `class` and `style` left out of `validate`, out of the teardown list or out of `onError`,
  given a coercion that throws on a value of the wrong shape, or left uncoerced. `m18-3a`'s code
  review stopped the commit on the CHANGELOG line, which said a rule that throws goes to `onError`;
  it measured an assigning `class` and `style` rule whose `SignalContextWriteError` a function
  `onError` never saw. The re-cut, `m18-3b`, is Claude's pre-flight miss, not a fix round: the line
  names the policy as `visible`'s, the write-violation case joins the spec, red in `m18-3b` over the
  old code and under a coercion that blanks the error. Its Minors: the README's sentences that a new
  property makes false are fixed here, not at step 7 ([SR31](../standing-rules.md#sr31)), and so is
  the root README's row; no row pins that `styleProperties` is read before the mirror opens (the
  `catch` releases a mirror opened before a later throw, so a count of observers cannot tell the two
  orders apart), so this Outcome does not claim it; a comment on the style map's equality now names
  an inherited member. The CHANGELOG's *Unreleased* gains an Added line
  ([SR11](../standing-rules.md#sr11)). No register entry is opened or fixed. The gate on the final
  tree: `eval-core` 3566, `eval-signals` 478, `eval-forms` 455, `eval-rules` 620, `demo` 31 and
  `eval-template` 1151; doc-links 495 files, 3877 links, 27 published, 0 dangling; release-tags
  60 rows, 70 tags, all annotated, 0 failing. Ships in `eval-forms` 0.10.0.

### Step 4 — `/reactive`'s template

The shared helpers of § 3.1, and `FieldSchema.template` by § 3.2, § 3.3 and § 3.5. The peers change
(Q53), and the root lint admits `scope:template`.

**Exit criteria**
- A template property renders, recomputes when a value a macro read changes, and reads nothing an
  untaken branch names (a lookup counting its keys); `invalidate()` recomputes it; after `destroy()`
  it reads `''`; `dependencies` is empty.
- A template with problems throws at bind with every problem in the message, before any subscription
  opens (the mirror's subscriber count); a text that is not a string throws.
- `template: { contextReadOnly: false }`, `{ caseInsensitive: false }` and
  `{ colonIdentifiers: true }` each throw naming the key (P8), and so does each with any other value
  but `undefined`; an unknown key throws with `eval-template`'s message.
- Under `provideColonIdentifiers()` a template reads `Q1:1`, and without it the same template is
  refused at bind (finding 1, reading 15).
- Each row of § 3.5's table: under `'undefined'` a failed macro prints `onErrorPrint` and the rest
  renders; under `'throw'` the property's read throws; a function sees each error once and what it
  returns is not printed; a write to the form's context leaves the read under all three as a
  `SignalContextWriteError`.
- An import of `@zvenigora/ng-eval-template` lints green from `modules/eval-forms`, and red with the
  root lint's line reverted (a probe).
- The gate green.

**The wrong implementation**: `onError` handed through unwrapped, which the write-error row under
`'undefined'` turns red; `colonIdentifiers` from the options rather than the parser, which the
provider rows turn red; a compile inside the `computed`, which a parse-count row turns red.

- **Outcome** (2026-12-11, Revision 3). `FieldSchema` gains `template`, a template text, and
  `FieldProperties` gains `template`, an `EvalSignal<string>` built in `eval-forms` (reading 16): a
  `computed` reads a version signal and renders the compiled template over the field's context;
  `invalidate()` bumps the version; `destroy()` lets go of the template and the context, after
  which it reads `''`; `dependencies` is an empty set. `bindFieldProperties`' new option `template`,
  typed by the root's new `FieldTemplateOptions`, is read once per bind, before the schema's checks:
  a value that is not a plain object, one of P8's keys set to a value other than `undefined`, or an
  `onErrorPrint` that is not a string throws, naming the option; the rest goes to `compileTemplate`
  with `contextReadOnly: false`, `caseInsensitive: false` and `colonIdentifiers` from
  `ParserService.parserOptions` (reading 15), and a compile of the empty text checks it whether or
  not a field has a template. `validate` compiles each field's template, so a text that is not a
  string, or one with problems, throws before the mirror subscribes, the message listing each
  problem's code, offset and message (Q48). The render's policy is § 3.5's (P14). Revision 3 records
  P16 (§ 2), the maintainer's on 2026-12-11: the helpers of § 3.1 live in `/reactive`'s
  `field-template.ts`. The peers gain `@zvenigora/ng-eval-template` `>=0.1.0 <0.2.0`, and
  `eval-core`'s floor is 0.16.2 (Q53); the root lint lets `scope:forms` depend on
  `scope:template`, and a probe that reverts that line turns `eval-forms`' lint red, as one that
  drops the new peer does. `field-schema.spec.ts` gains a case for each exit criterion, P8's rows
  over each key with `false`, `true` and `null`, rows for the option's other refusals, for a
  template naming an `Object.prototype` member, for options handed through, for a control no macro
  read, and for a member write `eval-core`'s blocklist refuses, beside its contrast;
  `field-schema.template-compile.spec.ts` counts `compileTemplate`'s calls; the teardown fixture
  gains a template, so the count rows count five properties a field. Each new or changed case was
  red under at least one probe, each a wrong implementation applied alone by `probe.py`, its red
  cases written before it ran, and reverted from the index: the new specs over the old code;
  `onError` handed through unwrapped; `colonIdentifiers` always off, and always on; the compile
  inside the `computed`, and after the mirror; P8's keys refused only when truthy, and `undefined`
  refused; the option checked only beside a template; `onErrorPrint` unchecked; no plain-object
  check; the options dropped; a `destroy()` that does not bump the version; a `computed` that does
  not read it; the template signal left out of the teardown list; a policy that rethrows every
  error, not only a `SignalContextWriteError`. `m18-4a`'s code review stopped the commit on the
  CHANGELOG's line that a write to the form's context throws `SignalContextWriteError` under every
  policy, measured false for a write `eval-core` refuses first ([A67](../backlog.md#a67)); the
  re-cut, `m18-4b`, scopes the line to an assignment the field's context refuses, as the exit
  criterion above is read here, and adds the blocklist row and its contrast. Its Minors: a
  `template` option holding `onError` gets `compileTemplate`'s message, which names
  `renderTemplate`'s options (left for step 7's README to say `onError` is the bind's own); a row
  now pins that a control no macro read renders nothing again; the CHANGELOG's function clause is
  scoped to the errors the policy handles. The README's sentences the new
  property and peers make false are fixed here ([SR31](../standing-rules.md#sr31)): its opening, its
  table of entry points, `## Install`, `## Versions`, the interface and the bind's checks; so are
  the root README's row and `## Install`, and `CLAUDE.md`'s line on what the package is built on.
  `FieldTemplateOptions` joins `UNDOCUMENTED` under `pending-readme` until step 7. The CHANGELOG's
  *Unreleased* gains an Added line and a Changed line ([SR11](../standing-rules.md#sr11)). No
  register entry is opened or fixed. The gate on the final tree: `eval-core` 3566, `eval-signals`
  478, `eval-forms` 493, `eval-rules` 620, `demo` 31 and `eval-template` 1151; doc-links 498 files,
  3882 links, 27 published, 0 dangling; release-tags 60 rows, 70 tags, all annotated, 0
  failing. Ships in `eval-forms` 0.10.0.

### Step 5 — `/signals`' `class` and `style`

`evalClass` and `evalStyle`, by § 3.6 and § 3.7: `CLASS` and `STYLE` managed keys; `styleProperties`
on `ExpressionRuleOptions`, a registration's replacing the factory's (P10).

**Exit criteria**
- Each registrar writes its key, and a downstream `computed` does not run again on an equal value,
  for a field and for each item of an array field (M8's rows, as specs).
- A registration's `styleProperties` replaces the factory's; none gives `{}`; a wrong type throws at
  registration.
- The `/signals` barrel's spec lists `CLASS`, `STYLE`, `evalClass` and `evalStyle`.
- The gate green.

**The wrong implementation**: a plain `createMetadataKey`, which the equal-list rows turn red; a
memo in the logic, which the array-item rows turn red.

- **Outcome** (2026-12-11, Revision 4). `/signals`' `ExpressionRules` gains `evalClass` and
  `evalStyle`, each `prepare` then `metadata(path, CLASS, …)` or `metadata(path, STYLE, …)`, the
  rule's value coerced by `toClassList` or by `toStyleMap` outside `applyErrorPolicy`.
  `class-style-keys.ts` holds `CLASS` and `STYLE`, managed keys whose `create` is
  `computed(() => data(), { equal })`, with `/reactive`'s two equality functions written again
  (P17, the maintainer's on 2026-12-11, recorded in § 2 by Revision 4); the barrel exports them.
  `ExpressionRuleOptions` gains `styleProperties`, read by `/reactive`'s reader written again: the
  factory's when the factory is created, whether or not a rule is a `style` rule, and a
  registration's when `evalStyle` registers, which replaces the factory's whole. `rules.spec.ts`
  gains a case for each exit criterion: each registrar writes its key and follows the model; a
  `computed` reading `CLASS` or `STYLE` does not run again on an equal list or map, on a field and
  on each item of an array field under `applyEach`, and does on a different one; the P10 rows; a
  function policy's return is coerced, and a value of the wrong shape reaches no `onError` (Q49).
  As `evalText` has, each new registrar has a write-error row in `rules.spec.ts` and an
  invocation-count row in `rules.invocation-count.spec.ts`. The barrel's spec checks `CLASS` and
  `STYLE` among its exports, and `evalClass` and `evalStyle` on what the factory returns. Each new
  case was red under at least one probe, each a wrong implementation applied alone by `probe.py`,
  its red cases written before it ran, and reverted from the index: the new specs over the old
  code; plain keys; a registration's `styleProperties` ignored; the factory's taken unchecked; no
  coercion; every error swallowed in the logic; a compile on each read. The new specs over the old
  code also turned red one unchanged case its prediction missed: the copy of `export-list.spec.ts`
  that the barrel's spec registers again, whose allowlist names `CLASS` and `STYLE` while that
  barrel exports neither; a second prediction file added it before the other probes ran. The plan's
  second wrong
  implementation, a memo in the logic beside plain keys, turned no case red, as predicted: an
  expression rule reads the factory's model, not the item it is registered on, so every item of an
  array field holds an equal value, and one memo serves them all. M8's memo failed only because
  its logic read each item's own value, which no rule here can; the exit criterion's array rows are
  M8's for the managed key alone. The README's sentences the new registrars make false are fixed
  here ([SR31](../standing-rules.md#sr31)), and the root README's row; the heading that counts
  three registrars waits for step 7 (its text above), deliberately: the code review named it a
  Minor under SR31, and its anchor is the demo's. `m18-5a`'s code review stopped the commit on
  the CHANGELOG's line that a `styleProperties` of the wrong type throws where it is given,
  measured false at `evalClass` and `evalVisible` registrations, which do not read it; the re-cut,
  `m18-5b`, scopes the line to the factory and `evalStyle`. Its notes: a registration that both
  fails to parse and holds a wrong `styleProperties` reports the parse error; `evalStyle` reads a
  registration's `styleProperties` twice, which only a getter could tell. `CLASS` and `STYLE` join
  `UNDOCUMENTED` under
  `pending-readme` until step 7. The CHANGELOG's *Unreleased* gains an Added line
  ([SR11](../standing-rules.md#sr11)). No register entry is opened or fixed. The gate on the final
  tree: `eval-core` 3566, `eval-signals` 478, `eval-forms` 517, `eval-rules` 620, `demo` 31 and
  `eval-template` 1151; doc-links 499 files, 3885 links, 27 published, 0 dangling;
  release-tags 60 rows, 70 tags, all annotated, 0 failing. Ships in `eval-forms` 0.10.0.

### Step 6 — `/signals`' template

`evalTemplate` and `TEMPLATE`, by § 3.2, § 3.4 and § 3.5, and P9's refusal with P13's message. It
writes again, beside its own rows, the template's helpers that step 4 put in `/reactive` (P16,
P17).

**Exit criteria**
- A registration compiles once per `form()` (the invocation-count spec's `compile` count, and a
  parse count); a render recomputes on a value a macro read.
- A resolved `eval.caseInsensitive` of `true`, `0`, `null` and `1` throws at registration with the
  message of § 3.4, from the factory's `eval` and from a registration's; `undefined` and `false`
  register; a registration's `eval: {}` under a case-insensitive factory registers.
- P8's three keys throw at registration; a registration's `template` object replaces the factory's
  whole; `colonIdentifiers` follows the resolved option.
- § 3.5's rows, as at step 4.
- The gate green.

**The wrong implementation**: a check for a truthy `caseInsensitive`, which the `0` and `null` rows
turn red; the factory's `eval` read in place of the resolved one, which the `eval: {}` row turns
red.

- **Outcome** (2026-12-12, Revision 4). `/signals`' `ExpressionRules` gains
  `evalTemplate(path, text, options?)`, which writes `metadata(path, TEMPLATE, …)`, `TEMPLATE` a
  plain key beside `TEXT` in `text-key.ts`, exported by the barrel. It does not go through
  `prepare`: it reads the resolved `eval` first, and a `caseInsensitive` other than `undefined` or
  `false` throws P9's refusal with § 3.4's message; a text that is not a string throws; the text is
  compiled with the `template` option's keys and this package's three, `colonIdentifiers` the
  resolved option's (reading 15), and a text with problems throws Q48's `Error`, naming
  `evalTemplate`; the rule's context is then built, and the `LogicFn` renders with § 3.5's policy
  and the option's `onErrorPrint`, with no `applyErrorPolicy` around it. `ExpressionRuleOptions`
  gains `template`, typed by the root's `FieldTemplateOptions`: the factory's is read when the
  factory is created, whether or not a rule is a template rule, and a registration's when
  `evalTemplate` registers, which replaces the factory's whole; no other registrar reads it. The
  helpers are `/reactive`'s, written again in `template-rule.ts` (P17), with two differences: the
  option is read once and the compile options built per registration, since the colon switch
  resolves per registration; and the render's policy hands a failure to `applyErrorPolicy`, whose
  `instanceof` tells a `SignalContextWriteError` (§ 3.5), so the entry point still names no class of
  its own. `rules.template.spec.ts`, new, holds a case for each exit criterion but the compile
  count, and `/reactive`'s rows for the helpers by this entry point's names (P17): P8's keys at
  registration with `false`, `true` and `null`, and at the factory; the options handed through, and
  a registration's replacing the factory's; an unknown key and a wrong type with `compileTemplate`'s
  message; the option's other refusals; a template naming an `Object.prototype` member; a
  colon-joined name with the switch on, off and absent; § 3.5's rows, with the blocklist write and
  its contrast. It adds rows that a `computed` reading `TEMPLATE` does not run again on an equal
  text, and that no other registrar reads a registration's `template`.
  `rules.invocation-count.spec.ts` counts the compile: a registration parses and compiles its macros
  once per `form()`, and a read or a model write neither parses nor compiles. `text-key.spec.ts`
  checks that `TEMPLATE` is a key of its own, and the barrel's spec finds `TEMPLATE` among the
  exports and `evalTemplate` on what the factory returns. Each new case was red under at least one
  probe, each a wrong implementation applied alone by `probe.py`, its red cases written before it
  ran, and reverted from the index: the new specs over the old code; a check for a truthy
  `caseInsensitive`; the factory's `eval` read in place of the resolved one; the factory's colon
  switch in place of the resolved one; a registration's `template` merged over the factory's;
  `onError` handed through unwrapped; a compile on each read; every registrar reading a
  registration's `template`; P8's keys refused only when truthy; no plain-object check;
  `onErrorPrint` unchecked; `TEMPLATE` the same key as `TEXT`; a policy that rethrows every error;
  the option's keys dropped; the factory's option taken unchecked. The new specs over the old code
  also turn red, as predicted, the copy of `export-list.spec.ts` that the barrel's spec registers
  again, whose allowlist names `TEMPLATE` while that barrel does not export it. The README's
  sentences the new registrar makes false are fixed here ([SR31](../standing-rules.md#sr31)): its
  opening, its table of entry points, the reason for the `eval-template` peer, the two `/signals`
  rows of its table of exports, the keys of `ExpressionRuleOptions` and what a rule retains; so is
  the root README's row. This step's Files row names `template-rule.ts`, the comment in
  `/reactive`'s `field-template.ts` that said this step would decide, and the README, which the
  plan's row did not. `TEMPLATE` joins `UNDOCUMENTED` under `pending-readme` until step 7. The
  CHANGELOG's *Unreleased* gains an Added line ([SR11](../standing-rules.md#sr11)). No register
  entry is opened or fixed. The gate on the final tree: `eval-core` 3566, `eval-signals` 478,
  `eval-forms` 576, `eval-rules` 620, `demo` 31 and `eval-template` 1151; doc-links 501 files,
  3889 links, 27 published, 0 dangling; release-tags 60 rows, 70 tags, all annotated, 0 failing.
  Ships in `eval-forms` 0.10.0.

### Step 7 — The README

Both entry points' sections gain the three properties, the root's coercions, the `template` object,
the allow-list, and the limits: a function policy observes at a template (P14), a `style` value is
unrestricted and a `url(…)` may send a request (Q52, finding 3), a key off the allow-list is dropped
silently (Q50), and a template rule under `caseInsensitive` is refused at `/signals` (P9).
`UNDOCUMENTED` is emptied, and step 2's `pending-readme` reason removed; the table's row that calls
`toVisible` and `toText` "the two coercions" is rewritten, and step 2's review R4, how an array
with a hole or its own `Symbol.iterator` is read, is stated. Step 3 kept true what it made false
([SR31](../standing-rules.md#sr31)): the README's opening, its table of entry points,
`## The field schema`'s interface and `### It is validated when you bind` name `class`, `style` and
`styleProperties`; this step says what they do, and `### Expressions are validated too` names them.
Step 4 did the same for `template`: those sections name it and the `template` option, and
`## Install` and `## Versions` the new peers; this step says what they do, and documents
`FieldTemplateOptions`. Step 5 did the same for `/signals`' `class` and `style`; this step
documents `evalClass`, `evalStyle`, `CLASS`, `STYLE` and `styleProperties` there. Step 6 did the
same for `/signals`' template; this step documents `evalTemplate`, `TEMPLATE` and the `template`
option there. The heading
`### The three registrars, and their polarity` still counts three: the demo's registry names its
anchor, so this step renames it with step 8a's page.
Each sentence gets a claim → witness
row ([SR21](../standing-rules.md#sr21), [SR45](../standing-rules.md#sr45)).

**Two commits**, Claude's call when the step began (2026-12-12), as Phase 17 cut its README step:
**7a**, the sections both adapters share and `/reactive`'s, the root's three names taken off
`UNDOCUMENTED`, `SECURITY.md`'s limit on a style map, and the two links it adds to
`tools/published-links.txt`; **7b**, `/signals`' section, the last three entries and the
`pending-readme` reason, the lines that say which step is next, and this step's Outcome. A title in
quotes below is a case of `reactive/src/lib/readme-examples.spec.ts` unless a file is named, "both"
naming the case of that title in `field-schema.spec.ts` and in `rules.template.spec.ts`;
`coercion.spec.ts` is the root's, `field-schema.spec.ts` `/reactive`'s, `rules.spec.ts` and
`rules.template.spec.ts` `/signals`'.

**Claim → witness, 7a** ([SR21](../standing-rules.md#sr21)).

| Sentence | Witness |
| :--- | :--- |
| How it fits together: `FieldSchema`'s and `FieldProperties`' rows name the five keys and their signals' types; the coercions' row; `FieldTemplateOptions`' row | The types in `field-schema.ts` and `field-template-options.ts`; "should hold an empty dependencies set on every property, as the README says" reads the five; `export-list.spec.ts`, "names every export in a code span of the package README, or allowlists it" |
| Class names: the block's lines, a hole among them | "should answer the toClassList lines" |
| Class names: split on TAB, LF, FF, CR and space, empty names dropped; a no-break space or a vertical tab part of a name | `coercion.spec.ts`, "should split a string on %s", "should not split a string on %s", "should drop the empty names that leading, trailing and repeated whitespace leave" |
| Class names: an array of strings split element by element; an array holding anything but strings `[]`; an array read by iterating it, its own `Symbol.iterator` deciding | `coercion.spec.ts`, "should split each element of an array of strings", "should give [] for an array holding anything but strings"; "should read an array through its own Symbol.iterator, as the README says" |
| Class names: an object's own enumerable string keys whose values `toVisible` reads as true, each split; every other value `[]`, a number and a function among them | `coercion.spec.ts`, "should give the keys of an object whose values are truthy, in key order", "should drop the keys whose values toVisible reads as false", "should split an object's key as it splits a string", "should give [] for every other value, a function among them" |
| Class names: a value whose read throws gives `[]`, and `toClassList` never throws; a value of the wrong shape reaches no `onError` | `coercion.spec.ts`, "should give [] for an object whose getter throws", "should give [] for an array whose element read throws", "should give [] for a Proxy whose ownKeys throws"; `field-schema.spec.ts` and `rules.spec.ts`, "should not pass a value of the wrong shape to onError (Q49)" |
| Style maps: the block's lines | "should answer the toStyleMap lines" |
| Style maps: keys matched exactly; a key off the list, or holding neither a string nor a number, dropped; a string kept; a number as `String(value)`, no unit | `coercion.spec.ts`, the two "should match a key exactly" cases, "should drop a key the allow-list does not hold", "should drop a key whose value is a boolean, an object, null or undefined", "should keep a string value of an allowed key as it is", "should turn a number into String(value), with no unit" |
| Style maps: any other value `{}`, CSS text among them; an allow-list absent, empty or not an array `{}`; a new plain object; never throws | `coercion.spec.ts`, "should give {} for anything but a non-array object, a function among them", the three "should give {} with" cases, "should return a new plain object", "should give {} for an object whose getter on an allowed key throws", "should give {} for a Proxy whose ownKeys throws"; the block's `'color: red'` line |
| Style maps: `styleProperties` at `bindFieldProperties`, at `createExpressionRules` and an `evalStyle` registration; without it `{}`, and its absence throws nothing | `field-schema.spec.ts`, "should give an empty style map with no styleProperties, or an empty one (Q51)"; `rules.spec.ts`, "should keep the factory's styleProperties when a registration gives none", "should let a registration's styleProperties replace the factory's whole", "should give an empty style map with no styleProperties at either level" |
| Style maps and `SECURITY.md`: a value not restricted; an allowed `url(…)` may make the browser request it; Angular passes its `[style]` binding no sanitizer | M4, [finding 3](#12-findings-that-shape-the-plan), pinned by `m18-1a`; the request is stated as what may happen (Q52), not measured in a browser |
| When a rule fails: `'undefined'` coerces to `false`, `''`, `[]` or `{}`; a function's return coerced as any other | `field-schema.spec.ts`, "should resolve a class or style rule that throws to the empty value under the default policy", "should coerce what a function policy returns for a class rule that throws" and its `style` twin |
| When a rule fails: a template that does not compile throws where a parse error does | `field-schema.spec.ts`, "should throw at bind, listing every problem, before the mirror subscribes"; `rules.template.spec.ts`, "should throw at registration, listing every problem" |
| At a template: each policy's row; a `SignalContextWriteError` leaves the read under every policy, reaching no function; a write `eval-core` refuses first is the policy's | Both, "should print onErrorPrint for a failed macro under the default, and render the rest", "should throw from the read under 'throw'", "should call a function policy once for each error, and print onErrorPrint, not its return", "should let an assignment the field's context refuses leave the read under %s" (the rule's, in `rules.template.spec.ts`), "should print onErrorPrint, under the default, for a member write eval-core's blocklist refuses" |
| The `template` option: compiled once, at bind and when `form()` runs the schema body; a text not a string throws there, and one not compiling too, each problem's code, offset and message on a line | `field-schema.template-compile.spec.ts`, "should compile each template at bind, and none on a read"; `rules.invocation-count.spec.ts`, "should compile evalTemplate once per form, and neither parse nor compile on a read"; both, "should reject a template text that is not a string" (`field-schema.spec.ts`: "should reject a template that is not a string"); "should print onErrorPrint for a failed macro and not the function's return, and refuse a template that does not compile" |
| The `template` option: its keys, each with `eval-template`'s default; escaped as HTML unless `output` is `'text'` or the macro is `#raw`; an unknown key, or a wrong value for a `compileTemplate` option, throws with `eval-template`'s message; an `onErrorPrint` not a string, or an option not a plain object, with this package's | `FieldTemplateOptions`' `Omit` in the `.d.ts`; both, "should compile with the options given"; "should escape a value a macro prints as HTML, unless output is 'text' or the macro is #raw"; "should reject an unknown key with compileTemplate's message", "should reject a value of the wrong type with compileTemplate's message"; both, "should reject an onErrorPrint that is not a string"; `field-schema.spec.ts`, "should reject a template option that is %s"; `rules.template.spec.ts`, "should reject a factory template option that is %s", "should reject a registration's template option that is null" |
| The `template` option: `onError` not a key, refused with a message naming `renderTemplate`'s options | "should refuse onError in the template option, naming renderTemplate's options" |
| The `template` option: the three keys throw unless `undefined`; `contextReadOnly` and `caseInsensitive` set `false`; `colonIdentifiers` as the rules are parsed | `field-schema.spec.ts`, "should reject template.%s set to %p", "should accept each of the three set to undefined", "should render a colon-joined name in a template", "should refuse a colon-joined name without provideColonIdentifiers()"; `rules.template.spec.ts`, "should reject a registration's template.%s set to %p", "should render a colon-joined name under a factory's colonIdentifiers"; `field-template.ts` and `template-rule.ts` set the first two `false`; the case-sensitive context, P9 and [E13](../backlog.md#e13) |
| Expressions are validated too: a `class` or `style` expression checked as `visible`'s; a template's macro naming an `Object.prototype` member is `prototype-name` | `field-schema.spec.ts`, the `describe.each` over `visible`, `text`, `class` and `style`, "should reject constructor"; "should refuse a template naming a member of Object.prototype" |
| Template, class and style: the first block | "should render the inbox template and coerce its class and style, before and after urgent changes"; its `html` block is not executed, and step 8's pages bind both (P12) |
| Template, class and style: an object literal in parentheses; a rule starting with `{` is a block, most such rules throwing at bind and `{ name }` giving `name`'s value | "should read a class or style rule that starts with { as a block, as the README says" |
| Template, class and style: an equal list or map does not run a `computed` again; a list in order, a map in any order | `field-schema.spec.ts`, "should not run a computed reading class again when the new list is equal", "should run a computed reading class again when the list differs only in order", "should not run a computed reading style again when the new map is equal, its keys in any order", "should run a computed reading style again when a key is added or removed" |
| Template, class and style: `styleProperties` read once at bind; not an array, or an entry not a string, throws | `field-schema.spec.ts`, "should read styleProperties once, at bind", `styleProperties (P10)`'s "should reject %s" and "should reject an entry that is %s" |
| Template, class and style: rendered over the field's context; again on a value a macro read; nothing read in a branch not taken; colon-joined names under the provider | `field-schema.spec.ts`, "should render the template over the field's context", "should recompute when a value a macro read changes", "should read no name an untaken branch holds", "should not render again when a control no macro read changes", "should render a colon-joined name in a template" |
| Template, class and style: `invalidate()`, `destroy()` and an empty `dependencies`, as every property's | `field-schema.spec.ts`, "should recompute on invalidate()", "should read the empty string once destroyed, invalidated or not"; "should hold an empty dependencies set on every property, as the README says" |
| Template, class and style: the option read once at bind, whether or not a field has a template; the second block | `field-schema.spec.ts`, "should reject an unknown key with compileTemplate's message", whose schema has no template; "should print onErrorPrint for a failed macro and not the function's return, and refuse a template that does not compile" |
| Lifetime: a destroyed `visible`, `text`, `class` or `style` answers `false`, `''`, `[]` or `{}`, a destroyed `template` `''` | `field-schema.spec.ts`, "should read the coerced empty value once destroyed", "should read the coerced empty values once destroyed", "should read the empty string once destroyed, invalidated or not" |
| What is not here: a template not an expression's value; CSS text in a string `{}` | `FieldSchema.template`'s type, `string`; the toStyleMap block's `'color: red'` line |
| Development: the shared core's Coercion blocks run in the `/reactive` spec | Its coverage list; "should hold README_REACTIVE_TS_BLOCKS ts blocks in the shared and /reactive sections, up to /signals" |

7a's nine new cases, and the two it changes, were each red under at least one probe, a wrong
implementation applied alone by the pack's `probe.py`, its red cases written before it ran, and
reverted from the index: the README at 0495f20, which turns the block count and the
`export-list.spec.ts` case red; `toClassList` without its deduplication; an array read by index; a
style key matched without case; `onErrorPrint` dropped; the compile message's first line changed; a
template's `dependencies` not empty; the identifier check on `visible` and `text` only; the
allow-list ignored; `onError` dropped from the `template` option; `output` forced to `'text'`.

The code-reviewer stopped `m18-7a` on three README sentences it measured false: a rule starting with
`{` throws at bind (`{ name }` binds, and gives `name`'s value); a value a macro prints is escaped
unless `output` is `'text'` (`#raw` is not escaped); and a value of the wrong type throws with
`eval-template`'s message (an `onErrorPrint` that is not a string, and an option that is not a plain
object, throw with this package's). It also stopped on an `eslint-disable` the spec added for the
README's sparse array. All four were Claude's pre-flight misses, so the re-cut, `m18-7b`, is not a
fix round, and has no second review: it rewords the three sentences, extends their witness cases,
and builds the hole without a sparse literal. It also takes the review's three reading-only Minors:
an absent allow-list throws nothing, though a `style` rule's own failure may; the default row of the
policy table points to a template's; and only a text that does not compile lists problems.

**Claim → witness, 7b** ([SR21](../standing-rules.md#sr21)).

| Sentence | Witness |
| :--- | :--- |
| How it fits together: the row for `TEMPLATE`, `CLASS` and `STYLE` | `export-list.spec.ts`, "names every export in a code span of the package README, or allowlists it", "allowlists no name the package README names"; `rules.spec.ts`, "should register metadata under CLASS and follow the model", "should register metadata under STYLE and follow the model, keeping only styleProperties"; `rules.template.spec.ts`, "should register metadata under TEMPLATE and follow the model" |
| Template, class and style rules: the registrars' table and the first block, a field with no rule reading `undefined` | `signals/src/lib/readme-examples.spec.ts`, "should answer the values the README prints, before and after urgent changes" |
| `evalClass` and `evalStyle` parsed, checked and compiled when `form()` runs; coerced after `onError`, a value of the wrong shape never a failure | `rules.invocation-count.spec.ts`, "should re-invoke evalClass only for a key its expression names", "should re-invoke evalStyle only for a key its expression names"; `rules.spec.ts`, "should not pass a value of the wrong shape to onError (Q49)", "should coerce what a function policy returns for a class rule that throws" |
| An equal list or map does not run a `computed` reading `CLASS` or `STYLE` again | `rules.spec.ts`, "should not run a computed reading CLASS again when the new list is equal", "should not run a computed reading STYLE again when the new map is equal, its keys in any order", "should not run a computed reading %s on an array item again when its value is equal" |
| `styleProperties` read where it is given, a registration's replacing the factory's whole; a wrong value throws there; no other registrar reads it | `rules.spec.ts`, "should keep the factory's styleProperties when a registration gives none", "should let a registration's styleProperties replace the factory's whole", "should reject a factory styleProperties that is %s, when the factory is created", "should reject a registration's styleProperties that is %s, at registration"; `signals/src/lib/readme-examples.spec.ts`, "should read styleProperties where it is given: the factory, and evalStyle alone of the registrars" |
| `evalTemplate` compiled when `form()` runs, once per form; rendered over the rule's own context, again on a value a macro read | `rules.invocation-count.spec.ts`, "should compile evalTemplate once per form, and neither parse nor compile on a read"; `rules.template.spec.ts`, "should register metadata under TEMPLATE and follow the model" |
| The `template` option read where it is given, a registration's replacing the factory's whole; no other registrar reads it | `rules.template.spec.ts`, "should reject a factory's unknown key with compileTemplate's message, when the factory is created", "should let a registration's template replace the factory's whole", "should not read a registration's template at %s" |
| A macro's failure meets the resolved `onError`; colon-joined names under the resolved `colonIdentifiers` (and Colon-joined names' new sentence) | `rules.template.spec.ts`, "should print onErrorPrint for a failed macro under the default, and render the rest", "should call a function policy once for each error, and print onErrorPrint, not its return", "should render a colon-joined name under a factory's colonIdentifiers", "should render a colon-joined name when a registration turns colonIdentifiers on" |
| A template rule refuses a case-insensitive `eval`, from the factory or the registration, anything but absent or `false`; `eval: {}` lifts it; the second block (and `caseInsensitive` per registration's pointer) | `rules.template.spec.ts`, "should refuse a factory eval.caseInsensitive of %p when evalTemplate registers", "should refuse a registration's eval.caseInsensitive of %p", "should register under an eval.caseInsensitive of %p, at either level", "should register under a case-insensitive factory when the registration's eval is {}"; `signals/src/lib/readme-examples.spec.ts`, "should refuse a case-insensitive template rule from form(), and let eval: {} lift it" |
| Prototype-shadowed identifiers: `evalClass` and `evalStyle` checked as `evalVisible` is; a template's `prototype-name` throws from `form()` | `signals/src/lib/readme-examples.spec.ts`, "should check evalClass and evalStyle as evalVisible is, and refuse a template naming constructor" |
| The block count, `README_SIGNALS_BLOCKS` 6 → 8 | `signals/src/lib/readme-examples.spec.ts`, "should hold README_SIGNALS_BLOCKS blocks under the /signals section" |

7b's four new cases, and the two it changes, were each red under at least one probe, applied alone
by the pack's `probe.py`, its red cases written before it ran, and reverted from the index: the
README at f291d20, which turns the block count and the `export-list.spec.ts` case red; `evalStyle`
ignoring the allow-list; the refusal reading the registration's `eval` only; `evalClass` without the
identifier check; `evalClass` reading a registration's `styleProperties`.

**Exit criteria**: the README gates green; each new sentence has its row; the gate green.

- **Outcome** (2026-12-12, Revision 4). Two commits. **7a**, f291d20 (pack `m18-7b`, the re-cut of
  `m18-7a` recorded above): the sections both adapters share and `/reactive`'s, step 2's R4 stated,
  the row that called `toVisible` and `toText` "the two coercions" rewritten, step 4's Minor that
  `onError` is the bind's own option documented, `toClassList`, `toStyleMap` and
  `FieldTemplateOptions` taken off `UNDOCUMENTED`, `SECURITY.md`'s limit on a style map, nine cases.
  **7b**, this commit (pack `m18-7c`): `/signals`' `### Template, class and style rules`, with
  `evalTemplate`, `evalClass`, `evalStyle`, `TEMPLATE`, `CLASS`, `STYLE`, where `styleProperties`
  and the `template` option are read, and P9's refusal with P13's message; a sentence each in
  `### Prototype-shadowed identifiers are rejected`, `### caseInsensitive per registration` and
  `### Colon-joined names, per factory or registration`; the keys' row in How it fits together;
  `UNDOCUMENTED` emptied and `pending-readme` removed; four cases, `README_SIGNALS_BLOCKS` 6 → 8.
  eval-forms 576 → 585 → 589. The heading `### The three registrars, and their polarity` still
  counts three, for step 8a. Both commits ship in `@zvenigora/ng-eval-forms` 0.10.0 as README text
  and add no line under the CHANGELOG's *Unreleased* ([SR11](../standing-rules.md#sr11)), whose
  Added lines already state these contracts. No register entry opened or fixed. Gate on 7b: 3566 /
  478 / 589 / 620 / 31 / 1151, 7 projects; doc-links 501 files / 3937 links / 29 published / 0;
  release-tags 60 / 70 / 0.

### Step 8 — The demo pages

Two pages, by [`demo/plan.md` § 9](../demo/plan.md#9-contract-after-this-lands) and P12: "template,
class and style" under `features/forms-reactive/` and under `features/forms-signals/`, each a
template, a `class` and a `style` property over one small form, with a link to its README section.
Two commits: 8a, the pages and their plumbing, which stops for the maintainer's reading
([SR49](../standing-rules.md#sr49)); 8b, the Outcome and the progress sweep. A value a page shows is
measured on the built bundle before a prompt states it; the final gate builds the demo from a
deleted `.angular` ([SR50](../standing-rules.md#sr50)).

- **Outcome** (2026-12-13, Revision 4). Three commits. **8a**, 911b6c3 (pack `m18-8a`): the pages
  `features/forms-reactive/template-class-style` and `features/forms-signals/template-class-style`,
  both titled "Template, class and style", each its README section's block with the expression box's
  text as the template, fixed `class` and `style` rules, and `styleProperties` `color` and
  `font-weight`; a paragraph binds `[class]`, `[style]` and the rendered text (P12), a list shows
  each value, and a button toggles `urgent`. The values a page shows were measured on the built
  bundles first: `Ann has 3 new, one urgent.`, `["badge","badge-urgent"]` and
  `{"color":"red","font-weight":"700"}`, and after the toggle `Ann has 3 new.`, `["badge"]` and
  `{"color":"gray","font-weight":"700"}`. In the README,
  `### The three registrars, and their polarity` became
  `### Visible, text and disabled, and their polarity`, count-free
  ([SR52](../standing-rules.md#sr52)), with its two links, and the registrars page's title and
  anchor followed; 7b's review Minor 3 became the comment "no evalClass registers on this field".
  The code-reviewer read the README's lines and found nothing; the pages had none
  ([SR49](../standing-rules.md#sr49)). **A second commit**, 27f7ede (pack `md8c`), is what the
  maintainer asked for at his reading of 8a's pages, before 8b: the registrars page over
  `{ country, state, zip }`, the expression box holding the `evalVisible` rule
  `country === 'US' || country === 'CA'`, labels by country (State and ZIP for the US, Province and
  Postal code otherwise), `zip` disabled while `state` is empty, and a button switching the country
  between US and CA; each page's button now shows the value it switches ("country: US", "urgent:
  on"). He chose the US and CA toggle and the buttons' text, each as recommended, over a US, CA and
  GB cycle and buttons naming the action. **8b**, this commit: the Files row above widened to what
  8a and the second commit changed outside it, this Outcome, and the progress sweep. demo 31 → 33,
  by 8a's two smoke cases; the second commit changed three smoke cases and added none. The pages
  ship in no package; 8a's README lines ship in `@zvenigora/ng-eval-forms` 0.10.0 as README text and
  add no line under the CHANGELOG's *Unreleased* ([SR11](../standing-rules.md#sr11)). No register
  entry opened or fixed, and neither 8a's gate nor the second commit's timed out a case. Gate on 8b:
  3566 / 478 / 589 / 620 / 33 / 1151, 7 projects; doc-links 505 files / 3939 links / 29 published
  / 0; release-tags 60 / 70 / 0.

### Step 9 — The release commit

`eval-forms` becomes 0.10.0, by [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing), its
file list the previous release commits' ([§ 4](#4-work-breakdown)'s table). The CHANGELOG's line 3
and the README's Sibling packages name the other packages count-free
([SR52](../standing-rules.md#sr52)), and the README is grepped for every publication sentence.

- **Outcome** (2026-12-13, Revision 4). One commit, 18-9a (pack `m18-9a`): Claude's exact patch,
  applied, gated and committed by Claude Code (Opus), which ran the `code-reviewer` once, alone,
  after the green gate; no code changes. `package.json`'s version is 0.10.0, and the CHANGELOG's
  `[Unreleased]` moves under `[0.10.0] - 2026-12-13`, npm's UTC date for a publish before 2026-12-14
  00:00 UTC; step 10 corrects it if npm's differs. Its summary states what the built `.d.ts` files
  show against 0.9.0's, with their comments removed (the pack's `dts.txt`, from the gate's build and
  npm's 0.9.0 tarball): no declaration or member of 0.9.0's is removed or changed, and the
  declarations added are [§ 5](#5-public-api-surface-added)'s. Its line 3 names the other packages
  count-free ([SR52](../standing-rules.md#sr52)). The README's Sibling packages adds `eval-template`
  and `eval-rules`, count-free, by links `tools/published-links.txt` already holds. The README also
  links the demo site, which `CONTRIBUTING.md`'s Releasing asks of a package README that lacks the
  link at its release: a sentence this step's text did not name, found by Claude's pre-flight.
  Grepped for "npm", "published" and "0.0.0", it holds no publication sentence false at 0.10.0: the
  hits are the `## Install` command and the `acorn-walk` paragraph. Of the previous release commits'
  list, `SECURITY.md`, `CONTRIBUTING.md` and the root `README.md` and `CHANGELOG.md` are unchanged:
  none holds a sentence 0.10.0 makes false. `CLAUDE.md` says 0.10.0 is released, pending publish,
  and its "Published at" is step 10's. The progress lines and the register history's *Unreleased*
  row say released, pending publish, and `docs/release-history.md` lists the phase under what
  shipped. No register entry opened or fixed. Gate on 18-9a: 3566 / 478 / 589 / 620 / 33 / 1151, 7
  projects; doc-links 505 files / 3945 links / 29 published / 0; release-tags 60 / 70 / 0. What the
  review found is step 10's to record.

### Step 10 — The post-publish record

The Publication status row with its tag, the register history's *Unreleased* row made the release's,
`CLAUDE.md`'s "Published at", the roadmap's Phase 18 row, then the `Pages` deploy and the footer
read. **Exit criterion**: release-tags green with the row present.

- **Outcome** (2026-12-13, Revision 4). One commit, 18-10a (pack `m18-10a`): Claude's exact patch,
  applied and gated by Antigravity; no file under `modules/` or `tools/` changes, so no review
  ([SR33](../standing-rules.md#sr33)). `eval-forms` 0.10.0 is on npm, published
  2026-12-13T21:29:58.956Z, so the CHANGELOG heading's 2026-12-13 stands and nothing under
  `modules/` changes; `latest` is 0.10.0, and npm access reads public. The maintainer tagged
  `eval-forms@0.10.0`, annotated, at 983cb33 and pushed it. The published tarball's files equal
  Claude's sandbox build of 983cb33's tree file for file, after the CRLF line ends the maintainer's
  autocrlf checkout gives the source maps' embedded sources. Step 9's review did not stop. Its Minor
  1, the summary's "every declaration … is unchanged" read at the interface level beside "has more
  to implement", was folded into the unpushed release commit by an amend (pack `m18-9a2`, 0b425e7 →
  983cb33, Antigravity, no second review): the summary and step 9's Outcome say no declaration or
  member is removed or changed. Its Note, `eval-core`'s and `eval-signals`' CHANGELOG line 3, "The
  other two packages", waits for each package's next release, as the
  [Phase 17 plan](../eval-template/plan.md#104-predictions-that-missed-and-process-traps) records.
  Publication status gains 0.10.0's row, first, and its tag paragraph counts the tags again; the
  register history's *Unreleased* row becomes 0.10.0's (983cb33, 36 → 35), and a new one opens empty
  (35 → 35); `CLAUDE.md`'s "Published at" reads 0.10.0; the progress lines say published 2026-12-13,
  step 11 next. The `Pages` deploy and the footer read follow the push; step 11 records them. Gate
  on 18-10a: 3566 / 478 / 589 / 620 / 33 / 1151, 7 projects; doc-links 505 files / 3949 links /
  29 published / 0; release-tags 61 / 71 / 0.

### Step 11 — The retrospect

§ 9 and § 10: the contract after it landed, each P-1 use, each prediction that missed, and the rules
that stand ([SR7](../standing-rules.md#sr7)). The backlog batch for the next release is chosen at
this boundary ([SR48](../standing-rules.md#sr48)).

- **Outcome** (2026-12-13, Revision 4). One commit, 18-11a (pack `m18-11a`): Claude's exact patch,
  applied and gated by Antigravity; no file under `modules/` or `tools/` changes, so no review
  ([SR33](../standing-rules.md#sr33)). After 18-10a's push the maintainer started the `Pages`
  workflow from `master`, and on 2026-12-13 his browser showed "Built from commit 8e91465." with
  `eval-forms` 0.9.0 and `eval-rules` 0.1.0, where that commit's manifests read 0.10.0 and 0.1.1,
  until a reload that bypassed the cache: [F38](../backlog-retired.md#f38) records it. Later that
  day the
  reviewing chat read the site in the browser pane on his machine: the footer says "Built from
  commit 8e91465." and lists `eval-core` 0.16.2, `eval-signals` 0.9.0, `eval-forms` 0.10.0,
  `eval-rules` 0.1.1 and `eval-template` 0.1.0, and both new pages show the values step 8a measured
  on the built bundles: "Ann has 3 new, one urgent.", `["badge","badge-urgent"]` and
  `{"color":"red","font-weight":"700"}`, and on the `/signals` page, after its button is pressed,
  "Ann has 3 new.", `["badge"]` and `{"color":"gray","font-weight":"700"}`. § 9 is the contract
  after this lands, and § 10 the retrospect: P-1 was used no time (§ 10.2); five of the nine code
  reviews stopped a commit on a sentence Claude's patch shipped, each re-cut as Claude's pre-flight
  miss (§ 10.3); no rule is promoted, the maintainer's decision at this step, and the working
  agreements of 2026-11-25 stay agreements (§ 10.5). At this phase boundary the maintainer chose the
  backlog batch ([SR48](../standing-rules.md#sr48)): [A66](../backlog-retired.md#a66) and
  [A75](../backlog-retired.md#a75), each `eval-core`'s, for its next release, so A75's status is no
  longer
  "not scheduled", and both statuses and index rows name the batch. No plan is active: `CLAUDE.md`,
  the skill and `docs/README.md` name none, and `ROADMAP.md`, `docs/README.md` and
  `docs/release-history.md` list Phase 18 as complete. The step's Files line widens for this plan's
  status line, `docs/backlog.md`, and the design record's opening, which said the plan was active.
  The step fixed no register entry and opened none. Gate on 18-11a: 3566 / 478 / 589 / 620 / 33 /
  1151, 7 projects; doc-links 505 files / 4011 links / 29 published / 0; release-tags 61 / 71 / 0.

## 5. Public API surface added

Names are proposals until the step that writes them; from 0.10.0 their shapes are bound
([SR12](../standing-rules.md#sr12)). Each addition is a new export or a new optional key, and no
published shape changes.

| Symbol | Entry point | Kind | Step |
| :--- | :--- | :--- | :--- |
| `toClassList`, `toStyleMap` | root | Functions | 2 |
| `FieldTemplateOptions` | root | Type | 4 |
| `FieldSchema.class`, `.style`; `FieldProperties.class`, `.style`; the option `styleProperties` | `/reactive` | Keys | 3 |
| `FieldSchema.template`; `FieldProperties.template`; the option `template` | `/reactive` | Keys | 4 |
| `evalClass`, `evalStyle` on `ExpressionRules`; `styleProperties` on `ExpressionRuleOptions`; `CLASS`, `STYLE` | `/signals` | Members, key, constants | 5 |
| `evalTemplate` on `ExpressionRules`; `template` on `ExpressionRuleOptions`; `TEMPLATE` | `/signals` | Member, key, constant | 6 |

`ExpressionRules` gains members, so a consumer who implements it, rather than reading it from
`createExpressionRules`, has more to implement; it is a returned shape, and the README presents it
so. `CLASS` and `STYLE` are `MetadataKey`s whose read is a `Signal` of the coerced value or
`undefined`, as `TEXT`'s is.

## 6. Verification gates

The gate of [SR8](../standing-rules.md#sr8), unfiltered, after every step. A green `test` is not a
type-check ([SR9](../standing-rules.md#sr9)): the specs' use of the public types is compiled by
`build` only through the barrels.

## 7. Risks

| Risk | What goes red |
| :--- | :--- |
| A write error contained at a template | Step 4's and step 6's write rows under each policy |
| A case-insensitive form renders a template that reads some names and not others | Step 6's refusal rows, including the non-boolean values |
| A coerced list or map notifies on an equal value | Step 3's and step 5's downstream-count rows, array items included |
| A template compiled per render | Step 4's parse-count row and step 6's `compile` count |
| `/reactive`'s template and rules under different colon settings | Step 4's provider rows |
| A `style` value is taken as sanitized | Nothing in the gate: finding 3 measured that none applies, and the README says so |
| A host forgets `styleProperties` | Nothing in the gate: Q51 gives `{}` with no throw, and the README says so |
| A later Angular changes a managed key's `create` or a plain key's equality | Step 5's rows, which run on the workspace's Angular; a version outside it is a gap, recorded |
| A shipped sentence wider than its witnesses | Held by review, [SR45](../standing-rules.md#sr45) |

## 8. Questions

None open. P8 to P17 are decided (§ 2), and the record's
[§ 4](../eval-template/design-session.md#4-the-questionnaire) holds them.

## 9. Contract after this lands

Written by step 11, from the code at `983cb33`, which the tag `eval-forms@0.10.0` names. It is what
a later minor of `eval-forms` starts from, and what a release of `eval-forms` keeps.

**What there is.** `@zvenigora/ng-eval-forms` 0.10.0 on npm, published 2026-12-13, whose peers are
`@angular/core` and `@angular/forms` `>=19.0.0`, `@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0`,
`@zvenigora/ng-eval-signals` `>=0.9.0 <0.10.0`, `@zvenigora/ng-eval-template` `>=0.1.0 <0.2.0`,
`acorn-walk` `^8.3.0` and `rxjs` `^7.8.0`; the names of [§ 5](#5-public-api-surface-added), whose
shapes are bound from 0.10.0 ([SR12](../standing-rules.md#sr12)), with no declaration or member of
0.9.0's removed or changed (step 9); its README, whose new sentences have their rows in both entry
points' `readme-examples.spec.ts` (step 7); and the demo's two pages "Template, class and style",
under `features/forms-reactive/` and `features/forms-signals/`, and the registrars page's labels by
country (step 8), on the site since its deploy from `8e91465`.

**What a later minor adds to, and cannot change**, is
[§ 3.10](#310-what-a-later-minor-needs-from-0100s-shapes)'s four rows, each held by its step's rows.
A refusal of 0.10.0 can be lifted by a later minor, and an acceptance cannot be withdrawn:
[§ 10.2](#102-p-1-counted) lists the refusals, and the one a later need already asks to lift.

**What E13 inherits.** A template rule at `/signals` whose resolved `eval.caseInsensitive` is
anything but `undefined` or `false` throws at registration (P9, with P13's message), since
`eval-template` 0.1.0 refuses a case-insensitive signal context at every render.
[E13](../backlog.md#e13) lifts it in two releases, each additive: an `eval-template` minor that
renders over a case-insensitive signal context, then an `eval-forms` minor that lifts P9's refusal
([§ 3.9](#39-out-of-scope-and-where-it-goes), [SR51](../standing-rules.md#sr51)).

**A release of `eval-forms`** follows [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing).
Its `eval-core` peer stops below 0.17.0, as the other downstream packages' do, so an `eval-core`
0.17.0 releases it in the same commit, with its range raised ([SR42](../standing-rules.md#sr42));
and its `eval-template` peer stops below 0.2.0, so an `eval-template` 0.2.0 leaves that range too.

**Left open.** The entries this phase opened and did not fix, each in the register:
[E13](../backlog.md#e13), from step 1, not scheduled; and [F37](../backlog-retired.md#f37), two demo
cases
that timed out once each, from step 6's first gate and f31a's, and [F38](../backlog-retired.md#f38),
the
footer's cached manifests, from step 10, each opened by a docs commit of its own, not scheduled. The
reviews' Minors recorded and not fixed are in the Outcomes. Two more, from 18-7b's review (pack
`m18-7c`), recorded in its pack until now, are spec witness gaps, not fixed: of the registrars that
do not read `styleProperties`, the rows witness `evalClass` and `evalVisible` only; and no row sets
a template rule's `onError` on its registration.

## 10. Retrospect

Written in step 11, 2026-12-13 ([SR7](../standing-rules.md#sr7)). Like Phase 17's, it keeps what a
later plan can reuse; each step's Outcome in § 4 says what that step did.

### 10.1 What landed

`@zvenigora/ng-eval-forms` 0.10.0, published 2026-12-13 and tagged at `983cb33`, in ten steps and 13
commits from 2026-12-10 to 2026-12-13, and this record; Revision 1 was a commit of its own,
`695aace`, on 2026-12-09. Beside the plan ran three commits of their own: `0495f20`, which opened
[F37](../backlog-retired.md#f37); `a53ec35`, [F16](../backlog.md#f16)'s re-audit, with `css-what`
8.1.0 in
range; and `2253323`, which opened [F38](../backlog-retired.md#f38).

| Step | Commits | Trailer | `eval-forms` cases |
| :--- | :--- | :--- | ---: |
| 1 | `4362776` | Claude Opus 5.5 and Gemini 4 Neon | 397 |
| 2 | 18-2b, `ef95784`, the re-cut of 18-2a | Claude Opus 5.5 and Gemini 4 Neon | 397 → 432 |
| 3 | 18-3b, `d69db62`, the re-cut of 18-3a | Claude Opus 5.5 | 455 |
| 4 | 18-4b, `3c7f364`, the re-cut of 18-4a | Claude Opus 5.5 | 493 |
| 5 | 18-5b, `43c2b8d`, the re-cut of 18-5a | Claude Opus 5.5 | 517 |
| 6 | 18-6a, `490df4d` | Claude Opus 5.5 | 576 |
| 7 | 7a, `f291d20` (pack `m18-7b`, the re-cut of `m18-7a`), and 7b, `4b1705a` (pack `m18-7c`) | Claude Opus 5.5 | 585, 589 |
| 8 | 8a, `911b6c3`; the registrars by country, `27f7ede`; and 8b, `fe8f6c6` | Claude Opus 5.5, with Gemini 4 Neon for 8b | 589; `demo` 31 → 33 |
| 9 | 18-9a, `983cb33`, amended by 18-9a2 | Claude Opus 5.5 and Gemini 4 Neon | 589 |
| 10 | 18-10a, `8e91465` | Claude Opus 5.5 and Gemini 4 Neon | 589 |
| 11 | This commit | This commit's | 589 |

The other libraries' counts moved in no step ([SR10](../standing-rules.md#sr10)): `eval-core` 3566,
`eval-signals` 478, `eval-rules` 620 and `eval-template` 1151 from step 1 to this commit, and
`demo`'s moved in step 8 alone. The register's live entries went from 33 to 36: step 1 opened
[E13](../backlog.md#e13), and commits of their own opened F37 and F38; the plan fixed none.

### 10.2 P-1, counted

[§ 0](#0-rules-the-plan-adds)'s rule, which is [SR51](../standing-rules.md#sr51), was used no time:
no revision, step or review marked a use. The refusals 0.10.0 ships are decisions of
[§ 2](#2-decisions--recorded-not-reopened), not readings the plan left open:

| # | What 0.10.0 refuses | Decided | Asked to lift by |
| ---: | :--- | :--- | :--- |
| 1 | A template rule at `/signals` whose resolved `eval.caseInsensitive` is anything but `undefined` or `false`, which throws at registration | Q46, P9 and P13 | [E13](../backlog.md#e13) (§ 9) |
| 2 | A template with compile problems, which throws at binding or registration, listing every problem | Q48 | — |
| 3 | `colonIdentifiers`, `contextReadOnly` or `caseInsensitive` in the `template` object, set to a value other than `undefined`, which throws, naming the key | P8 | — |
| 4 | A `styleProperties` that is not an array, or an entry of it that is not a string, which throws where it is read | P10 | — |
| 5 | An assignment in a template that the field's context refuses, which throws `SignalContextWriteError` past every policy; a write `eval-core` refuses first is handled by the policy like any other failure (step 4) | Reading 14, P14 | — |

One is already asked to lift, row 1, by E13 (§ 9). The coercions refuse nothing: they never throw
(Q49, Q50), a shape they do not take reads as `[]` or `{}`, and a style key outside the list is
dropped, so a later minor that admits one changes an empty value into a value
([§ 3.10](#310-what-a-later-minor-needs-from-0100s-shapes)).

### 10.3 How the commits ran

**Five of the nine code reviews stopped a commit, each on a sentence Claude's patch shipped.** Under
the agreements of 2026-11-25 (§ 10.5) a review stops on a Critical or on a shipped sentence a
measured counterexample shows false, and these five were the second kind: `m18-2a`'s, on the
CHANGELOG's "own keys" and on JSDocs that named no function; `m18-3a`'s, on "A rule that throws goes
to `onError`", which an assigning `class` or `style` rule passes; `m18-4a`'s, on a write that throws
`SignalContextWriteError` under every policy, which a write `eval-core` refuses first,
[A67](../backlog.md#a67), does not; `m18-5a`'s, on a `styleProperties` that throws "where it is
given", which `evalClass` and `evalVisible` do not read; and `m18-7a`'s, on three README sentences
and an `eslint-disable` its spec added. Each was Claude's pre-flight miss, so each re-cut, `m18-2b`
to `m18-5b` and `m18-7b`, was not a fix round and had no second review (agreement 1); none changed
what the code does. The reviews of step 6, of 7b, of 8a and of the release commit did not stop, and
the release commit's Minor 1 was folded by an amend, `m18-9a2`. The rule those five sentences broke
is [SR45](../standing-rules.md#sr45).

**The commits were split by what they needed.** Of the 16 commits from `4362776` to `2253323`, eight
name Antigravity's Gemini 4 Neon in their message. Every one was Claude's exact patch, written and
measured in the reviewing chat's sandbox and applied through the index with the tree compared.
Claude Code on Opus applied those that needed a new spec case, a probe sweep on the maintainer's
tree or the `code-reviewer`: steps 3 to 7, the release commit, and step 8's two demo commits, whose
pages the maintainer read before each was committed ([SR49](../standing-rules.md#sr49)). Antigravity
applied the others, step 2's re-cut, which changed comments only, and the release commit's amend.
Mirrors in the sandbox, which ran a spec's rows against the built bundles, gave each probe's red set
before the maintainer's machine ran it; from step 6 the mirror ran whole spec files.

### 10.4 Predictions that missed, and process traps

- **A sentence copied from the plan carried its width.** Step 3's and step 4's stopped lines copied
  their exit criteria's wording, "goes to `onError`" and "under every policy"; each exit criterion
  was left as approved, and its Outcome qualifies it. Step 5's CHANGELOG line named where
  `styleProperties` throws and not every place it is read. Step 7a's sentence on a rule that starts
  with `{` was a claim over every such rule, and `{ name }` binds; its escaping sentence left out
  `#raw`; and "throws with `eval-template`'s message" was a claim over every check on the path (§
  10.3).
- **Probe predictions** ([SR16](../standing-rules.md#sr16)), written before each run. One missed:
  `m18-5a`'s PB, 25 red where 24 were predicted, the extra a row of `src/export-list.spec.ts` that
  `public-api.spec.ts` registers again, which a probe that changes a barrel reaches. Every other
  probe ran as predicted.
- **A wrong implementation the plan named turned no row red.** Step 5's second, a memo in the logic
  beside plain keys: an expression rule reads the factory's model, so every array item's value is
  equal and one memo serves them all. Its probe was predicted at none, and step 5's Outcome
  qualifies the plan's sentence.
- **A probe pass ran in the background and overlapped a second** for about two minutes in `m18-6a`,
  which [SR8](../standing-rules.md#sr8) forbids; both were stopped, the files restored from the
  index, and every probe ran again alone, so the pack holds the clean pass. The prompts since say to
  run a probe loop in the foreground.
- **A copied prompt can change a command.** A rendered view collapsed the two spaces of an inline
  code span in `m18-4a`'s input check, which then failed; the input checks since split on any
  whitespace.
- **A script written in the sandbox is not a Windows script.** Revision 1's `reg.mjs` built a path
  from a URL's `pathname`, which resolves to `D:\D:\…` on Windows; step 1 changed one line, and its
  pack pins the change.
- **Two demo cases timed out once each** in a full gate, f31a's and step 6's first, and each passed
  on the next run, alone, with no edit: [F37](../backlog-retired.md#f37).
- **The footer can mix deploys.** After step 10's deploy it showed the new commit beside two older
  versions until a reload that bypassed the cache: [F38](../backlog-retired.md#f38).
- **What npm holds is the maintainer's checkout**, as in Phases 12 and 17: the tarball's files equal
  Claude's build of `983cb33` after the CRLF line ends that `core.autocrlf` gives the source maps'
  embedded sources (step 10).

What held: step 1's run of § 1.3 on the maintainer's machine changed no row; the built `.d.ts`
against 0.9.0's removed or changed no declaration (step 9); and the live pages show the values step
8a measured on the built bundles (step 11's Outcome).

### 10.5 Rules weighed

Each rule of § 0, the rule the reviews applied, and the agreements of § 10.3 were weighed against
the steps they governed. The rule texts are in `docs/standing-rules.md`, each with its *Origin* and
*Red*.

| Candidate | Decision | Reason | *Origin* in this plan |
| :--- | :--- | :--- | :--- |
| P-1, where the design leaves a reading open, the release ships the stricter one | **Stands as [SR51](../standing-rules.md#sr51)**, unchanged | Used no time here: the refusals 0.10.0 ships are § 2's decisions, one already asked to lift by E13 (§ 10.2) | § 0; § 10.2 |
| [SR45](../standing-rules.md#sr45), a shipped sentence claims no more than its witnesses run | **Stands**, unchanged | Five sentences of Claude's patches broke it, and the review stopped each before its commit (§ 10.3): the rule held where it is applied | § 10.3; § 10.4 |
| A sentence a patch ships is checked against every path the code gives before the patch goes to review | **Declined**, the maintainer's decision at this step | SR45 already says it, and the reviewing chat's pre-flight, agreement 2 of 2026-11-25, is where it is applied | § 10.3 |
| The working agreements of 2026-11-25 | **Kept as agreements**, as Phase 17's [§ 10.5](../eval-template/plan.md#105-rules-weighed) decided | They held: no commit had a second review or a second fix round, and each re-cut was Claude's pre-flight miss, not a round (§ 10.3). They govern how the reviewing chat and the local agents divide a commit, outside this repository | § 10.3 |

At this phase boundary the maintainer chose the backlog batch ([SR48](../standing-rules.md#sr48)):
[A66](../backlog-retired.md#a66) and [A75](../backlog-retired.md#a75), each `eval-core`'s, for its
next release.
A66, two consequences of 0.16.1's key conversion that its CHANGELOG leaves out, was already for that
release; A75, the write policy's `key` under `caseInsensitive` for a write through `this` to a name
no receiver holds, was below the fix bar. The next phase is the maintainer's choice; a template rule
at `/signals` under a case-insensitive `eval` waits on [E13](../backlog.md#e13)'s two releases.
