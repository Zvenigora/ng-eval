# Changelog — `@zvenigora/ng-eval-rules`

All notable changes to `@zvenigora/ng-eval-rules` are documented in this file. The other packages in this repository keep their own, listed in the [root changelog](../../CHANGELOG.md).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

---

## [0.6.0] - 2026-12-31

**The `eval-core` range is `>=0.17.0 <0.18.0`.** A minor for the range alone. The package's code is
0.5.0's, and no declaration or member in 0.5.0's `.d.ts` files changes.

### Changed
- **Documentation: the README has a contents list, links the [guide](../../guide/README.md), and no
  longer links the backlog.** No limit it states changes. The guide starts from a task and states no
  contract: the README stays the reference.
- **The `eval-core` range is `>=0.17.0 <0.18.0`**, where it was `>=0.16.2 <0.17.0`.

---

## [0.5.0] - 2026-12-27

**An async engine, `createAsyncRuleEngine`: it waits for a rule's calculation that is an `await`,
and for its sink, and an `AbortSignal` cancels an event.** A minor
([the Phase 16 plan](../../docs/eval-rules/phase-16-plan.md)): with documentation comments removed,
no declaration or member in the main entry's 0.4.0 `.d.ts` is removed, and the two whose type
changes are `RuleStatus` and `RuleEngineErrorPhase`, which gain a member each: see Changed. What is
added is the engine and its types, `evaluateRuleAsync` and `runRuleTestAsync`, and an optional
member each of `CompileRuleOptions` and `RuleEngineReport`. The `/signals` entry point's built
`.mjs` and `.d.ts` equal 0.4.0's byte for byte. The peers are as they were: `@angular/core`
`>=19.0.0`, `@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and `acorn-walk` `^8.3.0`.

### Added
- **An `await` in a calculation.** Under `compileRule`'s new option `asyncCalculations`, off by
  default, a calculation's `value` can be an `await` of one expression, `await load(id)`. It is
  taken as the whole `value`, parentheses aside, and nowhere else: `(await load(id)) + 1`, for
  example, stays the problem `async-expression`. `RuleRegistry` takes the option in its `compile`;
  no engine factory defines it, and `createAsyncRuleEngine` turns it on for the rules it loads.
- **`evaluateRuleAsync(rule, input, { signal }?)`** runs a rule as `evaluateRule` does, waits for
  each such calculation, one after another, and returns a promise of the `RuleResult`. A rejection
  fails the run, with what it was rejected with as the result's `error`, and so does a value
  `eval-core` refuses as the result of a call, such as `eval`; a run that would fail once its signal
  has aborted is cancelled instead. The facts are not copied, so a field after a wait reads what the
  host has changed in them since. What it does not take, it throws for at the call. For an active
  rule with an `await`, `evaluateRule` and `runRuleTest` throw a `TypeError` that names the async
  version; `evaluateInit` runs its `onInit` items.
- **Cancellation.** `signal` is an `AbortSignal`, read before the run, after each calculation whose
  `value` ran, while an `await` is waited for, and where the run would fail. A run it cancels has
  the new `RuleStatus` `'cancelled'`, the signal's `reason` as its `error`, and no effect. For a
  timeout, `AbortSignal.timeout(ms)`.
- **`runRuleTestAsync(rule, test, functions?)`** runs a test through `evaluateRuleAsync`, and
  returns a promise of what `runRuleTest` gives. It takes no signal.
- **`createAsyncRuleEngine(options)`**, an engine that waits. It takes the options of
  `createRuleEngine`, and runs an event as that engine does, but that it waits for a calculation
  that is an `await`, one rule after another, and for a thenable the sink returns, before the
  `onError` batch and before a workflow's next node: one that rejects fails its batch. Its `emit`
  and `init()` return a promise. That of a call that starts a chain settles once the event and every
  event of its chain have ended, and rejects with the first value `onRun` or `onError` threw for one
  of them. Events run one at a time, in the order they were queued, waits included, and a wait that
  never ends holds the queue unless its event is cancelled. What `emit` and `init()` do not take,
  they throw for at the call. Its types are `AsyncRuleEngine`, `AsyncRuleEngineOptions` and
  `AsyncRuleSinkContext`.
- **What an event of the async engine causes.** The sink is called as
  `sink(effects, { emit, signal })`. An event queued by that `emit`, which works until the event it
  was handed for has ended and then throws a `RangeError`, is caused by that event, and `maxDepth`
  counts it. So is one from the engine's own `emit` or `init()` called while that event runs and
  does not wait, as in a sink before its first `await`, and that call gives a promise that is
  already resolved; made in `onRun` or `onError` for an event `maxDepth` refused, such a call throws
  a `RangeError`, as it does in an engine of `createRuleEngine`. A call of its own `emit` or
  `init()` made after an `await` in a sink starts a chain at depth 0: a loop made that way is not
  stopped, and an async sink that makes such a call and awaits it does not end unless its event is
  cancelled.
- **Cancelling an event.** `emit(name, payload, { signal })` and `init({ signal })` take an
  `AbortSignal`, which every event of the chain keeps, and which the sink is handed; a `signal` for
  an event the running one causes throws. Once an event is cancelled, no later rule, workflow node
  or `onError` section of it runs, and no batch is handed to the sink. `onError` hears of it once,
  with the new `RuleEngineErrorPhase` `'cancel'` and the signal's `reason`; the report `onRun` is
  handed has the new field `cancelled`; and the promise is not rejected for it. What a function is
  doing is not interrupted. A sink that is waited for is waited for no longer: its batch is
  `'failed'`, as what it committed is unknown. An event that is still queued is reported in its
  turn. An event whose signal aborts after the last place it is read there, in its `onRun` for
  example, is not cancelled.

### Changed
- **`RuleStatus` gains `'cancelled'`, and `RuleEngineErrorPhase` gains `'cancel'`.**
  `evaluateRuleAsync` and an engine of `createAsyncRuleEngine` can give the first, and such an
  engine the second; `evaluateRule`, `evaluateInit` and the engines of `createRuleEngine` and
  `createSignalRuleEngine` give neither. 0.4.0's README calls both lists open. TypeScript that
  counts on 0.4.0's four statuses, or its eight phases, being all of them can stop compiling, as
  each of these does: a `switch` over them whose `default` assigns the value to `never`; an object
  of type `Record<RuleStatus, …>` or `Record<RuleEngineErrorPhase, …>` that lists them; and
  `result.status` or `info.phase` assigned to a union of them.
- **`evaluateRule`, and `emit` of an engine of `createRuleEngine`, can take longer than in 0.4.0.**
  One definition of a run, and of an event, now serves the synchronous and the async functions, and
  what lets it wait costs time where nothing is waited for.
- Four messages. That of `async-expression`, for an `await`, an async function and a `for await`;
  that of a run a `Promise` failed, which says how a run can wait; that of an option `compileRule`
  does not define, which lists `asyncCalculations`; and that of a sink that returns a thenable to an
  engine which does not wait for it, which names `createAsyncRuleEngine`.
- **The README documents the async engine**: a section on `createAsyncRuleEngine`, with an example
  that waits, causes an event and cancels one; an `await` in a calculation; what an event waits for
  and causes; cancellation; `evaluateRuleAsync` and `runRuleTestAsync`; and, under Limits, a wait
  that never ends, an `emit` made after an `await`, facts changed during a wait, and what a
  cancellation does not stop.

---

## [0.4.0] - 2026-12-25

**A second entry point, `/signals`: an engine that watches Angular signals, and emits an event when
one of them changes.** A minor ([the Phase 15 plan](../../docs/eval-rules/phase-15-plan.md)): the
main entry point, `@zvenigora/ng-eval-rules`, is 0.3.0's, its built `.mjs` and `.d.ts` equal byte
for byte. `@angular/core` is a new peer, at the range `@zvenigora/ng-eval-core` already asks for;
the other two, `@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and `acorn-walk` `^8.3.0`, are as they
were.

