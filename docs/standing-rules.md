# Standing rules

The process and verification rules that hold for the libraries, in one place. `CLAUDE.md`
imports this file, so every session loads it; the `code-reviewer`, which does not see the import, reads it first.

- **Cite a rule as a link**, `[SR16](docs/standing-rules.md#sr16)` from the root, rather than
  restating it: restated copies drifted, which is why this file exists ([F27](backlog-retired.md#f27)).
- **IDs are never renumbered or reused.** A retired rule keeps its entry, with its reason.
- **A plan's § 0 lists only the rules it adds**; its retrospect commit promotes those that stand. Older
  plans number their own rules, and [the table at the end](#old-numberings) maps them. Each rule gives
  its statement, its *Origin*, where it was earned and the detail stays, and *Red*, what fails.

## Plans and steps

- <a id="sr1"></a>**SR1 — A plan only for a multi-commit item.** A plan document is for one item that
  needs more than one commit, under `docs/<item>/`. A one-commit item, or a batch of independent ones
  however many commits it runs to, gets none: its exit criteria live in the prompt, and its register
  entry records what verified it. *Origin*: none recorded. *Red*: nothing — held by review.
- <a id="sr2"></a>**SR2 — One step, done by its criteria, or stopped.** Execute one numbered step per
  session and do not begin the next, however small. A step is done when its stated exit criteria are
  met, not when the code looks finished. If it turns out to be wrong, stop and say so rather than
  improvise a replacement design. *Origin*: none recorded. *Red*: nothing — held by review.
- <a id="sr3"></a>**SR3 — The file list is the scope.** A file outside the step's list, a project it
  does not name, an unlisted rename or delete, or a `package.json` outside a release step is a
  stop-and-replan, unless widened at the confirmation gate with its reason. Something wrong nearby is
  reported, not fixed. *Origin*: [Phase 10 § 6](documentation/phase-10-plan.md#6-verification-gates);
  the check, [Phase 11 § 10](documentation/phase-11-plan.md#10-retrospect). *Red*: nothing —
  `git status --porcelain`, read by hand; `git diff --name-status HEAD` lists no untracked file, and a
  file a step creates is one until it is staged.
- <a id="sr4"></a>**SR4 — A plan correction lands in the step that finds it**: in that step's commit,
  with the reason in its body and the report, never in a commit of its own or drafted ahead; scope,
  file list, chores, cross-references and stale prose are editable in place. The step
  cannot amend the exit criteria fixed at its gate, but one naming something that does not exist is
  corrected, recorded, and does not halt the step; one that can be met is never weakened.
  *Origin*: none recorded. *Red*: nothing — held by review.
- <a id="sr5"></a>**SR5 — Deferred work goes in the register.** Anything noticed and not done goes in
  `docs/backlog.md` by stable ID, never carried forward in a commit body or a plan, and a step that fixes an entry
  updates it in the same commit. A retired entry moves to `docs/backlog-retired.md`; its index row
  stays, with any anchor a published README links. *Origin*: [the register](backlog.md#why-this-file-exists).
  *Red*: doc-links, on a link a retirement left dangling or a published anchor lost.
- <a id="sr6"></a>**SR6 — Design records stay as written.** A completed plan or summary is not updated
  to match the code, and its line citations refer to the commit that wrote it. Two edits are allowed,
  both to a link that would dangle: a link into the register is re-pointed to the entry's place in
  `backlog-retired.md`, and a link to a file that no longer exists anywhere in the tree becomes a
  permalink at the target's last commit. A live document cites a heading or a symbol, not a line, and
  names the document with a section number, as two plans have a § 9. *Origin*: [Phase 10 § 3.8](documentation/phase-10-plan.md#38-links-and-mentions-what-is-re-pointed-and-what-stays-as-written);
  the register's links, [A30's retirement](backlog-retired.md#a30).
  *Red*: doc-links, on the dangling link.
- <a id="sr7"></a>**SR7 — One retrospect per track**, no per-step summaries in new work. *Origin*: none. *Red*: nothing.
- <a id="sr48"></a>**SR48 — A register entry schedules work only past the fix bar.** An entry is
  fixed when it is one of four things: a security route, which is a way past a guard that a README
  or `SECURITY.md` documents, open to the least trusted author they name; a published sentence that
  is false now ([SR31](#sr31)); a blocker of the active plan; or a defect a consumer reported. Any
  other entry is recorded as [SR5](#sr5) says, pinned by a row where one is cheap, stated in the
  README where a consumer can meet it, and marked not scheduled: it starts no track. An entry opened
  while another is fixed does not join that track ([SR3](#sr3)), and is weighed against the bar by
  itself. Between two feature releases at most one backlog batch runs, of at most three entries in
  one release, chosen at the phase boundary; a security route and a false sentence do not wait for
  it. *Origin*: the maintainer, 2026-11-14: "Currently the library stuck on backlog. Each new fixes
  open new ones". The [A48 plan](a48/plan.md) retired six entries and opened eight, each found by
  listing the paths a fix's sentence reaches ([SR45](#sr45)), and Phases 12 and 17 had plans with no
  step run. *Red*: nothing — held by review, at each phase boundary and whenever an entry is opened.

## The gate and what ships

- <a id="sr8"></a>**SR8 — The gate** is `npx nx run-many -t lint test build --skip-nx-cache
  --output-style=static`, run after every step and before every commit. Its root `test` target
  runs doc-links and release-tags; `npm run lint`, `npm test` and `npm run build` run the same targets
  cached, and the `step` skill's `lint test` run is its baseline, not the gate. Never filter it with
  `-p`, which drops a missing project silently, and never run it in parallel with another nx or Jest
  run: parallel runs hung the maintainer's machine, RAM and disk exhausted. The gate covers the
  committed tree, so any edit after a green gate re-runs it. That includes prose: doc-links, the README
  counts and the document cases read it. *Origin*:
  [Phase 10 § 6](documentation/phase-10-plan.md#6-verification-gates); the committed tree, step 4's
  post-gate prose edits and step 7a's review Critical ([A24 plan § 10.5](a24/plan.md#105-rules-weighed)).
  *Red*: it is the gate; a `-p`, a parallel run or an edit after it — nothing, held by review.
- <a id="sr9"></a>**SR9 — A green `test` is not a type-check.** Jest compiles each spec file through
  `tsconfig.spec.json` and is more permissive than the build. The gate's `build` runs each project's
  default `production` configuration, through `tsconfig.lib.prod.json`, which extends
  `tsconfig.lib.json` and changes no type-checking option. *Origin*:
  [Phase 3 step 3](signals/step-3-summary.md#52-noticed-not-fixed), `TS7053`. *Red*: `build`.
- <a id="sr10"></a>**SR10 — Test rows move as the plan says**, from the counts it records; any other
  movement is a regression or a scope breach, not a count to correct, and a pre-existing spec that now
  fails is a regression, not a stale test. *Origin*:
  [Phase 10 § 6](documentation/phase-10-plan.md#6-verification-gates). *Red*: nothing — read by hand.
- <a id="sr11"></a>**SR11 — Every change states where it ships**: in no package (documents outside
  `modules/`, specs, tooling); in a package's next release, with an `[Unreleased]` line in its own
  `modules/<name>/CHANGELOG.md` in the same commit; or as the release, by
  [CONTRIBUTING's Releasing](../CONTRIBUTING.md#releasing), whose headings carry npm's publish date in
  UTC. *Origin*: none recorded. *Red*: nothing — held by review.
- <a id="sr12"></a>**SR12 — A changed shape is a breaking release.** A published package's exported
  symbols are its contract, so changing one's shape needs an explicit callout, a version bump and an
  entry in that package's own CHANGELOG. Prefer additive changes. *Origin*: none recorded. *Red*:
  nothing in the gate: `export-list.spec.ts` and `public-api.spec.ts` catch an undocumented export,
  not a changed shape.
- <a id="sr42"></a>**SR42 — A downstream package releases in the same commit as the `eval-core` that
  leaves its range.** If the workspace's `eval-core` version falls outside a downstream package's
  peer range, that package releases in the same commit, with its range raised. The workspace lint
  reads each peer range against the workspace version, so a release split across commits leaves
  `master` red between them. *Origin*: [the A24 plan's § 10.4](a24/plan.md#104-the-7a-replan),
  step 7a's red gate; the A45 plan's 0d305a3 as the precedent. *Red*: lint's `@nx/dependency-checks`,
  "The version specifier does not contain the installed version", at the downstream manifest's peer
  line.
- <a id="sr51"></a>**SR51 — A first release ships the stricter reading.** Where a design leaves a
  reading of a published shape open, the release that first publishes the shape ships the stricter
  one: a refusal can be lifted in a later minor, and an acceptance cannot be withdrawn without a
  breaking release ([SR12](#sr12)). Each use is marked with this rule's ID where the plan makes it,
  so that the retrospect counts the uses and which of them a later phase asks to lift. *Origin*:
  the [Phase 12 plan's § 0](eval-rules/plan.md#0-rules-the-plan-adds), P-1, used 25 times
  ([its § 10.2](eval-rules/plan.md#102-p-1-counted)) and weighed in its
  [§ 10.5](eval-rules/plan.md#105-rules-weighed); the [Phase 17 plan's § 0](eval-template/plan.md)
  holds the same rule as its own P-1. *Red*: nothing — held by review.

## Tests and probes

- <a id="sr13"></a>**SR13 — Test-first for behaviour; equivalence for a refactor.** New behaviour is
  written test-first. A pure refactor is gated by the existing suite, gains specs once green, and has
  its equivalence argued path by path. *Origin*: none recorded. *Red*: nothing — held by review.
- <a id="sr14"></a>**SR14 — Never weaken an assertion to pass.** Never weaken or delete one to make a
  change pass; if it encodes wrong behaviour, flag it and ask. A case a decision makes vacuous is
  removed, not kept green, with its reason and count, approved at the step's confirmation gate or in a
  one-commit item's prompt. *Origin*:
  [Phase 10 § 6.1](documentation/phase-10-plan.md#61-the-spec-discipline-for-documentation). *Red*:
  nothing — held by review.
- <a id="sr15"></a>**SR15 — Every check gets a probe.** A check that would pass without the code it
  tests is worse than none. Every new check, and every existing assertion a change relies on as its
  witness, gets a probe that breaks what it claims to catch and is seen to fail; [SR16](#sr16) says how.
  A contrast row, green on the change by design, is probed by its own wrong implementation, since the
  change's probe leaves it green. *Origin*: [Phase 1 step 3](side-effects/step-3-summary.md#2-the-critical-found-mid-step-positional-popping);
  [A33 plan § 10.2](a33/plan.md#102-plan-corrections-by-step-and-revision), Revision 4; the A33 plan's
  W6, green under the change's probe until the text-only patch
  ([§ 10.3](a33/plan.md#103-each-probe-prediction-that-missed-and-why)). *Red*: nothing — held by review.
  Its instance is witnessed by the text-only patch, which turns the A33 plan's W6 red at its own line.
- <a id="sr16"></a>**SR16 — Probes are applied alone and read case by case.** Apply each alone, against
  every case, and revert it; read which cases went red, and predict them from what the probe changes,
  not from which step owns the rows. A probe that removes a whole call cannot show which test inside it
  carries the load, so probe each test. A probe changes only the mechanism its row claims: a patch that
  also changes a second mechanism, such as an early return that bypasses a callback, makes the cause of
  the red set unreadable. The prediction names every existing row that pins the same mechanism, read from
  the specs, not from the rows a measurement file happened to run. *Origin*:
  [A45 § 10.2](a45/plan.md#102-each-corrected-prediction-and-why-it-was-wrong);
  [A33 plan § 10.3](a33/plan.md#103-each-probe-prediction-that-missed-and-why), the text-only patch,
  whose 73 rows were predicted from the A34 rows alone. *Red*: nothing — held by review.
- <a id="sr17"></a>**SR17 — Check the setup separately.** Before writing an assertion, describe the
  setup in which the invariant is false and confirm the fixture can reach it. The usual vacuous shapes:
  a hook never registered, a guard whose absence changes nothing for one callback,
  `expect(x).not.toThrow()` for a behavioural claim, and one fixture shared by both arms of a comparison. *Origin*: [Phase 3 step 4](signals/step-4-summary.md#probes). *Red*: nothing.
- <a id="sr18"></a>**SR18 — A refusal case asserts its message.** A refusal's message names its layer,
  and a case expecting a refusal asserts that message, never a bare `toThrow()`, since the cheapest
  green is a setup that fails first. A message two layers share is a gap unless some row's side effect
  separates them. *Origin*: [the A35 plan's second § 1.2](a35/plan.md#12-standing-rules-from-revision-16).
  *Red*: nothing — held by review.
- <a id="sr19"></a>**SR19 — Every option and store shape gets a leg.** Every option the code path
  reads, `caseInsensitive` included, and every store shape it accepts gets a leg, not only the default.
  Re-check the fixture under each leg, and assert the caller's own object beside the store: under
  `caseInsensitive`, `fromContext` copies a plain context into a `Registry`. A refusal row's fixtures
  include a blocked name the object's prototype holds and one it does not, and a null-prototype object:
  a check that falls back to the prototype refuses only the names the prototype holds. A measurement
  that reports a leg checks that the option reached the code path, by a result only that leg gives:
  under `caseInsensitive`, a key read by a case variant. *Origin*:
  [the A35 plan's second § 1.2](a35/plan.md#12-standing-rules-from-revision-16);
  [A33 plan § 10.4](a33/plan.md#104-reviewer-findings-that-changed-dictated-text), step 2's Critical,
  whose characterisation tried only names the prototype holds;
  [A48 plan § 10.5](a48/plan.md#105-process-traps), whose `callerctx.mjs` reported two modes and passed
  the mode where `createEvalSignal` does not read it, so both of its runs were case-sensitive. *Red*:
  nothing — held by review. Its instance is witnessed by the A33 plan's R6r, R6w, R7r and R7w, red under
  the count rule.
- <a id="sr41"></a>**SR41 — A row that pins a pass-through asserts identity, never type.** Assert a
  value that passes through with `toBe` against the value that went in. A `toBeInstanceOf(Promise)`
  check, or awaiting the result, passes for a re-wrapped promise as well as for the original. Probing
  with `Promise.resolve` has the same trap: it returns a native promise unchanged, so it breaks only a
  non-thenable's row. *Origin*: [the A24 plan's § 0](a24/plan.md#0-failure-modes-added-by-this-plan)
  rule 2; P3-1; F30's second row, needed because `eval-signal.spec.ts`' async-arrow row read a type
  ([§ 10.5](a24/plan.md#105-rules-weighed)). *Red*: nothing — held by review. Its instance in that
  plan is witnessed by `await-position.spec.ts`' identity rows, which P3-1, re-wrapping the operand
  in `Promise.race([value])`, turns red.
- <a id="sr43"></a>**SR43 — A row's later assertion does not depend on state an earlier one changed.**
  A row runs its assertions in order over one fixture, so a later one can pass or fail because an
  earlier one cached a value, made a key, or threw before writing; then it tests nothing the earlier one
  did not. Give each assertion a setup of its own, or split the row. SR17's shared fixture is the
  comparison case, and this is the sequence within one row. Read a probe's red by case and by arm: a red
  at an earlier line is evidence only for the claim on that line. *Origin*:
  [A33 plan § 10.4](a33/plan.md#104-reviewer-findings-that-changed-dictated-text), step 2's third review
  (a write-first read) and step 3's Important (W3's first parse threw, so nothing was cached), with
  [§ 10.3](a33/plan.md#103-each-probe-prediction-that-missed-and-why), V's red at W6. *Red*: nothing —
  held by review.

## Claims and measurements

- <a id="sr20"></a>**SR20 — A criterion names its wrong implementation.** A criterion naming a
  property states the implementation that would satisfy it while being wrong, including one written to
  correct another. *Origin*:
  [Phase 2 § 0.1](statements/phase-2-plan.md#01-a-rule-this-document-applies-to-specs-and-did-not-apply-to-itself).
  *Red*: nothing — held by review.
- <a id="sr21"></a>**SR21 — Every claim names what goes red.** Every risk, exit criterion and published
  claim names the assertion, or the grep with its count, that fails when it is violated, not a section;
  a public-API entry names its barrel line, the gate reading its `.d.ts`, and an import that compiles.
  A check no case witnesses gets a row or goes, and a changed sentence in a README, `SECURITY.md` or a
  CHANGELOG gets a claim → witness table. *Origin*:
  [Phase 6 § 0.2.1](forms/phase-6-plan.md#021-the-third-failure-mode--an-answer-attached-to-nothing-that-can-fail).
  *Red*: nothing — held by review.
- <a id="sr22"></a>**SR22 — A mechanism question is measured**, by the smallest thing that answers it,
  on the artifact the claim is about: the production bundle for values and timings, the gate for
  counts, never a neighbouring tool. Code the plan does not own is the clearest case, not the limit,
  and a value written by hand for a spec is a prediction until it runs. *Origin*:
  [Phase 6 § 0.2](forms/phase-6-plan.md#02-mechanism-questions-are-settled-by-measurement-not-by-review);
  the hand-written value, [A45 § 10.2](a45/plan.md#102-each-corrected-prediction-and-why-it-was-wrong). *Red*: nothing.
- <a id="sr23"></a>**SR23 — A measurement supports only what its arms distinguish.** Before citing one,
  name the arm or row that would have shown the claim's negation; with none, it has not been made.
  *Origin*: [A45 § 10.1](a45/plan.md#101-twice-the-measured-rows-did-not-exercise-the-change). *Red*: nothing.
- <a id="sr24"></a>**SR24 — A release claim is measured on its own rows.** Before stating what a past
  release did, or that a downstream surface is unchanged, list the defects the release fixes and run
  one row of each through that surface. *Origin*:
  [A45 § 10.1](a45/plan.md#101-twice-the-measured-rows-did-not-exercise-the-change). *Red*: nothing.
- <a id="sr25"></a>**SR25 — The kill-list sweep.** When a claim dies, quote it verbatim, grep the whole
  repository for its most distinctive three to five words, and decide every hit: rewritten, deleted,
  or kept and marked as history. Record the sweep with its greps: the gate sees links, not plain-text
  mentions. *Origin*:
  [Phase 6 § 0.2.2](forms/phase-6-plan.md#022-the-kill-list-check--did-the-old-claim-actually-die).
  *Red*: doc-links, for a link only.
- <a id="sr26"></a>**SR26 — Probe decay.** A step that makes a wrong implementation reachable — a stub
  gains a body, a parameter is read, a helper gains a caller — re-runs the probes of every earlier step
  whose subject that code is, and owes the coverage. *Origin*:
  [Phase 6 § 0.2.3](forms/phase-6-plan.md#023-probe-decay--a-gate-can-stop-discriminating-without-being-edited).
  *Red*: nothing — held by review.
- <a id="sr27"></a>**SR27 — Characterise before a change nothing pins.** Run a behavioural change's
  prototype against the suites first. If nothing goes red, a characterisation spec of today's behaviour
  comes first, its marks are the criterion, and the prototype is their probe. *Origin*:
  [A45 § 10.1](a45/plan.md#101-twice-the-measured-rows-did-not-exercise-the-change). *Red*: nothing.
- <a id="sr28"></a>**SR28 — A timing is paired, signed and sized by time.** It pairs within each
  rotation of one run, counts the signs, carries an A/A control and meets a decision rule stated in
  advance. Its processes run one at a time, and a long run is sized by elapsed time, not by rounds
  ([A53](backlog-retired.md#a53)). On a machine with performance and efficiency cores, each timed
  process is pinned to the performance cores, its affinity read back and reported, or the timing runs
  on a machine without them ([A53](backlog-retired.md#a53)). A change to a cache states the retained
  memory it adds in that decision rule, as an arm with its own figure: a timing arm cannot show a cost
  it does not time. *Origin*: [A45 § 3.8](a45/plan.md#38-performance--the-decision-rule-stated-in-advance);
  A33's decision rule had no memory arm, so its cost of about 8 to 9 bytes per own name was measured
  after the decision, outside the rule ([A33 plan § 1.4](a33/plan.md#14-the-measurements)). *Red*: nothing
  — held by review.
- <a id="sr29"></a>**SR29 — Reuse a mechanism, and list what it does not do.** Prefer one the
  repository already exercises, and say what makes a case different where it deviates. Reusing one,
  list what it does not do; removing one, what it did incidentally. *Origin*:
  [Phase 6 § 0.1](forms/phase-6-plan.md#01-the-mechanism-reuse-constraint--borrow-it-or-say-what-makes-this-different).
  *Red*: nothing — held by review.
- <a id="sr30"></a>**SR30 — Documentation specs.** A documented example is strong enough that the wrong
  implementation of its claim fails its case, and a count a document states is pinned by a case or
  loses its figure. A README case mirrors its block by hand, so its probe is a wrong library; a case
  that reads a document is probed by breaking the document. *Origin*:
  [Phase 10 § 6.1](documentation/phase-10-plan.md#61-the-spec-discipline-for-documentation). *Red*:
  the `readme-examples.spec.ts` counts and `public-api.spec.ts`' document cases, for what they read.
- <a id="sr31"></a>**SR31 — False now, or latent.** A claim false now is fixed in the open commit, even
  where that widens it at its gate; a gap only latent gets a register entry, with its measurements and
  a schedule. *Origin*:
  [Phase 10 § 6.1](documentation/phase-10-plan.md#61-the-spec-discipline-for-documentation). *Red*:
  nothing — held by review.
- <a id="sr39"></a>**SR39 — A moved passage is re-read where it lands.** Text that moves is read in
  its new place, with the paragraphs on either side, for what its new neighbours change: a pronoun or
  a "that" now capturing another antecedent, a name used before the text that introduces it, a
  directional word pointing the wrong way. A grep for `above` or `below` finds the last of these
  only. *Origin*: [Phase 11 § 10](documentation/phase-11-plan.md#10-retrospect). *Red*: nothing —
  held by review.
- <a id="sr52"></a>**SR52 — Prose does not count what a release changes.** A document that is not a
  plan or a record does not count the packages, libraries, entry points or demo pages: it names
  them, or says "each" or "every". A figure that must stay, a gate count or a table total, is read
  from its source where the release changes it. *Origin*: the
  [Phase 12 plan's § 10.4](eval-rules/plan.md#104-process-traps), where this file's opening and SR12
  said three packages through 12.9a and 12.10a; the
  [Phase 17 plan's § 10.4](eval-template/plan.md#104-predictions-that-missed-and-process-traps),
  where 17-8a and 17-9a made the counts count-free and step 10 found five more. *Red*: nothing —
  held by review.
- <a id="sr40"></a>**SR40 — A claim about what the caller receives is measured at the entry point.**
  Measure it where the caller stands, through every layer between the changed code and the caller,
  not at the layer being changed, and through every entry path the package's README documents: a
  path that takes the caller's own object past a layer the default path builds is a separate path.
  *Origin*: [the A24 plan's § 1.2](a24/plan.md#12-findings-that-shape-the-plan) finding 2. A25's
  decided text said a rejection reaches the caller "as their own value". That was true of the
  visitor once its catch was gone, and false at `evalAsync`, whose `ensureError` turns any rejection
  that is not an `Error` into a new one.
  [A48 plan § 10.4](a48/plan.md#104-reviewer-findings-that-changed-dictated-text), step 8's fourth
  stop: `eval-signals`' "its changes to a member write do not reach a signal" held over a record and
  failed over an `EvalContext` the caller built, which `createEvalSignal` passes to the walk without
  `createSignalContext`'s write guard. *Red*: nothing — held by review. Its first instance is
  witnessed by the A24 plan's group C rows, which assert at `evalAsync`.
- <a id="sr44"></a>**SR44 — A documented limit states the contract that holds on every path.** A limit
  is written as what every path keeps, not as the mechanism that usually causes it. Before a stronger
  wording is written, the paths that contradict it are measured, and a contrast row pins a path that
  contradicts the stronger wording. A path the contract does not promise is left unstated, not witnessed. [SR31](#sr31) fixes a
  claim once it is false; this rule keeps it from being written false. *Origin*:
  [A33 plan § 10.4](a33/plan.md#104-reviewer-findings-that-changed-dictated-text), step 3's Critical (a
  written value "is not seen for a text parsed or compiled before", false for a new call-options object)
  and its re-review's I-b (an eviction clause no row witnessed). *Red*: nothing — held by review. Its
  instance is witnessed by W6, which the stronger wording fails.
- <a id="sr45"></a>**SR45 — A shipped sentence claims no more than its witnesses run.** A README,
  CHANGELOG or JSDoc sentence, its heading and its entry's summary included, names the fixture its
  witnesses run (the shape, the mode, the entry point, the policy), or claims only what every path
  keeps ([SR44](#sr44)). Before it ships, the paths its words reach are listed from the code, not from
  the rows: each store shape, both modes, every entry point the package documents, a setter beside a
  getter, an index key beside a name, a deeper prototype, each policy. Each one the sentence does not
  exclude is measured ([SR23](#sr23)). A summary names what changes and leaves each path to its
  bullet; it restates none, since a restated path loses its bullet's scope. A sentence that says what
  reaches a package also names the paths that do not. Dating a heading ships every line under it,
  whichever step wrote it, so the release step checks each line again under this rule. [SR44](#sr44)
  governs a documented limit; this rule governs every shipped sentence, a heading included. *Origin*:
  [A48 plan § 10.4](a48/plan.md#104-reviewer-findings-that-changed-dictated-text): twelve placements
  stopped by review, five in step 1, one in step 3, two in step 5 and four in step 8, each on a
  sentence true of its rows' fixture and false on a path its words reached. *Red*: nothing — held by
  review. Its instances are the A48 plan's `a55paths.mjs`, `a48count.mjs` and `callerctx.mjs`, run on
  the published bundles and the release's, which the 0.16.0 and 0.9.0 sentences were rewritten to.
- <a id="sr46"></a>**SR46 — A new write-path refusal says where it runs.** It says where it runs
  relative to `EvalContext.checkMemberWrite` and to the right side, and it is measured through
  `eval-signals`, whose signal context refuses a member write first: a refusal that runs before the
  write policy turns `SignalContextWriteError`, which bypasses `onError`, into a plain `Error` that
  `onError` handles. *Origin*: the [A48 plan's § 0](a48/plan.md#0-rules-the-plan-adds), P-1, from
  its § 1.4 finding 9; its step 8's fourth stop is the same order seen from a caller's own
  `EvalContext`, where no guard runs first and A51's refusal reaches the signal's `onError`. *Red*:
  `eval-signal.spec.ts`' two refusal rows, from the A48 plan's step 6, red under its P6-7.
- <a id="sr47"></a>**SR47 — A figure is read from a pinned file, and names it.** A count or
  measurement in a plan or a commit body is read from a pinned file, named with its hash where it is
  first cited, since scripts that measure the same change differ: a figure such as "P50 moves 12
  rows" is one script's. "The pinned file wins" governs measured facts only; a decision is
  re-decided in the plan, not inherited from a prototype's notes. A hash of a tracked file is of its
  committed content; one taken in a checkout that converts line endings, as `core.autocrlf` does,
  says so. *Origin*: the [A48 plan's § 0](a48/plan.md#0-rules-the-plan-adds), P-2 and P-3, from its
  § 1.3's five row scripts; the hash, the [Phase 19 plan's § 10.4](demo/plan.md#104-process-traps),
  step 7's three manifest hashes, taken in a CRLF checkout and corrected before the commit.
  *Red*: nothing — held by review.
- <a id="sr50"></a>**SR50 — A cited build of the demo starts from a deleted cache.** Delete `.angular`
  at the workspace root before a build of `apps/demo` whose size, output names or messages are
  cited. The application builder keeps `.angular/cache`, and after a `tsconfig` change it printed
  the previous run's errors. *Origin*: the [Phase 19 plan's § 0](demo/plan.md#0-rules-the-plan-adds),
  D-2, from its § 1.3, M4; every build its Outcomes cite ran so. *Red*: nothing — held by review.

## Hygiene

- <a id="sr32"></a>**SR32 — Probes are pinned and reverted cleanly.** A prototype a later step re-runs
  is pinned as patch files outside the repository, SHA-256 checked before each apply, never rebuilt
  from a description. Revert a patch with `git apply -R` and a probe edit by hand, since `git restore`
  on a directory restores its tracked specs too; never probe by mutating shared AST state, such as
  `markThisPositional`'s marks (A45 step 3). After a revert, `git status --porcelain` lists nothing for
  the file. Under `core.autocrlf`, `git apply -R` can leave CRLF endings where the file had LF, and git
  then lists it with no content change: restore that file with `git -c core.autocrlf=false checkout -- <file>`,
  and check its hash against the blob's. *Origin*: [A45 § 10.3](a45/plan.md#103-process-traps);
  [A33 plan § 10.5](a33/plan.md#105-process-traps), step 4. *Red*: nothing — `git status --porcelain`,
  read by hand after each revert.
- <a id="sr33"></a>**SR33 — Review before commit.** The `code-reviewer` runs before every commit — a
  plan step, a one-commit item, or an item of a batch — that changes a file under `modules/` or
  `tools/`; anything else runs it where the plan or the prompt says. A Critical finding stops the
  commit, and findings on the open commit's own change are folded in, amended while it is unpushed.
  *Origin*: none recorded. *Red*: nothing — held by review.
- <a id="sr34"></a>**SR34 — Commit when asked, after a green gate.** Commit or push only when asked;
  commit only after a green [gate](#sr8), one plan step to a commit, in the format of
  [CONTRIBUTING's Commit Messages](../CONTRIBUTING.md#commit-messages). *Origin*: none recorded.
  *Red*: nothing — held by review.
- <a id="sr35"></a>**SR35 — Every push is verified**: afterwards, `git ls-remote origin
  refs/heads/master` prints the hash just pushed. *Origin*: none recorded. *Red*: nothing.
- <a id="sr36"></a>**SR36 — Files change through Edit and Write**, never `sed -i`, `>` redirection,
  `Set-Content` or any other shell command, which bypass formatting and lint automation.
  *Origin*: none recorded. *Red*: nothing.
- <a id="sr37"></a>**SR37 — Dependencies move without `--force`.** Never run `npm audit fix --force` or
  `npm install --force`. The Angular set and `nx` move by [F16](backlog.md#f16)'s method: delete the
  moving packages' lockfile entries, reinstall at exact versions, prove it by a clean `npm ci` with the
  lockfile unchanged, and rename `allowScripts`' `nx@<version>` key with `nx`. *Origin*: F16.
  *Red*: nothing — the `npm ci` proof is run by hand.
- <a id="sr38"></a>**SR38 — No personal email** address in any file of the repository. *Origin*:
  [F20](backlog-retired.md#f20). *Red*: nothing — held by review.
- <a id="sr49"></a>**SR49 — The demo runs a reduced process.** For a file under `apps/demo` the gate
  ([SR8](#sr8)), commits only when asked ([SR34](#sr34)), Edit and Write ([SR36](#sr36)) and no
  `eslint-disable` apply; the `code-reviewer` ([SR33](#sr33)), a probe for each check
  ([SR15](#sr15)) and the claim-to-witness table ([SR21](#sr21)) do not. In exchange a page states
  only what its example does and links the README section that holds the contract; it states no
  limit and no guarantee of its own, and the maintainer reads it before its commit. A file outside
  `apps/demo` in the same commit follows the rules for that file. *Origin*: the
  [Phase 19 plan's § 0](demo/plan.md#0-rules-the-plan-adds), D-1, from its design session's Q18;
  weighed in its [§ 10.5](demo/plan.md#105-rules-weighed). *Red*: the registry's coverage case, on an
  `*.example.ts` with no entry, and its README case, on an entry whose section is no heading of its
  README; a page's prose — nothing, held by review.
- <a id="sr53"></a>**SR53 — A guide page states no limit.** A page under `guide/` states what its
  example does and links the README section that holds the contract. It states no limit and no
  guarantee of its own, and the maintainer reads it before the commit that adds or changes it. It is
  [SR49](#sr49)'s exchange, for files SR49 does not cover. *Origin*: the
  [Phase 20 plan's § 0](documentation/phase-20-plan.md#0-rules-the-plan-adds), G-1, from its D11;
  weighed in its [§ 10.5](documentation/phase-20-plan.md#105-rules-weighed). *Red*: a page's code,
  by `apps/demo`'s `guide.spec.ts`; its prose, nothing, held by review and by the maintainer's
  reading.

## Old numberings

Design records keep their own numbering ([SR6](#sr6)); this resolves it.

| Old rule | SR |
| :--- | :--- |
| [A24 plan § 0](a24/plan.md#0-failure-modes-added-by-this-plan) rules 1–2 | SR40, SR41 |
| [A45 plan § 0](a45/plan.md#0-failure-modes-carried-forward) rules 1–7 | SR20, SR22, SR23, SR25, SR21, SR18, SR19 |
| A45 plan § 0 rules 8–13 | SR16; SR15 and SR30; SR27; SR28; SR29; SR24 |
| [Phase 2 § 0.1](statements/phase-2-plan.md#01-a-rule-this-document-applies-to-specs-and-did-not-apply-to-itself) | SR20 |
| Phase 6 § 0.1, the mechanism-reuse constraint | SR29 |
| Phase 6 § 0.2: measurement; arms; "grep for the claim" | SR22; SR23; SR25 |
| Phase 6 § 0.2.1, § 0.2.2, § 0.2.3 | SR21, SR25, SR26 |
| The A35 plan's second § 1.2: the refusal message; the option leg | SR18; SR19 |
| Phase 10 § 6.1: the strong example; every new check's probe; false now or latent | SR30; SR15; SR31 |
| Phase 10 § 6.1: the README mirror; the document probe; vacuous removal; the F13 count | SR30; SR30; SR14; SR30 |
| [Phase 19 plan § 0](demo/plan.md#0-rules-the-plan-adds): D-1; D-2 | SR49; SR50 |
| [Phase 12 plan § 0](eval-rules/plan.md#0-rules-the-plan-adds): P-1 | SR51 |
| [Phase 17 plan § 0](eval-template/plan.md#0-rules-the-plan-adds): P-1 | SR51 |
| [Phase 20 plan § 0](documentation/phase-20-plan.md#0-rules-the-plan-adds): G-1 | SR53 |
