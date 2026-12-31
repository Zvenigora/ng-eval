# Maintainer documentation

This is the index of `docs/`, for maintainers and for agents working in the repository. A consumer of
the packages starts at the [root README](../README.md) instead, which links each package's README.

Nothing under `docs/` moves or is renamed: published READMEs and design records name these paths, and
most of those mentions are plain text that no check can follow ([Phase 10 plan](documentation/phase-10-plan.md)
§ 3.2). This page gives the folder its structure instead. A file that must move anyway, and that a
published README links ([`tools/published-links.txt`](../tools/published-links.txt)), leaves a stub at
its old path that links the new one ([F25](backlog-retired.md#f25) Part 4).

## The two sets

The repository's documentation is two sets: one for customers, the developers who use the packages,
and one for maintainers.

| Set | Documents | Its entry |
| :--- | :--- | :--- |
| Customers | The root README, [`guide/`](../guide/README.md), each package's README and CHANGELOG, [`SECURITY.md`](../SECURITY.md), the two [worked examples](#consumer-documents-kept-here), and the [demo site](https://zvenigora.github.io/ng-eval/) | The [root README](../README.md), and each package's page on npm |
| Maintainers | `docs/` but for the worked examples, [`CLAUDE.md`](../CLAUDE.md), [`CONTRIBUTING.md`](../CONTRIBUTING.md) and [`ROADMAP.md`](../ROADMAP.md) | This page |

The root [`CHANGELOG.md`](../CHANGELOG.md) is for both.

## Standing rules

[`standing-rules.md`](standing-rules.md) — the process and verification rules for every
library, SR1 onward, each with its origin and what goes red when it is broken. `CLAUDE.md` imports
it, so every session loads it; the `code-reviewer` does not see the import and reads the file first. Cite a rule by its link, not by restating it.

## The register

- [`backlog.md`](backlog.md) — everything recorded and not done: defects left unfixed, decisions
  logged rather than made, and gaps in what the suite can catch. Its index lists every entry, live and
  retired, and its Publication status table lists every version published from Phase 2's release on,
  with its tag. Read its
  "Using this file" section before recording a deferral anywhere else, and an entry by its heading,
  never the file whole.
- [`backlog-retired.md`](backlog-retired.md) — the retired entries, each kept with its reason and its
  evidence.
- [`backlog-in-flight.md`](backlog-in-flight.md) — "Work in flight": which plans have run against the
  register, and what each fixed, opened and released. It was a section of `backlog.md` until
  2026-11-15.
- [`backlog-history.md`](backlog-history.md) — the Register history: the live count from one release
  to the next, and how a row is counted. It was a section of `backlog.md` until 2026-11-15.

Cite an entry by its ID, `BL-A8` or A8, never by a line number. Retiring an entry moves it to
`backlog-retired.md`, and the doc-links gate lists the inbound links to re-point. If a published
README links the entry's anchor, as `eval-signals`' links `#a24`, its index row in `backlog.md` keeps
that anchor, `<a id="…"></a>` in the first cell.

## Active plan

None. Phase 21's plan, [`forms/phase-21-plan.md`](forms/phase-21-plan.md), is at Revision 1 and no
step has run: its step 1 makes it active. Phase 7's plan,
[`forms/phase-7-plan.md`](forms/phase-7-plan.md), is complete, in the table of phases below.

## Release history

[`release-history.md`](release-history.md) — which release each completed phase and track shipped
as, in order, and what each plan is the reference for. It was part of `CLAUDE.md` until
2026-11-14. The versions themselves, with dates and tags, are the register's Publication status
table.

## Completed phases

Each plan is a design record and the reference for its library. Its line citations, and those in its
summaries, refer to the code at the commit that wrote them.

| Phase | Plan | Summaries | The reference for |
| :--- | :--- | :--- | :--- |
| 1, evaluation hooks | [`side-effects/phase-1-plan.md`](side-effects/phase-1-plan.md) | [step 1](side-effects/step-1-summary.md), [step 2](side-effects/step-2-summary.md), [step 3](side-effects/step-3-summary.md), [step 4](side-effects/step-4-summary.md) | The hook contract, its § 9 and § 9.1 |
| 2, statements | [`statements/phase-2-plan.md`](statements/phase-2-plan.md) | [retrospect](statements/summary.md) | Statements, under the completion-value convention of its § 3.1 |
| 3, `eval-signals` | [`signals/phase-3-plan.md`](signals/phase-3-plan.md) | [step 3](signals/step-3-summary.md), [step 4](signals/step-4-summary.md) | Its § 9, the downstream contract `eval-forms` is entitled to rely on, and § 3.2.2, the construct-once finding |
| 4, `eval-forms` | [`forms/phase-4-plan.md`](forms/phase-4-plan.md) | [step 1](forms/step-1-summary.md), [step 2](forms/step-2-summary.md), [step 3](forms/step-3-summary.md), [step 4](forms/step-4-summary.md), [step 5](forms/step-5-summary.md), [step 6](forms/step-6-summary.md) | Its § 9, which designs Phase 6, and § 9.1, Phase 6's one correctness precondition |
| 5, the async signal | [`signals/phase-5-plan.md`](signals/phase-5-plan.md) | [retrospect](signals/phase-5-summary.md) | Its § 3.4, the value and status contract, and § 9, the downstream one |
| 6, `eval-forms`' `/signals` | [`forms/phase-6-plan.md`](forms/phase-6-plan.md) | [step 2](forms/phase-6-step-2-summary.md), [step 3](forms/phase-6-step-3-summary.md), [step 4](forms/phase-6-step-4-summary.md), [step 5](forms/phase-6-step-5-summary.md), [step 6](forms/phase-6-step-6-summary.md), [step 7](forms/phase-6-step-7-summary.md) | The Signal Forms adapter, and the choke point that discharges Phase 4's § 9.1 |
| 7, a field's state in an expression | [`forms/phase-7-plan.md`](forms/phase-7-plan.md) | [retrospect](forms/phase-7-plan.md#10-retrospect), its § 10 | Its § 9: what a later `eval-forms` minor starts from, what arrays inherit, and what is left open; § 3, the design of 0.12.0; § 1.3, the measurements; § 2, its decisions D1–D12 and the readings R1–R10; step 5's claim → witness table of the README's sections. It fixed [E1](backlog-retired.md#e1), and a commit of its own opened and fixed [D14](backlog-retired.md#d14) |
| 9, colon-joined identifiers | [`colon-identifiers/phase-9-plan.md`](colon-identifiers/phase-9-plan.md) | [retrospect](colon-identifiers/phase-9-summary.md) | Its § 3.4, the grammar, § 3.5, the acorn plugin and the internals it relies on, and § 9, the downstream contract. Its § 8 q1, q2 and q4 are open |
| 10, the documentation restructure | [`documentation/phase-10-plan.md`](documentation/phase-10-plan.md) | [retrospect](documentation/phase-10-summary.md) | Its § 3.2, why nothing under `docs/` moves; § 3.5, the package READMEs' one opening and their gated peer ranges; § 3.10, `SECURITY.md`'s identifier check; § 6.1, the spec discipline for documentation; and § 9, the contract after it landed. Its § 8 q3 was decided after the phase, as [F25](backlog-retired.md#f25) Part 4 |
| 11, `eval-forms`' README by entry point | [`documentation/phase-11-plan.md`](documentation/phase-11-plan.md) | [retrospect](documentation/phase-11-plan.md#10-retrospect), its § 10 | Its § 3.1, D1–D6: why each package keeps one README, and why the phase wrote no guide file ([F28](backlog-retired.md#f28)), which [Phase 20's D1](documentation/phase-20-plan.md#2-decisions--recorded-not-reopened) amends; § 3.2, the README's order by entry point; § 3.5, its contents list; and § 9, the contract after it landed |
| 12, `@zvenigora/ng-eval-rules` | [`eval-rules/plan.md`](eval-rules/plan.md); [design sessions 1 to 3](eval-rules/design-session.md) | [retrospect](eval-rules/plan.md#10-retrospect), its § 10 | Its § 9: what Phase 13 starts from, and what a release of `eval-rules` keeps; § 3, the design of 0.1.0, and § 3.8, what Phases 13 to 16 need from its shapes; § 1.3, the measurements on `eval-core` 0.16.0; § 2 and § 8, its decisions. Its § 0's P-1 is now [SR51](standing-rules.md#sr51). Its step 1 opened [A62](backlog.md#a62), [A63](backlog.md#a63), [E7](backlog.md#e7) and [E8](backlog.md#e8); step 3 [E9](backlog.md#e9); step 4 [A64](backlog.md#a64), [E10](backlog.md#e10) and [F35](backlog-retired.md#f35), F35 fixed by f35a; A64's first commit [A67](backlog-retired.md#a67); step 5 [A68](backlog-retired.md#a68); step 6 [A69](backlog-retired.md#a69), fixed by 12.6e; and step 11 [A70](backlog-retired.md#a70). The design sessions: the questionnaire (Q1–Q61), the agreed design, and what the next session should challenge |
| 13, `eval-rules`' engine | [`eval-rules/phase-13-plan.md`](eval-rules/phase-13-plan.md); [design sessions 1 to 3](eval-rules/design-session.md) | [retrospect](eval-rules/phase-13-plan.md#10-retrospect), its § 10 | Its § 9: what Phase 14 starts from, and what a release of `eval-rules` keeps; § 3, the design of 0.2.0, and § 3.12, what Phase 14 needs from its shapes; § 1.3, the measurements, which step 1 ran again on the maintainer's machine; § 2 and § 8, its decisions, D1–D19, and the readings R1–R16. A commit of its own opened [A76](backlog-retired.md#a76), its step 4 opened [A77](backlog-retired.md#a77), and its step 6 fixed both |
| 14, `eval-rules`' workflows | [`eval-rules/phase-14-plan.md`](eval-rules/phase-14-plan.md); [design sessions 1 to 3](eval-rules/design-session.md) | [retrospect](eval-rules/phase-14-plan.md#10-retrospect), its § 10 | Its § 9: what Phases 15 and 16 start from, and what a release of `eval-rules` keeps; § 3, the design of 0.3.0, and § 3.9, what Phases 15 and 16 need from its shapes; § 1.3, the measurements, which step 1 ran again on the maintainer's machine; § 2 and § 8, its decisions, D1–D14, and the readings R1–R16; § 10.2, what 0.3.0 refuses and a later minor can admit. It opened no register entry |
| 15, `eval-rules`' `/signals` | [`eval-rules/phase-15-plan.md`](eval-rules/phase-15-plan.md); [design sessions 1 to 3](eval-rules/design-session.md) | [retrospect](eval-rules/phase-15-plan.md#10-retrospect), its § 10 | Its § 9: what Phase 16 starts from, and what a release of `eval-rules` keeps; § 3, the design of 0.4.0, and § 3.6, what Phase 16 needs from its shapes; § 1.3, the measurements, which step 1 ran again on the maintainer's machine, on two versions of Angular; § 2 and § 8, its decisions, D1–D9, and the readings R1–R11, of which step 3 changed R5; step 4's claim → witness table of the README's section. It opened no register entry |
| 16, `eval-rules`' async engine | [`eval-rules/phase-16-plan.md`](eval-rules/phase-16-plan.md); [design sessions 1 to 3](eval-rules/design-session.md) | [retrospect](eval-rules/phase-16-plan.md#10-retrospect), its § 10 | Its § 9: what a later `eval-rules` minor starts from, and what a release of `eval-rules` keeps; § 3, the design of 0.5.0, and § 3.6, what an async `/signals` engine needs from its shapes; § 1.3, the measurements, which step 1 ran again on the maintainer's machine; § 2 and § 8, its decisions, D1–D10, and the readings R1–R16; step 5's claim → witness table of the README's section; § 10.2, what 0.5.0 refuses and a later minor can admit. It opened no register entry |
| 17, `@zvenigora/ng-eval-template` | [`eval-template/plan.md`](eval-template/plan.md); [design sessions 1 to 3](eval-template/design-session.md) | [retrospect](eval-template/plan.md#10-retrospect), its § 10 | Its § 9: what Phase 18 starts from, and what a release of `eval-template` keeps; § 3, the design of 0.1.0, and § 3.8, what Phase 18 needs from its shapes; § 1.3, the measurements on `eval-core` 0.16.0, which step 1 ran again on 0.16.2; § 2 and § 8, its decisions. Its § 0's P-1 is [SR51](standing-rules.md#sr51), and its retrospect promoted [SR52](standing-rules.md#sr52). Its step 1 opened [E11](backlog.md#e11) and [E12](backlog.md#e12); commits of their own opened [A71](backlog-retired.md#a71), from step 4, [A72](backlog-retired.md#a72) and [A73](backlog-retired.md#a73), from step 5, and [A74](backlog-retired.md#a74) and [A75](backlog-retired.md#a75), from step 6, A74 fixed by 17-6e. The design sessions, 1 and 2 for Phase 17 and 3 for Phase 18, `eval-forms`' template, `class` and `style` properties: the questionnaire (Q1–Q54, Phase 17's plan's P1–P7 and Phase 18's P8–P17), the agreed design, and where each point left for the plans went |
| 18, `eval-forms`' template, `class` and `style` | [`forms/phase-18-plan.md`](forms/phase-18-plan.md); [design session 3](eval-template/design-session.md#3-phase-18--an-eval-forms-minor) | [retrospect](forms/phase-18-plan.md#10-retrospect), its § 10 | Its § 9: what a later `eval-forms` minor starts from, and what a release of `eval-forms` keeps; § 3, the design of 0.10.0, and § 3.10, what a later minor needs from its shapes; § 1.3, the measurements, which step 1 ran again on the maintainer's machine; § 2 and § 8, its decisions, P8–P17. Its step 1 opened [E13](backlog.md#e13), and commits of their own opened [F37](backlog-retired.md#f37), from step 6's first gate, and [F38](backlog-retired.md#f38), from step 10 |
| 19, the demo application | [`demo/plan.md`](demo/plan.md); [design session 1](demo/design-session.md) | [retrospect](demo/plan.md#10-retrospect), its § 10 | Its § 9: how a page is added, how a new library joins the demo, and how the site is deployed; § 3, the design of the first version; § 1.3, the measurements on the prototype; § 2, its decisions P1–P8. Its § 0's D-1 and D-2 are now [SR49](standing-rules.md#sr49) and [SR50](standing-rules.md#sr50). Its step 1 opened [F32](backlog-retired.md#f32), and step 8 [F33](backlog-retired.md#f33) and [F34](backlog-retired.md#f34), F34 fixed by f34a. The design session: the questionnaire (Q1–Q23), the agreed design, and the two points fixed for Phase 20. The site is `https://zvenigora.github.io/ng-eval/` |
| 20, documentation in two sets | [`documentation/phase-20-plan.md`](documentation/phase-20-plan.md) | [retrospect](documentation/phase-20-plan.md#10-retrospect), its § 10 | Its § 9: how a guide page is added, what a package README may link, and what is left open; § 2, its decisions D1–D11, of which D1 amends Phase 11's, and the readings R1–R9; § 1.3, the measurements; step 8's table of each README's limit and its witness. Its § 0's G-1 is now [SR53](standing-rules.md#sr53). It opened no register entry |

Phase 21 has a [plan](forms/phase-21-plan.md), no step run. Phase 8 is reserved in
[`ROADMAP.md`](../ROADMAP.md), which says why it holds no work.

## Completed tracks

Work on one register entry, or a group of them, that needed more than one commit and was not a phase.

| Track | Documents | Subject |
| :--- | :--- | :--- |
| `a8/` | [plan](a8/plan.md), [step 2 plan](a8/step-2-plan.md), [step 2 decision](a8/step-2-decision.md) | [A8](backlog-retired.md#a8): `EvalService` retained every state it created until `ngOnDestroy` |
| `a20/` | [plan](a20/plan.md) | [A20](backlog-retired.md#a20): `EvalService._activeContexts` deleted |
| `a21/` | [plan](a21/plan.md) | [A21](backlog-retired.md#a21): `EvalService.ngOnDestroy` no longer clears caller-owned contexts |
| `a24/` | [plan](a24/plan.md) | The await track: [A25](backlog-retired.md#a25), an `await` passes its operand through; [A24](backlog-retired.md#a24), an `await` only where its value is the result; and [D13](backlog-retired.md#d13), every statement evaluation refuses reported by `eval-core` and refused at registration by `eval-forms`. Released as `eval-core` 0.15.0, `eval-signals` 0.8.0 and `eval-forms` 0.8.0. Its § 3.2 is the accepted-position design, § 3.3 the statement table, § 9 the contract after it landed, and § 10 the retrospect. Its § 0's two rules are now [SR40](standing-rules.md#sr40) and [SR41](standing-rules.md#sr41) |
| `a35/` | [plan](a35/plan.md) | [A35](backlog-retired.md#a35), with A36, A37, A39 and A42: dangerous function values past the call sandbox. Its § 3.1 is the identity set, § 3.3 the funnel, § 3.4 what stays open, and § 9 the contract after it landed. The second of its two § 1.2s holds the two probe rules that are now [SR18](standing-rules.md#sr18) and [SR19](standing-rules.md#sr19) |
| `a45/` | [plan](a45/plan.md) | [A45](backlog-retired.md#a45) part 2 and [A44](backlog-retired.md#a44), with [A52](backlog-retired.md#a52): assignment targets as JavaScript evaluates them, released as `eval-core` 0.14.0, `eval-signals` 0.7.0 and `eval-forms` 0.7.0. Its § 0 collects thirteen rules, now [standing rules](standing-rules.md#old-numberings); § 1.4 holds the measurements, § 9 the contract after it landed, and § 10 the retrospect |
| `a33/` | [plan](a33/plan.md) | [A33](backlog-retired.md#a33), the case-insensitive lookup cache's miss re-validated by name, fixed; [A34](backlog-retired.md#a34), the options a parse remembers by identity, decided a documented limit. Released as `eval-core` 0.15.1. Its § 9 is the contract after it landed, and § 10 the retrospect |
| `a48/` | [plan](a48/plan.md) | [A48](backlog-retired.md#a48), [A50](backlog-retired.md#a50), [A51](backlog-retired.md#a51) and [A55](backlog-retired.md#a55): member reads and writes that miss the data, and a getter's throw, fixed; [A49](backlog-retired.md#a49) decided a documented limit; [F29](backlog-retired.md#f29)'s two cases, fixed. Shipped as `eval-core` 0.16.0, `eval-signals` 0.9.0 and `eval-forms` 0.9.0. Its step 1 opened [A55](backlog-retired.md#a55), [A56](backlog.md#a56), [A57](backlog.md#a57) and [A58](backlog.md#a58) and corrected two README sentences; its step 2 fixed A55 and A48, its step 3 fixed A50 and opened [A59](backlog.md#a59), its step 4 fixed A51 and opened [A60](backlog-retired.md#a60), its step 5 decided A49 a documented limit and opened [A61](backlog-retired.md#a61), its step 6 added the downstream rows and fixed F29, its step 7 timed the final code and found no regression, its step 8 is the release commit, its step 9 recorded the publish, and its step 10 is the retrospect, § 10, whose rule is SR45 |
| `gates/` | [plan](gates/plan.md), [step 1](gates/step-1-summary.md), [step 2](gates/step-2-summary.md), [step 3](gates/step-3-summary.md), [step 4](gates/step-4-summary.md), [retrospect](gates/summary.md) | The documentation and CI gates |
| `trace-surface/` | [plan](trace-surface/plan.md) | The trace surface: A15, A16 and A19 decided |
| `trace2/` | [step 1, the bound](trace2/step-1.md), [step 2, the reset](trace2/step-2.md), [step 3, docs and records](trace2/step-3.md) | [A12](backlog-retired.md#a12): the trace bound and its reset, as step records without a plan |

## Gates

The gate is [SR8](standing-rules.md#sr8), run after every step, and again after any edit that follows
it. Beside the lint, test and build targets of the five libraries and the demo, it runs these
checks:

- [`tools/doc-links.mjs`](../tools/doc-links.mjs) — every relative link in a `*.md`, and in a comment
  line of a `*.ts`, resolves to a file and, where it names one, an anchor; untracked files git does
  not ignore are checked and named, and a tracked file deleted and not staged is named and not
  read, as once its deletion is staged. So does every absolute link into the tree at `master`, and
  every
  link a published README prints, listed in [`tools/published-links.txt`](../tools/published-links.txt),
  which a package README's links must be in. And every scanned file under `docs/`,
  other than this page, has a relative link to it here ([F25](backlog-retired.md#f25)), and every
  one under `guide/`, other than [`guide/README.md`](../guide/README.md), has one there.
- [`tools/release-tags.mjs`](../tools/release-tags.mjs) — every row of the register's Publication
  status table has its `<project>@<version>` tag, at the commit the row names.
- [`apps/demo/src/app/guide.spec.ts`](../apps/demo/src/app/guide.spec.ts) — each code block of a
  guide page is an excerpt of a demo example that the page links, or of that example's data, and
  the page links each such example's page on the site.
- [`apps/demo/src/app/app.spec.ts`](../apps/demo/src/app/app.spec.ts) — the site's navigation links
  every file of `guide/`, each page by its title.
- The `readme-examples.spec.ts` files — each documented block runs, and the blocks a README holds are
  counted against the cases that run them ([F13](backlog-retired.md#f13)):
  [`eval-core`](../modules/eval-core/src/lib/readme-examples.spec.ts),
  [`eval-signals`](../modules/eval-signals/src/lib/readme-examples.spec.ts),
  [`eval-forms/reactive`](../modules/eval-forms/reactive/src/lib/readme-examples.spec.ts),
  [`eval-forms/signals`](../modules/eval-forms/signals/src/lib/readme-examples.spec.ts),
  [`eval-rules`](../modules/eval-rules/src/lib/readme-examples.spec.ts) and
  [`eval-template`](../modules/eval-template/src/lib/readme-examples.spec.ts).
- Each project's `export-list.spec.ts` and `public-api.spec.ts` — a README imports only what its
  package exports ([F3](backlog-retired.md#f3), [F11](backlog-retired.md#f11)), and every export is
  documented or allowlisted with a reason ([F10](backlog-retired.md#f10)). Phase 10 added three more
  in them: `SECURITY.md`'s identifiers resolve, each package README's quoted peer ranges equal its
  manifest, and the root README holds no code.
- [`internal/performance.spec.ts`](../modules/eval-core/src/lib/internal/performance.spec.ts) — the
  default path, with no hooks and no tracing, does not regress.

## Consumer documents kept here

These two are for consumers, not maintainers: they belong to the customers' set, in
[the two sets](#the-two-sets) above. The root README, the guide's index and `eval-forms`' README
link them, and published READMEs link them by absolute URL, which is why they stay under `docs/`.

- [`forms/worked-example.md`](forms/worked-example.md) — `eval-forms` with Reactive Forms.
- [`forms/worked-example-signals.md`](forms/worked-example-signals.md) — `eval-forms` with Signal Forms.

## Conventions

- **Design records stay as written**, and their line citations refer to the commit that wrote them
  ([SR6](standing-rules.md#sr6)). `git log` on the document finds that commit, and
  `git show <commit>:<file>` reads the code a citation names.
- **One retrospect per track**, and no per-step summaries in new work ([SR7](standing-rules.md#sr7)).
