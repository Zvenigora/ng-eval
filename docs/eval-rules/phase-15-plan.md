# Phase 15 Plan — `@zvenigora/ng-eval-rules` 0.4.0, the `/signals` entry point

**Status: Revision 1, complete: steps 1 to 8 done, `eval-rules` 0.4.0 published 2026-12-25.**
[§ 10](#10-retrospect) is the retrospect. Step 1 ran [§ 1.3](#13-mechanism-questions-measured)'s
measurements again on the maintainer's machine and made the plan active.

The design is one line of [`design-session.md`](design-session.md)'s
[§ 2.8](design-session.md#28-the-package-and-its-releases), "a value-change event source, which
calls `emit` when a signal changes", with [§ 2.3](design-session.md#23-the-three-ports)'s ports,
[§ 2.6](design-session.md#26-the-engine)'s loop guard, and questions Q3, Q39, Q53 and Q57. It starts
from the engine as Phase 14 left it, [`phase-14-plan.md`](phase-14-plan.md)'s
[§ 9](phase-14-plan.md#9-contract-after-this-lands), whose
[§ 3.9](phase-14-plan.md#39-what-phases-15-and-16-need-from-030s-shapes) says this phase needs
nothing new from 0.3.0's shapes. This plan's own questions, D1 to D7, were decided by the maintainer
on 2026-12-23, each as recommended, via the question card, whose wording was Claude's.
[§ 2](#2-decisions--recorded-not-reopened) holds them, and the readings that follow from them, which
are Claude's and were not put as questions. D8, the names, and D9, the order, were
Q2 and Q1, decided the same way on the same day, before step 2 was committed.

A statement here about how Angular or `eval-rules` 0.3.0 behaves is a row of
[§ 1.3](#13-mechanism-questions-measured), or it says it is a prediction. Revision 1's rows ran in
the reviewing chat's sandbox; step 1 ran them again on the maintainer's machine, on the bundles its
gate built, and pinned the script and its outputs in the pack `m15-1a`
([SR47](../standing-rules.md#sr47)). No row's result changed; M5's fixture did.

**No question is open**: [§ 8](#8-questions) holds the two that were, and what was decided.

This phase ships **one release, `eval-rules` 0.4.0**, and no other package's. The package gains a
second entry point, `@zvenigora/ng-eval-rules/signals`, and a peer, `@angular/core` (D4). The main
entry's code does not change: its built bundle and its types are expected to stay 0.3.0's (a
prediction from M14, which step 6 checks).

## 0. Rules the plan adds

- **P-1** is [SR51](../standing-rules.md#sr51), not restated here. Each use is marked **P-1** where
  it is made.

## 1. Current state

### 1.1 What exists today

- Published: `eval-core` 0.16.4, `eval-signals` 0.9.0, `eval-forms` 0.10.0, `eval-rules` 0.3.0 and
  `eval-template` 0.1.0. `eval-rules`' peers are `@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and
  `acorn-walk` `^8.3.0`, and it has one entry point.
- `createRuleEngine({ facts, sink, … })` returns an engine with `load`, `emit` and `init`. `facts`
  returns a plain object. An `emit` made while the engine runs an event, from a port or a callback,
  is caused by that event: it is queued one level deeper in the chain, and the loop guard refuses an
  event whose chain holds `maxDepth` events, 16 by default.
- `eval-forms` ships more than one entry point from one package, `/signals` among them, so the
  build, the path alias, the specs' configuration and the export lists of a second entry have a
  model in the workspace.

### 1.2 Findings that shape the plan

1. **An Angular `effect` that calls `emit` is not enough, and can hang the page** (M3). A rule that
   writes a signal it watches is seen only when the effect runs again, after its event has ended, so
   the next event starts a new chain at depth 0. The loop guard never refuses it, and Angular does
   not stop the effect: the prototype ran past 3,000 events in one flush, and only its own cap ended
   it. Looking at the signals again inside the sink makes the write an event caused by the running
   one, and the loop guard refuses the seventeenth. So the entry point has to own a call the engine
   makes: D1.
2. **A look that throws would report a committed batch as failed** (M11). After the sink, a watched
   `computed` that throws as it is read throws out of the engine's call of the sink, and the engine
   takes that for the sink's failure. R9 keeps a look's error away from the batch.
3. **What a callback writes for a refused event must not start a chain** (M4). `onRun` and `onError`
   are called for the event the loop guard refused, and an `emit` made there throws a `RangeError`.
   Left unrecorded, the write is found by the effect, which starts a new chain at depth 0, and so
   again without end. R6 records it and emits nothing.
4. **The engine refuses `eval-signals`' signal context as its facts** (M12), and reads a signal
   inside a plain object as the function it is. So the entry has no use of `eval-signals`, and its
   default facts hold values, not signals: D4 and D5.
5. **`emit` has to run untracked** (M5). Tracked, an effect that calls it subscribes to every signal
   the facts read.
6. **A trigger's `match` reads the payload's names as an array pattern** (M2):
   `{ "keys": ["total"] }` matches a payload whose `keys` holds `total`, among others, and
   `{ "keys": "total" }` matches none. The README says so beside the event.
7. **Three loops stay outside the guard**: a write made after the callbacks returned, by a promise,
   which is a new chain in a later flush (M9); a host's own `effect` that writes a watched signal in
   answer to a rule's write, which is a new chain in the same flush and can run without end (M10);
   and two engines, each of which writes a signal the other watches, which is M10's shape with an
   engine in place of the host's effect (step 3's review). The engine calls none of them, so it
   cannot count them. The README's limits name each.

### 1.3 Mechanism questions, measured

Run on the sandbox's bundles, built from e924001 (the `eval-rules` bundle's SHA-256 `10266a5c…`,
`eval-core`'s `9d2faf4c…`), under Node v22.24.0, with `TestBed` over jsdom, a zoneless application
and a prototype of the factory, once on Angular 22.2.3 and once on 19.0.0, the lowest the peer range
admits: the outputs are the same but for the line that names the version, the scripts differing in
how each version's test platform is set up. M14 is a build of the workspace, on its Angular alone.
Revision 1's run was not pinned ([SR47](../standing-rules.md#sr47)); step 1's, below the table, is.
"Flush" is a run of the application's effects.

| Row | Question | Result |
| :--- | :--- | :--- |
| M1 | Two signals set three times before a flush; set and set back; a change between creation and the first flush; no change | One event naming both; none; one; none |
| M2 | A trigger's `match` on the payload's `keys`: `['a']`, `'a'`, `['a', 'b']`, when `a` changed | Matches; does not; matches |
| M3 | A rule that writes the signal it watches, with an effect alone, and with a look inside the sink | Every event at depth 0 and no end but the script's cap, at 3,000 events in one flush, with no error from Angular or the engine; 17 events, the last refused, phase `'loop'`, `a` written 16 times |
| M4 | `onRun` that writes a watched signal for every event it is called for | When the refused event's write is recorded and not emitted, 17 events, the last refused, and the next flush adds none; when it is left for the effect to find, a new chain after each refusal, and no end but the script's cap, at 500 events |
| M5 | A host's effect that calls `emit`, on `createRuleEngine` and on the prototype, which runs it untracked; then a change of a signal that only the facts read | The effect runs again; it does not |
| M6 | An object mutated in place and set again, under `equal: () => false` | The effect runs, and a comparison by `Object.is` finds no change |
| M7 | `onRun` throws, in an event the effect emitted | The flush throws it, and the next change is an event |
| M8 | A sink that writes a watched signal and then throws, with a look after it | The batch is `'failed'`, and the write is an event at depth 1 |
| M9 | A sink that starts a promise, which writes a watched signal | One event in the flush; the later ones are at depth 0 |
| M10 | A host's effect that sets the watched signal whenever the rule's effect wrote another | Every event at depth 0 and no end but the script's cap, at 2,000 |
| M11 | A sink that makes a watched `computed` throw, with a naive look after it | The batch the sink took is reported `'failed'`, phase `'commit'`, and the `computed`'s error is the one reported |
| M12 | `createSignalContext`'s context as the facts; a signal in a plain object of facts | Phase `'facts'`, "these are an EvalContext"; the rule reads a function |
| M13 | The factory outside an injection context and with no `injector`; inside a `computed`; its injector destroyed | Angular's NG0203; Angular's NG0602; no later change is an event |
| M14 | A `signals/` entry in the workspace, importing the main entry by its name, built and linted | Both entries build; the main entry's `.mjs` and `.d.ts` are byte-equal to the build without it; lint is red until `peerDependencies` holds `@angular/core`, and then green, with no change to the module boundaries |
| M15 | A signal set, and then the host's `emit('save')`, before a flush, with a look before the `emit` and without | `valueChanged` and then `save`, each at depth 0; `save`, and then `valueChanged` as caused by it, at depth 1 |
| M16 | A signal set, and then the host's `init()`, with no look before it | The `init()` call, and then `valueChanged` as caused by it, at depth 1 |

**Step 1's run** (the pack `m15-1a`, 2026-12-23). `measure.mjs`, one script for every row but M14,
whose output names the row on each line, on the bundles the gate built at c79a8c3, under Node
v26.4.0 on Windows: once on the workspace's Angular, 22.2.3, and once on 19.0.0, installed from a
pinned lockfile in a folder outside the repository. The three bundles' SHA-256s are those of the
sandbox's run of the same script, and both outputs are that run's from their second line on. The
script replaces Revision 1's two, and M5 is the row whose fixture changed: Revision 1's was the
prototype's own effect, tracked and untracked, and the script runs one effect of a host's on 0.3.0's
engine and on the prototype. The result is the same. M14 was not run again: step 2 builds the entry.
Step 1's commit body pins the script and the outputs.

## 2. Decisions — recorded, not reopened

Decided by the maintainer on 2026-12-23, each as recommended, via the question card. Each was put
with its alternative stated, and the cards' wording was Claude's.

| # | Question | Decided | Alternative put |
| :--- | :--- | :--- | :--- |
| D1 | What the entry point exports | An engine factory, `createSignalRuleEngine({ signals, sink, … })`: it wraps the host's sink, so the loop guard counts a rule's write to a watched signal with nothing asked of the host | A watcher on the host's engine, `watchSignals(engine, signals)`, returning `{ check, destroy }`, whose `check()` the host's sink calls |
| D2 | Several watched signals change before Angular runs its effects | One event, `'valueChanged'`, whose payload, `{ keys: [...] }`, holds every changed name | One event for each signal |
| D3 | What the host can ask to be watched | A record of signals only; a field of a model signal is given as `computed(() => model().total)`; a later minor can add more | Also one model signal, whose top-level keys are watched |
| D4 | The peers the entry point adds | `@angular/core` only. **It departs from the design**, whose § 2.8 has an optional `eval-signals` peer, which nothing here would use (finding 4) | Also an optional `eval-signals`, kept for a later use |
| D5 | The rules' facts | The watched signals' values, by name, unless the host gives `facts` | `facts` always required, as in `createRuleEngine` |
| D6 | The signals' first values, when the engine is created | No event: the host calls `init()`, or emits, when it is ready | An option that emits one event naming every signal |
| D7 | What counts as a change | A value that is not `Object.is` to the one the engine last saw: set and set back between two looks is no event, and neither is an object mutated in place | Any notification by Angular |
| D8 | The names (Q2) | `createSignalRuleEngine`, `SignalRuleEngineOptions`, `SignalRuleEngine`, the options `signals` and `injector`, and `destroy()` | `createRuleEngine` again, from the `/signals` path, with the same types' names as the main entry's |
| D9 | A change not yet seen when the host calls `emit` or `init()` (Q1) | `emit` looks first, so the change runs before the host's event, as its own chain; `init()` does not, so a rule's `onInit` runs first, and the change follows it | Neither looks first: the change follows the host's event, counted as caused by it |

**Readings that follow**, Claude's, not put as questions. A reading is a published behaviour, so
each is a row of the step that builds it.

- **R1, the options.** Every field of `RuleEngineOptions`, with `facts` optional (D5), and two more:
  `signals`, required, and `injector`, optional. `signals` is a plain object with at least one own
  key (**P-1**), each key an enumerable string and each value a signal; it is read once, at
  creation. A mistake throws a `TypeError` that names `createSignalRuleEngine`, and an own key that
  no field defines throws, as in `createRuleEngine`, whose own checks pass through.
- **R2, the engine.** `load`, `emit` and `init`, as a `RuleEngine`'s, and `destroy()`. Frozen. A
  `SignalRuleEngine` is a `RuleEngine`.
- **R3, its life.** It is created in an injection context, or with `injector`; without either,
  Angular's NG0203 passes through (M13). It stops watching when that injector is destroyed or
  `destroy()` is called, whichever is first. The engine still runs what the host emits after that,
  and looks at no signal but through its facts.
- **R4, the event.** The name is `'valueChanged'`, fixed (**P-1**: an option is additive). The
  payload is a frozen `{ keys }`, `keys` a frozen array of the changed names in `signals`' order. It
  holds no value, new or old: a rule reads the facts (**P-1**).
- **R5, a look.** The engine reads every watched signal, untracked, compares each value with the
  last a look saw (D7), records the new ones, and emits one event when any differs. It looks when
  Angular runs its effect, before an `emit`'s event (R10), and at the end of each event and `init()`
  call, after `onRun`, whether the callbacks returned or threw (M8). Until step 3 this reading had a
  look after each call of `sink`, `onRun` and `onError`: that step's Outcome says why it is one.
- **R6, the loop guard.** What a look finds at the end of an event is an event caused by that one,
  one level deeper in its chain, so the bound and the chain `onError` is given are 0.2.0's. A look
  made for a refused event records and emits nothing (finding 3): that write is no event, then or
  later.
- **R7, untracked.** `emit`, `init` and the effect's own event run untracked, so an effect of the
  host's that calls `emit` does not subscribe to what the facts read (finding 5).
- **R8, the default facts.** A new plain object for each call, an own property for each name,
  holding the signal's value at that moment, so a workflow's later node reads what an earlier one
  wrote. A host's `facts` replaces it whole. The format's reserved names and the prefixes of
  `colonIdentifiers` apply to a signal's name as to any fact's.
- **R9, a watched signal that throws** (finding 2). A look takes it as unchanged and keeps the value
  it last saw, so it neither fails a batch nor hides another signal's change. The effect's own look,
  once its event has run, throws the first such error to Angular, which reports it as any effect's.
  Under the default facts, a rule's event meets it as `facts` that throw, phase `'facts'`.
- **R10, order** (D9). The host's `emit` looks first, and what it finds is an event of its own
  chain, queued before the host's. `init()` does not look first.
- **R11, the peer.** `@angular/core` `>=19.0.0`, required and not optional: `eval-core`'s own peer
  is the same range, so an install that satisfies `eval-core` satisfies it.

## 3. Design of 0.4.0

### 3.1 Where each part lives

`modules/eval-rules/signals/`: `ng-package.json`, `src/public-api.ts`, and
`src/lib/signal-rule-engine.ts` with its spec. It imports the main entry by its package name, as
`eval-forms`' second entries do, and only what that entry exports, so no internal of `eval-rules` is
copied into it. Beside it: the path alias in `tsconfig.base.json`, `signals/**` in the package's
`tsconfig.lib.json` and `tsconfig.spec.json`, the peer in `package.json`, and the export-list spec
of each of the five packages, whose list of specifiers mirrors the aliases. The module boundaries do
not change (M14).

### 3.2 The factory

```ts
const total = signal(100);
const discount = signal(0);

const engine = createSignalRuleEngine({
  signals: { total, discount },
  sink: (effects) => {
    for (const { args } of effects) {
      discount.set(args[0] as number);
    }
  },
  effects: { setDiscount: {} },
});
engine.load(rules);
```

A rule with the trigger `{ "event": "valueChanged", "match": { "keys": ["total"] } }` runs once
after `total` changed, reads `total` and `discount` as facts, and its write to `discount` is the
next event, caused by the first, which this rule does not run for.

### 3.3 One change, to its end

1. The host sets one or more watched signals. Nothing runs yet.
2. Angular runs the effect. A look finds the changed names and emits `valueChanged` (R4, R5), at
   depth 0.
3. The engine runs the event as 0.3.0 does. A workflow's later node reads what an earlier one's
   batch wrote, through the facts, and no look sees it before the event ends, unless a callback
   calls `emit`, which looks first (R10), or runs Angular's effects.
4. `onRun`, and a look: what it finds, whichever callback wrote it, is queued as one event caused by
   this one (R6). Then the queue, each event as step 3.
5. The effect ends. Angular runs it again for the writes made meanwhile, which the looks have
   already seen, and it finds nothing.

An event the host emits runs the same way from step 3, with no effect needed.

### 3.4 Failures

The engine's `onError` and its phases are 0.3.0's. No phase is added: a look has no phase, since it
fails nothing (R9). What `onRun` or `onError` throws is rethrown by the outermost `emit`, as in
0.3.0, and in an event the effect emitted that reaches Angular as the effect's error (M7).

### 3.5 Out of scope, and where it goes

| Not in 0.4.0 | Goes to |
| :--- | :--- |
| A model signal watched whole (D3) | A later minor |
| An option for the event's name; the values, new or old, in the payload (R4, P-1) | A later minor |
| An event for the first values (D6) | A later minor |
| A change that `Object.is` does not see (D7) | A later minor, as an option |
| A rule as a `computed`; timer and route event sources | [E7](../backlog.md#e7), unscheduled |
| Watching the signals of an engine `createRuleEngine` made (D1) | A later minor, when asked for |
| An asynchronous sink | Phase 16 |

### 3.6 What Phase 16 needs from 0.4.0's shapes

| Later need | What 0.4.0 must already be |
| :--- | :--- |
| An async sink, awaited, and a look after it settles | R5's look is made at the end of the event, after `onRun`, and a thenable is refused, as in 0.3.0. The look stays there, after the await |
| `emit` returning a promise from an async engine | `SignalRuleEngine` extends `RuleEngine`, so it follows |

### 3.7 The package

The README gains a section on the entry point in step 4; its Install lists the new peer in step 2,
since `public-api.spec.ts` holds Install to the manifest's peers.
`CLAUDE.md` and `ROADMAP.md` say what the package exports from which entry in the step that makes it
so. The CHANGELOG names the new peer, though an install does not change (R11).
[SR42](../standing-rules.md#sr42) is not engaged: no `eval-core` range moves.

**Sentences of 0.3.0 that 0.4.0 makes false** are looked for in each step's pre-flight. Known now:
the README's Install and `CONTRIBUTING.md` or `CLAUDE.md` where they say which packages have more
than one entry point.

**P-1 in this phase**: R1's empty record, R4's fixed name and R4's payload.

## 4. Work breakdown

One step per session and per commit ([SR2](../standing-rules.md#sr2),
[SR34](../standing-rules.md#sr34)); the gate after each ([SR8](../standing-rules.md#sr8)); the
`code-reviewer` before each commit that changes a file under `modules/` or `tools/`
([SR33](../standing-rules.md#sr33)), but for the files under `apps/demo` in step 5
([SR49](../standing-rules.md#sr49)). Behaviour is written test-first
([SR13](../standing-rules.md#sr13)), and every new check gets a probe, applied alone and read case
by case ([SR15](../standing-rules.md#sr15), [SR16](../standing-rules.md#sr16)). `eval-rules`' count
moves in steps 2 to 4, and `demo`'s in step 5; the other projects' counts do not move
([SR10](../standing-rules.md#sr10)). No step publishes a timing.

The `step` skill reads a plan's state from this table and from the last step with a recorded
**Outcome**: each step's section ends with that bullet, written in the step's own commit. Every
step's list holds this plan, the skill, and the lines that say which step is next, in `CLAUDE.md`,
`ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`. A step
that adds a line under the CHANGELOG's `[Unreleased]` names it in its Outcome
([SR11](../standing-rules.md#sr11)). A new export enters `src/export-list.spec.ts`' `UNDOCUMENTED`
until step 4.

| Step | Subject | Files | Ships in |
| :--- | :--- | :--- | :--- |
| 1 | The measurements pinned, the plan active | This plan, the skill, `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | No package |
| 2 | The entry point, the options and the facts | `modules/eval-rules/signals/` (new), `package.json`, `tsconfig.lib.json`, `tsconfig.spec.json`, `tsconfig.base.json`, the export-list spec of each of the five packages, the README's Install, `CHANGELOG.md`, `.claude/agents/code-reviewer.md`, `docs/backlog.md` (F16's sentence on the peers) | `eval-rules` 0.4.0 |
| 3 | The looks | `signal-rule-engine.ts` and its spec, `CHANGELOG.md` | `eval-rules` 0.4.0 |
| 4 | The README | `modules/eval-rules/README.md`, its examples' spec, `signals/src/lib/signal-rule-engine.spec.ts` for the rows its limits lacked, that file's JSDoc for the sentences the step's review corrected, `src/export-list.spec.ts` (`UNDOCUMENTED` emptied), `CHANGELOG.md`, `tools/published-links.txt` if a link into the repository is added | `eval-rules` 0.4.0 |
| 5 | The demo page | Under `apps/demo/src/app/features/rules/`: one page and its spec, `registry.ts`, and the files Phase 14's step 7 changed | No package: the demo ships in none |
| 6 | The release commit | The previous release commit's list (`eval-rules` 0.3.0's, eda8156), adapted | The release, `eval-rules` 0.4.0 |
| 7 | The post-publish record | As Phase 14's step 9 | No package |
| 8 | The retrospect | § 9 and § 10 of this plan, `docs/standing-rules.md` if a rule is promoted, `docs/backlog.md` for the batch chosen at this boundary, the state lines | No package |

How each commit runs follows the 2026-11-25 agreements: steps 2 to 4 are exact patches Claude writes
and measures in its sandbox, run by Claude Code with its probes and the `code-reviewer`; step 5 is a
page by Claude Code, which stops for the maintainer's reading, then its Outcome by exact patch; step
6 is Claude Code's, with the `code-reviewer`; step 1's run and commit, 7 and 8 go to Antigravity.

### Step 1 — The measurements pinned, the plan active

- Run [§ 1.3](#13-mechanism-questions-measured)'s scripts on the bundles the gate builds, on the
  maintainer's machine, alone, on the workspace's Angular; output into `m15-1a`. The 19.0.0 arm runs
  in a scratch install outside the repository. Pin the scripts and their output by SHA-256 in the
  step's commit body ([SR47](../standing-rules.md#sr47)). Write into § 1.3 any row that differs from
  Revision 1's, and read § 2 against the rows: a decision a row now contradicts goes back to the
  maintainer, and is not adjusted in place.
- Grep the register for entries that send work to Phase 15.
- Point `CLAUDE.md` and the skill at this plan as the active one; `ROADMAP.md`, `docs/README.md`,
  `docs/release-history.md` and `docs/backlog-in-flight.md` name step 1 done and step 2 next. Record
  the gate's baseline counts.

**Exit criteria**: every row of § 1.3 but M14 ran on the gate's bundles, on both versions of
Angular, and each output's first line names its Angular and its Node; no decision of § 2 is
contradicted, or the step stopped; doc-links and release-tags are green; the gate is green with
every project's count unchanged.

**The wrong implementation** ([SR20](../standing-rules.md#sr20)): a row copied from Revision 1
without its script run on the gate's bundles.

- **Outcome** (2026-12-23, Revision 1). Every row of § 1.3 but M14 ran again in `m15-1a`, on the
  gate's bundles built at c79a8c3, under Node v26.4.0, on Angular 22.2.3 and 19.0.0 (§ 1.3, "Step
  1's run"). No row's result differs from Revision 1's, M5's fixture was made again, and no decision
  of § 2 is contradicted. No entry in the register sends work to this phase: [E7](../backlog.md#e7)
  names its event source only as what a rule as a `computed` and other event sources would sit
  beside, and stays unscheduled. `CLAUDE.md`, the skill, `ROADMAP.md`, `docs/README.md`,
  `docs/release-history.md` and `docs/backlog-in-flight.md` name this plan active, step 1 done and
  step 2 next, and `ROADMAP.md`'s table of phases gains Phase 15's row. The gate on the final tree,
  the counts steps 2 to 8 start from: `eval-core` 3611, `eval-signals` 478, `eval-forms` 589,
  `eval-rules` 910, `demo` 36 and `eval-template` 1151, unchanged; doc-links 521 files, 4409 links,
  29 published, 0 dangling; release-tags 65 rows, 75 tags, all annotated, 0 failing. Ships in no
  package.

### Step 2 — The entry point, the options and the facts

D3 to D5, D8, R1, R2 but `destroy()`, R8 and R11. The factory checks its options, builds the default
facts and returns an engine that runs what the host emits. It watches nothing until step 3, which no
published sentence promises, as the step ships in no release on its own.

**Exit criteria**, each a failing assertion before the code: the entry builds and the main entry's
`.mjs` and `.d.ts` are byte-equal to the parent's; importing the main entry alone gives no name of
the new one; a `signals` that is absent, not a plain object, empty, keyed by a symbol or a
non-enumerable name, or holding a value that is not a signal, throws a `TypeError` naming the
factory and the key, and so does an unknown option; each option of `createRuleEngine` reaches it, a
wrong one with its own message; a rule reads each watched signal's value by name, one named with a
colon under `colonIdentifiers` included; a second call of the facts reads the new values, so a
workflow's second node reads what the sink wrote for the first; a host's `facts` replaces the
default whole; a signal added to the record after creation is not read.

**Probes**: the facts holding the signals and not their values; the facts built once, at creation;
the host's `facts` merged with the default; the empty record accepted; the record read again at each
call.

- **Outcome** (written 2026-12-23, `m15-2c`, `m15-2a` re-cut after its code review and `m15-2b`
  after its probes). The package has a second entry point, `@zvenigora/ng-eval-rules/signals`, which
  exports `createSignalRuleEngine` and its two types (D8). The factory checks its options, reads the
  record of signals once, and gives an engine of `createRuleEngine`'s, whose facts, unless the host
  gives `facts`, are the signals' values by name (D5, R1, R8); it watches nothing yet. Built on the
  parent and with the step in the reviewing chat's sandbox, the main entry's `.mjs` and `.d.ts` are
  byte-equal, and the pack reads their SHA-256 again from its own build.

  Readings, Claude's: `injector` is accepted and checked, as an object with a `get` method, and
  nothing uses it before step 3 (R3); nor does this step run anything untracked, which is R7's, step
  3's. `SignalRuleEngine` is an alias of `RuleEngine` until step 3 gives it `destroy()`. A `facts`
  of the wrong type gets `createRuleEngine`'s message, which calls it required, as it is there (R1).
  The entry point has its own check for a plain object and its own words for a shape, since the main
  entry exports neither and does not change; it copies no other internal. That a signal that throws
  is `facts` that throw, R9's last sentence, follows from the default facts, and has its row here.

  Revision 1's Files line missed three things, and [§ 4](#4-work-breakdown)'s row names them: the
  export-list specs of the other four packages, each of which holds a copy of the aliases and is red
  without the new one; the README's Install, which `public-api.spec.ts` holds to the manifest's
  peers, and which said the package imports nothing from `@angular/core`; and the `code-reviewer`'s
  item on the package's dependencies, which called that peer a finding. The review found a fourth,
  F16's sentence on the peers. The public-API specs do not change: the F11 case of
  `export-list.spec.ts` reads every import of the README against its own entry point. The three
  names enter `UNDOCUMENTED`, with the `pending-readme` reason back until step 4.

  `m15-2a` ran its probes as predicted and stopped at its code review, with nothing committed:
  nothing Critical, and two JSDoc sentences shown false. The module's header called each exit
  criterion a row of its spec, where two are rows elsewhere or none: the claim is cut. The `facts`
  option's said that, over a host's `facts`, a rule reads a signal's value only where they hold it,
  and a declared function and a payload can give it one: it speaks of the names in `signals` as
  facts now. Of the Minors, taken: an option read through `Object.prototype`, which
  `createRuleEngine` does not do (M-1), and a row for it; a row for the default facts being a new
  object at each call (M-2); the CHANGELOG's shape of `injector` (M-3); F16's sentence on the peers
  (M-6); the README's count of entry points (M-7); the `code-reviewer`'s lists (M-8); and an
  `injector`'s message (N-1). M-4 goes to step 3. Kept: a missing `sink` and a `facts` of the wrong
  type get `createRuleEngine`'s messages (M-5), a function with a `get` method is refused (N-2), and
  an error of the host's own getter passes through (N-3).

  The probes, P0 to P23 (the five named above are P1 to P5, and P22 and P23 are M-1's and M-2's),
  were each predicted by hand before the sandbox mirror ran them. Two predictions missed, both
  Claude's: P7, which takes a `facts` of `undefined` as given, reddens the row that defines every
  option of `createRuleEngine` too; and P23, whose `Object.assign` takes a value named `__proto__`
  as a prototype, reddens that name's row too. `m15-2b` stopped at them, with nothing committed:
  M-1's row was red on the patch as it is, since its fixture held a read-only property on
  `Object.prototype`, which the spread of the specs' ES2016 output cannot assign over. The property
  is writable now. The mirror had compiled the specs to a later target; it compiles them as Jest
  does since. Every new case is red under at least one. The CHANGELOG's `[Unreleased]` gains, under
  Added, the entry point, and under Changed, the peer ([SR11](../standing-rules.md#sr11)). Ships in
  `eval-rules` 0.4.0.

  The gate on the final tree: `eval-rules` 936, from 910, the 24 cases of the factory's spec and the
  entry points' case, which `export-list.spec.ts` and `public-api.spec.ts` each run; `eval-core`
  3611, `eval-signals` 478, `eval-forms` 589, `demo` 36 and `eval-template` 1151, unchanged;
  doc-links 524 files, 4409 links, 29 published, 0 dangling; release-tags 65 rows, 75 tags, all
  annotated, 0 failing.

### Step 3 — The looks

D1, D2, D6, D7 and D9; R2's `destroy()`, R3 to R7, R9 and R10. It also decides what an `injector`
that has a `get` method and is not Angular's gives, a `Map` for one, which step 2's check takes
(`m15-2a`'s review, M-4).

**Exit criteria**: M1's four rows, on the engine; the payload is frozen, in `signals`' order, and a
trigger's `match` on it runs a rule for a name it lists and not for another; a rule that writes the
signal it watches is refused at `maxDepth` events, with the chain, and the flush ends (M3); so is an
`onRun` that writes for every event, and an `onError`, and the write made for the refused event is
no event in a later flush (M4), while a later change of the host's is one; a sink that writes and
then throws gives a failed batch and the write's event (M8); a write by an `onInit` effect is an
event caused by the `init()` call; a rule's write that another rule watches runs it one level
deeper, once, and the later flush adds no event; a watched `computed` that throws after the sink
leaves the batch `'committed'`, another signal's change is still an event, and Angular hears of the
error once (R9); an effect of the host's that calls `emit` does not run again for a signal only the
facts read (R7); after `destroy()`, and after the injector is destroyed, no change is an event, and
`emit` still runs one (R3); a change set before the host's `emit` runs before its event, each at
depth 0, and one set before `init()` runs after it (D9).

**Probes**: the look after the sink removed (the row's own cap ends the flush, and is what goes
red); the look after `onRun` removed; the refused event's write left unrecorded; the look skipped
when the sink throws; a look's error let through; the comparison by `===`; the effect's event
tracked; `destroy()` that stops the effect and not the looks; the look before `emit` removed; a look
before `init()`.

- **Outcome** (written 2026-12-24, `m15-3b`, `m15-3a` re-cut after its code review). An engine of
  `createSignalRuleEngine`'s watches its signals: it emits `valueChanged` for a change (D2, D7, R4),
  and what an event's callbacks write is an event caused by that one (R6). `SignalRuleEngine` is an
  interface now, a `RuleEngine` with `destroy()`. The main entry's code does not change.

  **R5 changed, by measurement.** It had a look after each call of `sink`. A workflow hands the sink
  one batch for each of its nodes, so a workflow that the change event triggers, two of whose nodes
  write watched signals, had two events caused by each, and each of those two more: in the reviewing
  chat's sandbox, 131,071 events and four seconds before the default `maxDepth` ended them, where a
  look at the end of each event gives 17. The loop guard bounds a chain, not how many there are. So
  the engine looks once as each event ends, after `onRun`, and what D1 has the factory own is that
  call: it wraps `onRun`, given or not, and hands the sink on as it is. The host's `emit` looks too
  (D9), one made in the sink included, so a sink that calls it for each node has the growth back,
  still bounded by `maxDepth`: the review measured it, and it is a limit for step 4. D1's choice, a
  factory with nothing asked of the host, stands, and so does each result of § 1.3's rows on the
  engine. A signal set by one node and set back by a later one is no event, which is D7 between two
  looks. The row on a workflow's nodes, and P4, which puts the look back after each call of the
  sink, hold it.

  Readings, Claude's. M-4 of `m15-2a`'s review: an `injector` whose `get` gives no `DestroyRef`, a
  `Map` for one, throws a `TypeError` that names the option, and what Angular throws passes through,
  for an injector with no application's providers too. A signal that throws each time the engine
  reads it, from its creation on, has no value to compare: its first one is a change. A look before
  the host's `emit` that throws, as `onRun` can, does not cost the host its event: both run, and the
  first value thrown is thrown. An `emit` with a name that is refused still looks first. The
  engine's effect throws a signal's error once its look is done (R9), unless `onRun` or `onError`
  threw in the look's event, and then that is what it throws. The factory's checks and
  `createRuleEngine`'s come before Angular's.

  The spec runs the factory in `TestBed`'s injection context, so step 2's rows that called it with
  none do too, and the one that gave it an injector with no provider gives it `TestBed`'s: before
  this step the factory used neither. Its rows ran in the sandbox on Angular 22.2.3 and, against the
  same source, on 19.0.0, not pinned: the one row that differs there asserts the code of an error of
  Angular's own, for an injector with no provider.

  `m15-3a` ran its probes as predicted and stopped at its code review, with nothing committed:
  nothing Critical, no change missed or seen twice, and one sentence, in the JSDoc and in the
  CHANGELOG, shown false. It had a look compare with the value the engine last read, and the default
  facts read the signals too, which no look keeps. Both now say what a look keeps (I-1). With it,
  taken as wording: the `emit` made in a sink (I-2); what `maxDepth` bounds (M-1); two engines that
  write each other's signals, a third loop in finding 7 (M-2); a look made for a refused event,
  which keeps what it reads and so says nothing of a signal that throws then (M-3); `emit`'s order
  with a refused name (M-4); and § 3.3's item 3 (M-5). No code changed and no row did, so `m15-3b`
  does not run the probes again, and it had no second review.

  The probes, P0 to P27, were each predicted by hand before the sandbox mirror ran them. One
  prediction missed, Claude's: P4's own wrapper of the sink also makes a function of a `sink` that
  is not one, which reddens the row on `createRuleEngine`'s messages. Every new case is red under at
  least one. One line has no row: `destroy()` gives back what it registered on the injector's
  `DestroyRef`, which nothing the engine does shows. The CHANGELOG's `[Unreleased]` gains, under
  Added, the event, and the entry point's line says what `injector` is for
  ([SR11](../standing-rules.md#sr11)). Ships in `eval-rules` 0.4.0.

  The gate on the final tree: `eval-rules` 967, from 936, the 31 new cases of the factory's spec;
  `eval-core` 3611, `eval-signals` 478, `eval-forms` 589, `demo` 36 and `eval-template` 1151,
  unchanged; doc-links 524 files, 4410 links, 29 published, 0 dangling; release-tags 65 rows, 75
  tags, all annotated, 0 failing.

### Step 4 — The README

A section on the entry point: the options, the default facts, the event and its `match` (finding 6),
when a change is seen, what counts as one (D7), the chain (R6), `destroy()`, and the limits: finding
7's loops, a sink that calls `emit` for each node of a workflow, whose changes are then an event
each, a mutated object, and the first values (D6). Every sentence has its claim → witness row
([SR21](../standing-rules.md#sr21), [SR45](../standing-rules.md#sr45)), and every `ts` block a case.
`ROADMAP.md`'s package table and `CLAUDE.md` name the entry.

**Claim → witness** ([SR21](../standing-rules.md#sr21)). Each row is a sentence, or a paragraph, of
the README's new text, and the rows that run it; a quoted title with no file before it is a row of
`signal-rule-engine.spec.ts`.

| README sentence | Witness |
| :--- | :--- |
| The section's opening, the `ts` block and the paragraph after it | `readme-examples.spec.ts`, "runs a rule for the change of a signal, and the change its effect makes is an event one level deeper" |
| Loading, workflows, conflicts, failures and the report are the engine's | "runs the host's events as an engine of createRuleEngine with the same facts does, and reports the same"; "emits one event for what a workflow's nodes set, once its run has ended"; the engine is `createRuleEngine`'s |
| The options: `createRuleEngine`'s, `signals` and `injector` | "defines every option createRuleEngine defines, as its message for an unknown one lists them", "reads each option and each signal of the record once, as it is created", "keeps the record it read at creation: a name added, replaced or deleted later changes nothing", "watches a computed, by its value", "watches with the injector it is given, outside an injection context", "watches from a component that creates it, until the component is destroyed" |
| The default facts, and a host's | "gives a new object at each call: a function an event made reads the values of its own", "gives a workflow's second node what the sink wrote for its first", "is replaced whole by the host's facts: a name in signals is a fact only where they hold it" |
| What throws, and the engine frozen | the rows of "the options (R1)", and "lets Angular's own error through: no injection context, inside a computed, a bare injector"; inside an effect, an injector that is destroyed, and a `get` that throws, in `m15-4a`'s review, not pinned |
| Changes: when the engine looks | "emits one event for the signals changed since the last look, in the order of the record", "gives a change its event before the host's, each the start of a chain", "emits an event caused by the init() call for what a rule's onInit set" |
| What a look compares and keeps; the payload; its names' order | "compares by Object.is: set back, changed in place and NaN again are no change, and -0 after 0 is one", "emits one event for the signals changed since the last look, in the order of the record", "gives a frozen payload of frozen keys, and nothing else"; that what the facts read is not kept, "gives a change before init() its event after it, caused by the call" |
| The first look is no event | "emits nothing for the values the signals have as it is created" |
| A trigger's `match` on `keys`, and a trigger with none | "runs a rule whose trigger's match lists a changed signal, or that has none, and no other rule" |
| What an event's sink and callbacks change: found by the next look, at the event's end, at an `emit` or in a run of Angular's effects; one event, one level deeper | "emits an event of its own for what a run of Angular's effects in the sink finds", "runs a rule on what another rule set one level deeper, once", "emits one event for what a workflow's nodes set, once its run has ended", "emits an event for what an onRun set before it threw, and its error is thrown by the run of the effects", "queues both, in that order, for an emit made as the engine runs an event" |
| The loop guard; a look made for a refused event | "ends a rule that sets the signal that triggers it at maxDepth, 16 by default, in one run of the effects", "ends an onRun that sets a watched signal at each call, and what it set for the refused event is no event", "ends an onError that does, and a later change is an event", "refuses an emit an onRun makes for the refused event, and emits nothing for what it set" |
| A change before the host's `emit`, and before `init()` | "gives a change its event before the host's, each the start of a chain", "gives a change before init() its event after it, caused by the call"; a `name` that `emit` refuses, in `m15-3a`'s review, not pinned |
| A signal that throws | "leaves a batch committed and hides no other signal's change, and Angular hears of the error once", "takes the first value of a signal that threw as the engine was created for a change", "is facts that throw when a signal throws as it is read, and the next event reads it again", "throws from the effect what onRun threw in an event the look's event caused, in place of a signal's error", and the same for `onError`; a required input, in `m15-4a`'s review, not pinned |
| `destroy()`, and the injector's destruction | "stops at destroy(), and a second call does nothing", "stops as the injector is destroyed, and destroy() then does nothing", "reads its signals no more after destroy(): Angular hears of no signal's error", "watches from a component that creates it, until the component is destroyed" |
| Limits: not every write is an event | "compares by Object.is: set back, changed in place and NaN again are no change, and -0 after 0 is one"; two nodes of one workflow, in `m15-3a`'s review, not pinned |
| Limits: what `maxDepth` does not bound | "starts a chain for what a promise the sink started sets", "starts a chain for each write of a host's effect that answers a rule, in one run of the effects", "starts a chain for each write of a second engine that answers the first, in one run of the effects" |
| Limits: a sink that calls `emit` | "gives each node's change an event when the sink calls emit for each batch, doubling them at each depth" |
| The names of the exports | `export-list.spec.ts`, "names every export in a code span of the package README, or allowlists it", with `UNDOCUMENTED` empty |

- **Outcome** (written 2026-12-24, `m15-4b`, `m15-4a` re-cut after its code review). The README
  gains `## Signals`, after the engine: `createSignalRuleEngine`, its two options and the default
  facts, what throws, when the engine looks and what an event of a change holds and causes
  (`### Changes`), and `destroy()`; one `ts` block, a rule on a `computed` of a model whose effect
  sets a second signal, with its case in `readme-examples.spec.ts`; and three entries in Limits: a
  write that is no event (D7), the writes `maxDepth` does not bound (finding 7's loops), and a sink
  that calls `emit` (`m15-3a`'s review, I-2). Its opening names the entry point. No link into the
  repository is added, so `tools/published-links.txt` does not change. `src/export-list.spec.ts`'
  `UNDOCUMENTED` is emptied and its `pending-readme` reason removed.

  The factory's code does not change, and its JSDoc does (below). `signal-rule-engine.spec.ts` gains
  rows, one for each limit that had none: what a promise sets, a host's effect that answers a rule,
  a second engine that does, and a sink that calls `emit` for each node, each with a cap of its own.
  The three loops had been measured, on the prototype (M9, M10) and in `m15-3a`'s review, and no row
  ran them.

  `m15-4a` ran its probes as predicted and stopped at its code review, with nothing committed:
  nothing Critical, and sentences of the README shown false by runs. An `emit` is not the only look
  made before an event ends: the engine's effect looks too, when a callback has Angular run it
  (I-1). What the effect throws in place of a signal's error can come from an event that the look's
  event caused (I-2). A promise, a host's effect and a second engine can write before the event ends
  as well as after it, and then the loop guard counts the write (I-3). And an injector that is
  destroyed gets Angular's error, not a `TypeError` (M-1). Each is reworded. The JSDoc of
  `SignalRuleEngine` and of `emit` had I-2's scope, and that of the factory and the CHANGELOG M-1's,
  step 3's wording, and are corrected here. With them: a signal with no value yet has its first one
  as an event (M-2); a rule by a trigger with no `match`, and a throwing `onError`, have rows (M-3);
  step 4's row in § 4 names the files the step changes (M-4); and `emit` looks before it refuses a
  `name` (M-5). I-1 and I-2 have rows of their own. It had no second review.

  The probes, P0 to P6, each alone on the factory's spec, `readme-examples.spec.ts` and
  `src/export-list.spec.ts`, every new case red under at least one: the README's block not counted;
  the README naming no `SignalRuleEngineOptions`; no look at the end of an event; an effect that
  does not look; no look before an `emit`; and an effect that throws a signal's error before what
  its look threw. Claude's hand counts, written first, matched the sandbox mirror's but for one: the
  row on a run of Angular's effects in the sink starts by an `emit`, whose look P5 removes. The
  CHANGELOG's `[Unreleased]` gains, under Changed, "The README documents the `/signals` entry point"
  ([SR11](../standing-rules.md#sr11)); `ROADMAP.md`'s package table names the entry, and `CLAUDE.md`
  has since step 2. Ships in `eval-rules` 0.4.0.

  The gate on the final tree: `eval-rules` 975, from 967; `eval-core` 3611, `eval-signals` 478,
  `eval-forms` 589, `demo` 36 and `eval-template` 1151, unchanged; doc-links 524 files, 4414 links,
  29 published, 0 dangling; release-tags 65 rows, 75 tags, all annotated, 0 failing.

### Step 5 — The demo page

One page under `features/rules/`: fields bound to signals, a rule that writes another of them, and
the events with their depth. Claude Code writes it and stops for the maintainer's reading
([SR49](../standing-rules.md#sr49)). The demo's build gains the alias, and compiles the entry's
source with `isolatedModules` on
([the demo plan's § 9](../demo/plan.md#9-contract-after-this-lands)).

- **Outcome** (written 2026-12-24). Two commits. **5a**, 68cf280 (pack `m15-5a`): the page
  `features/rules/signals`, "Signals: an event when one changes", its example `signals.example.ts`,
  one registry entry, after the workflow page's, and its smoke case. It runs the README's example:
  an engine of `createSignalRuleEngine` over two signals, `total` and `discount`, whose one rule
  sets the discount from the total. An edit of the total only sets the signal, and the engine emits
  the event. The page shows the discount and the events since the last edit, each with its payload
  and its depth, and links the README's section.

  The maintainer chose the page's shape before it was written, on 2026-12-24, each as recommended,
  via the question card, whose wording was Claude's: the README's example, where the alternatives
  were a third signal, `net`, set by a second rule, and the README's example with a checkbox that
  loads a rule which triggers itself; an event of the page's own, `opened`, as it opens, which
  triggers the rule too, since the first values are no event (D6), where it was nothing until an
  edit; and the events since the last edit, where it was all since the page opened.

  The values were read first from the built page, in a headless browser in the reviewing chat's
  sandbox: as it opens at 600, a discount of 60, with `opened` at depth 0 and `valueChanged` for
  `discount` at depth 1; at 300, 0, with `valueChanged` for `total` at 0 and for `discount` at 1;
  and at 200, `total`'s alone, as the rule sets the discount it already has (D7). No other plumbing:
  the alias has been in `tsconfig.base.json` since step 2, the demo compiles the entry's source with
  `isolatedModules` on, and `eval-rules` was already in its lint boundary, footer and assets. The
  maintainer read the page before the commit, at 600, at 300 and at 200, and asked for no change
  (its pack's `reading.md`). The gate on 5a's tree: `eval-core` 3611, `eval-signals` 478,
  `eval-forms` 589, `eval-rules` 975, `demo` 37, from 36, and `eval-template` 1151; doc-links 526
  files, 4414 links, 29 published, 0 dangling; release-tags 65 rows, 75 tags, all annotated, 0
  failing.

  **5b**, this commit: the Outcome and the progress sweep. No register entry was opened or fixed.
  Ships in no package.

### Step 6 — The release commit

As [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing) and Phase 14's step 8. `eval-rules`
0.4.0 is a minor of a 0.x package. The release's comparison with npm's 0.3.0 covers the main entry's
`.mjs` and `.d.ts`, expected byte-equal after line ends.

- **Outcome** (written 2026-12-24, `m15-6a`). `package.json`'s version is 0.4.0, and the CHANGELOG's
  `[Unreleased]` moves under `[0.4.0] - 2026-12-25`, npm's UTC date for a publish after 19:00
  Toronto time on 2026-12-24 or before 19:00 on 2026-12-25, which the maintainer chose before the
  patch was written, as recommended, via the question card, whose wording was Claude's; step 7
  corrects it if npm's differs.

  The heading's summary rests on a comparison with npm's 0.3.0 tarball: the main entry's `.mjs` and
  `.d.ts`, built from this commit's source, are byte-equal to it after line ends, so what 0.4.0 adds
  is [§ 5](#5-public-api-surface-added)'s, in files of their own, with the entry in `package.json`'s
  `exports`, and the peer. The pack's `main030.txt` pins it on the gate's build. Each line under the
  heading was read against its paths before the patch was cut ([SR45](../standing-rules.md#sr45)).
  Two changed: the entry point's says that the factory, not the entry, takes the options, and the
  event's says that the values the signals have as the engine is created are no event (D6), which it
  left out.

  The README is unchanged: it holds no publication sentence, and it links the demo site. So are
  `SECURITY.md`, `CONTRIBUTING.md` and the root `README.md` and `CHANGELOG.md`: none holds a
  sentence 0.4.0 makes false. `package.json`'s description is kept, as in 0.3.0. `CLAUDE.md`'s
  "Published at" is step 7's; the progress lines and the register history's *Unreleased* row say
  released, pending publish, and `docs/release-history.md` lists the phase under what shipped. No
  register entry was opened or fixed. The gate on the commit: `eval-core` 3611, `eval-signals` 478,
  `eval-forms` 589, `eval-rules` 975, `demo` 37 and `eval-template` 1151; doc-links 526 files, 4417
  links, 29 published, 0 dangling; release-tags 65 rows, 75 tags, all annotated, 0 failing.

### Step 7 — The post-publish record

As Phase 14's step 9: after the publish and the annotated `eval-rules@0.4.0` tag, the Publication
status row, first, with its tag, the tag paragraph's counts, the register history's *Unreleased* row
made the release's, `CLAUDE.md`'s "Published at", and the progress sweep. Then the maintainer starts
the `Pages` workflow from `master` and reads the footer.

- **Outcome** (written 2026-12-24, `m15-7a`). One commit: Claude's exact patch, applied, gated and
  committed by Antigravity; docs only, no review. The release: 0f42666 pushed; `eval-rules` 0.4.0
  published from the `dist/` of `m15-6a`'s gate, at 2026-12-25 00:07 UTC by npm, so the CHANGELOG's
  date holds; `latest` is 0.4.0 and access public; the annotated tag `eval-rules@0.4.0` is on
  0f42666 and on the remote. The published tarball's ten files are those of a build of 0f42666's
  tree in the reviewing chat's sandbox, file for file, after line ends; the build's
  `signals/package.json` is not packed, and `package.json`'s `exports` serves the entry.

  The Publication status row is first, with its tag; the tag paragraph counts it; the register
  history's *Unreleased* row is 0.4.0's, with a new empty one. `CLAUDE.md`'s "Published at" is
  0.4.0, and its package line no longer calls the `/signals` entry point in source and not
  published, which this step's own text above did not name and step 6's review did. That review's
  one Minor is recorded and not taken: "`maxDepth` bounds a chain of events", in the CHANGELOG and
  in the JSDoc of `SignalRuleEngine`, is said of one engine's own events and holds for them; lifted
  out of its place it could be read of two engines that set each other's signals, which the README's
  Limits name. No register entry was opened or fixed. The gate on the commit: `eval-core` 3611,
  `eval-signals` 478, `eval-forms` 589, `eval-rules` 975, `demo` 37 and `eval-template` 1151;
  doc-links 526 files, 4418 links, 29 published, 0 dangling; release-tags 66 rows, 76 tags, all
  annotated, 0 failing. The `Pages` deploy from `master` and the footer read follow this commit;
  step 8 records them.

### Step 8 — The retrospect

[§ 9](#9-contract-after-this-lands) and [§ 10](#10-retrospect), one retrospect for the phase
([SR7](../standing-rules.md#sr7)), and the state lines, as Phase 14's step 10.

- **Outcome** (written 2026-12-24, Revision 1). One commit (pack `m15-8a`): Claude's exact patch,
  applied, gated and committed by Antigravity; docs only, no review. After step 7's push the
  maintainer started the `Pages` workflow from `master` and read the footer: "Built from commit
  da04b6c", with `eval-core` 0.16.4, `eval-signals` 0.9.0, `eval-forms` 0.10.0, `eval-rules` 0.4.0
  and `eval-template` 0.1.0. The reviewing chat read the signals page there, on the site for the
  first time, with the values step 5 read before its commit, at 600, at 300 and at 200, and no
  console message. [§ 9](#9-contract-after-this-lands) is the contract after 0.4.0, and
  [§ 10](#10-retrospect) the retrospect.

  At this boundary the maintainer chose, via the question card, whose wording was Claude's, the
  backlog batch, [A60](../backlog-retired.md#a60) and [A61](../backlog-retired.md#a61), each `eval-core`'s, where
  Claude had recommended none; no rule promoted, as recommended; and Phase 16 as the phase after the
  batch, as recommended ([§ 10.5](#105-rules-weighed)). `CLAUDE.md`, the skill and `docs/README.md`
  name no active plan; `ROADMAP.md`, `docs/README.md` and `docs/release-history.md` list Phase 15 as
  complete; `docs/backlog-in-flight.md` records the batch; and the index rows and entries of the two
  name it, which widens this step's Files line with `docs/backlog.md`. No register entry was opened
  or fixed. The gate on the commit: `eval-core` 3611, `eval-signals` 478, `eval-forms` 589,
  `eval-rules` 975, `demo` 37 and `eval-template` 1151; doc-links 526 files, 4468 links, 29
  published, 0 dangling; release-tags 66 rows, 76 tags, all annotated, 0 failing.

## 5. Public API surface added

All from `@zvenigora/ng-eval-rules/signals`. The names are D8's; from 0.4.0 their shapes are bound
([SR12](../standing-rules.md#sr12)).

| Symbol | Kind | Step |
| :--- | :--- | :--- |
| `createSignalRuleEngine` | Function | 2 |
| `SignalRuleEngineOptions` | Interface: `RuleEngineOptions`' fields, `facts` optional, `signals` and `injector` | 2 |
| `SignalRuleEngine` | Interface: a `RuleEngine` with `destroy()` | 2, as an alias of `RuleEngine`, and the interface in 3 |

The event's name, `'valueChanged'`, and its payload's `keys` are published behaviour too (R4). The
main entry gains nothing, and nothing of it is removed or narrowed.

## 6. Verification gates

The gate of [SR8](../standing-rules.md#sr8), unfiltered, after every step, over every project. A
green `test` is not a type-check ([SR9](../standing-rules.md#sr9)).

## 7. Risks

| Risk | What goes red |
| :--- | :--- |
| A rule's write escapes the loop guard, and the page hangs | Step 3's self-writing rows, for the sink, `onRun` and `onError`, each with a cap of its own so that a red run ends |
| A committed batch is reported as failed | Step 3's throwing-`computed` row |
| A change is missed, or seen twice | Step 3's rows on M1 and on the later flush |
| The main entry changes for a host that does not use signals | Step 2's byte comparison, and step 6's with npm's 0.3.0 |
| A lower Angular behaves differently | Step 1's 19.0.0 arm. The gate runs the workspace's Angular alone |
| A host's own effect loops with a rule (finding 7) | Nothing in the gate: a limit the README states in step 4 |

## 8. Questions

Two were put, each with its recommendation first, and both are decided.

- **Q1, a change not yet seen when the host calls `emit` or `init()`** (step 3; M15, M16).
  **Decided**, as recommended: D9. *Recommended*: `emit` looks first, so `valueChanged` runs before
  the host's event and as its own chain, in the order things happened; `init()` does not, so a
  rule's `onInit` runs first, and the change follows it. *Alternative*: neither looks first, so the
  change follows the host's event, counted as caused by it.
- **Q2, the names** (step 2). **Decided**, as recommended: D8. *Recommended*:
  `createSignalRuleEngine`, `SignalRuleEngineOptions`, `SignalRuleEngine`, the options `signals` and
  `injector`, and `destroy()`. *Alternative*: `createRuleEngine` again, from the `/signals` path,
  with the same types' names as the main entry's.

## 9. Contract after this lands

Written by step 8, from the code at `0f42666`, which the tag `eval-rules@0.4.0` names. It is what
Phase 16 starts from, and what a release of `eval-rules` keeps.

**What there is.** `@zvenigora/ng-eval-rules` 0.4.0 on npm, published 2026-12-25 by npm's UTC date,
with a second entry point, `/signals`, and a new peer, `@angular/core` `>=19.0.0`, beside
`@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and `acorn-walk` `^8.3.0`, as 0.3.0's; the three names
of [§ 5](#5-public-api-surface-added), whose shapes are bound from 0.4.0
([SR12](../standing-rules.md#sr12)), with the event's name and its payload's `keys`; the main entry
as 0.3.0 has it, its built `.mjs` and `.d.ts` byte for byte (step 6); the README's `## Signals`,
whose `ts` block has a case in `readme-examples.spec.ts` (step 4); and the demo's page "Signals: an
event when one changes", under `features/rules/`, on the site since its deploy from `da04b6c` (steps
5 and 8).

**What Phase 16 starts from**, and cannot change, is
[§ 3.6](#36-what-phase-16-needs-from-040s-shapes)'s table, with
[§ 3.9 of Phase 14's plan](phase-14-plan.md#39-what-phases-15-and-16-need-from-030s-shapes). Two
things of step 3 meet an asynchronous sink. The engine looks at its signals once as each event ends,
after `onRun`, and an awaited sink moves that end: what it sets after its `await` is found there
only if the event waits for it. And a look finds what anyone set while the event ran: an event that
is held open by an `await` would count a host's own change made meanwhile as caused by it. Neither
is decided here.

**A release of `eval-rules`** follows [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing).
Its `eval-core` peer stops below 0.17.0, as the other downstream packages' do, so an `eval-core`
0.17.0 releases it in the same commit, with its range raised ([SR42](../standing-rules.md#sr42)).

**Left open.** This phase opened no register entry and fixed none. The reviews' Minors recorded and
not taken are these. Step 6's M-1: "`maxDepth` bounds a chain of events", in 0.4.0's CHANGELOG and
in `SignalRuleEngine`'s JSDoc, is said of one engine's own events, and could say so. Step 2's M-5,
N-2 and N-3, kept as they are: a missing `sink` and a `facts` of the wrong type get
`createRuleEngine`'s messages, which name that function; a function with a `get` method is refused
as an `injector`; and an error of the host's own getter passes through. Of what
[Phase 14](phase-14-plan.md#9-contract-after-this-lands) left open, nothing was taken: the comment
in `evaluateGuard`, 6a's and 6b's Minor 2, and the demo's value that wraps inside its number stay.
The README's Limits state what this phase's design does not bound: a write made after the event by a
promise, a host's effect or a second engine, and a sink that calls `emit` for each node of a
workflow.

## 10. Retrospect

Written in step 8, 2026-12-24 ([SR7](../standing-rules.md#sr7)). Like Phase 14's, it keeps what a
later plan can reuse; each step's Outcome in § 4 says what that step did.

### 10.1 What landed

`@zvenigora/ng-eval-rules` 0.4.0, published 2026-12-25 by npm's UTC date and tagged at `0f42666`, in
seven steps and eight commits on 2026-12-23 and 2026-12-24, and this record; Revision 1 was a commit
of its own, `c79a8c3`, on 2026-12-23.

| Step | Commits | Trailer | `eval-rules` cases |
| :--- | :--- | :--- | ---: |
| 1 | m15-1b, `d5015a1` | Claude Opus 5.6 and Gemini 4 Neon | 910 |
| 2 | m15-2c, `20cc0f9`, the re-cut of m15-2a and m15-2b | Claude Opus 5.6 | 936 |
| 3 | m15-3b, `acd77ae`, the re-cut of m15-3a | Claude Opus 5.6 | 967 |
| 4 | m15-4b, `e5931c2`, the re-cut of m15-4a | Claude Opus 5.6 | 975 |
| 5 | 5a, `68cf280`, and 5b, `6375a05` | Claude Opus 5.6, with Gemini 4 Neon for 5b | 975; `demo` 36 → 37 |
| 6 | m15-6a, `0f42666` | Claude Opus 5.6 | 975 |
| 7 | m15-7a, `da04b6c` | Claude Opus 5.6 and Gemini 4 Neon | 975 |
| 8 | This commit | This commit's | 975 |

The other libraries' counts moved in no step ([SR10](../standing-rules.md#sr10)): `eval-core` 3611,
`eval-signals` 478, `eval-forms` 589 and `eval-template` 1151 from step 1 to this commit, and
`demo`'s moved in step 5 alone. Under `modules/` and outside `modules/eval-rules`, the export-list
specs of the other four packages changed, by the new alias (step 2), and nothing under `tools/`. No
file of the main entry's code changed. The register's live entries stayed at 29.

### 10.2 P-1, counted

[§ 0](#0-rules-the-plan-adds)'s rule, which is [SR51](../standing-rules.md#sr51), is marked in R1
and R4. What 0.4.0 refuses or leaves out under it:

| # | What 0.4.0 refuses or leaves out | Where | Asked to lift by |
| ---: | :--- | :--- | :--- |
| 1 | A `signals` with no name | R1 | — |
| 2 | Another name for the event | R4 | — |
| 3 | The values, new or old, in the event's payload | R4 | — |

[§ 3.5](#35-out-of-scope-and-where-it-goes) lists what the decisions leave to a later minor beside
them. The thenable from the sink, refused since 0.2.0, is still Phase 16's to lift.

### 10.3 How the commits ran

**Three of the four code reviews stopped a commit, each on a shipped sentence that a run showed
false**, and none on the code. `m15-2a`'s, on a header that called each exit criterion a row, and on
where a rule reads a signal's value; `m15-3a`'s, on a look that compares with "the one the engine
last read", where the default facts read the signals too; and `m15-4a`'s, on four sentences of the
README, two of them step 3's JSDoc copied. The release commit's did not stop: its pre-flight had
read each line under the heading against its paths, which is what `m14-8a`'s had left out. Each
re-cut had no second review. `m15-2b`, the first of them, stopped at its probes, on a fixture of
Claude's.

**The commits were split by what they needed**, as in Phases 13 and 14. Every one was Claude's exact
patch, written and measured in the reviewing chat's sandbox and applied through the index with the
tree compared. Claude Code ran each pack that needed a new case, a probe sweep or the
`code-reviewer`, and the demo page, which the maintainer read before it was committed
([SR49](../standing-rules.md#sr49)); Antigravity ran the plan's commit, step 1's, 5b, step 7's and
this one. A second chat drafted step 2 while step 1 ran, and the draft was finished on step 1's
tree.

### 10.4 Predictions that missed, and process traps

- **The depth was measured, and not the number of events.** R5 had the engine look after each call
  of the sink, and § 1.3's rows measured a rule that writes once: 17 events. A workflow calls the
  sink for each of its nodes, and with two that write, the events double at each level: 131,071 at
  the default `maxDepth`, in the reviewing chat's sandbox. Step 3 moved the look to the end of the
  event before its patch was cut. A bound on a chain is measured with a step that causes two.
- **"Last read" names every reader.** The sentence was written about the look, and the default facts
  read the same signals. What a comparison is made with is named by what keeps it.
- **A sentence copied from a reviewed place is a new claim.** "The event of its look" had passed
  step 3's review in the JSDoc, and step 4's review showed it false in the README: what the effect
  throws can come from an event that event caused. Step 4 corrected both, and the CHANGELOG.
- **The sandbox compiled the specs to a later target than Jest does**, and so did not see that an
  object spread is an assignment in ES2016, which a read-only property on `Object.prototype` refuses
  (`m15-2b`). The mirror compiles as `tsconfig.spec.json` says since.
- **A new entry point reaches files that hold a copy of the list of entry points.** Revision 1's
  Files line for step 2 named none of the four export-list specs, nor the README's Install, nor the
  `code-reviewer`'s item on the package's dependencies (step 2).
- **A measurement's fixture can be vacuous.** M5's in Revision 1 was, on one of its two engines, and
  step 1 made it again on one fixture for both.
- **Probe predictions** ([SR16](../standing-rules.md#sr16)): every probe on the maintainer's machine
  turned red the rows predicted for it. Claude's hand counts, written before the mirror's, missed in
  steps 2, 3 and 4, each recorded in its Outcome.

What held: every decision of § 2, none of which went back to the maintainer; step 1's rows, the same
on Angular 22.2.3 and 19.0.0; M11, a `computed` that throws in a look, which was measured before the
design was written and became R9; the main entry, byte for byte npm's 0.3.0 in the release commit's
build; and the CHANGELOG's date, which was chosen with the publish's hour.

### 10.5 Rules weighed

The rule of § 0, the rule the reviews applied, the candidate Phases 13 and 14 declined, and the
agreements of 2026-11-25 were weighed against the steps they governed. The rule texts are in
`docs/standing-rules.md`, each with its *Origin* and *Red*.

| Candidate | Decision | Reason | *Origin* in this plan |
| :--- | :--- | :--- | :--- |
| P-1, where the design leaves a reading open, the release ships the stricter one | **Stands as [SR51](../standing-rules.md#sr51)**, unchanged | Marked at each use (§ 10.2) | § 0; § 10.2 |
| [SR45](../standing-rules.md#sr45), a shipped sentence claims no more than its witnesses run | **Stands**, unchanged | Three reviews stopped on it before a commit, and its sentence on the release step, followed this time, left the release's review nothing to stop on (§ 10.3) | § 10.3; § 10.4 |
| A step that changes a flow re-reads every shipped sentence about that flow, not only its new ones, and measures a review's suggested wording before shipping it | **Declined** a third time, the maintainer's decision at this step, as recommended | SR45 already asks for each shipped sentence to be measured, and the three misses were Claude's in applying it | § 10.3; § 10.4 |
| The working agreements of 2026-11-25 | **Kept as agreements**, as Phase 14's [§ 10.5](phase-14-plan.md#105-rules-weighed) decided | They held: no commit had a second review (§ 10.3) | § 10.3 |

At this phase boundary the maintainer chose the backlog batch ([SR48](../standing-rules.md#sr48)):
[A60](../backlog-retired.md#a60), a member write that shadows a method the evaluator calls on a `Registry`,
and [A61](../backlog-retired.md#a61), a native function that writes an `EvalScope` held as a value, in one
`eval-core` patch, which releases no downstream package ([SR42](../standing-rules.md#sr42)). Claude
had recommended no batch, as neither is past the fix bar and `eval-core` had one at the last
boundary; the other alternative put was [F17](../backlog-retired.md#f17) and [F33](../backlog-retired.md#f33). Each
entry's fix is a decision not yet made, and comes first. The phase after the batch is Phase 16,
`eval-rules` 0.5.0, the async engine, as recommended; the alternatives put were Phase 7, Phase 20
and [E13](../backlog.md#e13)'s two minors. It has a design and no plan.