### Added
- **The entry point `@zvenigora/ng-eval-rules/signals`.** It exports `createSignalRuleEngine`, and
  the types of what it takes and gives, `SignalRuleEngineOptions` and `SignalRuleEngine`. The
  factory takes the options of `createRuleEngine`, `facts` optional among them, and two more:
  `signals`, required, a plain object of Angular signals by name with at least one name, read once;
  and `injector`, an Angular injector, by default that of the injection context it is called in.
  Unless `facts` is given, the rules' facts are the signals' values by name, read each time the
  engine calls for its facts. A `signals` of another shape, an `injector` whose `get` returns no
  `DestroyRef`, and an option it does not define throw a `TypeError` that names
  `createSignalRuleEngine`; what `createRuleEngine` throws for its own options passes through.
- **An event when a signal changes.** An engine of `createSignalRuleEngine` looks at its signals
  when Angular runs its effects, as `emit` is called, before its event, and at the end of each event
  and `init()` call. When the value of any is not, by `Object.is`, the one kept from the looks
  before, it emits `valueChanged`, with the payload `{ keys }`, the names of the signals that
  changed. The values they have as the engine is created are no event. A change found at the end of
  an event is an event caused by it, so `maxDepth` bounds a chain of events each of which sets,
  before it ends, the signal that triggers the next; a look made for an event the loop guard refused
  emits nothing. The engine looks until its injector is destroyed, or its `destroy()` is called.

### Changed
- **A peer, `@angular/core` `>=19.0.0`.** Only the new entry point imports it. It is a peer of
  `@zvenigora/ng-eval-core` too, at the same range.
- **The README documents the `/signals` entry point**: a section on `createSignalRuleEngine`, with
  an example whose rule's effect sets a second signal; when the engine looks at its signals, and
  what an event of a change holds and causes; `destroy()`; and, under Limits, the writes that are no
  event, the ones `maxDepth` does not bound, and a sink that calls `emit`.

---

## [0.3.0] - 2026-12-22

