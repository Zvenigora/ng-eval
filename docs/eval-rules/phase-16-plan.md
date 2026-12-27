# Phase 16 Plan — `@zvenigora/ng-eval-rules` 0.5.0, the async engine

**Status: Revision 1, complete: steps 1 to 9 done, `eval-rules` 0.5.0 published 2026-12-27.**
[§ 10](#10-retrospect) is the retrospect. Step 1 ran [§ 1.3](#13-mechanism-questions-measured)'s
measurements again on the maintainer's machine and made the plan active.

The design is [`design-session.md`](design-session.md)'s
[§ 2.2](design-session.md#22-evaluate-then-commit), "an async rule run", with
[§ 2.3](design-session.md#23-the-three-ports)'s sink, "sync or async",
[§ 2.5](design-session.md#25-rule-sets-and-workflows)'s cancelled run,
[§ 2.6](design-session.md#26-the-engine)'s queue and loop guard, and questions Q6, Q16, Q41, Q43 and
Q61. It starts from the engine as Phases 14 and 15 left it: [`phase-15-plan.md`](phase-15-plan.md)'s
[§ 9](phase-15-plan.md#9-contract-after-this-lands), and
[§ 3.9 of Phase 14's plan](phase-14-plan.md#39-what-phases-15-and-16-need-from-030s-shapes). This
plan's own questions, D1 to D7, were decided by the maintainer on 2026-12-25, each as recommended,
via two question cards, whose wording was Claude's. [§ 2](#2-decisions--recorded-not-reopened) holds
them, and the readings that follow from them, which are Claude's and were not put as questions.

A statement here about how `eval-core`, `eval-rules` 0.4.0 or the prototype behaves is a row of
[§ 1.3](#13-mechanism-questions-measured), or it says it is a prediction. Revision 1's rows ran in
the reviewing chat's sandbox; step 1 ran them again on the maintainer's machine, but for M3's cases,
and pinned the scripts, the bundles it brought and the output in the pack `m16-1a`
([SR47](../standing-rules.md#sr47)). No row's result changed.

**No question is open.** Q2 and Q3 of [§ 8](#8-questions) were decided on 2026-12-25, before step 2
was written, and are D8 and D9; Q1 on 2026-12-26, before step 4 was, and is D10.

This phase ships **one release, `eval-rules` 0.5.0**, and no other package's. The main entry gains
names, and `createRuleEngine` keeps the behaviour 0.4.0 published (D1). `/signals` does not change
(D4). No peer moves.

## 0. Rules the plan adds

- **P-1** is [SR51](../standing-rules.md#sr51), not restated here. Each use is marked **P-1** where
  it is made.

## 1. Current state

### 1.1 What exists today

- Published: `eval-core` 0.16.5, `eval-signals` 0.9.0, `eval-forms` 0.10.0, `eval-rules` 0.4.0 and
  `eval-template` 0.1.0.
- `compileRule` refuses an `await` anywhere, `async-expression`. A field whose value is an instance
  of `Promise` fails its run, and a guard whose value is one fails its branch.
- `createRuleEngine`'s `emit` and `init()` are synchronous. A sink that returns a thenable fails its
  batch. An `emit` made while the engine runs an event is caused by that event.
- `RuleStatus`, `RuleEngineOutcome` and `RuleEngineErrorPhase` are documented as open, and the
  report as a value a host reads and does not build, so each can gain a member.

### 1.2 Findings that shape the plan

1. **`eval-core` never waits inside a walk**, so the runner has to wait between fields (M1). Its own
   `callAsync` is not the tool: it copies a plain object the expression gave, awaits promises nested
   in it, and turns a rejection that is not an `Error` into one. A plain JavaScript `await` of the
   walk's value does none of the three.
2. **A value that arrives through an `await` skips a check of `eval-core`'s** (M6). A function on
   its blocklist, `eval` for one, that a host function returns fails the walk where it is returned.
   The same function inside a promise reaches the runner after the walk, and is stored in `calc`.
   Every later field that was tried and reads it is refused, but a rule that never reads it
   completes, and its result holds the function. Handing the settled value back through a small walk
   refuses it with `eval-core`'s own message, so R4 does that.
3. **"The engine runs an event" is no longer "this code was called by it".** With 0.4.0's test, an
   `emit` made by anyone while an event waits is caused by it, and unrelated events would reach the
   loop guard. The reviewing chat simulated that before D2 was put. D2 counts only a linked `emit`,
   and 30 unrelated ones made during waits all run at depth 0 (M10).
4. **A sink that awaits a plain `emit` can stop the engine for good** (M9). The new event waits for
   the running one, and the running one waits for the sink. No later `emit` settles either. The two
   linked forms do not do this: the `emit` handed to the sink returns nothing to wait for, and the
   engine's own, called before the sink's first `await`, returns a promise already settled. With a
   signal, the abort frees the engine.
5. **A loop made with a plain `emit` after an `await` is not caught** (M10). This is D2's stated
   cost. Through the handed `emit` the loop guard refuses the seventeenth event.
6. **A cancelled run cannot be a failed one.** [`plan.md`](plan.md)'s § 8 q10 folds a timeout into
   `'failed'` "unless Phase 16 finds a reason not to". The reason: a failed run's `onError` section
   runs, and its effects are a batch handed to the sink, after the host cancelled. D3 says a
   cancelled run commits nothing. So it has a status of its own, R12.
7. **One definition can serve both runners** (M3). With the rule run, the workflow run and the
   engine's event written once as generators, and a synchronous and an asynchronous driver over
   them, 846 of the package's existing cases pass as they do on 0.4.0's code. It is not free: the
   synchronous runs took about 1.2 to 1.4 times as long in the sandbox. That is [Q2](#8-questions).
8. **An `AbortSignal` may be another realm's** (M13). Under Jest, jsdom's `AbortSignal` is not an
   instance of Node's, so the check on a signal is by shape, as R10 says.

### 1.3 Mechanism questions, measured

Run on the sandbox's bundles, built from cf86518 (`eval-core`'s SHA-256 `4926440a…`, `eval-rules`'
main entry `10266a5c…`), under Node v22.24.0, and on **a prototype**: 0.4.0's source with an async
driver, a compile option and `createAsyncRuleEngine`, bundled apart from the workspace. M1, and what
a row says of 0.4.0, are the published code's; the rest is the prototype's, and says what the design
can do and not what the package does. Revision 1's run was not pinned
([SR47](../standing-rules.md#sr47)); step 1's, below the table, is. "Handed" is the `emit` the
engine hands the sink, and "plain" is the engine's own.

| Row | Question | Result |
| :--- | :--- | :--- |
| M1 | `eval-core`'s `await`: the whole expression; in parentheses; an operand; a program's last statement; and `callAsync` against a plain `await` of `call`'s value | Taken; taken; throws "Unsupported await position"; taken. For a rejection with a string, `callAsync` throws an `Error` of that text, and the plain `await` the string; for a function that gives a plain object holding a promise, `callAsync` gives a copy with the promise resolved, and the plain `await` the object itself |
| M2 | Which texts compile, with the option on, when an `await` is taken as a calculation's whole `value` | `await f()`, `(await f())`, `await f(order:id)` under `colonIdentifiers`, and `await f()` with `statements` on compile. Each of these is `async-expression`: an `await` as an operand, of an `await`, in an argument, after another statement, in a `when`, an `if`, a filter, an effect's argument and an export; and an async function, awaited or not. 0.4.0 refuses every one of them, and throws for the option |
| M3 | The package's existing cases over one generator core, and the time of a synchronous run | 846 cases of eleven spec files pass on the prototype and on 0.4.0's source, in the reviewing chat's mirror; two more cases need a Jest function the mirror lacks, and four of the main entry's spec files, and `/signals`' own, were not run. Six medians of `evaluateRule` and of `emit` over 50 rules, prototype over 0.4.0's source bundled the same way: 1.26 to 1.35 |
| M4 | `await f()` when `f` gives a promise, a value, a thenable, a promise of another realm; rejects with a string; throws; and `f()` with no `await` | The value, for the first four; the run fails with the string; with the error; and with no `await`, a promise fails the run, and a promise of another realm is stored as a value |
| M5 | The facts changed in place while a calculation waits | A calculation before the wait gave the old value, and the two after it the new ones, a nested one included |
| M6 | `f` gives `Function`, `eval` or `setTimeout`, returned and awaited | Returned, the run fails at that field. Awaited, `calc` holds it, and a later field fails: for `Function` and `eval`, seven ways of reading it were tried, a call, an argument, an array element and `Reflect.apply` among them. Handed back through a walk of `take()`, each of the three is refused, and so is `AsyncFunction`; an object, a number and `globalThis` pass, the same value |
| M7 | A is slow, B is emitted while A waits; and A causes A2 | A to its end, then B; A, B, A2, with A's promise settled after A2 when it covers the chain, and B's before |
| M8 | When the facts are read, for an `emit` made while the engine is idle | Before `emit` returns |
| M9 | A sink that awaits an `emit`: plain, after an `await`; the same, with a 40 ms timeout on the first event; plain, before any `await` | Neither promise settles within 150 ms, nor does a later event's within 50; the first event is cancelled, the second runs, and the sink resumes; no wait, and the event runs next, at depth 1 |
| M10 | A rule whose event is emitted again by its sink: handed, after an `await`; plain, before one; plain, after one. And 30 unrelated events, 3 ms apart, 20 ms each | The sink is called 16 times, and the next event refused, for the first two; no end but the script's cap, at 300 calls, for the third. All 30 at depth 0, none refused |
| M11 | A signal that aborts: while a calculation waits; from a host function of the walk; from an effect's `key`; while the sink waits; from a sink that returns no promise, between two nodes of a sequence; from `onRun`, with nothing left; with a caused event in the queue; before `emit` | The later calculation, the rule after it and the sink do not run; the same; the sink is not called; the batch is `'failed'`, no `onError` section runs, under `'continue'` no later node does, and the sink's own later rejection is not unhandled; the first node is `'committed'` and the second does not run; no cancellation; the caused event does not run; nothing runs. `onError` hears once for each event cancelled |
| M12 | An event with a 20 ms timeout, in the queue behind one of 80 ms | It does not run, and its promise settles after about 80 ms, when its turn comes |
| M13 | jsdom 26.1.0's signal; the listeners left on a signal | Not an instance of Node's `AbortSignal`, and it cancels; none, after each cancellation of M11 made through a controller, after one of a sink that never settles, and after a chain of two events that no signal cancelled |
| M14 | What an `emit` nobody awaits leaves unhandled: `onRun` throws; the event is cancelled; the sink rejects. And an async `onRun` that rejects | The error; nothing; nothing. The host's own rejection, unhandled, while `emit`'s promise resolves |
| M15 | A `facts` that returns a promise; `load` while an event waits; a workflow whose sink is awaited | Phase `'facts'`; the event ends with the set it started with, and the next runs the new one; the second node reads the facts the sink wrote after its `await`, and the first's export |
| M16 | Three rules of one event that each wait 30 ms | They start at about 0, 30 and 60 ms |

**Step 1's run** (the pack `m16-1a`, 2026-12-25). `measure.mjs`, one script whose headings name the
rows, on the workspace's bundles and the prototype's, under Node v26.4.0 on Windows. The two
workspace bundles' SHA-256s are those of the sandbox's, and the output is the sandbox's run of the
same script from its second line on. The script replaces Revision 1's: each wait is four times as
long, for a coarser timer, so M9's rows waited 600 and 200 ms; and it measures no duration, so M12's
row says that the promise did not settle before the first event's wait was over, and M16's that each
rule starts after the one before it has ended. A row on a failed rule was made again, since its rule
did not fail: the rule fails, the signal aborts while the batch's sink waits, and its `onError`
section does not run.

M3's cases were not run there, and its timing was, by `time.mjs`, three times on the prototype and
on 0.4.0's source bundled the same way: medians of 1.21 to 1.28 for `evaluateRule` and 1.27 to 1.32
for `emit` over 50 rules, with single rounds from 0.88 to 1.67. That is [Q2](#8-questions)'s cost on
the maintainer's machine. Step 1's commit body pins the scripts, the bundles and the outputs.

## 2. Decisions — recorded, not reopened

Decided by the maintainer on 2026-12-25, each as recommended, via three question cards, the third
for D8 and D9, and D10 on 2026-12-26, as recommended, via a fourth. Each was put with its
alternatives stated, and the cards' wording was Claude's.

| # | Question | Decided | Alternatives put |
| :--- | :--- | :--- | :--- |
| D1 | The entry point | A new factory, `createAsyncRuleEngine`. `createRuleEngine` stays as published, and still refuses an `await` and a thenable from the sink | An `async: true` option; every engine async |
| D2 | What the loop guard counts while an event waits | Only linked emits: made synchronously inside a host call, or through an `emit` handed to the sink. A plain `emit` after an `await` starts a new chain, so a loop made that way is not caught | Every `emit` while an event waits, as the sync engine counts |
| D3 | A slow `await` or sink | `AbortSignal` only: `emit` takes a signal, and a timeout is `AbortSignal.timeout(ms)`. A run cancelled before its commit commits nothing | Also an engine-wide `timeout` option |
| D4 | An async `/signals` engine | Later. `createSignalRuleEngine` stays synchronous | In 0.5.0 |
| D5 | Several rules of one event that each await | One after another, in the set's order | All at once, the effects still in the set's order |
| D6 | `emit`'s promise when its signal cancels the event | It resolves, and `onError` and `onRun` hear of it, so an `emit` nobody awaits gives no unhandled rejection | Reject with the signal's reason |
| D7 | Awaiting rules without an engine | Async versions of `evaluateRule` and `runRuleTest`, since a rule's own tests could not run otherwise | Evaluate only; the engine only |
| D8 | One core or two (Q2) | One: a run written as a generator, with a sync and an async driver, at the cost to a sync run that step 1 measured on the prototype | Two, side by side: the sync files as published, at full speed |
| D9 | The names (Q3) | `asyncCalculations`, `evaluateRuleAsync`, `runRuleTestAsync`, and [§ 5](#5-public-api-surface-added)'s others | `allowAwait` for the option; `evaluateAsyncRule` and `runAsyncRuleTest` |
| D10 | An event cancelled while it is in the queue (Q1) | It is reported, and its promise settles, when its turn comes, so a timeout does not bound the wait behind an event that has none | At once, when the signal aborts, with `onError` and `onRun` called then |

**Readings that follow**, Claude's, not put as questions. A reading is a published behaviour, so
each is a row of the step that builds it. The names are D9's.

- **R1, the compile option.** `compileRule` takes an `await` under `asyncCalculations: true`, off by
  default, and only as a calculation's whole `value`, parentheses aside (M2). Everything else M2
  lists stays `async-expression`; a program's last statement, which `eval-core` would take, is among
  them (**P-1**). `createAsyncRuleEngine` turns the option on itself and does not define it;
  `createRuleEngine` neither turns it on nor defines it. A `RuleRegistry` takes it in `compile`.
- **R2, who runs such a rule.** For an active rule with an `await`, `evaluateRule` throws a
  `TypeError` that names the async version, and runs nothing. `evaluateInit` runs it, since no
  `onInit` item can hold an `await`. The async versions run any rule.
- **R3, a promise with no `await` before it fails the run**, in the async run too (**P-1**; M4).
  [`plan.md`](plan.md)'s § 3.8 and § 8 q14 say that Phase 16 awaits it. It does not: the text says
  which fields wait, a forgotten `await` is found at once, and a later minor can still lift the
  refusal. The message names the fix.
- **R4, what an `await` gives.** The value a JavaScript `await` of the operand gives, neither copied
  nor searched for promises, and a rejection fails the run with what it was rejected with (finding
  1). The value is then handed back through a walk, so that what `eval-core` refuses as a call's
  result is refused here (finding 2).
- **R5, the facts.** `facts` is called once for a part, before its first rule, as in 0.4.0, and
  what it gave is not copied. A host that changes that object in place is seen by a later field
  (M5); a host that replaces it is not. The README says so.
- **R6, the queue.** First in, first out, one event at a time, its waits included. An event caused
  while others are in the queue goes behind them (M7). `load` during an event is 0.4.0's: the event
  ends with the set it started with (M15).
- **R7, `emit`'s promise** settles when the event has ended and so has every event of its chain. It
  rejects with the first value `onRun` or `onError` threw for any of them, so that each such throw
  has one promise to reach, as the outermost `emit` of the sync engine has. When the engine is idle,
  the event starts before `emit` returns (M8).
- **R8, a linked `emit`.** The sink is called as `sink(effects, { emit, signal })`. The handed
  `emit(name, payload?)` queues an event caused by the running one, returns nothing, and works until
  that event has ended; then it throws a `RangeError` (**P-1**). The engine's own `emit`, made
  synchronously inside a host call, is linked too, and returns a promise already settled, so
  awaiting it there does not stop the engine (finding 4).
- **R9, what throws and what rejects.** What `emit` cannot take, a wrong name or signal, or a call
  for an event the loop guard refused, throws at the call, as in the sync engine. So nothing but a
  callback's throw rejects the promise.
- **R10, the signal.** `emit(name, payload?, { signal })` and `init({ signal })`. A signal is
  checked by shape: `aborted` a boolean, `addEventListener` and `removeEventListener` functions
  (finding 8); the options are a plain object, so that an inherited signal is refused
  (**P-1**). One signal serves the whole chain: an event caused by a linked `emit` keeps it, since
  the promise covers that event too, and a linked `emit` given a signal of its own throws a
  `TypeError` (**P-1**). The engine leaves no listener on it (M13).
- **R11, where it is read.** Before an event, a part, each rule, a batch's call of the sink, its
  `onError` batch, and each workflow node and top-level workflow; after each calculation whose
  `value` ran; while an `await` or a sink is waited for; and where a run or a batch would fail, so
  that what a host rejects or throws because of the signal is a cancellation and no failure. A
  signal that aborts with none of these left to come cancels nothing (M11).
- **R12, what a cancelled event reports.** `onError` hears once, phase `'cancel'`, the error the
  signal's `reason`, with the rule or node it stopped in. `onRun` hears, its report's `cancelled`
  `true` and present only then, and `error` the reason. A rule that was running has the status
  `'cancelled'`, no effect, and the reason as its `error`. No `onError` section runs afterwards
  (finding 6).
- **R13, a batch and the cancellation.** Before the sink is called, nothing is committed and the
  outcome is `'none'`. While the sink runs, the engine stops waiting, the outcome is `'failed'`, and
  what the sink committed is unknown, as for a sink that throws. A sink that does not heed the
  signal goes on working while the next event runs. What it does then is its own: its late rejection
  is handled, and its late linked `emit` throws.
- **R14, what stays synchronous.** `facts`, an effect's `key`, `onRun` and `onError`. A promise from
  `facts` is phase `'facts'` (M15). One from `onRun` or `onError` is not awaited, and its rejection
  is the host's (M14).
- **R15, the async versions.** `evaluateRuleAsync(rule, input, { signal }?)` gives the same result
  shape. A cancelled run resolves, with the status `'cancelled'`. `runRuleTestAsync(rule, test,
  functions?)` compares as `runRuleTest` does, and takes no signal (**P-1**). There is no async
  `evaluateInit`, as nothing in it waits.
- **R16, the trace.** An awaited field has one entry, `at` its start, with the value it settled to,
  what it was rejected with, or, for a cancelled wait, the signal's reason.

## 3. Design of 0.5.0

### 3.1 Where each part lives

In the main entry, `modules/eval-rules/src/lib/`: the option in `compile-rule.ts`; the async rule
run beside the sync one in `evaluate-rule.ts`; `runRuleTestAsync` in `rule-test.ts`; and the engine
in `rule-engine.ts` and `workflow-run.ts`, which D8 makes one core. The two drivers are in
`run-steps.ts`, internal. `/signals` and the module boundaries do not change.

### 3.2 The factory

```ts
const engine = createAsyncRuleEngine({
  facts: () => store.state,
  functions: { score: (id: string) => api.score(id) },
  effects: { setLimit: {} },
  sink: async (effects, { emit, signal }) => {
    await api.save(effects, { signal });
    emit('saved');
  },
});
engine.load(rules);

await engine.emit('orderChanged', { id }, { signal: AbortSignal.timeout(5000) });
```

A rule's calculation `{ "name": "score", "value": "await score(order.id)" }` waits for `api.score`,
and the calculations and decisions after it read `calc.score`.

### 3.3 One event, to its end

1. `emit` queues the event, and starts it when the engine is idle (R7).
2. In its turn, the engine reads the loop guard, then the signal (R11), then the triggers.
3. The top-level rules, as in 0.4.0: `facts` once; each rule in turn, waiting where a calculation
   does (D5); the batch; the sink, awaited when it returns a thenable; the `onError` batch.
4. Each workflow, node by node, each node's batch awaited before the next node reads its facts.
5. `onRun`, and the event has ended: its linked `emit` throws from here (R8). The next event starts.
6. When no event of the chain is left, the promise of its first `emit` settles.

An `init()` call runs the same way from step 2, with no trigger and no workflow, as in 0.4.0.

### 3.4 Failures

The phases are 0.4.0's and `'cancel'`. A calculation that rejects is a failed run, phase
`'evaluate'`. A sink that rejects is a failed batch, phase `'commit'`, `'onError'` or `'init'`, as
one that throws is. No failure stops the queue. What does is a wait that never ends and has no
signal, finding 4's among them, which the README states beside `emit`.

### 3.5 Out of scope, and where it goes

| Not in 0.5.0 | Goes to |
| :--- | :--- |
| An async `/signals` engine (D4) | A later minor |
| An engine-wide timeout (D3); rules of one event that wait together (D5) | A later minor, each an option |
| An `await` in any other field, or after other statements (R1); a promise awaited with no `await` (R3) | A later minor |
| A signal of a linked `emit`'s own (R10); a signal for `runRuleTestAsync` (R15) | A later minor |
| `parallel` and `fanOut`; timer and route event sources | [E7](../backlog.md#e7), unscheduled |
| Catching a loop made with a plain `emit` after an `await` (D2) | Not planned: nothing tells the engine who made the call |

### 3.6 What a later phase needs from 0.5.0's shapes

| Later need | What 0.5.0 must already be |
| :--- | :--- |
| An async `/signals` engine, which looks as each event ends | An `onRun` called last, once for each event, after every wait; and a linked `emit` that works inside it. Phase 15's [§ 9](phase-15-plan.md#9-contract-after-this-lands) names the open point: a change of the host's own made while an event waits |
| More in what the sink is handed | An object, `{ emit, signal }`, that can gain a field |
| More in `emit`'s options | An object that refuses a key it does not define (**P-1**) |

### 3.7 The package

The README gains a section on the async engine in step 5. No peer and no `eval-core` range moves, so
[SR42](../standing-rules.md#sr42) is not engaged.

**Sentences of 0.4.0 that 0.5.0 makes false, or true of one engine alone**, are looked for in each
step's pre-flight. Known now:

- In the README: the `async-expression` row; "the sink is synchronous in this release"; Limits' "A
  promise is not awaited" and "The sink is synchronous"; and the lists of outcomes and phases.
- In the JSDoc: `RuleStatus`, `RuleEngineOutcome` and `RuleEngineErrorPhase`, whose lists grow.
- In messages: "this release runs no rule asynchronously", "this release does not await a field's
  value", its twin for a guard, and "Async commit is planned for a later release".

**P-1 in this phase**: R1's last statement, R3, R8's late `emit`, R10's second signal and its inherited
one, R15's missing one, and § 3.6's unknown key.

## 4. Work breakdown

One step per session and per commit ([SR2](../standing-rules.md#sr2),
[SR34](../standing-rules.md#sr34)); the gate after each ([SR8](../standing-rules.md#sr8)); the
`code-reviewer` before each commit that changes a file under `modules/` or `tools/`
([SR33](../standing-rules.md#sr33)), but for the files under `apps/demo` in step 6
([SR49](../standing-rules.md#sr49)). Behaviour is written test-first
([SR13](../standing-rules.md#sr13)), and every new check gets a probe, applied alone and read case
by case ([SR15](../standing-rules.md#sr15), [SR16](../standing-rules.md#sr16)). `eval-rules`' count
moves in steps 2 to 5, and `demo`'s in step 6; the other projects' counts do not move
([SR10](../standing-rules.md#sr10)). No step publishes a timing.

The `step` skill reads a plan's state from this table and from the last step with a recorded
**Outcome**: each step's section ends with that bullet, written in the step's own commit. Every
step's list holds this plan, the skill, and the lines that say which step is next, in `CLAUDE.md`,
`ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`. A step
that adds a line under the CHANGELOG's `[Unreleased]` names it in its Outcome
([SR11](../standing-rules.md#sr11)). A new export enters `src/export-list.spec.ts`' `UNDOCUMENTED`
until step 5.

| Step | Subject | Files | Ships in |
| :--- | :--- | :--- | :--- |
| 1 | The measurements pinned, the plan active | This plan, the skill, `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | No package |
| 2 | An `await` compiled, and run without an engine | `compile-rule.ts`, `run-steps.ts` (new), `evaluate-rule.ts`, `rule-test.ts`, `rule-result.ts`, `rule-trace.ts`, `evaluate-rule-async.spec.ts` (new), the compile, evaluate and registry specs, whose messages change, `public-api.ts`, the export-list spec, `CHANGELOG.md` | `eval-rules` 0.5.0 |
| 3 | The engine: the queue, the awaited sink, the linked `emit` | `rule-engine.ts`, `workflow-run.ts`, `engine-report.ts`, `run-steps.ts`, `evaluate-rule.ts`, `compile-rule.ts` and its spec, for one message, `rule.ts`' JSDoc, `rule-engine-async.spec.ts` (new), `public-api.ts`, the export-list spec, `CHANGELOG.md` | `eval-rules` 0.5.0 |
| 4 | Cancellation in the engine | Of step 3's files, `rule-engine.ts`, `workflow-run.ts`, `engine-report.ts`, `evaluate-rule.ts`, `rule.ts`' JSDoc, `rule-engine-async.spec.ts` and `CHANGELOG.md`; and `rule-result.ts`' JSDoc | `eval-rules` 0.5.0 |
| 5 | The README | `modules/eval-rules/README.md`, its examples' spec, `rule-engine.ts` and `rule-engine.spec.ts`, for the message of a thenable and the one case that pins it, `rule-engine-async.spec.ts`, for the rows its limits and some sentences lacked, the JSDoc of `AsyncRuleEngine.emit` and of `rule-trace.ts` for the sentences the step's review corrected, `src/export-list.spec.ts` (`UNDOCUMENTED` emptied), `CHANGELOG.md`, `tools/published-links.txt` if a link into the repository is added | `eval-rules` 0.5.0 |
| 6 | The demo page | Under `apps/demo/src/app/features/rules/`: one page and its spec, `registry.ts`, and the files Phase 15's step 5 changed | No package: the demo ships in none |
| 7 | The release commit | The previous release commit's list (`eval-rules` 0.4.0's, 0f42666), adapted | The release, `eval-rules` 0.5.0 |
| 8 | The post-publish record | As Phase 15's step 7 | No package |
| 9 | The retrospect | § 9 and § 10 of this plan, `docs/standing-rules.md` if a rule is promoted, the state lines | No package |

How each commit runs follows the 2026-11-25 agreements: steps 2 to 5 are exact patches Claude writes
and measures in its sandbox, run by Claude Code with its probes and the `code-reviewer`; step 6 is a
page by Claude Code, which stops for the maintainer's reading, then its Outcome by exact patch; step
7 is Claude Code's, with the `code-reviewer`; step 1's run and commit, 8 and 9 go to Antigravity.

### Step 1 — The measurements pinned, the plan active

- Run [§ 1.3](#13-mechanism-questions-measured)'s scripts on the maintainer's machine, alone, on the
  bundles the gate builds and on the prototype's bundle, which the pack brings with its hash; output
  into `m16-1a`. M3's cases are not run there: the steps' own gates hold them. Pin the scripts, the
  prototype and the output by SHA-256 in the step's commit body ([SR47](../standing-rules.md#sr47)).
  Write into § 1.3 any row that differs from Revision 1's, and read § 2 against the rows: a decision
  a row now contradicts goes back to the maintainer, and is not adjusted in place.
- Grep the register for entries that send work to Phase 16.
- Point `CLAUDE.md` and the skill at this plan as the active one; `ROADMAP.md`, `docs/README.md`,
  `docs/release-history.md` and `docs/backlog-in-flight.md` name step 1 done and step 2 next. Record
  the gate's baseline counts.

**Exit criteria**: every row of § 1.3 but M3 ran, and each output's first line names its Node; no
decision of § 2 is contradicted, or the step stopped; doc-links and release-tags are green; the gate
is green with every project's count unchanged.

**The wrong implementation** ([SR20](../standing-rules.md#sr20)): a row copied from Revision 1
without its script run.

- **Outcome** (2026-12-25, Revision 1). Every row of § 1.3 but M3's cases ran again in `m16-1a`,
  under Node v26.4.0 (§ 1.3, "Step 1's run"). No row's result differs from Revision 1's, and no
  decision of § 2 is contradicted. No entry in the register sends work to this phase. Two were read
  for it: [E8](../backlog.md#e8) lists refusals a later minor can lift, and an `await` is not among
  them; [A62](../backlog.md#a62)'s reopening condition, a later phase that needs a time bound, is
  not met, since a signal ends a wait and does not interrupt a walk (D3, R11). `CLAUDE.md`, the
  skill, `ROADMAP.md`, `docs/README.md`, `docs/release-history.md` and `docs/backlog-in-flight.md`
  name this plan active, step 1 done and step 2 next, and `ROADMAP.md`'s table of phases gains Phase
  16's row. The gate on the final tree, the counts steps 2 to 9 start from: `eval-core` 3688,
  `eval-signals` 478, `eval-forms` 589, `eval-rules` 975, `demo` 37 and `eval-template` 1151,
  unchanged; doc-links 527 files, 4542 links, 29 published, 0 dangling; release-tags 67 rows, 77
  tags, all annotated, 0 failing. Ships in no package.

### Step 2 — An `await` compiled, and run without an engine

D7 to D9; R1 to R5 for one rule, R10 to R12 as far as one rule meets them, R15 and R16.

**Exit criteria**, each a failing assertion before the code: M2's texts, each with the option on and
off, its code and its path; the option refused when it is not a boolean; `evaluateRule` throws for a
rule with an `await` and calls no host function, and `evaluateInit` runs its items; M4's row, each
way; the message for a promise with no `await` names the field and the fix; a plain object an
`await` gave is the same object in `calc`; M6's functions fail the run at the awaited field, and
`calc` does not hold one; a later field reads the awaited value, and a `when` that is falsy awaits
nothing; the effects of a rule that rejects are empty; two runs of one rule that wait at the same
time do not see each other's `calc`; a signal aborted before the run, during a wait and by a host
function gives `'cancelled'`, the reason, no effect and no listener left; an inactive and a skipped
rule are as `evaluateRule` gives them; an awaited field has one trace entry, under `debug` too;
`runRuleTestAsync` passes, fails at the first difference and fails a failed run, and `runRuleTest`
throws for the same rule.

**Probes**: the `await` taken anywhere in a `value`; taken in a `when`; the option left on by
default; the value awaited by `callAsync`; the value not handed back through a walk; the promise
stored when no `await` is written; the signal read only at the start; the listener left; the trace
entry written before the wait ends.

- **Outcome** (written 2026-12-25, `m16-2b`, `m16-2a` re-cut after its code review). `compileRule`
  takes an `await` under `asyncCalculations`, as R1 has it, and `evaluateRuleAsync` and
  `runRuleTestAsync` run a rule that holds one. A run is one generator (D8): `run-steps.ts` holds
  its two drivers, the sync one of which never waits, and the check of a signal by its shape. The
  package's cases that were there pass, twelve of them edited, in the compile, evaluate and registry
  specs and none in the engine's or `/signals`': ten expect a message that changed, and two list the
  options, now five.

  Readings, Claude's. What `evaluateRuleAsync` and `runRuleTestAsync` do not take is thrown at the
  call and not a rejection, as R9 has `emit` do; what the comparison of a test throws rejects, since
  it comes after the run. A signal is checked for an inactive rule too, though its input is not. The
  signal is read after a calculation, the last one too, and not while the decisions and the outputs
  run, so a rule whose decision's host function aborts, and does not throw, still completes: R11
  says so now, and the engine reads it again before the batch. The guard's message, which
  [§ 3.7](#37-the-package) lists as one 0.5.0 makes false, stays: a guard's value is still not
  awaited.

  The sync run's cost, in the reviewing chat's sandbox and not pinned: medians of 1.07 to 1.12 times
  0.4.0's built bundle, for `evaluateRule` and for `emit` over 50 rules, three runs of step 1's
  `time.mjs`. The prototype's was 1.2 to 1.3: a run that waits for nothing makes two generators
  here, and the engine is not one yet, which is step 3's. `/signals`' built `.mjs` is byte-equal to
  the parent's.

  `m16-2a` ran its probes as predicted and its gate green, and stopped at its code review, with
  nothing committed: nothing Critical, and two sentences shown false. In a browser, a host that
  rejects its promise from its own `abort` listener is heard before the run's when the signal is a
  timeout's, and the run ended `'failed'`: a run reads the signal where it would fail now, which
  also settles a host function that aborts, or meets an aborted signal, and throws. And a promise
  whose `constructor` or own `then` throws rejected the run's promise and left the listener: the
  wait is an `await` of its own now. Taken too: options that are not a plain object are refused,
  since an `AbortController` passed for them was read as no signal (its third finding), and the
  trace's JSDoc names a refused value's error (its fourth). Kept: the `async-expression` message
  names an option `createRuleEngine` does not define, which step 3 weighs, and two notes. The review
  found no difference in a synchronous run beyond the messages, over 28,352 pairs of runs.

  The probes, P1 to P39, run the new spec's 49 cases each; the ones named above are P1 to P10. P1 to
  P31 were run on the sandbox mirror with no prediction by hand first, a lapse of Claude's; P32 to
  P36, written for the nine cases no probe had reddened, and P37 to P39, for the re-cut's, were
  predicted by hand, and each count held. Every new case is red under at least one. The two names
  enter `UNDOCUMENTED`, with the `pending-readme` reason back until step 5. The CHANGELOG's
  `[Unreleased]` gains, under Added, the option, `evaluateRuleAsync`, cancellation and
  `runRuleTestAsync`, and under Changed, the messages ([SR11](../standing-rules.md#sr11)). Ships in
  `eval-rules` 0.5.0.

  The gate on the final tree: `eval-rules` 1024, from 975, the new spec's 49 cases; `eval-core`
  3688, `eval-signals` 478, `eval-forms` 589, `demo` 37 and `eval-template` 1151, unchanged;
  doc-links 529 files, 4541 links, 29 published, 0 dangling; release-tags 67 rows, 77 tags, all
  annotated, 0 failing.

### Step 3 — The engine: the queue, the awaited sink, the linked `emit`

D1, D2 and D5; R5 to R9 and R14. The engine takes no signal until step 4, and an `emit` or `init()`
given options throws, which no published sentence promises, as the step ships in no release on its
own.

**Exit criteria**: every existing case of `createRuleEngine` and `/signals` passes unedited; for a
set with no `await` and a sink that returns nothing, the async engine's reports equal the sync
engine's, over the fixtures the step names; `load` takes a rule with an `await`, and
`createRuleEngine`'s refuses it; three rules wait one after another; a second event starts after the
first has ended, waits included, and a caused one after those already in the queue; each promise
settles as R7 says, for a chain of two and for an unrelated event between them; a throwing `onRun`
of a caused event rejects the first `emit`'s promise and no other; a sink that rejects fails its
batch, and its rules' `onError` sections run, their batch awaited; a sequence's second node reads
what the first's sink wrote after its `await`; a linked `emit` of each form is one level deeper, and
one that repeats is refused at `maxDepth` with its chain; unrelated events during waits stay at
depth 0; a sink that awaits the engine's own `emit` made before an `await` is not stuck; the handed
`emit` throws once its event has ended; `load` during a wait; a wrong name throws at the call; a
`facts` that returns a promise is phase `'facts'`.

**Probes**: the running event kept as the cause during a wait; the promise settled at the event's
end; the promise waiting for the whole queue; the caused event put first in the queue; the sink's
promise not awaited in an `onError` batch; the linked promise waiting for its event; the rules of an
event started together; the handed `emit` working for ever.

- **Outcome** (written 2026-12-26, `m16-3b`). `createAsyncRuleEngine` runs an event as R5 to R9 and
  R14 have it, with no signal. An event's run is one definition, `rule-engine.ts`' `createCore`,
  whose steps the sync engine drives with `runSync` and the async one with `runAsync` (D8): each
  factory keeps its own queue. The running event is marked around each stretch of code that runs
  without a wait, a hook `runAsync` takes, so that the mark is gone during a wait (D2). No case of
  `createRuleEngine`'s specs or of `/signals`' is edited; one constant of the compile spec is, for
  the message below.

  Readings, Claude's. The `await` message of `async-expression` says that `createAsyncRuleEngine`
  turns the option on, since `createRuleEngine`'s `load` gives that problem too and defines no such
  option, which step 2's review had noted. What the facts' own check says, "RuleEngine takes facts
  that …", is the same from both engines, so that their reports compare equal. An argument after
  those `emit` and `init()` take throws a `TypeError`, for the handed `emit` too; step 4 gives the
  first two their options. A throw that the run does not expect rejects the event's promise, and the
  queue goes on; no way to cause one is known, and no case holds it.

  Left for step 5: the message of a thenable in `createRuleEngine`, "Async commit is planned for a
  later release", which 0.5.0 makes false (§ 3.7). A case of `rule-engine.spec.ts` pins it whole,
  and this step edits none, so the change of the message and of that case is put to the maintainer
  before step 5.

  The probes, P1 to P27, run the new spec's 35 cases each; P1 to P8 are the ones named above. Each
  red set was predicted by hand before the sandbox mirror ran it, and each was as predicted; of
  `m16-3a`'s, over 30 cases, two were missed by one case each, a misreading of the fixture. Every
  case is red under at least one. An own `emit` made before a call returns and not linked has no
  probe, since a loop made that way has no end; P27 holds a part of it.

  In the reviewing chat's sandbox, and not pinned: 20,000 random sets of rules and workflows, each
  run for an event, an `init()` call and a second event, gave the same calls in the same order, with
  the same reports, on 0.4.0's published bundle, on this step's `createRuleEngine` and on its async
  engine, but for the message of a promise, which step 2 changed. The sync engine's cost there, over
  0.4.0's: medians of 1.23 to 1.31 for `emit` over 50 rules, each of two calculations, a decision
  and an effect, within what D8 was put with, and of 1.45 to 1.57 for a sequence of 50 rules of one
  calculation, which step 1 did not time, and which is above it.

  The code review, once, on `m16-3a`, which its text stopped (`../m16-3a/review.md`, `bd6c990a…`):
  no Critical and no fault in the code. Three sentences were false by a measured counterexample, and
  are corrected here: that an `init()` call's promise always waits for its event; that a sink which
  awaits any unlinked `emit` never ends, where one that awaits an earlier event does; and that only
  a listed call links an `emit`, where a getter the engine reads does too. Of its Minors, a row now
  holds a throwing `onRun` alone, one the facts that are not a plain object, one an `emit` made from
  seven places the running event reaches, and one a linked `init()`; the fourth is the cost above,
  for the maintainer. The code is `m16-3a`'s but for its comments: the built `.mjs` is byte-equal.

  The four names enter `UNDOCUMENTED` until step 5. The CHANGELOG's `[Unreleased]` gains, under
  Added, the factory and what an event causes, and its first line now names the factory
  ([SR11](../standing-rules.md#sr11)). `/signals`' built `.mjs` and `.d.ts` are byte-equal to the
  parent's. Ships in `eval-rules` 0.5.0.

  The gate on the final tree: `eval-rules` 1059, from 1024, the new spec's 35 cases; `eval-core`
  3688, `eval-signals` 478, `eval-forms` 589, `demo` 37 and `eval-template` 1151, unchanged;
  doc-links 530 files, 4542 links, 29 published, 0 dangling; release-tags 67 rows, 77 tags, all
  annotated, 0 failing.

### Step 4 — Cancellation in the engine

D3, D6 and D10; R10 to R13.

**Exit criteria**: M11's rows and M12's, on the engine, each with what `onError` and `onRun` were
handed; the promise resolves in each; `onError` hears once for each event cancelled, and no
`onError` section runs after; a caused event keeps the signal, and a linked `emit` with one throws;
a cancelled `init()`; a signal that is not one throws at the call, and one of jsdom's cancels; no
listener is left after a chain that ended and after one that was cancelled; the next event runs
after a cancelled one, with a deaf sink still working; that sink's late rejection is not unhandled,
and its late linked `emit` throws; a signal aborted when nothing is left cancels nothing.

**Probes**: each place R11 names left unread, one at a time; the promise rejected; the `onError`
sections run after a cancellation; the cancelled run reported `'failed'`; the signal not kept by a
caused event; the sink waited for after the abort; the listener left.

- **Outcome** (written 2026-12-26, `m16-4c`). `emit` and `init()` take `{ signal }`, and an event it
  cancels is reported as R12 has it. `createCore`'s `run` reads the signal through one function,
  `cancelled`, which tells `onError` the first time, and latches; a signal it hears of in a wait or
  a rule's run counts as read. The sync engine hands its events no signal, and none of its cases, or
  of `/signals`', is edited. One of step 3's is: `emit`'s third argument is now its options.

  **§ 3.3's order is changed: the loop guard is read before the signal.** Read after it, a chain
  whose `onRun` emits for each report would never end once cancelled, since the guard would not be
  reached. An event at `maxDepth` is so reported as refused, phase `'loop'`, whatever its signal
  says.

  Readings, Claude's. "Where a run or a batch would fail" (R11) is read as wherever the engine would
  report what a host threw: the facts, a trigger's or a filter's `match`, a guard, an effect's `key`
  and an `onError` section too. A cancellation names a rule when its run is `'cancelled'`, or its
  section failed, and no rule otherwise. An `onInit` run is cancelled as a rule's is. The report's
  `error` is the reason even when the top-level rules' batch had been committed, or had failed,
  before the cancellation; `outcome` says which. The signal is read before a child of a sequence or
  a branch only when the child is to run; an active sequence is, whatever it holds. The handed
  `emit` still takes two arguments, and throws for a third.

  The probes, P1 to P29, run the spec's 74 cases each; P1 to P18 leave one place unread each. Each
  red set was predicted by hand before the sandbox mirror ran it, and one was missed, over
  `m16-4a`'s 72 cases: P9, the sections run after a cancellation, by five cases more, where the
  batch had been ended or failed by it. Every case this step adds is red under at least one. No
  probe leaves a listener, since `settle`, which removes it, is step 2's; a case counts it.

  The code review, once, on `m16-4a`, which its text stopped (`../m16-4a/review.md`, `7ee563d2…`):
  no Critical, no fault in the code, and no difference in `createRuleEngine`. Four sentences were
  false by a measured counterexample, and are corrected here: that a signal which aborts with
  nothing left to run does not cancel, where the last calculation is read after too; that
  `'committed'` and `'failed'` go by whether the sink's thenable had settled, where they go by what
  ended the wait; that `effects` is empty for an event cancelled before its batch, where one
  cancelled at it keeps them; and which cancellations name a rule. Two rows and two assertions hold
  the first three, and a case of `m16-4a`'s the fourth. Of the Minors: the first, third, fifth and
  sixth are taken; an `onError` section can still run when the `message` of what a rule threw aborts
  the signal as it is read, and a signal is checked by its shape, as R10 has it. `m16-4b`, which
  corrected them, was stopped by the agent before its probes on a clause it added: that an `onError`
  batch's `error` is the reason whenever the event was cancelled before the sink's call, where a
  batch with no effects has none. Two cases now assert it. The code is `m16-4a`'s but for its
  comments: the built `.mjs` is byte-equal.

  In the reviewing chat's sandbox, and not pinned: step 3's 20,000 random sets again gave no
  difference between 0.4.0's bundle and both engines, but for step 2's message; and 30,000 more, on
  the async engine alone, each with a signal aborted at a random call of the host's, 4154 of their
  28,304 events cancelled, gave no batch handed over and no facts read after an abort was heard, one
  `'cancel'` for each cancelled event, and every promise resolved.

  Two answers of the maintainer's on 2026-12-26, via the same card, close what step 3 left open.
  Step 5 changes `createRuleEngine`'s message for a thenable, and the one case that pins it, so that
  edit is not the skill's stop; and the sync engine's cost, as step 3's Outcome gives it, is
  accepted.

  The CHANGELOG's `[Unreleased]` gains, under Added, the line on cancelling an event, and its two
  lines on the async engine name the signal ([SR11](../standing-rules.md#sr11)). No name is
  exported. `/signals`' built `.mjs` and `.d.ts` are byte-equal to the parent's. Ships in
  `eval-rules` 0.5.0.

  The gate on the final tree: `eval-rules` 1098, from 1059, the 39 cases added; `eval-core` 3688,
  `eval-signals` 478, `eval-forms` 589, `demo` 37 and `eval-template` 1151, unchanged; doc-links 530
  files, 4542 links, 29 published, 0 dangling; release-tags 67 rows, 77 tags, all annotated, 0
  failing.

### Step 5 — The README

A section on the async engine: the factory, `await` in a calculation and where it is refused, the
sink and what it is handed, what `emit`'s promise covers, cancellation and what it leaves unknown,
the async versions, and the limits: findings 4 and 5, facts changed in place (R5), a deaf sink
(R13), and an event with no signal, which holds the queue as long as it waits. § 3.7's sentences are
corrected where they are. Every sentence has its claim → witness row
([SR21](../standing-rules.md#sr21), [SR45](../standing-rules.md#sr45)), and every `ts` block a case.
`ROADMAP.md`'s package table and `CLAUDE.md` name the engine.

**Claim → witness** ([SR21](../standing-rules.md#sr21)). Each row is a paragraph, or a sentence, of
the README's new or changed text, and the rows that run it; a quoted title with no file before it is
a row of `rule-engine-async.spec.ts`.

| README sentence | Witness |
| :--- | :--- |
| The opening's sentence, the section's opening, the first `ts` block and the paragraph after it | `readme-examples.spec.ts`, "waits for the rule and the sink, runs the event the sink emits one level deeper, and cancels the last"; that what the section does not say is as `createRuleEngine` has it, the rows of "makes the same calls, with the same reports, for %s" |
| The options, the sink's second argument, what throws, the engine frozen | "throws what createRuleEngine throws, by its own name, and defines no asyncCalculations"; "hands the sink the signal of the chain, undefined when it has none"; "lets the handed emit queue until its event has ended, its onRun included, and throw from then on", which reads the argument frozen; "returns a frozen engine whose members are load, emit and init"; the options are read by one function for both factories |
| Where an `await` is taken, and where it is `async-expression`; that row of Problem codes | `evaluate-rule-async.spec.ts`, "takes %s under asyncCalculations, and not without it", "refuses %s, with the option as without it", "takes the option through a RuleRegistry"; "loads a rule with an await, which createRuleEngine's load refuses", "refuses an await in another field, and nodes that are not an array"; "is no await: a parse-error where a name cannot stand, and a name where one can", for a guard's and for a function that is not async |
| What a calculation's `await` gives, its rejection, a refused value, its trace entry | `evaluate-rule-async.spec.ts`, "waits, then runs the fields after the await, which read its value", "fails the run with what the operand was rejected with, or threw, as it is", "gives an object as it is, not a copy, and leaves a promise in it", "writes one entry for an awaited field, when its wait has ended, under debug too"; an operand that is no promise, in the sandbox, not pinned; the same file's "refuses %s in a promise as eval-core refuses it as a result, and keeps it out of calc" |
| What an event waits for | "runs the rules one after another, each waited for, then hands the sink one batch", "waits for a thenable the sink returns, and for no other value", "fails the batch of a sink that rejects, and waits for the batch of its onError sections"; an object whose `then` throws, in `m16-5a`'s review, not pinned; "reads the facts of a workflow's next node, and of a branch's guard, once the sink has settled" |
| What stays synchronous | "ends the part for a facts that returns a promise, phase facts", "does not wait for a promise from onRun or onError (R14)"; that such a promise's rejection is the host's, M14 |
| The queue, an idle engine, a set loaded during a wait | "runs an event to its end, its waits included, before the next, and a caused one after those in the queue", "starts an event before emit returns when it is idle, and again once a promise has settled", "queues an event emitted before an earlier promise has settled, though the event before it waited for nothing", "ends an event with the set it started with, and runs the next with the set loaded since" |
| The promise, and what throws at the call | "rejects with the first of the values the callbacks threw for the chain", "rejects the promise of a chain's first emit, and no other, for an onRun that throws for a caused event"; that it resolves after a failed rule, a failed batch, a refused event and a cancellation, every other row that awaits one; "throws at the call for a wrong name and for an argument it does not take, and runs nothing", "throws at the call for what is not a signal, and for a signal given for an event the running one causes" |
| What an event causes | "counts the handed emit, and its own made before a call returns, one level deeper, and any other at depth 0", "links a call made wherever the event runs, and none made in the then of a thenable it waits for", "links an init() call made while the event runs, whose promise is already resolved", "resolves the promise of an emit made before an await at once, so a sink can wait for it", "lets the handed emit queue until its event has ended, its onRun included, and throw from then on" |
| Cancellation: the signal, who keeps it, who is handed it | "keeps the signal for an event a linked emit causes, and cancels nothing with nothing left to run", "hands the sink the signal of the chain, undefined when it has none", "throws at the call for what is not a signal, and for a signal given for an event the running one causes"; `AbortSignal.timeout`, in the sandbox under Node, not pinned |
| Where the signal is read, and that it interrupts nothing | the rows of "cancellation (D3, D6, R10 to R13)", one for each place, "cancels an event whose last calculation aborts the signal, with nothing left to run" and "does not cancel an event whose last sink aborts the signal, a child that would not run left" among them |
| What a cancelled event runs, what `onError` and `onRun` hear, the rule's status | "ends a run that waits, and runs no later calculation, rule, section or sink"; "keeps a batch that was committed, and runs no later node of a sequence, under continue too", for `node`; "hands the sink no onError batch once a section has aborted the signal, and thrown or not: %s", for the `rule` of a section; "runs no workflow after the top-level rules' sink has aborted the signal", for an `outcome` that was `'committed'` |
| A sink that is waited for, an event still queued, one the loop guard refuses | "stops waiting for a sink, which goes on while the next event runs", "reports an event cancelled in the queue when its turn comes (D10)", "refuses a cancelled event at maxDepth, so that a chain onRun goes on with ends" |
| `evaluateRuleAsync`: the second `ts` block, and the text after it | `readme-examples.spec.ts`, "Without an engine — evaluateRuleAsync: waits for the score, and is cancelled by an aborted signal"; `evaluate-rule-async.spec.ts`, "runs a rule with no await as evaluateRule does, one compiled without the option too", "throws at the call for a rule, an input and options it does not take", "runs its onInit items by evaluateInit", and the rows of "evaluateRuleAsync and its signal (R10 to R12, for one rule)" |
| `runRuleTestAsync` | `evaluate-rule-async.spec.ts`, the rows of "runRuleTestAsync (R15)" |
| What `evaluateRule` and `runRuleTest` throw for a rule with an `await`; the status `'cancelled'`, a cancelled run's `error` and trace | `evaluate-rule-async.spec.ts`, "throws from evaluateRule, names the async version, and calls nothing", "throws from runRuleTest, names the async version, and calls nothing", "ends a wait when the signal aborts, though what it waits for never settles" |
| Limits: a promise with no `await`; the sink of the other two engines | `evaluate-rule-async.spec.ts`, "fails a run whose field gives a Promise with no await, and names the way to wait"; `rule-engine.spec.ts`, "fails the batch when the sink returns a thenable, with D1's message, and does not call its then (R10)"; `createSignalRuleEngine`'s engine is `createRuleEngine`'s |
| Limits: a wait that never ends | "ends a sink that awaits an earlier event, and not one that awaits an emit it makes after an await", "ends a run that waits, and runs no later calculation, rule, section or sink" |
| Limits: the engine's own `emit` after an `await` | "starts a chain for each emit() and init() it is called for after an await, which maxDepth does not stop"; "ends a sink that awaits an earlier event, and not one that awaits an emit it makes after an await", "ends an event whose sink awaits an emit it makes after an await, when its signal aborts"; "does not end a function that awaits an emit it makes after an await, until the signal of its event aborts"; "refuses an event at maxDepth, with its chain: %s", for the handed one |
| Limits: the facts | "calls facts once for its rules, and a rule after a wait reads what the host has changed in them" |
| Limits: what a cancellation does not undo or stop | "stops waiting for a sink, which goes on while the next event runs", "keeps a batch that was committed, and runs no later node of a sequence, under continue too" |
| The names of the exports | `src/export-list.spec.ts`, "names every export in a code span of the package README, or allowlists it", with `UNDOCUMENTED` empty |

- **Outcome** (written 2026-12-26, `m16-5b`, `m16-5a` re-cut after its code review). The README
  gains `## The async engine`, between the engine and `## Signals`: the factory and its options, an
  `await` in a calculation, what an event waits for, the queue and the promise, what an event
  causes, cancellation, and `evaluateRuleAsync` and `runRuleTestAsync`; two `ts` blocks, each with
  its case in `readme-examples.spec.ts`; and four entries in Limits: a wait with no end, which holds
  the queue; the engine's own `emit` made after an `await` (findings 4 and 5); facts changed in
  place (R5); and a deaf sink (R13). § 3.7's sentences are corrected where they are, and so are
  those on the statuses, the trace, `evaluateRule` and `runRuleTest`, which 0.5.0 makes false or
  short. No link into the repository is added, so `tools/published-links.txt` does not change.
  `UNDOCUMENTED` is emptied, and its `pending-readme` reason removed.

  Finding 4 is wider than a sink: a function a calculation awaits, that awaits an `emit` of the
  engine's own made after an `await`, does not end either. The README says so, and a row holds it.
  The loop of finding 5, measured on the prototype (M10), had no row on the engine, and has one now,
  with a bound of its own; and one reads the `signal` the sink is handed, with a signal and with
  none.

  The message of a thenable in `createRuleEngine` no longer says that async commit is planned: it
  names `createAsyncRuleEngine`. The one case that pins it is edited, as the maintainer allowed on
  2026-12-26, and no other case of `createRuleEngine` or `/signals` is. No other code changes; JSDoc
  does (below), and both of `/signals`' built files are byte-equal to the parent's.

  `m16-5a` ran its probes as predicted and stopped at its code review, with nothing committed
  (`../m16-5a/review.md`, `44c2a905…`): nothing Critical, no fault in the code, and two sentences of
  the README shown false by runs. An `await` anywhere else is not always `async-expression` (F1):
  inside a function that is not async it is no `await` but a name, so
  `ids.map((id) => await score(id))` does not parse, and, as the reviewing chat measured,
  `ids.map((id) => await (score(id)))` compiles, a call of a function named `await`. And an event
  emitted "while the engine is idle" starts before `emit` returns only once the earlier promises
  have settled (F2): the engine leaves its queue a turn after an event that waited for nothing. Both
  are reworded, each with a row; step 2's CHANGELOG line had the first, and step 3's JSDoc of `emit`
  the second, and are corrected here. The code is not changed for F2: R7's idle engine is one with
  no chain unsettled. Of the Minors, the first four are taken, in the README, and the second and
  third in the JSDoc too: the heading of the Limits entry on promises, the trace entry of an awaited
  `value`, the promise of an event cancelled in the queue, and an object whose `then` throws. The
  fifth is F2's new row, and of the sixth a guard's `await` has one. It had no second review.

  The probes, P1 to P11, each alone on `readme-examples.spec.ts`, `src/export-list.spec.ts`,
  `rule-engine.spec.ts` and `rule-engine-async.spec.ts`, 216 cases: the README's block not counted;
  the README naming no `AsyncRuleSinkContext`; the old message; a chain started during a wait
  counted one level deep; its promise resolved at once; no signal handed to the sink; a chain's
  promise that does not wait for what its event causes; `evaluateRuleAsync`'s signal not read; a
  report that does not say `cancelled`; an `await` that does not parse given the other code; and an
  engine that starts an event at once after one that waited for nothing. Every new case is red under
  at least one. Each red set was predicted by hand before the sandbox mirror ran it, and one was
  missed, by one case: P7 leaves the README's first example green, since no rule runs for the event
  it causes. P9 was added for that case, and P10 and P11 for `m16-5b`'s two. The CHANGELOG's
  `[Unreleased]` gains, under Changed, the line on the README, and its line on messages names the
  fourth ([SR11](../standing-rules.md#sr11)). `ROADMAP.md`'s package table and `CLAUDE.md` name the
  engine. Ships in `eval-rules` 0.5.0.

  The gate on the final tree: `eval-rules` 1105, from 1098, the seven cases added; `eval-core` 3688,
  `eval-signals` 478, `eval-forms` 589, `demo` 37 and `eval-template` 1151, unchanged; doc-links 530
  files, 4559 links, 29 published, 0 dangling; release-tags 67 rows, 77 tags, all annotated, 0
  failing.

### Step 6 — The demo page

One page under `features/rules/`: a rule that waits for a slow function, a sink that waits, a cancel
button and a timeout, with the queue and each event's outcome shown. Claude Code writes it and stops
for the maintainer's reading ([SR49](../standing-rules.md#sr49)).

- **Outcome** (written 2026-12-26). Two commits. **6a**, 2891acf (pack `m16-6a`): the page
  `features/rules/async-engine`, "The async engine: waits and cancellation", its example
  `async-engine.example.ts`, one registry entry, after the signals page's, and its smoke case. It
  runs the README's rule, `limit`, on an engine of `createAsyncRuleEngine`: its calculation awaits
  `score`, the sink waits for a save, and then emits `limit-saved`, for which no rule runs. Both
  waits are timers, set in the data. A table has a line for each event, with its depth and its
  state, and the page links the README's section. The page was an exact patch of Claude's, and not
  written by Claude Code as the step has it, as in Phase 15's step 5.

  The maintainer chose the page's shape before it was written, on 2026-12-26, each as recommended,
  via the question card, whose wording was Claude's: one table, in the order the events were
  emitted, where the alternative was two lists, the queue and the ended; a Cancel button for each
  event, where it was one for the running event, or one for all; the timeout a box in milliseconds,
  empty for none, where it was a second button with a fixed timeout, or a field in the data; and one
  event emitted as the page opens, where it was nothing until the button.

  Claude's own, and not put: the line of an event that waits in the queue says that its signal has
  aborted as soon as it has, since the engine reports the event only in its turn (D10); the line of
  a `limit-saved` that is queued has a Cancel button too, as it keeps its chain's signal (R10); and
  closing the page, or editing its data, aborts what is left.

  The values were read first from the built page, in a headless browser in the reviewing chat's
  sandbox. At the page's own waits, 1500 ms each: an event left alone is `committed`, and its
  `limit-saved` ends at depth 1; with a timeout of 1000 it is cancelled with a `TimeoutError`,
  outcome `none`, and with one of 2000, outcome `failed`, as its sink was waiting; an event whose
  timeout passes in the queue is cancelled in its turn; and so is a `limit-saved` held there past
  the timeout of its chain. The smoke case asserts no duration: a wait it needs to last is a minute
  long, and a cancellation ends it. No other plumbing. The maintainer read the page before the
  commit, as it opens, at 1000 and at 2000, and with a cancellation in the queue, and asked for no
  change (its pack's `reading.md`, in words Claude had suggested). The gate on 6a's tree:
  `eval-core` 3688, `eval-signals` 478, `eval-forms` 589, `eval-rules` 1105, `demo` 38, from 37, and
  `eval-template` 1151; doc-links 532 files, 4559 links, 29 published, 0 dangling; release-tags 67
  rows, 77 tags, all annotated, 0 failing.

  **6b**, this commit: the Outcome and the progress sweep. No register entry was opened or fixed.
  Ships in no package.

### Step 7 — The release commit

As [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing) and Phase 15's step 6. `eval-rules`
0.5.0 is a minor of a 0.x package. The release's comparison with npm's 0.4.0 covers both entries'
`.d.ts`: the main entry's gains names and widens the three open unions, and nothing is removed;
`/signals`' `.mjs` and `.d.ts` are expected byte-equal after line ends.

- **Outcome** (written 2026-12-27, `m16-7a`). `package.json`'s version is 0.5.0, and the CHANGELOG's
  `[Unreleased]` moves under `[0.5.0] - 2026-12-27`, npm's UTC date for a publish before 19:00
  Toronto time on 2026-12-27, which the maintainer gave before the patch was written; step 8
  corrects it if npm's differs.

  The heading's summary rests on a comparison with npm's 0.4.0 tarball, which the pack's `dts.txt`
  pins on the gate's build. With comments removed, the main entry's `.d.ts` loses four lines: the
  two unions' and the two export lists', each of which comes back longer; no export is removed, and
  six are added. The step's text above expected three unions to widen. Two do, `RuleStatus` and
  `RuleEngineErrorPhase`; `RuleEngineOutcome` did not have to, since a cancelled batch is `'none'`
  or `'failed'` (R13). `/signals`' `.mjs` and `.d.ts` are byte-equal after line ends, as expected.

  Each line under the heading was read against its paths before the patch was cut
  ([SR45](../standing-rules.md#sr45)), and `lines.mjs`, which the pack brings, runs 89 checks of
  them, on the build and, where a line contrasts, on 0.4.0. It has none for the line on time, the
  README's, the peers, and what the engines of `createSignalRuleEngine` give. One line was false on
  a path: step 3's, that any call of the engine's own `emit` which the running event does not cause
  starts a chain at depth 0. A call made in `onRun` or `onError` for an event the loop guard refused
  throws a `RangeError`, as the README and the JSDoc have it, and the line says so now. Two were
  missing, and are added under Changed. The two unions' says which TypeScript can stop compiling, as
  0.3.0's did for `'guard'`; `typecheck.py` compiles a host written for 0.4.0's lists against both,
  with no error and with six. And the synchronous run's cost, which the maintainer had accepted
  (step 4), is stated, with no figure, as he chose on 2026-12-27, as recommended, via the question
  card, whose wording was Claude's; the alternatives were to give the figures, and to leave it out.
  On the built bundles, in the reviewing chat's sandbox and not pinned, the medians were 1.07 to
  1.09 times 0.4.0's for `evaluateRule`, 1.28 to 1.33 for `emit` over 50 rules and 1.55 to 1.56 for
  a sequence of 50 rules of one calculation, near what steps 2 and 3 read.

  Of what earlier phases left for a release of this package, nothing is taken. The comment in
  `evaluateGuard` ([Phase 14's § 9](phase-14-plan.md#9-contract-after-this-lands)) and the wording
  of `maxDepth` in `SignalRuleEngine`'s JSDoc
  ([Phase 15's § 9](phase-15-plan.md#9-contract-after-this-lands)) are both in code files, which
  this commit does not change, and the second would change a `.d.ts` this release keeps byte-equal.

  The README is unchanged: it holds no publication sentence, and it links the demo site. So are
  `SECURITY.md`, `CONTRIBUTING.md` and the root `README.md` and `CHANGELOG.md`: none holds a
  sentence 0.5.0 makes false. `package.json`'s description is kept, as in 0.4.0. `CLAUDE.md`'s
  "Published at" is step 8's; the progress lines and the register history's *Unreleased* row say
  released, pending publish, and `docs/release-history.md` lists the phase under what shipped. No
  register entry was opened or fixed. The gate on the commit: `eval-core` 3688, `eval-signals` 478,
  `eval-forms` 589, `eval-rules` 1105, `demo` 38 and `eval-template` 1151; doc-links 532 files, 4563
  links, 29 published, 0 dangling; release-tags 67 rows, 77 tags, all annotated, 0 failing.

### Step 8 — The post-publish record

As Phase 15's step 7: after the publish and the annotated `eval-rules@0.5.0` tag, the Publication
status row, first, with its tag, the tag paragraph's counts, the register history's *Unreleased* row
made the release's, `CLAUDE.md`'s "Published at", and the progress sweep. Then the maintainer starts
the `Pages` workflow from `master` and reads the footer.

- **Outcome** (written 2026-12-27, `m16-8a`). One commit: Claude's exact patch, applied, gated and
  committed by Antigravity; docs only, no review. The release: 5f8247e pushed; `eval-rules` 0.5.0
  published from the `dist/` of `m16-7a`'s gate, at 2026-12-27 15:10 UTC by npm, so the CHANGELOG's
  date holds; `latest` is 0.5.0 and access public; the annotated tag `eval-rules@0.5.0` is on
  5f8247e and on the remote. The published tarball's ten files are those of a build of 5f8247e's
  tree in the reviewing chat's sandbox, file for file, after line ends.

  Step 7's code review, once (`../m16-7a/review.md`, `55099389…`), stopped nothing: no Critical, one
  Minor and three notes. M1: the commit message, and step 7's Outcome, said that `lines.mjs` ran
  each line under the heading, and it has no check for four. The reviewer ran or read those, and
  each held. The message was amended before the push, by the maintainer, with Claude's text
  (`m16-7a2`), on the same tree, so the gate and its `dist/` stood; the Outcome is corrected here.
  N1: the line on time names `evaluateRule` and `emit`, and the reviewer measured `evaluateInit` and
  `runRuleTest` slower too, in runs not pinned; the line is true, and kept. N2: a cancelled event
  the loop guard refuses is reported as refused, as the README has it. N3, that the async engine's
  message for the facts names `RuleEngine`, is step 3's reading, which a row pins.

  The Publication status row is first, with its tag; the tag paragraph counts it; the register
  history's *Unreleased* row is 0.5.0's, with a new empty one. `CLAUDE.md`'s "Published at" is
  0.5.0, and its package line says that Phase 16 added the async engine. No register entry was
  opened or fixed. The gate on the commit: `eval-core` 3688, `eval-signals` 478, `eval-forms` 589,
  `eval-rules` 1105, `demo` 38 and `eval-template` 1151; doc-links 532 files, 4564 links, 29
  published, 0 dangling; release-tags 68 rows, 78 tags, all annotated, 0 failing. The `Pages` deploy
  from `master` and the footer read follow this commit; step 9 records them.

### Step 9 — The retrospect

[§ 9](#9-contract-after-this-lands) and [§ 10](#10-retrospect), one retrospect for the phase
([SR7](../standing-rules.md#sr7)), and the state lines, as Phase 15's step 8.

- **Outcome** (written 2026-12-27, Revision 1). One commit (pack `m16-9a`): Claude's exact patch,
  applied, gated and committed by Antigravity; docs only, no review. After step 8's push the
  maintainer started the `Pages` workflow from `master` and read the footer: "Built from commit
  b5a0c1c", with `eval-core` 0.16.5, `eval-signals` 0.9.0, `eval-forms` 0.10.0, `eval-rules` 0.5.0
  and `eval-template` 0.1.0. The reviewing chat read the async engine's page there, on the site for
  the first time, with values step 6 read before its commit: the event the page opens with is
  `committed`, and its `limit-saved` ends at depth 1; with a timeout of 1000 an event is cancelled
  with a `TimeoutError`, outcome `none`, and with one of 2000, outcome `failed`; and one whose
  timeout passes in the queue says so there, and is cancelled in its turn. No console message.
  [§ 9](#9-contract-after-this-lands) is the contract after 0.5.0, and [§ 10](#10-retrospect) the
  retrospect.

  At this boundary the maintainer chose, via the question card, whose wording was Claude's, the
  backlog batch, [F17](../backlog-retired.md#f17) and [F33](../backlog-retired.md#f33), each a test gap that ships
  in no package, where Claude had recommended none; no rule promoted, and one working agreement
  added, as recommended; and Phase 20 as the phase after the batch, as recommended
  ([§ 10.5](#105-rules-weighed)). `CLAUDE.md`, the skill and `docs/README.md` name no active plan;
  `ROADMAP.md`, `docs/README.md` and `docs/release-history.md` list Phase 16 as complete;
  `docs/backlog-in-flight.md` records the batch; and the index rows and entries of the two name it,
  which widens this step's Files line with `docs/backlog.md`. No register entry was opened or fixed.
  The gate on the commit: `eval-core` 3688, `eval-signals` 478, `eval-forms` 589, `eval-rules` 1105,
  `demo` 38 and `eval-template` 1151; doc-links 532 files, 4614 links, 29 published, 0 dangling;
  release-tags 68 rows, 78 tags, all annotated, 0 failing.

## 5. Public API surface added

All from `@zvenigora/ng-eval-rules`. The names are D9's; from 0.5.0 their shapes are bound
([SR12](../standing-rules.md#sr12)).

| Symbol | Kind | Step |
| :--- | :--- | :--- |
| `CompileRuleOptions.asyncCalculations` | An optional boolean | 2 |
| `evaluateRuleAsync` | Function | 2 |
| `runRuleTestAsync` | Function | 2 |
| `createAsyncRuleEngine` | Function | 3 |
| `AsyncRuleEngineOptions` | Interface: `RuleEngineOptions`' fields, `sink` as R8 calls it | 3 |
| `AsyncRuleEngine` | Interface: `load`, and `emit` and `init` that return promises | 3, and their signal in 4 |
| `AsyncRuleSinkContext` | Interface: `emit` and `signal` | 3, and `signal` in 4 |
| `RuleStatus` | Gains `'cancelled'` | 2 |
| `RuleEngineErrorPhase` | Gains `'cancel'` | 4 |
| `RuleEngineReport.cancelled` | Optional, `true` or absent | 4 |

Nothing is removed or narrowed. `RuleStatus`, `RuleEngineErrorPhase` and the report are documented
as open to this. `createRuleEngine` and `createSignalRuleEngine` give none of the three new values.

## 6. Verification gates

The gate of [SR8](../standing-rules.md#sr8), unfiltered, after every step, over every project. A
green `test` is not a type-check ([SR9](../standing-rules.md#sr9)).

## 7. Risks

| Risk | What goes red |
| :--- | :--- |
| The published sync engine changes behaviour, by the shared core (D8) | Its existing cases, unedited, in steps 2 to 4, `/signals`' included |
| It becomes slower for a host that awaits nothing | Nothing in the gate: M3's figure, put with D8, and step 2's Outcome |
| A batch is committed after the cancellation | Step 4's rows, one for each place R11 names, and their probes |
| The engine stops for good | Step 3's row on the linked `emit`; finding 4's plain one is a limit the README states |
| A function `eval-core` refuses reaches a result | Step 2's rows on M6 |
| An unhandled rejection of the engine's own | Step 4's rows. [F17](../backlog-retired.md#f17): a spec sees one only through zone.js's hook, so each such row has a control that must be seen |
| A spec that waits on the clock is flaky | The rows wait on promises the spec resolves, and no row asserts a duration |

## 8. Questions

Three were put, each with its recommendation first, and are decided.

- **Q1, an event cancelled while it is in the queue** (step 4; M12). **Decided**, as recommended:
  D10. *Recommended*: it is reported, and its promise settles, when its turn comes, so the reports
  stay in the queue's order and no callback is called in the middle of another event. The cost: a
  timeout on one event does not bound the wait behind another that has none. *Alternative*: at once,
  when the signal aborts, with `onError` and `onRun` called then.
- **Q2, one core or two** (step 2; M3). **Decided**, as recommended: D8. *Recommended*: one, written
  as generators, with a sync and an async driver, so that a fix reaches both engines, and the
  published cases check it. The cost: the published sync run changes inside, and is slower, by 1.2
  to 1.4 times in the sandbox. *Alternative*: the sync files stay as they are, and the async run is
  written beside them, with the parts that do not wait shared.
- **Q3, the names** (step 2). **Decided**, as recommended: D9. *Recommended*: § 5's. *Alternatives*:
  `allowAwait` for `asyncCalculations`; `evaluateAsyncRule` and `runAsyncRuleTest`, after the
  factory's order.

## 9. Contract after this lands

Written by step 9, from the code at `5f8247e`, which the tag `eval-rules@0.5.0` names. It is what a
later minor of `eval-rules` starts from, and what a release of it keeps.

**What there is.** `@zvenigora/ng-eval-rules` 0.5.0 on npm, published 2026-12-27 by npm's UTC date,
its peers as 0.4.0's; the names of [§ 5](#5-public-api-surface-added), whose shapes are bound from
0.5.0 ([SR12](../standing-rules.md#sr12)); `createRuleEngine` and `createSignalRuleEngine`
synchronous, over a core the async engine shares (D8); `/signals`' built `.mjs` and `.d.ts` byte for
byte 0.4.0's (step 7); the README's `## The async engine`, each of whose `ts` blocks has a case in
`readme-examples.spec.ts` (step 5); and the demo's page "The async engine: waits and cancellation",
under `features/rules/`, on the site since its deploy from `b5a0c1c` (steps 6 and 9).

**What a later minor starts from**, and cannot change, is
[§ 3.6](#36-what-a-later-phase-needs-from-050s-shapes)'s table;
[§ 3.5](#35-out-of-scope-and-where-it-goes) lists what it can add. An async `/signals` engine still
has to decide what [Phase 15's § 9](phase-15-plan.md#9-contract-after-this-lands) left it: a change
the host itself makes while an event waits is found by the look at that event's end, and would count
as caused by it.

**A release of `eval-rules`** follows [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing).
Its `eval-core` peer stops below 0.17.0, as the other downstream packages' do, so an `eval-core`
0.17.0 releases it in the same commit, with its range raised ([SR42](../standing-rules.md#sr42)).

**Left open.** This phase opened no register entry and fixed none. The reviews' findings recorded
and not taken are these. Step 4's: an `onError` section can still run when reading the `message` of
what a rule threw aborts the signal, and a signal is checked by its shape, as R10 has it. Step 7's
N1: the CHANGELOG's line on time names `evaluateRule` and `emit`, and `evaluateInit` and
`runRuleTest` go through the same run. Of what earlier phases left open, nothing was taken:
[Phase 15's § 9](phase-15-plan.md#9-contract-after-this-lands) M-1, M-5, N-2 and N-3; and
[Phase 14's](phase-14-plan.md#9-contract-after-this-lands) comment in `evaluateGuard`, 6a's and 6b's
Minor 2, and the demo's value that wraps inside its number. That comment was to go with a commit
that changes `workflow-run.ts`; steps 3 and 4 changed the file and did not add it, a miss of
Claude's. The README's Limits state what this phase's design does not bound: a wait with no end and
no signal, a loop made with the engine's own `emit` after an `await`, facts changed in place, and a
sink that does not heed its signal.

## 10. Retrospect

Written in step 9, 2026-12-27 ([SR7](../standing-rules.md#sr7)). Like Phase 15's, it keeps what a
later plan can reuse; each step's Outcome in § 4 says what that step did.

### 10.1 What landed

`@zvenigora/ng-eval-rules` 0.5.0, published 2026-12-27 by npm's UTC date and tagged at `5f8247e`, in
eight steps and nine commits from 2026-12-25 to 2026-12-27, and this record; Revision 1 was a commit
of its own, `401c3b1`, on 2026-12-25.

| Step | Commits | Trailer | `eval-rules` cases |
| :--- | :--- | :--- | ---: |
| 1 | m16-1b, `0e34717` | Claude Opus 5.6 and Gemini 4 Neon | 975 |
| 2 | m16-2b, `f78290f`, the re-cut of m16-2a | Claude Opus 5.6 | 1024 |
| 3 | m16-3b, `5bff75e`, the re-cut of m16-3a | Claude Opus 5.6 | 1059 |
| 4 | m16-4c, `f8c40c0`, the re-cut of m16-4a and m16-4b | Claude Opus 5.6 | 1098 |
| 5 | m16-5b, `e208d84`, the re-cut of m16-5a | Claude Opus 5.6 | 1105 |
| 6 | 6a, `2891acf`, and 6b, `199668f` | Claude Opus 5.6, with Gemini 4 Neon for 6b | 1105; `demo` 37 → 38 |
| 7 | m16-7a, `5f8247e`, its message m16-7a2's | Claude Opus 5.6 | 1105 |
| 8 | m16-8a, `b5a0c1c` | Claude Opus 5.6 and Gemini 4 Neon | 1105 |
| 9 | This commit | This commit's | 1105 |

The other libraries' counts moved in no step ([SR10](../standing-rules.md#sr10)): `eval-core` 3688,
`eval-signals` 478, `eval-forms` 589 and `eval-template` 1151 from step 1 to this commit, and
`demo`'s moved in step 6 alone. No file under `modules/` outside `modules/eval-rules` changed, none
under `modules/eval-rules/signals`, and none under `tools/`. The register's live entries stayed at
27.

### 10.2 P-1, counted

[§ 0](#0-rules-the-plan-adds)'s rule, which is [SR51](../standing-rules.md#sr51), is marked where
[§ 2](#2-decisions--recorded-not-reopened) and [§ 3.7](#37-the-package) name it. What 0.5.0 refuses
or leaves out under it:

| # | What 0.5.0 refuses or leaves out | Where | Asked to lift by |
| ---: | :--- | :--- | :--- |
| 1 | An `await` anywhere but as a calculation's whole `value`, a program's last statement among them | R1 | — |
| 2 | A promise from a field with no `await` before it, which fails the run | R3 | — |
| 3 | The `emit` handed to the sink, once its event has ended | R8 | — |
| 4 | A signal of its own for an event the running one causes | R10 | — |
| 5 | Options that are not a plain object, such as an `AbortController`, whose signal is inherited | R10; step 2 | — |
| 6 | A signal for `runRuleTestAsync` | R15 | — |
| 7 | A key the options of `emit`, `init()` and `evaluateRuleAsync` do not define | § 3.6 | — |

This phase lifted two refusals that earlier releases shipped, each for the async functions alone: an
`await` in a calculation, refused since 0.1.0, and a thenable from the sink, refused since 0.2.0. A
guard whose value is a promise, which [Phase 14's § 10.2](phase-14-plan.md#102-p-1-counted) said
this phase could await, still fails its branch (R1 leaves every field but a calculation's `value`
synchronous).

### 10.3 How the commits ran

**Four of the five code reviews stopped a commit, each on sentences that a run showed false.**
`m16-2a`'s two were set right in the code: a run whose signal had aborted could end `'failed'` in a
browser, and a promise's own members could escape the wait. The other three were set right in the
words, with no fault found in the code: `m16-3a`'s three, `m16-4a`'s four and `m16-5a`'s two. The
release commit's review did not stop it, as Phase 15's did not: before each of the two, Claude had
read every line of the CHANGELOG's section against its paths, and this time ran most of them, by a
script the pack brought. Each re-cut had no second review. `m16-4b` was stopped by the agent before
its probes, on a clause its correction had added, and `m16-4c` corrected that clause.

**The commits were split by what they needed**, as in Phases 13 to 15. Every one was Claude's exact
patch, written and measured in the reviewing chat's sandbox and applied through the index with the
tree compared. Claude Code ran each pack that needed a new case, a probe sweep or the
`code-reviewer`, and the demo page, which the maintainer read before it was committed
([SR49](../standing-rules.md#sr49)); Antigravity ran the plan's commit, step 1's, 6b, step 8's and
this one.

### 10.4 Predictions that missed, and process traps

- **§ 3.3's order let a cancelled chain run without end.** The plan read the signal before the loop
  guard. A chain whose `onRun` emits for each report would then never reach the guard once
  cancelled. Step 4 reads the guard first.
- **D8's cost was put with a set of rules, and a sequence costs more.** § 1.3 timed 50 rules of one
  event, at 1.2 to 1.4; step 3 measured 1.45 to 1.57 for a sequence of 50, in the sandbox. The
  maintainer accepted it at step 4, and the CHANGELOG states it. A cost is measured on each shape
  the package runs.
- **A sentence named a state the reader cannot see.** "Nothing left to run", "had settled" and
  "idle" each had a path on which the engine's state was not what the words suggest (steps 4 and 5).
  What the engine reads, or what the host can see, is named in their place.
- **A list of the places a rule holds is a claim that it holds nowhere else** (steps 3 and 5). The
  rule is stated, and then "for example".
- **A false sentence passed its step's review, and was caught before the publish.** Step 3's
  CHANGELOG line on what starts a chain left out a call the loop guard's refusal makes throw; its
  own review did not find it, and the release's check of each line did (step 7).
- **A review's suggested wording was false too** (step 5), and was measured before it was used.
- **A correction adds sentences, and they need the same paths** (`m16-4b`): here, a batch with no
  effects.
- **An abort the browser dispatches is not one a script does.** Microtasks run between a timeout
  signal's listeners, so a host's rejection can be heard first (step 2). A spec sees only the second
  kind, and uses a signal, by shape, that is marked aborted before it is heard.
- **What a record says ran is a claim as well.** Step 7's commit message and Outcome said that a
  script ran every line, and it ran most; step 8 corrected the Outcome, and the message was amended
  before the push.
- **Step 7's text expected three unions to widen, and two did.**
- **Probe predictions** ([SR16](../standing-rules.md#sr16)): every probe on the maintainer's machine
  turned red the rows predicted for it. Step 2's first 31 had no prediction by hand before the
  sandbox's, a lapse of Claude's; the hand counts of steps 3, 4 and 5 missed in four probes, each
  recorded in its Outcome or its re-cut.

What held: every decision of § 2, none of which was changed; step 1's rows, none of whose results
moved; the published cases of `createRuleEngine` and `/signals`, unedited but for the one message
the maintainer allowed; the synchronous engine, alike but for the messages that changed, over 20,000
random sets of rules on 0.4.0's bundle and on step 3's and step 4's, in the sandbox and not pinned;
`/signals`, byte for byte npm's 0.4.0 in the release commit's build; and the CHANGELOG's date, which
was chosen with the publish's hour.

### 10.5 Rules weighed

The rule of § 0, the rule the reviews applied, the candidate the last three retrospects declined,
and the agreements of 2026-11-25 were weighed against the steps they governed. The rule texts are in
`docs/standing-rules.md`, each with its *Origin* and *Red*.

| Candidate | Decision | Reason | *Origin* in this plan |
| :--- | :--- | :--- | :--- |
| P-1, where the design leaves a reading open, the release ships the stricter one | **Stands as [SR51](../standing-rules.md#sr51)**, unchanged | Marked at each use (§ 10.2) | § 0; § 10.2 |
| [SR45](../standing-rules.md#sr45), a shipped sentence claims no more than its witnesses run | **Stands**, unchanged | Four reviews stopped on it before a commit, and its sentence on the release step left the release's review nothing to stop on (§ 10.3) | § 10.3; § 10.4 |
| A step that changes a flow re-reads every shipped sentence about that flow, not only its new ones, and measures a review's suggested wording before shipping it | **Not put again**, after three declines | The agreement below asks for what it was after, by a script and not a reading | § 10.4 |
| Before a pack with new README, CHANGELOG or JSDoc text goes to its review, Claude runs a script with checks for its sentences, on the paths their words reach; the pack brings the script and its output, and names each sentence it has no check for | **Added to the working agreements**, not promoted, the maintainer's decision at this step, as recommended | The two release commits whose lines were checked first passed their reviews, and the first cut of each of the other seven reviewed in Phases 15 and 16 did not. It is used for a phase before it is weighed as a rule | § 10.3; § 10.4 |
| The working agreements of 2026-11-25 | **Kept as agreements**, with the one above | They held: no commit had a second review (§ 10.3) | § 10.3 |

At this phase boundary the maintainer chose the backlog batch ([SR48](../standing-rules.md#sr48)):
[F17](../backlog-retired.md#f17), an unhandled rejection that no spec sees, and [F33](../backlog-retired.md#f33),
two collector cases that have failed and passed on one tree, each a test gap, so no package
releases. Claude had recommended no batch, as none of the live entries is past the fix bar; the
other alternative put was [A67](../backlog.md#a67). F17's fix is a decision not yet made, and comes
first. The phase after the batch is Phase 20, documentation in two sets, as recommended; the
alternatives put were Phase 7, an async `/signals` engine in `eval-rules` 0.6.0, and
[E13](../backlog.md#e13)'s two minors. It has no design session and no plan, and its session reopens
[Phase 11's § 3.1](../documentation/phase-11-plan.md) D1 first.
