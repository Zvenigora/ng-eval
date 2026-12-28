# ng-eval guide

This guide is for a developer who has installed an ng-eval package and has a task to do with it.

It shows how a task is done. The reference is each package's README, which says what the package
does, what it refuses and which versions it needs; the [root README](../README.md#packages) links
each one. Before you evaluate text that a user wrote, read [`SECURITY.md`](../SECURITY.md).

## Pages

- [Choose a package](choose-a-package.md): from what your application has to do to a package, with a
  short use of each.
- [Rules and a form together](rules-and-a-form.md): field expressions that say how a field looks,
  and stored rules that say what to do when a value changes, on one form.
- [Check text before storing it](check-text-before-storing.md): the check of the package that will
  run a text, and a run over sample data.

## Worked examples

Both build the same checkout form with `@zvenigora/ng-eval-forms`. The rules of its fields are
strings that arrive at runtime, from a server for example.

- [With Reactive Forms](../docs/forms/worked-example.md). Its reference starts at
  [Quick start — Reactive Forms](../modules/eval-forms/README.md#quick-start--reactive-forms-reactive).
- [With Signal Forms](../docs/forms/worked-example-signals.md). Its reference starts at
  [Signal Forms](../modules/eval-forms/README.md#signal-forms--signals).

The [demo site](https://zvenigora.github.io/ng-eval/) runs examples of each package in the browser,
each with its source.