**Workflows: a rule engine loads sequences and branches beside its rules, and `emit` runs them, each
child that is a rule, or an array of rules, with its own batch.** A minor
([the Phase 14 plan](../../docs/eval-rules/phase-14-plan.md)): with documentation comments removed,
no declaration or member in 0.2.0's `.d.ts` is removed, and the one whose type changes is
`RuleEngineErrorPhase`, which gains `'guard'`: see Changed. `load`'s parameter is renamed `nodes`,
its type unchanged. What is added is the types of the workflow nodes, of an export and of a
workflow's report, and optional members of `Rule`, `RuleInput`, `RuleResult`, `RuleEngineReport` and
`RuleEngineErrorInfo`. The peers are unchanged: `@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and
`acorn-walk` `^8.3.0`.

### Added
- **A rule's `kind` and `exports`.** `compileRule` accepts a rule with `kind: 'rule'`, or with none,
  and gives `invalid-field` at `kind` for any other value. It accepts `exports`,
  `{ name, value }[]`, typed by the new `RuleExport`: each `name` an identifier, `invalid-name`
  otherwise, no earlier export's, `duplicate-name` otherwise, and one `eval-core` reads as
  `run.<name>`, `refused-name` otherwise; each `value` one expression, whatever `statements` is,
  which reads every calculation.
- **`run.<name>` and `run?.<name>`** compile in a filter's `when`, a calculation, a case's `if`, an
  output's items and an export's `value`. A run binds `run` as its own: the input's `run`, or, with
  none, an object with no member, so a name it does not hold reads `undefined`, and a name
  `eval-core` refuses, as it refuses `toString`, fails the run, whether `run` holds it or not; a
  fact named `run` is not reached, as a fact named `calc` or `event` is not; called after the run, a
  function a field gave reads the facts' `run`, as it reads their `calc` and `event`
  ([E10](../../docs/backlog.md#e10)).
- **Workflow nodes in a rule engine's `load`.** `load` reads a sequence,
  `{ kind: 'sequence', id, nodes }`, and a branch, `{ kind: 'branch', id, cases }`, each case
  `{ if?, node }`, typed by the new `RuleSequence`, `RuleBranch` and `RuleBranchCase`, and
  `RuleNode`, the union of a node; a child is a rule, a workflow node, or an array of rules. It
  checks every node it reads, to a depth of 32, the top-level node the first, each problem's path
  the node's from the array down, and gives new codes: `unknown-kind`, `triggers-in-workflow`,
  `on-init-in-workflow`, `export-outside-workflow`, `duplicate-export`, `unknown-export` and
  `unknown-rule`; a node 33 deep is `invalid-field`, and nothing in it is read, and so is a workflow
  node, a case, a `nodes` or `cases` array or an array of rules met a second time. It compiles each
  case's `if`, a guard, as one expression that reads the facts, `event`, `run.<name>`,
  `labels.<ruleId>.<decision>` and the declared functions, a label `eval-core` refuses to read, for
  its rule's `id` or its decision's name, as it refuses `toString`, being `refused-name`, and, once
  nothing else is wrong, checks every `run.<name>` read and every guard's label against the nodes
  able, by their place in the workflow, to run before it, an inactive one included.
- **Workflows run.** A rule engine's `emit` runs, after the top-level rules, each active top-level
  workflow, a sequence or a branch, one of whose triggers matches the event, in the set's order. A
  sequence runs its children in order, an inactive one never; a rule, or an array of rules, runs as
  the top-level rules do, its active rules alone, with its own call of `facts`, made once the child
  before it has ended, and its own batch and `onError` batch. A child fails when a run in it fails,
  its batch fails or is refused, or the facts end it, and a sequence fails when a child of it fails;
  after a child fails, `onError: 'stop'`, the default, runs no later child, and `'continue'` runs
  the next. A workflow that fails ends alone, and when the facts end the top-level rules' part of an
  event, its workflows still run.
- **`run` and the exports.** `evaluateRule`'s input takes `run`, typed by `RuleInput`'s new `run`: a
  plain object, whose own enumerable properties, read once as the input is checked, are what a rule
  reads as `run.<name>`: a value one holds is not copied, and a name `eval-core` refuses, as it
  refuses `toString`, fails the run whether `run` holds it or not. For an active rule, a `run` that
  is neither `undefined` nor a plain object throws a `TypeError` before any field runs; an inactive
  rule's input is not checked. `evaluateRule`'s run evaluates its exports after its outputs, in
  order, and gives them in `RuleResult`'s new `exports`, frozen, and empty unless the run completed.
  In a workflow, each rule reads as `run.<name>` the exports of each run that completed in a node of
  its top-level workflow that ran before it, at any depth, whatever became of that node's batch; a
  name no such run exported, as its rule failed, was skipped or did not run, reads `undefined`; each
  top-level workflow's run starts with no export, for each event.
- **A branch runs**, and its guards read `labels`. A branch reads its cases in order and runs the
  node of the first that holds, as a sequence runs a child, an inactive one never; a case with no
  `if` holds when it is reached, and no later guard is evaluated; when none holds, it runs nothing,
  and has not failed. When it reaches a case with a guard, `facts` is called once, before the first
  guard, and each guard reads those facts, read-only, as a rule's run does; the event; as
  `run.<name>` the exports a rule in the branch's place reads; the engine's functions; and as
  `labels.<ruleId>.<decision>` the label the rule of that `id` gave once its run completed in a node
  of the guard's top-level workflow that ran before the branch, and `undefined` for a rule whose run
  failed, was skipped or did not run, and for a decision that matched no case. A guard that throws,
  as one that writes into the facts does, or whose value is a `Promise`, and facts that fail before
  the first guard, fail the branch, and so does the node it ran when that node fails.
- **The report's `workflows`**, on every report, holds the report of each top-level workflow that
  ran, typed by the new `RuleEngineNodeReport`: a sequence's, `RuleEngineSequenceReport`,
  `{ kind, id, failed, nodes, stopped }`, a branch's, `RuleEngineBranchReport`,
  `{ kind, id, failed, case?, node?, error? }`, and a rule's or an array's, `RuleEngineBatchReport`,
  `{ kind, id?, failed, runs, effects, conflicts, outcome, onError, error? }`. `RuleEngineErrorInfo`
  gains `node`, the `id` of the sequence or branch whose child failed, or of the branch whose facts
  or guard failed, and `RuleEngineErrorPhase` gains `'guard'`, a branch's guard that threw or gave a
  `Promise`; the loop guard's `chain` names a workflow's rules after the top-level rules'.

### Changed
- **`RuleEngineErrorPhase` gains `'guard'`**, the phase `onError` hears for a branch's guard that
  threw or gave a `Promise`, so an engine that runs no branch never gives it. The README has called
  the list of phases open since 0.2.0. TypeScript that counts on 0.2.0's seven phases being all of
  them can stop compiling, as each of these does: a `switch` over the seven whose `default` assigns
  the phase to `never`, an object of type `Record<RuleEngineErrorPhase, …>` that lists the seven,
  and `info.phase` assigned to a union of the seven.
- **Every report holds `workflows`, and every result `evaluateRule` and `evaluateInit` give holds
  `exports`**: `workflows` is empty when no workflow ran, and `exports` when the rule has none. A
  comparison of a whole report or result with one written for 0.2.0 finds a new key.
- **`load`'s `duplicate-id`** compares, at any depth, the ids of the rules it reads that compiled,
  and of the sequences and branches it reads whose own fields have no problem, and its message says
  that the nodes of a set, at any depth, have distinct ids, and names the first node's kind and
  path.
- **`load`'s message for an array of rules in the set**, `invalid-field` at its index as in 0.2.0,
  says that it is a child of a sequence or a branch, and not a node of the set.
- **The `reserved-name` messages for `run` and `labels`.** 0.2.0 refused either as a variable in any
  of a rule's expressions, saying that nothing read it in that release. The variable `run` used
  other than in a read of `run.<name>` or `run?.<name>` is refused with a message saying so, and
  `run.<name>` in an `onInit` or `onError` item with a message naming the section; the variable
  `labels` is still refused in each of a rule's expressions, its message now saying that only a
  branch's guard reads it, as `labels.<ruleId>.<decision>`.
- **`load`'s `TypeError`**, for `nodes` that is not an array, says that it takes the nodes as an
  array.
- **`evaluateRule`'s and `evaluateInit`'s input messages**, given for an active rule, name `run`: an
  input that is `null`, an array or not an object is refused as one that "takes an input object,
  { facts, event?, functions?, run? }", and an own key `RuleInput` does not name with "it takes
  facts, event, functions and run".
- **The README documents workflows**: a section on sequences and branches, with an example whose
  branch reads a label, and whose later rule reads an export and what the first rule's batch
  committed; the format's and the report's new types, by name; that a branch's guards are
  `eval-core` expressions, under Security; and, under Limits, a read whose source gave nothing, the
  batches a failed workflow leaves committed, and that a workflow runs through an engine alone.

### Fixed
- **`emit`'s `@throws`.** 0.2.0's JSDoc put the first value `onRun` or `onError` threw under
  `@throws TypeError`; `emit` rethrows that value as it was thrown, whatever its type, and the JSDoc
  now says so.

---

## [0.2.0] - 2026-12-19

**The engine: `createRuleEngine`, which runs a set of rules for the events a host emits and hands
their effects to the host's sink.** A minor
([the Phase 13 plan](../../docs/eval-rules/phase-13-plan.md)): with documentation comments removed,
no declaration or member in 0.1.1's `.d.ts` is removed, the one that changes is
`CompileRuleOptions.effects`, whose declarations are typed `RuleEffectDeclaration`, which `{}` still
satisfies, and the declarations added are `createRuleEngine`, `RuleEffectDeclaration`, and the types
of the engine, its options, its load result, its report and its `onError` callback. An effect's
declaration now takes `key`, which 0.1.x refused, and some of `compileRule`'s messages about an
effect's declaration read differently: see Changed and Fixed. The peers are unchanged:
`@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and `acorn-walk` `^8.3.0`.

