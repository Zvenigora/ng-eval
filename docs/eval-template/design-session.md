# `eval-template` — design sessions 1 to 3: questionnaire and outputs

The result of three grilling sessions. The first, on 2026-11-12, began as a request to extend
`eval-forms` and ended as a new library, `@zvenigora/ng-eval-template`: text with expression macros
in it, each macro evaluated by `@zvenigora/ng-eval-core`. The second, on 2026-11-13, asked what the
first had left unasked, Q34 to Q45, before a plan was written. The third, on 2026-12-09, designed
Phase 18, `eval-forms`' template, `class` and `style` properties, Q46 to Q54, from the outline
session 1 had recorded. It is **not a plan**: Phase 17's plan, [`plan.md`](plan.md), built § 2, and
Phase 18's plan built § 3. It is the record to review, and the input to that plan,
[`docs/forms/phase-18-plan.md`](../forms/phase-18-plan.md), at Revision 4, complete since its step
11 ([`ROADMAP.md`](../../ROADMAP.md)).

- "Settled" means the maintainer answered the question. "Reading" means this record's own reading
  of a point no question asked, which the maintainer confirmed in one block at the end of its
  session. Review the readings first.
- A statement here about how `eval-core` or Angular behaves is a row of
  [§ 5](#5-facts-found-about-the-existing-code), or it says it was not verified.
- Session 2 revised one answer of session 1, Q22, and § 2 is written to the answers as they now
  stand. Where an answer was revised, the questionnaire says by which question.
- On 2026-11-14 the maintainer decided the seven questions Phase 17's plan had raised, its
  [§ 8](plan.md#8-questions), P1 to P7 here. They narrow four earlier answers, Q16, Q18, Q19 and
  readings 5 and 6, and add three options. § 2 is written to them too, and
  [§ 4](#4-the-questionnaire) lists them last.
- Session 3 designed Phase 18 from § 3's outline, and § 3 is written to its answers. The maintainer
  approved its recommendations in one block; its readings, 11 to 18, were stated with them and drew
  no objection. Q46 as asked named `class` and `style` rules too, which `eval-core` evaluates
  without `eval-template`; the maintainer confirmed on 2026-12-09 that its refusal covers a template
  rule only.
- On 2026-12-09 the maintainer also decided the seven questions Phase 18's plan raised from its
  measurements, P8 to P14 here, numbered P1 to P7 where they were asked. P8 corrects Q47's wording,
  which named two of the three keys the `template` object leaves out, and P9 makes Q46 exact; § 3 is
  written to them, and [§ 4](#4-the-questionnaire) lists them last. On 2026-12-10, in the plan's
  step 2, he decided P15, which § 3.3 follows, and on 2026-12-11, in its step 4, P16, where the
  template's helpers live, and in its step 5, P17, how `/signals` reaches `/reactive`'s.
- The form follows the `eval-rules` record,
  [`docs/eval-rules/design-session.md`](../eval-rules/design-session.md).

## 1. What was asked, and what it became

The request was to extend `eval-forms` with "dynamic" expressions, with a `SafeHtml` pipe over
Angular's `DomSanitizer` as one option, and to look at styling. **"Dynamic" means the expression's
source is a database or an API, and its text is unknown at compile time** (Q1). That is the case
all three published packages are built for, so it asks nothing new of the expression language.

| Asked | Found | Became |
| :--- | :--- | :--- |
| Any expression `eval-core` supports, as a form rule | Already so. A rule is any expression `eval-core` evaluates, less what `guardIdentifiers` refuses. What is fixed is the property list: `visible` and `text` at both adapters, `disabled` at `/signals` | No change to what an expression may say |
| A `SafeHtml` pipe | `[innerHTML]` sanitizes every string it is given. A pipe over `bypassSecurityTrustHtml` turns that off for strings the README says may come from an API or an end user; a pipe over `sanitize()` repeats the binding | No pipe and no `DomSanitizer` (Q3) |
| HTML driven by expressions | An `html` property would have `text`'s coercion, so it is `text` under another name | A template language: text with macros, as its own package (Q9, Q12) |
| Styling | A class name picks from the host's stylesheet; a style value can overlay the page or carry a form value in a `url(…)` | `class` unrestricted, `style` behind an allow-list, in `eval-forms` (Q5) |

## 2. The design as agreed — Phase 17, `@zvenigora/ng-eval-template` 0.1.0

### 2.1 The package

`modules/eval-template`, a stand-alone library depending on `eval-core` only (Q6). Plain functions,
no Angular DI, no signal and no `eval-signals` peer (Q12, Q25, Q26).

- **`compileTemplate(text, options)`** returns a value that holds the compiled template, or every
  problem at once. A problem is `{ code, offset, message }`, its `code` from a list documented as
  open. It does not throw for a bad template (Q19, reading 10). It throws for an option it does not
  define and for a delimiter it refuses, since the options are the host's (reading 5). It reports
  up to `stopOnErrorCount` problems, 100 by default, and then one more that says the rest was not
  checked (P5).
- **`renderTemplate(compiled, context, options)`** returns a string. The context is what
  `eval-core` takes, the host's functions included, with two limits. It throws for a store whose
  case mode is not the template's and for an object `eval-core` does not read (P6). And under
  `contextReadOnly`, the default, a write to a plain object or a `Registry` is refused, and a
  caller's own `EvalContext` is not rendered at all: the host compiles with
  `contextReadOnly: false` to pass one (P1). The options carry `onError` and `onErrorPrint`
  and nothing else (Q25, Q43, reading 5).
- The compiled template is a handle with no public field (reading 10).
- Rendering never parses, so a template that compiled cannot fail on syntax later.

Like the other packages, 0.1.0 requires an Angular build and promises nothing about plain Node
(reading 4), for the reason Phase 12's plan measured.

### 2.2 The syntax

A template is text with tags. A tag starts with the `start` delimiter and ends with the `end`
delimiter.

```
{{count}} {{item}}{{#if count != 1}}s{{/if}}
{{numberName(count, language)}} pen{{#if count != 1}}s{{/if}}
{{#if count == 1}}one pen{{#elseif count == 0}}none{{#else}}{{count}} pens{{/if}}
{{#switch status}}{{#case 'new'}}New{{#case 'done', 'closed'}}Closed{{#default}}Unknown{{/switch}}
[=#if vip]<b>Gold</b>[=#else]Standard[=/if]
```

- **Delimiters** come from the options: `start` and `end`, both non-empty and different from each
  other, by default `{{` and `}}` (Q16). Neither holds whitespace or a backslash (reading 5).
  Neither starts with a letter, a digit, `_`, `$`, `.`, `:` or a character outside ASCII, so `${`
  is not a `start` (P2).
- **Backslashes directly before `start`** (Q16, Q38): each pair prints one backslash, and an odd one
  left over escapes the delimiter. So `\{{x}}` prints `{{x}}`, and `\\{{x}}` prints `\` and then the
  value. A backslash anywhere else is text.
- **A value macro** is `{{expr}}`: one `eval-core` expression, printed. **`{{#raw expr}}`** prints
  it without escaping, and is always available (Q23).
- **Blocks** are `#if` / `#elseif` / `#else` / `/if` and `#switch` / `#case` / `#default` /
  `/switch`. The marks `#` and `/` are fixed (Q9, Q16). The `#` is what tells `{{#raw x}}` from a
  variable named `raw`.
- **Tag names are lowercase under every option**: `{{#IF a}}` is an unknown tag, with
  `caseInsensitive` too (Q39).
- **A tag that starts with `/` is a close tag**, so an expression that starts with a regular
  expression needs parentheses: `{{ (/ab/).test(x) }}` (reading 9).
- **A branch is template text**, so HTML in a branch needs no quoting and a macro in a branch is
  an ordinary macro.
- **Whitespace inside a tag is ignored**: `{{ #if a }}` is `{{#if a}}` (Q32).

Two levels decide where things end (Q29, Q34):

- **A macro ends at the first `end` before which the text is one whole expression.** So
  `{{ '}}' }}`, `{{ {a: {b: 1}}.a.b }}` and `[= list[0] ]` work: the text before the first `}}` or
  `]` in each is not an expression, and the next one is tried. Session 1 had the expression parser
  find the end, with `end` required after it (Q22). Measured, that fails for every macro when `end`
  starts with an operator character, `%>`, `?>`, `-->`, `>>`, `=]` or `|`, since the parser reads
  the delimiter as an operator; both rules give the same end on the examples above
  ([§ 5](#5-facts-found-about-the-existing-code)).
- **Across tags, blocks are matched by a stack**, as brackets are in arithmetic: each `/if` closes
  the nearest open `#if`. Delimiters never sit inside each other; what nests is blocks.

Compile problems (Q19, Q29, Q31, Q32): an expression that does not parse, a `start` that is never
closed, an empty macro `{{ }}`, an unknown tag, a close with no open, an open with no close, an
`#else` or `#case` outside its block, and a nesting the options have turned off. An `end` delimiter
in plain text is text, not a problem: with `[=` and `]`, every `]` in ordinary text would otherwise
fail.

Session 2 added these compile problems:

- **A top-level comma outside `#case`** (Q35): `{{a, b}}`, and the same in `#raw`, `#if`, `#elseif`
  and `#switch`. In `#case` a top-level comma separates the values, and `('a', 'b')` in parentheses
  is one value, JavaScript's.
- **A block out of shape** (Q40): anything but whitespace between `#switch` and its first `#case`
  or `#default`, and that whitespace prints nothing; a `#case` after `#default`, a second
  `#default`, or a `#switch` with neither; an `#elseif` after `#else`, or a second `#else`; text
  after the name in `#else`, `#default`, `/if` or `/switch`; no expression in `#if`, `#elseif`,
  `#switch`, `#case` or `#raw`.
- **What a macro may not hold** (reading 7): a statement anywhere, a block-bodied arrow function's
  body included; an `await`; an `async` function; an `import()`. Each has a message of its own.
- **An identifier that names a member of `Object.prototype`**, such as `toString` or `constructor`,
  as in `eval-forms` (reading 8).

The plan's questions added these:

- **A line comment in a macro** (P3): `{{ a // note }}`. A block comment, `{{ a /* note */ }}`, is
  permitted and prints nothing.
- **A block at a level above `maxNestedLevel`** (P5), 2 by default, where a top-level block is
  level 1. It applies with `nestedBlocks` on; with it off, any block in a branch is a problem, as
  before.
- **More than 100 possible ends in one tag** (P5), which takes an `end` that also occurs inside
  expressions, such as `+`.

### 2.3 The semantics

- **Every expression is `eval-core`'s.** Each is parsed once at compile time and evaluated at
  render time by the walk that evaluates any other expression, with the same protections and
  limits. The package has no evaluator of its own.
- **A macro is one expression**: no statements, and no `await` in 0.1.0 (Q20).
- **`#if` and `#elseif` test JavaScript truthiness**, as `visible` does, so the string `'false'`
  is true (Q18). One exception: a `Promise` as a condition, a `#switch` subject or a `#case` value
  is a failure, not a truthy value (P7).
- **`#case` compares with `===`**, takes one or more values, and the first match wins with no
  fall-through (Q18). Its values are expressions, evaluated in order until one matches (reading 1).
- **No matching branch prints `''`** (Q18). An untaken branch is not evaluated (Q13).
- **`null` and `undefined` print `''`**; `0` prints `0` and `false` prints `false` (Q11). Every
  other value prints as `String(value)` (reading 6). The package carries its own copy of this rule,
  since it cannot depend on `eval-forms`, whose `toText` states it (reading 3).
- **A value that is a `Promise` is a failure**, not the text `[object Promise]`, so an async render
  stays additive (reading 6).
- **A value that is a function is a failure** too, not the function's source text (P4):
  `{{numberName}}` with the call forgotten. The check is on the value, so a function inside an
  expression works, `{{numberName(count)}}` or an arrow function passed to `map`, and as a
  condition a function is truthy.
- **A failure goes to `onError`, per macro** (Q11, Q36). `onError` is `'throw'`, `'undefined'` or
  a function, the shape of `eval-forms`' `ExpressionErrorPolicy`, exported under this package's own
  name, and `'undefined'` is the default. Under `'throw'` the render throws the error. Under the
  other two the failure is contained, and the rest renders.
- **A contained failure prints `onErrorPrint`** (Q37, Q43, Q44): a string option of
  `renderTemplate`, `''` by default, printed as written and not escaped, since it is the host's
  text. A failed value macro prints it in the macro's place. A block whose `#if` or `#elseif`
  condition, `#switch` subject or `#case` value fails prints it once in place of the whole block,
  and no branch of that block is tried.
- **A function policy observes** (Q45): it is called with each error, and what it returns is not
  printed.
- **Output is escaped by default** (Q10, Q27). With `output: 'html'`, the default, the five
  characters `&`, `<`, `>`, `"` and `'` are escaped in a value, so it is also safe inside a quoted
  attribute. With `output: 'text'` nothing is escaped, and `{{#raw x}}` prints what `{{x}}` prints
  (reading 2). The template's own text passes through as written in both.
- **Nesting is by structure only** (Q8, Q14). A value is inserted once and never read as template
  text: if `item` holds the characters `{{ secret }}`, they print as characters. A string literal
  inside an expression is not template text either; the author writes a template literal or a
  block.

### 2.4 The options

`compileTemplate`'s, carried by the compiled template (reading 5):

| Option | Default | What it does |
| :--- | :--- | :--- |
| `start`, `end` | `{{`, `}}` | The delimiters (Q16) |
| `output` | `'html'` | `'html'` escapes values; `'text'` escapes nothing (Q10) |
| `nestedBlocks` | `false` | Allows a block inside another block's branch (Q24, Q30) |
| `nestedValues` | `true` | Allows a value macro, `{{x}}` or `{{#raw x}}`, inside a branch (Q24, Q30) |
| `colonIdentifiers` | `false` | As in `eval-core` and both siblings (Q20) |
| `caseInsensitive` | `false` | As in `eval-core`, for the names an expression reads (Q20) |
| `contextReadOnly` | `true` | Refuses a write to a plain object or a `Registry` at render, and refuses a caller's own `EvalContext` (P1) |
| `stopOnErrorCount` | `100` | How many problems one compile reports before it stops; a positive integer (P5) |
| `maxNestedLevel` | `2` | How deep blocks may nest once `nestedBlocks` is on; a positive integer of at most 100 (P5) |

A template that uses a nesting while its option is off gets a compile problem, never a silent
literal.

`renderTemplate`'s:

| Option | Default | What it does |
| :--- | :--- | :--- |
| `onError` | `'undefined'` | `'throw'`, `'undefined'`, or a function called with each error (Q36, Q45) |
| `onErrorPrint` | `''` | What a contained failure prints, as written (Q43, Q44) |

### 2.5 Left out of 0.1.0

Each is additive later, since an unknown tag is a compile problem today (Q15, Q20):

- Named macros, such as an `#include` of a fragment defined once. A host function does the job
  meanwhile, as `numberName` does.
- Loops. `items.map(i => i.name).join(', ')` works in a macro today.
- Statements in a macro, and `await`.
- Pipes such as `x | upper`, whitespace trimming, and template comments. JavaScript's own block
  comment inside a macro's expression is permitted (P3), and a macro that holds nothing else is
  empty, so it is not a template comment.
- An `if … then … elseif … else` expression grammar. It is not JavaScript, so it needs an acorn
  plugin, as colon-joined names did; the maintainer may add it in a later phase (Q9).

### 2.6 Security

- **The template's author is the least trusted the READMEs name**: a string from an API or an end
  user (Q2).
- **Escaping guards against data, not against the author.** An author can type any markup into the
  template text, so no option forbids `#raw` (Q23).
- **The result is bound to `[innerHTML]`, where Angular sanitizes it** (Q3). The library bypasses
  nothing and imports nothing from `@angular/platform-browser`.
- **Sanitized HTML still leaks data**: the sanitizer keeps `<img src>`, so a template can put a
  value in a URL another server receives. The README states it as a limit.
- **Escaping does not make `href="{{url}}"` safe** against a `javascript:` URL; the sanitizer
  handles that at the binding, and the README says so (Q27).

## 3. Phase 18 — an `eval-forms` minor

Agreed in outline in session 1 (Q5, Q13, Q21, Q26), and designed in session 3, on 2026-12-09 (Q46 to
Q54, readings 11 to 18). The plan is [`phase-18-plan.md`](../forms/phase-18-plan.md), and its
questions are P8 to P17; [§ 6](#6-what-the-plans-measure-and-decide) lists what session 3 left to
it, and where each point went.

### 3.1 The release

- `eval-forms` 0.10.0, a minor, and no other package's release (Q54). `@zvenigora/ng-eval-template`
  becomes a required peer, `>=0.1.0 <0.2.0`, and `eval-forms`' `eval-core` peer rises to `>=0.16.2`,
  the floor of `eval-template`'s (Q53).
- The plan has a demo step before its release step, as Phases 12 and 17 had (Q54).
- Each property exists at both entry points (reading 11). At `/reactive`, `FieldSchema` gains
  `template`, `class` and `style`, and `FieldProperties` an `EvalSignal<string>`, an
  `EvalSignal<readonly string[]>` and an `EvalSignal<Readonly<Record<string, string>>>`. At
  `/signals`, `createExpressionRules` returns `evalTemplate`, `evalClass` and `evalStyle`, which
  write through the metadata keys `TEMPLATE`, `CLASS` and `STYLE`, exported beside `TEXT`.
- The coercions are the shared core's, `toClassList` and `toStyleMap`, exported from the package's
  root as `toVisible` and `toText` are, so one rule string means the same thing at both entry points
  (reading 12).

### 3.2 The template property

- A template property holds a template text, not an expression, and is one `EvalSignal<string>` per
  template, recomputed when a value a macro actually read changes (Q13, Q26). It is compiled once
  per binding at `/reactive` and once per registration at `/signals`, which Angular runs once per
  `form()`; a render never parses (reading 13).
- Its options are one `template` object: `compileTemplate`'s options other than `contextReadOnly`,
  `caseInsensitive` and `colonIdentifiers`, which Phase 18 sets, and `onErrorPrint`; any of the
  three set to a value other than `undefined` throws at binding or registration, naming the key
  (P8). At `/reactive` it is an option of `bindFieldProperties`, so the descriptor stays strings
  only; at `/signals` it is an option of the factory and of a registration, and a registration's
  object replaces the factory's whole, as `eval` does (Q47).
- Its colon-identifier setting is the one the rules follow at the same entry point: the provider's
  at `/reactive`, `colonIdentifiers` at `/signals` (reading 15).
- A template with compile problems is refused when it is bound or registered, by an `Error` whose
  message lists every problem with its code, offset and message. No new error class is exported
  (Q48).
- It is compiled with `contextReadOnly: false`, and the field's signal context refuses a write
  itself: a `SignalContextWriteError` leaves every policy, as it does in `eval-forms` today.
  `onError` is passed through, with `eval-forms`' default, `'undefined'` (reading 14): as a policy
  `eval-forms` builds, under which a `SignalContextWriteError` leaves the render, and a function
  policy observes, its return not printed, as `eval-template` defines it (P14).
- At `/reactive`, `eval-forms` builds the template's `EvalSignal` itself: a `computed` over the
  render, a version signal for `invalidate()`, and `destroy()`. Its `dependencies` is empty, as the
  other properties' are there, which do not track. `eval-signals` is not released (reading 16).
- A case-insensitive form at `/signals` is refused for a template: a template rule whose resolved
  `eval.caseInsensitive` is anything but `undefined` or `false` throws at registration with a
  message (P9), because `eval-template` 0.1.0 refuses a case-insensitive signal context (Phase 17's
  [§ 9](plan.md#9-contract-after-this-lands)), and one whose own `caseInsensitive` is not a boolean.
  The plan's step 1 opened a register entry, [E13](../backlog.md#e13), for lifting it by an
  `eval-template` minor ([SR51](../standing-rules.md#sr51)) (Q46, P13). `/reactive` has no
  case-insensitive mode
  ([§ 5](#5-facts-found-about-the-existing-code)).

### 3.3 The `class` property

- An expression whose value becomes a `readonly string[]`, without duplicates, in the order the
  names first appear (Q49). A string is split on HTML's ASCII whitespace, TAB, LF, FF, CR and
  space, and an empty name is dropped (P11); an array of strings has each element
  split the same way; an object gives each key whose value is truthy, as `toVisible` reads
  truthiness, each key split the same way (P15); `null` and `undefined` give `[]`. Any other value,
  an array holding anything but
  strings among them, gives `[]` for the whole value.
- The coercion never throws, so a value of the wrong shape is not a failure and reaches no `onError`
  (Q49). A class name is not restricted (Q5).
- A list equal to the previous one, element by element, does not notify (reading 17).

### 3.4 The `style` property

- An expression whose value becomes a `Readonly<Record<string, string>>`, from an object only; any
  other value, a CSS text string among them, gives `{}` (Q50).
- A key is kept when it is on the host's allow-list, matched exactly, with no change of case and no
  conversion of `camelCase` to `kebab-case`; any other key is dropped silently, which the README
  states (Q50).
- A string value is kept, a number becomes `String(value)` with no unit, and a key with any other
  value is dropped. The coercion never throws (Q50).
- The allow-list is the host's, empty by default. A `style` rule with none gives `{}` at both entry
  points and does not throw (Q51). It is `styleProperties`, a `readonly string[]`, an option of
  `bindFieldProperties` and of `/signals`' factory and registration, a registration's replacing the
  factory's; a value that is not an array, or an entry that is not a string, throws at binding or
  registration (P10).
- The allow-list names properties, not values: an allowed property takes any string value. An
  allowed `background-image` holding a `url(…)` may send a request to that URL's server, as the
  template's `<img src>` can, and the README states it as a limit (Q52).
- A map equal to the previous one, key by key, does not notify (reading 17).

## 4. The questionnaire

| Q | Subject | Answer | State |
| :--- | :--- | :--- | :--- |
| Q1 | What "dynamic" means | The expression's source is a database or an API, unknown at compile time. The expression language is unchanged | Settled, on 2026-11-13 |
| Q2 | Who writes the rules | Design for the least trusted author | Settled |
| Q3 | The `SafeHtml` pipe | Dropped, with `DomSanitizer`; the string is bound to `[innerHTML]` | Settled |
| Q4 | Generic named properties in place of an `html` property | Replaced by the template language | Superseded by Q9 |
| Q5 | Styling | `class` unrestricted; `style` behind an allow-list | Settled |
| Q6 | Both adapters, one release | The new library stands alone, depending on `eval-core` only. `eval-forms` takes it as a dependency in Phase 18, at both adapters, and the library never depends on `eval-forms` | Settled, on 2026-11-13, with Q21 |
| Q7 | Where it sits against Phase 12 | A new roadmap item; Phase 12 untouched | Settled, as Q21 |
| Q8 | What "nested" means | Macros inside macros, by structure | Revised by Q14 |
| Q9 | Condition syntax | Block tags; an acorn plugin for `if … then` possibly later | Settled |
| Q10 | Escaping | Escaped by default; raw per macro; a plain-text output | Settled |
| Q11 | Empty and failing macros | `null` and `undefined` print `''`; a throw goes to `onError`, per macro | Settled |
| Q12 | Where it lives | A new package of plain functions | Settled |
| Q13 | One signal per template | Yes, downstream; an untaken branch is not evaluated | Settled |
| Q14 | Nesting pinned on the examples | By structure, to any depth; never a string literal or a value; behind an option, off by default | Settled, with Q24 and Q30 |
| Q15 | Named macros | Left out of the first release | Settled |
| Q16 | Delimiters | From options, non-empty and different; `#` and `/` fixed; a backslash escapes `start` | Settled; its third part is Q22 |
| Q17 | Raw output | See Q23 | Settled, as Q23 |
| Q18 | `if` and `switch` | Truthiness; `===`, first match, no fall-through; no match prints `''` | Settled |
| Q19 | Compile errors | Every problem at once, each with its offset | Settled |
| Q20 | Options and scope | `colonIdentifiers` and `caseInsensitive` in; loops, statements, pipes and `await` out | Settled |
| Q21 | The roadmap items | Phase 17, the package; Phase 18, the `eval-forms` minor | Settled |
| Q22 | Where a macro ends | Where its expression ends, by the parser | Revised by Q34 |
| Q23 | Raw output, explained | `{{#raw expr}}`, always available | Settled |
| Q24 | What a nesting option refuses | A block in a block; a value macro in a branch has an option of its own, on by default | Settled |
| Q25 | The API | `compileTemplate` and `renderTemplate`, plain functions | Settled |
| Q26 | No signal in Phase 17 | The reactive form arrives with Phase 18 | Settled |
| Q27 | What is escaped | `&`, `<`, `>`, `"` and `'` | Settled |
| Q28 | A possible `eval-core` minor | Accepted, if parsing at an offset needs a new export | Settled |
| Q29 | Two levels | The parser inside a tag; a stack across tags; `#` stays | Settled |
| Q30 | The nesting options | `nestedBlocks`, default `false`; `nestedValues`, default `true` | Settled |
| Q31 | A stray `end` in text | Text; a stray `start` is a problem | Settled |
| Q32 | Empty and spaced tags | `{{ }}` is a problem; whitespace in a tag is ignored | Settled |
| Q33 | Recording it | This document and the roadmap entries; no plan, no code | Settled |
| — | Reading 1 | A `#case` value is an expression, evaluated in order until one matches | Reading |
| — | Reading 2 | With `output: 'text'`, `{{#raw x}}` prints what `{{x}}` prints | Reading |
| — | Reading 3 | The package carries its own copy of the `null` and `undefined` rule | Reading |
| — | Reading 4 | 0.1.0 requires an Angular build and promises nothing about plain Node | Reading |

The maintainer also asked whether the expressions in a template are evaluated by `eval-core`. They
are, all of them; [§ 2.3](#23-the-semantics) opens on it.

Session 2, on 2026-11-13. Q34 to Q42 were one round, and Q43 to Q45 a second, asked because the
answer to Q37 named an option the round had not proposed.

| Q | Subject | Answer | State |
| :--- | :--- | :--- | :--- |
| Q34 | Where a macro ends, when `end` starts with an operator | At the first `end` before which the text is one whole expression. The alternative kept Q22 and refused such an `end` | Settled; revises Q22 |
| Q35 | Commas | In `#case` a top-level comma separates the values, and a parenthesized `('a', 'b')` is one value. Anywhere else a top-level comma is a compile problem | Settled |
| Q36 | `onError`'s type | The package exports its own type with the shape of `eval-forms`' `ExpressionErrorPolicy`; `'undefined'` is the default | Settled |
| Q37 | A condition that throws | The whole block prints one text, by an option the maintainer named, `onErrorPrint`. The recommendation, that the policy's result stands in for the value and the next branch is tried, was declined | Settled, as Q43 to Q45 |
| Q38 | Backslashes before `start` | Each pair prints one backslash; an odd one left over escapes the delimiter; a backslash elsewhere is text | Settled |
| Q39 | Tag names under `caseInsensitive` | Lowercase under every option; `{{#IF a}}` is an unknown tag | Settled |
| Q40 | Block structure | Four groups of compile problems, listed in [§ 2.2](#22-the-syntax) | Settled |
| Q41 | Readings 5 to 10 | Confirmed in one block | Settled |
| Q42 | Recording it, and the plan | This record's session 2, and [`plan.md`](plan.md) in the form of Phase 12's, measured on the built bundle. The order among Phases 12, 17 and 18 stays open, and nothing is committed | Settled |
| Q43 | What `onErrorPrint` is | A string option, `''` by default. A block whose condition, subject or `#case` value fails prints it once in place of the whole block, and no branch is tried. The alternative made it opt-in | Settled |
| Q44 | `onErrorPrint` and a value macro | It replaces a failed value macro too, and is printed as written, not escaped | Settled |
| Q45 | A function policy's return value | Ignored: the function observes each error, and `onErrorPrint` decides what prints | Settled |
| — | Reading 5 | All six options of [§ 2.4](#24-the-options) are `compileTemplate`'s, and the compiled template carries them; `renderTemplate`'s options hold the error options only. An unknown option or a bad delimiter throws. A delimiter holds no whitespace and no backslash | Reading |
| — | Reading 6 | A value prints as `String(value)`; a value that is a `Promise` is a failure | Reading |
| — | Reading 7 | A macro holds no statement anywhere, no `await`, no `async` function and no `import()`; each is a compile problem with a message of its own. This is stricter than `eval-forms`, which accepts a block-bodied arrow function in a rule | Reading |
| — | Reading 8 | An identifier that names a member of `Object.prototype` is a compile problem, as in `eval-forms` | Reading |
| — | Reading 9 | A tag that starts with `/` is a close tag, so an expression that starts with a regular expression needs parentheses | Reading |
| — | Reading 10 | `compileTemplate` returns a value holding the compiled template or the problems; a problem is `{ code, offset, message }`, its `code` from an open list; the compiled template is a handle with no public field | Reading |

The plan's questions, decided on 2026-11-14. Phase 17's plan made seven readings of its own, its
[§ 8](plan.md#8-questions) q1 to q7, on points its measurements raised after session 2. The
maintainer asked for a sample of several before answering, and the plan keeps each question's
reasons and what each answer costs. P4, P6 and P7 are as the plan read them; P1, P2, P3 and P5
are not.

| Q | Subject | Answer | State |
| :--- | :--- | :--- | :--- |
| P1 | Writes to the host's context | A compile option, `contextReadOnly`, `true` by default: a write over a plain object or a `Registry` is refused, and a caller's own `EvalContext` is refused with a message. The plan read: always refused, no option. The maintainer first proposed `false` as the default | Settled; adds an option to reading 5 |
| P2 | A delimiter's first character | Neither `start` nor `end` starts with a letter, a digit, `_`, `$`, `.`, `:` or a character outside ASCII. The plan read: `end` only | Settled; narrows Q16 and reading 5 |
| P3 | A comment in a macro | A block comment is permitted; a line comment is a compile problem. The plan read: every comment a problem | Settled |
| P4 | A function as a macro's value | A failure, checked on the value. A function inside an expression works | Settled; narrows reading 6 |
| P5 | Bounds on compile work | `stopOnErrorCount`, an option, 100 by default; candidate ends in one tag fixed at 100; `maxNestedLevel`, an option, 2 by default, beside `nestedBlocks`. The plan read: three fixed bounds of 100 | Settled; qualifies Q19, and adds two options to reading 5 |
| P6 | A context the template cannot be read against | `renderTemplate` throws for a store in the other case mode and for an object `eval-core` does not read | Settled |
| P7 | A `Promise` as a condition | A failure. `await` arrives with a later async render, and stays out of 0.1.0 as Q20 and reading 7 have it | Settled; an exception to Q18 |

Session 3, on 2026-12-09, designed Phase 18 from § 3's outline and from the facts
[§ 5](#5-facts-found-about-the-existing-code) records for it. Q46 to Q54 were one round; the
maintainer approved each recommendation in one block, and the readings were stated with them.

| Q | Subject | Answer | State |
| :--- | :--- | :--- | :--- |
| Q46 | A case-insensitive form at `/signals` | A template rule whose resolved `eval` sets `caseInsensitive` throws at registration, and the plan opens a register entry for an `eval-template` minor that lifts the refusal. The alternative released that minor first, in this phase. As asked, the question named `class` and `style` rules too; it covers a template rule only (§ 3.2) | Settled; made exact by P9 |
| Q47 | The template's options | One `template` object: `compileTemplate`'s options other than `contextReadOnly` and `caseInsensitive`, and `onErrorPrint`. At `/reactive` an option of `bindFieldProperties`; at `/signals` of the factory and of a registration, whose object replaces the factory's whole. The alternative put an object on each field of the descriptor | Settled; narrowed by P8 |
| Q48 | A template with compile problems | Refused at binding or registration by an `Error` whose message lists every problem; no new error class. The alternative printed `onErrorPrint` and sent the problems to `onError` | Settled |
| Q49 | What `class` gives | A `readonly string[]`, without duplicates, in first-seen order, from a string, an array of strings or an object's truthy keys; `[]` for `null`, `undefined` and any other shape, and the coercion never throws. The alternative made a wrong shape a failure through `onError` | Settled |
| Q50 | `style`'s keys and values | A `Readonly<Record<string, string>>` from an object only; keys matched exactly against the allow-list, any other dropped silently; a string kept, a number as `String(value)` with no unit, any other value dropped. The alternative converted keys to `kebab-case`, or made an unlisted key a failure | Settled |
| Q51 | `style` with no allow-list | `{}` at both entry points, with no throw. The alternative threw at `/signals` registration | Settled |
| Q52 | `style`'s values | Unrestricted; the README states the `url(…)` limit, and the plan measures Angular's style binding. The alternative refused a value holding `url(` | Settled |
| Q53 | The dependency on `eval-template` | A required peer, `>=0.1.0 <0.2.0`, with `eval-forms`' `eval-core` floor raised to `>=0.16.2`. The alternative gave the template entry points of their own | Settled |
| Q54 | The release and the demo | `eval-forms` 0.10.0 alone, and a demo step before the release step. The alternative had no demo step | Settled |
| — | Reading 11 | The template, `class` and `style` properties at both entry points: `FieldSchema` keys and `FieldProperties` signals at `/reactive`; `evalTemplate`, `evalClass` and `evalStyle` with the metadata keys `TEMPLATE`, `CLASS` and `STYLE` at `/signals` | Reading |
| — | Reading 12 | `toClassList` and `toStyleMap` exported from the package's root, as `toVisible` and `toText` are | Reading |
| — | Reading 13 | A template compiled once per binding or registration; a render never parses | Reading |
| — | Reading 14 | `contextReadOnly: false`; the signal context refuses a write, and `SignalContextWriteError` leaves every policy; `onError` passed through with the default `'undefined'` | Reading |
| — | Reading 15 | The template's colon-identifier setting follows the rules' switch at each entry point | Reading |
| — | Reading 16 | `/reactive`'s template signal built in `eval-forms`, with an empty `dependencies`; no `eval-signals` release | Reading |
| — | Reading 17 | A `class` list or `style` map equal to the previous one does not notify | Reading |
| — | Reading 18 | This record's session 3, and the plan at `docs/forms/phase-18-plan.md`; the record's commit holds no plan and no code | Reading |

Phase 18's plan's questions, decided on 2026-12-09. The plan's measurements, its
[§ 1.3](../forms/phase-18-plan.md#13-mechanism-questions-measured), answered what session 3 left to
it, and two findings read from the source after them, F-a and F-b, are its findings 5 and 6. Claude
put seven questions, each with a recommendation and an alternative, numbered P1 to P7 in the
reviewing chat; the maintainer approved P8 to P13 in one block at 20:26 and P14 at 20:28, each as
recommended, and three readings stated with them drew no objection. The wording of each is Claude's.
P8 is a slip in Q47's wording, found after its approval and put to the maintainer before this record
states it. P13's approved wording had the plan's first commit open the entry; that was written
before the plan's Revision 1 became a commit of its own, and the maintainer confirmed step 1. P15
came later, from the plan's step 2, on 2026-12-10: § 3.6 of the plan read an object's keys as
names as they stand, and the maintainer chose, as recommended, to split them. P16 came from step 4,
on 2026-12-11: § 3.1 of the plan put the template's helpers in the shared core for both entry
points to call, which neither can, and the maintainer chose, as recommended, to keep them in
`/reactive` for now. P17 came from step 5, the same day: `/signals` needs step 3's equality
functions, and later step 4's helpers, and the maintainer chose, as recommended, to write them
again there.

| Q | Subject | Answer | State |
| :--- | :--- | :--- | :--- |
| P8 | The keys the `template` object leaves out | `contextReadOnly`, `caseInsensitive` and `colonIdentifiers`; any of them set to a value other than `undefined` throws at binding or registration, naming the key. The alternative was a per-template override | Settled; corrects Q47's wording |
| P9 | Which `caseInsensitive` a template rule refuses | Anything but `undefined` or `false` in the resolved `eval`, since `eval-template` refuses `0`, `null` and `1` at every render. The alternative refused a truthy value only and stripped a falsy one | Settled; makes Q46 exact |
| P10 | The `style` allow-list | `styleProperties: readonly string[]`, on `bindFieldProperties` and on `/signals`' factory and registration, a registration's replacing the factory's; `toStyleMap(value, allowed)`; absent gives `{}`; a value that is not an array, or a non-string entry, throws at binding or registration. The alternatives were a `ReadonlySet`, or a wrong type read as `{}` | Settled |
| P11 | The whitespace a `class` string splits on | HTML's ASCII whitespace, TAB, LF, FF, CR and space; empty names dropped. The alternatives were Angular's `≤ U+0020` and JavaScript's `\s` | Settled |
| P12 | The demo's pages | Two new pages, "template, class and style", under `forms-reactive` and under `forms-signals`. The alternative was a configured-form use case | Settled |
| P13 | The refusal's message, and its entry | Claude writes the message; step 1 opens E13, the lift by an `eval-template` minor | Settled; the maintainer confirmed step 1 |
| P14 | `onError` at a template | Passed through as `eval-template` defines it, wrapped so that a `SignalContextWriteError` leaves it: at a template a function policy observes, its return ignored, and the failed macro prints `onErrorPrint`. The alternative rendered with `'throw'` inside `eval-forms`' policy, the function's return replacing the whole text | Settled; makes reading 14 exact |
| — | Readings with them | `/reactive` reads `ParserService.parserOptions.colonIdentifiers === true` once per bind; at `/signals` a template rule's `eval` reaches only its context; the README's `url(…)` sentence stands as Q52 has it | Reading |
| P15 | An object's keys in `class` | Each key whose value is truthy is split as a string is, on HTML's ASCII whitespace, and an empty name dropped. The alternative read each key as one name, whitespace and `''` included | Settled, 2026-12-10 |
| P16 | Where the template's helpers live | In `/reactive`, unexported; the root exports the type of the `template` object only, and the plan's step 6 decides how `/signals` reaches the same behaviour. The alternative exported the helpers from the root | Settled, 2026-12-11 |
| P17 | How `/signals` reaches `/reactive`'s helpers | Written again in `/signals`, with the same rows: step 3's equality functions at step 5, step 4's template helpers at step 6. The alternative exported them from the root | Settled, 2026-12-11 |

## 5. Facts found about the existing code

Read on 2026-11-12, at the commit that wrote this file.

- `eval-forms` publishes `visible` and `text` at `/reactive`, and `visible`, `text` and `disabled`
  at `/signals`. `text` is `String(value)` with `null` and `undefined` mapped to `''`.
- No package of the workspace publishes a pipe, a directive or a component, and none declares
  `@angular/platform-browser` as a peer.
- In the installed `@angular/core` 22.2.3, the HTML sanitizer's allow-lists hold the `img` element
  and the `src` and `class` attributes, and do not hold the `style` attribute.
- `eval-core` evaluates `ConditionalExpression` and `TemplateLiteral`, and `IfStatement` as a
  statement. It rejects `SwitchStatement` with `Unsupported statement type: SwitchStatement`.
- `eval-core`'s `parse` hands the whole string to acorn's `parse`, through its own parser subclass
  under `colonIdentifiers`. Nothing in it parses one expression at an offset.
- Not verified: that Angular applies no sanitizer to a style binding. Q5's allow-list does not rest
  on it, and Phase 18's plan measures it. Its
  [§ 1.3](../forms/phase-18-plan.md#13-mechanism-questions-measured), M4, measured that none
  applies.

Run on 2026-11-13, for session 2's Q34, on the installed acorn 8.18.0 alone, not on the `eval-core`
bundle and not under `colonIdentifiers`:

- Over 27 texts, acorn's `parseExpressionAt` with `end` required after the expression gave
  `Unexpected token` for each of `<% a %>`, `<% a % b %>`, `<? a ?>`, `<!-- a -->`, `[= a =]`,
  `<< a >>` and `| a |`. Taking each `end` in turn, the first before which the text is one whole
  expression, gave the expression for each of the seven.
- The two rules gave the same answer on the other texts, `{{ '}}' }}`, `{{ {a: {b: 1}}.a.b }}` and
  `[= list[0] ]` among them.

The plan's [§ 1.3](plan.md#13-mechanism-questions-measured) runs the question again on the bundle,
in both parser modes, from a pinned file; that row replaces this one.

Read on 2026-12-09, at `2b4560e`, for session 3:

- `/reactive`'s `bindFieldProperties` takes `{ injector, onError }`, and builds each field's context
  by `createFieldContext(formSource, {})`, with no `EvalOptions`: `/reactive` has no
  case-insensitive mode. `/signals` takes `EvalOptions` as `eval`, at the factory and at a
  registration.
- `/reactive`'s check parses each rule through the injector's `ParserService`, and
  `createEvalSignal` compiles it through `eval-core`'s `CompilerService`. `/signals` parses with
  `eval-core`'s exported `parse`, adding `colonIdentifiers` when its own switch is on.
  `compileTemplate` takes `colonIdentifiers` as an option of its own.
- `/reactive` coerces in a `computed` over the `EvalSignal`, downstream of its policy; `/signals`
  coerces the result of the call that applies its policy. At either, a coercion that throws is
  outside the policy.
- `/signals` writes `text` with `metadata(path, TEXT, …)`, `TEXT` created once at module scope.
- `eval-forms`' peers include `@zvenigora/ng-eval-core` `>=0.16.0 <0.17.0` and
  `@zvenigora/ng-eval-signals` `>=0.9.0 <0.10.0`; `eval-template`'s `eval-core` peer is
  `>=0.16.2 <0.17.0`.

## 6. What the plans measure and decide

Session 1 left nine points for the plans. Session 2 and Phase 17's plan took them up:

| # | Point | Where it went |
| :--- | :--- | :--- |
| 1 | Parsing at an offset (Q22, Q28) | Q34 changed the rule. The plan measures the mechanism, and finds that `eval-core` has to export nothing |
| 2 | A `#case` with several values | Q35 |
| 3 | `onError`'s type | Q36, Q45 |
| 4 | A literal backslash before a macro | Q38 |
| 5 | Tag names under `caseInsensitive` | Q39 |
| 6 | How a statement in a macro is refused | Reading 7; the messages are the plan's |
| 7 | A reused context, and the scope-stack unwind | The plan, measured |
| 8 | The order among Phases 12, 17 and 18 | The maintainer's: Phase 12 ran first and is complete, and Phase 17 runs before 18 (2026-12-01) |
| 9 | Register entries for what [§ 2.5](#25-left-out-of-010) leaves out | [E11](../backlog.md#e11) and [E12](../backlog.md#e12), opened by Phase 17's step 1 |

What session 2 did not ask, and the plan's measurements raised, is the plan's
[§ 8](plan.md#8-questions): seven readings it made by its rule P-1. The maintainer decided all
seven on 2026-11-14, P1 to P7 in [§ 4](#4-the-questionnaire), four of them otherwise than the plan
had read. Nothing of Phase 17's design is open, and since 2026-12-01 neither is the order among
Phases 12, 17 and 18.

Session 3 left these to Phase 18's plan, and the plan's Revision 1 took them up:

| # | Point | From | Where it went |
| :--- | :--- | :--- | :--- |
| 1 | Whether `ParserService` exposes the provider's colon-identifier setting, which `/reactive` needs | Reading 15 | It does: the plan's M1, and the reading stated with P8 to P14 |
| 2 | Whether a case-sensitive template accepts `/signals`' rule context, which `createModelSource` builds, as 17-5b measured it accepts `createSignalContext`'s | Q46, reading 14 | It does while the rule's `eval` leaves `caseInsensitive` absent or `false`: the plan's M2, and P9 |
| 3 | The refusal's message under `caseInsensitive`, and the register entry for its lift | Q46 | P13; [E13](../backlog.md#e13), opened by the plan's step 1 |
| 4 | What Angular's style binding does with a `url(…)` value, and whether a sanitizer applies to it, which § 5 left unverified | Q52 | None applies: the plan's M4; Q52's README sentence stands |
| 5 | Where the `style` allow-list is given, and its type | Q51 | P10 |
| 6 | The whitespace a `class` string is split on | Q49 | The plan's M6, and P11 |
| 7 | The demo's pages | Q54 | P12 |

The plan's measurements raised two points no session had asked, F-a and F-b: what an
`eval-forms` policy does at a template, which became P14, and which metadata key holds reading 17
at `/signals`, the plan's M8, which its § 3.7 answers with a managed key.
