# Changelog — `@zvenigora/ng-eval-template`

All notable changes to `@zvenigora/ng-eval-template` are documented in this file. The other packages in this repository keep their own, listed in the [root changelog](../../CHANGELOG.md).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

---

## [0.2.0] - 2026-12-31

**The `eval-core` range is `>=0.17.0 <0.18.0`, in which a `Registry`'s mode is fixed when it is
built** ([A73](../../docs/backlog-retired.md#a73)). A minor for the range. No declaration or member
in 0.1.0's `.d.ts` changes.

### Changed
- **Documentation: the README links the [guide](../../guide/README.md), and no longer links the
  backlog.** No limit it states changes. The guide starts from a task and states no contract: the
  README stays the reference.
- **Documentation: a `Registry`'s mode is fixed when it is built**
  ([A73](../../docs/backlog-retired.md#a73)). The README said that a `Registry` whose `options` are
  changed afterwards is taken for the mode they give, which `eval-core` no longer allows. The
  render's check is 0.1.0's.
- **The `eval-core` range is `>=0.17.0 <0.18.0`**, where it was `>=0.16.2 <0.17.0`. Over 0.16.6 a
  `Registry` whose `options` are changed after it is built could still pass the render's check and
  read a key in the other case.
- **The error of a macro that gives a `Promise` names no version**: it ends in
  `and a render is not async.`, where it ended in `and an async render is not in 0.1.0.`

---

## [0.1.0] - 2026-12-06

Phase 17 of the [roadmap](../../ROADMAP.md): the first release of `@zvenigora/ng-eval-template`,
text with macros, each macro an `eval-core` expression, compiled once and rendered to a string.
Design and rationale in `docs/eval-template/plan.md`; consumer documentation in the
[package README](README.md).

### Added
- **`compileTemplate`.** `compileTemplate(text, options?)` reads a template's text and returns
  either the compiled template or every problem it found, each with a `code`, an `offset` into the
  text and a `message`, up to `stopOnErrorCount` and one more saying the rest was not checked; the
  README lists the codes. It does not throw for a problem in the text; it throws for its argument and
  its options: a text that is not a string, options that are not a plain object (an array or a
  class instance throws), an option it does not define, `onError` among them, an option of the
  wrong type, a refused delimiter, and a bound that is not a positive integer in range. The package
  peers `acorn-walk ^8.3.0`. Phase 17 step 4.
- **`renderTemplate`.** `renderTemplate(template, context?, options?)` renders a template
  `compileTemplate` returned over a plain object, a class instance, a `Registry` or an
  `EvalContext`, to one string, and parses nothing. `onError`, `'undefined'` by default, `'throw'`
  or a function, says what a failure does, and `onErrorPrint`, `''` by default, is what it prints,
  as written. Under `output: 'html'` a value macro's `&`, `<`, `>`, `"` and `'` are escaped, unless
  the macro is `#raw`. With `contextReadOnly` on, the default, a write by an expression is refused
  where the render's context is asked, as the option's documentation says, and an `EvalContext` as
  the context throws. It throws, whatever `onError` says, for a first argument `compileTemplate` did
  not return; for options that are not a plain object, an option it does not define, and an option
  of the wrong type; for a context of another shape; and for a `Registry` or an `EvalContext` whose
  case mode, read as the README says, is not the template's: a `Registry` by its
  `options.caseInsensitive`, and an `EvalContext` by its store, read the same way, and by its own
  `options.caseInsensitive`, which throws in either mode when it is set and is not a boolean. A
  throw from the caller's own code as the render reads the options or the context before any macro
  runs, such as a getter the `caseInsensitive` copy reads, leaves `renderTemplate` as it was thrown,
  whatever `onError` says. Phase 17 step 5.