### Added
- **The engine's factory, `createRuleEngine(options)`**, with the types `RuleEngine`,
  `RuleEngineOptions` and `RuleEngineLoadResult`. Its options are the ports `facts` and `sink`, each
  a required function; `functions`, the host's implementations by name, whose names are declared to
  `compileRule`; `effects`, `statements` and `colonIdentifiers`, handed to `compileRule`;
  `maxDepth`, the loop guard's bound; `onConflict`, what a conflict in a batch does; and `onRun` and
  `onError`, the host's callbacks. It throws a
  `TypeError` for options that are not a plain object; for an own key it does not define, a symbol
  or a non-enumerable one included; for a `facts` or a `sink` that is not a function, absent
  included; for an `onRun` or an `onError` that is present and not a function; for a `maxDepth` that
  is present and not a positive integer; for an `onConflict` that is present and not `'report'` or
  `'error'`; for `functions` that is not a plain object, or whose own
  keys include a symbol or a name whose implementation is not a function; and for the first name in
  `functions` or `effects` that `compileRule` refuses to declare, with `compileRule`'s message, so
  `load` never gives a problem of the options. What `compileRule` throws for `statements`,
  `colonIdentifiers` and `effects` passes through. The engine is frozen.
- **`RuleEngine.load(rules)`** compiles each rule of an array with the engine's options. When none
  has a problem, and no rule's `id` is that of an earlier rule, the rules become the engine's set;
  otherwise nothing loads, and the result holds every problem, each path prefixed by its rule's
  index in the array, `[2].calculations[0].value`, and a rule's own problem at `[2]`. It throws a
  `TypeError` for `rules` that is not an array.
