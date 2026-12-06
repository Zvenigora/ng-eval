# @zvenigora/ng-eval-template

Text templates for [`@zvenigora/ng-eval-core`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-core#readme)
expressions: text with macros, each macro an expression.

The [demo site](https://zvenigora.github.io/ng-eval/) runs examples of this package in the browser,
each page with a link to the README section that documents it.

## Install

`npm install @zvenigora/ng-eval-template @zvenigora/ng-eval-core` installs it with the package it
is built on. Its peer dependencies are `@zvenigora/ng-eval-core >=0.16.2 <0.17.0` and
`acorn-walk ^8.3.0`. `@angular/core` is not one: this package imports nothing from it, and it is
`eval-core`'s peer.

## Sibling packages

- [`@zvenigora/ng-eval-core`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-core#readme)
  — the expression evaluator a template's macros run on. Its README documents the expression
  syntax.
- [`@zvenigora/ng-eval-signals`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-signals#readme)
  — an expression over a context of signals as an Angular `Signal`, which recomputes exactly when a
  key the expression read has changed.
- [`@zvenigora/ng-eval-forms`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-forms#readme)
  — Angular form field properties driven by expressions that arrive as strings at runtime, for
  Reactive Forms and Signal Forms.
- [`@zvenigora/ng-eval-rules`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-rules#readme)
  — rules for `eval-core` expressions: a rule compiled once and evaluated to a result.

The sources for each are in the [@zvenigora/ng-eval](https://github.com/zvenigora/ng-eval)
repository.

## Security

**ng-eval is not a sandbox.** An expression reaches whatever its context holds, and every function
in the context runs with the host's privileges.
[`SECURITY.md`](https://github.com/zvenigora/ng-eval/blob/master/SECURITY.md) covers the threat
model, the protections the code has, and where they stop.

**Template text is untrusted.** A template's macros are `eval-core` expressions, and `SECURITY.md`
applies to them as to any; what a render is given reaches them as the context. **The context is
the boundary**: each function it holds is the host's own code, whose own writes the render does
not refuse, so give a template only the context you would let its author use.

## Quick start

Compile a template's text, then render the compiled template over a context, here a plain object:

```ts
import { compileTemplate, renderTemplate } from '@zvenigora/ng-eval-template';

const compiled = compileTemplate(
  'Hello, {{ user.name }}! {{#if user.unread > 0 }}{{ user.unread }} new.{{#else}}Nothing new.{{/if}}'
);
if (!compiled.ok) {
  throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
}

renderTemplate(compiled.template, { user: { name: 'Ann', unread: 3 } });
// 'Hello, Ann! 3 new.'
renderTemplate(compiled.template, { user: { name: 'Bob', unread: 0 } });
// 'Hello, Bob! Nothing new.'
```

## The template format

### Text

A template is text with macros, each written between `start` and `end`, which are `{{` and `}}`
unless `compileTemplate`'s options set them. Outside the macros the text is printed as written,
under either `output`, an `end` among it: `a }} <b>` prints `a }} <b>`. The one exception is a run
of backslashes directly before a `start`, read in pairs: each pair prints one backslash, and one
left over makes the `start` text, printed without that backslash. So `\{{ x }}` prints `{{ x }}`,
`\\{{ x }}` prints a backslash and then the value of `x`, and `\\\{{ x }}` prints `\{{ x }}`.

### Value macros and tags

A value macro, `{{ expression }}`, prints its expression's value, and `{{#raw expression }}` is a
value macro whose value `output: 'html'` does not escape: over `{ s: '<i>' }`,
`{{#raw s }}|{{ s }}` prints `<i>|&lt;i&gt;`.

A tag is written after `start` and any whitespace as `#` or `/` and then its name, in lowercase and
directly after the mark: `{{ #if x }}` is the tag `#if`, and `{{# if x }}` is an `unknown-tag`
problem. `#raw` is one; the others make the blocks below: `#if`, `#elseif`, `#else` and `/if`, and
`#switch`, `#case`, `#default` and `/switch`. `#else`, `#default`, `/if` and `/switch` take no
expression, and only whitespace stands between the name and `end`; every other tag takes one, after
its name.

### `#if`

An `#if` block is `{{#if condition }}`, then any `{{#elseif condition }}` tags, then at most one
`{{#else}}`, and `{{/if}}`; each tag's branch is the template from it to the block's next tag. The
conditions are evaluated in order, the first that is truthy has its branch printed, and no later
condition is evaluated. With none truthy, `#else`'s branch is printed, and with no `#else`, nothing
is.

### `#switch`

A `#switch` block is `{{#switch subject }}`, then any `{{#case value }}` tags, then at most one
`{{#default}}`, and `{{/switch}}`, with at least one `#case` or `#default`. A `#case` holds one
value, or several separated by commas at its top level: `{{#case 1, 2 }}`. The subject is evaluated
once, then the `#case` values in order, and the first `#case` with a value `===` to the subject has
its branch printed. With none, `#default`'s branch is printed, and with no `#default`, nothing is.
Between `{{#switch subject }}` and the first `#case` or `#default` only whitespace may stand, and it
is not printed.

### Where a macro's expression ends

A macro's expression starts after `start`, or after its tag's name, past any whitespace. It ends at
the first `end` before which its text is one whole expression, or the tag is a problem.
So an `end` inside a string, a template literal or brackets does not end it: `{{ '}}' }}` prints
`}}`, and `{{ {a: {b: 1}}.a.b }}` prints `1`. An `end` after a whole expression ends it, though more
could follow: over `{ a: 1 }`, `{{ a }}b }}` prints `1b }}`.

### Blocks inside blocks

By default a branch holds text and value macros, and a block in a branch is a `nested-block`
problem. With `nestedBlocks: true` a branch may hold blocks, to `maxNestedLevel` levels, a
top-level block being level 1, and a block past that is a `nested-level` problem. With
`nestedValues: false` a value macro in a branch, `#raw` among them, is a `nested-value` problem,
and a value macro outside every block is not.

## Compilation — `compileTemplate`

```ts
import { compileTemplate } from '@zvenigora/ng-eval-template';
```

`compileTemplate(text, options?)` takes a template's text and, optionally, a
`CompileTemplateOptions`, and returns a `CompileTemplateResult`, which has one of two forms, told
apart by `ok`. With `ok` true, `template` is the `CompiledTemplate` and `problems` is empty. With
`ok` false, there is no `template`, and `problems` holds at least one `TemplateProblem`. A consumer
reads a result and a problem, and does not build one.

A `CompiledTemplate` is a frozen handle with no field of its own. A `TemplateProblem` has three
fields: a `code` from the list under Problem codes, below, an `offset` into the text, and a
`message` for a person.

`CompileTemplateOptions` has ten keys, each optional: `start` and `end`, the delimiters, `{{` and
`}}` by default; `output`, `'html'` or `'text'`, `'html'` by default; `nestedBlocks`, `false` by
default; `nestedValues`, `true` by default; `colonIdentifiers` and `caseInsensitive`, each `false`
by default; `contextReadOnly`, `true` by default; `stopOnErrorCount`, `100` by default; and
`maxNestedLevel`, `2` by default.

For a problem in the text, `compileTemplate` does not throw: it returns the problem. It throws for
its argument and its options:

- a text that is not a string;
- options that are not a plain object: `null`, an array or a class instance throws, and an object
  with no prototype does not;
- an option it does not define, `onError` and `onErrorPrint` among them, a symbol key or a
  non-enumerable key included;
- a boolean option that is not a boolean, an `output` other than `'html'` or `'text'`, and a `start`
  or `end` that is not a string;
- a `start` or `end` that is empty, holds whitespace or a backslash, or starts with a letter, a
  digit, `_`, `$`, `.`, `:` or a character outside ASCII, so `${` is no `start`; and a `start` equal
  to the `end`;
- a `stopOnErrorCount` that is not a positive integer, and a `maxNestedLevel` that is not a positive
  integer of at most 100.

## Problem codes

`compileTemplate` returns every problem it finds, up to `stopOnErrorCount`, and then one more,
`too-many-problems`, which says the rest of the text was not checked. The list of codes is open: a
later release may add one, so a host handles a code it does not know.

A problem's `offset` counts UTF-16 code units from the start of the text. An expression starts at
the first character after `start`, or after the tag's name, that is not whitespace. The offset is:

- for `parse-error`, where the parse stopped; or the expression's start, when the checks or
  `compile` ran out of stack, or the parse did with a `RangeError`;
- for `empty-expression`, where the first `end` after the expression starts;
- for `comma` and `line-comment`, where the comma or the comment starts;
- for `tag-text`, the first character after the tag's name that is not whitespace, or the end of the
  text;
- for `switch-text`, where the text starts, or the tag that holds the macro or opens the block;
- for `too-many-problems`, the offset the next problem had;
- for `unclosed-tag`, `too-many-ends`, `statement-not-allowed`, `unsupported-statement`,
  `async-expression` and `prototype-name`, the expression's start;
- for `unclosed-block` and `empty-switch`, the start of the tag that opens the block;
- for every other code, the start of the tag.

| Code | The problem |
| :--- | :--- |
| `parse-error` | An expression does not parse, is not one expression, or nests too deeply to parse, check or compile. With `colonIdentifiers` off, a parse stopped at a colon between a name and a name character says what to do if the name is a colon-joined one |
| `empty-expression` | An expression is empty, or holds whitespace and comments only |
| `unclosed-tag` | The `start` of a value macro, or of a tag that takes an expression, has no `end` after it |
| `too-many-ends` | None of the first 100 possible ends of a tag closes one whole expression |
| `unknown-tag` | A `#` or `/` after `start` names none of the nine tags, an uppercase name among them. A macro that starts with `/` is read as a close tag: `/if` and `/switch` are close tags, so `{{ /if/.test(s) }}` gives `tag-text`, and any other name after the `/` is unknown |
| `tag-text` | Text after the name of a tag that takes none (`#else`, `#default`, `/if`, `/switch`), or no `end` after it |
| `comma` | A comma at a macro's top level, outside `#case` |
| `line-comment` | A line comment in a macro; a block comment is permitted |
| `statement-not-allowed` | A statement in a macro, such as an arrow function's block body |
| `unsupported-statement` | A statement in a macro that `eval-core` does not evaluate, with `eval-core`'s message. A macro has one statement problem at most, and this one comes first |
| `async-expression` | An `await`, an `async` function or an `import(…)` |
| `prototype-name` | An identifier that names a member of `Object.prototype`, such as `toString`: a name read or bound, a shorthand key (`{ toString }`) or a name in brackets (`a[toString]`). A name after a `.` (`a.toString`), a key written with a colon (`{ toString: 1 }`) and a string in brackets (`a["valueOf"]`) are not refused |
| `stray-tag` | A close with no open block of its kind, an `#elseif` or `#else` outside an `#if`, or a `#case` or `#default` outside a `#switch` |
| `unclosed-block` | An `#if` or `#switch` that is never closed |
| `branch-order` | A branch after `#else`, or a case after `#default` |
| `empty-switch` | A `#switch` with no `#case` and no `#default` |
| `switch-text` | Text, a macro or a block between `#switch` and its first `#case` or `#default` |
| `nested-block` | A block in a block's branch, with `nestedBlocks` off |
| `nested-value` | A value macro in a block's branch, with `nestedValues` off |
| `nested-level` | With `nestedBlocks` on, a block deeper than `maxNestedLevel`, a top-level block being level 1 |
| `too-many-problems` | Past `stopOnErrorCount` problems, the one that says the rest of the text was not checked |

## Rendering — `renderTemplate`

```ts
import { compileTemplate, renderTemplate } from '@zvenigora/ng-eval-template';
```

`renderTemplate(template, context?, options?)` takes the `template` of a `CompileTemplateResult`
whose `ok` is true, a context, and, optionally, a `RenderTemplateOptions`, and returns one string. It
parses nothing: `compileTemplate` compiled each expression once. The context is a plain object, a
class instance, a `Registry` or an `EvalContext`; with none, the context is empty. A value macro
prints `''` for `null` and `undefined`, and `String(value)` for any other value but a function or a
`Promise`, each a failure. Under `output: 'html'`, the default, what it prints has `&`, `<`, `>`,
`"` and `'` escaped, unless the macro is `#raw`.

`RenderTemplateOptions` has two keys, each optional: `onError`, a `TemplateErrorPolicy`, which is
`'undefined'`, `'throw'` or a function, `'undefined'` by default; and `onErrorPrint`, a string, `''`
by default. A failure is a throw while an expression is evaluated, a write the render refuses, a
value macro whose value is a function or a `Promise`, a `Promise` as a condition, a `#switch`
subject or a `#case` value, or a throw from `String(value)`. Under each policy:

- `'undefined'`: `onErrorPrint` is printed, as written and never escaped, in place of the value
  macro, or once in place of the whole `#if` or `#switch` when the failure is a condition's, a
  subject's or a `#case` value's, and nothing else of that block is printed;
- `'throw'`: the error leaves `renderTemplate` as it was thrown;
- a function: it is called with the error, and `onErrorPrint` is printed as under `'undefined'`.
  What it returns is not printed, and a throw from it leaves `renderTemplate`.

It throws, whatever `onError` says and before any macro runs, for:

- a first argument that is not a template `compileTemplate` returned;
- options that are not a plain object: `null`, an array or a class instance throws, and an object
  with no prototype does not;
- an option other than `onError` and `onErrorPrint`, a symbol key or a non-enumerable key included,
  and each of `compileTemplate`'s options among them;
- an `onError` that is none of the three forms, and an `onErrorPrint` that is not a string, `null`
  among them;
- a context of another shape: `null`, a primitive other than `undefined`, a function, an array, an
  object with no prototype, an object of another realm, and an object whose
  `Object.prototype.toString` tag is not `[object Object]`, such as a `Map`, a `Set` or a `Date`;
- with `contextReadOnly` on, the default, an `EvalContext`, which the render reads through and
  cannot guard: compile with `contextReadOnly: false` to render over one;
- a `Registry` or an `EvalContext` whose case mode is not the template's `caseInsensitive`. A
  `Registry`'s mode is its `options.caseInsensitive`: `true` is case-insensitive, and anything else
  is not. The check reads it as `eval-core` does, while a `Registry` resolves keys in the mode it
  was built in, so changing its `options` after it is built makes the two disagree: one built
  case-insensitive whose `options` are then set to `{}` is accepted by a case-sensitive template and
  still reads `COUNT` as `count`. An `EvalContext` must agree with the template twice: by its
  store, read the same way, a store that is not a `Registry` being read by exact key, and by its own
  `options.caseInsensitive`, which its lookups receive. One whose own `options.caseInsensitive` is
  set and is not a boolean throws whatever the template's mode, since a lookup may read it either
  way. A lookup the caller added, a prior scope and a scope pushed before the render each decide
  their own case, and the check reads none of them;
- a throw from the caller's own code, such as a getter or a proxy's trap, as the render reads the
  options or the context before any macro runs: under `caseInsensitive` a getter the copy reads,
  as the limit on `caseInsensitive` below says, and in either mode a `Symbol.toStringTag` getter,
  which the shape check reads. The error leaves `renderTemplate` as it was thrown.

## Limits

- **An Angular build is required.** `eval-core`, which a render evaluates on, is an Angular library,
  and this release promises nothing about plain Node
  ([A63](https://github.com/zvenigora/ng-eval/blob/master/docs/backlog.md#a63)).
- **Escaping guards against data, not against the author.** Under `output: 'html'` what is escaped
  is the value a value macro prints. The template's own text, `<script>` included, a `#raw` macro's
  value and `onErrorPrint` are printed as written. An escaped value is inert only where those five
  characters are what matters: in element text other than a `<script>` or `<style>` element's, and
  inside a quoted attribute that is not a URL, an event handler, a style or an `<iframe>`'s
  `srcdoc`. `href="{{ url }}"` is not made safe, since a `javascript:` URL holds none of them, and
  neither are `onclick="{{ v }}"`, `style="{{ v }}"` and `<script>{{ v }}</script>`, where
  `alert(1)` prints as written. A `srcdoc` attribute's value is the frame's page, read with its
  entities decoded, so in `<iframe srcdoc="{{ v }}">` an escaped `<script>` is a `<script>` again.
  In an unquoted attribute, `title={{ v }}`, a value with a space in it adds an attribute.
- **Where the result goes decides what it can do.** In an Angular page, bind it to `[innerHTML]`,
  where Angular's sanitizer reads it, rather than writing it into the page by another route. Do not
  count on sanitizing to keep a value private: a value a template puts in a URL, such as an image's
  `src`, goes to the server that URL names when the page loads it.
- **With `contextReadOnly` on, the default, a write is refused where the render's context is
  asked.** The context the render builds refuses an assignment or update to a name, other than a
  parameter of an arrow function the expression made: `{{ x = 5 }}` fails, and
  `{{ ((y) => y = 5)(1) }}` prints `5`. `eval-core`'s write policy, which that context answers,
  refuses an assignment or update to a member, and a call the expression makes of a built-in in
  `eval-core`'s table of writers, unless the object written is one the expression made, as the
  option's documentation says: `{{ o.k = 1 }}`, `{{ arr.push(1) }}` and `{{ arr.slice().sort() }}`
  fail, and `{{ [3, 1, 2].sort() }}` prints `1,2,3`. A write through `this` is a write to a member:
  `{{ this.x = 5 }}` fails too. Each refusal is a failure, which `onError`
  handles, over a plain object, a class instance and a `Registry` alike, in either case mode. A
  caller's `EvalContext` is not rendered at all: `renderTemplate` throws for it, as the list under
  Rendering says.
- **A write by any other route is not asked about**, and no list of those routes is complete
  ([A64](https://github.com/zvenigora/ng-eval/blob/master/docs/backlog.md#a64)). A function the
  host supplied, when `eval-core` calls it, runs as the host wrote it, its writes included: over a
  context holding `setK: (t) => (t.k = 9)` and `o`, `{{ setK(o) }}` sets the caller's `o.k`, and
  with `Reflect` given as `R`, so does `{{ R.set(o, 'k', 9) }}`. A built-in outside `eval-core`'s
  table changes what it is handed: a global regex's `test` moves its `lastIndex`, a `DataView`'s
  `setUint8` writes its buffer, and an iterator's `next` advances it. And `delete` is not refused.
- **A refused assignment may have run its right side.** `{{ o.k = bump() }}` fails after `bump`
  has run once, and `o.k` is unchanged.
- **With `contextReadOnly` off, a template writes what the host gives it.** A plain object, a class
  instance or a `Registry` is written as `eval-core` writes it, and a caller's `EvalContext` keeps
  the write policy it was built with. A name write lands on the object, or in the `Registry` and
  not in the object it was built from; under `caseInsensitive` a plain object or a class instance
  is copied, as the limit on `caseInsensitive` below says, so a name write lands on the copy and
  not on the caller's object. A member write lands on the caller's own nested object, in either
  case mode. Over a plain object, a class instance or a `Registry`, a write through `this` goes
  to that object, never to an arrow function's parameter: to the object, to the copy under
  `caseInsensitive`, or into the `Registry`. `{{ this.x = 5 }}|{{ x }}` over `{ x: 1 }` prints
  `5|5`, and so does `{{ ((x) => this.x = 5)(1) }}|{{ x }}`, where `{{ ((x) => x = 5)(1) }}|{{ x }}`
  prints `5|1`. `eval-core` may refuse such a write, and it does, in either case mode, where the
  object's value for the name is `undefined`, such as for a name the object does not hold: a
  refusal is a failure, and `{{ this.y = 1 }}` fails where `{{ y = 1 }}` writes `y`. Turn the
  option off only for a template whose author may change what the context holds.
- **Evaluation time and memory are not bounded, and neither is compile work.** `stopOnErrorCount`
  counts the problems one compile lists, `maxNestedLevel` how deep blocks nest with `nestedBlocks`
  on, and a fixed 100, which is not an option, the possible ends tried in one tag; whatever they
  say, a text with more tags, or a longer expression, takes more work to compile. Nothing bounds a
  regular expression's backtracking or an allocation: `(/^(a+)+$/).test(text)` can take time
  exponential in the length of `text`
  ([A62](https://github.com/zvenigora/ng-eval/blob/master/docs/backlog.md#a62)).
- **`${` cannot be a `start`**, by the rule the list under Compilation gives for both delimiters.
- **A context key named `await` cannot be read by its name.** A macro is parsed so that an `await`
  expression, `{{ await a }}`, is an `async-expression` problem, and a bare `{{ await }}` is a
  `parse-error`. `{{ this.await }}` reads the key, and a member named `await` is read as any other:
  `{{ o.await }}`.
- **A block comment in a macro prints nothing, and a line comment is a problem.** After an
  expression's start a block comment may stand, an `end` inside it included: `{{ a /* }} */ }}`
  prints the value of `a`. A value macro cannot start with one: `{{ /* note */ a }}` starts with
  `/`, so it is read as a close tag, an `unknown-tag` problem. A line comment is a `line-comment`
  problem wherever it stands in a macro, in a template literal's substitution or a `#case` list
  among them, and JavaScript's `<!--`, and its `-->` at the start of a line, are line comments.
- **Under `caseInsensitive` a plain object or a class instance is copied, once per render.** A
  plain object or a class instance as the context is copied into a case-insensitive store when a
  render starts, by its own enumerable string keys
  ([A57](https://github.com/zvenigora/ng-eval/blob/master/docs/backlog.md#a57)). A getter among
  them is read once per render, and every macro reads the value it gave. One that throws makes
  `renderTemplate` throw, whatever `onError` says and before any macro runs, whether a macro reads
  it or not, as the list under Rendering says. A non-enumerable or symbol-keyed property, and a
  getter or a method a class instance inherits, are not copied: over such an instance `{{ g }}`
  prints `''` and `{{ m() }}` is a failure. Of two keys that differ only in case, the one listed
  last is read. The copy is shallow, so a nested object is the caller's own. A `Registry` and an
  `EvalContext` are not copied.
- **A `Date` prints in the local time zone**, as `String(date)` gives it.
- **A name the context lacks prints `''`**, and so does a member of `undefined` or `null`, while
  `{{ missing + 1 }}` prints `NaN`: a mistyped name read as a value is silent. A call of one,
  `{{ fomrat(1) }}`, is a failure, which `onError` handles. A name `eval-core` refuses as it
  renders, such as `prototype`, is a failure, whether the context holds it or not, and one
  `compileTemplate` refuses, such as `toString`, is a `prototype-name` problem.
