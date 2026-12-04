# @zvenigora/ng-eval-template

Text templates for [`@zvenigora/ng-eval-core`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-core#readme)
expressions: text with macros, each macro an expression.

**This package is not published.** It is at version 0.0.0 while it is built, and its first release
will be 0.1.0. Until then this file describes what is built so far, which compiles and renders a
template.

## Install

The package is not on npm yet. Its peer dependencies are `@zvenigora/ng-eval-core >=0.16.2 <0.17.0`
and `acorn-walk ^8.3.0`. `@angular/core` is not one: this package imports nothing from it, and it
is `eval-core`'s peer.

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
the boundary**: each function it holds is the host's own code, which a macro can call and whose own
writes the render does not refuse, so give a template only the context you would let its author
use.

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
  their own case, and the check reads none of them.