- **`RuleEngine.emit(name, payload?)`** runs an event against the engine's set. A rule runs for it
  when the rule is active and one of its triggers names the event and has no `match`, or a `match`
  that the payload matches by the pattern matcher a filter's `match` uses; it runs once however many
  of its triggers match, and a rule with no `triggers` never runs. When no rule runs, the event ends
  there, and `facts` is not called. Otherwise `facts` is called once, and each rule that runs is
  evaluated in the set's order, as `evaluateRule` evaluates it, with those facts, the engine's
  functions and the event, which it reads as `event`: one frozen `{ name, payload }` for every rule,
  the payload by reference. The batch, the effects of every completed run in the set's order, each
  rule's in its own order, is handed to `sink` once, frozen, unless it is empty or the engine
  refuses it (see the conflicts). A sink that throws,
  or that returns a thenable, whose `then` is not called, fails the batch, and what it committed is
  unknown. `onError` hears of a failed run, phase `'evaluate'`, naming the rule, whose failure
  leaves the other rules' effects in the batch; of a failed or refused batch, `'commit'`; of a
  `facts` that
  throws, of facts that are not a plain object, or that throw, as the engine checks them or as a
  rule's run checks them again, and of facts that throw as a filter's `match` reads them, `'facts'`;
  and of a payload that throws as a trigger's `match` reads it, `'match'`. A `'facts'` or `'match'`
  failure ends the event, and nothing is committed. `onRun` is called last, once, with the report. A
  throw from `onRun` or `onError` does not stop the event: an `emit` made while the engine is idle
  throws the first such value once the queue is empty. It throws a `TypeError` for a name that is
  not a string, or is empty.
- **The queue and the loop guard.** An `emit` made while the engine runs an event, from the facts
  port, a payload a trigger's `match` reads, a host function, an effect's `key`, the sink, `onRun`
  or `onError`, queues
  its event and returns. An `emit` made while the engine is idle runs its event, then the queue,
  first in first out, each event to its end before the next, and returns when the queue is empty. A
  queued event runs against the set current when it starts, so a `load` made during an event applies
  from the next one. The new option `maxDepth`, a positive integer, default 16, bounds a chain of
  events, each emitted while the engine ran the one before: an event whose chain of causes holds
  `maxDepth` events is not run, `onError` hears of it, phase `'loop'`, with the chain, and `onRun`
  is called with its report, whose outcome is `'none'`. An `emit` made while `onRun` or `onError` is
  called for such an event, or for an `init()` call the loop guard refused, throws a
  `RangeError`. A re-entrant `emit` throws its `TypeError` for a
  bad name to its own caller.
- **Conflicts.** Before the sink, the engine calls the `key` of each effect of the batch whose
  declaration has one, once, with the effect's arguments, in the batch's order, until one throws; it
  reads each declaration's `key` once, as it is created. Effects of one name whose keys are the same
  value (`Object.is`), and whose arguments are not all equal, a different count or an element not
  `Object.is` to its partner, are a conflict, so equal-looking objects conflict. The report's
  `conflicts` lists one `RuleEngineConflict` for each such name and key, `{ name, key, effects }`,
  `effects` holding every effect of the batch with that name and key, each its `index` in the batch
  and its rule's `id`. A `key` that throws refuses the batch, and so does a conflict when the new
  option `onConflict` is `'error'`; when it is `'report'`, the default, a batch with conflicts is
  handed to the sink. A refused batch is not: its outcome is `'refused'`, and `onError` hears of it,
  phase `'commit'` for an event's batch, `'onError'` for its `onError` batch and `'init'` for an
  `init()` call's. An effect whose declaration has no `key` is never checked.
- **The report's types.** `RuleEngineReport`, what `onRun` is handed: `event`, a `RuleEngineEvent`,
  absent for an `init()` call; `depth`, how many events the event's chain of causes holds, 0 for an
  `emit` made while the engine is idle; `runs`, a `RuleEngineRun`, `{ id, result }`, for each rule
  that ran, in the set's order; `effects`, the batch, the array the sink was handed, if it was;
  `conflicts`, a `RuleEngineConflict` for each conflict of the batch; `outcome`, a
  `RuleEngineOutcome`, `'none'`, `'committed'`, `'failed'` or `'refused'`; `onError`, a
  `RuleEngineErrorBatch`, the event's `onError` batch, on every report: `runs`, a
  `RuleEngineErrorRun`, `{ id, phase, result }`, for each rule whose `onError` section ran, and its
  `effects`, `conflicts`, `outcome` and `error`, as the report's own are for the event's batch; and
  `error`, what refused or ended the event, or failed or refused its batch, absent otherwise.
  `RuleEngineErrorInfo`, what `onError` is handed with the error: `phase`, a `RuleEngineErrorPhase`,
  `'match'`, `'facts'`, `'evaluate'`, `'commit'`, `'onError'`, `'init'` or `'loop'`; `event`, absent
  for an `init()` call; `rule`, the `id` of the rule whose run failed, for `'evaluate'` and, when a
  run failed, for `'init'`, and of the rule whose `onError` section failed, for `'onError'`; and,
  for `'loop'`, `chain`, the events that caused the refused one, oldest first, each
  `{ name, rules }`, with the ids of the rules that ran for it, and no `name` for an `init()` call.
  The report, its `onError` batch and each of its runs, and the info are frozen, and the chain and
  its elements. The lists of outcomes and of phases are open: a later release may add one.
