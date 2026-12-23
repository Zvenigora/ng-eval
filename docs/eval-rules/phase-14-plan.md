# Phase 14 Plan — `@zvenigora/ng-eval-rules` 0.3.0, workflows

**Status: Revision 1, complete: steps 1 to 10 done, `eval-rules` 0.3.0 published 2026-12-22.**
Step 1 ran [§ 1.3](#13-mechanism-questions-measured)'s measurements again on the maintainer's
machine and made the plan active; step 2 built the format and `load`; step 3 built the sequence, the
array of rules and the report's tree; step 4 built `run` and the exports at run time; step 5 built
the branch and its guards; step 6 wrote the README's section on workflows; step 7 added the demo
page; step 8, the release commit, released `eval-rules` 0.3.0, published 2026-12-22; step 9 recorded
the publish; and step 10 wrote [§ 9](#9-contract-after-this-lands) and [§ 10](#10-retrospect), the
retrospect.

The design is [`design-session.md`](design-session.md)'s
[§ 2.5](design-session.md#25-rule-sets-and-workflows), with questions Q12, Q14, Q37, Q40 and Q51,
and the shapes Phase 13 published for it, [`phase-13-plan.md`](phase-13-plan.md)'s
[§ 3.12](phase-13-plan.md#312-what-phase-14-needs-from-020s-shapes) and
[§ 9](phase-13-plan.md#9-contract-after-this-lands), with Phase 12's
[§ 3.8](plan.md#38-what-phases-13-to-16-need-from-010s-shapes). This plan's own questions, D1 to D9,
were decided by the maintainer on 2026-12-19, each as recommended, via the question card, whose
wording was Claude's; D9 corrects the wording of D5, Claude's slip, which was put to the maintainer
before this record states it. D10 was put at step 2's start, and decided the same day in the same
way; D11, which was § 8's Q1, and D12 were put at step 3's start, and D13, which was § 8's Q2, at
step 5's, and each was decided on 2026-12-20 in the same way. D14, from a finding of step 6's, was
put at that step's start, and decided on 2026-12-21 in the same way.
[§ 2](#2-decisions--recorded-not-reopened) holds them, and the readings that follow from them, which
are Claude's and were not put as questions. This plan does not restate the design: it cites a
decision by its number, and adds what a plan needs: measurements, scope, steps, exit criteria, and
what goes red.

A statement here about how `eval-core` or `eval-rules` 0.2.0 behaves is a row of
[§ 1.3](#13-mechanism-questions-measured), or it says it is a prediction. Revision 1's rows ran in
the reviewing chat's sandbox, on bundles built from 152af23; step 1 ran them again on the
maintainer's machine, on the bundles its gate built, and pinned the scripts and their output in the
pack `m14-1a` ([SR47](../standing-rules.md#sr47)). One row changed, M9, whose Revision 1 list was
wrong.

**No question is open**: [§ 8](#8-questions)'s Q1 was decided at step 3's start, as D11, and its Q2
at step 5's, as D13.

This phase ships **one release, `eval-rules` 0.3.0**, and no other package's. Its `eval-core` peer
is expected to stay `>=0.16.2 <0.17.0`, which step 1 checks. It has a demo step before its release
step. **Async commit and cancellation are not in it**: D1 moves them to Phase 16, with the async
rule run.

## 0. Rules the plan adds

- **P-1** is [SR51](../standing-rules.md#sr51), not restated here. Each use is marked **P-1** where
  it is made. D9 departs from it, by the maintainer's decision, and is marked so.

## 1. Current state

### 1.1 What exists today

- Published: `eval-core` 0.16.3, `eval-signals` 0.9.0, `eval-forms` 0.10.0, `eval-rules` 0.2.0 and
  `eval-template` 0.1.0. `eval-rules`' peers are `@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and
  `acorn-walk` `^8.3.0`.
- `eval-rules` 0.2.0 adds the engine to 0.1.1's names: `createRuleEngine`, whose engine has `load`,
  `emit` and `init`, and the report's types (Phase 13's
  [§ 5](phase-13-plan.md#5-public-api-surface-added)). One event takes one snapshot of the facts,
  runs every matching rule against it, and hands one batch to a synchronous sink; `onRun` hears of
  each event once.
- `load` takes rule JSON, an array of rules, compiled with the engine's options; nothing loads if
  any rule has a problem. A rule is compiled by `compileRule`, which rejects a field the format does
  not list, and reserves `calc`, `event`, `error`, `labels` and `run`.
- The report, the result and the problem are values a host reads and does not build; the report's
  `outcome`, the `info`'s `phase` and the result's `status` are documented as open lists
  ([§ 3.12](phase-13-plan.md#312-what-phase-14-needs-from-020s-shapes)).

### 1.2 Findings that shape the plan

1. **Every shape this phase adds is refused today** (M1 to M3): `kind`, `exports` and a sequence's
   `nodes` are `unknown-field`; `run` and `labels` are `reserved-name` in any position; an array
   inside `load`'s array is `invalid-field`; and `evaluateRule` throws for an input key `run`. So
   each acceptance is additive, as
   [§ 3.12](phase-13-plan.md#312-what-phase-14-needs-from-020s-shapes) and Phase 12's
   [§ 3.8](plan.md#38-what-phases-13-to-16-need-from-010s-shapes) planned.
2. **An optional field added to the report, the result or the input is source-compatible** (M8): a
   value typed as 0.2.0's `RuleEngineReport`, `RuleResult` or `RuleInput` is assignable to the type
   with the new optional field, and back; a required field is not.
3. **The reserved-name message says that nothing reads `run` or `labels` "in this release"** (M2).
   In 0.3.0 a rule reads `run.<name>`, and a branch's guard reads `labels`, so both messages change;
   a rule still reads no `labels` (Q51).
4. **A label read on a rule that did not run must not throw.** `labels.<ruleId>.<decision>` reads a
   member of `labels.<ruleId>`: if that is `undefined`, the read throws a `TypeError`. D9's
   `undefined` needs `labels` to hold an entry, empty, for every rule a guard may read (R7).
   *Corrected at step 5*: the premise is false, as `eval-core` reads a member of `undefined` as
   `undefined`, which the README's Limits say; measured in the reviewing chat's sandbox, and step
   5's `undefined` row is its witness. A label of a rule that did not run reads `undefined` with no
   entry for it, so step 5 builds none (R7).
5. **0.2.0 calls the sink once per event with one batch** (M5), and its JSDoc and README say that
   `facts` is called once per event and that `runs` holds each rule that ran. A workflow commits per
   node, so those sentences are scoped to the top-level rules in the step that adds workflows
   ([§ 3.10](#310-the-package)).
6. **A thenable from the sink still fails its batch** (M6), and its message says async commit is
   planned "for a later release", which D1 keeps true.
7. **`init()` runs a rule's `onInit` items whatever its triggers** (M7), so a rule inside a workflow
   with an `onInit` item would run at `init()` outside the workflow's order; R10 refuses it.

### 1.3 Mechanism questions, measured

Run on the sandbox's bundles of `eval-rules` and `eval-core`, built from 152af23 (the `eval-rules`
bundle's SHA-256 `a5126936…`, `eval-core`'s `60c87074…`), under Node v22.23.5; M8 by `tsc --strict`
against the built `.d.ts`. Revision 1's run was not pinned ([SR47](../standing-rules.md#sr47)); step
1's, below the table, is, and M9 is its row.

| Row | Question | Result |
| :--- | :--- | :--- |
| M1 | `compileRule` with `kind: 'rule'`; with `exports`; `load` of `{ id, kind: 'sequence', nodes: [] }`; `load` of `[{ id: 'a' }, [{ id: 'b' }]]` | `unknown-field` at `kind`; `unknown-field` at `exports`; `unknown-field` at `[0].kind` and at `[0].nodes`; `invalid-field` at `[1]`, "A rule is an object." |
| M2 | A calculation reading `run.total`; `labels.pricing.offer`; `labels['a-b'].offer`, under each parser; `run:total` under `colonIdentifiers`; a filter's `when` reading `run.ok` | `reserved-name`, "run is a reserved name, and nothing reads it in this release"; the same for `labels`, three times; `reserved-prefix`; `reserved-name` at `filter.when` |
| M3 | `evaluateRule(rule, { facts: {}, run: {} })` | Throws `TypeError`: "evaluateRule's input has no field run: it takes facts, event and functions." |
| M4 | A result's keys; a report's keys, after one event | `status`, `calc`, `labels`, `effects`, `trace`, frozen; `event`, `depth`, `runs`, `effects`, `conflicts`, `outcome`, `onError`, frozen, a run's `labels` frozen |
| M5 | Two matching rules with an effect each, one event | The sink is called once |
| M6 | A sink that returns a resolved promise | `failed`, "The sink returned a thenable, which this release does not await: … Async commit is planned for a later release." |
| M7 | A rule with no `triggers` and one `onInit` item; `init()` | Its effect is committed |
| M8 | `RuleEngineReport`, `RuleResult` and `RuleInput`, each with an optional field added, assigned to and from 0.2.0's; the same with the field required | Compiles; the required field is a compile error, TS2322 |
| M9 | The `eval-core` names `eval-rules`' source imports | `EvalContext`, `EvalMemberWrite`, `EvalState`, `EvalTraceItem`, `ParserOptions`, `call`, `compile`, `createDependencyTracker`, `defaultParserOptions`, `extractExpression`, `findUnsupportedStatement`, `parse` and `stateCallback`; § 3 needs no other (a prediction) |

**Step 1's run** (the pack `m14-1a`, 2026-12-19). `measure.mjs`, M1 to M7 and M9, on the bundles the
gate built at 889ae74, under Node v26.4.0 on Windows, and M8's `m9.ts`, with its contrast
`m9neg.ts`, by the workspace's `tsc`. The two bundles' SHA-256s, `60c87074…` for `eval-core` and
`a5126936…` for `eval-rules`, are those of the sandbox's run of the same scripts, and the output is
that run's from its second line on. `tsc` printed no diagnostic for `m9.ts`, its output holding only
npm's two `npm notice run` lines, and one TS2322 for `m9neg.ts`, whose field is required. M9 is the
one row that differs from Revision 1's: that list held `Registry`, which `eval-rules` does not
import, a word the reviewing chat's first grep took from the lines around an import; step 1's script
reads the import statements, and the row above holds its list. Step 1's commit body pins the scripts
and the outputs.

## 2. Decisions — recorded, not reopened

Decided by the maintainer on 2026-12-19, D11 to D13 on 2026-12-20 and D14 on 2026-12-21, each as
recommended, via the question card. Each was put with its alternative stated, and the cards' wording
was Claude's.

| # | Question | Decided | Alternative put |
| :--- | :--- | :--- | :--- |
| D1 | The scope of 0.3.0 | Sync workflows only: the node kinds, `sequence`, `branch`, `run` exports and labels. Async commit and cancellation move to Phase 16, with the async rule run: one async engine, one model of what an event caused. The sink still refuses a thenable (Phase 13's D1 and R10) | Async commit and cancellation in 0.3.0, as the roadmap had it |
| D2 | One event matches top-level rules and top-level workflows | The matching top-level rules run first, as 0.2.0's batch, one snapshot and one commit, unchanged; then each matching workflow, in the set's order, with its own commits | Strict load order: consecutive top-level rules a batch, so a set's batch can split around a workflow |
| D3 | The `kind` registry | Internal and closed: a rule (no `kind`, or `kind: 'rule'`), `'sequence'` and `'branch'`; an unknown `kind` is a load problem; a later minor can open it (P-1). No node-kind interface is published | A public option for a host's own kinds, its interface bound from 0.3.0 |
| D4 | How a `branch` selects | First match, as a decision does: `cases: [{ if?, node }]`, in order; the first whose `if` is truthy runs its node; a case with no `if` is the else; with no match nothing runs. A guard reads the facts, `event`, `run.<name>` and `labels.<ruleId>.<decision>` | Every case whose guard holds runs, in order |
| D5 | `run` exports | Flat `run.<name>`, one exporter: a new rule section, `exports: [{ name, value }]`, evaluated after `outputs`; a later node reads `run.<name>`; a name two rules of one workflow export is a load problem (P-1) | Namespaced, `run.<ruleId>.<name>` |
| D6 | What ends a `sequence` under `onError: 'stop'`, the default | A failed run, or a batch that failed or was refused, in a node: the node's `onError` batch runs first, as in 0.2.0; then no later node runs | Only a batch that failed or was refused |
| D7 | How the host sees a workflow's commits | One report per event, as in 0.2.0, with a new optional field: one tree per workflow that ran, each node with its runs, effects, conflicts, outcome and `onError` batch. The report's existing fields keep the top-level rules' batch | A report per commit, with the node's path, which changes "once per event" |
| D8 | A child that is several rules committed together | Yes: an array of rules, rules only, runs as 0.2.0's set does, one snapshot and one batch, as one node | No set: each child one node, a set added by a later minor (P-1) |
| D9 | A read whose source did not run (corrects D5's "a read of a name no earlier node exported is a load problem") | `load` refuses a `run.<name>` read, and a guard's `labels.<ruleId>.<decision>` read, that no node able to run earlier could provide. At run time a read whose source did not run, as a case not taken, a filter that skipped, an inactive rule, or a failed run under `'continue'`, gives `undefined`, as an unmatched decision's label already does. **A departure from P-1**, the maintainer's decision | The P-1 reading: the reading rule's run fails, and a guard that reads it fails its branch |
| D10 | How deeply a workflow nests (put at step 2's start) | A node nested deeper than 32, the top-level node the first, is a load problem, `invalid-field` at its path (P-1, as a `match` nests at most 64); a later minor can raise the bound | No bound: a tree too deep for the call stack is a problem at its top-level index, nested too deeply to load, as `compileRule` gives one for an expression |
| D11 | The report's tree (§ 8's Q1, put at step 3's start) | Nested: the report gains `workflows`, on every event's report, empty when no workflow ran, with one entry for each top-level workflow that ran, in the set's order, each its node's report. A rule, or an array of rules: `kind` `'rule'` or `'rules'`, `id`, the rule's and absent for an array, `failed`, and 0.2.0's `runs`, `effects`, `conflicts`, `outcome`, `onError` and `error`. A sequence: `kind`, `id`, `failed`, `nodes`, the report of each child that ran, in order, and `stopped`, whether a failure under `'stop'` ended it. A branch: `kind`, `id`, `failed`, `case` and `node`, absent when no case held, and `error`, a guard's throw. An inactive child, or one after a stop, is not in `nodes`. The field names are proposals until step 3 writes them | A flat list of node reports, each with its path |
| D12 | Whether a sequence under `'continue'` with a failed child has failed (put at step 3's start) | It has: `'continue'` governs its own order only, so it runs every child and its report says it failed, and a sequence holding it under `'stop'` stops after it (R12 read literally) | It completed: a sequence under `'continue'` takes in its children's failures |
| D13 | The guard's phase (§ 8's Q2, put at step 5's start) | A new phase, `'guard'`: `onError` hears of a guard that throws in it, the branch's `id` in the `info`'s `node` | `'evaluate'`, with `node` naming the branch |
| D14 | A guard's label `eval-core` refuses to read, for its rule's `id` or its decision's name (put at step 6's start) | `load` refuses it, `refused-name` at the guard's path (P-1), as it refuses an export's name | It loads, and the guard throws once it reads it, which the README, the CHANGELOG and `emit`'s JSDoc then say of a decision's name as of an `id` |

**Readings that follow**, Claude's, not put as questions. A reading is a published behaviour, so
each is a row of the step that builds it.

- **R1, the node shapes.** A rule is rule JSON, with an optional `kind: 'rule'`. A sequence is
  `{ kind: 'sequence', id, name?, description?, meta?, active?, triggers?, onError?, nodes }`,
  `onError` `'stop'` or `'continue'`, default `'stop'` (Q40). A branch is
  `{ kind: 'branch', id, name?, description?, meta?, active?, triggers?, cases }`, each case
  `{ if?, node }`. A child, in `nodes` or a case's `node`, is a rule, a sequence, a branch, or an
  array of rules (D8). The field names are proposals until step 2 writes them.
- **R2, a workflow's own checks** (P-1): `nodes` and `cases` are non-empty arrays; a case after a
  case with no `if` is a problem, as a decision's is; an array child holds at least one rule and no
  workflow node; `name`, `description`, `meta` and `active` read as a rule's do.
- **R3, ids.** Every node's `id`, a workflow node's and every rule's at any depth, is unique in the
  loaded set: a repeated one is `duplicate-id` at its path, as in 0.2.0.
- **R4, triggers on top-level nodes only** (Q37): a nested node with `triggers` is a load problem
  (P-1). A top-level workflow runs for an event as a top-level rule does (Phase 13's R6): active,
  and one of its triggers names the event and matches the payload; one with no `triggers` never
  runs.
- **R5, the facts.** Called once for the top-level rules, as in 0.2.0, and once before each node of
  a workflow that is a rule or an array of rules, and before a branch's guards, after the previous
  node's commit, so a later node reads what an earlier one committed (design § 2.5). Each call's
  result is checked as 0.2.0 checks the facts.
- **R6, `run`.** One per workflow run, one top-level workflow for one event, holding each exported
  name. A rule's exports are evaluated after its `outputs`, and are its run's: they hold whatever
  becomes of its node's batch. A completed run's exports are visible to every later node; a failed
  or skipped run exports nothing. Inside an array of rules, no rule reads another's: `load` refuses
  such a read (D9). `run` is frozen as each node reads it.
- **R7, `labels`.** One per workflow run, holding an entry for each rule of the workflow, the rule's
  labels once it completed and an empty object before or otherwise, so `labels.<ruleId>.<decision>`
  gives `undefined` for a rule that did not run, and never throws (finding 4, D9). An id that is not
  an identifier is read by a computed member, `labels['a-b'].offer` (Phase 12's § 8 q11). A rule
  reads no `labels` (Q51): only a guard does. *Corrected at step 5*: the empty entries are not
  built, as no read can tell one from an absent entry (finding 4); `labels` holds the labels of the
  runs that completed.
- **R8, a guard.** One expression, statements off (P-1), compiled by `load` with the engine's
  `colonIdentifiers` and functions: it reads the facts, `event`, `run.<name>`,
  `labels.<ruleId>.<decision>` and the declared functions, and no `calc`, `error` or effect; a write
  is refused as a rule's is. A label `eval-core` refuses to read is a load problem (D14).
- **R9, what reads `run`.** A rule's filter's `when`, calculations, decisions, outputs and exports,
  and a guard. Not an `onInit` or `onError` item (P-1), whose runs are outside a workflow's order or
  after its failure. `compileRule` accepts `run.<name>` and `run?.<name>`, in that form alone, as it
  accepts `calc.<name>`, and `load` makes D9's check against the workflow; a top-level rule that
  reads `run` is a load problem, since no node runs before it.
- **R10, `init()`.** A rule inside a workflow with an `onInit` item is a load problem (P-1, finding
  7); the top-level rules' run as in 0.2.0.
- **R11, `'continue'`.** After a node fails, the next node runs; the failed node's `onError` batch
  ran as 0.2.0's.
- **R12, what fails a node** (D6): a rule whose run failed, a batch that failed or was refused,
  facts that end the node as they end a 0.2.0 event, a guard that throws, and a child node that
  failed. A workflow's failure ends that workflow alone: the event's other workflows run, and so
  does the queue ("failures never halt the queue").
- **R13, the queue.** An event is its whole run, its workflows included: an `emit` made during a
  node is caused by the event and runs after it (Phase 13's R1 and R2), and its depth counts as
  there.
- **R14, `onConflict`** applies to every batch, each node's included.
- **R15, standalone.** A workflow runs through the engine alone; `evaluateRule` takes an optional
  `run` input, a plain object, so a host can test a rule that reads `run`; `runRuleTest`'s `given`
  does not gain it (P-1).
- **R16, the report.** The tree's fields are D11's, decided at step 3's gate ([§ 8](#8-questions),
  [SR12](../standing-rules.md#sr12)).

## 3. Design of 0.3.0

### 3.1 Where each part lives

All in the main entry point, `@zvenigora/ng-eval-rules`, as plain functions. New files under
`modules/eval-rules/src/lib/`: `workflow.ts` (the node shapes and `load`'s checks of a tree),
`workflow-run.ts` (running a sequence and a branch) and their specs. `compile-rule.ts` gains
`exports` and the `run.<name>` read, and records each rule's exports and `run` reads for `load`;
`evaluate-rule.ts` gains the `run` input and the exports; `rule-engine.ts` loads a tree and runs
workflows; `engine-report.ts` gains the tree's types. The file names are proposals until the steps
write them.

### 3.2 The format

| Field | Where | In 0.3.0 |
| :--- | :--- | :--- |
| `kind` | Any node | `'rule'`, the default, `'sequence'` or `'branch'`; any other value is a problem (D3) |
| `exports` | A rule | `{ name, value }[]`: `name` an identifier, `value` one expression, whatever `statements` is (P-1); evaluated after `outputs` (D5) |
| `nodes` | A sequence | A non-empty array of children (R1, R2) |
| `onError` | A sequence | `'stop'` or `'continue'`, default `'stop'` (D6, R11). A rule's `onError` stays its effect items |
| `cases` | A branch | A non-empty array of `{ if?, node }` (D4, R2) |
| `triggers` | A top-level node | As a rule's (R4) |

### 3.3 `load(nodes)`

`load` keeps its signature, an array, its atomicity, nothing loading if any node has a problem, and
its index-prefixed paths, extended down the tree:
`[1].nodes[0].cases[1].node.calculations[0].value`. It adds the problems of R2, R3, R4, R9, R10, D3,
D5, D9 and D10. The new problem codes are proposals until step 2 writes them, each joining the
README's table and the open list: an unknown kind; `triggers` below the top; an `onInit` item inside
a workflow; a name exported twice in one workflow; a `run.<name>` that no earlier node can export; a
guard's label of a rule that cannot run before it, or of a decision that rule does not have.

**D9's check, by order.** A node "able to run earlier" than a read is one that precedes it on some
path through the tree: in a sequence, every node before it and everything inside them, every case of
a branch included; in a branch, nothing in another case. A read in an array of rules sees the nodes
before the array, and none of the array's own. A guard reads what its branch's predecessors provide.

### 3.4 One event

1. The matching top-level rules, as 0.2.0's event: one `facts()`, the runs, one batch, its
   conflicts, the sink, the `onError` batch. With none, nothing is called for them (D2).
2. Each matching top-level workflow, in the set's order (D2, R4), each with its own `run` and
   `labels`, empty at its start.
3. `onRun`, once, with the report (D7).

**Running a node.** A rule, or an array of rules: `facts()` (R5), each active rule's run with the
facts, the event and `run`, its exports added to `run` and its labels to `labels` once it completed,
the batch, its conflicts (R14), the sink, and the node's `onError` batch, as 0.2.0's event runs
them. A sequence: its nodes in order, until one fails under `'stop'` (D6, R11, R12). A branch:
`facts()`, then its guards in order, the first truthy one's node, and none if no guard holds (D4).
An inactive workflow node does nothing, as an inactive rule does.

### 3.5 Failures

The engine's `onError` hears of each, with the phases of 0.2.0 (`'facts'`, `'evaluate'`, `'commit'`,
`'onError'`) and one new one for a guard that throws, whose name is a proposal, `'guard'`; the
`info` gains an optional field naming the workflow node, the node's `id`. The list of phases is
open, and the field is additive (finding 2). A failed node under `'stop'` ends its sequence after
its own `onError` batch; a failed node in a branch fails the branch; and a failed node in a sequence
nested in another fails the inner sequence, which is a failed node of the outer one (R12).

### 3.6 The report

D7: the report's existing fields hold the top-level rules' batch, as in 0.2.0, and a new optional
field holds one entry per workflow that ran, in the set's order: a tree of node reports, each a
batch node's runs, effects, conflicts, outcome and `onError` batch, a sequence's nodes and whether
it stopped, a branch's chosen case. Frozen, as the report is. Its names and shapes are D11's,
decided at step 3's gate ([SR12](../standing-rules.md#sr12)).

### 3.7 `init()`

As 0.2.0's, over the top-level rules alone: R10 refuses an `onInit` item inside a workflow, so no
workflow node takes part in it.

### 3.8 Out of scope, and where it goes

| Not in 0.3.0 | Goes to |
| :--- | :--- |
| Async commit, an `AbortSignal`, cancellation (D1) | Phase 16, with the async rule run |
| A public `kind` registry, a host's own node kinds (D3) | A later minor |
| `parallel` and `fanOut` | [E7](../backlog.md#e7), unscheduled |
| `run` in an `onInit` or `onError` item, `calc.` in an `onError` item, statements in a guard (R8, R9, P-1) | A later minor |
| A name exported by two rules of one workflow (D5, P-1) | A later minor |
| A workflow nested deeper than 32 (D10, P-1); statements in an export's `value` (P-1); an export of a top-level rule (P-1, step 2b's reading) | A later minor |
| `runRuleTest`'s `given.run`; a workflow run without the engine (R15) | A later minor, when asked for |
| A cap on the events one `emit` runs; a linear conflict check (Phase 13's § 7) | A later minor |
| A function value among an effect's arguments, or an export's value | [E10](../backlog.md#e10), unscheduled |

### 3.9 What Phases 15 and 16 need from 0.3.0's shapes

| Later need | What 0.3.0 must already be |
| :--- | :--- |
| Phase 16: an async sink, and `emit` awaited | A thenable refused, as in 0.2.0 (M6) |
| Phase 16: a cancelled run stops before its next node | A workflow run node by node, and the report's node outcome and `RuleStatus` documented as open |
| Phase 16: new failure phases, a timeout | `info.phase` documented as open, as in 0.2.0 |
| A later minor: a host's own node kinds | An unknown `kind` refused today (D3) |
| A later minor: `run` in more places, a name exported twice | Each refused today (R9, D5) |
| Phase 15: nothing | — |

### 3.10 The package

No new peer and no new entry point; the peer is expected to stay `>=0.16.2 <0.17.0` (M9, a
prediction step 1 checks). The README gains a section on workflows in step 6, and the demo a page in
step 7.

**Sentences of 0.2.0 that 0.3.0 makes false**, each scoped in the step that changes the flow it
describes, not left for step 6
([§ 10.4](phase-13-plan.md#104-predictions-that-missed-and-process-traps) of Phase 13): in `emit`'s
JSDoc and the README's Events, that `facts` is called once per event and that the batch is handed to
`sink` once (finding 5); in the report's JSDoc and the README's report, that `runs` holds each rule
that ran; the reserved-name messages for `run` and `labels` (finding 3) and the README's reserved
names; the format's table, which gains `kind`, `exports` and the workflow fields; `load`'s JSDoc,
"each rule"; and Limits' "`emit` runs a rule only by its triggers". **And one 0.2.0 left open**
([§ 9](phase-13-plan.md#9-contract-after-this-lands) of Phase 13): `emit`'s JSDoc puts the first
value `onRun` or `onError` threw under `@throws TypeError`, while the code rethrows that value as it
is; step 3 corrects it, as it rewrites that JSDoc.

**P-1 in this phase**: D3, D5's second exporter, R2, R4, R8's statements, R9, R10, R15, D10, D14, an
export's `value`, one expression, and a top-level rule's export, refused (step 2b). **Not P-1, by
decision**: D9.

## 4. Work breakdown

One step per session and per commit ([SR2](../standing-rules.md#sr2),
[SR34](../standing-rules.md#sr34)); the gate after each ([SR8](../standing-rules.md#sr8)); the
`code-reviewer` before each commit that changes a file under `modules/` or `tools/`
([SR33](../standing-rules.md#sr33)), but for the files under `apps/demo` in step 7
([SR49](../standing-rules.md#sr49)). Behaviour is written test-first
([SR13](../standing-rules.md#sr13)), and every new check gets a probe, applied alone and read case
by case ([SR15](../standing-rules.md#sr15), [SR16](../standing-rules.md#sr16)). `eval-rules`' count
moves in steps 2 to 6, and `demo`'s in step 7; the other projects' counts do not move
([SR10](../standing-rules.md#sr10)). No step publishes a timing.

The `step` skill reads a plan's state from this table and from the last step with a recorded
**Outcome**: each step's section ends with that bullet, written in the step's own commit. Every
step's list holds this plan, the skill, and the lines that say which step is next, in `CLAUDE.md`,
`ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`. A step
that adds a line under the CHANGELOG's `[Unreleased]` names it in its Outcome
([SR11](../standing-rules.md#sr11)). A new export enters `src/export-list.spec.ts`' `UNDOCUMENTED`
until step 6.

| Step | Subject | Files | Ships in |
| :--- | :--- | :--- | :--- |
| 1 | The measurements pinned, the plan active | This plan, the skill, `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | No package |
| 2 | The format and `load`, three commits, 2a to 2c | `compile-rule.ts` and its spec, `workflow.ts` and its spec (new), `rule-engine.ts` and its spec, `rule.ts`, `evaluate-rule.ts` and its spec, `rule-trace.ts` and its spec, the barrel and its specs, the README's format, problem codes and reserved names, `CHANGELOG.md` | `eval-rules` 0.3.0 |
| 3 | `sequence`, an array of rules, and the report's tree | `workflow.ts` and its spec, `workflow-run.ts` and its spec (new), `rule-engine.ts` and its spec, `engine-report.ts`, `rule.ts`, the barrel and its specs, the README's engine sections, `CHANGELOG.md` | `eval-rules` 0.3.0 |
| 4 | `run` and the exports at run time | `evaluate-rule.ts` and its spec, `rule-result.ts`, `workflow-run.ts` and its spec, `rule-engine.ts`, `rule.ts`, `rule-test.ts`, the README's opening, format, evaluation and Events sections, `CHANGELOG.md`; `eval-core`'s `src/public-api.spec.ts`, its `SECURITY.md` allowlist | `eval-rules` 0.3.0 |
| 5 | `branch`, and `labels` at run time | `workflow-run.ts`, `rule-engine.ts`, `engine-report.ts`, `workflow-run.spec.ts`, the barrel and `src/export-list.spec.ts`, the README's engine options, Events, Failures, report and Limits, `CHANGELOG.md` | `eval-rules` 0.3.0 |
| 6 | The README, two commits, 6a and 6b | 6a: `compile-rule.ts`, `rule-engine.ts` (`emit`'s JSDoc), `workflow.spec.ts`, `workflow-run.spec.ts`, the README's problem codes and Events, `CHANGELOG.md`; 6b: `modules/eval-rules/README.md`, `readme-examples.spec.ts`, `rule-test.spec.ts`, `workflow.spec.ts`, `src/export-list.spec.ts` (`UNDOCUMENTED` emptied), `CHANGELOG.md` | `eval-rules` 0.3.0 |
| 7 | The demo page | Under `apps/demo/src/app/features/rules/`: one page and its spec, `registry.ts`, and the files Phase 13's step 8 changed | No package: the demo ships in none |
| 8 | The release commit | The previous release commit's list (`eval-rules` 0.2.0's, 19926d7), adapted | The release, `eval-rules` 0.3.0 |
| 9 | The post-publish record | As Phase 13's step 10 | No package |
| 10 | The retrospect | § 9 and § 10 of this plan, `docs/standing-rules.md` if a rule is promoted, `docs/backlog.md` for the batch's entries, the state lines | No package |

How each commit runs follows the 2026-11-25 agreements: steps 2 to 6 are exact patches Claude writes
and measures on the sandbox mirror, run by Claude Code with its probes and the `code-reviewer`; step
7 is pages and plumbing by Claude Code, which stops for the maintainer's reading
([SR49](../standing-rules.md#sr49)), then its Outcome by exact patch; step 1's run and commit, 8's
amend if one is needed, 9 and 10 go to Antigravity, and step 8 to Claude Code, as Phase 13's step 9
did.

### Step 1 — The measurements pinned, the plan active

- Run [§ 1.3](#13-mechanism-questions-measured)'s script on the bundles the gate builds, on the
  maintainer's machine, alone, output into `m14-1a`, and M8's `tsc` against the gate's `.d.ts`; pin
  the scripts and their output by SHA-256 in the step's commit body
  ([SR47](../standing-rules.md#sr47)). Write into § 1.3 any row that differs from Revision 1's, and
  read § 2 against the rows: a decision a row now contradicts goes back to the maintainer, and is
  not adjusted in place.
- Check the peer: M9's list against `eval-rules`' imports at the step's tree.
- Grep the register for entries that send work to Phase 14.
- Point `CLAUDE.md` and the skill at this plan as the active one; `ROADMAP.md`, `docs/README.md`,
  `docs/release-history.md` and `docs/backlog-in-flight.md` name step 1 done and step 2 next. Record
  the gate's baseline counts.

**Exit criteria**: every row of § 1.3 ran on the gate's bundles, and the output's first line names
its Node; no decision of § 2 is contradicted, or the step stopped; doc-links and release-tags are
green; the gate is green with every project's count unchanged.

**The wrong implementation** ([SR20](../standing-rules.md#sr20)): a row copied from Revision 1
without its script run on the gate's bundles.

- **Outcome** (2026-12-19, Revision 1). Every row of § 1.3 ran again in `m14-1a`, on the gate's
  bundles built at 889ae74, under Node v26.4.0 (§ 1.3, "Step 1's run"): M9 differs from Revision
  1's, which listed `Registry`, and now holds the script's list; no other row differs, and no
  decision of § 2 is contradicted. § 3 needs no `eval-core` name that `eval-rules` does not already
  import, so the peer is expected to stay `>=0.16.2 <0.17.0`, a prediction the release commit, step
  8, checks again. No entry in the register sends work to this phase: [E7](../backlog.md#e7) names
  `sequence` and `branch` only as the nodes `parallel` and `fanOut` would sit beside, and stays
  unscheduled. `CLAUDE.md`, the skill, `ROADMAP.md`, `docs/README.md`, `docs/release-history.md` and
  `docs/backlog-in-flight.md` name this plan active, step 1 done and step 2 next, and `ROADMAP.md`'s
  table of phases gains Phase 14's row. The gate on the final tree, the counts steps 2 to 10 start
  from: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589, `eval-rules` 738, `demo` 35 and
  `eval-template` 1151, unchanged; doc-links 514 files, 4253 links, 29 published, 0 dangling;
  release-tags 63 rows, 73 tags, all annotated, 0 failing. Ships in no package.

### Step 2 — The format and `load`

R1 to R4, R8 to R10, D3, D5 and D9's load check; `compileRule` accepts `exports` and `run.<name>`,
and its messages for `run` and `labels` change (finding 3). A workflow loads in this step and runs
in step 3: until then `emit` runs no workflow, which no published sentence promises, as the step
ships in no release on its own.

**Three commits.** The maintainer decided at the step's start, on 2026-12-19, as recommended, via
the question card, whose wording was Claude's, that the step is two commits, 2a and 2b; the
alternative put was one commit, as this plan had it. Before 2b, the same evening and in the same
way, he decided that 2b is split in two, 2b and 2c; the alternative put was 2b whole. **2a** is
`compileRule`'s part: `kind`, `exports` and the `run.<name>` read, the messages for `run` and
`labels`, and a run's own `run`, an object with no member, so that a fact named `run`, which a rule
reaches once `run.<name>` compiles, is not reached, as a fact named `calc` is not; this widens the
step's files by `evaluate-rule.ts` and its spec, `rule-trace.ts` and its spec, and the README's
format table and the two sentences on what a function a field gave reads after the run
([E10](../backlog.md#e10)). **2b** is `load`'s tree: the node shapes, and the checks of R2 to R4,
R10, D3, D5's second exporter and D10, a guard's `if` read as a string. **2c** is the guard,
compiled as R8 says, D9's check, the refusal of an object met twice, from 2b's review, the step's
Outcome and the state lines. The exit criteria below are the step's, and each names the commit that
meets it where it is not 2b.

**Exit criteria**, each a failing assertion before the code: `compileRule` compiles `exports` and a
`run.<name>` read, and refuses `run` in an `onInit` or `onError` item and in any other position, and
`labels` in every position, with the new messages (2a); a run reads `run.<name>` as `undefined`, but
for a name `eval-core` refuses, which fails the run, and reads no fact named `run` (2a); `load`
accepts a sequence, a branch and an array of rules at each depth; it returns each problem of R2, R4,
R10 and D3 at its full path; a repeated `id` at any depth is `duplicate-id`; a name two rules of one
workflow export is a problem, and two rules in different workflows may export it; a `run.<name>`
read is a problem in a top-level rule, in a node before its exporter's, and in a rule of the array
its exporter is in, and is not one after a branch one of whose cases exports it, as that case can
run before it (D9, 2c); a guard's label of a later rule, or of a decision the rule lacks, is a
problem (2c); a node nested deeper than 32 is a problem at its path, and one at 32 is not (D10); a
set with a problem loads nothing, and the set before it still runs.

**Probes**: for 2a, `run` read in an `onInit` or `onError` item accepted; `run` bound to nothing,
so that the facts' `run` is read; `labels` given 0.2.0's message; for 2b, the full path cut to the
top-level index; the tree-wide `id` check reduced to the top level; `triggers` accepted below the
top; the depth bound off by one; for 2c, D9's check removed.

- **Outcome** (2026-12-20, Revision 1). Three commits: 2a (1ecee67), 2b (a09caa2) and 2c, this one.
  `compileRule` accepts `kind: 'rule'` and `exports`, and `run.<name>` where R9 says, and a run
  binds `run` with no member (2a). A rule engine's `load` reads the tree of R1 with the checks of R2
  to R4, R10, D3, D5's second exporter and D10 (2b), compiles each guard as R8 says, and makes D9's
  check (2c). Readings, Claude's: the codes' names, `unknown-kind`, `triggers-in-workflow`,
  `on-init-in-workflow`, `export-outside-workflow`, `duplicate-export`, `unknown-export` and
  `unknown-rule`, and `unknown-decision` widened to a guard's label of a decision its rule lacks; a
  top-level rule's export is refused (**P-1**, § 3.8, § 3.10); an array of rules in `load`'s own
  array is `invalid-field`; an array of rules counts as one node of D10's bound; a workflow node
  whose own fields have a problem is compared by no `id`, as a rule that did not compile is not; a
  workflow node, a case, a `nodes` or `cases` array or an array of rules met a second time is
  `invalid-field` and not read there, and a rule met twice compiles twice, as in 0.2.0; D9's check
  is made only on a set with no other problem; a guard refuses `calc` with a message of its own, and
  reads `labels` only as `labels.<ruleId>.<decision>` or `labels['<ruleId>'].<decision>`; `load`'s
  `TypeError` says that it takes the nodes.

  The reviews: m14-2a stopped on "such a read gives `undefined`", false for a name `eval-core`
  refuses, and the re-cut m14-2a2 scoped it, with no second review; its Minor 2, that `kind`'s
  message and JSDoc name `load`'s workflow nodes, is true since 2b, and its Minor 3 was taken.
  m14-2b stopped on S1, the depth cut that six shipped sentences did not state, and the re-cut
  m14-2b2 states it; its W1, a comment and the message claiming linear time, was taken as text
  there, and the problem list that grows as a product for a tree built in code that shares one
  `nodes` array, with M1, a node met again whose `id` a getter changes, loading and missing from the
  stored tree, is fixed here by the refusal of an object met twice; M2 and M4 were taken in m14-2b2,
  and M3 here. m14-2c stopped on S1: a guard accepted `labels?.<ruleId>.<decision>` and
  `labels.<ruleId>?.<decision>`, which the README and the message said were refused; the maintainer
  chose, as recommended, via the question card, whose wording was Claude's, to refuse them (**P-1**:
  R7 names two forms), and the re-cut m14-2c2 does so, with two rows, with no second review. Its W1,
  D9's check taking time that grows with the square of a sequence's length, as each child copies the
  sets it reads, is left for step 3, by the same decision; its M1, a sentence of the commit message,
  its M2, the message of an object met twice, and its M3, the removed row named, were taken.

  The probes: 2a's P0 to P15 (m14-2a, m14-2a2), 2b's P0 to P31 (m14-2b) and 2c's P0 to P27 (m14-2c),
  with P28 added in m14-2c2, each pack's compare.txt all as predicted. Recorded misses, Claude's
  hand count against the mirror's: 2a's P14, 12 and 18, and in m14-2a2 its P2, 3 and 4; 2b's P28, 1
  and 2; 2c's P6, 1 and 2, P14, 1 and 2, and P24, 7 and 8.

  The CHANGELOG's `[Unreleased]` gains, under Added, "A rule's `kind` and `exports`", "`run.<name>`
  and `run?.<name>`" and "Workflow nodes in a rule engine's `load`", and under Changed, "`load`'s
  `duplicate-id`", "The `reserved-name` messages for `run` and `labels`" and "`load`'s `TypeError`"
  ([SR11](../standing-rules.md#sr11)). `RuleExport`, `RuleNode`, `RuleSequence`, `RuleBranch` and
  `RuleBranchCase` are in `src/export-list.spec.ts`' `UNDOCUMENTED` until step 6. `emit` runs no
  workflow until step 3. `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`,
  `docs/release-history.md` and this plan say steps 1 and 2 done and step 3 next. The gate on the
  final tree: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589, `eval-rules` 844 (738 at step
  1, 785 after 2a, 824 after 2b), `demo` 35 and `eval-template` 1151; doc-links 516 files, 4256
  links, 29 published, 0 dangling; release-tags 63 rows, 73 tags, all annotated, 0 failing. Ships in
  `eval-rules` 0.3.0.

### Step 3 — `sequence`, an array of rules, and the report's tree

§ 3.4 for a sequence and an array of rules, R5, R11 to R14, D2, D6, D7 and D8; § 3.5 but the guard's
phase; the report's tree (§ 3.6, R16), put at this step's gate. `emit`'s JSDoc is rewritten for
workflows, the sentences [§ 3.10](#310-the-package) lists for this flow scoped, and its `@throws`
corrected. The step also makes `load`'s D9 check linear in a sequence's length, step 2's left-open
W1 of 2c's review, with a row that times a long sequence against the same rules as an array.

**Two commits.** The maintainer decided at the step's start, on 2026-12-20, as recommended, via the
question card, whose wording was Claude's, that the step is two commits, 3a and 3b; the alternative
put was one commit, as this plan had it. **3a** is 2c's W1 alone: D9's check reads each node of a
workflow once, each node adding what it provides as the check passes it, and a branch taking back
what each case added before it reads the next, so that its time grows with a sequence's length, and
not with its square; two rows time a sequence of rules, and a sequence of one-rule sequences,
against the same rules as an array. **3b** is the rest of the step: the run, the report's tree as
D11 has it, D12, `emit`'s JSDoc, the step's Outcome and the state lines. By the same decision, the
error info's node field of § 3.5 is this step's, as a node's failed facts name no rule; § 5 said
step 5, Claude's slip.

**Exit criteria**: an event matching top-level rules and two workflows commits the rules' batch
first, then each workflow's batches, in order (D2); a sequence of three rules calls `facts` before
each and the sink once per node, and a later node reads what the sink wrote for an earlier one (R5);
an array of two rules is one snapshot and one batch (D8); under `'stop'`, a failed run in node 2
runs node 2's `onError` batch and no node 3, and so does a refused batch; under `'continue'`, node 3
runs (D6, R11); a nested sequence that fails fails its node of the outer one (R12); one workflow's
failure leaves the next workflow and the queue running; an `emit` from a node's sink runs after the
whole event (R13); `onConflict: 'error'` refuses a node's batch (R14); `onRun` is called once per
event, its existing fields the top-level rules' batch, and its tree as D11 has it (D7); a
thenable from the sink fails the node's batch (M6).

**Probes**: one batch for the whole sequence; `'continue'` read as `'stop'`; the node's `onError`
batch skipped before stopping; facts read once per workflow.

- **Outcome** (2026-12-20, Revision 1). Two commits: 3a (e383329) and 3b, this one. 3a makes D9's
  check read each node of a workflow once, so that its time grows with a sequence's length (2c's
  W1). 3b runs the workflows: `emit` runs, after the top-level rules, each active top-level sequence
  whose trigger matches, in the set's order (D2, R4); a sequence runs its children in order, an
  inactive one never; a rule, or an array of rules, runs as the top-level rules do, its active rules
  alone, with its own call of `facts` after the child before it ended, its own batch and its own
  `onError` batch (R5, D8, R14, M6); a child fails when a run in it fails, its batch fails or is
  refused, or the facts end it, and a sequence when a child fails, under `'continue'` too (R12,
  D12); under `'stop'` no later child runs, and under `'continue'` the next does (D6, R11); a
  workflow that fails ends alone, and an `emit` from a node is queued as the event's (R12, R13). The
  report gains `workflows` (D7, D11), and the error info `node`. `emit`'s JSDoc is rewritten for
  workflows, its `@throws` corrected (Phase 13's § 9), and the sentences of
  [§ 3.10](#310-the-package) for this flow are scoped, in the JSDoc of the report, its phases and
  `Rule`, and in the README's Events, the queue, Conflicts, Failures, Initialization, the report and
  Limits.

  Readings, Claude's: the type names, `RuleEngineBatchReport` for a rule's or an array's report,
  `RuleEngineSequenceReport` and their union `RuleEngineNodeReport`, documented as open; `workflows`
  optional in the type, as D7 has it, and present on every report the engine gives, an `init()`
  call's and a refused event's included; `node` names the sequence whose child failed, the
  innermost; the facts that end the top-level rules' part end that part alone, and the workflows
  still run, as R12 has a workflow's failure end it alone; every top-level trigger, a workflow's
  included, is matched before anything runs, so a `match` that throws ends the event, as in 0.2.0;
  an array none of whose rules is active does not run, and is not in `nodes`, as an inactive child
  is not; the loop guard's `chain` names a workflow's rules after the top-level rules, in the order
  they ran. A branch runs nothing until step 5, which adds its report's type, with D11's shape; a
  rule's `run.<name>` reads `undefined` until step 4.

  The reviews: m14-3a's PROCEED with four Minors, all taken by the amend m14-3a2, with no second
  review: M1, the timing rows' margin, which Claude measured on the sandbox alone, and which on the
  maintainer's machine, under the probes that removed the fix, was barely above the rows' bound
  (Claude's miss), so the rows run at 10,000 and the comment cites the packs' ratios; M2, sandbox
  figures in the message; M3, this table's Files line, which lacked `workflow.ts` and its spec
  (Claude's miss); M4, no row reading a label of a rule added again after a branch, now one.
  m14-3b's stopped on two shipped sentences it measured false, both Claude's pre-flight misses: I1,
  the JSDoc of the report's `error`, of the outcome `'none'` and of `RuleEngineBatchReport`'s
  `failed`, and the README's `'none'`, which still had the facts end the event, where they end its
  top-level rules' part; I2, `RuleEngineConflict`'s `index`, which named the report's or a node's
  `effects` for a conflict an `onError` batch lists. Both are fixed in the re-cut m14-3b2, a delta
  on the stopped index with no second review, with the Minors M2, M3 and M4 (a sentence on what
  `onError` does not hear, two README line breaks, a long JSDoc line); M1, a branch child of a
  sequence, which loads and runs nothing until step 5, is recorded above. The probes: 3a's P0 to P7
  (m14-3a, again in m14-3a2) and 3b's P0 to P16 (m14-3b), each pack's compare.txt all as predicted;
  Claude's hand counts matched the mirror's in both, 3b's P4 revised before it ran, when a row it
  reaches changed.

  The CHANGELOG's `[Unreleased]` gains, under Added, "Workflows run." and "The report's
  `workflows`", and under Fixed, "`emit`'s `@throws`" ([SR11](../standing-rules.md#sr11)).
  `RuleEngineBatchReport`, `RuleEngineNodeReport` and `RuleEngineSequenceReport` are in
  `src/export-list.spec.ts`' `UNDOCUMENTED` until step 6. `CLAUDE.md`, `ROADMAP.md`,
  `docs/README.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` and this plan say steps 1
  to 3 done and step 4 next. The gate on the final tree: `eval-core` 3583, `eval-signals` 478,
  `eval-forms` 589, `eval-rules` 867 (848 after 3a), `demo` 35 and `eval-template` 1151; doc-links
  518 files, 4258 links, 29 published, 0 dangling; release-tags 63 rows, 73 tags, all annotated, 0
  failing. Ships in `eval-rules` 0.3.0.

### Step 4 — `run` and the exports at run time

R6, R15 and D9's run-time `undefined`: `RuleResult` gains an optional field holding the exports, and
`RuleInput` an optional `run` (finding 2, M3, M8). `labels` at run time, R7, moved to step 5: only a
guard reads them, and guards first run there. The maintainer decided so at this step's start, on
2026-12-20, as recommended, via the question card, whose wording was Claude's; the alternative put
was to build them here, witnessed through an internal helper, and again through guards in step 5.

**Exit criteria**: an export is read by every later node, and by no rule of its own array; a failed
or skipped run exports nothing, and its readers read `undefined` (D9); the exports hold whatever
becomes of the node's batch (R6); `evaluateRule` reads an optional `run` input, a plain object, and
refuses one of another shape, as it refuses facts; `run` is frozen as a node reads it, so a rule's
write to it is refused.

**Probes**: exports added before the run completes; `run` shared across workflows of one event.

- **Outcome** (2026-12-20, m14-4a to m14-4a3): `evaluateRule`'s input takes `run`, a plain object,
  its own enumerable properties read once, into a frozen copy, as the input is checked, and refuses
  one of any other shape before any field runs (R15), a value it holds not copied; `evaluateRule`'s
  run evaluates its exports after its outputs, in order, and its result gives them in `exports`,
  frozen, and empty unless `evaluateRule`'s run completed (D5, R6). In a workflow, a node's rules
  read as `run` a copy of the exports of each run that completed in an earlier node of their
  top-level workflow, a nested sequence's and an array's included, whatever became of that node's
  batch; a run that failed, was skipped or is inactive, one in a branch, which runs nothing until
  step 5, and one after a stop export nothing, and a read of what they would have exported gives
  `undefined` (R6, D9); each top-level workflow's run starts with no export, for each event. A run
  reads a frozen copy, and `compileRule` refuses a write to `run.<name>` (step 2a's row); a write
  deeper, as `run.o.x = 2`, compiles, and 0.2.0's write policy refuses it at run time, as it refuses
  a write into any object the field did not create: measured in the reviewing chat's sandbox, with
  no row, since no change of this step reaches that policy.

  Readings, Claude's: `exports` optional in the type, as finding 2 has it, and on every result
  `evaluateRule` and `evaluateInit` give, empty for a run that did not complete, as `effects` is,
  and for `evaluateInit`'s, which evaluates no export; `run` read as its own enumerable properties,
  copied once, as the functions are; a node's rules read one copy, taken as the node starts, and the
  exports of its runs join the workflow's once the node has ended. That no rule of an array reads
  another's is `load`'s (D9, step 2's row): no run reaches such a read, so no run-time row can
  witness it.

  The review: m14-4a's stopped on shipped sentences it measured false, all Claude's pre-flight
  misses: its Critical, `RuleTest`'s JSDoc, in a file the patch did not touch, which named `given`
  the input `evaluateRule` takes without its functions, where that input now takes `run` and
  `runRuleTest`'s `given` does not (R15); and two Importants, `RuleInput`'s and the README's "a
  change made later does not reach the run", false for a change inside a value `run` holds, as the
  copy is one level deep, and "its own enumerable properties are what a rule reads", false for a
  name `eval-core` refuses, which fails the run though `run` holds it. All three are fixed in the
  re-cut m14-4a2, a delta on the stopped index with no second review, with its Minor,
  `evaluateInit`'s `@param` and `Rule`'s `exports`, which named no `run` and claimed every run
  evaluates the exports; and Claude found two more of the same kind as it cut the re-cut, the
  README's opening, whose list of what reaches a rule's expressions lacked `run`, and the README's
  `exports` row and the CHANGELOG, which had any run evaluate the exports, where `evaluateInit`
  evaluates none. [§ 4](#4-work-breakdown)'s row for step 4 names `rule-test.ts` and the README's
  opening. m14-4a2's gate then failed one case, `eval-core`'s `public-api.spec.ts`, "allowlists only
  names the document uses and no code route resolves": its `SECURITY.md` allowlist held `run` as an
  example binding, and `RuleInput`'s new `run` resolves that name by the member route. Claude's
  pre-flight miss, as the sandbox mirror ran `eval-rules`' specs alone, and that spec reads every
  package's exports; the re-cut m14-4a3, a delta on the index m14-4a2 left, takes `run` off the
  allowlist, with no case added or removed, and [§ 4](#4-work-breakdown)'s row for step 4 names that
  spec. The probes: P0 to P15 (m14-4a), its compare.txt all as predicted, and not run again by the
  re-cut, which changes prose alone; Claude's hand counts, written first, matched the mirror's but
  for two, both Claude's misses: P7, 2 against 1, as the probe keeps the copy, which reads a getter
  as the input is checked; and P15, 9 against 8, whose missed row, a write into a member of a value
  `run` holds, refused, was removed after the sweep, as no probe of this step could turn it red.

  The CHANGELOG's `[Unreleased]` gains, under Added, "`run` and the exports", and under Changed,
  "`evaluateRule`'s and `evaluateInit`'s input messages"; its "A rule's `kind` and `exports`" and
  "`run.<name>` and `run?.<name>`" no longer say that a run does not evaluate an export, or that
  `run` has no member ([SR11](../standing-rules.md#sr11)), and the README's format table, its
  paragraph on `run`, Evaluation and Events say what a run reads. `CLAUDE.md`, `ROADMAP.md`,
  `docs/README.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` and this plan say steps 1
  to 4 done and step 5 next. The gate on the final tree: `eval-core` 3583, `eval-signals` 478,
  `eval-forms` 589, `eval-rules` 884, `demo` 35 and `eval-template` 1151; doc-links 518 files, 4261
  links, 29 published, 0 dangling; release-tags 63 rows, 73 tags, all annotated, 0 failing. Ships in
  `eval-rules` 0.3.0.

### Step 5 — `branch`, and `labels` at run time

D4, R7, R8, and § 3.5's guard phase; and `labels` at run time, moved from step 4 by the maintainer's
decision recorded there.

**Exit criteria**: the first case whose `if` is truthy runs its node, and no later case's guard is
evaluated; a case with no `if` runs when no earlier guard holds; with no match nothing runs and the
branch has not failed; a guard reads the facts read before it, `event`, `run.<name>` and `labels`,
and its declared functions; `labels.<ruleId>.<decision>` gives the label of a rule that completed
earlier, and `undefined`, not a throw, for one that did not run, and for an unmatched decision
(finding 4, R7); a guard that throws fails the branch, and `onError` hears of it in the new phase,
naming the branch; a guard's write is refused.

**Probes**: every matching case run; a guard evaluated against the workflow's first facts; a guard's
throw dropped; `labels` built only for rules that ran (finding 4).

- **Outcome** (2026-12-21, m14-5a): `emit` runs each active top-level workflow, a sequence or a
  branch, whose trigger matches the event, in the set's order, and a sequence or a branch runs a
  branch among its children or as a case's node, an inactive one never. A branch reads its cases in
  order and runs the node of the first that holds, as a sequence runs a child, and evaluates no
  later guard; a case with no `if` holds when it is reached; when none holds, the branch runs
  nothing, and has not failed (D4). `facts` is called once for a branch, before its first guard, and
  not at all when its first case has no `if`; each guard reads those facts, read-only, as a rule's
  run does, the event, as `run.<name>` the exports a rule in the branch's place reads, the engine's
  functions, and `labels` (R5, R8). `labels.<ruleId>.<decision>` is the label the rule gave once its
  run completed in a node of the guard's top-level workflow that ran before the branch, and
  `undefined` for a rule whose run failed, was skipped or did not run, and for a decision that
  matched no case; a top-level workflow's run starts with no label, for each event (R7, D9). A guard
  that throws, as one that writes into the facts does, or whose value is a `Promise`, fails the
  branch, and `onError` hears of it in the new phase `'guard'`, `node` naming the branch (D13);
  facts that fail before the first guard fail it, phase `'facts'`, `node` naming it; and a node it
  ran that fails fails it, that node's failure naming the branch as `node`. A label of a rule whose
  `id` `eval-core` refuses, as it refuses `toString`, throws, whether that rule ran or not (from
  step 6's 6a, `load` refuses the guard, D14). The report's tree gains a branch's report,
  `RuleEngineBranchReport`, D11's `{ kind, id, failed, case?, node?, error? }`, in
  `src/export-list.spec.ts`' `UNDOCUMENTED` until step 6.

  Readings, Claude's: `facts` is called before the first guard evaluated, so a branch that evaluates
  none calls it not, as 0.2.0 calls none for an event no rule runs for; a case that held, whose node
  did not run as it is inactive, is the report's `case`, with no `node`; a branch's `error` holds
  what the facts threw before its first guard as well as a guard's throw, which D11 named alone, as
  a batch node's `error` holds what its facts threw; a guard whose value is a `Promise` throws, the
  promise its error's `cause`, as a rule's field fails its run (P-1: an awaited guard can come with
  Phase 16). [§ 1.2](#12-findings-that-shape-the-plan)'s finding 4 is corrected: `eval-core` reads a
  member of `undefined` as `undefined`, measured in the reviewing chat's sandbox, so a label of a
  rule that did not run reads `undefined` with no entry for it, and `labels` holds the labels of the
  runs that completed alone; no row can tell an empty entry from an absent one, so R7's empty
  entries are not built, and the probe "`labels` built only for rules that ran" is P7, labels taken
  from every run, a failed one's included.

  Rows: `workflow-run.spec.ts` gains a describe of the branch's rows, and step 4's row on what
  exports nothing names a case not taken where it named a branch, which ran nothing until this step.
  The probes, P0 to P16, each alone on `workflow-run.spec.ts`, every new case red under at least
  one: every guard evaluated, a case with no `if` skipped, guards reading the event's first facts, a
  guard's throw read as false, a guard's throw in the phase `'evaluate'`, D13's alternative, the
  facts at a branch naming no node, labels from every run, labels shared across events, guards
  reading no labels or an empty `run`, no `Promise` refused, `facts` called before a case with no
  `if`, a held case whose node did not run giving no case, a branch whose node failed not failing,
  and a branch not run at the top or nested. Claude's hand counts, written first, matched the
  sandbox mirror's but for two, each a row Claude marked unsure and did not count: P8, 1 against 2,
  as labels shared across events are shared across the spec's earlier rows too; and P9, 2 against 3,
  as with no `labels` bound the read of `toString` on `undefined` is not refused. The files beyond
  [§ 4](#4-work-breakdown)'s row for this step, which now names them: the barrel and
  `src/export-list.spec.ts`, for the new type, and the README's engine options, Events, Failures,
  report and Limits, whose sentences a branch made false or incomplete.

  The CHANGELOG's `[Unreleased]` gains, under Added, "A branch runs"; its "Workflows run" and "The
  report's `workflows`" name the branch, `RuleEngineBranchReport`, `node`'s branch and the phase
  `'guard'` ([SR11](../standing-rules.md#sr11)). `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`,
  `docs/backlog-in-flight.md`, `docs/release-history.md` and this plan say steps 1 to 5 done and
  step 6 next. The gate on the final tree: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589,
  `eval-rules` 901, `demo` 35 and `eval-template` 1151; doc-links 518 files, 4264 links, 29
  published, 0 dangling; release-tags 63 rows, 73 tags, all annotated, 0 failing. Ships in
  `eval-rules` 0.3.0.

### Step 6 — The README

A section on workflows: the node shapes, `load`'s checks, an event's order, `run` and `labels`, a
sequence's `onError`, a branch, the report's tree, and the limits: D1's sync sink, D9's `undefined`,
R9's places, R10, R15. Every sentence has its claim → witness row
([SR21](../standing-rules.md#sr21), [SR45](../standing-rules.md#sr45)), and every `ts` block a case
in `readme-examples.spec.ts`. The README sentences [§ 3.10](#310-the-package) lists that steps 2 to
5 did not reach.

**Two commits.** The step's pre-flight measured step 5's sentences on a guard's labels before moving
them, and found one incomplete: a guard's `labels.a.toString`, of a rule `a` with a decision named
`toString`, which `compileRule` compiles, loaded, and threw once `a`'s run had completed, its case
matched or not, where the README, the CHANGELOG and `emit`'s JSDoc named a throw for a rule's `id`
alone. Such a read never gives a label, and from 0.3.0 a refusal would be a breaking change, so it
was put to the maintainer, who decided D14 on 2026-12-21. **6a** is D14 alone. **6b** is the
README's section on workflows, the step's Outcome and the state lines.

- **6a** (m14-6a, written 2026-12-21): `load` gives `refused-name`, at the guard's path, for a guard
  that reads `labels.<ruleId>.<decision>`, or `labels['<ruleId>'].<decision>`, where `eval-core`
  refuses the rule's `id` or the decision's name as a member, as it refuses `toString`, whether the
  workflow holds that rule and decision or not, and once for each such label of a guard. A rule with
  such an `id` or decision still compiles and loads, and `evaluateRule` gives its labels: what is
  refused is the guard's read. So no guard that loads throws for the name of a label it reads, which
  is R7's "never throws", and the three sentences on a label that throws are removed.

  The check reads the label through `eval-core` as `load` compiles the guard, over labels that hold
  the rule's `id`, as a run whose rule completed does, and holds no list of names. In the reviewing
  chat's sandbox, not pinned, 143 names, `Object`'s, `Function`'s, `Array`'s and other built-ins'
  among them, each as an `id` and, where it is an identifier, as a decision's name, were each either
  refused by `load` or read by a guard that ran, and none loaded and threw.

  Rows: `workflow.spec.ts` gains four refused labels, an `id` and a decision's name, each read by
  member and by computed member, and one with the rule and its decision in the workflow, which loads
  with a guard that reads another label; step 5's row on a guard that throws for such an `id` is
  removed from `workflow-run.spec.ts`, as no guard that loads reaches it. The probes, P0 to P6, each
  alone on both specs, every new case red under at least one: no check; the `id` alone checked; the
  decision's name alone checked; the label read over labels that hold no rule; the rule refused, and
  not the guard's read alone; and the message writing every `id` as a computed member. Claude's hand
  counts, written first, matched the sandbox mirror's. The CHANGELOG's `[Unreleased]` says it in
  "Workflow nodes in a rule engine's `load`", and "A branch runs" loses its clause
  ([SR11](../standing-rules.md#sr11)). `eval-rules`' count is 905; the other projects' do not move.
  Ships in `eval-rules` 0.3.0.

**Claim → witness** ([SR21](../standing-rules.md#sr21)), for 6b. Each row is a sentence, or a
paragraph, of the README's new, moved or changed text, and the rows that run it; a quoted title is a
row of the file named before it.

| README sentence | Witness |
| :--- | :--- |
| Intro, and the engine's opening: a set of rules and workflows, run for a host's events | `workflow-run.spec.ts`, "commits the top-level rules' batch first, then each matching workflow's batches, in the set's order, and calls onRun once" |
| Security: a guard is an `eval-core` expression, given the facts, the event, the functions, `run` and `labels` | `workflow-run.spec.ts`, "reads in a guard the event, run.<name>, a completed rule's labels, by member and by computed member, and the declared functions" |
| The format: a guard refuses a label `eval-core` refuses to read | `workflow.spec.ts`, "gives refused-name for a label eval-core refuses with its rule and decision in the workflow, once however often a guard reads it, and loads both with no guard that reads it (D14)", and the guard rows "refuses %s in a guard", one a name that `Object.prototype` does not hold |
| The types named: the format's, a node's and a report's | `export-list.spec.ts`, "names every export in a code span of the package README, or allowlists it", with `UNDOCUMENTED` empty |
| A sequence: its children in order, an inactive one never; each child's own `facts` and batch | `workflow-run.spec.ts`, "calls facts before each node of a sequence, after the sink took the batch before it, and hands the sink one batch per node", "runs an array of rules against one call of facts, and hands the sink their effects as one batch", "leaves out of the report an inactive rule, an array none of whose rules is active, and an inactive sequence, and calls no facts for them" |
| `run.<name>`: which runs' exports, whatever became of the batch, none across workflows or events | `workflow-run.spec.ts`, "gives a node the exports of each earlier node of its workflow, a nested sequence's both ways", "gives an array's rules the exports of the nodes before it, and a later node the array's", "keeps a node's exports whatever became of its batch: refused, or failed by the sink (R6)", "starts each top-level workflow, and each event, with no export" |
| What fails a child and a sequence; `'stop'` and `'continue'` | `workflow-run.spec.ts`, "under 'stop', the default, runs the onError batch of a node whose run failed, with the node's facts, and no later node", "under 'stop', runs the onError batch of a node whose batch the engine refused, as onConflict is 'error', and no later node (R14)", "under 'stop', fails a node whose sink returns a thenable, and runs no later node (M6)", "under 'continue', runs the next node after one that failed, and the sequence has failed", "fails a nested sequence's node of the outer one when a child of it failed, under 'continue' too, so that the outer one stops after it", "ends a node when the facts throw before it: the node's report says so, it runs no onError section, no later node runs, and onError hears of it, naming the sequence" |
| A branch: the first case that holds, no later guard; no case held; a case's node, an inactive one never | `workflow-run.spec.ts`, "runs the node of the first case whose guard is truthy, and evaluates no later guard", "runs a case with no if when no earlier guard holds, and nothing, failing nothing, when no case holds", "runs a branch nested in a sequence, and a sequence or a branch as a case node, inactive ones never" |
| What a guard reads, and when `facts` is called for it | `workflow-run.spec.ts`, "calls facts once for a branch, before its first guard, and not at all when its first case has no if", "refuses a guard's write into the facts, failing the branch, phase 'guard'", "gives undefined, with no throw, for a label of a rule that failed, was skipped, is inactive, or whose decision matched no case (R7)", "starts each top-level workflow's labels empty, for each event", and Security's row above |
| What fails a branch | `workflow-run.spec.ts`, "fails the branch when a guard throws: onError hears of it, phase 'guard', naming the branch, and no later guard or node runs", "fails the branch when a guard gives a Promise, phase 'guard', the promise the error's cause", "fails the branch when the facts fail before its first guard, phase 'facts', naming the branch", "fails the branch when the node it ran failed, naming the branch in the node's failure, and stops the sequence holding it" |
| The `ts` block, and the paragraph after it | `readme-examples.spec.ts`, "Workflows: a branch reads the label of the rule before it, and its node what that rule committed and exported" |
| The report's `workflows`, each kind's fields | `workflow-run.spec.ts`, "holds the top-level rules' batch in the report's own fields, and a frozen tree of each workflow that ran in workflows", "gives workflows, empty, on the report of an event no workflow ran for", "gives the report of a branch that ran, frozen: the case that held, and its node's report, absent when that node is inactive" |
| The list of a node report's kinds is open | Held by review: `RuleEngineNodeReport`'s JSDoc; no row can fail a promise about a later release |
| Limits: a trigger's `match` runs no workflow for a payload that is not an object | `workflow-run.spec.ts`, "runs a top-level workflow only when it is active and a trigger names the event and matches the payload, and runs a rule inside it, which has no triggers", for a payload the `match` does not match; no payload, an array, a function, `null` and a string, for a sequence and a branch, in the reviewing chat's sandbox, not pinned. A top-level rule and a workflow are chosen by one function, `rule-engine.ts`' `triggered()`, which `rule-engine.spec.ts`, "runs a rule by a trigger with a match, an empty one included, only for a payload that is an object, not an array or a function (finding 2)", runs for a rule |
| Limits: an active rule inside a workflow runs its filter when it is reached | `readme-examples.spec.ts`, "gives NaN for arithmetic on run.fee whose rule was skipped, and completes, in a workflow load accepts"; in an array and as a case's node, in the same sandbox, not pinned |
| Limits: a read whose source gave nothing is `undefined`; `load` accepts it | `readme-examples.spec.ts`, the row above; `workflow-run.spec.ts`, "gives a run that fails no export: under 'continue', a later node reads undefined (D9)", "gives no export for a run its filter skips, an inactive rule, a case not taken, or a node after a stop", and the label row (R7) above |
| Limits: a failed workflow's earlier batches stay committed | The `'stop'` and `'continue'` rows above, whose sink was handed the batches before the failed node's and nothing that undoes them |
| Limits: a workflow runs through an engine alone | `compile-rule.spec.ts`, the row titled "a kind of a workflow node"; `rule-test.spec.ts`, "throws for a run in given, which evaluateRule's input takes, and runs a rule over a run that holds no member (R15)" |

- **Outcome** (6b, m14-6b, written 2026-12-21; 6a's is above). The README gains `### Workflows`,
  after Events: `RuleNode`, `RuleSequence`, `RuleBranch` and `RuleBranchCase`, named with links to
  the format and to `load`'s checks; the paragraphs on a sequence and a branch, moved from Events as
  steps 3 to 5 wrote them, where Events keeps which workflows run, in what order, and what follows;
  and one `ts` block, a sequence whose second node, a branch, reads the label the first rule gave,
  and whose case's rule reads what that rule committed and exported, its report's tree printed, with
  its case in `readme-examples.spec.ts`. The report's `workflows` names its four types and says that
  the list of kinds is open, and Compilation's list of types gains `RuleExport`, so
  `src/export-list.spec.ts`' `UNDOCUMENTED` is emptied and its `pending-readme` reason removed.

  Limits gains three entries: D9's `undefined`, R15's engine alone, and, Claude's addition, that a
  failed workflow's earlier batches stay committed. The rest of the step's list was reached before:
  D1's sync sink, whose sentence is about every batch, R9's places, in the names' limit, and R10, in
  the format's table. Sentences workflows made incomplete, found in this step's pre-flight and not
  in [§ 3.10](#310-the-package)'s list: the opening line and `createRuleEngine`'s "a set of rules";
  Security's "a rule's expressions", as a guard is one too and reads `labels`; the format's list of
  what a guard refuses, which left out D14's label; and Limits' on a trigger's `match`, which
  selects a workflow too, and on a filter, which runs in a workflow with no trigger.

  Rows: the block's case; one on `run.fee + 1`, `NaN`, where `fee`'s rule was skipped; one on `run`
  in `runRuleTest`'s `given`, refused, which no row ran (R15); and, from Minor 1 of 6a's review, a
  guard's `labels.r.prototype`, as every name 6a's rows refuse is one `Object.prototype` holds, so
  that a check by those names passed them. The probes, P0 to P8, each alone on
  `readme-examples.spec.ts`, `workflow.spec.ts`, `rule-test.spec.ts` and `src/export-list.spec.ts`,
  every new case red under at least one: that check; the rules of an event reading one call of
  `facts`; guards reading no label; nodes reading no export; a read of a name `run` does not hold
  failing the run, D9's alternative; `runRuleTest` taking `run`; the README naming no `RuleExport`;
  and its block not counted. Claude's hand counts, written first, matched the sandbox mirror's. 6a's
  Minor 2, that its row on a rule in the workflow reads the code and the path and not the message,
  which the guard rows read, is recorded and not taken.

  The CHANGELOG's `[Unreleased]` gains, under Changed, "The README documents workflows"
  ([SR11](../standing-rules.md#sr11)). `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`,
  `docs/backlog-in-flight.md`, `docs/release-history.md` and this plan say steps 1 to 6 done and
  step 7 next. The gate on the final tree: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589,
  `eval-rules` 909, `demo` 35 and `eval-template` 1151; doc-links 518 files, 4273 links, 29
  published, 0 dangling; release-tags 63 rows, 73 tags, all annotated, 0 failing. Ships in
  `eval-rules` 0.3.0.

### Step 7 — The demo page

One page under `features/rules/`: a sequence whose second node reads what the first committed, and a
branch on a label, with the report's tree shown. Claude Code writes it and stops for the
maintainer's reading ([SR49](../standing-rules.md#sr49)).

- **Outcome** (written 2026-12-21). Two commits. **7a**, 1d00910 (pack `m14-7a`): the page
  `features/rules/workflow`, "A workflow: a sequence and a branch", its example
  `workflow.example.ts`, one registry entry, after the engine page's, and its smoke case. It creates
  an engine with `createRuleEngine` and loads the workflow of the README's `### Workflows` block,
  `checkout`: a sequence of the rule `discount` and the branch `route`, which chooses its case by
  the label `discount` gave, and whose rule `vip` reads the discount the sink wrote and the total
  `discount` exported. It emits `order-placed` once as it opens, and again on each edit of the
  total, a number input, each time for a new order with no discount and no notification. The page
  shows the order's discount, the notifications, and the report's `workflows` as a tree, one
  indented line per node that ran, with a rule's `outcome` and `effects`, and links the README's
  section.

  The maintainer chose the page's shape before it was written, on 2026-12-21, each as recommended,
  via the question card, whose wording was Claude's: the README's workflow, fixed in the code, with
  the total in the data box, `{ "total": 600 }`, where the alternatives were three nodes, the second
  a rule that reads the committed discount, and the workflow as JSON, with `load`'s problems; an
  event as the page opens and on each edit, where it was a button; and indented lines with the
  effects, where it was the lines without them, or the report as JSON. As in the README, what reads
  the first node's commit is the branch's rule, inside the sequence's second node. The tree's place,
  under the list and not in it, is Claude's: in the list's second column the effects were cut off.

  The values were read first from the built page, in a headless browser in the reviewing chat's
  sandbox: as it opens, a discount of 10, `["vip",540]` and case 0; after the total changes to 300,
  0, `["standard",300]`, case 1, and `none []` for `discount`, which the smoke case had expected as
  committed until then. No other plumbing: `eval-rules` was already in the demo's lint boundary,
  footer and assets. The maintainer read the page before the commit, at 600 and at 300 (its pack's
  `reading.md`). In his window `["standard",300]` wrapped inside its number, beside a long label, as
  the demo's styles let a value break anywhere: cosmetic, recorded and not taken. The gate on 7a's
  tree: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589, `eval-rules` 909, `demo` 36 and
  `eval-template` 1151; doc-links 520 files, 4273 links, 29 published, 0 dangling; release-tags 63
  rows, 73 tags, all annotated, 0 failing.

  **7b**, this commit: the Outcome, the progress sweep, and Minor 1 of 6b's review, in step 6's
  table: the row it names for Limits' sentence on a trigger's `match` emits objects alone, and so
  does not pin an event with no payload, which the table said it did: Claude's error. Its Minor 3:
  6b's commit does not say that it dropped, from [§ 4](#4-work-breakdown)'s row 6, the clause on
  `tools/published-links.txt`, which applied only if a link into the repository was added, and none
  was. No register entry was opened or fixed. Ships in no package.

### Step 8 — The release commit

As [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing) and Phase 13's step 9. `eval-rules`
0.3.0 is a minor of a 0.x package: its CHANGELOG names each published behaviour that changed, the
reserved-name messages and the sentences of [§ 3.10](#310-the-package).

- **Outcome** (written 2026-12-21). One commit, from two packs. `m14-8a`: Claude's exact patch,
  applied and gated by Claude Code, whose `code-reviewer`, run once, alone, after the green gate, as
  the commit changes files under `modules/` ([SR33](../standing-rules.md#sr33)), stopped it: two
  sentences under the CHANGELOG's new heading were false, each measured on the gate's build.
  `load`'s `duplicate-id` does not compare every node read, and a `run` of another shape does not
  throw for an inactive rule. Dating a heading ships every line under it
  ([SR45](../standing-rules.md#sr45)); Claude's pre-flight had compared the two releases' behaviour
  and not read each older line against its paths, Claude's miss. `m14-8a2`, the re-cut, prose only,
  run by Antigravity, with no second review: Claude read each line of the section against its paths,
  measuring where one could fail, and rewrote those two and what else was false or wider than its
  paths: which code each fault of an export's name gives; that a branch does not run an inactive
  node, and calls `facts` only when it reaches a guard; that 0.2.0 refused both reserved names as
  variables, not anywhere; that the input messages are an active rule's; and that `load`'s check of
  `run` and labels goes by place, an inactive node included, the review's Minor 1. Its `lines.mjs`
  checks each on the gate's build, and `lines.txt` holds the result. The README and the JSDoc
  already said the first two as they are, and are unchanged. No code changes.

  `package.json`'s version is 0.3.0, and the CHANGELOG's `[Unreleased]` moves under
  `[0.3.0] - 2026-12-22`, npm's UTC date for a publish before 19:00 Toronto time on 2026-12-22,
  which the maintainer chose before the patch was written, as recommended, via the question card,
  whose wording was Claude's; step 9 corrects it if npm's differs.

  The heading's summary states what the built `.d.ts` shows against 0.2.0's, with comments removed
  (the pack's `dts.txt`, from the gate's build and npm's 0.2.0 tarball): no declaration or member of
  0.2.0's is removed, the one whose type changes is `RuleEngineErrorPhase`, `load`'s parameter is
  renamed, and what is added is [§ 5](#5-public-api-surface-added)'s. The published 0.2.0 bundle and
  the one built from this commit's source were compared in the reviewing chat's sandbox, not pinned,
  over the same rules, inputs, events and options, and each difference found was held against the
  CHANGELOG. Four lines under Changed follow, each beyond what the earlier steps wrote:
  `RuleEngineErrorPhase` gains `'guard'`, which stood under Added alone (Minor 1 of step 5's
  review), with the TypeScript that stops compiling, which the pack's `types.txt` shows; the
  report's `workflows` and the result's `exports` are on every one, so a whole-value comparison
  finds them (the rows on a report's keys in `rule-engine.spec.ts`, and the inactive rule's in
  `evaluate-rule.spec.ts`); the message for an array of rules in the set (`workflow.spec.ts`); and,
  in the line on `duplicate-id`, what its message says. The reserved-name messages and
  [§ 3.10](#310-the-package)'s sentences have their lines from steps 2 to 6.

  The README is unchanged: grepped for "npm", "published" and a version, it holds no publication
  sentence, only the `## Install` command, and it already links the demo site. So are `SECURITY.md`,
  `CONTRIBUTING.md` and the root `README.md` and `CHANGELOG.md`: none holds a sentence 0.3.0 makes
  false. `package.json`'s description, which names neither the engine nor workflows, is kept, as in
  0.2.0. `CLAUDE.md` says 0.3.0 is released, pending publish, and its "Published at" is step 9's;
  the progress lines and the register history's *Unreleased* row say the same, and
  `docs/release-history.md` lists the phase under what shipped. Minor 2 of step 5's review, a
  comment in `evaluateGuard`, waits for a commit that changes `workflow-run.ts`. No register entry
  opened or fixed. Gate on the commit: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589,
  `eval-rules` 909, `demo` 36 and `eval-template` 1151; doc-links 520 files, 4279 links, 29
  published, 0 dangling; release-tags 63 rows, 73 tags, all annotated, 0 failing.

### Step 9 — The post-publish record

As Phase 13's step 10: after the publish and the annotated `eval-rules@0.3.0` tag, the Publication
status row, first, with its tag, the tag paragraph's counts, the register history's *Unreleased* row
made the release's, `CLAUDE.md`'s "Published at", and the progress sweep. Then the maintainer starts
the `Pages` workflow from `master` and reads the footer after a plain reload
([F38](../backlog-retired.md#f38)).

- **Outcome** (2026-12-22, Revision 1). One commit (pack `m14-9a`): Claude's exact patch, applied,
  gated and committed by Claude Code, and amended before its push (`m14-9a2`), as this line named
  Antigravity, for which the pack was written; docs only, no review. The release: eda8156 pushed;
  `eval-rules` 0.3.0 published from the `dist/` of `m14-8a2`'s gate, at 2026-12-22 13:22 UTC by npm,
  so the CHANGELOG's date holds; `latest` is 0.3.0 and access public; the annotated tag
  `eval-rules@0.3.0` is on eda8156 and on the remote. The published tarball's files are those of a
  build of eda8156 in the reviewing chat's sandbox, file for file, after line ends. The Publication
  status row is first, with its tag; the tag paragraph counts it; the register history's
  *Unreleased* row is 0.3.0's, with a new empty one. `CLAUDE.md`'s "Published at" is 0.3.0, and its
  package line names workflows. Step 8's review found one Minor, which `m14-8a2` took. No register
  entry opened or fixed. Gate on the commit: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589,
  `eval-rules` 909, `demo` 36 and `eval-template` 1151; doc-links 520 files, 4280 links, 29
  published, 0 dangling; release-tags 64 rows, 74 tags, all annotated, 0 failing. The `Pages` deploy
  from `master` and the footer read follow this commit; step 10 records them.

### Step 10 — The retrospect

[§ 9](#9-contract-after-this-lands) and [§ 10](#10-retrospect), one retrospect for the phase
([SR7](../standing-rules.md#sr7)), and the state lines, as Phase 13's step 11.

- **Outcome** (written 2026-12-22, Revision 1). One commit (pack `m14-10a`): Claude's exact patch,
  applied, gated and committed by Antigravity; docs only, no review. After step 9's push the
  maintainer started the `Pages` workflow from `master` and read the footer: "Built from commit
  47dfd55", with `eval-core` 0.16.3, `eval-signals` 0.9.0, `eval-forms` 0.10.0, `eval-rules` 0.3.0
  and `eval-template` 0.1.0; the reviewing chat read the same, and the workflow page, on the site
  for the first time, with the values step 7 read before its commit: at a total of 600, a discount
  of 10, `["vip",540]` and case 0, and at 300, 0, `["standard",300]`, `none []` and case 1.
  [§ 9](#9-contract-after-this-lands) is the contract after 0.3.0, and [§ 10](#10-retrospect) the
  retrospect. At this boundary the maintainer chose, via the question card, whose wording was
  Claude's, the backlog batch, [A68](../backlog-retired.md#a68), [F32](../backlog-retired.md#f32)
  and
  [A54](../backlog-retired.md#a54), each `eval-core`'s, where Claude had recommended the first two;
  no rule
  promoted, as recommended; and Phase 15 as the phase after the batch, as recommended
  ([§ 10.5](#105-rules-weighed)). `CLAUDE.md`, the skill and `docs/README.md` name no active plan;
  `ROADMAP.md`, `docs/README.md` and `docs/release-history.md` list Phase 14 as complete;
  `docs/backlog-in-flight.md` records the batch; and the index rows and entries of the three name
  it, which widens this step's Files line with `docs/backlog.md`. No register entry opened or fixed.
  Gate on the commit: `eval-core` 3583, `eval-signals` 478, `eval-forms` 589, `eval-rules` 909,
  `demo` 36 and `eval-template` 1151; doc-links 520 files, 4353 links, 29 published, 0 dangling;
  release-tags 64 rows, 74 tags, all annotated, 0 failing.

## 5. Public API surface added

All from `@zvenigora/ng-eval-rules`. Names are proposals until the steps write them; from 0.3.0
their shapes are bound ([SR12](../standing-rules.md#sr12)).

| Symbol | Kind | Step |
| :--- | :--- | :--- |
| The node types: a sequence, a branch and its case, and the union of a node; `Rule.kind`, `Rule.exports` and an export's type | Types | 2 |
| The report's tree: a workflow's report and a node's | Types | 3; a branch's, 5 |
| `RuleResult`'s exports, `RuleInput.run` | Optional fields | 4 |
| `RuleEngineErrorInfo`'s node | Optional field | 3 |
| The guard's phase | Phase | 5 |

`load`'s parameter stays `readonly unknown[]`. No declaration or member of 0.2.0's is removed or
narrowed.

## 6. Verification gates

The gate of [SR8](../standing-rules.md#sr8), unfiltered, after every step, over every project. A
green `test` is not a type-check ([SR9](../standing-rules.md#sr9)).

## 7. Risks

| Risk | What goes red |
| :--- | :--- |
| A later node reads the facts an earlier one read, not what it committed | Step 3's facts-before-each-node row |
| A sequence commits once at its end | Step 3's sink-once-per-node row |
| `'continue'` stops, or `'stop'` skips the failed node's `onError` batch | Step 3's stop and continue rows |
| A rule reads an export of a rule in its own array | Step 2's load-check row: `load` refuses such a read, so no run reaches it |
| A label of a rule that did not run throws | Step 5's `undefined` row (finding 4) |
| D9's check refuses a read a branch can provide, or admits one nothing can | Step 2's sequence, branch and array rows |
| A sentence of 0.2.0 that a workflow makes false is shipped unchanged | Held by each step's pre-flight ([§ 3.10](#310-the-package)) and review, [SR45](../standing-rules.md#sr45) |
| A shape published in 0.3.0 cannot carry Phase 16's async run | Nothing in the gate. Held by [§ 3.9](#39-what-phases-15-and-16-need-from-030s-shapes), read at step 1's gate and in step 6 |

## 8. Questions

Two were open, each with its recommendation first, for the maintainer to decide at the gate of the
step named; both are decided.

- **Q1, the report's tree** (step 3; decided as recommended, D11). *Recommended*: the report gains
  `workflows`, one entry per workflow that ran, in the set's order; a node's report is
  `{ kind, id, … }`, a batch node with 0.2.0's `runs`, `effects`, `conflicts`, `outcome` and
  `onError`, a sequence with `nodes` and `stopped`, a branch with the chosen case's index and its
  node. *Alternative*: a flat list of node reports, each with its path.
- **Q2, the guard's phase** (step 5; decided as recommended, D13). *Recommended*: a new phase,
  `'guard'`, with the branch's `id` in the `info`'s new node field. *Alternative*: `'evaluate'`,
  with that field naming the branch.

## 9. Contract after this lands

Written by step 10, from the code at `eda8156`, which the tag `eval-rules@0.3.0` names. It is what
Phases 15 and 16 start from, and what a release of `eval-rules` keeps.

**What there is.** `@zvenigora/ng-eval-rules` 0.3.0 on npm, published 2026-12-22, whose peers are
`@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and `acorn-walk` `^8.3.0`, as 0.2.0's; the names of
[§ 5](#5-public-api-surface-added), whose shapes are bound from 0.3.0
([SR12](../standing-rules.md#sr12)), with no declaration or member of 0.2.0's removed and one type
widened, `RuleEngineErrorPhase`, which gains `'guard'` (step 8); its README's section on workflows,
whose `ts` block has a case in `readme-examples.spec.ts` (step 6); and the demo's page "A workflow:
a sequence and a branch", under `features/rules/`, on the site since its deploy from `47dfd55`
(steps 7 and 10).

**What Phases 15 and 16 start from**, and cannot change, is
[§ 3.9](#39-what-phases-15-and-16-need-from-030s-shapes)'s table. A refusal of 0.3.0 can be lifted
by a later minor, and an acceptance cannot be withdrawn: [§ 10.2](#102-p-1-counted) lists the
refusals, and the two Phase 16 can lift. One acceptance is this phase's departure from P-1, D9: a
read whose source did not run gives `undefined`, with no error, so a later release cannot make such
a read an error without a breaking change.

**A release of `eval-rules`** follows [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing).
Its `eval-core` peer stops below 0.17.0, as the other downstream packages' do, so an `eval-core`
0.17.0 releases it in the same commit, with its range raised ([SR42](../standing-rules.md#sr42)).

**Left open.** This phase opened no register entry and fixed none. The reviews' Minors recorded and
not taken are these. In the code: step 5's Minor 2, a comment in `evaluateGuard` on why it needs no
check that the walk unwound, for a commit that changes `workflow-run.ts`. In the rows: 6a's Minor 2,
that its row on a rule in the workflow reads the code and the path and not the message. In the
README: 6b's Minor 2, optional, that Limits' "able to run before it" could link back to Loading,
which defines it. On the demo's page: a value that wraps inside its number beside a long label,
cosmetic (step 7). Of what [Phase 13](phase-13-plan.md#9-contract-after-this-lands) left open, step
3 corrected the `@throws` of `emit`'s JSDoc; its step 7's Minor 1, that no row calls a declared
function from a function the rule made after the run, stays; and so do the two costs the README's
Limits state, the events one `emit` runs, and the conflict check, whose cost grows with the square
of a batch's keyed effects, and which now runs for each node's batch.

## 10. Retrospect

Written in step 10, 2026-12-22 ([SR7](../standing-rules.md#sr7)). Like Phase 13's, it keeps what a
later plan can reuse; each step's Outcome in § 4 says what that step did.

### 10.1 What landed

`@zvenigora/ng-eval-rules` 0.3.0, published 2026-12-22 and tagged at `eda8156`, in nine steps and 14
commits from 2026-12-19 to 2026-12-22, and this record; Revision 1 was a commit of its own,
`889ae74`, on 2026-12-19. Beside the plan ran one commit of its own, `4fa67f5`, after step 9:
[F16](../backlog.md#f16)'s re-audit, which raised three packages in the lockfile.

| Step | Commits | Trailer | `eval-rules` cases |
| :--- | :--- | :--- | ---: |
| 1 | 14-1b, `a3c5e71` | Claude Opus 5.5 and Gemini 4 Neon | 738 |
| 2 | 2a, `1ecee67`; 2b, `a09caa2`; 2c, `d4f6528`, each a re-cut | Claude Opus 5.5, with Gemini 4 Neon for 2b | 785, 824, 844 |
| 3 | 3a, `e383329`, amended before its push; 3b, `813b779`, a re-cut | Claude Opus 5.5, with Gemini 4 Neon for 3b | 848, 867 |
| 4 | 14-4a3, `d6ba35e`, the re-cut of 14-4a and 14-4a2 | Claude Opus 5.5 and Gemini 4 Neon | 884 |
| 5 | 14-5a, `3c17eb8` | Claude Opus 5.5 | 901 |
| 6 | 6a, `af39f9b`, and 6b, `8167010` | Claude Opus 5.6 | 905, 909 |
| 7 | 7a, `1d00910`, and 7b, `bd80713` | Claude Opus 5.6, with Gemini 4 Neon for 7b | 909; `demo` 35 → 36 |
| 8 | 14-8a2, `eda8156`, the re-cut of 14-8a | Claude Opus 5.6 and Gemini 4 Neon | 909 |
| 9 | 14-9a, `47dfd55`, amended by 14-9a2 | Claude Opus 5.6 | 909 |
| 10 | This commit | This commit's | 909 |

The other libraries' counts moved in no step ([SR10](../standing-rules.md#sr10)): `eval-core` 3583,
`eval-signals` 478, `eval-forms` 589 and `eval-template` 1151 from step 1 to this commit, and
`demo`'s moved in step 7 alone. One file under `modules/` outside `modules/eval-rules` changed,
`eval-core`'s `src/public-api.spec.ts`, by one name of its allowlist (step 4), and none under
`tools/`. The register's live entries stayed at 32.

### 10.2 P-1, counted

[§ 0](#0-rules-the-plan-adds)'s rule, which is [SR51](../standing-rules.md#sr51), is marked where
[§ 2](#2-decisions--recorded-not-reopened) and [§ 3.10](#310-the-package) name it, and in the
Outcomes of steps 2 and 5. The refusals 0.3.0 ships under it:

| # | What 0.3.0 refuses | Decided | Asked to lift by |
| ---: | :--- | :--- | :--- |
| 1 | An unknown `kind`: the set of node kinds is closed | D3 | — |
| 2 | A name two rules of one workflow export | D5 | — |
| 3 | A node nested deeper than 32 | D10 | — |
| 4 | A guard's label `eval-core` refuses to read | D14 | — |
| 5 | An empty `nodes` or `cases`, a case after one with no `if`, and an array child that is empty or holds a workflow node | R2 | — |
| 6 | `triggers` below the top level | R4 | — |
| 7 | Statements in a guard, and in an export's `value` | R8, § 3.2 | — |
| 8 | `run.<name>` in an `onInit` or `onError` item | R9 | — |
| 9 | An `onInit` item in a rule inside a workflow | R10 | — |
| 10 | `run` in `runRuleTest`'s `given` | R15 | — |
| 11 | An export of a top-level rule | Step 2, 2b | — |
| 12 | A guard's label read with `?.` | Step 2, 2c's re-cut | — |
| 13 | A guard whose value is a `Promise`, which fails its branch | Step 5 | Phase 16 could await it |

The thenable from the sink, refused since 0.2.0, was Phase 14's to lift in Phase 13's
[§ 10.2](phase-13-plan.md#102-p-1-counted); D1 moved it to Phase 16, and 0.3.0 refuses it as 0.2.0
did. **One decision departs from P-1**, the maintainer's D9: a read whose source did not run gives
`undefined`, where the stricter reading fails the run. Step 6 states its consequence in the README's
Limits, that arithmetic on such a read is `NaN`.

### 10.3 How the commits ran

**Six of the ten code reviews stopped a commit, each on a shipped sentence that a measurement showed
false.** `m14-2a`'s, that a read of `run.<name>` gives `undefined`, false for a name `eval-core`
refuses; `m14-2b`'s, on `load` finding every problem, where nothing said that a node 33 deep is not
read; `m14-2c`'s, that a guard refuses any other use of `labels`, where it accepted `?.`;
`m14-3b`'s, on the report's JSDoc, which still had the facts end the event, and on a conflict's
`index`; `m14-4a`'s, on `RuleTest`'s JSDoc, in a file the patch did not touch, and on two sentences
on what `run` holds; and `m14-8a`'s, on two CHANGELOG lines steps 2 and 4 had written. Three of the
six, `m14-3b`'s, `m14-4a`'s and `m14-8a`'s, were at least in part sentences written before the patch
that the patch or its release made false or shipped, the class Phase 13's
[§ 10.4](phase-13-plan.md#104-predictions-that-missed-and-process-traps) names first.

Each was Claude's pre-flight miss, so each re-cut was not a fix round and had no second review
(agreement 1). Five changed prose alone, or prose and one row, and `m14-2c2` changed the code, by
the maintainer's decision, to refuse what the sentence said was refused. A seventh re-cut,
`m14-4a3`, followed a red gate, and no review
([§ 10.4](#104-predictions-that-missed-and-process-traps)). The reviews of 3a, 5a, 6a and 6b did not
stop; 3a's four Minors were folded by an amend.

**The commits were split by what they needed**, as in Phase 13. Every one was Claude's exact patch,
written and measured in the reviewing chat's sandbox and applied through the index with the tree
compared. Claude Code ran each pack that needed a new case, a probe sweep or the `code-reviewer`,
and step 7's page, which the maintainer read before it was committed
([SR49](../standing-rules.md#sr49)); Antigravity ran step 1's run and commit, 7b, and the re-cuts
with no new case and no change of code, the release commit's among them; and Claude Code ran step
9's pack, which was written for Antigravity (§ 10.4). Of the 14 commits, six name Antigravity's
Gemini 4 Neon in their message. Steps 2, 3 and 6 were split into two or three commits, at their
start or during them.

### 10.4 Predictions that missed, and process traps

- **A type's description has twins.** Step 4 widened `RuleInput`, and `RuleTest`'s JSDoc, in another
  file, described its `given` as that input; step 3 rescoped the README's sentence on `error`, and
  not its JSDoc twins. The pre-flights of steps 5 and 6 were made with this lesson in hand, and
  their reviews did not stop.
- **An exported member can turn another package's spec red.** `RuleInput`'s `run` resolved a name
  that `eval-core`'s `public-api.spec.ts` held as an example in its `SECURITY.md` allowlist, and the
  gate failed there: that spec reads every package's exports, and the mirror had run `eval-rules`'
  specs alone (step 4).
- **A release reads each line under its heading.** `m14-8a`'s pre-flight compared the behaviour of
  0.2.0 and 0.3.0, and did not read the older lines of `[Unreleased]` against their paths, as
  [SR45](../standing-rules.md#sr45) says the release step does. The re-cut read each, found more
  than the review had, and pinned a check of them, `lines.mjs`.
- **A finding was false, and held a design.** [§ 1.2](#12-findings-that-shape-the-plan)'s finding 4
  had a label of a rule that did not run throw, and R7 built an empty entry for each rule against
  it; `eval-core` reads a member of `undefined` as `undefined`, measured at step 5, so the entries
  were not built. The finding was written as a statement and had no row in § 1.3, which this plan's
  opening asks for.
- **M9's list was a search's, not a parse's**: it named `Registry`, a word near an import, and step
  1's script, which reads the import statements, corrected it.
- **A timing row's margin was measured on the sandbox alone.** On the maintainer's machine 3a's two
  rows were barely above their bound under the probes that remove the fix, so the amend runs them at
  10,000 and cites the packs' ratios.
- **An optional chain is a path.** Step 2's sentence on the two forms of a guard's label was
  measured on the forms it named, and not on the same forms with `?.`.
- **A pack's Outcome names its agent before the run.** Step 9's pack was written for Antigravity and
  run by Claude Code, so its Outcome and trailer were false until the amend, `m14-9a2`; a prompt now
  says which agent it is for, and stops if another runs it.
- **Probe predictions** ([SR16](../standing-rules.md#sr16)), written before each run from the
  mirror: every probe on the maintainer's machine turned red the rows predicted for it. Claude's
  hand counts, written before the mirror's, missed in steps 2, 4 and 5, each recorded in its
  Outcome.

What held: the peer stayed `>=0.16.2 <0.17.0`, as step 1 predicted, and § 3 needed no other
`eval-core` name; Phase 13's [§ 3.12](phase-13-plan.md#312-what-phase-14-needs-from-020s-shapes) was
enough, since every shape this phase added was refused by 0.2.0 or is an optional field, but for the
phase `'guard'`, which joins a list 0.2.0 documents as open; the published tarball equals Claude's
build of `eda8156` after line ends (step 9); and the publish before 19:00 Toronto held the
CHANGELOG's date.

### 10.5 Rules weighed

The rule of § 0, the rule the reviews applied, the candidate Phase 13 declined, and the agreements
of 2026-11-25 were weighed against the steps they governed. The rule texts are in
`docs/standing-rules.md`, each with its *Origin* and *Red*.

| Candidate | Decision | Reason | *Origin* in this plan |
| :--- | :--- | :--- | :--- |
| P-1, where the design leaves a reading open, the release ships the stricter one | **Stands as [SR51](../standing-rules.md#sr51)**, unchanged | Marked at each use; the one departure, D9, is the maintainer's decision and is marked so (§ 10.2) | § 0; § 10.2 |
| [SR45](../standing-rules.md#sr45), a shipped sentence claims no more than its witnesses run | **Stands**, unchanged | Six reviews stopped on it before a commit (§ 10.3); its sentence on the release step already asks for what `m14-8a`'s pre-flight left out | § 10.3; § 10.4 |
| A step that changes a flow re-reads every shipped sentence about that flow, not only its new ones, and measures a review's suggested wording before shipping it | **Declined** again, the maintainer's decision at this step, as recommended | The case for it is stronger than at Phase 13, as three of the six stops were of this class; SR45 already says it, and the reviews of steps 5 and 6, whose pre-flights had the lesson in hand, did not stop | § 10.3; § 10.4 |
| The working agreements of 2026-11-25 | **Kept as agreements**, as Phase 13's [§ 10.5](phase-13-plan.md#105-rules-weighed) decided | They held: no commit had a second review or a second fix round (§ 10.3) | § 10.3 |

At this phase boundary the maintainer chose the backlog batch ([SR48](../standing-rules.md#sr48)):
[A68](../backlog-retired.md#a68), a getter read twice under a read hook,
[F32](../backlog-retired.md#f32),
the
barrels' type re-exports, and [A54](../backlog-retired.md#a54), a cached case-insensitive hit that
outlives
an earlier match, in one `eval-core` patch, which releases no downstream package
([SR42](../standing-rules.md#sr42)). Claude had recommended the first two, as A54's fix costs a
cached lookup its constant time and is to be measured first ([SR28](../standing-rules.md#sr28)); the
other alternatives put were A68 alone, and no batch. None of the three was past the fix bar. The
phase after the batch is Phase 15, `eval-rules` 0.4.0, the `/signals` entry point, as recommended;
the alternatives put were Phase 16, Phase 20 and [E13](../backlog.md#e13)'s two minors. It has a
design and no plan.
