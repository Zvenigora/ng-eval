# Phase 20 Plan — documentation in two sets

**Status: Revision 1, complete: steps 1 to 9 done.** Step 1 made the plan active and put
[§ 3.1](#31-the-two-sets)'s table in `docs/README.md`. Step 2 added the guide's index,
[`guide/README.md`](../../guide/README.md), and its check. Step 3 added the two examples that
combine rules and a form, and step 4 the guide page that shows them. Step 5 added the page that
chooses a package, and step 6 the page on checking a text before it is stored, with its example.
Step 7 linked the guide from the demo site's navigation, and the site from the guide's pages. Step 8
took the links to the maintainers' records out of the package READMEs. Step 9 is the retrospect,
[§ 10](#10-retrospect).

The phase is reserved in [`ROADMAP.md`](../../ROADMAP.md): one set of documents for customers and
one for maintainers. The maintainer set exists, with [`docs/README.md`](../README.md) as its index.
This phase adds a guide to the customer set, takes the maintainer documents out of the package
READMEs' links, and says which document belongs to which set. It starts from
[Phase 11's § 9](phase-11-plan.md#9-contract-after-this-lands), whose first item it amends, and from
the two points
[the demo's design session](../demo/design-session.md#3-what-this-session-fixed-for-phase-20) fixed
for it.

This plan's questions, D1 to D11, were decided by the maintainer on 2026-12-27, each as recommended,
via three question cards, whose wording was Claude's. [§ 2](#2-decisions--recorded-not-reopened)
holds them, and the readings that follow from them, which are Claude's and were not put as
questions.

A statement here about how a package or a tool behaves is a row of
[§ 1.3](#13-mechanism-questions-measured), or it says it is a prediction.

**No question is open.** This phase **ships no release**. Its README edits wait under each package's
`[Unreleased]` for that package's next ordinary release (D3, D8, D10).

## 0. Rules the plan adds

- <a id="g-1"></a>**G-1 — A guide page states no limit.** A page under `guide/` states what its
  example does and links the README section that holds the contract. It states no limit and no
  guarantee of its own, and the maintainer reads it before its commit (D11). It is
  [SR49](../standing-rules.md#sr49)'s exchange, for files SR49 does not cover. *Red*: a page's code,
  by step 4's spec; its prose, nothing, held by review and by the maintainer's reading. The
  retrospect promoted it as [SR53](../standing-rules.md#sr53).

## 1. Current state

### 1.1 What exists today

- **The customer set**: the root README, a README and a CHANGELOG for each package, `SECURITY.md`,
  the two worked examples under `docs/forms/`, and the demo site.
- **The maintainer set**: `docs/`, `CLAUDE.md`, `CONTRIBUTING.md` and `ROADMAP.md`.
- Each package's README is its package's whole documentation and the copy npm shows. In lines:
  `eval-core` 711, `eval-signals` 655, `eval-forms` 1284, `eval-rules` 1298, `eval-template` 352.
  Only `eval-forms`' has a contents list.
- Each of the demo's example files imports one package, so none shows two used together.
- [Phase 11's § 3.1](phase-11-plan.md#31-the-decisions--fixed-by-the-request-not-reopened) D1 allows
  no guide file.

### 1.2 Findings that shape the plan

1. **D1's two grounds of Phase 11 still hold, and the second weighs less for a guide.** A tarball
   carries only the assets its `ng-package.json` names, and a published link resolves at `master`
   and not at the installed version. A page that states no contract has little to get wrong for an
   older version, so D1 is amended and not reversed.
2. **The package READMEs link maintainer documents sixteen times**, for a reader who has only
   installed the package: `eval-signals` `:128`, `:272`, `:320`, `:396`, `:447`; `eval-forms`
   `:134`, `:370`, `:384`; `eval-rules` `:266`, `:1197`, `:1230`, `:1265`; `eval-template` `:268`,
   `:296`, `:324`, `:339`. `eval-core`'s has none. Two of them end the sentence "The register keeps
   the known routes" (`eval-signals` `:319-320`, `eval-forms` `:369-370`): there the sentence goes,
   not only its link.
3. **One set of stored rules serves both kinds of form** (M1). With `createSignalRuleEngine`, a
   Signal Form's model gives the signals by `computed`, and a reactive control gives one by
   `toSignal`. The rules, the declared effects and the calls of the engine are the same text; the
   signals and the body of the sink differ.
4. **The plain engine on a reactive form needs more care than a first guide should ask for** (M2).
   Three natural ways of writing it are wrong: the facts read from `form.value`, a rule with no
   `match`, and a sink that writes with `emitEvent: false`. The signal engine meets neither of the
   first two. So the page shows one engine (D9), and says nothing against the other.
5. **An excerpt a reader can use needs no line of the demo's own** (M4). An example reads
   `inject(DATA)` once, into a field, and then names what it holds, `order` and `rules`. Two lines
   carry a demo token, that field and its import, and no excerpt needs either.
6. **The packages' checks at save time differ, so "check the text" is not one call** (M5). The same
   text can pass one package's check and be refused by another's, and a misspelled name passes every
   one of them. The page therefore says two things: check with the package that will run the text,
   and then run it once over sample data.
7. **`ParserService.parse(text)` gives `undefined` for a statement**, so the obvious pairing with
   `findUnsupportedStatement` finds nothing (M6). The example parses with
   `{ extractExpressions: false }`.
8. **A registry entry holds one README link**, and the combined page needs a second place to send
   the reader. That place is the guide page, which links both READMEs (R5).
9. **`doc-links` already reads the links of every `*.md`**, `guide/` included. Only its index rule
   reads `docs/` alone (M7).

### 1.3 Mechanism questions, measured

Run in the reviewing chat's sandbox on the source at dc3dfe6, whose packages and demo are those of
this plan's parent, under Node v22, jsdom and a zoneless `TestBed`. The scripts were not pinned
([SR47](../standing-rules.md#sr47)). No shipped sentence is to rest on a row alone: what a guide
page says of its example is witnessed by the example's case, in the gate.

| Row | Question | Result |
| :--- | :--- | :--- |
| M1 | Two examples, one Signal Form and one reactive form, over the same stored rules and `createSignalRuleEngine`: as they open, after an edit of the total, after a change of the country, and after two edits in one turn | The same values and the same shown text in all four. The rule that clears the state runs with the field expression that hides it. Two edits in one turn are one event. Both type-check under the demo's options, lint, and build for production |
| M2 | `createRuleEngine` over a reactive form, each control's `valueChanges` emitting the event | Right with `form.getRawValue()` as the facts. With `form.value` the rule reads the value from before the edit. A rule with no `match` runs sixteen times, and the loop guard ends it, since `setValue` emits for an equal value too. A sink that writes with `emitEvent: false` leaves the bound text stale. A listener added later to the group's `valueChanges` is last handed the old value when the engine listens to the group |
| M3 | A stored rule that calls an effect the engine does not declare | `load` refuses it, `invalid-effect-item`, with its path. So the example declares one effect for each thing a rule may do, and not one `setField` for all |
| M4 | A checker that finds a block in a file as consecutive lines, dedented: four right blocks, on LF and on CRLF; and five wrong ones, a changed word, a skipped line, a changed inner indent, an empty block and one of blank lines | All four found, both ways; none of the five |
| M5 | Fourteen texts through each package's check | `total >=` is refused by all. An empty text passes `eval-core`'s parse and both form adapters, and not `eval-rules` or `eval-template`. `constructor` is refused by both form adapters and `eval-template`, and compiles in `eval-core` and `eval-rules`, where the run refuses it. `let x = 1; x` passes in `eval-core` and both adapters, and not in the other two. A misspelled name and a call of a function that is not there pass everywhere. `runRuleTest` fails for the misspelled name |
| M6 | `findUnsupportedStatement(parser.parse(text))` for `while (true) {}`, with `parser` the `ParserService` | `undefined`, as `parse` gave `undefined`; with `{ extractExpressions: false }`, the statement |
| M7 | `doc-links` with its index rule run for `guide/` as for `docs/` | An unlisted `guide/` page is named and fails; listed, it passes. Without `guide/README.md` the script exits with `ENOENT`, as it does without `docs/README.md` |

## 2. Decisions — recorded, not reopened

| # | Question | Decided | Alternatives put |
| :--- | :--- | :--- | :--- |
| D1 | Phase 11's D1, one README per package and no guide files | Amended: each README stays its package's complete reference and the only contract; a guide covers choosing, combining and tasks, and states no limit | Keep it as it is; reverse it and split the READMEs |
| D2 | Whom the customer set is written for first | A developer who has installed a package and has a task to do | One deciding to adopt, who is the demo's reader; an author of expressions and rules |
| D3 | The package READMEs' sixteen links into maintainer documents | Removed, the limit stated in place; each ships with its package's next ordinary release. The lines in `tools/published-links.txt` stay | Removed, with docs-only patches now; kept |
| D4 | How much of the maintainer set changes | Only the boundary: which document belongs to which set | Also an architecture page for a human maintainer; reorganise the set |
| D5 | Where the guide lives | `guide/` at the repository's root, Markdown read on GitHub; the site's navigation gets a Guide group of links | `docs/guide/`; Markdown shown inside the site |
| D6 | How a guide page's code is kept true | Excerpts of demo examples: each `ts` block appears in an example file the demo runs and smoke-tests, and a spec in `apps/demo` checks it | A spec that runs each block; no code in the guide |
| D7 | The first version's pages | Three: Choose a package; Rules and a form together; Check text before storing it | Also "When an expression fails", put as not recommended |
| D8 | A contents list | `eval-rules`' README only, with its next ordinary release | `eval-rules`, `eval-core` and `eval-signals`; none |
| D9 | Which kind of form the combined page shows | Both, with one engine: two examples and one page, `createSignalRuleEngine` in both | Signal Forms only; Reactive Forms only |
| D10 | Which READMEs link the guide | The root README in this phase; each package README one line, with its next ordinary release | The root README only; the root and `eval-rules` only |
| D11 | Where the rule for a guide page lives | This plan's [§ 0](#0-rules-the-plan-adds), weighed at the retrospect | Widen SR49 now; no rule |

**Readings that follow**, Claude's:

- **R1.** The two worked examples keep their `docs/forms/` paths, which published READMEs bind. The
  guide's index lists them.
- **R2.** A guide page describes published versions only. Where a page needs a version, it links the
  README that says so.
- **R3. An excerpt** is a run of consecutive lines of one file, with the common indent and trailing
  spaces taken off and CRLF read as LF. No line is skipped, so a page shows a long passage as
  several blocks. A `ts` or `html` block is an excerpt of an example file the page links; a `json`
  block, of the `data` of that example's registry entry. A fence of any other language fails the
  check, so no code on a page goes unchecked.
- **R4.** The combined examples declare one effect for each thing a rule may do (M3), and hold the
  rules in the data box, as a server would send them.
- **R5.** A registry entry gains one optional field, `guide`, the page's file. The page shows it
  beside the README link, and the registry's spec checks that the file exists. `readme` stays one
  link.
- **R6.** Only `guide/README.md` is bound by a published link (D10), so a page can still be renamed.
  The site's links are deployed from the tree that holds their targets.
- **R7.** `SECURITY.md`'s links into the register stay. There they are evidence, and that document
  ships in no package.
- **R8.** The root README's `eval-rules` row describes 0.1.0. It gains the engines, the workflows
  and `/signals`.
- **R9.** Phase 11's plan stays as written ([SR6](../standing-rules.md#sr6)), but for a note under
  its § 9 that names this plan's D1.

## 3. Design

### 3.1 The two sets

| Set | Documents | Its entry |
| :--- | :--- | :--- |
| Customers | The root README, `guide/`, each package's README and CHANGELOG, `SECURITY.md`, the two worked examples, the demo site | The root README, and each package's page on npm |
| Maintainers | `docs/` but for the worked examples, `CLAUDE.md`, `CONTRIBUTING.md`, `ROADMAP.md` | `docs/README.md` |

`docs/README.md` holds this table. The root `CHANGELOG.md` is for both.

### 3.2 The guide

- **`guide/README.md`**, the index: whom it is for, one line for each page, the two worked examples,
  and that the package READMEs hold the contract.
- **`guide/choose-a-package.md`**: from a task to a package, with one excerpt for each from the
  examples the demo already has, and a link to that package's README and its demo page.
- **`guide/rules-and-a-form.md`**: a field expression says how a field looks for the values there
  are, and a rule says what to do when one changes. It shows the stored rules, the form with its
  expressions, the engine with its signals, effects and sink, and loading; then what differs for
  Reactive Forms, which is the signals and the sink.
- **`guide/check-text-before-storing.md`**: the check of the package that will run the text, a call
  for each, and then a run over sample data, by `runRuleTest` for a rule.

### 3.3 What keeps it honest

- **`apps/demo/src/app/guide.spec.ts`** reads each page under `guide/` and checks every block by R3.
  It fails for a page with no linked example, but for the index, and for a fence it does not know.
  Its own checker has cases for M4's wrong blocks.
- **`tools/doc-links.mjs`** reads `guide/README.md` as the index of `guide/`, as it reads `docs/`'s.
- **The registry's spec** checks each entry's `guide`, and **`app.spec.ts`** the Guide group's links
  against the files of `guide/`.

### 3.4 Out of scope, and where it goes

- A page on failures ("When an expression fails"): not in the first version (D7).
- An architecture page, and any move under `docs/` (D4).
- The guide shown inside the site (D5), and a search.
- The demo's navigation at phone width, open in
  [its § 9](../demo/plan.md#9-contract-after-this-lands). The Guide group adds to it.

## 4. Work breakdown

One step per session and per commit ([SR2](../standing-rules.md#sr2),
[SR34](../standing-rules.md#sr34)); the gate after each ([SR8](../standing-rules.md#sr8)). A step
that changes a file under `tools/` or `modules/` goes to the `code-reviewer`
([SR33](../standing-rules.md#sr33)). The files under `apps/demo` follow
[SR49](../standing-rules.md#sr49), and `guide/` follows [G-1](#g-1). `demo`'s count moves in steps 3
to 7. A library's moves in step 8 alone, by a row that step adds for a limit no case witnesses
([SR10](../standing-rules.md#sr10)).

The `step` skill reads a plan's state from this table and from the last step with a recorded
**Outcome**, written in the step's own commit. Every step's list holds this plan, the skill, and the
lines that say which step is next, in `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`,
`docs/backlog-in-flight.md` and `docs/release-history.md`.

| Step | Subject | Files, beside the state lines | How it runs |
| :--- | :--- | :--- | :--- |
| 1 | The plan active, and the boundary | `docs/README.md`, the root `README.md`, `phase-11-plan.md` (R9) | Exact patch, Antigravity |
| 2 | The guide's index, and its gate | `guide/README.md`, `tools/doc-links.mjs`, the root `README.md` and `CHANGELOG.md` | Exact patch, Claude Code, the reviewer |
| 3 | The two combined examples | Two examples and their specs under `use-cases/`, `registry.ts` | Claude Code, the maintainer's reading |
| 4 | Rules and a form together | The page, `guide.spec.ts`, `registry.ts`, its spec, `page.ts`, `page.spec.ts`, the index | Claude Code, the maintainer's reading |
| 5 | Choose a package | The page, `guide.spec.ts`, `registry.ts`, the index | Claude Code, the maintainer's reading |
| 6 | Check text before storing it | An example and its spec, `registry.ts`, `guide.spec.ts`, the page, the index | Claude Code, the maintainer's reading |
| 7 | The site's Guide group, and the deploy | `app.ts`, `app.spec.ts`, `guide.spec.ts`, the guide's pages | Claude Code, the maintainer's reading |
| 8 | The package READMEs | Each package's `README.md` and `CHANGELOG.md`, `tools/published-links.txt`, a package's spec where a limit has no case, and `docs/backlog.md` where an entry says which rows there are | Exact patch, Claude Code, the reviewer |
| 9 | The retrospect | § 9 and § 10 of this plan, `docs/standing-rules.md` if G-1 is promoted, and `docs/backlog.md` for the batch chosen | Exact patch, Antigravity |

### Step 1 — The plan active, and the boundary

- `docs/README.md` gains § 3.1's table, its "Consumer documents kept here" links it, and its row on
  Phase 11 no longer says that no guide file may exist.
- The root README's `eval-rules` row is corrected (R8), each word of it read against that package's
  README.
- Grep the register for entries that send work to Phase 20.

**Exit criteria**: doc-links and release-tags are green; the gate is green with every count
unchanged; every document § 3.1 names exists, but for `guide/`, which the table marks as step 2's.

- **Outcome** (2026-12-27, Revision 1). `docs/README.md` holds § 3.1's table, under "The two sets",
  and its row on Phase 11 says what D1 amends. Every document the table names exists but `guide/`,
  which it marks as step 2's. `docs/release-history.md`'s line on Phase 11 said, as that row did,
  that no guide file exists, and is corrected with it. The root README's `eval-rules` row names the
  workflows, the engine, the async engine and `/signals`, each clause read against that package's
  README (R8). Phase 11's § 9 has its note (R9).

  No entry in the register, live or retired, names Phase 20 or sends work to it.
  [F28](../backlog-retired.md#f28), retired, records the decision D1 amends, and stays as written.
  The step fixes no entry and opens none.

  One correction to this plan ([SR4](../standing-rules.md#sr4)): § 4 said that no project's count
  but `demo`'s moves, while step 8's exit criteria let that step add a row that witnesses a limit.
  § 4 now says so, and step 8's row in its table names the spec.

  `CLAUDE.md`, the skill, `ROADMAP.md`, whose table of phases gains Phase 20's row,
  `docs/README.md`, `docs/release-history.md` and `docs/backlog-in-flight.md` name this plan active,
  step 1 done and step 2 next. The gate on the final tree, the counts the next steps start from:
  `eval-core` 3688, `eval-signals` 478, `eval-forms` 589, `eval-rules` 1105, `demo` 38 and
  `eval-template` 1151, unchanged; doc-links 534 files, 4663 links, 29 published, 0 dangling;
  release-tags 68 rows, 78 tags, all annotated, 0 failing. Ships in no package.

### Step 2 — The guide's index, and its gate

The index lists the two worked examples and no page that does not exist yet. The root README's
"Worked examples" section links it, and says what it is for.

**Exit criteria**: M7's rows, on the workspace: an unlisted file under `guide/` fails by name, and a
listed one passes; `docs/`' rule still fails for an unlisted file; the script's comment and
`docs/README.md`'s Gates list describe both indexes.

**Probes**: the rule for `guide/` left out; the rule for `docs/` left out; a listed page read as
unlisted.

- **Outcome** (2026-12-27, Revision 1). [`guide/README.md`](../../guide/README.md) says whom the
  guide is for, sends the reader to each package's README for the contract, and lists the two worked
  examples, each with the README section its reference starts at. The root README's "Worked
  examples" links it, and `docs/README.md`'s table no longer marks `guide/` as missing.

  `tools/doc-links.mjs` runs its index rule for `docs/README.md` and `guide/README.md`, and its
  summary line counts the files of each. Its comment and `docs/README.md`'s Gates list describe
  both. `checks.py`, in the pack `m20-2a`, ran six checks on a clone of the workspace: the tree as
  it is; a page under `guide/` that is not listed, which fails by name; the same page listed, which
  passes; a file under `docs/` that is not listed, which fails by name; no `guide/README.md`, for
  which the script exits with `ENOENT`; and a `guide/` page that only `docs/README.md` links, which
  fails. It ran them again under four probes, the three above and one set of links shared by the two
  indexes, which the last check alone tells from the script.

  The code review, on `m20-2a`, found no fault in the code, and stopped that pack on one sentence,
  made in `CLAUDE.md`, the root `CHANGELOG.md` and the commit message, which left out that an index
  need not link itself. It is corrected in `m20-2b`, whose script is the one reviewed. Two Minors
  are kept, both older than this step: a link inside an HTML comment or indented code, or an image,
  counts as listing a file; and a scanned file whose name `git ls-files` quotes, a non-ASCII one for
  example, stops the script with `ENOENT`, though no tracked file it scans has such a name.

  The root `CHANGELOG.md`, which records workspace changes that ship in no package, gains a line, so
  step 2's row in § 4 names it ([SR4](../standing-rules.md#sr4)). The step fixes no register entry
  and opens none.

  The gate on the final tree: `eval-core` 3688, `eval-signals` 478, `eval-forms` 589, `eval-rules`
  1105, `demo` 38 and `eval-template` 1151, unchanged; doc-links 535 files, 4676 links, 29
  published, 0 dangling; release-tags 68 rows, 78 tags, all annotated, 0 failing. Ships in no
  package.

### Step 3 — The two combined examples

`order-rules-signals.example.ts` and `order-rules-reactive.example.ts`, from the prototype M1 ran,
one data box with the order and the rules. No line but the `inject(DATA)` field and its import names
a demo token (finding 5).

**Exit criteria**: one smoke case for each, with M1's four scenarios and the same expected values in
both; a stored rule that calls an undeclared effect shows `load`'s message; the demo builds from a
deleted `.angular` ([SR50](../standing-rules.md#sr50)).

- **Outcome** (written 2026-12-28, Revision 1). Two pages, among the use cases and after "A form
  driven by configuration": `use-cases/order-rules-signals`, "Rules and Signal Forms together", and
  `use-cases/order-rules-reactive`, "Rules and Reactive Forms together". Both show one data box,
  `ORDER_RULES` in `registry.ts`, which holds the order and two stored rules: one sets the shipping,
  as the page opens and when the country or the total changes, and the other clears the state when
  the country changes to one that is not US. Both link `eval-rules`' README, at its section on
  `createSignalRuleEngine`.

  The examples are M1's prototypes but for two things. The labels and the controls are laid out by
  the site's own form grid, and the order opens with a total of 80 and a shipping of 0, so that the
  first text shown, "Shipping: 15", is a rule's. In each file the import and the one field that
  reads the data box are the only lines that name a demo token (finding 5).

  The two smoke cases are the same steps and the same expected values: as the page opens, after an
  edit of the total, after a change of the country, after two edits in one turn, and with a rule
  that calls an undeclared effect, where the page shows `load`'s message. A case sends a control
  both `input` and `change`, as a browser does: with Signal Forms the drop-down takes its value on
  the first, and with Reactive Forms on the second. The same steps were run first in the reviewing
  chat's sandbox, on the built pages in a headless Chrome, also with the drop-down used as a visitor
  does.

  The maintainer read both pages before the commit ([SR49](../standing-rules.md#sr49)), which is an
  exact patch of Claude's, and not written by Claude Code as § 4 has it. He asked why the two titles
  differed in their capitals, and they were made alike, in the names the READMEs use (`m20-3b`). The
  step fixes no register entry and opens none. The gate on the final tree: `demo` 40, from 38, and
  `eval-core` 3688, `eval-signals` 478, `eval-forms` 589, `eval-rules` 1105 and `eval-template`
  1151, unchanged; doc-links 539 files, 4677 links, 29 published, 0 dangling; release-tags 68 rows,
  78 tags, all annotated, 0 failing. Ships in no package.

### Step 4 — Rules and a form together

The page, the excerpt check (R3) and the entry's `guide` field (R5).

**Exit criteria**: every block of the page is an excerpt; M4's five wrong blocks are refused, each
by a case; a page with an unknown fence and one that links no example fail; each entry's `guide`
exists.

**The wrong implementation** ([SR20](../standing-rules.md#sr20)): a check that passes because it
found no block. The spec asserts that the page has one of each kind it is meant to have.

- **Outcome** (written 2026-12-28, Revision 1).
  [`guide/rules-and-a-form.md`](../../guide/rules-and-a-form.md) shows the stored order and rules,
  then the form with its expressions, the engine and the loading with Signal Forms, and then what
  differs with Reactive Forms. Each part links the README section that holds its contract, and the
  index lists the page.

  `guide.spec.ts` reads every page under `guide/`. A page other than the index fails if it links no
  example, if a fence is not `ts`, `html` or `json`, or if a block is not an excerpt by R3; the
  index holds no block. A second case names the kinds of block this page has, so that a check that
  finds none is red, and M4's five wrong blocks have a case each. A registry entry has the optional
  `guide` (R5): both order-rules entries name the page, their site pages show it beside the README
  link, which `page.spec.ts` checks, and `registry.spec.ts` checks that the file exists and links
  the example. `docs/README.md`'s Gates list names the new check.

  Two corrections to this plan ([SR4](../standing-rules.md#sr4)). Step 4's row in § 4 names
  `page.spec.ts`. The page links the examples' files and not their pages on the site, which shows
  them only once it is deployed, so step 7 adds those links, and its row names the guide's pages.

  The maintainer read the guide page and the two site pages before the commit ([G-1](#g-1),
  [SR49](../standing-rules.md#sr49)), which is an exact patch of Claude's. The step fixes no
  register entry and opens none. The gate on the final tree: `demo` 52, from 40, and `eval-core`
  3688, `eval-signals` 478, `eval-forms` 589, `eval-rules` 1105 and `eval-template` 1151, unchanged;
  doc-links 542 files, 4695 links, 29 published, 0 dangling; release-tags 68 rows, 78 tags, all
  annotated, 0 failing. Ships in no package.

### Step 5 — Choose a package

**Exit criteria**: every package has a row, a link to its README and an excerpt; no sentence states
a limit; no sentence counts the packages ([SR52](../standing-rules.md#sr52)).

- **Outcome** (written 2026-12-28, Revision 1).
  [`guide/choose-a-package.md`](../../guide/choose-a-package.md) starts from what an application has
  to do: a table leads to a section for each package, with its README, an excerpt of an example the
  demo already had, and the README section to read next. A last row leads to the page on rules and a
  form. It counts no package. It says that a condition known as the application is written belongs
  in TypeScript, and links what `eval-forms`' README says of that for a form.

  A case of `guide.spec.ts` reads the packages from `modules/`, and is red for one with no row, or
  with no section that holds its README link and a `ts` block. The five entries whose examples the
  page shows name it in `guide` (R5), so their site pages link it. Step 5's row in § 4 names both
  files ([SR4](../standing-rules.md#sr4)).

  The maintainer read the page, the index and a site page that links it before the commit
  ([G-1](#g-1), [SR49](../standing-rules.md#sr49)), which is an exact patch of Claude's. The step
  fixes no register entry and opens none. The gate on the final tree: `demo` 53, from 52, and
  `eval-core` 3688, `eval-signals` 478, `eval-forms` 589, `eval-rules` 1105 and `eval-template`
  1151, unchanged; doc-links 543 files, 4724 links, 29 published, 0 dangling; release-tags 68 rows,
  78 tags, all annotated, 0 failing. Ships in no package.

### Step 6 — Check text before storing it

The example takes one text of each kind, an expression, a rule and a template, and lists what each
package's check says. The expression is parsed with `{ extractExpressions: false }` (finding 7).

**Exit criteria**: the smoke case shows a text each check refuses, and one that passes the check and
fails over the sample data; the page says which call belongs to which package and links each
README's section.

- **Outcome** (written 2026-12-28, Revision 1). `use-cases/check-text`, "Check text before storing
  it", takes an expression, a rule and a template from its data box, and shows for each what its
  package's check found and, when it found nothing, what the text gives over a sample against the
  value expected. It opens with one of each answer: the expression is right, the rule misspells a
  name, which the run finds and the check does not, and the template has a tag that is not closed.

  [`guide/check-text-before-storing.md`](../../guide/check-text-before-storing.md) says which call
  belongs to which package, shows each, and links the README section of each. A form's field is
  checked by binding it, so the page also shows `features/forms-reactive/validation`, an example the
  demo already had. Both entries name the page (R5), and the index lists it.

  Four smoke cases: the page as it opens; a text each check refuses, a statement among them, which
  `{ extractExpressions: false }` lets the check see (finding 7), and then all three right; a
  misspelled name and a call of a function that is not there, which each check passes and the run
  does not; and a name the check of a template refuses and the check of an expression passes
  (finding 6). A case of `guide.spec.ts` names the calls the page shows, and step 6's row in § 4
  names that file ([SR4](../standing-rules.md#sr4)).

  The maintainer read the guide page, the index and the two site pages before the commit
  ([G-1](#g-1), [SR49](../standing-rules.md#sr49)), which is an exact patch of Claude's. He asked
  why the check marked the misspelled name "no problem", so `m20-6b` says that the check found
  nothing, shows the expected value beside a wrong one, and gives the reason on both pages. The step
  fixes no register entry and opens none. The gate on the final tree: `demo` 58, from 53, and
  `eval-core` 3688, `eval-signals` 478, `eval-forms` 589, `eval-rules` 1105 and `eval-template`
  1151, unchanged; doc-links 546 files, 4744 links, 29 published, 0 dangling; release-tags 68 rows,
  78 tags, all annotated, 0 failing. Ships in no package.

### Step 7 — The site's Guide group, and the deploy

The navigation gains a Guide group, whose links are the pages' addresses on GitHub at `master`, and
each guide page links the site's pages of the examples it shows. The
commits up to this one are on origin before the maintainer starts the `Pages` workflow, so that no
link of the site is dead. The footer and one Guide link are the check.

**Exit criteria**: `app.spec.ts` fails for a file of `guide/` the group does not link, and for a
link with no file; the maintainer has read the site.

- **Outcome** (written 2026-12-28, Revision 1). The navigation has a group "Guide, on GitHub",
  between the free-form page and the features: the guide's index, as "Overview", and each page by
  its title. The heading says where the links go, since a page of the guide and a page of the site
  can have the same title, as "Check text before storing it" has.

  Each guide page links, beside each example it shows, the example's page on the site. A case of
  `app.spec.ts` compares the group with the files of `guide/` and their titles, and is red for a
  file with no link, a link with no file and a title that differs. A case of `guide.spec.ts`
  compares the site links of each page with the registry's routes for the examples the page links.
  Step 7's row in § 4 names that file ([SR4](../standing-rules.md#sr4)), and `docs/README.md`'s
  Gates list names both checks.

  The maintainer read the navigation and the guide's pages before the commit ([G-1](#g-1),
  [SR49](../standing-rules.md#sr49)), which is an exact patch of Claude's. The `Pages` deploy and
  the reading of the site follow this commit's push, and step 8's commit records them. The step
  fixes no register entry and opens none. The gate on the final tree: `demo` 60, from 58, and
  `eval-core` 3688, `eval-signals` 478, `eval-forms` 589, `eval-rules` 1105 and `eval-template`
  1151, unchanged; doc-links 546 files, 4748 links, 29 published, 0 dangling; release-tags 68 rows,
  78 tags, all annotated, 0 failing. Ships in no package.

  **The deploy**, recorded by step 8's commit. The maintainer ran the `Pages` workflow from `master`
  on 2026-12-28, after the push, and read the site: its footer says "Built from commit e207727." and
  lists `eval-core` 0.16.5, `eval-signals` 0.9.0, `eval-forms` 0.10.0, `eval-rules` 0.5.0 and
  `eval-template` 0.1.0, as before it. Asked for the footer, one Guide link and one link back to the
  site, he answered "Works as expected."

### Step 8 — The package READMEs

The sixteen links of finding 2 go, and each place states its limit in full without them (D3). Each
README gains one line that links the guide (D10), and `eval-rules`' a contents list (D8). Each
change has its line under the CHANGELOG's `[Unreleased]` ([SR11](../standing-rules.md#sr11)). If one
patch is too long for one review, it is two: the links first.

**Exit criteria**: no package README links a path under `docs/` but the worked examples; no sentence
names the register; each heading keeps its text; `published-links.txt` gains `guide/README.md` and
loses no line; each limit's sentence has a row that witnesses it, an existing case or a new one
([SR45](../standing-rules.md#sr45)), but for one that promises nothing.

- **Outcome** (written 2026-12-28, Revision 1), in one commit. The sixteen links are gone: five in
  `eval-signals`' README, three in `eval-forms`', four in `eval-rules`' and four in
  `eval-template`'s. With them go the two sentences that name the register, the one that sends a
  reader of `eval-forms` to the Phase 6 plan, and the one that names A24. No sentence that states a
  limit changes, and no heading and no code block does.

  Each package's README links the guide, after its introduction (D10). `eval-rules`' has a contents
  list of its sections and their subsections, in four groups (D8). `published-links.txt` gains
  `guide/README.md` and loses no line. Each CHANGELOG has its line under `[Unreleased]`.

  The limits the links stood beside, and what witnesses each ([SR21](../standing-rules.md#sr21)):

  | README | The limit | Witness |
  | :--- | :--- | :--- |
  | `eval-signals` | A write `eval-core` refuses itself goes through `onError` | `eval-signal.spec.ts`, "a write of a blocklisted name (A67)" |
  | `eval-signals`, `eval-forms` | Which error a blocklisted name's write throws is not promised | The same cases, and `field-schema.spec.ts`' on a blocklisted name: at both, either error is seen |
  | `eval-signals` | A write by any other route is not asked about, with a route of each kind it names | New, four cases of `eval-signal.spec.ts` |
  | `eval-forms` | The same, and a method you wrote | New, one case for each adapter: `/reactive`'s through `bindFieldProperties`, `/signals`' through its internal `evaluateRule` |
  | `eval-template` | The same | `render-template.spec.ts`, its A64 cases and the form `delete o.k`; `readme-examples.spec.ts`, its case of `setK` and `R` |
  | `eval-rules` | A function a rule made, called after the run, names the facts' own | `evaluate-rule.spec.ts`, E10's case, for `calc`, `event` and `run`, and `rule-engine.spec.ts`, R15's, for `calc`. For a declared function's name, the review's measurement and no row |
  | `eval-rules`, `eval-template` | A regular expression can take time exponential in the text's length | New, one case in each |
  | `eval-template` | Under `caseInsensitive` a getter is read once, as the copy is made | `readme-examples.spec.ts` |
  | `eval-rules`, `eval-template` | Nothing is promised about plain Node | None: it makes no claim of behaviour |

  Three links stood beside no limit. The one to the Phase 6 plan went with its sentence. The
  versions of Angular the async signal was tested at are a record: the Phase 5 plan holds the runs,
  and the README keeps the sentence. What an `await` gave up to `eval-signals` 0.7.0 is history, and
  the README keeps it too, without the name A24. [A62](../backlog.md#a62) said that no row pins its
  limit and [A64](../backlog.md#a64) listed the rows there were, so each names the new ones.
  Step 8's row in § 4 names `docs/backlog.md`, and its exit criterion now excepts a limit that
  promises nothing ([SR4](../standing-rules.md#sr4)). Neither entry's status changes.

  The code-reviewer read the step's patch, `m20-8a`, and found no Critical and nine Minors, all on
  the step's own words outside the READMEs and the CHANGELOGs. They are folded in before the push
  ([SR33](../standing-rules.md#sr33)), by `m20-8b`.

  The gate on the final tree: `eval-signals` 482, from 478, `eval-forms` 591, from 589, `eval-rules`
  1106, from 1105, and `eval-template` 1152, from 1151, by the new cases; `eval-core` 3688 and
  `demo` 60, unchanged; doc-links 546 files, 4781 links, 30 published, from 29, 0 dangling;
  release-tags 68 rows, 78 tags, all annotated, 0 failing. The READMEs and the CHANGELOG lines ship
  with each package's next release; the specs, in no package.

### Step 9 — The retrospect

[§ 9](#9-contract-after-this-lands) and [§ 10](#10-retrospect), one retrospect for the phase
([SR7](../standing-rules.md#sr7)), G-1 weighed, and the state lines.

- **Outcome** (written 2026-12-28, Revision 1). [§ 9](#9-contract-after-this-lands) and
  [§ 10](#10-retrospect) are written, and G-1 is [SR53](../standing-rules.md#sr53). No plan is
  active: `CLAUDE.md` and the skill name none, and `ROADMAP.md`, `docs/README.md`,
  `docs/release-history.md` and `docs/backlog-in-flight.md` list this phase as complete.

  At this phase boundary the maintainer chose the backlog batch ([SR48](../standing-rules.md#sr48)),
  [A67](../backlog.md#a67), and the phase after it, Phase 7. A67's status and index row name the
  batch, and step 9's row in § 4 names `docs/backlog.md` ([SR4](../standing-rules.md#sr4)). The step
  fixes no entry and opens none.

  The gate on the final tree: `eval-core` 3688, `eval-signals` 482, `eval-forms` 591, `eval-rules`
  1106, `demo` 60 and `eval-template` 1152, unchanged; doc-links 546 files, 4819 links, 30
  published, 0 dangling; release-tags 68 rows, 78 tags, all annotated, 0 failing. Ships in no
  package.

## 5. Public API surface added

None.

## 6. Verification gates

The gate of [SR8](../standing-rules.md#sr8), unfiltered, after every step, over every project.

## 7. Risks

| Risk | What goes red |
| :--- | :--- |
| A page's code no longer matches its example | Step 4's excerpt check |
| A page states a limit, and a later release makes it false | Nothing in the gate: G-1, the review and the maintainer's reading |
| A page is added and not listed, or listed and removed | `doc-links`, step 2 |
| A README loses a limit with its link | Step 8's witness rows, and its review |
| The site links a page that is not on origin | Nothing: step 7's order |
| `demo`'s smoke cases time out under a gate's load | The gate; the demo's timeout is 20 s ([F37](../backlog-retired.md#f37)) |

## 8. Questions

None is open.

## 9. Contract after this lands

Written by step 9, from the tree at `2602c0e`. The site runs `e207727`, which differs from it in no
file of the demo or the guide.

**What there is.** The two sets of [§ 3.1](#31-the-two-sets), whose table `docs/README.md` holds.
The guide: its index and three pages, "Choose a package", "Rules and a form together" and "Check
text before storing it". Three demo pages it needed, `use-cases/order-rules-signals`,
`use-cases/order-rules-reactive` and `use-cases/check-text`. The group "Guide, on GitHub" in the
site's navigation. And in each package's README a line that links the guide, and no link under
`docs/` but the two worked examples; these wait for each package's next release.

**Each package's README is its package's only contract.** A limit is stated there in full, with no
link into the maintainer set (D3). The guide states no limit ([SR53](../standing-rules.md#sr53)).
`guide/README.md` is bound by a published link once a package that links it is released, so it keeps
its path; the guide's other pages are bound by none (R6).

**A guide page is added** with:

- its file under `guide/`, whose every `ts` and `html` block is an excerpt of an example the page
  links, and every `json` block one of that example's data, by R3; beside each example, the link to
  its page on the site (`guide.spec.ts`);
- its line in `guide/README.md` (`doc-links`), and its entry in the `GUIDE` list of `app.ts`, by its
  title (`app.spec.ts`);
- if an example's site page is to show it, that entry's `guide` in `registry.ts`
  (`registry.spec.ts`), which holds one page;
- the maintainer's reading before the commit, and a `Pages` deploy after its push, from the tree
  that holds every page the site links.

A package added under `modules/` needs its row, its README's link and its code on "Choose a
package": a case of `guide.spec.ts` reads the packages from the directory.

**Left open.** This phase opened no register entry and fixed none. Nothing in the gate reads the
prose of a guide page (§ 7). A page on failures was not in the first version (D7). Step 2's two
Minors stay: a link in an HTML comment or in indented code, or an image, counts as listing a file,
and a scanned file with a non-ASCII name stops `doc-links`. Of step 8's Minors one is a gap in the
cases and not in the words: no case calls a declared function's name from a function that a rule
made, after the run; the review measured it as `eval-rules`' README has it. The demo's navigation at
phone width, open since Phase 19, is longer by this phase's links.

## 10. Retrospect

Written in step 9, 2026-12-28 ([SR7](../standing-rules.md#sr7)). It keeps what a later plan can
reuse; each step's Outcome in § 4 says what that step did.

### 10.1 What landed

Eight steps in eight commits on 2026-12-27 and 2026-12-28, and this record; Revision 1 was a commit
of its own, `0bd9938`, on 2026-12-27. Nothing was published. The site was deployed once, from
`e207727`, step 7's.

| Step | Commits | Trailer | `demo` cases |
| :--- | :--- | :--- | ---: |
| 1 | m20-1a, `6515ed5` | Claude Opus 5.6 and Gemini 4 Neon | 38 |
| 2 | m20-2b, `305913a`, the re-cut of m20-2a | Claude Opus 5.6 and Gemini 4 Neon | 38 |
| 3 | m20-3b, `cf627da`, the re-cut of m20-3a | Claude Opus 5.6 | 40 |
| 4 | m20-4a, `3ebfa7c` | Claude Opus 5.6 | 52 |
| 5 | m20-5a, `4f6062a` | Claude Opus 5.6 | 53 |
| 6 | m20-6b, `a830e39`, the re-cut of m20-6a | Claude Opus 5.6 | 58 |
| 7 | m20-7a, `e207727` | Claude Opus 5.6 | 60 |
| 8 | m20-8a, amended by m20-8b, `2602c0e` | Claude Opus 5.6 | 60 |
| 9 | This commit | This commit's | 60 |

The libraries' counts moved in step 8 alone ([SR10](../standing-rules.md#sr10)): `eval-signals` 478
to 482, `eval-forms` 589 to 591, `eval-rules` 1105 to 1106 and `eval-template` 1151 to 1152, each by
a case for a limit none witnessed. `eval-core`'s stayed at 3688. No package's code changed.

### 10.2 G-1, used

[§ 0](#0-rules-the-plan-adds)'s rule governed the three pages, in steps 4 to 7. Each has its code
from an example and its limits behind a link. The maintainer read every page before its commit, and
his questions changed two steps that every check had passed: in step 3, under
[SR49](../standing-rules.md#sr49), two titles that differed in their capitals; and in step 6, a page
that said "no problem" of a text that gives the wrong answer. The second was the page's subject, and
only a reader could see that its words said the opposite.

### 10.3 How the commits ran

**Of the two code reviews, one stopped a commit**, `m20-2a`, on a sentence of Claude's that left out
an exception, with no fault in the script it described. Step 8's found no Critical, and nine Minors
in the step's own records, folded in by an amend before the push
([SR33](../standing-rules.md#sr33)). Neither re-cut had a second review. The other steps change no
file that asks for one ([SR33](../standing-rules.md#sr33), [SR49](../standing-rules.md#sr49)).

**Every commit was Claude's exact patch**, measured in the reviewing chat's sandbox and applied
through the index with the tree compared, also where § 4 had given the page to Claude Code. The
demo's pages were built and driven there in a headless Chrome; its cases ran first on the
maintainer's machine, before each gate. No gate was red.

### 10.4 Predictions that missed, and process traps

- **A shorter statement of a check drops its exception** (`m20-2a`): "fails on a file its index does
  not link" is false of the index. When one text states a check in full, each summary of it is
  compared with that text.
- **A quotation is a claim about the document it quotes** (`m20-8a`). A spec's comment quoted a
  README passage that A64's first commit had removed; it was copied from the CHANGELOG and the
  register, where it is history. A quotation is searched for in the document it names.
- **A label for "nothing found" is not a label for "right"** (step 6). The table said "no problem",
  and now says what was found.
- **A witness is named by its case**, not by its file (step 8). "Their A64 cases" pointed at a file
  that names none.
- **An exit criterion with "each" needs its exception sought first** (step 8): a limit that promises
  nothing has nothing to witness.
- **§ 4's rows named too few files.** Steps 2 and 4 to 9 each widened their own
  ([SR4](../standing-rules.md#sr4)), most by a spec that checks the new page. A row lists the checks
  a page needs, not the page alone.
- **A control hears its own event** (step 3): with Signal Forms a drop-down takes its value on
  `input`, and with Reactive Forms on `change`, so a case that sends one passes for one kind of
  form.

What held: every decision of [§ 2](#2-decisions--recorded-not-reopened) and every reading, none of
which was changed; and M1 to M7's results, wherever a step used them.

### 10.5 Rules weighed

The rule of § 0, the agreement Phase 16 added and those of 2026-11-25 were weighed against the steps
they governed. The rule texts are in `docs/standing-rules.md`, each with its *Origin* and *Red*.

| Candidate | Decision | Reason | *Origin* in this plan |
| :--- | :--- | :--- | :--- |
| G-1, a guide page states no limit, and the maintainer reads it before its commit | **Promoted as [SR53](../standing-rules.md#sr53)**, the maintainer's decision at this step, as recommended. The alternatives put were to widen [SR49](../standing-rules.md#sr49) and not to promote it | `guide/` stays, and no active plan holds the rule (§ 10.2) | § 0; D11 |
| Before a pack with new README, CHANGELOG or JSDoc text goes to its review, Claude runs a script with checks for its sentences | **Kept as an agreement**, as recommended; the alternatives put were to make it a rule and to drop it | This phase shipped little new text, and Claude brought no such script with step 8's pack, so it was not tried. It is weighed again after a phase that ships new text | § 10.3 |
| The working agreements of 2026-11-25 | **Kept as agreements** | They held: no commit had a second review (§ 10.3) | § 10.3 |

At this phase boundary the maintainer chose the backlog batch ([SR48](../standing-rules.md#sr48)):
[A67](../backlog.md#a67), alone, whose fix is a minor of `eval-signals` and one of `eval-forms`.
Claude had recommended no batch, as it knew of no live entry past the fix bar. The entry gives two
ways to fix it, one of which needs a patch of `eval-core` first, and one is chosen before any
commit. The phase after the batch is Phase 7, form-state keys at both adapters
([E1](../backlog-retired.md#e1)), as recommended; the alternatives put were an async `/signals` engine in
`eval-rules` 0.6.0, arrays in `eval-forms` ([E2](../backlog-retired.md#e2)), and [E13](../backlog.md#e13)'s
two minors. It has no design session and no plan.