- **The `onError` batch.** After an event's batch, the engine runs the `onError` items of each rule
  whose run failed, which read `error.phase` as `'evaluate'`, and, when the batch failed or was
  refused, of each rule with an effect in it, which read it as `'commit'`, the rules in the set's
  order, each rule's items in their order; a rule with no `onError` item contributes nothing. An
  item reads `error` as a frozen `{ phase, message }`, which holds no thrown value: `message` is
  the thrown value's `message` when that is an object or a function whose `message` is a string,
  and the value as a string otherwise, or the fixed text "The thrown value could not be read as
  text." when reading either throws. The items run with the event's facts and the event, and the
  filter does not run again. A section that fails contributes no effect, and `onError` hears of
  it, phase `'onError'`, naming the rule. The effects of the others are one batch, checked for
  conflicts and handed to `sink` as the event's is; when it fails or is refused, `onError` hears of
  it, phase `'onError'`, and nothing further runs. An event that ends before its batch runs no
  `onError` section.
- **`RuleEngine.init()`** runs the `onInit` items of the engine's set: each active rule with an
  `onInit` item, in the set's order, whatever its triggers, as `evaluateInit` runs it, the filter
  included, against one call of `facts`; its rules read `event` as `undefined`. With no such rule,
  `facts` is not called. The effects of every completed run are one batch, checked and handed to
  `sink` as an event's is. A run that fails, and a batch that fails or is refused, run no `onError`
  section: `onError` hears of each, phase `'init'`, naming the rule for a run. The facts end the
  call, phase `'facts'`, as they end an event. `onRun` is called last, with a report that has no
  `event`. Each call runs the items again. A call made while the engine runs an event is queued, and
  its chain counted, as an `emit` is, and one made while `onRun` or `onError` is called for an
  event, or an `init()` call, the loop guard refused throws a `RangeError`; for a call made while
  the engine is idle, it throws, once the queue is empty, the first value `onRun` or `onError`
  threw, as `emit` does.
- **The problem code `duplicate-id`**, which `load` gives at `[i].id` for each rule that compiled
  whose `id` an earlier rule that compiled has; a rule that did not compile is compared with none.
  `compileRule` alone never gives it.

### Changed
- **An effect's declaration takes `key`**, a function of the effect's arguments, typed by the new
  `RuleEffectDeclaration`, with which `CompileRuleOptions.effects` is typed. `compileRule` does not
  call it. A `key` that is neither a function nor `undefined` throws a `TypeError`, and any other
  key in a declaration still throws, its message now saying that a declaration is `{}` or `{ key }`.
  0.1.x threw for `key` too.
- **The README documents the engine**: a section on `createRuleEngine` and its options, `load`,
  `emit`, the queue and the loop guard, conflicts, failures and the `onError` batch, `init()` and
  the report, with an example of an event and one of a refused batch, and the engine's limits. Its
  table of the format said that nothing runs `triggers` and `onError` in this release, which the
  engine makes false: it now says what reads each, and that `init()` runs `onInit` too.

