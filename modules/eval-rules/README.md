# @zvenigora/ng-eval-rules

Rules for
[`@zvenigora/ng-eval-core`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-core#readme)
expressions: a rule compiled once and evaluated to a result, and an engine that runs a set of rules
and workflows for the events a host emits and hands their effects to the host. An async engine waits
for a rule's calculation that is an `await`, and for the host to commit. A second entry point,
`/signals`, emits an event when an Angular signal changes.

The [demo site](https://zvenigora.github.io/ng-eval/) runs examples from this README in the browser,
each page with a link to the section it comes from.

The [guide](https://github.com/zvenigora/ng-eval/blob/master/guide/README.md)
starts from a task, such as choosing a package or using two together.

**Contents**, from one rule to a set of them that an engine runs:

- **The package**
  - [Install](#install)
  - [Sibling packages](#sibling-packages)
  - [Security](#security)
  - [Limits](#limits), at the end of the file
- **One rule**
  - [Quick start](#quick-start)
  - [The rule format](#the-rule-format)
  - [Compilation — `compileRule`](#compilation--compilerule)
  - [Problem codes](#problem-codes)
  - [Evaluation — `evaluateRule` and `evaluateInit`](#evaluation--evaluaterule-and-evaluateinit)
    - [The result](#the-result)
    - [The trace](#the-trace)
  - [Testing — `runRuleTest`](#testing--runruletest)
  - [Caching — `RuleRegistry`](#caching--ruleregistry)
- **An engine**
  - [The engine — `createRuleEngine`](#the-engine--createruleengine)
    - [Loading — `load`](#loading--load)
    - [Events — `emit`](#events--emit)
    - [Workflows](#workflows)
    - [The queue and the loop guard](#the-queue-and-the-loop-guard)
    - [Conflicts](#conflicts)
    - [Failures](#failures)
    - [Initialization — `init`](#initialization--init)
    - [The report](#the-report)
  - [The async engine — `createAsyncRuleEngine`](#the-async-engine--createasyncruleengine)
    - [An `await` in a calculation](#an-await-in-a-calculation)
    - [What an event waits for](#what-an-event-waits-for)
    - [The queue and the promise](#the-queue-and-the-promise)
    - [What an event causes](#what-an-event-causes)
    - [Cancellation](#cancellation)
    - [Without an engine — `evaluateRuleAsync`](#without-an-engine--evaluateruleasync)
- **`/signals`**
  - [Signals — `createSignalRuleEngine`](#signals--createsignalruleengine)
    - [Changes — `valueChanged`](#changes--valuechanged)
    - [The end of the watch — `destroy`](#the-end-of-the-watch--destroy)

## Install

```sh
npm install @zvenigora/ng-eval-rules @zvenigora/ng-eval-core
```

Peer dependencies: `@angular/core >=19.0.0`, `@zvenigora/ng-eval-core >=0.17.0 <0.18.0` and
`acorn-walk ^8.3.0`. Only the `/signals` entry point, `@zvenigora/ng-eval-rules/signals`, imports
`@angular/core`, which is also `eval-core`'s peer.

## Sibling packages

- [`@zvenigora/ng-eval-core`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-core#readme)
  — the expression evaluator a rule's expressions run on. Its README documents the expression
  syntax.
- [`@zvenigora/ng-eval-signals`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-signals#readme)
  — an expression over a context of signals as an Angular `Signal`, which recomputes exactly when a
  key the expression read has changed.
- [`@zvenigora/ng-eval-forms`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-forms#readme)
  — Angular form field properties driven by expressions that arrive as strings at runtime, for
  Reactive Forms and Signal Forms.
- [`@zvenigora/ng-eval-template`](https://github.com/zvenigora/ng-eval/tree/master/modules/eval-template#readme)
  — text with macros, each macro an `eval-core` expression.

The sources for each are in the [@zvenigora/ng-eval](https://github.com/zvenigora/ng-eval)
repository.

## Security

**ng-eval is not a sandbox.** An expression reaches whatever its context holds, and every function
in the context runs with the host's privileges.
[`SECURITY.md`](https://github.com/zvenigora/ng-eval/blob/master/SECURITY.md) covers the threat
model, the protections the code has, and where they stop.

**Rule text is untrusted.** A rule's expressions, and a branch's guards, are `eval-core`
expressions, and `SECURITY.md` applies to them as to any; what a run or a guard is given reaches
them as the facts, the event, the functions and `run`, and a guard reads `labels` too. **The
functions are the boundary**: each is the host's own code and runs with the host's privileges,
whatever arguments a rule or a guard passes it, so give either only the functions you would let its
author call.

## Quick start

A rule is data, whose fields hold `eval-core` expressions as strings. `compileRule` checks a rule
and compiles it once, and `evaluateRule` runs the compiled rule against facts.

```ts
import { compileRule, evaluateRule } from '@zvenigora/ng-eval-rules';

const compiled = compileRule(
  {
    id: 'order-discount',
    filter: { match: { order: { status: 'open' } }, when: 'order.total > 0' },
    calculations: [
      { name: 'discount', value: 'order.total >= 100 ? 10 : 0' },
      { name: 'net', value: 'order.total - order.total * calc.discount / 100' },
    ],
    decisions: [
      { name: 'tier', cases: [{ if: 'calc.net >= 500', value: 'gold' }, { value: 'standard' }] },
    ],
    outputs: [{ on: { decision: 'tier', is: 'gold' }, items: ['notify("vip", order.id)'] }],
  },
  { effects: { notify: {} } },
);
if (!compiled.ok) {
  throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
}

const result = evaluateRule(compiled.rule, {
  facts: { order: { id: 7, status: 'open', total: 600 } },
});
result.status;  // 'completed'
result.calc;    // { discount: 10, net: 540 }
result.labels;  // { tier: 'gold' }
result.effects; // [{ name: 'notify', args: ['vip', 7] }]

evaluateRule(compiled.rule, {
  facts: { order: { id: 8, status: 'paid', total: 600 } },
}).status; // 'skipped'
```

The first order matches the filter, so the calculations run in order, the decision takes the label
of its first case whose `if` is truthy, and the output, on that label, runs its item. `notify` is
declared to `compileRule` as an effect, so its call is recorded in `effects` and not performed:
performing it is the host's. The `{}` is the effect's declaration: an object that may hold `key`, a
function of the effect's arguments, which `compileRule` does not call and the engine calls to find
conflicts ([Conflicts](#conflicts)). A `key` that is neither a function nor `undefined` throws a
`TypeError`, and any other key throws, as an unknown option does.
The second order's `status` does not match the filter, and the run is skipped.

## The rule format

A rule can be written in JSON and arrive as text, or be written in TypeScript and typed by
`defineRule`. Only `id` is required of a rule, and a section that is absent is empty.
Every expression
field is a string of `eval-core` expression text, and a field the table does not list is a
problem, `unknown-field`.

| Field | Type | In a run |
| :--- | :--- | :--- |
| `id` | A non-empty string | Any text: it need not be an identifier |
| `kind` | `'rule'`, or absent | Not read; `compileRule` gives `invalid-field` for any other value, and a rule engine's `load` reads `'sequence'` and `'branch'` as workflow nodes, below |
| `name`, `description` | Strings | Not read |
| `meta` | Any JSON value | Not read: the host's own data about the rule |
| `active` | A boolean, default `true` | `false` makes every evaluation of the rule do nothing |
| `strict` | A boolean, default `false` | A decision that matches no case fails the run |
| `statements` | A boolean | Overrides the compile option; an effect item is one call whatever it is |
| `debug` | A boolean, default `false` | The trace's expression-level detail |
| `triggers` | `{ event, match? }[]` | Read by the engine: an event runs the rule when a trigger names it, and its `match`, if any, matches the payload; `load` refuses `triggers` inside a workflow |
| `filter` | `{ match?, when? }` | `match` against the facts, and `when`; a miss of either skips the rule |
| `onInit` | Effect items | Run by `evaluateInit`, and by the engine's `init()`; `load` refuses an `onInit` item inside a workflow |
| `calculations` | `{ name, when?, value }[]` | In order: `when`, if present, then `value`, which becomes `calc.<name>`; a falsy `when` skips its `value` |
| `decisions` | `{ name, strict?, cases: { if?, value }[] }[]` | In order: the label is the `value` of the first case whose `if` is truthy or absent; with none, the decision has no label |
| `outputs` | `{ on: { decision, is }, items }[]` | In order: when the decision's label is one of `is`, the items run |
| `exports` | `{ name, value }[]` | Evaluated by `evaluateRule`, in order, after the outputs: each `value` becomes the export's, which the result's `exports` holds once the run completes, and the later nodes of the rule's workflow read as `run.<name>`; `load` refuses an export of a top-level rule, and a name two rules of one workflow export |
| `onError` | Effect items, which may read `error` | Run by the engine after the batch the rule's run is in, an event's top-level rules' or a workflow child's: when the rule's run failed, or the batch held an effect of the rule and failed or was refused |

A calculation's and a decision's `name` is an identifier, `[A-Za-z_$][A-Za-z0-9_$]*`, and a
decision's is neither a calculation's nor another decision's. An export's `name` is an identifier
too, and no other export's, and its `value` is one expression, whatever `statements` is. A case's
`value` is a label, a constant and not an expression: a string, a finite number or a boolean. A case
with no `if` always matches, so it is the last: a case after it is `unreachable-case`. A decision's
`strict` overrides the rule's. An output's `is` is one label or a non-empty list of labels, each the
label of a case of its decision.

An expression reads a fact by its name, a calculation's value as `calc.<name>`, the event as
`event`, and a declared function by its name; Problem codes lists what `compileRule` refuses. A
filter's `when`, a calculation, a case's `if`, an output's items and an export's `value` may also
read `run.<name>` or `run?.<name>`. `run` is the input's `run`, or, in a rule engine, the exports of
the runs that completed in the earlier nodes of the rule's workflow; with neither it holds no
member. A name `eval-core` refuses, as it refuses `toString`, fails the run whether `run` holds it
or not; any other name it does not hold reads `undefined`; a fact named `run` is not reached. An
effect item is one call of a declared effect, which the run records.

A rule engine's `load` also reads two workflow nodes, which `compileRule` does not compile: a
sequence, `{ kind: 'sequence', id, nodes }`, and a branch, `{ kind: 'branch', id, cases }`, each
case `{ if?, node }`. A child, in `nodes` or a case's `node`, is a rule, a sequence, a branch, or an
array of rules; `nodes`, `cases` and an array of rules each hold at least one, an array of rules
holds rules only, and a case with no `if` is the last, a case after it `unreachable-case`. A case's
`if`, its guard, is one expression, statements off, compiled with the engine's `colonIdentifiers`,
functions and effects: it reads the facts, `event`, `run.<name>` or `run?.<name>`, a label as
`labels.<ruleId>.<decision>`, or `labels['<ruleId>'].<decision>` for an id that is not an
identifier, and the declared functions, and refuses `calc`, `error`, an effect, a label `eval-core`
refuses to read, as it refuses `toString`, and any other use of `labels`, `labels?.<ruleId>` and
`labels.<ruleId>?.<decision>` among them. A sequence's `onError` is `'stop'`, the default, or
`'continue'`. A workflow node may hold `name`, `description`, `meta` and `active`, as a rule may,
and a top-level one `triggers`, as a rule's. A workflow nests at most 32 nodes deep, the top-level
node the first, and an array of rules counts as one node. [Workflows](#workflows) says how an event
runs them.

A `match` is a pattern with no operators. A scalar matches a value `===` to it. An array is
any-of: it matches a value that one of its elements matches, and an array that holds such a
value. An object matches an object that is not an array or a function and has, as its own
properties, every
key the pattern names, each matching, whatever other keys it has. A `match` holds only values
JSON can write, and no `NaN` or infinity.

## Compilation — `compileRule`

`compileRule` checks a rule and compiles it, and `defineRule` types a rule written in TypeScript.
The format's types are `Rule`, `RuleTrigger`, `RuleFilter`, `RuleCalculation`, `RuleDecision`,
`RuleDecisionCase`, `RuleOutput` and `RuleExport`, and a workflow's are in [Workflows](#workflows);
`compileRule` takes a `CompileRuleOptions` and returns a `CompileRuleResult`, which holds a
`CompiledRule` or a list of `RuleProblem` values.

```ts
import { compileRule, defineRule } from '@zvenigora/ng-eval-rules';

const shipping = defineRule({
  id: 'shipping',
  calculations: [{ name: 'fee', value: 'calc.weight * 2' }],
  decisions: [{ name: 'speed', cases: [{ value: 'standard' }, { if: 'express', value: 'express' }] }],
});
const compiled = compileRule(shipping);
compiled.ok; // false
compiled.problems.map((problem) => [problem.code, problem.path]);
// [['unknown-calculation', 'calculations[0].value'], ['unreachable-case', 'decisions[0].cases[1]']]
```

One call finds both problems: `calc.weight` is read and no calculation assigns it, and the second
case follows a case with no `if`.

## Problem codes

For a rule JSON can write, `compileRule` does not throw for the rule's problems: it returns every
problem it finds, each with a `code`, a `path` such as `decisions[0].cases[1].if`, and a `message`.
A `match`'s walk stops at the first of two bounds it meets: at its 101st problem it gives its first
100 and one saying there are more; past 100,000 values it gives the size problem alone, whatever it had
found. In a `match`'s path a
key shows as `.key` when it is an ASCII identifier of at most 64 UTF-16 code units, and otherwise
in brackets, quoted as JSON: `filter.match["Q1:1"]`. A longer key is cut to its first 64 code
units and `…` before it is quoted.
A rule built in code runs its own getters and proxy traps as `compileRule` reads it, and one may
throw. A `match` is checked and copied in one reading, so the rule compiled holds what was checked.
The list of codes is open: a later release may add one, so a host handles a code it does not know.

| Code | The problem |
| :--- | :--- |
| `invalid-field` | A field holds a value of the wrong kind; a `match` nests more than 64 arrays and objects, itself the first, or holds more than 100,000 values, counting itself and a value once on each path to it; a `match`'s walk stopped at its 101st problem, the last saying so; in a set an engine loads, an array of rules is a node of the set, is empty, or holds an array, a sequence or a branch, a sequence's `nodes` or a branch's `cases` is empty, a case is not an object, a node is 33 deep, the top-level node the first, and `load` reads nothing in it, or a workflow node, a case, a `nodes` or `cases` array or an array of rules is the same object as one at an earlier path |
| `missing-field` | A required field is absent |
| `unknown-field` | A field the format does not list |
| `invalid-name` | A calculation's, a decision's or an export's name is not an identifier |
| `duplicate-name` | A decision's name is a calculation's or another decision's, or an export's name another export's |
| `duplicate-id` | In a set an engine loads, a node `load` reads has the `id` of an earlier node, a node before its children; a rule that did not compile, and a workflow node whose own fields have a problem, are compared with none; `compileRule` alone never gives it |
| `unknown-kind` | In a set an engine loads, a node's `kind` is not `'rule'`, `'sequence'` or `'branch'` |
| `triggers-in-workflow` | In a set an engine loads, a node inside a workflow has `triggers` |
| `on-init-in-workflow` | In a set an engine loads, a rule inside a workflow has an `onInit` item |
| `export-outside-workflow` | In a set an engine loads, a top-level rule has an export |
| `duplicate-export` | In a set an engine loads, a rule exports a name an earlier rule of its workflow exports |
| `unknown-export` | In a set an engine loads with no other problem, a rule or a guard reads a `run.<name>` that no node able to run before it exports; a top-level rule's read of `run` is one |
| `unknown-rule` | In a set an engine loads with no other problem, a guard reads a label of a rule that no node able to run before its branch is |
| `invalid-declaration` | A declared function or effect has a reserved name, is declared twice, or is not one identifier |
| `refused-name` | `eval-core` refuses to read a calculation's name, or an export's as `run.<name>`, or to call a declared name; in a set an engine loads, it refuses to read a label a guard reads, for its rule's `id` or its decision's name, as it refuses `toString` |
| `parse-error` | An expression does not parse, or is nested too deeply to check |
| `empty-expression` | An expression is empty |
| `not-one-expression` | With statements off, a field is not one expression |
| `statement-not-allowed` | With statements off, a statement sits inside the expression |
| `unsupported-statement` | With statements on, a statement `eval-core` does not evaluate |
| `async-expression` | An `await`, but one that is the whole `value` of a calculation compiled under [`asyncCalculations`](#an-await-in-a-calculation); an async function, a `for await` or an `import(…)` |
| `this-expression` | A `this` |
| `reserved-name` | A reserved name used as the format does not allow |
| `reserved-prefix` | With `colonIdentifiers`, a name whose first segment is a reserved name |
| `declared-name` | A declared function or effect bound, assigned or deleted |
| `unknown-calculation` | A `calc.` name no calculation assigns |
| `read-before-assignment` | A `calc.` name read before every calculation that assigns it |
| `calculation-in-on-error` | An `onError` item reads a `calc.` name |
| `invalid-effect-item` | An effect item is not one call of a declared effect |
| `effect-outside-item` | A declared effect named anywhere but as an item's call |
| `unknown-decision` | An output names no decision; in a set an engine loads with no other problem, a guard reads a label of a decision its rule does not have |
| `unknown-label` | An output's `is` holds a label no case of its decision has |
| `unreachable-case` | A case after a case with no `if` |

## Evaluation — `evaluateRule` and `evaluateInit`

`evaluateRule(rule, input)` runs a compiled rule against a `RuleInput` of `facts`, `event`,
`functions` and `run`, and returns a `RuleResult`: a `RuleStatus`, the calculations and labels, a
`RuleEffect` for each effect the rule called, which it records and does not perform, the exports,
and the run's trace. A run that fails keeps no effect and no export, and `run`'s own enumerable
properties are read once, as the input is checked: a property the host sets or replaces later does
not reach the run, and a value one holds is not copied, so a change inside it does. `evaluateInit`
runs a rule's `onInit` items the same way. For an active rule, either throws, before any field runs,
for an input that is `null`, an array or not an object, an own key of the input that `RuleInput`
does not name, a symbol or a non-enumerable one included, a field the input inherits, facts that are
not a plain object, `functions` that is an array or not an object (absent or `null` is none), a
declared function with no implementation, an implementation with no declaration or that is not a
function, and a `run` that is not a plain object (absent is none), and passes on what the facts
throw as their prototype is read, as they are checked, or as the filter's `match` reads them, and
what `run` throws as it is read; either throws for a rule `compileRule` did not return, active or
not; an inactive rule runs nothing else and checks nothing else. `evaluateRule` also throws for an
active rule with a calculation that is an `await`, which
[`evaluateRuleAsync`](#without-an-engine--evaluateruleasync) runs. A function a field gives, such as
an arrow among the calculations, runs later against the facts alone: called after the run, its
`calc`, `event`, `run` and declared functions name the facts' own; [Limits](#limits) says which names
the run binds.

`compileRule` is told of a function by name, in its `functions` option, and each run's `functions`
gives its implementation:

```ts
import { compileRule, evaluateInit, evaluateRule } from '@zvenigora/ng-eval-rules';

const compiled = compileRule(
  {
    id: 'greeting',
    onInit: ['log("start", event.user)'],
    calculations: [{ name: 'text', value: 'greet(event.user)' }],
  },
  { functions: ['greet'], effects: { log: {} } },
);
if (!compiled.ok) {
  throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
}

const input = {
  facts: {},
  event: { user: 'Ann' },
  functions: { greet: (name: string) => `Hello, ${name}` },
};
evaluateInit(compiled.rule, input).effects; // [{ name: 'log', args: ['start', 'Ann'] }]
evaluateRule(compiled.rule, input).calc;    // { text: 'Hello, Ann' }
```

### The result

A `RuleResult`'s `status`, a `RuleStatus`, is `'inactive'` when the rule's `active` is `false`,
`'skipped'` when the filter does not match, `'completed'` when the run reaches its end, `'failed'`
when the run stops at a failure, such as a field that throws or a strict decision that matches no
case, and `'cancelled'` when a signal ended it, which `evaluateRule` and `evaluateInit`, as they
take none, do not give ([Cancellation](#cancellation)). The list is open: a later release may add a
status, so a host handles one it does not know. `calc` and `labels` hold, by name, the values and
the labels the run reached, and are frozen; `trace` is there on every status; and `error`, on a
failed or a cancelled run alone, is what the run threw, or the signal's `reason`.

### The trace

`trace` is a `RuleTrace`, `{ rule, entries }`: the rule's `id`, and the run's `RuleTraceEntry`
values, in the order the run reached them, a failed or a cancelled run's up to its end. Each entry
has a `kind`, and a `path` written as a problem's is, such as `decisions[0].cases[1]`:

- `'field'`: a field the run evaluated, with the `value` it gave or the `error` it threw, and
  `at`, the milliseconds from the run's start to the field's, by `performance.now()`. Under the
  rule's `debug`, and only then, it also holds `namesRead`, `evalTrace` and
  `evalTraceTruncated`, which the `RuleTraceEntry` type documents.
- `'skipped'`: a calculation's `value` that its falsy `when` skipped.
- `'matched'`: the case a decision matched.

The kinds are open: a later release may add one, so a host passes over one it does not know. The
trace is frozen, and holds a field's value by reference.

```ts
import { compileRule, evaluateRule } from '@zvenigora/ng-eval-rules';

const compiled = compileRule({
  id: 'order-size',
  calculations: [
    { name: 'fee', when: 'order.express', value: '5' },
    { name: 'total', value: 'order.total' },
  ],
  decisions: [{ name: 'size', cases: [{ if: 'calc.total > 100', value: 'large' }, { value: 'small' }] }],
});
if (!compiled.ok) {
  throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
}

const result = evaluateRule(compiled.rule, { facts: { order: { express: false, total: 40 } } });
result.trace.entries.map((entry) => [entry.kind, entry.path]);
// [
//   ['field', 'calculations[0].when'],
//   ['skipped', 'calculations[0].value'],
//   ['field', 'calculations[1].value'],
//   ['field', 'decisions[0].cases[0].if'],
//   ['matched', 'decisions[0].cases[1]'],
// ]
```

The first calculation's `when` is falsy, so its `value` is skipped, and the decision's first case
does not match, so its second, which has no `if`, does.

## Testing — `runRuleTest`

`runRuleTest(rule, test, functions?)` runs a `RuleTest`, `{ ruleId, given, expect }`, through
`evaluateRule`, with `functions` as the input's, and returns a `RuleTestResult`: whether the test
passed, the run's `RuleResult`, and the first difference, a `RuleTestDifference`, when it did not.
It throws for a rule `compileRule` did not return; for an active one with a calculation that is an
`await`, which `runRuleTestAsync` runs; for a test of another rule; for a test, a
`given` or an `expect` that is `null`, an array or not an object, holds an own key `RuleTest` does
not define, a symbol or a non-enumerable one included, or inherits a field; and for an `expect`
whose `calc` or `labels` is not such an object, whose `effects` is not an array or whose `skipped`
is not a boolean, an `undefined` field being absent. It checks nothing those fields hold, and
leaves `given` to `evaluateRule`, which checks no input of an inactive rule. What `evaluateRule`
throws, and what a value of the result throws as it is compared, passes through. It compares
values to a depth of 100, a name of `calc` or an item of `effects` being at depth 1, and throws a
`RangeError` where it reaches a value the test and the result both hold deeper than that, a cycle
included.

A test's `calc` and `labels` are compared at the names they list, and no other, and its `effects`
as the whole list:

```ts
import { compileRule, runRuleTest } from '@zvenigora/ng-eval-rules';

const compiled = compileRule({
  id: 'discount',
  calculations: [{ name: 'discount', value: 'total >= 100 ? 10 : 0' }],
});
if (!compiled.ok) {
  throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
}

const outcome = runRuleTest(compiled.rule, {
  ruleId: 'discount',
  given: { facts: { total: 50 } },
  expect: { calc: { discount: 10 } },
});
outcome.passed;               // false
outcome.difference?.path;     // 'calc.discount'
outcome.difference?.expected; // 10
outcome.difference?.actual;   // 0
```

## Caching — `RuleRegistry`

`RuleRegistry` caches compiled rules by `id`. `new RuleRegistry(options?)` takes a
`RuleRegistryOptions`, `{ compile?, maxEntries? }`: `compile`, the `CompileRuleOptions`
every compile uses, checked and copied when the registry is constructed, so a later change
to that object changes nothing; `maxEntries`, the most rules it holds, an integer from 1,
500 by default. `registry.compile(text, version?)` takes a rule's JSON text and returns
what `compileRule(JSON.parse(text), compile)` returns. It returns the stored result, the
same object, when it holds one for the rule's `id` stored with the same `version`, or,
without a `version`, stored without one from the same text. A `version` is the caller's
promise that the text is the same: the text is not compared. A reuse makes the entry the
most recently used. Any other request compiles: a result with no problems is stored, frozen,
in place of the id's entry, and the least recently used entry is evicted past
`maxEntries`; a result with problems is not stored, and removes the id's entry.
`registry.invalidate(id)` removes the id's entry, if there is one. The constructor throws a
`TypeError` for options that are not a plain object, that hold an own key other than
`compile` and `maxEntries`, a symbol or a non-enumerable one included, or whose
`maxEntries` is not an integer from 1, an `undefined` field being absent, and throws what
`compileRule` throws for the `compile` options, with `compileRule`'s message.
`registry.compile` throws a `TypeError` for a `text` that is not a string or a `version`
that is given and is not one, and lets `JSON.parse`'s error through; neither changes an
entry. `registry.invalidate` throws a `TypeError` for an `id` that is not a string.

```ts
import { RuleRegistry } from '@zvenigora/ng-eval-rules';

const registry = new RuleRegistry();
const text = '{"id":"discount","calculations":[{"name":"discount","value":"total >= 100 ? 10 : 0"}]}';
const first = registry.compile(text, '1');
first.ok;                              // true
registry.compile(text, '1') === first; // true: the stored result
registry.compile(text, '2') === first; // false: compiled again
```

## The engine — `createRuleEngine`

`createRuleEngine(options)` returns a `RuleEngine`, which holds a set of rules and workflows and
runs them for the events the host emits: the rules record effects, and the engine hands them to the
host, which performs them. Its options, a `RuleEngineOptions`, are:

- `facts` and `sink`, its two ports, each a required function: `facts` is called for the facts the
  rules of an event, and a branch's guards, read, and `sink` is handed the effects the rules record,
  a batch at a time;
- `functions`, the host's implementations by name: each name is declared to `compileRule` for every
  rule the engine loads, and each implementation is given to every run and every guard;
- `effects`, the effects declared to `compileRule`, each by a `RuleEffectDeclaration`, `{}` or
  `{ key }`, and `statements` and `colonIdentifiers`, handed to `compileRule` for every rule;
- `maxDepth`, the loop guard's bound, a positive integer, 16 by default;
- `onConflict`, what a conflict in a batch does: `'report'`, the default, or `'error'`;
- `onRun` and `onError`, the host's callbacks, each an optional function: `onRun` is handed a report
  of each event and each `init()` call, and `onError` each failure.

`createRuleEngine` throws a `TypeError` for options that are not a plain object; for an own key it
does not define, a symbol or a non-enumerable one included; for a `facts` or a `sink` that is not a
function, absent included; for an `onRun`, an `onError`, a `maxDepth`, an `onConflict` or
`functions` that is present and not what the list above says; and for the first name in `functions`
or `effects` that `compileRule` refuses to declare, with `compileRule`'s message. What `compileRule`
throws for `statements`, `colonIdentifiers` and `effects` passes through. An own field whose value
is `undefined` is absent. The engine is frozen.

### Loading — `load`

`engine.load(nodes)` reads an array of nodes, each a rule or a workflow node, to a depth of 32, the
top-level node the first, and compiles each rule it reads with the engine's options. It returns a
`RuleEngineLoadResult`, `{ ok, problems }`. When no node has a problem, the nodes become the
engine's set, in their order, in place of the set it held. Otherwise nothing loads, and the engine
keeps its set: `problems` holds every problem found in what `load` reads, each path the node's from
the array down, `[1].nodes[0].cases[1].node.calculations[0].value`, and a node's own problem at its
path, `[2]`. An array of rules in the array itself is `invalid-field`. So is a node 33 deep, the
top-level node the first: neither its fields nor what it holds are read, and they give no other
problem. A node whose `id` an earlier node has, a node before its children, gives `duplicate-id` at
its `id`'s path; a rule that did not compile is compared with none, and neither is a workflow node
whose own fields have a problem. A workflow node, a case, a `nodes` or `cases` array or an array of
rules that is the same object at two paths, as code can build, is `invalid-field` at the second, and
is not read there. When nothing else is wrong, `load` checks each `run.<name>` read, a rule's or a
guard's, and each label a guard reads, against the nodes able to run before it: in a sequence, the
nodes before it, every case of a branch among them; in a branch, nothing in another case, and a
guard sees what its branch's predecessors provide; in an array of rules, nothing of the array's own.
A `run.<name>` no such node exports is `unknown-export`, a top-level rule's read of `run` included;
a label of a rule none of them is, `unknown-rule`; and a label of a decision that rule does not
have, `unknown-decision`. Before the first `load` the set is empty, and an empty array loads an
empty set. `load` throws a `TypeError` for `nodes` that is not an array.

### Events — `emit`

`engine.emit(name, payload?)` runs an event against the engine's set: its top-level rules, then its
top-level workflows. A top-level rule runs for it when the rule is active and one of its `triggers`
names the event and has no `match`, or a `match` that the payload matches, as a filter's `match`
matches the facts. A rule runs once however many of its triggers match, and a top-level rule with no
`triggers` never runs for an event. When neither a top-level rule nor a workflow runs, the event
ends there, and `facts` is not called. When a top-level rule runs, `facts` is called once, and each
top-level rule that runs is evaluated, in the set's order, as `evaluateRule` evaluates it, with
those facts, the engine's functions and the event, which it reads as `event`: a `RuleEngineEvent`,
`{ name, payload }`, one frozen object for every rule, the payload by reference.

The top-level rules' batch is the effects of every completed run, in the set's order, each rule's in
its own order. The engine checks it for conflicts, and hands it to `sink` once, frozen, unless it is
empty or the engine refuses it; the engine performs no effect. A sink that throws, or that returns a
thenable, fails the batch, and what it committed is unknown: this engine's sink is synchronous, and
the engine neither awaits a promise nor calls a `then`.
[An async engine](#the-async-engine--createasyncruleengine) waits for one.

Then each active top-level workflow, a sequence or a branch, one of whose `triggers` matches the
event runs, as a rule's does, in the set's order. [Workflows](#workflows) says how each runs. A
workflow that fails ends alone: the event's later workflows run. `onRun` is called last, once, with
the event's report. `emit` throws a `TypeError` for a `name` that is not a string, or is empty.

```ts
import { createRuleEngine } from '@zvenigora/ng-eval-rules';

const batches: unknown[] = [];
const runs: string[][] = [];
const engine = createRuleEngine({
  facts: () => ({ order: { id: 7, total: 600 } }),
  sink: (effects) => {
    batches.push(effects);
  },
  effects: { setField: { key: (args) => args[0] }, notify: {} },
  onRun: (report) => {
    runs.push(report.runs.map((run) => run.id));
  },
});

const loaded = engine.load([
  {
    id: 'tier',
    triggers: [{ event: 'order-changed' }],
    decisions: [
      { name: 'tier', cases: [{ if: 'order.total >= 500', value: 'gold' }, { value: 'standard' }] },
    ],
    outputs: [
      { on: { decision: 'tier', is: 'gold' }, items: ['setField("tier", "gold")'] },
      { on: { decision: 'tier', is: 'standard' }, items: ['setField("tier", "standard")'] },
    ],
  },
  {
    id: 'vip',
    triggers: [{ event: 'order-changed', match: { source: 'checkout' } }],
    decisions: [
      { name: 'vip', cases: [{ if: 'order.total >= 500', value: 'yes' }, { value: 'no' }] },
    ],
    outputs: [
      { on: { decision: 'vip', is: 'yes' }, items: ['notify("vip", order.id, event.payload.source)'] },
    ],
  },
]);
loaded.ok; // true

engine.emit('order-changed', { source: 'checkout' });
engine.emit('order-changed');
runs; // [['tier', 'vip'], ['tier']]
batches;
// [
//   [
//     { name: 'setField', args: ['tier', 'gold'] },
//     { name: 'notify', args: ['vip', 7, 'checkout'] },
//   ],
//   [{ name: 'setField', args: ['tier', 'gold'] }],
// ]
```

The first event's payload matches `vip`'s trigger, so both rules run, and their effects are one
batch; the second event has no payload, so only `tier` runs.

### Workflows

A workflow is a sequence or a branch, with the nodes inside it. `RuleNode` is the type of a node: a
`Rule`, a `RuleSequence` or a `RuleBranch`, whose cases are typed `RuleBranchCase`.
[The rule format](#the-rule-format) lists their fields, and [Loading](#loading--load) what `load`
checks of them.

A sequence runs its children in order, an inactive one never. A child that is a rule, or an array of
rules, runs as the top-level rules do, its active rules alone: with its own call of `facts`, made
once the child before it has ended, so that it reads what that child committed, and its own batch,
handed to `sink` as one. Each of its rules reads as `run.<name>` the exports of each run that
completed in a node of its top-level workflow that ran before it, at any depth, whatever became of
that node's batch: a name no such run exported, as its rule failed, was skipped or did not run,
reads `undefined`, and each top-level workflow's run starts with no export, for each event. A child
fails when a run in it fails, its batch fails or is refused, or the facts end it, and a sequence
fails when a child of it fails. After a child fails, a sequence whose `onError` is `'stop'`, the
default, runs no later child, and one whose `onError` is `'continue'` runs the next.

A branch reads its cases in order, and runs the node of the first that holds, as a sequence runs a
child, an inactive one never; no later case's guard is evaluated. A case with no `if` holds when it
is reached, and a case with a guard when the guard's value is truthy. Before the first guard,
`facts` is called once, and each guard reads those facts, read-only, as a rule's run does; the event
as `event`; as `run.<name>` the exports a rule in the branch's place reads; the engine's functions;
and as `labels.<ruleId>.<decision>` the label the rule of that `id` gave once its run completed in a
node of its top-level workflow that ran before the branch: a rule whose run failed, was skipped or
did not run, and a decision that matched no case, read `undefined`, and a top-level workflow's run
starts with no label, for each event. When no case holds, the branch runs nothing, and has not
failed. A guard that throws, as one that writes into the facts does, or whose value is a `Promise`,
and facts that fail before the first guard, fail the branch, and so does the node it ran when that
node fails.

```ts
import { createRuleEngine } from '@zvenigora/ng-eval-rules';
import type { RuleEngineNodeReport, RuleNode } from '@zvenigora/ng-eval-rules';

const order = { total: 600, discount: 0 };
const notices: unknown[] = [];
const trees: string[][] = [];

const tree = (node: RuleEngineNodeReport): string[] => {
  switch (node.kind) {
    case 'sequence':
      return [node.id, ...node.nodes.flatMap(tree)];
    case 'branch':
      return [`${node.id}, case ${node.case}`, ...(node.node ? tree(node.node) : [])];
    case 'rule':
      return [`${node.id}, ${node.outcome}`];
    default:
      return [node.kind];
  }
};

const engine = createRuleEngine({
  facts: () => ({ order: { ...order } }),
  sink: (effects) => {
    for (const { name, args } of effects) {
      if (name === 'setDiscount') {
        order.discount = args[0] as number;
      } else {
        notices.push(args);
      }
    }
  },
  effects: { setDiscount: { key: () => 'discount' }, notify: {} },
  onRun: (report) => {
    trees.push(...(report.workflows ?? []).map(tree));
  },
});

const notice = (id: string, item: string) => ({
  id,
  decisions: [{ name: 'send', cases: [{ value: true }] }],
  outputs: [{ on: { decision: 'send', is: true }, items: [item] }],
});
const checkout: RuleNode = {
  kind: 'sequence',
  id: 'checkout',
  triggers: [{ event: 'order-placed' }],
  nodes: [
    {
      id: 'discount',
      decisions: [
        { name: 'tier', cases: [{ if: 'order.total >= 500', value: 'gold' }, { value: 'standard' }] },
      ],
      outputs: [{ on: { decision: 'tier', is: 'gold' }, items: ['setDiscount(10)'] }],
      exports: [{ name: 'gross', value: 'order.total' }],
    },
    {
      kind: 'branch',
      id: 'route',
      cases: [
        {
          if: "labels.discount.tier === 'gold'",
          node: notice('vip', 'notify("vip", run.gross * (100 - order.discount) / 100)'),
        },
        { node: notice('standard', 'notify("standard", run.gross)') },
      ],
    },
  ],
};
engine.load([checkout]).ok; // true

engine.emit('order-placed');
order.discount; // 10
notices;        // [['vip', 540]]
trees;          // [['checkout', 'discount, committed', 'route, case 0', 'vip, committed']]
```

The sink takes the first rule's batch before the branch calls `facts`, so `vip` reads the new
`order.discount`, and the total the first rule exported as `run.gross`. The guard reads the label
`discount` gave its decision `tier`, and the second case is not reached.

### The queue and the loop guard

An `emit` made while the engine runs an event or an `init()` call, from the facts port, a payload a
trigger's `match` reads, a host function, an effect's `key`, the sink, `onRun` or `onError`, is
caused by it: it queues its own event, one level deeper in the event's chain of causes, and returns.
An `emit` made while the engine is idle runs its event, then the queue, first in first out, each
event to its end, its workflows and `onError` batches included, before the next, and returns when
the queue is empty. A queued event runs against the set current when it starts, so a `load` made
during an event applies from the next one. A re-entrant `emit` throws its `TypeError` for a bad name
to its own caller, and queues nothing.

An event whose chain of causes holds `maxDepth` events is not run: `onError` hears of it, phase
`'loop'`, with the chain, and `onRun` is called with its report, whose outcome is `'none'`. The
queue goes on to the next event. An `emit` or an `init()` call made while `onRun` or `onError` is
called for an event, or an `init()` call, the loop guard refused throws a `RangeError`.

### Conflicts

Before the sink, the engine calls the `key` of each effect of the batch whose declaration has one,
once, with `this` undefined and the effect's arguments, an array, in the batch's order, until one
throws; it reads each declaration's `key` once, as the engine is created. Effects of one name whose
keys are the same value, by `Object.is`, conflict when their arguments are not all equal: when two
differ in their count, or in an element that is not `Object.is` to its partner. So equal-looking
objects conflict, and the same object does not. An effect whose declaration has no `key` is never
checked.

Under `onConflict: 'report'`, the default, a batch with conflicts is handed to the sink, and the
report lists them; under `'error'`, the engine refuses it. A `key` that throws refuses the batch
under either value. A refused batch is not handed to the sink, and nothing is committed: its outcome
is `'refused'`, and `onError` hears of it, phase `'commit'` for an event's batch or a workflow
node's, `'onError'` for an `onError` batch and `'init'` for an `init()` call's.

### Failures

`onError` is handed what was thrown and a `RuleEngineErrorInfo`: `phase`, a `RuleEngineErrorPhase`,
which says where; `event`, absent for an `init()` call; `rule`, the `id` of the rule a failure
names; `node`, for a failure in a workflow, the `id` of the sequence or branch whose child failed,
or of the branch whose facts or guard failed; and `chain`, for the phase `'loop'` alone. The phases:

- `'match'`: a trigger's `match` threw as it read the payload. The event ends, and no rule runs.
- `'facts'`: `facts` threw, or gave facts that are not a plain object, or that throw as the engine
  checks them, as a rule's run checks them again, or as a filter's `match` reads them. The top-level
  rules' part of the event, the workflow's child, or the `init()` call, ends, and nothing of it is
  committed; an event's workflows still run. Before a branch's first guard, they fail the branch,
  and no case's node runs.
- `'evaluate'`: a rule's run failed, and `rule` names it. The other rules' effects stay in the
  batch.
- `'commit'`: a batch, the top-level rules' or a workflow child's, failed, or the engine refused it.
- `'onError'`: a rule's `onError` section failed, and `rule` names it; or an `onError` batch failed,
  or the engine refused it.
- `'init'`: an `init()` call's run of a rule's `onInit` items failed, and `rule` names it; or its
  batch failed, or the engine refused it.
- `'loop'`: the loop guard refused the event, or the `init()` call, and `chain` names the events
  that caused it, oldest first, each `{ name, rules }`, the `id` of each rule that ran for it, a
  workflow's after the top-level rules, in the order they ran, and no `name` for an `init()` call.
- `'guard'`: a branch's guard threw, or gave a `Promise`, and `node` names the branch, which has
  failed: no later case's guard is evaluated, and no case's node runs.

[An async engine](#the-async-engine--createasyncruleengine) adds one, `'cancel'`. The list is open:
a later release may add a phase, so a host handles one it does not know.

After a batch, the top-level rules' or a workflow child's, the engine runs its `onError` batch: the
`onError` items of each rule whose run failed, which read `error.phase` as `'evaluate'`, and, when
the batch failed or was refused, of
each rule with an effect in it, which read it as `'commit'`, the rules in the set's order, each
rule's items in their order. An item reads `error` as a frozen `{ phase, message }`, which holds no
thrown value: `message` is the thrown value's `message` when that is an object or a function whose
`message` is a string, and the value as a string otherwise, or the fixed text "The thrown value
could not be read as text." when reading either throws. The items run with the batch's facts and the
event, and the filter does not run again. A section that fails contributes no effect. The effects of
the others are a batch, checked and handed to `sink` as the first is; when it fails or is refused,
no `onError` section runs for it. A part of an event, or a workflow's child, that ends before its
batch runs no `onError` section.

```ts
import { createRuleEngine } from '@zvenigora/ng-eval-rules';
import type { RuleEngineErrorPhase, RuleEngineReport } from '@zvenigora/ng-eval-rules';

const batches: unknown[] = [];
const phases: RuleEngineErrorPhase[] = [];
const reports: RuleEngineReport[] = [];
const engine = createRuleEngine({
  facts: () => ({ order: { express: true, items: 12 } }),
  sink: (effects) => {
    batches.push(effects);
  },
  effects: { setField: { key: (args) => args[0] }, log: {} },
  onConflict: 'error',
  onRun: (report) => {
    reports.push(report);
  },
  onError: (_error, info) => {
    phases.push(info.phase);
  },
});

const shipping = (id: string, when: string, value: string) => ({
  id,
  triggers: [{ event: 'order-changed' }],
  decisions: [{ name: 'applies', cases: [{ if: when, value: 'yes' }, { value: 'no' }] }],
  outputs: [
    { on: { decision: 'applies', is: 'yes' }, items: [`setField("shipping", "${value}")`] },
  ],
  onError: [`log("${id}", error.phase)`],
});
engine.load([
  shipping('express', 'order.express', 'express'),
  shipping('bulk', 'order.items > 10', 'freight'),
]);

engine.emit('order-changed');
reports[0].outcome; // 'refused'
reports[0].conflicts;
// [
//   {
//     name: 'setField',
//     key: 'shipping',
//     effects: [{ index: 0, rule: 'express' }, { index: 1, rule: 'bulk' }],
//   },
// ]
phases; // ['commit']
batches;
// [[{ name: 'log', args: ['express', 'commit'] }, { name: 'log', args: ['bulk', 'commit'] }]]
```

Both rules set `shipping`, to different values, so the batch holds a conflict, and under
`onConflict: 'error'` the engine refuses it: the sink never sees it. The `onError` section of each
rule with an effect in it runs, and their effects are the batch the sink is handed.

A throw from `onRun` or `onError` does not stop the event or the queue: an `emit` made while the
engine is idle throws, once the queue is empty, the first value either threw.

### Initialization — `init`

`engine.init()` runs the `onInit` items of the engine's set: each active rule with an `onInit` item,
in the set's order, whatever its triggers, as `evaluateInit` runs it, the filter included, against
one call of `facts`; its rules read `event` as `undefined`. With no such rule, `facts` is not
called. The effects of every completed run are one batch, checked and handed to `sink` as an event's
is. No `onError` section runs for an `init()` call: `onError` hears of a run that fails, naming the
rule, and of a batch that fails or is refused, each phase `'init'`, and the facts end the call,
phase `'facts'`, as they end an event's top-level rules. `onRun` is called last, with a report that
has no `event`.
Each call runs the items again. A call made while the engine runs an event is queued, and its chain
counted, as an `emit` is; one made while the engine is idle throws, once the queue is empty, the
first value `onRun` or `onError` threw, as `emit` does.

### The report

`onRun` is handed a `RuleEngineReport`, frozen, once for each event the engine runs or its loop
guard refuses, and once for each `init()` call; an event `emit` throws for, instead of queuing or
running it, has none, and so has an `init()` call that throws instead of queuing or running. Its
fields:

- `event`, the event, absent for an `init()` call;
- `depth`, how many events the event's chain of causes holds: 0 for an `emit` made while the engine
  is idle;
- `runs`, a `RuleEngineRun`, `{ id, result }`, for each top-level rule that ran, in the set's order,
  `result` the `RuleResult` of its run;
- `effects`, the top-level rules' batch: the array the sink was handed, if it was;
- `conflicts`, a `RuleEngineConflict`, `{ name, key, effects }`, for each name and key whose effects
  conflict, `effects` holding each of those effects as `{ index, rule }`, its index in the batch and
  its rule's `id`;
- `outcome`, a `RuleEngineOutcome`: `'none'` when the sink was not called with the batch, as it is
  empty, the event or its top-level rules' part ended before it, or the loop guard refused the
  event; `'committed'` when the sink returned, and returned no thenable; `'failed'` when it threw or
  returned a thenable; and `'refused'` when the engine refused the batch;
- `onError`, a `RuleEngineErrorBatch`, the top-level rules' `onError` batch, on every report:
  `runs`, a `RuleEngineErrorRun`, `{ id, phase, result }`, for each rule whose section ran, and the
  batch's `effects`, `conflicts`, `outcome` and `error`, as the report's own are for the top-level
  rules' batch;
- `error`, what refused or ended the event, or ended its top-level rules or failed or refused their
  batch, and absent otherwise;
- `workflows`, a `RuleEngineNodeReport` for each top-level workflow that ran, in the set's order, on
  every report, and empty when none ran and for an `init()` call. A sequence's, a
  `RuleEngineSequenceReport`, holds its `kind`, `id`, `failed`, `nodes`, the report of each child
  that ran, in order, and `stopped`, whether a failure under `'stop'` ended it; a branch's, a
  `RuleEngineBranchReport`, holds its `kind`, `id`, `failed`, `case`, the index of the case that
  held, absent when none did or the branch failed before one did, `node`, the report of that case's
  node, absent when the node did not run, and `error`, what the facts or a guard threw, present only
  when one failed the branch; a rule's or an array's, a `RuleEngineBatchReport`, holds its `kind`,
  `'rule'` or `'rules'`, the rule's `id`, absent for an array, `failed`, and `runs`, `effects`,
  `conflicts`, `outcome`, `onError` and `error`, as the report's own are for the top-level rules.

The list of outcomes and the list of a node report's kinds are open: a later release may add to
either, so a host handles an outcome or a kind it does not know. In the reports of
[an async engine](#the-async-engine--createasyncruleengine), a thenable the sink returned gives
`'committed'` or `'failed'` by how the engine's wait for it ended, and that of an event its signal
cancelled has one more field, `cancelled`.

## The async engine — `createAsyncRuleEngine`

`createAsyncRuleEngine(options)` returns an `AsyncRuleEngine`, an engine that waits where that of
[`createRuleEngine`](#the-engine--createruleengine) does not: for a calculation that is an `await`,
and for a thenable its sink returns, a promise for example. What this section does not say is as
that engine has it: loading, triggers, workflows, conflicts, failures and the report.

```ts
import { createAsyncRuleEngine } from '@zvenigora/ng-eval-rules';

// Requests to a server, for example.
const saved: unknown[] = [];
const api = {
  score: async (id: string) => (id === 'A7' ? 82 : 40),
  save: async (effects: unknown) => {
    saved.push(effects);
  },
};
const ended: unknown[] = [];

const engine = createAsyncRuleEngine({
  facts: () => ({ order: { id: 'A7' } }),
  functions: { score: (id: string) => api.score(id) },
  effects: { setLimit: {} },
  sink: async (effects, { emit }) => {
    await api.save(effects);
    emit('limit-saved');
  },
  onRun: ({ event, depth, outcome, cancelled }) => {
    ended.push([event?.name, depth, cancelled ? 'cancelled' : outcome]);
  },
});
engine.load([
  {
    id: 'limit',
    triggers: [{ event: 'order-changed' }],
    calculations: [{ name: 'score', value: 'await score(order.id)' }],
    decisions: [{ name: 'risk', cases: [{ if: 'calc.score >= 80', value: 'low' }, { value: 'high' }] }],
    outputs: [{ on: { decision: 'risk', is: 'low' }, items: ['setLimit(order.id, 5000)'] }],
  },
]).ok; // true

await engine.emit('order-changed');
saved; // [[{ name: 'setLimit', args: ['A7', 5000] }]]
ended; // [['order-changed', 0, 'committed'], ['limit-saved', 1, 'none']]

const controller = new AbortController();
const done = engine.emit('order-changed', undefined, { signal: controller.signal });
controller.abort();
await done;
saved.length; // 1
ended[2];     // ['order-changed', 0, 'cancelled']
```

The first event's rule waits for the score, and the sink for the save. The sink then emits an event
of its own, caused by the first and so one level deeper, for which no rule runs. The last event is
cancelled while its rule waits for the score: its batch never reaches the sink, and the promise
resolves.

Its options, an `AsyncRuleEngineOptions`, are `createRuleEngine`'s, but that the sink may return a
thenable, and is called as `sink(effects, { emit, signal })`. The second argument, an
`AsyncRuleSinkContext`, is frozen: [What an event causes](#what-an-event-causes) says what `emit`
does, and [Cancellation](#cancellation) what `signal` is. `createAsyncRuleEngine` throws for the
options `createRuleEngine` throws for. The engine is frozen.

### An `await` in a calculation

`compileRule` takes an `await` under its option `asyncCalculations`, `false` by default, as the
whole `value` of a calculation, parentheses aside: `await score(order.id)`. It is taken nowhere
else: `(await score(order.id)) + 1`, and `await score(order.id)` as a `when`, a case's `if` or a
guard, are each the problem `async-expression`. Inside a function that is not async, `await` is a
name to JavaScript, so `ids.map((id) => await score(id))` is a `parse-error`. An async engine
compiles its rules with the option on; no engine factory defines it as an option of its own, and a
`RuleRegistry` takes it in its `compile`.

The rule's later fields run once the wait has ended, and read what the operand settled to as
`calc.<name>`: the value itself, not a copy, in which a promise is not looked for. An operand that
is no promise and no thenable gives its value. A rejection fails the run, unless the run is
[cancelled](#cancellation), and what it was rejected with is the result's `error`; a value
`eval-core` refuses as the result of a call, `eval` for one, fails it too. The trace entry of the
`value` is written when its wait has ended.

### What an event waits for

The rules that run for an event, or in an array of rules, run one after another, in the set's order:
one that waits holds those after it. Their batch is handed to the sink when the last has ended. The
engine waits for a thenable the sink returns before it runs the `onError` batch, a workflow's next
node, or the next event, so a node's `facts` are called for once the sink has settled. A thenable
that rejects, or an object whose `then` throws as it is read, fails its batch, as a sink that throws
does. A value that is no thenable is ignored. [Cancellation](#cancellation) says what ends a wait
early.

`facts`, `onRun` and `onError` stay synchronous. A promise `facts` returns is refused as facts that
are not a plain object, phase `'facts'`. One `onRun` or `onError` returns is not waited for, and its
rejection is the host's to handle.

### The queue and the promise

Events run one at a time, first in first out, each to its end, its waits included, before the next
starts. The engine's first event starts before its `emit` returns, and so does one emitted once the
promise of every earlier call that started a chain has settled. One emitted sooner is queued, and
starts after its `emit` has returned, though the event before it waited for nothing. A set loaded
while an event waits is the next event's.

`emit` and `init()` return a promise. That of a call that starts a chain settles once its event and
every event of the chain have ended. It rejects when `onRun` or `onError` threw for one of them,
with the first value thrown, and resolves otherwise: a rule or a batch that fails, an event the loop
guard refuses and a cancellation do not reject it. What `emit` or `init()` does not take, a wrong
`name` or option for example, it throws for at the call.

### What an event causes

An event is caused by the running one, and is one level deeper in its chain, when it is emitted by:

- the `emit(name, payload?)` the sink was handed, before an `await` of the sink's or after one. It
  returns nothing to wait for, works until the event whose batch it came with has ended, once
  `onRun` has returned for it, and then throws a `RangeError`;
- the engine's own `emit` or `init()`, called while the event's code runs and does not wait: in a
  callback, or in a function or a sink before its first `await`, for example. The promise it returns
  is already resolved, and does not wait for the event it queued.

Any other call of the engine's `emit` or `init()` starts a chain of its own, at depth 0, one made
after an `await` in the sink or in a function included, and one made in the `then` of a thenable the
engine waits for. [Limits](#limits) says what follows from that: after an `await`, a sink emits what
it causes with the `emit` it was handed.

### Cancellation

`emit(name, payload, { signal })` and `init({ signal })` take an `AbortSignal` that cancels the
event; for a timeout, `AbortSignal.timeout(ms)`. Every event of the chain keeps the signal, and the
sink is handed it as `signal`, `undefined` when the chain has none, to pass on to what it calls. A
`signal` given for an event the running one causes throws a `TypeError`.

The engine reads the signal before a rule, a call of the sink or a workflow's node, among other
places; after each calculation whose `value` ran, the last one included; while it waits for an
`await` or for the sink; and where it would report what the host threw, or rejected with, as a
failure, so that an error the abort caused is a cancellation. It does not interrupt code that is
running, and an event whose signal aborts after the last of these places, in its `onRun` for
example, is not cancelled.

Once an event is cancelled:

- no later rule, workflow node or `onError` section of it runs, and no batch is handed to the sink;
- `onError` hears of it once, phase `'cancel'`, with the signal's `reason`, `rule` naming the rule
  whose run it ended, or whose `onError` section failed once the signal had aborted, if there is
  one, and `node` the sequence or branch the event was in, if it was in one;
- `onRun` is called last, as for any event, and the report's `cancelled` is `true`, where every
  other report has no such field. Its `error` is the `reason`, and its `outcome` still says what
  became of the top-level rules' batch;
- a rule whose run it ended has the status `'cancelled'`, the `reason` as its `error`, and no
  effect.

The engine undoes nothing the sink has committed. A sink the engine is waiting for is waited for no
longer: its batch is `'failed'`, as what it committed is unknown, and if it does not heed the signal
it goes on working while the next event runs.

An event that is still queued when its signal aborts is reported when its turn comes, and the
promise of its chain settles no sooner. So a timeout does not bound the wait behind an earlier
event. One the loop guard refuses is reported as refused, its signal unread.

### Without an engine — `evaluateRuleAsync`

`evaluateRuleAsync(rule, input, { signal }?)` runs a rule, one with an `await` or none, as
`evaluateRule` does, waits for each calculation that is an `await`, and returns a promise of the
`RuleResult`:

```ts
import { compileRule, evaluateRuleAsync } from '@zvenigora/ng-eval-rules';

const compiled = compileRule(
  {
    id: 'limit',
    calculations: [
      { name: 'score', value: 'await score(order.id)' },
      { name: 'limit', value: 'calc.score >= 80 ? 5000 : 500' },
    ],
  },
  { functions: ['score'], asyncCalculations: true },
);
if (!compiled.ok) {
  throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
}

const input = {
  facts: { order: { id: 'A7' } },
  functions: { score: async (id: string) => (id === 'A7' ? 82 : 40) },
};
const result = await evaluateRuleAsync(compiled.rule, input);
result.status; // 'completed'
result.calc;   // { score: 82, limit: 5000 }

const cancelled = await evaluateRuleAsync(compiled.rule, input, { signal: AbortSignal.abort('closed') });
cancelled.status; // 'cancelled'
cancelled.error;  // 'closed'
```

The run starts before the call returns, and a run that fails or is cancelled resolves the promise.
What `evaluateRule` throws for its rule and its input is thrown at the call, but for a rule with an
`await`, and so is a `TypeError` for options it does not take. The signal is read before the run,
after each calculation whose `value` ran, while an `await` is waited for, and where the run would
fail. `evaluateInit` runs the `onInit` items of a rule with an `await`, which hold none.

`runRuleTestAsync(rule, test, functions?)` runs a test through `evaluateRuleAsync`, compares as
[`runRuleTest`](#testing--runruletest) does, and returns a promise of the `RuleTestResult`. It takes
no signal. What `runRuleTest` throws for the rule, the test and the input it throws at the call, but
for a rule with an `await`, and what the comparison throws rejects the promise.

## Signals — `createSignalRuleEngine`

`createSignalRuleEngine(options)`, from the entry point `@zvenigora/ng-eval-rules/signals`, returns
a `SignalRuleEngine`: a `RuleEngine` whose rules read Angular signals by name, and which emits an
event, `valueChanged`, when one of them has changed. Loading, workflows, conflicts, failures and the
report are [the engine](#the-engine--createruleengine)'s.

```ts
import { computed, signal } from '@angular/core';
import { createSignalRuleEngine } from '@zvenigora/ng-eval-rules/signals';

const order = signal({ total: 100, note: '' });
const discount = signal(0);
const events: unknown[] = [];

// In an injection context: a component's field initializer or its constructor, for example.
const engine = createSignalRuleEngine({
  signals: { total: computed(() => order().total), discount },
  sink: (effects) => {
    for (const { args } of effects) {
      discount.set(args[0] as number);
    }
  },
  effects: { setDiscount: {} },
  onRun: ({ event, depth }) => {
    events.push([event?.payload, depth]);
  },
});
engine.load([
  {
    id: 'discount',
    triggers: [{ event: 'valueChanged', match: { keys: ['total'] } }],
    decisions: [
      { name: 'tier', cases: [{ if: 'total >= 500', value: 'gold' }, { value: 'standard' }] },
    ],
    outputs: [
      { on: { decision: 'tier', is: 'gold' }, items: ['setDiscount(total / 10)'] },
      { on: { decision: 'tier', is: 'standard' }, items: ['setDiscount(0)'] },
    ],
  },
]).ok; // true

order.set({ total: 600, note: 'gift' });
// Once Angular has run its effects:
discount(); // 60
events;     // [[{ keys: ['total'] }, 0], [{ keys: ['discount'] }, 1]]
```

The rule runs for the change of `total`, and not for that of `discount`, which its own effect set:
that change is an event too, caused by the first, and the rule's `match` does not name it.

Its options, a `SignalRuleEngineOptions`, are those of `createRuleEngine`, with `facts` optional,
and two more:

- `signals`, required, the signals by name: a plain object with at least one, read once, as the
  engine is created. A field of a signal that holds a model is watched as a `computed`, as `total`
  is above;
- `injector`, an Angular injector, by default that of the injection context `createSignalRuleEngine`
  is called in.

Unless `facts` is given, each call for the facts gives a new object that holds, by name, the value
each signal has then, so a workflow's node reads what the sink set for the node before it. A `facts`
of the host's replaces it whole.

`createSignalRuleEngine` throws a `TypeError` for options that are not a plain object; for an own
key it does not define, a symbol or a non-enumerable one included; for a `signals` that is absent,
is not a plain object, is empty, names a signal by a symbol or by a property that is not enumerable,
or holds a value that is not a signal; and for an `injector` that is present and is not an object
with a `get` method, or whose `get` returns no `DestroyRef`. What `createRuleEngine` throws for its
own options passes through, and so does what the `injector`'s `get` throws, and what Angular throws,
as outside an injection context with no `injector`, inside a `computed` or an effect, or for an
injector that is destroyed. The engine is frozen.

### Changes — `valueChanged`

The engine looks at its signals when Angular runs its effects, as `emit` is called, before its
event, and at the end of each event and `init()` call, after `onRun`. A look compares the value of
each signal, by `Object.is`, with the one kept from the looks before, and keeps the new one. When
any differ, the engine emits one `valueChanged`, whose payload is a frozen `{ keys }`: the names of
those signals, in the order of `signals`' keys. The payload holds no value: a rule reads it from the
facts.

The first look is made as the engine is created, and is no event: a host that wants the rules run on
the first values emits an event of its own, or calls `init()` for their `onInit` items.

A trigger's `match` tests the names as a pattern tests any array. `{ keys: ['total'] }` matches when
`total` is among them, `{ keys: ['total', 'discount'] }` when either is, and `{ keys: 'total' }`
never does. A trigger with no `match` runs its rule for the change of any signal.

A change the sink or a callback makes while the engine runs an event is found by the next look: the
one at the event's end, if none comes before it. An `emit` made there looks, and so does the
engine's effect, when a callback has Angular run it. What that look finds is one event, caused by
the event that is running, one level deeper in its chain. So a rule triggered by what another rule
set runs after it, and [the loop guard](#the-queue-and-the-loop-guard) ends the chain of a rule for
which the sink sets the signal that triggers it. A look made for an event the loop guard refused, at
its end or as `onRun` or `onError` is called for it, keeps what it reads and emits nothing.

A change not yet seen when the host calls `emit`, the engine idle, has its event before the host's,
each the start of a chain, and has it when `emit` refuses the `name` too. `init()` does not look
first: the `onInit` items run, and the change's event follows, caused by the call.

A signal that throws as a look reads it counts as not changed, and hides no other signal's change.
One that no look has read yet, as a component's required input before it is set, has its first value
as an event. As Angular runs it, the engine's effect throws the first such error, for Angular to
report, unless `onRun` or `onError` threw in the events its look ran, and then it throws that. Under
the default facts, a rule's event meets the signal as `facts` that throw, phase `'facts'`.

### The end of the watch — `destroy`

The engine looks at its signals until its injector is destroyed, as a component's is with the
component, or until `engine.destroy()` is called. From then on it looks no more, and still runs what
`emit` and `init()` give it. A second `destroy()` does nothing.

## Limits

- **An unknown name reads `undefined`.** A name the facts do not hold, and a member of `undefined`
  or `null`, read `undefined` with no error, unless `eval-core` refuses the name, as it refuses
  `prototype`: `missing + 1` is `NaN`, and `order.total` is `undefined` over facts whose `order` is
  `null`. A mistyped fact is silent.
- **The run's names hide the facts'.** The reserved names are `calc`, `event`, `error`, `labels` and
  `run`. In a run, `calc`, `event`, `run` and each declared function's name are the run's own, so a
  fact under one of those names is not reachable from a rule; and `compileRule` refuses, as
  `reserved-name`, a read of `labels`, a read of `run` other than `run.<name>` or `run?.<name>`, any
  read of `run` in an `onInit` or `onError` item, and a read of `error` outside an `onError` item.
  In a branch's guard, `event`, `run`, `labels` and each declared function's name are the guard's
  own in the same way. With `colonIdentifiers`, a name whose first segment is a reserved name, such
  as `calc:x`, is `reserved-prefix`, so a fact under such a name is not reachable either.
- **Time and memory are not bounded.** `eval-core`'s iteration budget bounds the `for` loops of
  one walk, and a run can have many: each field is one. Nothing bounds a regular expression's
  backtracking or an allocation: `/^(a+)+$/.test(text)` can take time exponential in the length of
  `text`.
- **A copy a built-in makes is not the rule's.** The run takes as a field's own the array and
  object literals its expression wrote, and a spread into one, and not a copy a built-in makes or a
  value an earlier field gave: `list.slice().sort()` and, in a later field, `calc.list.push(4)`
  fail the run, and `[...list].sort()` and the copying methods, such as `toSorted`, complete.
- **A function the host supplies can write.** A rule can call a function the facts or the event
  hold without its being declared, and every function the host supplies is the host's code, whose
  own writes the run does not stop: given `Reflect` among the facts, `Reflect.set(obj, "k", 9)`
  writes the fact, and so does `Reflect` given as the event or by one of the functions.
- **`eval-core` reads a host function's source text.** Before it calls a function that is not
  native, `eval-core` refuses one whose source text matches a pattern, `globalThis` among them, and
  the call throws, where `compileRule` saw nothing. The test is a heuristic, which can be evaded
  and can refuse a benign function
  ([`SECURITY.md`](https://github.com/zvenigora/ng-eval/blob/master/SECURITY.md#call-sandboxing)).
- **The facts are a plain object of this realm.** Their prototype is this realm's
  `Object.prototype`: a plain object a `vm` context made is refused as the facts, as a class
  instance or a `Map` is.
- **A refused assignment may have run its right side.** `fact = rhs()` fails the run after `rhs`
  has run once, and `fact` is unchanged.
- **An effect's argument is the host's own object.** An effect records its arguments by reference:
  an object among them is the object the rule passed, a fact's included.
- **A promise a field gives is waited for only by an `await`.** A field that is not
  [a calculation's `await`](#an-await-in-a-calculation), and whose value is an instance of this
  realm's `Promise`, an async function's result included, fails the run, the promise its error's
  `cause`; a branch's guard whose value is one fails the branch, in the same way. There a thenable
  that is not one, and a promise of another realm, are values. An effect's argument is recorded as
  given, a promise included.
- **Names are compared as written.** `compileRule` throws for a `caseInsensitive` option, which this
  release does not support, and `createRuleEngine` throws for one, as for any option it does not
  define.
- **An effect item is one call** of a declared effect, with `statements` on as with it off.
- **An Angular build is required.** `eval-core`, which a run evaluates on, is an Angular library,
  and this release promises nothing about plain Node.
- **A `version` is the caller's promise.** `registry.compile` reuses the entry stored with the same
  `version` without comparing the text.
- **`emit` runs a top-level rule only by its triggers.** A top-level rule with no `triggers` never
  runs for an event: `evaluateRule` or `evaluateRuleAsync` runs it, and `init()` runs its `onInit`
  items. This release has no engine method that runs it. A rule inside a workflow has no `triggers`,
  and runs when its workflow reaches it.
- **A trigger's `match` needs a payload that is an object.** A trigger's `match` is an object, even
  an empty one, and matches only an object that is not an array or a function: an event with no
  payload, or with one that is not such an object, runs no rule and no workflow by a trigger that
  has a `match`.
- **A filter runs on every event that selects its rule.** The triggers choose which active top-level
  rules run for an event, and each rule they choose runs its filter, its `when` included, on that
  event, as `evaluateRule` runs it: a filter's cost is paid on every event that selects its rule. An
  active rule inside a workflow runs its filter in the same way, each time its workflow reaches it.
- **A read whose source gave nothing is `undefined`.** In a workflow, `run.<name>`, and a guard's
  `labels.<ruleId>.<decision>`, read `undefined`, with no error, when the run of the rule that
  exports the name, or makes the decision, failed or was skipped, or the rule did not run, and so
  does a label whose decision matched no case: `run.fee + 1` is then `NaN`. `load` refuses a read
  that no node able to run before it provides, and not one whose source may not run.
- **A failed workflow's earlier batches stay committed.** Each child that is a rule, or an array of
  rules, has its own batch, and the engine undoes none: when a later child fails, what the sink
  committed for the earlier ones stands.
- **A workflow runs through an engine alone.** `compileRule` compiles no sequence and no branch.
  `evaluateRule` or `evaluateRuleAsync` runs one rule of a workflow, with the `run` its input gives;
  `runRuleTest` and `runRuleTestAsync` throw for a `run` in `given`, so a rule they run reads a
  `run` that holds no member.
- **The sink of `createRuleEngine` and `createSignalRuleEngine` is synchronous.** One that returns a
  thenable, a promise included, fails its batch: the engine calls no `then`, and what the sink
  committed is unknown. [An async engine](#the-async-engine--createasyncruleengine) waits for it,
  and there is no async `/signals` engine in this release.
- **An effect's arguments reach the sink as the run recorded them.** Each is handed by reference, in
  a frozen array: an object among them is the object the rule passed, a fact's included, and a
  function among them that the rule made, called by the sink after the run, names the facts' own
  `calc`, `event`, `run` and declared functions.
- **`maxDepth` bounds a chain, and not how many events one `emit` runs.** When each event emits two
  more, one `emit` runs `2 ** maxDepth - 1` events, and the loop guard refuses `2 ** maxDepth`: at
  the default, 65,535 and 65,536.
- **A wait that never ends holds an async engine's queue.** The engine sets no limit of its own on a
  wait, and no later event starts until it ends. The signal of an event that waits ends its wait:
  `AbortSignal.timeout(ms)` bounds it.
- **An async engine's own `emit`, called after an `await`, starts a chain.** So `maxDepth` does not
  stop a loop made that way. And a sink, or a function a calculation awaits, that makes such a call
  and awaits its promise waits for an event that waits for it: neither ends unless the signal of the
  event it runs for aborts. The events of the `emit` a sink is handed are counted, and it returns
  nothing to await.
- **The facts are not copied for a wait.** The rules that share one call of `facts` read the object
  it gave, and a field that runs after a wait reads what the host has changed in it since. A host
  that wants one view of them for the whole batch returns a copy it does not change.
- **A cancellation does not undo or stop the host's work.** What a function or the sink started goes
  on unless it heeds the signal, and a sink no longer waited for can still commit after the next
  event has begun.
- **Not every write to a signal is an event.** An engine of `createSignalRuleEngine` compares
  values, by `Object.is`, and only when it looks: a signal set and set back between two looks has
  not changed, by two nodes of one workflow included, and neither has one whose object was changed
  in place.
- **`maxDepth` does not bound a write made after the event.** A look finds what is set before an
  event ends. A promise the sink started, an effect of the host's that sets a watched signal in
  answer to a rule, and a second engine that does, can each write after it, and the change can then
  start a chain of its own, at depth 0, whatever caused the write. An effect or an engine that
  answers each time can keep Angular's effects running without end.
- **A sink that calls `emit` can multiply the events.** `emit` looks first, so when the sink of an
  engine of `createSignalRuleEngine` calls it for each node's batch of a workflow, the changes the
  nodes set are an event each, and not one at the end. When the workflow runs for each of them, two
  such nodes double the events at each level of the chain, up to `maxDepth`.
- **A batch's conflict check grows with the square of its keyed effects.** For each effect with a
  `key`, the engine looks through the names and keys it found before it in the batch, so a batch of
  many keyed effects whose keys differ takes time that grows with the square of their number.
