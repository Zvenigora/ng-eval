# Phase 13 Plan — `@zvenigora/ng-eval-rules` 0.2.0, the engine

**Status: Revision 1, complete: steps 1 to 11 done, `eval-rules` 0.2.0 published 2026-12-19.**
Step 1 ran [§ 1.3](#13-mechanism-questions-measured)'s measurements again on the maintainer's
machine and made the plan active; step 2 built R8, `createRuleEngine` and `load`; step 3 built
`emit`, the batch, the sink and the report; step 4 built the queue and the loop guard; step 5 built
conflicts; step 6 built the `onError` batch and `init()`; step 7 wrote the README's section on the
engine; step 8 added the demo page; step 9, the release commit, released `eval-rules` 0.2.0,
published 2026-12-19; step 10 recorded the publish; and step 11 wrote
[§ 9](#9-contract-after-this-lands) and [§ 10](#10-retrospect), the retrospect.

The design is [`design-session.md`](design-session.md)'s
[§ 2.5](design-session.md#25-rule-sets-and-workflows) and [§ 2.6](design-session.md#26-the-engine),
with questions Q37, Q38, Q46, Q49, Q50, Q52, Q53, Q56 and Q59, and the shapes Phase 12 published for
it, [`plan.md`](plan.md)'s [§ 3.8](plan.md#38-what-phases-13-to-16-need-from-010s-shapes) and
[§ 9](plan.md#9-contract-after-this-lands). This plan's own questions, D1 to D8, were decided by the
maintainer on 2026-12-13, each as recommended, via the question card, whose wording was Claude's;
[§ 2](#2-decisions--recorded-not-reopened) holds them, and the readings that follow from them, which
are Claude's and were not put as questions. This plan does not restate the design: it cites a
decision by its number, and adds what a plan needs: measurements, scope, steps, exit criteria, and
what goes red.

A statement here about how `eval-core` or `eval-rules` 0.1.1 behaves is a row of
[§ 1.3](#13-mechanism-questions-measured), or it says it is a prediction. Revision 1's rows ran in
the reviewing chat's sandbox, on bundles built from 10c6dd9; step 1 ran them again on the
maintainer's machine, on the bundles its gate built, and pinned the scripts and their output in the
pack `m13-1a` ([SR47](../standing-rules.md#sr47)). No row changed.

**Question D9 was decided at step 3's gate, D11 to D13 at step 4's, D14 to D16 at step 5's, and D10
and D17 to D19 at step 6's**, and are in [§ 2](#2-decisions--recorded-not-reopened); no question is
open.

This phase ships **one release, `eval-rules` 0.2.0**, and no other package's. Its `eval-core` peer
is expected to stay `>=0.16.2 <0.17.0`, which step 1 checks. It has a demo step before its release
step.

## 0. Rules the plan adds

- **P-1** is [SR51](../standing-rules.md#sr51), not restated here. Each use is marked **P-1** where
  it is made.

## 1. Current state

### 1.1 What exists today

- Published: `eval-core` 0.16.3, `eval-signals` 0.9.0, `eval-forms` 0.10.0, `eval-rules` 0.1.1 and
  `eval-template` 0.1.0. `eval-rules`' peers are `@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and
  `acorn-walk` `^8.3.0`.
- `eval-rules` 0.1.1 exports the names of Phase 12's [§ 5](plan.md#5-public-api-surface-added):
  `compileRule`, `defineRule`, `evaluateRule`, `evaluateInit`, `runRuleTest`, `RuleRegistry` and
  their types. A rule is compiled once and evaluated to a `RuleResult`: `status`, `calc`, `labels`,
  `effects`, `trace` and, for a failed run, `error`. Nothing performs an effect, and nothing reads
  `triggers` or runs `onError` (Phase 12's § 8 q2).
- A `CompiledRule` is a handle that publishes its `id`. Its compiled form sits in a module-private
  `WeakMap`, and holds `triggers` (each `event` and `match`) and the `onError` items, compiled; code
  inside the package reads it (`compiledRuleInternals`).
- `CompileRuleOptions.effects` maps each effect's name to its declaration, typed
  `Readonly<Record<string, never>>`: a key in a declaration throws (M1).
- `RuleStatus` and a trace entry's `kind` are documented as open; a result, a trace and a problem
  are read and not built, so a new optional field is additive (Phase 12's § 9).
- The pattern matcher of a filter's and a trigger's `match` is `pattern.ts`' `matchesPattern`, not
  exported.

### 1.2 Findings that shape the plan

1. **The engine reads the compiled form inside the package**, as Phase 12's § 3.8 row 2 planned: no
   public shape changes for it.
2. **A trigger's `match` is an object** (M8), and an object pattern matches only an object
   (`pattern.ts`). So an `emit` with no payload, or with a payload that is not an object, matches
   only a trigger with no `match`. The README says so.
3. **A rule cannot write the event it reads** (M3): `event.payload.n = 2` fails the run with the
   rule context's own message, and the payload is unchanged. One event object can be handed to every
   rule of a batch.
4. **An `onError` item compiles reading `error`, any member of it, and `event`; a `calc.` read is
   refused** (M2, `calculation-in-on-error`). What `error` holds is this plan's to say
   ([§ 3.6](#36-failures)); D6 keeps the `calc.` refusal.
5. **`evaluateInit` applies the filter, and `evaluateRule` runs no `onInit` item** (M5): `init()` is
   `evaluateInit` per rule.
6. **A failed `onInit` item fails the run with no effect** (M6), so D7's callback is handed the
   run's `error`.
7. **A function among an effect's arguments outlives the run** (M4, [E10](../backlog.md#e10)):
   called after it, `() => calc.k` read the facts' `calc`, `'facts'`, and not the run's `'run'`. The
   engine hands it to the sink as the run recorded it.
8. **Widening the declaration's type is source-compatible** (M9): a value typed as 0.1.1's `effects`
   is assignable to
   `Readonly<Record<string, { readonly key?: (args: readonly unknown[]) => unknown }>>`, and a
   misspelt key in a literal is still refused by the compiler.
9. **A filter's `when` is evaluated per candidate rule per event** (the design record's
   [§ 6](design-session.md#6-what-the-next-session-should-challenge) item 6), and a rule skipped by
   its `when` cost about what a one-calculation rule did (M7). No figure is published
   ([SR28](../standing-rules.md#sr28)).

### 1.3 Mechanism questions, measured

Run on the sandbox's bundles of `eval-rules` and `eval-core`, built from 10c6dd9 (the `eval-rules`
bundle's SHA-256 `d1e4c25f…`), under Node v22.23.5; M9 by `tsc --strict` alone. Revision 1's run
was not pinned ([SR47](../standing-rules.md#sr47)); step 1's, below the table, is.

| Row | Question | Result |
| :--- | :--- | :--- |
| M1 | `compileRule({ id }, { effects: { setValue: { key: (a) => a[0] } } })` | Throws `Error`: the effect "setValue" declares "key", which this release does not define |
| M2 | An `onError` item: `log(error.message, error.phase)`; `log(calc.x)`; `log(event)`; `log(error.cause)` | Compiles; `calculation-in-on-error` at `onError[0]`; compiles; compiles |
| M3 | A rule run with `event: { name, payload: { keys: ['a'], n: 1 } }`, a calculation `event.payload.keys[0]`, then one `event.payload.n = 2` | The first gives `'a'`; the second fails the run ("a rule's expression may write only into objects it created"); `payload.n` is still `1` |
| M4 | An output item `setValue("f", () => calc.k)`, `calc.k` `'run'`, facts `{ calc: { k: 'facts' } }`; the recorded function called after the run | `completed`; the argument is a function; it returns `'facts'` |
| M5 | A rule with `filter.match { region: 'EU' }` and one `onInit` item: `evaluateInit` on `US`, on `EU`; `evaluateRule` on `EU` | `skipped`; `completed` with the one effect; `completed` with no effect |
| M6 | An `onInit` item whose argument calls a host function that throws | `failed`, no effect, `error.message` the function's |
| M7 | 1,000 rules whose `when` is false, one event each; 1,000 one-calculation rules with no filter | Of the same order, a few microseconds a rule on the sandbox, varying between repetitions by about three times. Not a figure to publish |
| M8 | `triggers: [t]` with `t` = `{ event, match: { keys: [...] } }`; `match: 'a'`; `event: ''`; `match: [1]` | Compiles; `invalid-field` at `triggers[0].match`; `invalid-field` at `triggers[0].event`; `invalid-field` at `triggers[0].match` |
| M9 | 0.1.1's `effects` type assigned to the widened type; `{ setValue: {} }`; one with `key`; a literal with `kye` | The first three compile; the fourth is a compile error |

**Step 1's run** (the pack `m13-1a`, 2026-12-14). `measure.mjs`, M1 to M8, on the bundles the gate
built at 4868bc9, under Node v26.4.0 on Windows, and `m9.ts` by the workspace's `tsc`. The two
bundles' SHA-256s, `60c87074…` for `eval-core` and `d1e4c25f…` for `eval-rules`, are those of the
sandbox's run of the same scripts, and the output is that run's from its second line on, but for
M7's figures, which vary and are not compared. `tsc` printed no diagnostic for `m9.ts`. The exit
code the pack records beside it is not the evidence: `%ERRORLEVEL%` in one `cmd` line is read before
the line runs. Step 1's commit body pins the scripts and the outputs.

## 2. Decisions — recorded, not reopened

Decided by the maintainer on 2026-12-13, each as recommended, via the question card. Each was put
with its alternative stated, and the cards' wording was Claude's.

| # | Question | Decided | Alternative put |
| :--- | :--- | :--- | :--- |
| D1 | Sink sync or async; what `emit` returns | Sync only; `emit` returns `void`. The queue drains before `emit` returns. A sink that returns a promise (a thenable) fails its batch as "state unknown", and the message says that async commit comes later. 0.3.0 can lift it ([SR51](../standing-rules.md#sr51)) | Async now, `emit` returns a Promise |
| D2 | `emit`'s signature; what `event` reads | `emit(name, payload?)`; an expression reads `event` as `{ name, payload }`; a trigger's `match` tests the payload (the design's § 2.1) | `event` = the payload |
| D3 | What `load(rules)` takes | Rule JSON; the engine compiles, with its own `functions`, `effects` (with `key(args)`) and options. If any rule has a problem, nothing loads, and every problem is returned with its path prefixed by the rule's index | `CompiledRule` handles |
| D4 | How the host sees a run | One engine callback per event (e.g. `onRun(report)`: each rule's result, the batch's commit outcome, conflicts); the format's `log` flag stays out (P-1); a logger is a later minor | The design's logger and a per-rule `log` |
| D5 | The sink throws on a batch of several rules | Every rule with an effect in the batch runs its `onError` section, `error.phase` `'commit'`. Their items form one batch of their own. If that batch fails, the failure is only reported | None; the engine's `onError` only |
| D6 | `calc.` in an `onError` item | Still refused: 0.1.x's compile-time refusal stays, and a later minor can lift it | Admitted |
| D7 | A failing `onInit` (evaluation or commit) | The rule's `onError` section does not run; the engine's `onError` callback does, its `info` phase `'init'` (the design record's § 6 item 4, answered) | Yes, `error.phase` `'init'` |
| D8 | A conflict: how arguments compare | Element by element, with `Object.is`: equal-looking objects differ, so they are flagged, and under `onConflict: 'error'` the batch fails | Deep equality |
| D9 | A throw from the host's `onRun` or `onError` (decided 2026-12-14, at step 3's gate) | The engine catches it and finishes the event, and, from step 4, drains the queue; then the outermost `emit` or `init` throws the first such throw, so the host hears of it and the queue never halts | Caught and dropped |
| D10 | What `error` holds in an `onError` item (decided 2026-12-16, at step 6's gate) | `phase` and `message` alone, frozen: the thrown value reaches the engine's `onError`, which is the host's, and a later minor can add `cause` (P-1) | `error.cause`, the thrown value, which a rule's text then reads |
| D11 | An event the loop guard refuses: whether `onRun` hears of it (decided 2026-12-15, at step 4's gate) | Yes: `onRun` is called with its report, with no run, the outcome `'none'` and the loop guard's `error`, so every event the engine runs, and every one it does not run as its chain of causes holds `maxDepth` events, has one report; an event `emit` throws for, instead of queuing or running it, has none. The card said "every `emit`", which D13 makes false, and the first correction "an `emit` that throws gets none", which D9's rethrow makes false: both Claude's slips. The maintainer approved this reading on 2026-12-15, as recommended, via the question card | `onError` only, and no report |
| D12 | Where the depth and the chain go (decided 2026-12-15, at step 4's gate) | Every report holds `depth`, 0 for an `emit` made while the engine is idle; `onError`'s `info` holds `chain` for the phase `'loop'` alone: the events that caused the refused one, oldest first, each `{ name, rules }`, the ids of the rules that ran for it | The depth and the whole chain on every report, and `info.chain` for `'loop'` as well |
| D13 | An `emit` made while the engine calls `onRun` or `onError` for an event the loop guard refused (decided 2026-12-15, at step 4's gate) | It throws a `RangeError` to its caller; a callback that does not catch it has the outermost `emit` throw it (D9). Queued, it would be refused in turn, and a callback that always emits would never end | Dropped, and reported nowhere |
| D14 | What the report lists as a conflict (decided 2026-12-15, at step 5's gate) | One `RuleEngineConflict` for each effect name and key whose effects do not all have equal arguments: `{ name, key, effects }`, `effects` holding every effect of the batch with that name and key, each `{ index, rule }`, its index in the report's `effects` and its rule's `id`. The report always holds `conflicts`, empty when there is none | One for each pair of effects whose arguments differ, `{ name, key, first, second }` |
| D15 | The outcome of a batch the engine fails before calling the sink, a conflict under `onConflict: 'error'` or a `key` that throws (decided 2026-12-15, at step 5's gate) | A new outcome, `'refused'`: the sink was not called, and nothing was committed; `'failed'` keeps its meaning, the sink threw or returned a thenable and what it committed is unknown. `onError` hears of it, phase `'commit'`, and D5 applies at step 6 (§ 3.6) | `'failed'`, its documentation widened to "unknown, or nothing when the sink was not called" |
| D16 | When the engine calls an effect's `key` (decided 2026-12-15, at step 5's gate) | Once for each effect of the batch whose declaration has a `key`, in the batch's order, before the sink, an effect alone of its name included, so that a `key` that throws always refuses the batch (R9). The first throw ends the check: no later `key` is called, and the report lists no conflict | Only for the effects whose name the batch holds at least twice |
| D17 | Where the report puts the event's `onError` batch (decided 2026-12-16, at step 6's gate) | A field `onError`, on every report: `{ runs, effects, conflicts, outcome, error? }`, `runs` holding `{ id, phase, result }` for each rule whose section ran; no run and the outcome `'none'` when none ran, as the report always holds `conflicts` (D14) | Flat fields beside the report's own: `onErrorRuns`, `onErrorEffects`, `onErrorConflicts`, `onErrorOutcome` and `onErrorError` |
| D18 | The phase the engine's `onError` hears of a failure of the `onError` batch with (decided 2026-12-16, at step 6's gate) | A new phase, `'onError'`: `rule` names the rule when its section's run failed, and is absent when the batch failed or was refused | `'evaluate'` and `'commit'` again, with an `info` field `batch: 'onError'` |
| D19 | What `init()`'s report, the `info` and a rule's `event` hold, as an `init()` call has no event (decided 2026-12-16, at step 6's gate) | `event` is absent from the report and from the `info`, each now optional, and `name` from a chain link that is an `init()` call; a rule's `onInit` items read `event` as `undefined`, as `evaluateInit` given no event does | The event `{ name: '', payload: undefined }`, whose name `emit` refuses, the types unchanged |

**Readings that follow**, Claude's, not put as questions. A reading is a published behaviour, so
each is a row of the step that builds it.

- **R1, causation.** An `emit` made while the engine evaluates or commits an event's batch, or while
  it calls the host's `onRun` or `onError` for that event, is caused by that event: it is queued one
  level deeper in that event's chain. An `emit` made when the engine is idle starts a chain at depth
  0. Follows from D1.
- **R2, the queue.** A re-entrant `emit` only queues, but for D13's and a bad name's throws. The
  outermost `emit` drains the queue, first in first out, one event at a time, each event's commit
  and its `onError` batch finishing before the next event starts.
- **R3, the loop guard.** An event queued at depth `maxDepth` or deeper is not run, so a chain runs
  at most `maxDepth` events; the default is 16, an engine option (Q53). The engine's `onError` hears
  of it, phase `'loop'`, with the chain: for each event in it, its name and the ids of the rules
  that ran for it.
- **R4, the facts.** `facts()` is called once per event for which some rule's trigger matches,
  before the first rule runs, and not for an event no trigger matches. Its result is handed by
  reference to every matching rule (one snapshot, Q46). The rule context is read-only, so no copy is
  needed; it must be a plain object, as `evaluateRule` checks (Phase 12's § 8 q7).
- **R5, the event.** One object `{ name, payload }` per event, frozen, handed to every matching
  rule; the payload is by reference, neither copied nor frozen. A rule cannot write it (finding 3);
  a host function can.
- **R6, matching.** A rule runs for an event when it is active and one of its triggers names the
  event, `===`, and has no `match` or a `match` that the payload matches by 0.1.x's matcher. A rule
  with several matching triggers runs once. A rule with no `triggers` is never run by the engine:
  `evaluateRule` stays the way to run it, and 0.2.0 has no engine method for it (P-1).
- **R7, the batch.** The effects of every completed run, rule by rule in load order, each rule's in
  its own order (Q46). An empty batch does not call the sink.
- **R8, `key(args)`.** `compileRule` accepts a declaration's `key` when it is a function, and reads
  it no further; a `key` whose value is `undefined` is absent, as an option's is (A71), a reading of
  Claude's at step 2; a `key` of any other type throws, and any other key still throws. The engine
  reads it. The declaration's type widens (finding 8).
- **R9, a `key` that throws** fails the batch as a conflict under `onConflict: 'error'` does:
  nothing is committed (P-1).
- **R10, a thenable from the sink.** The engine does not await it and does not call its `then`: its
  outcome is the host's (D1).
- **R11, the `onError` batch.** One per event, after the main batch's outcome is known: the items of
  every rule whose run failed, `error.phase` `'evaluate'`, and, if the main batch failed, of every
  rule with an effect in it, `'commit'` (D5), in load order. A rule whose `onError` item fails
  contributes nothing, and that is reported.
- **R12, reports.** A failed batch, a conflict and an `onError` run are fields of the engine's
  report (D4), not new members of `RuleStatus` or new kinds of trace entry, and `RuleResult` is
  unchanged.
- **R13, `init()`.** It runs `evaluateInit` for every active rule with an `onInit` item, against one
  `facts()`, and commits one batch; calling it again runs them again (Q52). Called while the engine
  runs, it is queued as an `emit` is.
- **R14, `load()` during a run.** A run in flight finishes with the set it started with; a queued
  event runs against the set current when it is dequeued (the design's § 2.6).
- **R15, E10.** A value among an effect's arguments, a function included, is handed to the sink as
  the run recorded it (finding 7). The README states it. [E10](../backlog.md#e10) stays unscheduled
  ([SR48](../standing-rules.md#sr48)).
- **R16, the filter's cost.** The README states that a filter's `when` runs per candidate rule per
  event, and gives no figure (finding 9, [SR28](../standing-rules.md#sr28)).

## 3. Design of 0.2.0

### 3.1 Where each part lives

All in the main entry point, `@zvenigora/ng-eval-rules`, as plain functions (Q39). New files under
`modules/eval-rules/src/lib/`: `rule-engine.ts` (the factory and the queue), `engine-batch.ts` (the
batch and its conflicts), `engine-report.ts` (the report's types), and their specs.
`compile-rule.ts` gains R8; `evaluate-rule.ts` gains an internal runner of a rule's `onError` items,
which binds `error`; neither changes what 0.1.1's functions return. The file names are proposals
until the steps write them.

### 3.2 The engine's options

`createRuleEngine(options)` returns a `RuleEngine`. Any key the options do not define throws, as
`compileRule`'s do. The names `functions` and `effects` declare are checked once, at creation, as
every compile would check them: the first that `compileRule` refuses throws a `TypeError` with its
message, so `load` never gives a problem of the options. The maintainer decided this on 2026-12-14,
as recommended, via the question card (M2 of step 2's review), and step 3 built it.

| Option | Type | Read |
| :--- | :--- | :--- |
| `facts` | `() => object` | Required: the facts port (Q46, R4) |
| `sink` | `(effects: readonly RuleEffect[]) => void` | Required: the commit port (D1) |
| `functions` | Implementations by name | Each name declared to `compileRule`, and each implementation handed to `evaluateRule` |
| `effects` | Declarations by name, each `{ key? }` | Handed to `compileRule` (R8) and read for conflicts (§ 3.7) |
| `statements`, `colonIdentifiers` | Booleans | Handed to `compileRule` |
| `maxDepth` | A positive integer, default 16 | The loop guard (R3) |
| `onConflict` | `'report'` or `'error'`, default `'report'` | § 3.7 |
| `onRun` | `(report) => void` | D4 |
| `onError` | `(error, info) => void` | § 3.6 |

Step 3 wrote `onRun`, `onError` and the report, step 4 `maxDepth`, and step 5 `onConflict`, whose
default, `'report'`, is the design's ([§ 2.5](design-session.md#25-rule-sets-and-workflows), Q49).

### 3.3 `load(rules)`

`rules` is an array of rule JSON (D3). Each is compiled with the engine's options. If any has a
problem, or two share an `id` (Q56), nothing loads: the call returns every problem, each path
prefixed by its rule's index, `[2].decisions[0].cases[1].if`, and a duplicate `id` is a problem of
its own code. Otherwise the set is replaced at once (R14). `load` throws for what is the caller's
code: `rules` not an array. An empty array clears the set; before the first `load` no rule runs.

### 3.4 `emit(name, payload?)`: one event, in order

`name` is a non-empty string, or `emit` throws (the caller's code). Then, if the engine is idle, it
runs the event and drains the queue; if not, it queues the event (R1, R2). Running one event:

1. The rules whose triggers match (R6), in load order. None: the event ends, and `onRun` hears of it
   with no rule.
2. `facts()`, once (R4). A throw, or facts `evaluateRule` refuses, ends the event: no rule runs, and
   the engine's `onError` hears of it, its phase named by step 3.
3. `evaluateRule` for each matching rule, with the facts, the event (R5) and the engine's functions.
4. The batch (R7), and its conflicts (§ 3.7).
5. The sink, once, with the batch, unless it is empty or the engine refused it (§ 3.7, D15). A
   throw, or a thenable (D1, R10), fails it: "failed, state unknown".
6. The `onError` batch (R11, § 3.6).
7. `onRun`, with the report (§ 3.9).

### 3.5 The queue and the loop guard

R1 to R3. Each queued event carries its depth and its chain. "Failures never halt the queue" (the
design's § 2.6): a failed rule, a failed batch and a refused event each end that event, and the next
one runs.

### 3.6 Failures

- **What `error` holds** in an `onError` item: an object with `phase`, `'evaluate'` or `'commit'`,
  and `message`, a string, and not the thrown value (D10). It is frozen. `message` is the thrown
  value's `message` when that is an object or a function whose `message` is a string, and the value
  as a string otherwise, or the fixed text "The thrown value could not be read as text." when
  reading either throws; this reading is Claude's, step 6's.
- **A rule's run fails** (`status: 'failed'`): its `onError` items run in the event's `onError`
  batch with `'evaluate'`, and the engine's `onError` is called with the run's `error` and an `info`
  naming the rule, the event and the phase.
- **The main batch fails** (the sink threw or returned a thenable, the outcome `'failed'`; or the
  engine refused it, as a conflict under `onConflict: 'error'` or a `key` that threw, the outcome
  `'refused'`, D15): D5, with `'commit'`; the engine's `onError` is called once for the batch.
- **The `onError` batch**: the sections of the rules whose run failed and, when the main batch
  failed or was refused, of the rules with an effect in it, in the set's order, a rule with no
  `onError` item contributing nothing (R11). A section's items run in order, with the event's facts
  and the event, and the filter does not run again; one that fails contributes no effect, and the
  engine's `onError` hears of it, phase `'onError'`, naming the rule (D18). The others' effects are
  checked and handed to the sink as the main batch is. An event that ends before its batch runs no
  section. These readings are Claude's, step 6's.
- **The `onError` batch fails**, or the engine refuses it: reported only (D5), to the engine's
  `onError`, phase `'onError'` (D18), and in the report's `onError` (D17); nothing further runs.
- **`init()`'s failures**: D7. No rule's `onError` section runs; the engine's `onError` is called
  with phase `'init'`, naming the rule for a failed run. The facts end an `init()` call, phase
  `'facts'`, as they end an event; this reading is Claude's, step 6's.
- **The loop guard**: R3, D11 to D13, phase `'loop'`.
- **A throw from `onRun` or `onError`**: D9.

The phases named here are the `info` phases; the list is documented as open, so a later release can
add one.

### 3.7 Conflicts

Two effects in one batch conflict when they have the same name, their declaration has a `key`, their
`key(args)` values are the same (`Object.is`), and their arguments differ: a different count, or an
element that is not `Object.is` to its partner (D8). A function with no `key` is never checked
(Q49). Under `onConflict: 'report'` both are committed, in order, and the report lists the conflict;
under `'error'` the batch is refused before the sink is called (D15), and D5 applies. A `key` that
throws: R9. Step 5 built it, with D14 to D16: the `key` of every effect whose declaration has one is
called once, in the batch's order, before the sink, and the first that throws ends the check (D16);
the report's `conflicts` holds one `RuleEngineConflict` for each name and key whose effects do not
all have equal arguments (D14); a batch the engine fails before the sink has the outcome `'refused'`
(D15). The engine reads each declaration's `key` once, as it is created, and keeps it.

### 3.8 `init()`

R13, D7 and D19. It runs `evaluateInit` for each active rule with an `onInit` item, in the set's
order, whatever its triggers, the filter included, against one `facts()`, and commits one batch,
checked as an event's is; with no such rule, `facts` is not called. Its rules read `event` as
`undefined`. It is a run of its own, with a report and an `info` that have no `event` (D19), and a
report whose `onError` holds no run. It is queued, and counted in a chain, as an `emit` is: the loop
guard's message names it "The init() call", and a chain link that is one has no `name`. These
readings are Claude's, step 6's.

### 3.9 The report

What `onRun` is handed, once per event and once per `init()` (D4): a value a host reads and does not
build, so a later release can add an optional field. Step 3 showed it at its gate
([SR12](../standing-rules.md#sr12)), and the maintainer chose `runs` as an array, as recommended,
via the question card, the alternative put being a record of results by id: `event`, the frozen
`{ name, payload }`; `runs`, `{ id, result }` for each rule that ran, in the set's order; `effects`,
the batch; `outcome`, `'none'`, `'committed'` or `'failed'`, an open list; and `error`, what ended
the event or failed its batch. Step 4 added the depth (D12); step 5 added the conflicts (D14) and
the outcome `'refused'` (D15); step 6 added the `onError` batch (D17), and `init()`'s report, which
has no `event` (D19).

### 3.10 The package

No new peer and no new entry point. Step 1 checks that the engine needs no `eval-core` name 0.16.2
lacks, so the peer stays `>=0.16.2 <0.17.0` (a prediction). The README gains the engine's sections
in step 7; the demo gains a page in step 8. P-1 in this phase: R6's "no engine method for a rule
with no triggers", R9, and every refusal of § 3.2 and § 3.4.

### 3.11 Out of scope, and where it goes

| Not in 0.2.0 | Goes to |
| :--- | :--- |
| `sequence`, `branch`, the `kind` registry, `run` exports, `labels.<ruleId>.<decision>`, async commit and cancellation | Phase 14 |
| The `/signals` value-change event source | Phase 15 |
| `await` in a calculation | Phase 16 |
| A logger, and the format's `log` flag (D4) | A later minor |
| `calc.` in an `onError` item (D6) | A later minor |
| A function value among an effect's arguments (R15) | [E10](../backlog.md#e10), unscheduled |
| Running a rule with no triggers through the engine (R6) | A later minor, when asked for |
| A cap on the events one `emit` runs: `maxDepth` bounds a chain's length, not a fan-out within it (step 4's review; no cap in 0.2.0, the maintainer on 2026-12-15, as recommended, via the question card) | A later minor, as an option unlimited by default |

### 3.12 What Phase 14 needs from 0.2.0's shapes

| Later need | What 0.2.0 must already be |
| :--- | :--- |
| An async sink, and `emit` awaited (D1) | A thenable refused today, so accepting one is additive |
| `sequence` commits between nodes | A batch per event, and a report whose fields a later release can add to (§ 3.9) |
| A node is `{ kind, id, … }` | `load` takes rule JSON (D3), which rejects an unknown field, `kind` among them |
| New failure phases | `info.phase` documented as open (§ 3.6) |
| `onConflict` gains a value | The option's values documented as open |

## 4. Work breakdown

One step per session and per commit ([SR2](../standing-rules.md#sr2),
[SR34](../standing-rules.md#sr34)); the gate after each ([SR8](../standing-rules.md#sr8)); the
`code-reviewer` before each commit that changes a file under `modules/` or `tools/`
([SR33](../standing-rules.md#sr33)), but for the files under `apps/demo` in step 8
([SR49](../standing-rules.md#sr49)). Behaviour is written test-first
([SR13](../standing-rules.md#sr13)), and every new check gets a probe, applied alone and read case
by case ([SR15](../standing-rules.md#sr15), [SR16](../standing-rules.md#sr16)). `eval-rules`' count
moves in steps 2 to 7, and `demo`'s in step 8; the other projects' counts do not move
([SR10](../standing-rules.md#sr10)). No step publishes a timing.

The `step` skill reads a plan's state from this table and from the last step with a recorded
**Outcome**: each step's section ends with that bullet, written in the step's own commit. Every
step's list holds this plan, the skill, and the lines that say which step is next, in `CLAUDE.md`,
`ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`. A step
that adds a line under the CHANGELOG's `[Unreleased]` names it in its Outcome
([SR11](../standing-rules.md#sr11)). A new export enters `src/export-list.spec.ts`' `UNDOCUMENTED`
until step 7.

| Step | Subject | Files | Ships in |
| :--- | :--- | :--- | :--- |
| 1 | The measurements pinned, the plan active | This plan, `docs/eval-rules/design-session.md`, the skill, `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | No package |
| 2 | `key(args)`, the factory and `load` | `compile-rule.ts` and its spec, `rule-engine.ts` and its spec (new), the barrel, `src/export-list.spec.ts`, `src/public-api.spec.ts`, the README's sentences R8 makes false, `CHANGELOG.md` | `eval-rules` 0.2.0 |
| 3 | `emit`: matching, the facts, the batch, the sink, the report | `rule-engine.ts`, `engine-report.ts` (new), their specs, the barrel and its specs, `CHANGELOG.md` | `eval-rules` 0.2.0 |
| 4 | The queue and the loop guard | `rule-engine.ts` and its spec, `CHANGELOG.md` | `eval-rules` 0.2.0 |
| 5 | Conflicts | `engine-batch.ts` (new) and its spec, `rule-engine.ts`, `CHANGELOG.md` | `eval-rules` 0.2.0 |
| 6 | Failures and `init()` | `evaluate-rule.ts` (the internal `onError` runner), `rule-engine.ts`, their specs, `engine-report.ts`, `CHANGELOG.md` | `eval-rules` 0.2.0 |
| 7 | The README | `modules/eval-rules/README.md`, `readme-examples.spec.ts`, `src/export-list.spec.ts` (`UNDOCUMENTED` emptied), `CHANGELOG.md`, `SECURITY.md` if a limit is copied there, `tools/published-links.txt` if a link into the repository is added | `eval-rules` 0.2.0 |
| 8 | The demo page | Under `apps/demo/src/app/features/rules/`: one page and its spec, `registry.ts` and the files Phase 18's step 8 changed to add a page | No package: the demo ships in none |
| 9 | The release commit | The previous release commit's list (`eval-rules` 0.1.1's, a65a5ef, and `eval-forms` 0.10.0's, 983cb33), adapted | The release, `eval-rules` 0.2.0 |
| 10 | The post-publish record | `docs/backlog.md` (the Publication status row), `docs/backlog-history.md`, `docs/release-history.md`, `ROADMAP.md`, `CLAUDE.md`, `docs/README.md`, this plan, `docs/backlog-in-flight.md` | No package |
| 11 | The retrospect | § 9 and § 10 of this plan, `docs/standing-rules.md` if a rule is promoted, the state lines | No package |

How each commit runs follows the 2026-11-25 agreements: steps 2 to 7 are exact patches Claude writes
and measures on the sandbox mirror, run by Claude Code with its probes and the `code-reviewer`; step
8 is pages and plumbing by Claude Code, which stops for the maintainer's reading
([SR49](../standing-rules.md#sr49)), then its Outcome by exact patch; steps 1's commit, 9, 10 and 11
go to Antigravity.

### Step 1 — The measurements pinned, the plan active

- Run [§ 1.3](#13-mechanism-questions-measured)'s script on the bundles the gate builds, on the
  maintainer's machine, alone, output into `m13-1a`; pin the script and its output by SHA-256 in the
  step's commit body ([SR47](../standing-rules.md#sr47)). M7's figures are recorded as varying and
  are not compared. Write into § 1.3 any row that differs from Revision 1's, and read § 2 against
  the rows: a decision a row now contradicts goes back to the maintainer, and is not adjusted in
  place.
- Check the peer: list the `eval-core` names `eval-rules`' source imports; § 3 needs none it does
  not already import (a prediction, § 3.10).
- Grep the register for entries that send work to Phase 13.
- Point `CLAUDE.md` and the skill at this plan as the active one; `ROADMAP.md`, `docs/README.md`,
  `docs/release-history.md` and `docs/backlog-in-flight.md` name step 1 done and step 2 next. Record
  the gate's baseline counts.

**Exit criteria**: every row of § 1.3 ran on the gate's bundles, and the output's first line names
its Node; no decision of § 2 is contradicted, or the step stopped; doc-links and release-tags are
green; the gate is green with every project's count unchanged.

**The wrong implementation** ([SR20](../standing-rules.md#sr20)): a row copied from Revision 1
without its script run on the gate's bundles.

- **Outcome** (2026-12-14, Revision 1). Every row of § 1.3 ran again in `m13-1a`, on the gate's
  bundles built at 4868bc9, under Node v26.4.0 (§ 1.3, "Step 1's run"): no row differs from
  Revision 1's, M7's figures apart, and no decision of § 2 is contradicted. `eval-rules`' source
  imports from `eval-core` `EvalContext`, `EvalMemberWrite`, `EvalState`, `EvalTraceItem`,
  `ParserOptions`, `call`, `compile`, `createDependencyTracker`, `defaultParserOptions`,
  `extractExpression`, `findUnsupportedStatement`, `parse` and `stateCallback`, and § 3 needs no
  name 0.1.1 does not already import, so the peer is expected to stay `>=0.16.2 <0.17.0`, a
  prediction step 9 checks again. No entry in the register sends work to this phase. `CLAUDE.md`,
  the skill, `ROADMAP.md`, `docs/README.md`, `docs/release-history.md` and
  `docs/backlog-in-flight.md` name this plan active, step 1 done and step 2 next, and `ROADMAP.md`'s
  table of phases gains Phase 13's row. The gate on the final tree, the counts steps 2 to 11 start
  from: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589, `eval-rules` 620, `demo` 33 and
  `eval-template` 1151, unchanged; doc-links 506 files, 4072 links, 29 published, 0 dangling;
  release-tags 62 rows, 72 tags, all annotated, 0 failing. Ships in no package.

### Step 2 — `key(args)`, the factory and `load`

R8 in `compileRule`; `createRuleEngine` and its options (§ 3.2), checked; `load` (§ 3.3). The
`RuleEngine` type holds `load` alone in this step: `emit` joins it in step 3, and `init` in step 6.

**Exit criteria**, each a failing assertion before the code: `compileRule` accepts a function `key`
and compiles the same rule as without it; a non-function `key` and any other key throw;
`createRuleEngine` throws for an unknown option, a missing `facts` or `sink`, and each option of the
wrong type; `load` of a set with a problem in its third rule returns it with the path `[2]…` and
loads nothing (the previous set still runs, once step 3 can show it); a duplicate `id` is a problem;
`load` of a non-array throws.

**Probes**: the `key` check removed; the index prefix removed; a partial load (the good rules kept).

- **Outcome** (2026-12-14, Revision 1). R8: `compileRule` accepts a declaration's `key` that is a
  function, or `undefined`, which is absent, and does not call it; a `key` of any other type throws
  a `TypeError`, and any other own key throws as before, its message now saying that a declaration
  is `{}` or `{ key }`. `CompileRuleOptions.effects` is typed with the new `RuleEffectDeclaration`.
  `createRuleEngine`, in the new `rule-engine.ts`, defines the options that loading reads, with the
  ports: `facts`, `sink`, `functions`, `effects`, `statements` and `colonIdentifiers`. Of § 3.2's
  others, `onRun` and `onError` join in step 3, `maxDepth` in step 4 and `onConflict` in step 5,
  each with the step that reads it, so the exit criterion's "each option of the wrong type" is read
  as each option this step defines; this reading is Claude's. `statements`, `colonIdentifiers` and
  `effects` go through `compileRule`'s own reader, whose throws pass through with its message, as
  `RuleRegistry`'s `compile` options do. The engine is frozen and holds `load` alone. `load`
  prefixes each problem's path with its rule's index, a rule's own problem at `[i]`, and gives a new
  code, `duplicate-id`, at `[i].id`, for a rule that compiled whose `id` an earlier rule that
  compiled has; a rule that did not compile is compared with none, a reading of Claude's. The
  README's table of problem codes gains its row, which widens step 2's Files line, and
  `compile-rule.spec.ts`' row that gives every code counts it as `rule-engine.spec.ts`' to give.
  That a failed `load` loads nothing has no witness yet: P3, a partial load, turned no row red, as
  predicted, and step 3's exit criteria now hold it. The README's Quick start says what a
  declaration takes; the CHANGELOG's `[Unreleased]` gains Added and Changed lines
  ([SR11](../standing-rules.md#sr11)); `src/export-list.spec.ts` allowlists the new exports under
  `pending-readme`, a reason this copy alone defines, until step 7. Probes P1 to P20, pinned in the
  pack `m13-2a`, each turned red the rows predicted for it, and every new row is red under at least
  one. The gate on the final tree: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589,
  `eval-rules` 638, `demo` 33 and `eval-template` 1151; doc-links 508 files, 4073 links, 29
  published, 0 dangling; release-tags 62 rows, 72 tags, all annotated, 0 failing. Ships in
  `eval-rules` 0.2.0.

### Step 3 — `emit`: matching, the facts, the batch, the sink, the report

§ 3.4's steps 1 to 5 and 7, R4 to R7, R10, and the report (§ 3.9). D9 is put at this step's gate.

**Exit criteria**: a rule runs for its trigger's event and not for another; a `match` on the payload
decides (finding 2); a rule with two matching triggers runs once; a rule with no triggers never
runs; `facts` is called once per event with a match, and not for one with none; every rule reads the
same frozen event; the batch is in load order; an empty batch does not call the sink; a sink that
throws gives "failed, state unknown" and the next `emit` runs; a sink that returns a thenable fails
its batch with D1's message, and its `then` is not called; `onRun` is called once per event; after
a `load` that returned problems, the set loaded before it still runs (step 2's P3).

**Probes**: facts read once per rule; the event rebuilt per rule; the batch in run order reversed;
the thenable awaited.

- **Outcome** (2026-12-14, Revision 1). D9 and the report's shape were put at the gate and decided
  as recommended (§ 2, § 3.9). `RuleEngine.emit(name, payload?)`, in `rule-engine.ts`: a rule runs
  for an event when it is active and a trigger names the event and has no `match` or one the payload
  matches, once however many match; `facts` is called once, and not for an event no rule runs for;
  each rule reads one frozen `{ name, payload }`; the batch, in the set's order, goes to the sink
  once, frozen, and not when empty; a sink that throws or returns a thenable, whose `then` is not
  called, fails it. The options gain `onRun` and `onError`, each an optional function. `onError`'s
  phases, named here as § 3.4 asked: `'match'`, a trigger's `match` that throws as it reads the
  payload; `'facts'`, a facts port that throws or gives facts that are not a plain object, or facts
  that throw as a filter's `match` reads them; both end the event, with nothing committed, the
  completed runs' effects included (**P-1**: the stricter reading; failing that rule alone and
  committing the rest is the alternative); `'evaluate'`, a failed run, naming the rule, whose
  failure leaves the others' effects in the batch; and `'commit'`, a failed batch. The engine's
  `onError` hears of a failed run and a failed batch from this step, which § 3.6 states, and the
  rules' own `onError` sections stay step 6's; `RuleEngineErrorInfo` therefore joins here, not in
  step 6 (§ 5); these readings are Claude's. A throw from `onRun` or `onError` is caught, and `emit`
  throws the first once the event is done (D9). The new `engine-report.ts` holds the report's types.
  M2: `createRuleEngine` checks the declared names once, through a new internal
  `declarationProblems` in `compile-rule.ts`, and throws a `TypeError` for the first `compileRule`
  refuses, so step 2's row whose `load` gave `invalid-declaration` at `[0].options.functions[0]` is
  now a row of the factory; the functions are witnessed by a run instead. M1 is in R8, M4 in step
  7's list, and M5 in `.claude/agents/code-reviewer.md`'s `eval-rules` item 3. `rule.ts`' JSDoc on
  `Rule`, which reaches the `.d.ts`, and a title of `compile-rule.spec.ts` said that nothing runs
  `triggers`: both now say that `evaluateRule` runs neither section, and the JSDoc that the engine
  reads `triggers` and nothing runs `onError` yet, which step 6 makes false; the README's table
  keeps 0.1.x's sentences until step 7. With `compile-rule.ts` and
  `.claude/agents/code-reviewer.md`, these widen step 3's Files line. Step 2's P3 now has its row:
  after a `load` that returned problems, the set loaded before it still runs. The CHANGELOG's
  `[Unreleased]` gains Added lines for `emit` and the report's types, and the factory's line gains
  the callbacks and M2's throw ([SR11](../standing-rules.md#sr11)); `src/export-list.spec.ts`
  allowlists the new types under `pending-readme`. The code-reviewer ran on `m13-3a` and stopped on
  `emit`'s JSDoc, which said that the effects of every completed run are the batch, false when a
  facts or `match` failure ends the event; `m13-3b` re-cut the patch with that sentence fixed, and
  its Minors and Notes folded: the report's `effects` and the `'evaluate'` phase in
  `engine-report.ts`, `Rule`'s JSDoc, `createRuleEngine`'s `@param`, the facts row's assertion of
  the completed run, a row for an engine with neither callback ([SR19](../standing-rules.md#sr19)),
  P-1 above, and the reviewer item's wording; a re-cut for Claude's own pre-flight miss gets no
  second review. Probes P1 to P30, pinned in the pack `m13-3b`, each turned red the rows predicted
  for it, and every new row is red under at least one. The gate on the final tree: `eval-core` 3583,
  `eval-signals` 478, `eval-forms` 589, `eval-rules` 661, `demo` 33 and `eval-template` 1151;
  doc-links 509 files, 4077 links, 29 published, 0 dangling; release-tags 62 rows, 72 tags, all
  annotated, 0 failing. Ships in `eval-rules` 0.2.0.

### Step 4 — The queue and the loop guard

R1 to R3, R14.

**Exit criteria**: an `emit` from the sink, from a host function and from `onRun` is queued and runs
after the current event, in order; the outermost `emit` returns only when the queue is empty; a
chain of effects that emits itself stops at `maxDepth` with phase `'loop'` and the chain's rule ids,
and the queue goes on; an idle `emit` starts at depth 0; a `load` from the sink applies to the next
event and not the current one.

**Probes**: depth not carried (the chain never stops before a bound of the test's own); the queue
run as a stack; the guard counting runs per rule.

- **Outcome** (2026-12-15, Revision 1). D11 to D13 were put at the gate and decided as recommended
  (§ 2). `emit` keeps a queue: an `emit` made while the engine runs an event, from the facts port, a
  payload a trigger's `match` reads, a host function, the sink, `onRun` or `onError`, queues its
  event one level deeper in that event's chain and returns. R1 names evaluation, the commit and the
  callbacks; the facts port and the payload are this step's reading, Claude's, as the engine is not
  idle then. An `emit` made while the engine is idle runs its event and then the queue, first in
  first out, each event to its end before the next, returns when the queue is empty, and then throws
  the first value a callback threw for any of its events (D9); a `finally` leaves the engine idle,
  with an empty queue, should `run` throw, which no row reaches. A re-entrant `emit` still throws
  its `TypeError` for a bad name, to its own caller. A queued event runs against the set current
  when it starts, and the running one against its own (R14). The option `maxDepth`, a positive
  integer, default 16, any other value a `TypeError` at creation, bounds a chain: an event whose
  chain of causes holds `maxDepth` events is not run, `onError` hears of it, phase `'loop'`, a new
  member of the open list, with `info.chain`, and `onRun` with its report (D11, D12); an `emit` made
  from either callback for it throws a `RangeError` and gets no report (D13). Every report holds
  `depth`. As the queue is first in first out, the depths in it never fall, so once an event is
  refused, every later event of that queue is refused too, each reported; the next `emit` made while
  the engine is idle starts again at depth 0. **The facts' second check**: re-reading the
  `evaluateRule` catch comment, as `m13-3a`'s review asked (note 4), found it already narrow at step
  3: the engine checks the facts, and `evaluateRule` checks them again for each rule, so facts whose
  prototype read throws, or answers otherwise, end the event there, phase `'facts'`, with no filter
  involved. The comment, `emit`'s JSDoc, the phase's in `engine-report.ts` and the CHANGELOG now say
  so, and a row witnesses it. The same check in 0.1.x's `evaluateRule` and `evaluateInit`, unnamed
  by their `@throws` and the README, is [A77](../backlog-retired.md#a77), opened by this commit and
  scheduled for step 6 by the maintainer, as recommended, via the question card. `engine-report.ts`
  (`depth`, `chain`, `'loop'`, which D12 put there), and `docs/backlog.md` and
  `docs/backlog-history.md` (A77, opened here by the maintainer's choice), widen this step's Files
  line; no export is added, `chain`'s element type being inline. The CHANGELOG's `[Unreleased]`
  gains an Added line for the queue and the loop guard, and the factory's, `emit`'s and the report
  types' lines gain `maxDepth`, the facts' second check, `depth`, `chain` and `'loop'`
  ([SR11](../standing-rules.md#sr11)). The code-reviewer ran on `m13-4a` and stopped on `onRun`'s
  JSDoc and the report's, which said that every event `emit` was given gets a report, false on D13's
  path, where the `emit` throws. `m13-4b` re-cut both with the review's suggested wording, "an
  `emit` that throws gets none", unmeasured, and stopped before its probes, by its prompt's rule: an
  idle `emit` that rethrows under D9 has reported its events. `m13-4c` re-cut the patch with both
  sentences saying that `onRun` is called once for each event the engine runs, and for each it does
  not run as its chain of causes holds `maxDepth` events, and that an event `emit` throws for,
  instead of queuing or running it, has no report; and with `emit`'s JSDoc, whose re-entrant `emit`
  "only" queued, naming D13's exception. The review's other findings are folded: D11's row in § 2
  carries the corrected reading, which the maintainer approved, the cards' wording being Claude's;
  the fan-out it measured, 131,071 events from one `emit` whose sink emits twice per event, at the
  default `maxDepth`, is recorded in § 3.11, § 7 and step 7's list, with no cap in 0.2.0, the
  maintainer's choice; and the Files widening is stated above. A re-cut for Claude's own pre-flight
  miss gets no second review. Probes P1 to P16, pinned in the pack `m13-4c`, each turned red the
  rows predicted for it, and every new row is red under at least one. The gate on the final tree:
  `eval-core` 3583, `eval-signals` 478, `eval-forms` 589, `eval-rules` 672, `demo` 33 and
  `eval-template` 1151; doc-links 509 files, 4089 links, 29 published, 0 dangling; release-tags 62
  rows, 72 tags, all annotated, 0 failing. Ships in `eval-rules` 0.2.0.

### Step 5 — Conflicts

§ 3.7, D8, R9.

**Exit criteria**: two `setValue` effects with the same key and different arguments are flagged and
both committed, in order; under `'error'` the batch fails and the sink is not called; equal-looking
objects conflict (D8); the same object does not; an effect with no `key` is never checked; a `key`
that throws fails the batch.

**Probes**: deep equality; comparing the first argument only; `key` read when absent.

- **Outcome** (2026-12-15, Revision 1). D14 to D16 were put at the gate and decided as recommended
  (§ 2). The new `engine-batch.ts` holds `checkBatch`, internal: before the sink, it calls the `key`
  of each effect of the batch whose declaration has one, once, with the effect's arguments, in the
  batch's order, an effect alone of its name included, and groups the effects by name and key
  (`Object.is`); a group whose arguments are not all equal, a different count or an element not
  `Object.is` to its partner, is a conflict, listed in the order of its first effect (D8, D14, D16).
  The first `key` that throws ends the check, and no conflict is listed (R9). `createRuleEngine`
  gains the option `onConflict`, `'report'` or `'error'`, default `'report'`, any other value a
  `TypeError` at creation. It reads each declaration's `key` once, as it is created: `compileRule`'s
  reader, which reads an own `key` once to check it, hands the engine what it read, through an
  internal, optional argument that `compileRule` and `RuleRegistry` do not pass, so the checks,
  their order and their messages stay `compileRule`'s; this reading is Claude's. Every report holds
  `conflicts`, frozen, each conflict and its `effects` too. A `key` that throws refuses the batch,
  and so does a conflict under `'error'`: the sink is not called, the outcome is the new
  `'refused'`, and `onError` hears of it, phase `'commit'`, with what the `key` threw or an `Error`
  naming the first conflict's effects; under `'report'` a batch with conflicts is handed to the
  sink. An `emit` made from a `key` is caused by the event (R1), and queues. `compile-rule.ts` (that
  argument), `engine-report.ts` (`conflicts`, `RuleEngineConflict`, `'refused'`),
  `rule-engine.spec.ts`, the barrel and `src/export-list.spec.ts`, which allowlists
  `RuleEngineConflict` under `pending-readme`, widen this step's Files line. The CHANGELOG's
  `[Unreleased]` gains an Added line for conflicts, and the factory's, `emit`'s, the queue's and the
  report types' lines gain `onConflict`, the refusal, an effect's `key` among the sources of a
  queued `emit`, `conflicts` and `'refused'` ([SR11](../standing-rules.md#sr11)). The code-reviewer
  ran on `m13-5a` and stopped on a shipped sentence a measured counterexample showed false: that
  pack's engine copied `effects`, reading every declaration and field first, so a throwing accessor
  replaced `compileRule`'s message, which the `@throws` JSDoc and the CHANGELOG say passes through;
  Claude's pre-flight miss. The fix, the reader handing over the keys, was decided as recommended,
  via the question card, and `m13-5b` re-cut the step with it and a row each for the accessor and
  for an inherited `key` (the review's Important 2); the review's Important 3, the check's quadratic
  cost, is recorded in § 7 and step 7, as is its Minor 5, `this` undefined in a `key`; its Minor 4
  corrected § 3.4 and § 3.7. Probes P1 to P20, pinned in the pack `m13-5b`, each turned red the rows
  predicted for it, and every new row is red under at least one. The gate on the final tree:
  `eval-core` 3583, `eval-signals` 478, `eval-forms` 589, `eval-rules` 695, `demo` 33 and
  `eval-template` 1151; doc-links 511 files, 4091 links, 29 published, 0 dangling; release-tags 62
  rows, 72 tags, all annotated, 0 failing. Ships in `eval-rules` 0.2.0.
### Step 6 — Failures and `init()`

§ 3.6, D5, D6, D7, R11, R13. D10 is put at this step's gate.

**Exit criteria**: a failed run's `onError` items run with `error.phase` `'evaluate'` and the right
`message`, in the event's `onError` batch after the main batch; a failed main batch runs the
`onError` items of every rule with an effect in it, with `'commit'`, and of no other; a failed
`onError` batch is reported and runs nothing further; `init()` commits one batch of every applicable
rule's `onInit` items; a failing `onInit` runs no `onError` section and calls the engine's `onError`
with `'init'`; a second `init()` runs them again.

**Probes**: `onError` items run in the main batch; every rule's `onError` run on a commit failure;
the rule's section run for a failing `onInit`.

**Also in this step**: [A76](../backlog-retired.md#a76), scheduled here by the maintainer on
2026-12-14, as
recommended, via the question card: the `invalid-declaration` messages for an effect's declaration
read "An effect", with a row for each and a CHANGELOG line. And `Rule`'s JSDoc in `rule.ts`, which
since step 3 says that nothing runs `onError` in this release, says what runs it. And
[A77](../backlog-retired.md#a77), opened by step 4 and scheduled here by the maintainer on
2026-12-15, as
recommended, via the question card: `evaluateRule`'s and `evaluateInit`'s `@throws` name what the
facts throw as their prototype is read, with a row for each; the README's sentence follows in step
7.

- **Outcome** (2026-12-16, Revision 1). D10 and D17 to D19 were put at the gate and decided as
  recommended (§ 2). After an event's batch, the engine runs its `onError` batch (R11, D5): the
  `onError` items of each rule whose run failed, which read `error.phase` as `'evaluate'`, and, when
  the batch failed or was refused, of each rule with an effect in it, which read `'commit'`, in the
  set's order, each through `evaluate-rule.ts`' new internal runner, `evaluateOnError`, which binds
  `error`, a frozen `{ phase, message }` (D10), runs the items in order with the event's facts and
  the event, and runs no filter. A section that fails contributes no effect, and `onError` hears of
  it, phase `'onError'` (D18); the others' effects are one batch, checked and handed to the sink by
  the code that commits the event's, and its failure or refusal is reported, phase `'onError'`, and
  runs nothing further. Every report holds `onError` (D17), a `RuleEngineErrorBatch`, whose runs are
  `RuleEngineErrorRun`s. `RuleEngine.init()` runs `evaluateInit` for each active rule with an
  `onInit` item against one `facts()`, commits one batch, and runs no `onError` section (D7): its
  failures are reported, phase `'init'`; it is queued and counted in a chain as an `emit` is; and
  its report and `info` have no `event`, which their types now make optional (D19). The readings §
  3.6 and § 3.8 mark as step 6's are Claude's, among them the `message` rule and that an event that
  ends before its batch runs no section; `new EvalContext(facts)` and its `push` were measured to
  call no trap of the facts, so an `onError` run reads them only in its fields.
  [A76](../backlog-retired.md#a76) is fixed: `compileRule`'s messages for an effect's declaration
  read "An effect", a row for each message; [A77](../backlog-retired.md#a77) is fixed:
  `evaluateRule`'s and `evaluateInit`'s `@throws` name what the facts throw as their prototype is
  read, a row for each function; each is retired. `Rule`'s JSDoc says what runs `onError`.
  `compile-rule.ts` and its spec, `rule.ts`, the barrel, `src/export-list.spec.ts`, which allowlists
  the new types under `pending-readme`, and the register's `docs/backlog.md`,
  `docs/backlog-retired.md` and `docs/backlog-history.md` widen this step's Files line. The
  CHANGELOG's `[Unreleased]` gains Added lines for the `onError` batch and for `init()` and Fixed
  lines for A76 and A77, and the report types' line gains `onError`, the new types, the phases
  `'onError'` and `'init'`, and the absent `event` ([SR11](../standing-rules.md#sr11)). The plan's
  named probes ran as P2 (every rule's section on a commit failure), P3 (a section for a failing
  `onInit`) and P31 (the `onError` batch not handed to the sink, for "in the main batch"). Probes P1
  to P33, pinned in the pack `m13-6a`, each turned red the rows predicted for it, and every new row
  is red under at least one. The gate on the final tree: `eval-core` 3583, `eval-signals` 478,
  `eval-forms` 589, `eval-rules` 731, `demo` 33 and `eval-template` 1151; doc-links 511 files, 4095
  links, 29 published, 0 dangling; release-tags 62 rows, 72 tags, all annotated, 0 failing. The
  code-reviewer ran on `m13-6a` and stopped on a shipped sentence step 6 made false, `emit`'s JSDoc
  "An empty batch ends the event, and `sink` is not called", false by the step's own row in which
  the event's batch is empty and the sink is handed its `onError` batch; and on `'evaluate'`'s and
  `Rule`'s "the rule's `onError` section runs" with no exception, false by the rows for an event
  that ends before its batch and for `init()`. Claude's pre-flight had read the new sentences, not
  the older ones the new flow contradicts. `m13-6b` re-cut the patch with those sentences scoped,
  the review's Warnings fixed (`'onError'`'s "Nothing further runs" and the `info`'s `rule`) and its
  Notes on the `RangeError` sentences and on A77's README sentence taken; its Note that two of the
  step's readings are not marked P-1 stays a Minor; the code is unchanged, and the probes of
  `m13-6a` stand. Ships in `eval-rules` 0.2.0.

### Step 7 — The README

The engine's section: the ports, `load`, `emit` and the queue, the loop guard, the batch and
conflicts, failures and `onError`, `init()`, the report, and the limits: R6, R15 (E10), R16, finding
2, D1's refusal of a thenable, and that `maxDepth` bounds a chain's length and not how many events
one `emit` runs (§ 3.11); that the cost of a batch's conflict check grows with the square of its
keyed effects (§ 7); that a `key` is called with `this` undefined. Every sentence has its claim →
witness row, and every `ts` block a case in `readme-examples.spec.ts`. The sentences of 0.1.x that
0.2.0 makes false: "nothing runs them in this release" for `triggers` and `onError`. And A77's
README sentence: what the facts throw as their prototype is read (step 6).

**Claim → witness** ([SR21](../standing-rules.md#sr21)). Each row is a sentence, or a paragraph, of
the README's new or changed text, and the rows that run it; a quoted title is a row of the file
named before it.

| README sentence | Witness |
| :--- | :--- |
| Intro: the engine holds a set, runs it for events, and hands the effects to the host | `readme-examples.spec.ts`, both engine cases |
| The options' list, `facts` and `sink` required, `maxDepth` 16 by default, `onConflict` `'report'` by default | `rule-engine.spec.ts`, "accepts every option it defines, and reads an own field whose value is undefined as absent", "compiles each rule with the engine's effects, statements and colonIdentifiers", "runs each rule with the engine's functions, each the implementation given", "stops a chain at 16 events by default, and an emit while idle starts a chain at depth 0", "flags two setValue effects with one key and different arguments, and commits both, in order" |
| What `createRuleEngine` throws; an `undefined` field absent; the engine frozen | `rule-engine.spec.ts`, "throws a TypeError for options that are not a plain object, naming the shape", "throws a TypeError for an own key it does not define, a symbol or a non-enumerable one included", "throws a TypeError for a facts or a sink that is absent or not a function", "throws a TypeError for an onRun or an onError that is present and not a function", "throws a TypeError for a maxDepth that is present and not a positive integer, naming it", "throws a TypeError for an onConflict that is present and not 'report' or 'error', naming it", "throws a TypeError for functions that are not a plain object, or that name an implementation by a symbol or hold one that is not a function", "throws a TypeError for the first name in functions or effects that compileRule refuses to declare, with its message (M2)", "throws what compileRule throws for statements, colonIdentifiers and effects, with its message", "returns a frozen engine whose members are load, emit and init, from facts and sink alone" |
| `load`: the set replaced, or nothing loaded and the set kept; the prefixed paths; `duplicate-id`; empty before the first `load`; an empty array; the `TypeError` | `rule-engine.spec.ts`, "loads a set whose rules compile, and returns ok and no problem", "loads an empty set", "returns a problem of the third rule with its path prefixed [2], and is not ok", "returns every rule's problems in the order of the set, a rule's own problem at its index", "gives duplicate-id at [i].id for each rule whose id an earlier rule that compiled has", "compares the id of a rule that compiled with those of the earlier rules that compiled, and no other id", "keeps running the set loaded before a load that returned problems", "runs no rule before the first load, and calls onRun with no run", "runs a queued event against the set current when it starts, and the running one against its own (R14)", "throws a TypeError for rules that are not an array, naming the shape" |
| `emit`: which rules run, once each, none with no `triggers`; `facts` once, or not at all; the frozen event | `rule-engine.spec.ts`, "runs a rule for its trigger's event and not for another", "lets a trigger's match on the payload decide, by 0.1.x's matcher (finding 2)", "runs a rule with two matching triggers once", "never runs a rule with no triggers, nor an inactive rule (R6)", "calls facts once for an event some rule runs for, and not for one none runs for (R4)", "hands every rule the same frozen event, { name, payload }, the payload by reference (R5, D2)" |
| The batch, its order, frozen, not handed when empty or refused; a sink that throws or returns a thenable; `onRun` last; the name's `TypeError` | `rule-engine.spec.ts`, "makes the batch of every completed run's effects, in the set's order, each rule's in its own (R7)", "does not call the sink for an empty batch, and reports the outcome none", "fails the batch when the sink throws: what it committed is unknown, and the next emit runs", "fails the batch when the sink returns a thenable, with D1's message, and does not call its then (R10)", "calls onRun once per event, with a frozen report of the event, the runs, the batch and the outcome", "throws a TypeError for a name that is not a string, or is empty, and runs nothing" |
| The engine performs no effect | Held by review: `rule-engine.ts` hands the batch to `sink` and calls nothing an effect names |
| The first `ts` block, and the sentence after it | `readme-examples.spec.ts`, "Events — emit: runs both rules for the payload the trigger matches, and tier alone for no payload" |
| The queue: what is caused by an event or an `init()` call, first in first out, each event to its end, the `onError` batch included; the set current when an event starts; a re-entrant bad name | `rule-engine.spec.ts`, "queues an emit from a host function, onError, the sink and onRun, runs each after the event, in order, and returns when the queue is empty (R1, R2)", "queues an emit from the facts port and from a payload a trigger's match reads, as caused by the event (R1)", "queues an emit made from an effect's key, one level deeper (R1)", "queues an emit made from an onError section's host function, one level deeper (R1)", "runs a queued event against the set current when it starts, and the running one against its own (R14)", "throws a TypeError to its own caller for a re-entrant emit's bad name, and queues nothing", "queues an init() made while the engine runs an event, one level deeper, and an emit made while it runs one (R13)" |
| The loop guard: the refused event, its report, the queue going on, the `RangeError` | `rule-engine.spec.ts`, "stops a chain at maxDepth, phase loop, with its events and their rules, and reports the refused event (R3, D11, D12)", "goes on past a refused event to the next one in the queue, and the next emit runs", "throws a RangeError from an emit made while onRun or onError is called for a refused event, and emit throws it once the queue is empty", "throws a RangeError from an init() made while a callback runs for a refused event, and from an emit made while one runs for a refused init()" |
| Conflicts: each `key` called once, `this` undefined, with the arguments, in order, until one throws; read once at creation | `rule-engine.spec.ts`, "calls each key with this undefined", "reads each declaration's key once, as the engine is created, and keeps what it read"; `engine-batch.spec.ts`, "calls each effect's key once, in the batch's order, with its arguments, an effect alone of its name included (D16)", "stops at the first key that throws: no later key is called, no conflict is listed, and a thrown undefined is kept (R9)" |
| What conflicts: same name and key, arguments not all equal by count or `Object.is`; equal-looking objects; no `key`, never checked | `engine-batch.spec.ts`, "compares every argument, not the first alone, and the count"; `rule-engine.spec.ts`, "flags equal-looking objects, and not the same object (D8)", "never checks an effect with no key, under either value of onConflict" |
| `'report'` and `'error'`; a throwing `key`; a refused batch's outcome, and its phase for each batch | `rule-engine.spec.ts`, "flags two setValue effects with one key and different arguments, and commits both, in order", "refuses the batch under onConflict 'error': the sink is not called, and onError hears of it, phase commit", "commits a batch with no conflict under onConflict 'error', and one whose keyed effects repeat the same arguments", "refuses the batch when a key throws, under either value of onConflict, and the next emit runs (R9)", "checks the onError batch's conflicts as the event's batch's, and refuses it under onConflict 'error', phase onError", "runs no onError section for a failed or refused batch, and calls onError with 'init', no rule (D7)" |
| The phases and what each ends or names | `rule-engine.spec.ts`, "ends the event, phase match, when a trigger's match throws as it reads the payload, before facts", "ends the event, phase facts, when the facts port throws or gives facts that are not a plain object", "ends the event, phase facts, when the facts throw as a filter's match reads them, and commits nothing", "ends the event, phase facts, when the facts throw as the engine checks them, or throw or are refused as a rule's run checks them again", "reports a failed run to onError, phase evaluate, naming the rule, and still commits the others' effects", "reports a failed onError batch to onError, phase onError, with no rule, and runs nothing further", "reports a section that fails to onError, phase onError, naming its rule, and commits the others' effects", "runs no onError section for a failing onInit run, and calls onError with 'init', naming the rule, and no event (D7)", "runs no onError section for a failed or refused batch, and calls onError with 'init', no rule (D7)", "stops an init() at maxDepth, phase loop, with no event, and names an init() in a chain by its rules alone" |
| The lists of phases and of outcomes are open | Held by review: `engine-report.ts`' JSDoc; no row can fail a promise about a later release |
| The `onError` batch: whose sections, which phase, the order, `error` and its `message`, no filter, a failing section, the batch checked and handed on, no section when the event ends before its batch | `rule-engine.spec.ts`, "runs a failed run's onError items after the batch, as a batch of their own, reading error.phase 'evaluate' and the message", "runs no filter for an onError section: the rule passed it for this event", "runs the onError items of every rule with an effect in a failed batch, reading 'commit' and the sink's message, and of no other", "runs them for a refused batch too, reading the refusal's message", "gives an onError item the message of %s the sink throws (D10)", "checks the onError batch's conflicts as the event's batch's, and refuses it under onConflict 'error', phase onError", "checks the onError batch and hands it to the sink as the event's: conflicts listed under 'report', and a key that throws or a thenable from the sink fails it", "runs no onError section for an event that ends before its batch" |
| The second `ts` block, and the sentences after it | `readme-examples.spec.ts`, "Failures: refuses the conflicting batch under onConflict 'error', and commits the onError sections' batch" |
| A throw from `onRun` or `onError` | `rule-engine.spec.ts`, "finishes the event when onRun or onError throws, then throws the first such value from emit (D9)", "throws, once the queue is empty, the first value onRun threw for any of its events (D9)" |
| `init()` | `rule-engine.spec.ts`, "commits one batch of the onInit items of every active rule that has one, whatever its triggers, against one facts()", "runs the onInit items again on a second call", "ends there with no rule to run: facts is not called, and onRun hears of it with no run", "ends the call, phase facts, when the facts port throws, gives facts that are not a plain object, or gives facts that throw as a filter's match reads them, and commits nothing", "finishes the call when onRun throws, then throws that value from init() (D9)", "queues an init() made while the engine runs an event, one level deeper, and an emit made while it runs one (R13)", and the two D7 rows above |
| The report: when it is handed, and its fields | `rule-engine.spec.ts`, "calls onRun once per event, with a frozen report of the event, the runs, the batch and the outcome", "stops a chain at 16 events by default, and an emit while idle starts a chain at depth 0", "lists no conflict for an event that ends before its batch, frozen", and the outcome and `onError` batch rows above |
| The format's table: `triggers`, `onInit` and `onError` | The `emit`, `init()` and `onError` batch rows above |
| Quick start: the engine calls `key` to find conflicts | The conflicts rows above |
| A77: what the facts throw as their prototype is read | `evaluate-rule.spec.ts`, "%s throws what the facts throw as their prototype is read, before any field runs (A77)" |
| Limits: `createRuleEngine` throws for `caseInsensitive` | `rule-engine.spec.ts`, "throws a TypeError for an own key it does not define, a symbol or a non-enumerable one included" |
| Limits: `emit` runs a rule only by its triggers; no engine method runs one without | `rule-engine.spec.ts`, "never runs a rule with no triggers, nor an inactive rule (R6)", "returns a frozen engine whose members are load, emit and init, from facts and sink alone", and the `init()` row above |
| Limits: a trigger's `match` needs a payload that is an object (finding 2) | `rule-engine.spec.ts`, "runs a rule by a trigger with a match, an empty one included, only for a payload that is an object, not an array or a function (finding 2)" |
| Limits: a filter runs on every event that selects its rule (R16) | `rule-engine.spec.ts`, "runs a chosen rule's filter, its when included, on every event that chooses it, and on no other (R16)" |
| Limits: the sink is synchronous (D1) | `rule-engine.spec.ts`, "fails the batch when the sink returns a thenable, with D1's message, and does not call its then (R10)" |
| Limits: an effect's arguments reach the sink as recorded (R15, E10) | `rule-engine.spec.ts`, "hands the sink each effect's arguments as the run recorded them: in a frozen array, an object by reference, and a function the rule made, which reads the facts' calc (R15)"; `evaluate-rule.spec.ts`, "pops its scope when the run ends: a function a field gave reads the facts' names after it (E10)" |
| Limits: `maxDepth` bounds a chain, not a fan-out; the figures at the default | `rule-engine.spec.ts`, "bounds the length of a chain, and not how many events one emit runs: two emits from each event run 2 ** maxDepth - 1 events, and 2 ** maxDepth are refused", at `maxDepth` 3; the default's figures are that formula at 16, which the sandbox ran (65,535 run, 65,536 refused), as step 4's review did |
| Limits: the conflict check grows with the square of the keyed effects | Held by review: `engine-batch.ts`' `checkBatch` looks through the groups found before each keyed effect; § 7's row; no timing is published |

- **Outcome** (2026-12-16, Revision 1). The README gains `## The engine — createRuleEngine`, before
  Limits: the options and what `createRuleEngine` throws, then `### Loading — load`,
  `### Events — emit`, `### The queue and the loop guard`, `### Conflicts`, `### Failures`,
  `### Initialization — init` and `### The report`, each export of the engine named in a code span,
  so `src/export-list.spec.ts`' `UNDOCUMENTED` is emptied and its `pending-readme` reason removed,
  as Phase 18's step 7 did for `eval-forms`. Two `ts` blocks, an event that runs two rules and one
  with no payload, and a batch refused for a conflict whose rules' `onError` sections commit, each
  have a case in `readme-examples.spec.ts`, whose block count moves with them. Limits gains the
  step's list: R6, finding 2, R16, D1's thenable, R15 with [E10](../backlog.md#e10), the fan-out
  `maxDepth` does not bound (§ 3.11), and the conflict check's square (§ 7); the `key`'s `this` is
  in Conflicts, and `caseInsensitive` joins the names' limit. The format's table says what reads
  `triggers` and runs `onError` and `onInit`, where 0.1.x's said that nothing runs the first two;
  the opening line names the engine; Quick start says that the engine calls a declaration's `key`;
  and the Evaluation paragraph names what the facts throw as their prototype is read,
  [A77](../backlog-retired.md#a77)'s README sentence, whose register row and entry say so. New rows
  of `rule-engine.spec.ts` witness the sentences no row ran: a trigger's `match`, an empty one
  included, against payloads that are not such objects; a filter's `when` on every event that
  chooses its rule; an effect's arguments as the sink is handed them; a fan-out of two emits from
  each event at `maxDepth` 3, 7 run and 8 refused; and a `key` called with `this` undefined.
  `rule-engine.spec.ts`, `docs/backlog.md` and `docs/backlog-retired.md` widen this step's Files
  line. The CHANGELOG's `[Unreleased]` gains a Changed line for the README, and A77's Fixed line
  names the README's sentence ([SR11](../standing-rules.md#sr11)). Every new row and case is red
  under at least one of the probes pinned in the pack `m13-7a`. The gate on the final tree:
  `eval-core` 3583, `eval-signals` 478, `eval-forms` 589, `eval-rules` 738, `demo` 33 and
  `eval-template` 1151; doc-links 511 files, 4101 links, 29 published, 0 dangling; release-tags 62
  rows, 72 tags, all annotated, 0 failing. Ships in `eval-rules` 0.2.0.
  The code-reviewer stopped `m13-7a` on two README sentences that rows already in the suite show
  false: Loading's "a repeated `id` being `duplicate-id`", where a rule that did not compile is
  compared with no `id`, and Conflicts' "`onError` hears of it, phase `'commit'`", where a refused
  `onError` batch is reported in the phase `'onError'` and an `init()` call's in `'init'`. The
  CHANGELOG's Conflicts line, written in step 5, said the same, and is scoped with them. Claude's
  pre-flight miss: the new sentences' witnesses were the event's batch's rows and the precise-titled
  `duplicate-id` row alone. The review's Minor 2 was taken (the queue names an `init()` call). Its
  Minor 1, that no row calls a declared function from a function the rule made after the run, is
  recorded: the claim is 0.1.x's, and the sandbox ran it (the function names the facts' own); its
  Minor 3, the Sibling packages' "all four", which predates the step, is left for a cross-package
  correction. This is the re-cut, `m13-7b`: prose only, the rows and probes of `m13-7a` unchanged.

### Step 8 — The demo page

One page under `features/rules/`: a set of two rules, an `emit` from a form field, the sink applying
the effects, and the report shown. Claude Code writes it and stops for the maintainer's reading
([SR49](../standing-rules.md#sr49)).

- **Outcome** (2026-12-18). Two commits. **8a**, 7030d2a (pack `m13-8a`): the page
  `features/rules/engine`, "Events and the sink", its example `engine.example.ts`, one registry
  entry, after the testing page's, and its smoke case. It creates an engine with `createRuleEngine`,
  with the effects of the README's first engine block, `setField` keyed by its first argument and
  `notify`, and loads that block's two rules, `tier` and `vip`. It emits `order-changed` once as it
  opens, and again on each edit of the total, a number input, or of the source, a select of
  `checkout` and `store`, with `{ source }` as the payload and the order's `id` and `total` as the
  facts. The sink applies the batch: `setField` writes a field, and `notify` adds its arguments as
  JSON. The page shows the fields, the notifications, and the last report's `depth`, the `id` of
  each rule that ran, its `outcome` and its `effects`, and links the README's `### Events — emit`.
  The maintainer chose the page's shape before it was written, on 2026-12-17, each as recommended,
  via the question card, whose wording was Claude's: the data box holds the order,
  `{ "id": 7, "total": 600, "source": "checkout" }`, and the rules are fixed in the code, where the
  alternative was the rules as JSON, with `load`'s problems; both fields emit, where it was the
  total alone; and the page shows the last report, where it was every report. The values the page
  shows were measured on the built bundles first: as it opens, `tier: gold` and
  `["vip",7,"checkout"]`, both rules run and the batch committed; after the total changes to 300,
  `tier: standard`; once the source is `store`, `tier` alone runs. No other plumbing: `eval-rules`
  was already in the demo's lint boundary, footer and assets. The maintainer read the page before
  the commit (its pack's `reading.md`). Jest 30 prints no case lines when `AI_AGENT` or `CLAUDECODE`
  is set, as Claude Code sets both: the spec's run and the gate cleared them, which changes Jest's
  output alone. The gate on 8a's tree: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589,
  `eval-rules` 738, `demo` 34 and `eval-template` 1151; doc-links 513 files, 4101 links, 29
  published, 0 dangling; release-tags 62 rows, 72 tags, all annotated, 0 failing. **8b**, this
  commit: the Outcome and the progress sweep, and two register notes the maintainer chose, on
  2026-12-18, as recommended, via the question card, to carry with it:
  [F37](../backlog-retired.md#f37)
  gains the survey-rule page's timeout in step 7's first gate, a third demo case, and
  [F16](../backlog.md#f16) the Dependabot alerts open after its fix of 2026-12-16. `docs/backlog.md`
  widens this step's Files line. No register entry was opened or fixed. Ships in no package.

### Step 9 — The release commit

As [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing) and Phase 18's step 9.
`eval-rules` 0.2.0 is a minor of a 0.x package: its CHANGELOG names each published behaviour that
changed, R8's and the two "run by nothing" sentences.

- **Outcome** (2026-12-18, Revision 1). One commit (pack `m13-9a`): Claude's exact patch, applied,
  gated and committed by Claude Code (Opus), which ran the `code-reviewer` once, alone, after the
  green gate; no code changes. Before the push, Antigravity amended it (pack `m13-9a2`), with no
  second review: the date, since the publish falls after 19:00 Toronto on 2026-12-18, and the
  review's Minors 1 and 3. Minors 2 and 4 are step 10's to record. [§ 4](#4-work-breakdown)'s
  paragraph gave this step to Antigravity; its change under `modules/` puts it under
  [SR33](../standing-rules.md#sr33), as Phase 18's step 9 was. `package.json`'s version is 0.2.0,
  and the CHANGELOG's `[Unreleased]` moves under `[0.2.0] - 2026-12-19`, npm's UTC date for a
  publish before 2026-12-20 00:00 UTC; step 10 corrects it if npm's differs. Its summary states what
  the built `.d.ts` shows against 0.1.1's, with comments removed (the pack's `dts.txt`, from the
  gate's build and npm's 0.1.1 tarball): no declaration or member of 0.1.1's is removed, the one
  that changes is `CompileRuleOptions.effects`, widened to `RuleEffectDeclaration`s (R8), and the
  declarations added are [§ 5](#5-public-api-surface-added)'s. Its Changed and Fixed name the
  published behaviours this step's text names, R8's `key` and the format table's "run by nothing"
  sentences, with [A76](../backlog-retired.md#a76)'s messages; A77's bullet names an active rule, as
  the README's sentence does (Minor 1). The README's Sibling packages adds `eval-template`, by a
  link `tools/published-links.txt` already holds, and names the packages' sources count-free
  ([SR52](../standing-rules.md#sr52)). Grepped for "npm", "published" and "0.0.0", it holds no
  publication sentence false at 0.2.0: the one hit is the `## Install` command, and the demo-site
  link was already there. Of the previous release commits' lists, `SECURITY.md`, `CONTRIBUTING.md`
  and the root `README.md` and `CHANGELOG.md` are unchanged: none holds a sentence 0.2.0 makes
  false. A76 and [A77](../backlog-retired.md#a77), fixed by step 6, read released in 0.2.0, pending
  publish. `CLAUDE.md` says 0.2.0 is released, pending publish, and its "Published at" is step 10's.
  The progress lines and the register history's *Unreleased* row say released, pending publish, and
  `docs/release-history.md` lists the phase under what shipped. Steps 9 to 11's section is split
  into one per step, so that each ends with its own Outcome. No register entry opened or fixed. Gate
  on the commit: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589, `eval-rules` 738, `demo` 34
  and `eval-template` 1151; doc-links 513 files, 4118 links, 29 published, 0 dangling; release-tags
  62 rows, 72 tags, all annotated, 0 failing. What the review finds is step 10's to record.

### Step 10 — The post-publish record

As Phase 18's step 10: after the publish and the annotated `eval-rules@0.2.0` tag, the Publication
status row, first, with its tag, the tag paragraph's counts, the register history's *Unreleased* row
made the release's, A76's and A77's entries dated, `CLAUDE.md`'s "Published at", and the progress
sweep. Then the maintainer starts the `Pages` workflow from `master` and reads the footer after a
reload that bypasses the cache ([F38](../backlog-retired.md#f38)).

- **Outcome** (2026-12-18, Revision 1). One commit (pack `m13-10a`): Claude's exact patch, applied,
  gated and committed by Antigravity; docs only, no review. The release: 19926d7 pushed;
  `eval-rules` 0.2.0 published from the `dist/` of `m13-9a2`'s gate, at 2026-12-19 01:19 UTC by npm,
  so the CHANGELOG's date holds; `latest` is 0.2.0 and access public; the annotated tag
  `eval-rules@0.2.0` is on 19926d7 and on the remote. The published tarball's files are those of a
  build of 19926d7 in the reviewing chat's sandbox, file for file, after line ends. The Publication
  status row is first, with its tag; the tag paragraph counts it; the register history's
  *Unreleased* row is 0.2.0's, with a new empty one; [A76](../backlog-retired.md#a76)'s and
  [A77](../backlog-retired.md#a77)'s index rows and entries read fixed 2026-12-16, published
  2026-12-19, tagged at 19926d7. `CLAUDE.md`'s "Published at" is 0.2.0, and its package line names
  `createRuleEngine`. Step 9's review found four Minors: 1 and 3 were folded into 19926d7 by the
  amend; 2, that `emit`'s JSDoc puts the first value `onRun` or `onError` threw under a
  `@throws TypeError` tag, while the code rethrows that value as it is (read from the code, not
  measured; in the `.d.ts` since steps 4 and 6; `init()`'s JSDoc uses an untyped `@throws`), is left
  for a later release, for step 11 to record in § 9; 4, `CLAUDE.md`'s package line, is done here,
  and `package.json`'s `description`, which does not name the engine, is not false and stays. No
  register entry opened or fixed. Gate on the commit: `eval-core` 3583, `eval-signals` 478,
  `eval-forms` 589, `eval-rules` 738, `demo` 34 and `eval-template` 1151; doc-links 513 files, 4123
  links, 29 published, 0 dangling; release-tags 63 rows, 73 tags, all annotated, 0 failing. The
  `Pages` deploy from `master` and the footer read follow this commit; step 11 records them.

### Step 11 — The retrospect

[§ 9](#9-contract-after-this-lands) and [§ 10](#10-retrospect), one retrospect for the phase
([SR7](../standing-rules.md#sr7)), and the state lines, as Phase 18's step 11.

- **Outcome** (2026-12-18, Revision 1). One commit (pack `m13-11a`): Claude's exact patch, applied,
  gated and committed by Antigravity; docs only, no review. After step 10's push the maintainer
  started the `Pages` workflow from `master` and read the footer: "Built from commit 38052dc", with
  `eval-core` 0.16.3, `eval-signals` 0.9.0, `eval-forms` 0.10.0, `eval-rules` 0.2.0 and
  `eval-template` 0.1.0. [§ 9](#9-contract-after-this-lands) is the contract after 0.2.0, and
  [§ 10](#10-retrospect) the retrospect. At this boundary the maintainer chose the backlog batch,
  [F37](../backlog-retired.md#f37) and [F38](../backlog-retired.md#f38), each the demo's, and
  promoted no
  rule, each
  as recommended, via the question card, whose wording was Claude's ([§ 10.5](#105-rules-weighed)).
  `CLAUDE.md`, the skill and `docs/README.md` name no active plan; `ROADMAP.md`, `docs/README.md`
  and `docs/release-history.md` list Phase 13 as complete; `docs/backlog-in-flight.md` records the
  batch; and F37's and F38's index rows and entries name it, which widens this step's Files line
  with `docs/backlog.md`. No register entry opened or fixed. Gate on the commit: `eval-core` 3583,
  `eval-signals` 478, `eval-forms` 589, `eval-rules` 738, `demo` 34 and `eval-template` 1151;
  doc-links 513 files, 4181 links, 29 published, 0 dangling; release-tags 63 rows, 73 tags, all
  annotated, 0 failing.

## 5. Public API surface added

All from `@zvenigora/ng-eval-rules`. Names are proposals until the steps write them; from 0.2.0
their shapes are bound ([SR12](../standing-rules.md#sr12)).

| Symbol | Kind | Step |
| :--- | :--- | :--- |
| `createRuleEngine`, `RuleEngine`, `RuleEngineOptions`, `RuleEffectDeclaration`, `RuleEngineLoadResult` | Function and types | 2 |
| `RuleEngineReport`, `RuleEngineEvent`, `RuleEngineRun`, `RuleEngineOutcome`, `RuleEngineErrorInfo`, `RuleEngineErrorPhase` | Types | 3 |
| `RuleEngineConflict` | Type | 5 |
| `RuleEngine.init`, `RuleEngineErrorBatch`, `RuleEngineErrorRun` | Method and types | 6 |

`CompileRuleOptions.effects` widens from `Record<string, never>` declarations to
`RuleEffectDeclaration`s (R8, finding 8). From step 6, `RuleEngineReport.event` and
`RuleEngineErrorInfo.event` are optional, absent for an `init()` call (D19).

## 6. Verification gates

The gate of [SR8](../standing-rules.md#sr8), unfiltered, after every step, over every project. A
green `test` is not a type-check ([SR9](../standing-rules.md#sr9)).

## 7. Risks

| Risk | What goes red |
| :--- | :--- |
| A re-entrant `emit` evaluates inside another event's run | Step 4's queue rows |
| A chain that never ends | Step 4's loop-guard row, with the test's own bound |
| A rule sees another rule's effects | Step 3's one-snapshot row (`facts` called once) |
| A conflict check that compares by value | Step 5's equal-looking-objects row |
| A commit failure runs the wrong rules' `onError` | Step 6's "of no other" row |
| A thenable from the sink treated as done | Step 3's thenable row |
| A fan-out of `emit`s within `maxDepth` runs a great many events from one `emit` (step 4's review measured 131,071 for two emits per event, at the default) | Nothing in the gate: no cap in 0.2.0 (§ 3.11); step 7's README states the limit |
| A batch of many keyed effects makes the conflict check slow: it compares each with every group of its name before it, so its cost grows with the square of their number (step 5's review measured 2.9 s for 40,000 on a copy of the loop) | Nothing in the gate: recorded, not fixed (the maintainer, 2026-12-15, as recommended, via the question card); step 7's README states the limit, and a later release can make the check linear without changing the contract |
| A shape published in 0.2.0 cannot carry what Phase 14 needs | Nothing in the gate. Held by § 3.12, read at step 1's gate and in step 7 |
| A shipped sentence wider than its witnesses | Held by review, [SR45](../standing-rules.md#sr45) |

## 8. Questions

No question is open. D9 was decided at step 3's gate, D11 to D13 at step 4's, D14 to D16 at step
5's, and D10 and D17 to D19 at step 6's, each as recommended, via the question card, and are in
[§ 2](#2-decisions--recorded-not-reopened).

## 9. Contract after this lands

Written by step 11, from the code at `19926d7`, which the tag `eval-rules@0.2.0` names. It is what
Phase 14 starts from, and what a release of `eval-rules` keeps.

**What there is.** `@zvenigora/ng-eval-rules` 0.2.0 on npm, published 2026-12-19, whose peers are
`@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and `acorn-walk` `^8.3.0`, as 0.1.1's; the names of
[§ 5](#5-public-api-surface-added), whose shapes are bound from 0.2.0
([SR12](../standing-rules.md#sr12)), with no declaration or member of 0.1.1's removed and one
widened, `CompileRuleOptions.effects` (step 9); its README's section on the engine, whose `ts`
blocks each have a case in `readme-examples.spec.ts` (step 7); and the demo's page "Events and the
sink", under `features/rules/`, on the site since its deploy from `38052dc` (steps 8 and 11).

**What Phase 14 starts from**, and cannot change, is
[§ 3.12](#312-what-phase-14-needs-from-020s-shapes)'s table. A refusal of 0.2.0 can be lifted by a
later minor, and an acceptance cannot be withdrawn: [§ 10.2](#102-p-1-counted) lists the refusals,
and the one a later need already asks to lift: the thenable from the sink, for Phase 14's async
commit.

**A release of `eval-rules`** follows [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing).
Its `eval-core` peer stops below 0.17.0, as the other downstream packages' do, so an `eval-core`
0.17.0 releases it in the same commit, with its range raised ([SR42](../standing-rules.md#sr42)).

**Left open.** This phase opened two entries, [A76](../backlog-retired.md#a76), by a commit of its
own, and [A77](../backlog-retired.md#a77), by step 4, and step 6 fixed both; it leaves none open of
its own. Step 8's second commit added to [F37](../backlog-retired.md#f37) a third case, from step
7's first
gate, and to [F16](../backlog.md#f16) the Dependabot alerts open after F16's fix of 2026-12-16; both
stay open, and F37 is in the batch (§ 10.5). The reviews' Minors recorded and not fixed are in the
Outcomes. Two reach the package: step 9's Minor 2, that `emit`'s JSDoc puts the first value `onRun`
or `onError` threw under a `@throws TypeError` tag while the code rethrows the value as it is, read
from the code and not measured, in the `.d.ts` since steps 4 and 6, left for a later release; and
step 7's Minor 1, that no row calls a declared function from a function the rule made after the run.
The README states two costs 0.2.0 does not bound, each in [§ 7](#7-risks): the events one `emit`
runs, as `maxDepth` bounds a chain's length and not a fan-out within it, and the conflict check,
whose cost grows with the square of a batch's keyed effects.

## 10. Retrospect

Written in step 11, 2026-12-18 ([SR7](../standing-rules.md#sr7)). Like Phase 18's, it keeps what a
later plan can reuse; each step's Outcome in § 4 says what that step did.

### 10.1 What landed

`@zvenigora/ng-eval-rules` 0.2.0, published 2026-12-19 and tagged at `19926d7`, in ten steps and 11
commits from 2026-12-14 to 2026-12-18, and this record; Revision 1 was a commit of its own,
`4868bc9`, on 2026-12-13. Beside the plan ran two commits of their own: `e625c3b`, which opened
[A76](../backlog-retired.md#a76), and `c55e9dc`, [F16](../backlog.md#f16)'s overrides of `vite` and
`semver`.

| Step | Commits | Trailer | `eval-rules` cases |
| :--- | :--- | :--- | ---: |
| 1 | `b0d1134` | Claude Opus 5.5 and Gemini 4 Neon | 620 |
| 2 | 13-2a, `03a3857` | Claude Opus 5.5 | 638 |
| 3 | 13-3b, `5cae614`, the re-cut of 13-3a | Claude Opus 5.5 | 661 |
| 4 | 13-4c, `0f65cb1`, the re-cut of 13-4a and 13-4b | Claude Opus 5.5 | 672 |
| 5 | 13-5b, `9c681b5`, the re-cut of 13-5a | Claude Opus 5.5 | 695 |
| 6 | 13-6b, `d82e6b4`, the re-cut of 13-6a | Claude Opus 5.5 and Gemini 4 Neon | 731 |
| 7 | 13-7b, `98d6fe9`, the re-cut of 13-7a | Claude Opus 5.5 | 738 |
| 8 | 8a, `7030d2a`, and 8b, `583159f` | Claude Opus 5.5, with Gemini 4 Neon for 8b | 738; `demo` 33 → 34 |
| 9 | 13-9a, `19926d7`, amended by 13-9a2 | Claude Opus 5.5 and Gemini 4 Neon | 738 |
| 10 | 13-10a, `38052dc` | Claude Opus 5.5 and Gemini 4 Neon | 738 |
| 11 | This commit | This commit's | 738 |

The other libraries' counts moved in no step ([SR10](../standing-rules.md#sr10)): `eval-core` 3583,
`eval-signals` 478, `eval-forms` 589 and `eval-template` 1151 from step 1 to this commit, and
`demo`'s moved in step 8 alone. No commit of the phase changed a file under `modules/` outside
`modules/eval-rules`, or under `tools/`. The register's live entries went from 34 to 36 and back to
34: a commit of its own opened [A76](../backlog-retired.md#a76), step 4 opened
[A77](../backlog-retired.md#a77), and step 6 fixed both.

### 10.2 P-1, counted

[§ 0](#0-rules-the-plan-adds)'s rule, which is [SR51](../standing-rules.md#sr51), is marked in
[§ 2](#2-decisions--recorded-not-reopened) at D1, by its link, at D4 and D10, and at the readings R6
and R9; [§ 3.10](#310-the-package) marks every refusal of § 3.2 and § 3.4 with them; and step 3's
Outcome marks one reading of its own. Step 6's review noted two of that step's readings not marked,
a Minor left as it is. The refusals 0.2.0 ships:

| # | What 0.2.0 refuses | Decided | Asked to lift by |
| ---: | :--- | :--- | :--- |
| 1 | A sink that returns a thenable: its `then` is not called, and the batch fails, the outcome `'failed'` | D1, R10 | Phase 14's async commit ([§ 3.12](#312-what-phase-14-needs-from-020s-shapes)) |
| 2 | `calc.` in an `onError` item, refused at compile, as in 0.1.x | D6 | — |
| 3 | A rule with no `triggers`, which the engine never runs; `evaluateRule` runs it | R6 | — |
| 4 | A batch in which an effect's `key` throws, refused with nothing committed, the outcome `'refused'` | R9, D15 | — |
| 5 | An event whose facts, or a trigger's `match` reading the payload, throw, which ends with nothing committed, the completed runs' effects included | Step 3, P-1 | — |
| 6 | An `emit` made from `onRun` or `onError` for an event the loop guard refused, which throws a `RangeError` | D13 | — |
| 7 | The thrown value in an `onError` item's `error`, which holds `phase` and `message` alone | D10 | — |
| 8 | An option `createRuleEngine` does not define, or one of the wrong type, and an event name that is not a non-empty string, each of which throws | § 3.2, § 3.4 | — |

One is already asked to lift, row 1, by Phase 14 (§ 9). Rows 2 and 3 are in
[§ 3.11](#311-out-of-scope-and-where-it-goes)'s table, for a later minor, as are the format's `log`
flag and a logger, which 0.2.0 does not have (D4), and a cap on the events one `emit` runs, which is
not a refusal; of row 7, D10 says that a later minor can add `cause`.

### 10.3 How the commits ran

**Five of the seven code reviews stopped a commit, each on a sentence Claude's patch shipped.**
Under the agreements of 2026-11-25 (§ 10.5) a review stops on a Critical or on a shipped sentence a
measured counterexample shows false, and these five were the second kind: `m13-3a`'s, on `emit`'s
JSDoc, whose batch held the effects of every completed run, false when a failure of the facts or of
a `match` ends the event; `m13-4a`'s, on `onRun`'s JSDoc and the report's, which gave every event
`emit` was given a report, false on D13's path; `m13-5a`'s, on the `@throws` and the CHANGELOG line
that say `compileRule`'s message passes through, which that pack's copy of `effects` replaced by a
throwing accessor's; `m13-6a`'s, on `emit`'s "An empty batch ends the event, and `sink` is not
called", shipped by step 3, which the step's `onError` batch made false, and on "the rule's
`onError` section runs", with no exception for an event that ends before its batch or for `init()`;
and `m13-7a`'s, on two README sentences, Loading's `duplicate-id` and Conflicts' phase `'commit'`,
which rows already in the suite showed false. Each was Claude's pre-flight miss, so each re-cut,
`m13-3b`, `m13-4c`, `m13-5b`, `m13-6b` and `m13-7b`, was not a fix round and had no second review
(agreement 1): `m13-5b` changed the code, with the fix the maintainer chose, and added rows,
`m13-3b` added rows, and the others changed prose alone. The reviews of step 2 and of the release
commit did not stop, and the release commit's Minors 1 and 3 were folded by an amend, `m13-9a2`. The
rule those five sentences broke is [SR45](../standing-rules.md#sr45).

**The commits were split by what they needed.** Of the 13 commits from `b0d1134` to `38052dc`, seven
name Antigravity's Gemini 4 Neon in their message. Every one was Claude's exact patch, written and
measured in the reviewing chat's sandbox and applied through the index with the tree compared.
Claude Code on Opus ran each pack that needed a new spec case, a probe sweep on the maintainer's
tree or the `code-reviewer`: steps 2 to 5 and the first packs of steps 6 and 7, the release commit,
and step 8's page, which the maintainer read before it was committed
([SR49](../standing-rules.md#sr49)). Antigravity applied the others: step 1's run and commit, A76's
docs commit, the prose re-cuts of steps 6 and 7, F16's overrides, step 8's second commit, the
release commit's amend and step 10; `98d6fe9`, step 7's re-cut, does not name it in its message. A
mirror in the sandbox ran whole spec files against the built bundles and gave each probe's red set
before the maintainer's machine ran it.

### 10.4 Predictions that missed, and process traps

- **A new flow makes older sentences false.** Step 6's pre-flight read the sentences the step added,
  and not one step 3 had shipped about the same flow, which the `onError` batch made false. Step 7's
  README sentences were checked against the rows of the event's own batch alone, while a refused
  `onError` batch is reported in the phase `'onError'` and an `init()` call's in `'init'`, and
  against the `duplicate-id` row alone, while a rule that did not compile is compared with no `id`
  (§ 10.3).
- **A copy reads what the reader refuses unread.** `m13-5a`'s engine copied every declaration and
  field before `compileRule`'s reader ran, so a throwing accessor replaced the reader's message; the
  fix has the reader hand the engine each `key` it read, once.
- **A review's suggested wording is a claim too.** `m13-4b` re-cut step 4's two sentences with the
  wording the review gave, "an `emit` that throws gets none", unmeasured, and stopped before its
  probes by its prompt's rule: an idle `emit` that rethrows under D9 has reported its events.
  `m13-4c` wrote the reading the rows hold. The question card for D11 carried both readings in turn,
  each Claude's slip, and the maintainer approved the corrected reading (§ 2).
- **A wrong implementation the plan named turned no row red.** Step 2's P3, a partial load, turned
  none, as predicted, and step 3's exit criteria took the witness: after a `load` that returned
  problems, the set loaded before it still runs.
- **Probe predictions** ([SR16](../standing-rules.md#sr16)), written before each run from the
  mirror: every probe on the maintainer's machine turned red the rows predicted for it (each
  Outcome).
- **Jest 30 prints no case lines when `AI_AGENT` or `CLAUDECODE` is set**, as Claude Code sets both:
  step 8's spec run and gate cleared them, which changes Jest's output alone.
- **Git Bash rewrites the `/c` of `cmd /c` as a path**: the release commit's gate ran through
  `cmd //c`.
- **A publish after 19:00 Toronto takes the next day's date on npm.** The release commit was amended
  before its push to date the CHANGELOG 2026-12-19, npm's UTC date, and the publish held it (steps 9
  and 10).
- **A third demo case timed out once** in a full gate, step 7's first, and passed on the next run,
  alone, with no edit: [F37](../backlog-retired.md#f37)'s third row, which made scheduling it the
  maintainer's choice at this boundary (§ 10.5).
- **What npm holds is the maintainer's checkout**, as in Phases 12, 17 and 18: the tarball's files
  equal Claude's build of `19926d7` after line ends (step 10).

What held: step 1's run of § 1.3 on the maintainer's machine changed no row, and the peer stayed
`>=0.16.2 <0.17.0`, as step 1 predicted; the built `.d.ts` against 0.1.1's removed no declaration or
member (step 9); and the footer after the deploy from `38052dc` showed `eval-rules` 0.2.0 (step 11's
Outcome).

### 10.5 Rules weighed

Each rule of § 0, the rule the reviews applied, and the agreements of § 10.3 were weighed against
the steps they governed. The rule texts are in `docs/standing-rules.md`, each with its *Origin* and
*Red*.

| Candidate | Decision | Reason | *Origin* in this plan |
| :--- | :--- | :--- | :--- |
| P-1, where the design leaves a reading open, the release ships the stricter one | **Stands as [SR51](../standing-rules.md#sr51)**, unchanged | Marked where § 2, § 3.10 and step 3 used it; the refusal a later need asks to lift, the thenable, is Phase 14's, and lifting it is additive (§ 10.2) | § 0; § 10.2 |
| [SR45](../standing-rules.md#sr45), a shipped sentence claims no more than its witnesses run | **Stands**, unchanged | Five sentences of Claude's patches broke it, and the review stopped each before its commit (§ 10.3): the rule held where it is applied | § 10.3; § 10.4 |
| A step that changes a flow re-reads every shipped sentence about that flow, not only its new ones, and measures a review's suggested wording before shipping it | **Declined**, the maintainer's decision at this step | SR45 already says it, and the reviewing chat's pre-flight, agreement 2 of 2026-11-25, is where it is applied | § 10.3; § 10.4 |
| The working agreements of 2026-11-25 | **Kept as agreements**, as Phase 18's [§ 10.5](../forms/phase-18-plan.md#105-rules-weighed) decided | They held: no commit had a second review or a second fix round, and each re-cut was Claude's pre-flight miss, not a round (§ 10.3). They govern how the reviewing chat and the local agents divide a commit, outside this repository | § 10.3 |

At this phase boundary the maintainer chose the backlog batch ([SR48](../standing-rules.md#sr48)):
[F37](../backlog-retired.md#f37) and [F38](../backlog-retired.md#f38), each the demo's, which ships
in no
package.
F37, demo cases that time out once in a full gate, named this choice for this boundary when its
third case timed out in step 7; F38, the footer's cached manifests, was below the fix bar. The next
phase is the maintainer's choice; Phases 14 to 16 are designed, with no plan.