### Fixed
- **`compileRule`'s messages for an effect's declaration read "An effect"**
  ([A76](../../docs/backlog-retired.md#a76)): the `invalid-declaration` messages for an effect
  declared with a reserved name, or a name whose first segment is reserved, and with a name that is
  not one identifier read "A effect" in 0.1.x.
- **`evaluateRule`'s and `evaluateInit`'s documentation names what the facts throw as their
  prototype is read** ([A77](../../docs/backlog-retired.md#a77)), as they are checked before any
  field runs: for an active rule, facts whose prototype read throws, such as a `Proxy` whose
  `getPrototypeOf` trap throws, make either function throw what the read threw, as in 0.1.x. Their
  `@throws`, and the README's sentence on the two functions, named a `TypeError` for facts that are
  not a plain object, and what the facts throw as the filter's `match` reads them, and not this.

---

## [0.1.1] - 2026-12-07

**A patch that fixes [A71](../../docs/backlog-retired.md#a71)**, a `null` `functions` or `effects`
option read as absent, and documents [A70](../../docs/backlog-retired.md#a70), what the `{}` of
an effect's declaration is. A caller that passed `null` for either now gets a `TypeError`. The
`eval-core` peer stays `>=0.16.2 <0.17.0`.

### Fixed
- **`compileRule` throws for a `null` `functions` or `effects` option**
  ([A71](../../docs/backlog-retired.md#a71)). 0.1.0 read `null` there as an absent option, and the
  rule compiled, where its entry says that `compileRule` throws for an option of the wrong type;
  `RuleRegistry` read its `compile` options the same way. Each now throws its option's
  `TypeError`, as `functions: 5` and `effects: []` do.

### Changed
- **The README says what the `{}` in an effect's declaration is**
  ([A70](../../docs/backlog-retired.md#a70)): the declaration, an object that takes no key in this
  release; a key in it throws, as an unknown option does.

---

## [0.1.0] - 2026-11-30

Phase 12 of the [roadmap](../../ROADMAP.md): the first release of `@zvenigora/ng-eval-rules`, rules
over `eval-core` expressions, each compiled once and evaluated to a result. Design and rationale
in `docs/eval-rules/plan.md`; consumer documentation in the [package README](README.md).

### Added
- **The rule format and `compileRule`.** `Rule` and its parts are the format, as TypeScript types,
  and `defineRule` types a rule written in TypeScript. `compileRule(rule, options?)` checks a rule,
  parses each of its expression fields once, and returns either the compiled rule or every problem
  it found, each with a `code`, a `path` and a `message`; the README lists the codes. A `match`'s
  walk stops at the first of two bounds it meets: at its 101st problem it gives its first 100 and
  one saying there are more; past 100,000 values it gives the size problem alone. For a rule
  JSON can write, it throws for none of them, only for the caller's options: one it does not
  define, `caseInsensitive` among them, a symbol or a non-enumerable one included, one of the
  wrong type, an effect named by a symbol, and a key in an effect's declaration. The package peers
  `acorn-walk ^8.3.0`. Phase 12 step 3.
- **Evaluation: `evaluateRule` and `evaluateInit`.** `evaluateRule(rule, input)` runs a compiled
  rule against a `RuleInput` of `facts`, `event` and `functions`, the declared functions'
  implementations, and returns a `RuleResult`: a `RuleStatus`, `'inactive'`, `'skipped'`,
  `'completed'` or `'failed'`, documented as open; the calculations and the labels, frozen; the
  `RuleEffect` records, each an effect's name and its arguments by reference, recorded and not
  performed; and the `error` a failed run threw. A failed run keeps no effect. `evaluateInit`
  runs the `onInit` items under the same filter. Either throws for a rule `compileRule` did not
  return; and, for an active rule, before any field runs, for an input that is `null`, an array or
  not an object, an input with an own key it does not define, a symbol or a non-enumerable one
  included, a field the input inherits, facts that are not a plain object, whose
  prototype is this realm's `Object.prototype`, `functions` that is an array or not an object (absent or `null`
  is none), a declared function with no implementation, and an implementation with no declaration
  or that is not a function. A throw from the facts as the filter's `match` reads them is thrown too, the caller's,
  where the same throw in a field fails the run. An inactive rule runs nothing else and checks nothing else.
  The run refuses a write at two places, and promises nothing about the facts beyond them: an
  assignment or update, to a fact or to a member of an object the expression did not create; and a
  call the expression itself makes, directly or through `call`, `apply` or `bind`, of a built-in in
  `eval-core`'s table of writers into such an object: `Array`'s `copyWithin`, `fill`, `pop`,
  `push`, `reverse`, `shift`, `sort`, `splice` or `unshift`, the typed arrays' `copyWithin`,
  `fill`, `reverse`, `set` or `sort`, `Map`'s and `WeakMap`'s `set` and `delete`, `Map`'s and
  `Set`'s `clear`, `Set`'s and `WeakSet`'s `add` and `delete`, a `Date`'s setters, or, where the
  host supplies `Object`, its `assign`, `defineProperty`, `defineProperties`, `setPrototypeOf`,
  `freeze`, `seal` or `preventExtensions`, or handed as an argument to a function the rule did not
  create. Either throws where the write is made, and nothing is
  written there. The throw goes where any throw goes: one that leaves a field fails the run, code
  the host supplied may catch it on the way, and one from a function the run gave out, called after
  the run, reaches that caller ([E10](../../docs/backlog.md#e10)). `delete` deletes nothing, and an
  assignment to `event` is refused at compile. An assignment or update whose target is a name
  on `eval-core`'s blocklist of dangerous names is refused too, in the same way, bare (`constructor = 1`) or as a member key of a given
  object, a created one or a primitive (`o.__proto__ = 1`, `({})[["__proto__"]] = {}`,
  `s.toString = 1`); which error it throws is not promised.
  Other routes write, and the run does not stop them: a table built-in that reaches native code other
  than as an argument of the rule's own call, as an element of an array that `reduce` walks;
  a built-in
  outside the table, such as `getOrInsert` and `getOrInsertComputed` on a `Map` or a `WeakMap`,
  `test`, `exec`, `match` and `replace`, which move or reset a global or sticky regex's
  `lastIndex`, `RegExp#compile`, a `DataView`'s setters, `ArrayBuffer#transfer`,
  `transferToFixedLength` and `resize`, and an array iterator's `next`; and a function the host
  supplies, which is the host's code, such as one among the functions, a fact's own method, or
  `Reflect`, `Atomics` or `Error.captureStackTrace`, which no expression reaches unless the host
  supplies it, among the facts, as the event, or from one of its functions. The register
  keeps the known routes ([A64](../../docs/backlog.md#a64)). A function a field gives, such as an
  arrow among the calculations, runs later against the facts alone: called after the run, its
  `calc`, `event` and declared functions name the facts' own ([E10](../../docs/backlog.md#e10)). A
  field whose value is an instance of this realm's `Promise` fails the run, the promise its error's `cause`.
  The `eval-core` peer is `>=0.16.2 <0.17.0`: 0.16.1 checks a computed key as the name it converts
  to ([A65](../../docs/backlog-retired.md#a65)), and 0.16.2 asks about a table built-in handed as
  an argument ([A64](../../docs/backlog.md#a64)), which the sentences above rely on.
  Phase 12 step 4.
- **The run's trace: `RuleTrace` and `RuleTraceEntry`.** A `RuleResult` holds a `trace` on every
  status: the rule's `id` as its `rule`, and its `entries` in the order the run reached them. An
  inactive rule's trace has no entries, and a failed run's holds the entries up to the failure,
  the entry of the field that threw included. An entry's `kind` is `'field'`, `'skipped'` or
  `'matched'`, documented as open, and its `path` is written as a problem's is: a field's, such as
  `calculations[0].value` or `decisions[0].cases[1].if`, or a matched case's, such as
  `decisions[0].cases[1]`. A `'field'` entry is a field the run
  evaluated: its `value`, absent when it threw, or its `error`; its `at`, the milliseconds from the
  run's start to the field's start, by `performance.now()`; and, under the rule's `debug` only, its
  `namesRead`, what `eval-core`'s dependency tracker reports for the field's own walk, in
  first-read order, such as `customer`, `customer.address` and `customer.address.city` for
  `customer.address.city` read from the facts, and `missing` for `missing + 1` over facts that do
  not hold it, and no name the run binds, `calc`, `event`, a declared function or an effect;
  `evalTrace`, `eval-core`'s trace of the field; and `evalTraceTruncated`, whether `eval-core`
  stopped it at its first 10,000 values. A `'skipped'` entry names the `value` of a calculation
  whose `when` was falsy, after the `when`'s entry; a `'matched'` entry names the case a decision
  matched, after its `if`'s entry, or alone for a case with no `if`, and a decision that matches no
  case has none.
  Each entry and array is frozen, and a value is by reference, as an effect's arguments are. A
  trace is a value a host reads and does not build, so a later release can add an optional member
  or a kind. Phase 12 step 5.
- **The tests runner: `runRuleTest`.** `runRuleTest(rule, test, functions?)` runs a
  `RuleTest`, `{ ruleId, given, expect }`, through `evaluateRule`, with `functions` as its
  input's, and returns a frozen `RuleTestResult`: `passed`, the run's `result`, and, when the
  test did not pass, the first `difference`, `{ path, message, expected?, actual? }`. A run
  that failed fails the test; `skipped` is whether the filter skipped the run; `calc` and
  `labels` are compared at the names the test lists, and `effects` as the whole list. An array
  is compared with an array by its length and items, a non-null non-array object with another
  by its own enumerable string keys and their values, and anything else by `===`: a value's
  prototype and class are not compared, and a name it inherits is not one of its keys. It
  throws for a rule `compileRule` did not return; for a test whose `ruleId` is not the rule's
  `id`; for a test, a `given` or an `expect` that is `null`, an array or not an object, holds
  an own key it does not define, a symbol or a non-enumerable one included, or inherits a
  field; and for an `expect` whose `calc` or `labels` is not such an object, whose `effects`
  is not an array or whose `skipped` is not a boolean, an `undefined` field being absent. It
  checks nothing those fields hold, and leaves `given` to `evaluateRule`, which checks no
  input of an inactive rule. What `evaluateRule` throws, and what a value of the result throws
  as it is compared, passes through. It compares values to a depth of 100, a name of `calc` or
  an item of `effects` being at depth 1, and throws a `RangeError` where it reaches a value the
  test and the result both hold deeper than that, a cycle included. Phase 12 step 6.
- **The registry: `RuleRegistry`.** `RuleRegistry` caches compiled rules by `id`, under one set
  of compile options. `new RuleRegistry(options?)` takes a `RuleRegistryOptions`,
  `{ compile?, maxEntries? }`: `compile`, the `CompileRuleOptions` every compile uses, checked
  and copied when the registry is constructed, so a later change to that object changes nothing;
  `maxEntries`, the most rules it holds, an integer from 1, 500 by default.
  `registry.compile(text, version?)` takes a rule's JSON text and returns what
  `compileRule(JSON.parse(text), compile)` returns. It returns the stored result, the same
  object, when it holds one for the rule's `id` stored with the same `version`, or, without a
  `version`, stored without one from the same text. A `version` is the caller's promise that the
  text is the same: the text is not compared. A reuse makes the entry the most recently used.
  Any other request compiles: a result with no problems is stored, frozen, in place of the id's
  entry, and the least recently used entry is evicted past `maxEntries`; a result with problems
  is not stored, and removes the id's entry. `registry.invalidate(id)` removes the id's entry, if
  there is one. The constructor throws a `TypeError` for options that are not a plain object,
  that hold an own key other than `compile` and `maxEntries`, a symbol or a non-enumerable one
  included, or whose `maxEntries` is not an integer from 1, an `undefined` field being absent,
  and throws what `compileRule` throws for the `compile` options, with `compileRule`'s message.
  `registry.compile` throws a `TypeError` for a `text` that is not a string or a `version` that
  is given and is not one, and lets `JSON.parse`'s error through; neither changes an entry.
  `registry.invalidate` throws a `TypeError` for an `id` that is not a string. Phase 12 step 6.
