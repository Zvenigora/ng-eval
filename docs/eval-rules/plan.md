# Phase 12 Plan — `@zvenigora/ng-eval-rules` 0.1.0, pure rule evaluation (new module)

**Status: Revision 7, complete: steps 1 to 11 are done, A64's track is done, `eval-core`
0.16.2 is published 2026-11-26, and A69 is fixed (12.6e); `eval-rules` 0.1.0 is published
2026-11-30, and § 10 is the retrospect.** Revisions 1 to 4 and the design sessions were
committed ahead of
step 1,
at the maintainer's request. Revision 3 measured [§ 1.3](#13-mechanism-questions-measured)'s rows on
the built 0.16.0 bundle, and Revision 4 added two, with eight scripts pinned outside the repository
([SR32](../standing-rules.md#sr32), [SR47](../standing-rules.md#sr47)). A statement here about how
`eval-core` behaves is a row of § 1.3, or it says it is a prediction. Step 1 checks the hashes,
re-runs the scripts on the bundle its gate builds, and reads
[§ 2](#2-decisions--recorded-not-reopened) against the rows. No question is open: all twenty-three
of [§ 8](#8-questions-all-decided) were decided by the maintainer on 2026-11-12, and § 3 and § 4 are
written to the decisions. Step 1 did all three: [§ 1.3](#13-mechanism-questions-measured)'s "Step
1's run" records the result.

The design is [`design-session.md`](design-session.md), three sessions and questions Q1 to Q61.
This plan does not restate it: it cites a decision by its Q number and section, and adds only
what a plan needs: scope, steps, exit criteria, and what goes red.

This phase ships **one release, 0.1.0**: a rule compiled once and evaluated to a result, with no
engine, no events and no commit. The later slices of the design are Phases 13 to 16 in
[`ROADMAP.md`](../../ROADMAP.md), each with a plan of its own when it starts. What they need from
the shapes this phase publishes is [§ 3.8](#38-what-phases-13-to-16-need-from-010s-shapes).

**Revision 7** is step 3's. It wrote § 5's two open shapes, and corrects § 3.4, § 5 and step 3's
text where the code met something they did not say ([SR4](../standing-rules.md#sr4)):

- **What `compileRule` throws for** is the caller's options, and two cases join an unknown option:
  an option of the wrong type, and a key in an effect's declaration, which this release does not
  define (P-1). Each is the caller's code, as an unknown option is, and the second would otherwise
  be ignored, as `caseInsensitive` would.
- **An effect's declaration is typed as an empty object**, `Record<string, never>`, not § 5's
  `Record<string, {}>`. Lint refuses `{}`, measured: `@typescript-eslint/no-empty-object-type`,
  which says it admits `0` and `""`. Phase 13's `key(args)` widens the type, which is additive.
- **The name probes ask about an effect too**, with the same `<name>()` call: a recorder is bound
  and called by its name, so `eval-core`'s call sandbox refuses an effect declared as `eval` as it
  does a function. Each declaration is parsed once, as `<name>()`, and that one parse also reads
  the name as the parser does (§ 3.4's "a name the parser does not read as one identifier").
- **With statements on, a statement `eval-core` does not evaluate is a problem** (P-1), with
  `eval-core`'s own message, from `findUnsupportedStatement`, as `eval-forms` refuses one: a
  `while`, a `for … of`, a `return` in an arrow function's body. Evaluation would throw only when
  its walk reached it.
- **`error` in an `onError` item is read, never bound or assigned** (P-1), as `event` is: § 3.4
  had it only "outside an `onError` item", and a pushed binding is not behind `set` (finding 7).
- **A name declared twice** is a problem, whether as a function and an effect, as § 3.4 says, or
  twice in one list (P-1).
- **A label is a finite number**, a string or a boolean, and a pattern holds what JSON writes, less
  `NaN` and the infinities, which no `===` matches (P-1).
- **An optional call is not an effect item** (P-1): `setValue?.(1)` is refused, since an effect is
  declared and is never absent.
- **The parse count** of step 3's last criterion is the fields plus one parse per name probe: each
  declared name, and each distinct calculation name. Each field's text is parsed once, which is
  what the criterion is for; the probes are § 3.4's own design.
- **Step 4's `CLAUDE.md` edit** qualifies `evaluate-rule.ts` by package, since step 4 adds a file
  of that name beside `eval-forms`' (the step 2 follow-up's review).
- **`eval-core`'s `src/public-api.spec.ts`**, one assertion. Its `SECURITY.md` member reader
  reads the exported types of every entry `SPECIFIER_ENTRY` maps, this package's among them since
  step 2, and its case "reads code the way the two cases above rely on" asserted that `message`
  is not a member, as the witness that `Error`'s own members are left out. `RuleProblem` declares
  `message` (§ 5), so the case went red in the gate, measured. No `Error` member is left that no
  package declares: `name` is the rule types', `stack` `EvalResult`'s. The assertion is removed,
  with a comment ([SR14](../standing-rules.md#sr14), approved at this step's gate), and the case
  keeps `copyWithin`, `Array`'s, as the witness of the same filter: with the filter removed the
  case is red. No case is added or removed, so `eval-core`'s count does not move, and a spec ships
  in no package. As in step 2, the `step` skill's sentence that no step changes the three
  libraries names the exception.
- **Step 3's list** gains the documents that named it next, as step 2's did: `CLAUDE.md`,
  `docs/README.md`, `ROADMAP.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`; and
  `.claude/agents/code-reviewer.md`, whose `eval-rules` list said `compileRule` throws only for an
  option it does not define.

**The step 3 follow-up**, the review of d42d2cf, corrects step 3's code where the reviewer
measured it wrong, each with rows and a probe; the shapes do not change:

- **A computed key in an object pattern is read, not written.** `acorn-walk` visits a computed
  key, as it visits a value, with no visit of the `Property`, and the check took both as written:
  `(({ [event]: v }) => v)(o)` was refused as "assigned". A valid rule refused is § 7's risk; the
  check now takes a node under an object pattern as written unless it is a computed key, so a
  property's value and a rest element's argument are written.
- **`delete calc?.x`** is refused as `delete calc.x` is: the check looks through the chain.
- **A deleted name** is reported as "deleted", not "assigned", and § 3.4 marks the rejection P-1.
- **A pattern reports every value no pattern holds**, not the first (up to 100, by the third
  follow-up); a rule built in code with a cyclic `match` gets a problem at the value that closes
  the cycle, where it threw a `RangeError`.
- **An output naming a decision that has a problem of its own** no longer adds `unknown-decision`
  for a decision that exists.
- **The CHANGELOG line** says "for a rule JSON can write": a rule object built in code with a
  getter that throws makes `compileRule` throw.
- **`eval-core`'s `public-api.spec.ts`**: the comment step 3 wrote said `stack` became
  `EvalResult`'s "now", which it always was. The comment is corrected; no assertion changes.

**The follow-up's own review**, of its first pin (`ng-eval-12.3b-followup.zip`), found no
Critical and three shipped sentences false on a path they name. Each is fixed here, measured on
d42d2cf first, with rows and a probe:

- **A pattern's array is read by index.** The follow-up walked it by `forEach`, which skips a hole,
  so `{ a: [1, , 2] }` built in code compiled and kept the hole, against "a pattern reports every
  value JSON cannot write". d42d2cf's index loop reported it; the loop is back.
- **A pattern is bounded** (P-1): at most 64 nested arrays and objects, the `match` itself the
  first, and at most 100,000 values, counting the match itself and a value once on each path to
  it, each an
  `invalid-field` at its path. JSON nested 5,000 deep made `compileRule` throw `RangeError` on
  both trees, arrays or objects, and arrays 3,000 deep did on d42d2cf; `matchesPattern` threw at
  2,000 on a pattern that compiled. So "for a rule JSON can write, it throws for none of them" was
  false, and step 4's filter would fail every run. Where the stack runs out moves with the run and
  the host, so no depth short of it can be promised; a bound can. A value shared by
  two paths, which only code can build, made the walk, the copy and a match grow with the paths,
  2⁴¹ − 1 values on them for a 40-level diamond (the review's N-a); the count bounds all three, and the copy
  keeps the sharing it is given. JSON writes no shared value, so for a rule read from JSON the
  count is the values its text holds.
- **An expression nested past the stack is a `parse-error`**, not a throw. A member chain, a call
  chain, a sum or a run of `!` 2,000 long parses, and then ran `acorn-walk` out of stack in the
  checks, on both trees, so the CHANGELOG line was false on a field's text too.
  The parser reports its own overflow as a parse error, and which walk runs out first depends on
  the text's shape and the host's stack, so one code covers both, by the test of the message
  acorn's `catchStackOverflow` applies. A member chain 500 long still compiles.
- **A declared function or effect deleted** is a `declared-name`, "…and here it is deleted": the
  follow-up's "deleted" role reached it, and the README row listed "bound or assigned". The row
  says "bound, assigned or deleted", and § 3.4 marks the reading P-1, as it does for `event`.

Its two notes stand: N-b, a cyclic `match` and a value JSON cannot write share `invalid-field`, as
the README row describes both; N-a is the bound above.

**The second review**, of the second pin (`ng-eval-12.3c-followup.zip`), found no Critical and one
shipped sentence false on a path the README names: "`compileRule` does not throw for a rule with
problems" had no qualifier, and a rule built in code, `defineRule`'s path, runs its own getters as
`compileRule` reads it. The README now says "for a rule JSON can write", as the CHANGELOG does,
and that a getter may throw. Fixed with it, each with a row or a probe:

- **A rest element in an object pattern is written again.** `acorn-walk` visits its argument with
  the pattern as parent, as it does a computed key, and the first pin's test, written only as a
  property's value, made `({ ...calc.x } = o)` a read, which d42d2cf refused as a written member. The test is now "written unless a computed key".
- **The value count names the match itself**, which it counts: the message and the README row say
  so.
- **The size row's invalid value comes first**, so "reported alone" is tested: the walk has found
  it when the count stops it.
- **`eval-core`'s spec comment**: `name` was `FieldSchema`'s before `eval-rules` joined.

Its note N-2 is step 4's: a text the checks pass still runs `eval-core`'s walk, which has no stack
guard of its own, and step 4 measures where it runs out.

**The third review**, of 7e10e5a (the follow-up, committed as its stop rule allows), found no
Critical and compile time quadratic in a pattern's problems: a depth problem's path repeats every
key above it, the duplicate check keyed each problem on its path, and V8 hashes a string longer
than 16,383 characters by its length, so such keys of one length collide. A JSON `match` of 0.09 MB
took 4 s in this sandbox. **The second follow-up** fixes it and the
notes with it, each with a row or a probe, measured before and after (its pack's `quad-*.log`):

- **One depth problem per pattern**, at the first value past the bound; the walk does not enter
  the others. A pattern's other problems are reported, up to the third follow-up's cap, and skip the duplicate check, since a
  pattern's paths are its own, and each problem a value of its own on its path.
- **A pattern is checked and copied in one reading** (`checkPattern`): a getter in a rule built in
  code is read once on each path to it, and the rule compiled holds what was checked. The README says so, and that a
  proxy trap, like a getter, may throw.
- **`({ [k]: calc.x } = o)`** is a row: without the computed key's own test, `isWritten` took a
  computed property as making the whole pattern read.
- **The size row holds 100,001 values**, one past the bound; **the README's depth wording** says
  the `match` is the first level.

**The fourth review**, of 6997575, found no Critical and what `compileRule` returns unbounded:
JSON writes a value no pattern holds, `1e999`, which parses to `Infinity`, and each problem's path
repeated every key above it, so a 0.35 MB rule returned 20,000 problems and 1.2 billion characters,
on which `JSON.stringify` threw `RangeError` (its pack's `out-6997575.log`). **The third
follow-up** bounds it, measured before and after, each with a row:

- **A `match` reports at most 100 problems** (§ 8 q17, amended: not P-1, since it lifts no
  rejection), then one at its own path saying there are more, where the walk stops. The same rule
  now returns 101, 0.44 MB as JSON; whatever the rule's size, at most 101 problems per `match`, of
  at most 64 keys each. The walk stops at the first of its two bounds: at its 101st problem, or past
  100,000 values, whose problem is given alone, whatever was found before it (the second review's
  I-1, two rows). The last keeps `invalid-field`, the field's own code, as the README's row says: a code of
  its own would be a 26th for a host to handle, for a match that already has 100.
- **A key shows in a path as `.key`** when it is an ASCII identifier of at most 64 UTF-16 code
  units, and otherwise in brackets, quoted as JSON, a longer key cut to 64 and `…` first
  (`pathKey`), so no path grows with its keys past the bound, and a key holding a `.` reads as one
  key (the review's M-a: `{"a.b":1e999,"a":{"b":1e999}}` gave two identical paths). Two keys
  longer than 64 units and alike in their first 64 still show as one path; both are reported, since the skipped duplicate
  check stands, each problem being a value of its own on its path. Only time shows that check, so
  no row does (M-c).
- **"Read once" is "read once on each path to it"** where a value is shared (M-b).

**Its review** (of the first pin, 12.3f; no Critical, not safe to commit) found the "every
problem" sentence alive where the README and CHANGELOG had narrowed it: the file header and
`@returns` in `compile-rule.ts`, which ship in the `.d.ts`; § 8 q17 and its rows in § 2 and § 3.1;
`CheckedPattern.problems`; the code-reviewer's item 3, which named any early return a finding.
Each now names the cap, and item 3 names it as the one stop allowed. **Swept** (SR25), wrap-aware,
by its pack's `sweep.py` over `modules/eval-rules`, `docs/eval-rules` and `.claude`, specs aside,
for `every\s+problem|all\s+(the\s+)?problems|every\s+(invalid\s+)?value`: thirteen hits. Rewritten:
the header, `@returns`, `CheckedPattern.problems`, Q11's and q17's rows, § 3.1 and item 3. Already
qualified: the README and the CHANGELOG. Kept as history: this Revision's 12.3b paragraph (two)
and q17's question. True as it stands: step 3's "Every problem carries a `code`". Its minors are
taken with it: the path wording (M-1), the last problem's code (M-2) and the README's precision
(M-3).

**Its second review** (of the second pin, 12.3g; no Critical, not safe to commit) found the two
bounds' interaction unsaid: whichever the walk meets first decides, so 100 problems then 100,000
values gave the size problem alone, against "its first 100 problems and one more saying there are
more" (its I-1). The sentence now names both bounds wherever it stands, by the wrap-aware sweep,
with two contrast rows. Its minors are taken with it: the reviewer's item 3 names the three stops
the design has, the cap, one depth problem and the size problem alone (M-1); "two keys alike" is
"two keys longer than 64 units" (M-2); this step's pin (M-3); a row that the walk stops at the cap,
a getter after the 101st problem never read (M-4); the "more" message says "lists at most 100 of
its problems". Its M-5 widens E9, measured (below).

Its note N-a, the duplicate check quadratic in long messages, is wider than the check: the
compiler's sets of names are keyed on the same long strings, and hashing the check's keys itself
left calculations named 17,000 characters superlinear (its pack's `names-*.log`). Long
unknown keys do the same, `unknown-field` quoting each whole (the second review's M-5, measured:
its pack's `unknown-12.3g.log`). It is [E9](../backlog.md#e9), a bound on names' length and a cut
unknown key, for its own decision. Its note N-b, a match
object built in code shared by T triggers, costs as T copies of it in JSON would: no change.

**Revision 6** is step 2's. It measured finding 3 and finding 5, which § 1.2 now records, and
corrects § 4 where the project's creation reached files step 2's list did not name
([SR4](../standing-rules.md#sr4)):

- **The three libraries' `src/export-list.spec.ts`.** Each holds a case that compares its list of
  specifiers with `tsconfig.base.json`'s paths, and the new path turned that case red in all three:
  one case each, and no other. Each list gains the path, and its comments the fourth copy. No case
  is added or removed, so their counts do not move, and a spec ships in no package. The `step`
  skill's sentence that no step changes the three libraries names this exception.
- **The documents that counted the gate's libraries**: `CONTRIBUTING.md`'s Code style, whose
  `npm run lint` linted three libraries, and `docs/README.md`'s Gates. And the four that named
  step 2 next: `docs/README.md`, `ROADMAP.md`, `docs/backlog-in-flight.md` and
  `docs/release-history.md`.
- **The placeholder imports a type from `eval-core`.** With nothing imported from it,
  `@nx/dependency-checks` reports `eval-core`'s own peer as not used, as finding 3 says of
  `@angular/core`; a type-only import is enough for it. Step 3 removes the placeholder with its
  first export.
- **§ 3.7's peers** are `eval-core`'s alone until step 3 adds `acorn-walk`: finding 3 is measured,
  and lint refuses the `@angular/core` peer.

**Revision 5** is step 1's. The prototype's 21 hashes are the pinned ones, and its seven scripts
ran again on the `eval-core` bundle the gate builds at 51791c9, which is byte for byte the bundle
§ 1.3 names: every row reproduced, and only the times the scripts print differ. No decision of § 2
is contradicted, and the maintainer confirmed the two readings, q22 and q23. It corrects § 4
([SR4](../standing-rules.md#sr4)):

- **The demo application joins**, as [`demo/plan.md` § 9](../demo/plan.md#9-contract-after-this-lands)
  says each new library does: three feature pages and one use case, in a step before the release
  step. A demo page names a heading of its library's README, and the demo's registry case goes red
  on an anchor that is no heading, so the README has to exist first. Revision 4's step 7, the
  README and the release commit, is therefore split, and the steps after step 6 are now 7, the
  README; 8, the demo pages; 9, the release commit; 10, the post-publish record; and 11, the
  retrospect.
- **The gate has four existing projects**, the three libraries and `demo`. None of their counts
  moves in any step but step 8, where `demo`'s does.
- **The file lists name the register's two record files**, `docs/backlog-history.md` and
  `docs/backlog-in-flight.md`, which left `docs/backlog.md` on 2026-11-15, after this plan was
  written, and `docs/release-history.md`, which lists the plans by state.
- **§ 3.3's register entries are opened**, four of them: [A62](../backlog.md#a62),
  [A63](../backlog.md#a63), [E7](../backlog.md#e7) and [E8](../backlog.md#e8), each not scheduled
  ([SR48](../standing-rules.md#sr48)).

**Revision 4** wrote the maintainer's decisions into § 2, § 3 and § 4, and measured what four of
them rest on (M13, M14; findings 25 to 28):

- **No published package of this workspace loads in plain Node as installed.** Each throws at
  import unless `@angular/compiler` was imported first; with it, all three load and evaluate. So
  0.1.0 promises an Angular build and nothing about Node (finding 25, § 8 q23).
- **An `EvalContext` given as the facts reads nothing**, when the run is built as § 3.5 builds it.
  Revision 3's § 8 q7 had it "walked without this library's write guard", unmeasured. The shape
  is refused either way (finding 26).
- **`instanceof Promise` misses a thenable and a promise of another realm** (finding 27): a
  README limit, with a contrast row.
- **The reserved-first-segment rule refuses `event:name` and `error:message`**, with the other
  three prefixes. The maintainer's earlier rule engine writes colon-joined names in every
  expression, and the maintainer has said what they are: an identifier and an index, `Q1:1` or
  `Q2:12`, never one of the five prefixes. The rule flags none of them, and each read its fact
  on the run this library builds (finding 28).

It also adds § 8's questions 17 to 23, which Revision 3 had left to later gates.

**Revision 3** ran every row of § 1.3, Revision 2's "Pre-measured" column included, and read the
parts of `eval-core` the draft leaned on and had not opened. It found seven things the draft had
wrong or had not seen, and each changed § 3 or § 4:

- **No loop is endless.** `eval-core` charges every `for` iteration against a budget of 100,000
  per evaluation, and evaluates no `while` and no `do`. `(() => { for (;;) {} })()` threw
  `Iteration budget exhausted` after 24 ms. Revision 2's finding 9, and the design's § 6 item 1,
  had an endless loop. Evaluation time is still unbounded, by another route: a regular expression
  that backtracks ([§ 1.2](#12-findings-that-shape-the-plan) finding 9).
- **`this` reaches the run's scope.** `this.calc` is the run's whole `calc` object, and
  `this.setVisible('a', true)` in a calculation records an effect. Neither names an identifier,
  so every reserved-name check of Revision 2 missed both. `compileRule` rejects `this`
  (finding 15).
- **A null-prototype facts object reads nothing**, in either case mode: every fact is `undefined`,
  with no error. `evaluateRule` refuses the shape (finding 18, § 8 q7).
- **`EvalState.declareConst` is not published API.** Its source marks it `@internal`. Revision 2
  had it as the run-time line if § 8 q6 is declined (finding 7).
- **A Publication status row for an unknown package fails `release-tags.mjs`**; Revision 2 had it
  "not checked". Step 2's probe asserts the message, since a row with no tag fails before the
  change too (finding 5).
- **An output's `is` is one label or a list** in the design's § 2.1. Revision 2's § 3.2 had one
  label.
- **The package needs `acorn-walk`.** Every compile check is a walk of a tree, and `eval-core`
  exports no walker that reports a node's parent (finding 20).

It also adds findings 15 to 24, § 8's questions 13 to 16, and § 4's table, which the `step`
skill reads a plan's state from.

**Revision 2** read the draft's statements about `eval-core` against its source and ran the ones
that shape the design, unpinned. It found that a fact named `calc` shadows an `EvalScope`
namespace (finding 6), that a pushed binding can be reassigned without reaching `set`
(finding 7), that `delete` is not refused and deletes nothing (finding 8), and that a
block-bodied arrow function is one expression (finding 9). It added findings 10 to 14, § 3.2,
§ 3.8 and § 8's questions 6 to 12.

## 0. Rules the plan adds

- **P-1. Where the design leaves a reading open, 0.1.0 ships the stricter one.** A rejection can
  be lifted in a later minor; an acceptance cannot be withdrawn without a breaking release
  ([SR12](../standing-rules.md#sr12)). Each use of this rule is marked **P-1** where it is made,
  so the retrospect can count what was later lifted. *Red*: nothing — held by review.

## 1. Current state

### 1.1 What exists today

- Three published libraries, `eval-core` 0.16.0, `eval-signals` 0.9.0 and `eval-forms` 0.9.0. No
  `modules/eval-rules`, no `scope:rules` tag, no path in `tsconfig.base.json`.
- `eval-forms`' `/signals` entry registers one expression per field property
  (`createExpressionRules`). It has no notion of a rule as a unit; this library is a layer beside
  it, and neither depends on the other.
- `eval-core` exports everything a walk outside Angular DI needs: `parse`, `extractExpression`,
  `compile`, `call`, `EvalState`, `EvalContext`, `fromContext`, `findUnsupportedStatement`,
  `createDependencyTracker`, `EvalHooks`. `eval-forms`' `evaluateRule` is the pattern: one
  `EvalState` per walk around a reused `EvalContext`, with a depth-mark unwind of the scope stack
  in a `finally`.

### 1.2 Findings that shape the plan

Findings 1 to 5 are the draft's, 6 to 14 Revision 2's, 15 to 24 Revision 3's and 25 to 28
Revision 4's. Each names the
row of [§ 1.3](#13-mechanism-questions-measured) it is read from. Findings 3 and 5 have no row:
step 2 measured them, and each says how.

1. **A read-only context is an existing mechanism** (M2). `eval-signals`' signal context
   subclasses `EvalContext` and overrides `set`, which refuses an identifier write, and
   `checkMemberWrite`, which refuses a member write and a mutating built-in unless the walk
   created the target. This library writes the same two overrides on a subclass of its own
   ([SR29](../standing-rules.md#sr29)); it cannot import `eval-signals`' class, since its main
   entry depends on `eval-core` only. Of 72 write forms, the two overrides refused 47, in both
   case modes. What the mechanism does not do: it does not stop a registered function from
   writing, which is the host's own code; it is not asked about a pushed scope's binding
   (finding 7), about `delete` (finding 8), or about `Reflect`'s writers (finding 17); and it
   refuses more than a write to a fact (finding 16).
2. **An `await` is accepted only as the whole expression** (`eval-core` 0.15.0). 0.1.0 has no
   async runner, so `compileRule` rejects any `await`. Finding 10 says how. Phase 16 lifts that for
   a calculation's `value`.
3. **`eval-core` is an Angular library**, and its package peers `@angular/core`. The draft had
   this package peer it too. Its main entry imports nothing from `@angular/core`, and each
   project's lint runs `@nx/dependency-checks`, whose `checkObsoleteDependencies` is on by default
   and reports a declared dependency the source never imports, as `The "…" package is not used by
   "…" project`. **Step 2 measured it**: with the `@angular/core` peer declared, and the source
   importing a type from `eval-core` and nothing from `@angular/core`, lint reported
   `The "@angular/core" package is not used by "eval-rules" project`; without it, lint was green.
   So the peer is dropped, and a consumer already has `@angular/core` as `eval-core`'s own peer.
   The same rule reports `eval-core`'s peer when the source imports nothing from it, and a
   type-only import satisfies it (Revision 6).
4. **A peer range here is bounded above.** Both downstream packages declare
   `>=0.16.0 <0.17.0`, and the workspace lint reads the range against the workspace version
   ([SR42](../standing-rules.md#sr42)). This package's floor is 0.16.2 (§ 3.7).
5. **`release-tags.mjs` names its packages**, read from the script, and run by step 2. Without an
   entry in its `PROJECT` map, a Publication status row for a fourth package fails as "is not a
   package this workspace publishes", and the package's tags are not required to be annotated.
   So a probe row with no tag fails before the map changes and after it, with two messages, and
   step 2's probe asserts the second ([SR18](../standing-rules.md#sr18)). Step 2's run, with a
   scratch row for `@zvenigora/ng-eval-rules` 0.1.0: before the map changed it printed
   `` `@zvenigora/ng-eval-rules` is not a package this workspace publishes ``, and after it
   `@zvenigora/ng-eval-rules 0.1.0 is published, and there is no tag eval-rules@0.1.0`.
   `CONTRIBUTING.md`'s Releasing names the three packages in a table and in its publish commands.
6. **`calc` cannot be an `EvalScope` namespace** (M1). `EvalContext.get` resolves the original
   before the prior scopes, so with the facts `{ calc: { x: 'facts' } }` the expression `calc.x`
   read `'facts'`. A scope pushed with `EvalContext.push` resolves first: over facts named `calc`,
   `twice` and `event`, the run's three bindings answered. So the run pushes **one scope** holding
   `calc`, `event`, the host's functions and the effect recorders, and pops it in a `finally` to a
   depth mark. What a pushed scope does that a namespace does not: a read hook flags each of its
   reads `scoped`, so `createDependencyTracker` leaves them out of `dependencies` (M6). That is
   the wanted result: the trace's "facts read" then holds facts only.
7. **A pushed binding is not behind `set`** (M2). An identifier write goes to the innermost scope
   that binds the name, through `setInScope`, and reaches `set` only when no scope binds it. So
   `calc = 5`, `event = 1`, `twice = 5` and `setVisible = twice` all landed, with the overrides in
   place, and the fields after them read the new value. All four targets are identifiers, which a
   tree shows without evaluating it, so the first line is `compileRule`: an assignment to a
   reserved name is always visible to it (finding 12), and one to a function's name is visible
   when the names are declared at compile time (§ 8 q6). q6 is decided that way (§ 2), so that
   is the whole mechanism, and no run-time line is written, since no row at `evaluateRule` could
   reach one ([SR21](../standing-rules.md#sr21)). Had it been declined, the function names would
   be unknown until a run, and `EvalState.declareConst(scope, key)` is the only line found: declared on each walk's
   state for each key of the pushed scope, all four writes threw
   `Assignment to constant variable`, in both case modes. But `eval-core` marks `declareConst`
   `@internal`, "Not part of the published API", so a published package would rest on a method
   `eval-core` has not promised. A frozen scope object is not a mechanism either way: under
   `caseInsensitive`, `push` copies the object into a `Registry`, and the write lands on the
   copy.
8. **`delete` is not refused, and deletes nothing** (M2). The unary visitor evaluates the operand
   and gives `undefined` for `delete`: `delete obj.k`, `delete fact` and `delete calc.x` each left
   their target as it was. The contract is therefore "the facts are unchanged", not "the write is
   refused" ([SR44](../standing-rules.md#sr44)).
9. **One expression can hold statements, and no loop in it is endless** (M3). `extractExpression`
   separates one expression from several statements and from an empty text. It does not see inside
   an arrow function: `(() => { for (;;) {} })()` is one `CallExpression`, and
   `findUnsupportedStatement` reports nothing in it. But `eval-core` bounds what it evaluates:
   every `for` iteration is charged against 100,000 per outermost walk, shared by an arrow
   function called many times in that walk, and `while`, `do` and `return` are not evaluated at
   all. A block-bodied arrow function therefore gives the value of its last statement, and can
   return nothing early. With statements off, `compileRule` still rejects a statement below the
   root (P-1): the design has "a single expression", and the form adds only a `let` and a `for`.
   **What bounds a field, then**: the iteration budget, once per field, since a field is one
   walk; and the call stack, since `(f => f(f))(f => f(f))` threw a `RangeError`. **What does
   not**: `/^(a+)+$/.test(big)` over a 26-character fact took between 165 ms and 1,548 ms (step 1's
   run: 193 ms and 1,386 ms), and
   `big.match("^(a+)+$")` did the same with no regular expression literal in the text, so
   `compileRule` cannot reject the form. (An unpinned run on 31 characters took 50 s.)
   `"a".repeat(50000000)` allocated at once. The README states that evaluation time and memory
   are not bounded, and the register has the entry, [A62](../backlog.md#a62).
10. **`await` under the default parser options is a parse error** (M9), `Unexpected token`, the
    message any malformed text gets ([SR18](../standing-rules.md#sr18): a message two layers share
    is a gap). And an async arrow function parses under the defaults: `(async () => await f())()`
    is one expression, whose value is a promise. So `compileRule` parses with
    `allowAwaitOutsideFunction` and rejects, by a walk of the tree and with a message of its own,
    an `AwaitExpression`, an async function, and an `import(…)`, which parses as one expression
    and can only fail at run time. `(async () => 1)()` evaluated to `1`, not to a promise, so the
    `async` keyword is the test, not the value. A promise a host function returns is not visible
    to a tree: § 8 q14.
11. **A name can be writable and unreadable** (M10). `eval-core`'s guard refuses the read
    `calc.toString`, and `calc.constructor`, `calc.valueOf`, `calc.hasOwnProperty`,
    `calc.isPrototypeOf`, `calc.__proto__`, `calc.prototype` and `calc.__defineGetter__`; its
    identifier guard refuses a function registered as `toString` or `constructor`; and its call
    sandbox refuses a call of one registered as `fetch`, `eval`, `Function`, `setTimeout` or
    `require`, by name. No list is exported. `compileRule` therefore asks `eval-core`: for each
    calculation name it evaluates `calc.<name>` once over a throwaway object, and for each declared
    function name `<name>()` over a no-op, and reports `eval-core`'s own message as the problem.
    That reuses the guard instead of copying its list ([SR29](../standing-rules.md#sr29)), and
    follows the installed `eval-core` when its list grows. Fifty read probes, parse included,
    took about 1 ms. **What the probe does not see**: the sandbox also reads a function's source
    text. A host implementation whose text holds `globalThis`, `eval (` or `.__proto__` was
    refused, as `Function call blocked for security reasons: <name>`; the source lists three more
    patterns, not run here. The no-op passes, so this surfaces as a failed run (§ 8 q13). The engine's own writes are outside the guard: `calc` and
    the result's `labels` are null-prototype objects, so a name such as `__proto__` could not set
    a prototype even if a check missed it.
12. **Not every read of `calc` is `calc.<name>`** (M5). `calc?.x` is a `ChainExpression`,
    `calc[name]` is a computed member, and `calc` alone is a value: `(c => c.x)(calc)` reads a
    variable no check of the tree can name. So the never-assigned check holds only if `calc` has
    one allowed use, the object of a non-computed member read, `calc.name` or `calc?.name`. Every
    other use of the identifier is a compile error: a computed member, a bare value, the object of
    an assigned, updated or deleted member, an assignment target, an arrow function's parameter of
    that name, and with statements on a declaration of it. Of 40 forms, the prototype of the rule
    rejected 18, and accepted `obj.calc`, `({ calc: 1 })` and `calc:x`, which do not name the
    identifier. The same rule closes finding 7 for `calc` at compile time. It does not close
    finding 15, and `calc:x` is rejected by a rule of its own (finding 28).
13. **An unknown name reads `undefined`** (M5, M6). `missing + 1` is `NaN`, with no error, and in
    the case-sensitive mode `Calc.x` is `undefined`, since `Calc` is only an unknown fact. So is
    `calc:x` under `colonIdentifiers`: one identifier, a fact nobody has. A call of an unknown
    function throws `Cannot call undefined or null function`. A mistyped fact is silent by
    `eval-core`'s design; the README states it as a limit.
14. **An effect function is a value** (M4). A nested call records the inner effect first, since a
    call's arguments are evaluated before its callee; `a(…) && b(…)` records both only when the
    recorder returns a truthy value; `setVisible.call(null, 'a')` records; and
    `[1, 2].map(setValue)` records one effect per element, each with `map`'s three arguments, the
    array among them. The design's § 1 has "one effect item per call". § 3.4 takes that literally
    (P-1), which needs the effect names at compile time ([§ 8](#8-questions-all-decided) q6). Of 18 forms
    of an item, the prototype of the rule accepted four: a plain call, the same in parentheses,
    and two whose arguments call a host function. Under `caseInsensitive` it accepted a fifth,
    `SetValue("x")`, which is the declared `setValue` there.
15. **`this` reaches the run's scope** (M12). `eval-core` reads `this.k` through
    `EvalContext.get`, whose first step is the scope stack. So `this.calc` evaluated to the run's
    whole `calc` object, `this["calc"].x` read a calculation by a computed key, and
    `this.setVisible("a", true)` recorded an effect, as did `this["setVisible"]("a", true)`. None
    names the identifier `calc` or `setVisible`, so findings 12 and 14's rules accept all four,
    in any field. `this.fact` equals `fact`, and is not reported as a fact read (finding 19).
    `this.calc = 5` and `this.fact = 2` are refused by `checkMemberWrite`; a bare `this` is
    refused by `eval-core`. `compileRule` rejects a `this` anywhere (P-1): it adds nothing a rule
    cannot write without it.
16. **A copy a built-in makes is not the walk's** (M2). `checkMemberWrite`'s
    `createdByEvaluation` is true for an array or object literal of the expression, and for a
    spread into one. It is false for what `slice`, `concat`, `map`, `filter` or `JSON.parse`
    returns. So `list.slice().sort()` was refused, and `[...list].sort()` was not. The same holds
    for a `calc` value: an array one field created is not the next field's, so a later field's
    `calc.made.push(9)` and `calc.made.slice().sort()` were both refused. That is what makes a
    `calc` value replaceable and not mutable (§ 3.5), and it is a limit the README states, with
    the two forms that work: a spread into a literal, and the copying methods, of which
    `toSorted`, `toReversed`, `with` and `toSpliced` each ran.
17. **`Reflect`'s writers are not asked about** (M2). With `Reflect` among the facts,
    `Reflect.set(obj, "k", 9)` wrote the fact, with the overrides in place, while
    `Object.assign(obj, …)`, `Object.defineProperty` and `Object.freeze` were refused. That is a
    recorded bound of `eval-core`'s policy ([C4](../backlog-retired.md#c4)): no expression reaches
    `Reflect` unless the host supplies it. A function the host supplies is the host's (§ 3.5), so
    this is a README sentence and not a row to close.
18. **Not every object is read as facts** (M1). `eval-core` reads a context that is an instance
    of this realm's `Object` ([A58](../backlog.md#a58)). A null-prototype facts object read
    `undefined` for the key it holds, in both case modes, with no error. A class instance read
    its own field and a getter of its prototype; under `caseInsensitive` the getter read
    `undefined`, since the copy into a `Registry` holds own enumerable properties only
    ([A57](../backlog.md#a57)), and it called an own getter once, before any field ran.
    `evaluateRule` therefore says which shape it takes, and refuses the rest with a message
    (§ 8 q7). Finding 26 measures the check that does it.
19. **What the dependency tracker calls a read** (M6). For `customer.address.city` it reports
    three paths: `customer`, `customer.address` and `customer.address.city`. A computed member
    reports its object only: `customer["tier"]` gave `customer`. An unknown name is reported:
    `missing + 1` gave `missing`. A function-valued member is left out, a pushed binding is left
    out (finding 6), and a read through `this` is left out. Under `caseInsensitive` a path is
    spelled as the rule wrote it, `CUSTOMER.TIER`, not as the facts hold it; `eval-signals`
    respells with a helper it does not export. One `EvalHooks` and one tracker served every field
    of a run, reset before each. § 3.6 publishes the set under a name that claims no more than
    this.
20. **The compile checks need a walker `eval-core` does not export.** Findings 9, 10, 12, 14 and
    15 each read a tree. `eval-core` exports `extract`, which finds nodes of one type, and
    `findUnsupportedStatement`; neither reports a node's parent, which finding 12's rule needs.
    `eval-forms` peers `acorn-walk ^8.3.0` for the same purpose, and types a tree as
    `ReturnType<typeof parse>` so as not to import `acorn`. This package does both. Two facts
    about `acorn-walk`'s `ancestor` that the prototype met: it does not descend into a
    non-computed member's property or a non-computed property's key, which is why `obj.calc` is
    not a use of `calc`; and it reports a binding under the type `VariablePattern` while the
    node's own `type` stays `Identifier`, so the two visitors differ by which was called, not by
    `node.type`.
21. **`caseInsensitive` has to be passed three times** (M8): to the context, for a fact read by a
    case variant; to `push`, for `CALC.x`; and to each field's state, for `calc.X` and
    `obj.INNER`. Each alone answered only its own rows. Building the context then copies the
    facts: 2.1 µs over 10 facts and 60.6 µs over 1,000, per run, against at most 0.1 µs without
    the option. Those are single runs, figures for § 8 q3 and not timings under
    [SR28](../standing-rules.md#sr28).
22. **`eval-core` pops its own scopes; the unwind is for the host** (M7). After each of seven
    fields that threw, in an arrow function, a nested one, a `let` and a `for` among them, the
    scope stack was at its starting depth with no unwind by the caller. What strands a scope is a host
    function: a bare call's `this` is a view of the context that forwards `push` and `pop`, and a
    host function that called `this.push({ a: 'stranded' })` left the depth at 2, so the next
    field read `a` from the stranded scope. The depth-mark unwind after each field removes it,
    and that row is its witness.
23. **`eval-core` records its own trace on every state**, up to 10,000 values, whether or not
    anything reads it: that is its README's statement, and no row here measures it. A state per
    field makes that per field. This library reads it only under `debug` (§ 3.6), so it sets
    `maxTraceItems: 0` on a field's state otherwise; whether that saves anything is step 5's arm. The other options a caller could want forwarded,
    `maxIterations` among them, are § 8 q15.
24. **Counting parses has a mechanism already** (M11). `eval-forms`'
    `rules.invocation-count.spec.ts` counts calls of `eval-core`'s `parse` and `compile` with a
    delegating `jest.mock` of the barrel. It notes the two constraints: the counter object is
    declared before the mocks under a name starting `mock`, and `jest.mock` hoists to file scope,
    so the counting rows need a spec file of their own.
25. **No published package of this workspace loads in plain Node as installed** (M14). With the
    three packages installed from the registry, an import of `@zvenigora/ng-eval-core` threw
    `The injectable 'ParserService' needs to be compiled using the JIT compiler, but
    '@angular/compiler' is not available`, and so did the two packages that import it;
    `@angular/forms` threw the same for its own `PlatformLocation`. The bundles are partially
    compiled, for an Angular build to finish. With `@angular/compiler` imported first, every entry
    point loaded: the injector-free functions this library is planned on evaluated an expression,
    a `let` with a `for`, and a colon-joined name; `EvalService`, `createEvalSignal`,
    `bindFieldProperties` and `createExpressionRules` ran over an environment injector built with
    no platform, which needs a token that is not public API. Two timers of the injector's services
    kept the process alive until `injector.destroy()`; the injector-free rows left none. No README
    of the three promises Node. So this package's README says an Angular build is required, and
    promises nothing about Node (§ 8 q23); what a Node host needs is [A63](../backlog.md#a63).
26. **The facts check, measured** (M13). `Object.getPrototypeOf(facts) === Object.prototype`, on a
    non-null object, admitted six of 19 shapes: a literal, what `JSON.parse` and `structuredClone`
    return, a frozen object, a `Proxy` over a plain object, and an object with an own getter. It
    refused the rest. Of those, `eval-core` reads nothing from a null-prototype object, an object
    of another realm, an array, a `Map`, a `Date` or a function, so the refusal loses nothing; and
    it reads a class instance, a `Registry` and `Object.create({ a: 1 })`, which is what the
    refusal costs today and a later minor can admit. An `EvalContext` passed as the facts read
    `undefined`, since this library wraps the facts in a context of its own.
    *A note added after the plan closed ([A72](../backlog-retired.md#a72)):* for an array, a
    `Map`, a `Date` and a function, "reads nothing" is false. Measured on `eval-core` 0.16.2, it
    reads an array's and a function's own keys and `length`, a `Map`'s `size`, and inherited
    members such as an array's `map` and a `Date`'s `getTime`, so refusing them costs those reads,
    as it costs a class instance's. The refusals stand, and `checkFacts`' comment gives this
    reason. The finding keeps its text.
27. **`instanceof Promise` is not "is a promise"** (M13). It is true for a promise, an async
    function's result and a subclass, and false for a thenable, for a function with a `then`, and
    for a promise of another realm. § 8 q14's rule therefore fails a run for the first three and
    lets the others through as values. The README states the rule by the test it runs
    ([SR45](../standing-rules.md#sr45)), and step 4 pins a thenable with a contrast row
    ([SR44](../standing-rules.md#sr44)).
28. **The reserved first segment, measured** (M13). Over 29 texts under `colonIdentifiers`, the
    rule of § 8 q16 flagged 16 identifiers, a binding, an assignment target, a call and a template
    literal's among them, and none of `order:calc`, `order:calc:x`, `Calc:x`, `calcs:x` or
    `obj.calc:x`. Two texts never reach it: `({ calc:x })` and `flag ? calc:x : 2` are parse
    errors of `eval-core`'s, each with a message that says what to write. With the option off,
    `calc:discount` parses, as a labelled statement, so it is "not one expression" and not a parse
    error. **What the rule costs**: `event:name`, `error:message`, `run:x` and `labels:x` are
    refused with `calc:x`, so a host whose facts are named under one of the five prefixes cannot
    write them (§ 7). **The first host's names are not among them.** The maintainer's earlier
    engine names a fact by an identifier and an index, `Q1:1` or `Q2:12`, the form Phase 9 was
    built for, and no expression of it holds `calc:`, `labels:`, `run:`, `error:` or `event:`.
    Eight texts in that form were flagged nowhere, and each gave its value over facts keyed
    `Q1:1`, `Q2:12`, `VP14:0` and `Q1:01`, beside `calc.x` and a host function. Two things such a
    rule meets are `eval-core`'s, documented in its README, and are not this library's to change:
    in a conditional's consequent a colon-joined name needs parentheses, `flag ? (Q1:1) : Q2:12`;
    and a segment is text, so `Q1:01` and `Q1:1` are two facts.

### 1.3 Mechanism questions, measured

Each row is answered by a script under `D:\repo.2026\ng-eval-base\eval-rules-prototype\`, run
against the `eval-core` 0.16.0 bundle in the repository's `dist/`, built 2026-11-08, SHA-256
`71936AEB…7F051264`, on Node 26.4.0. Which tree built that bundle was not checked, which is why
step 1 runs the scripts again. Each script runs both case modes, with a mode check: a key read by
a case variant ([SR19](../standing-rules.md#sr19)). The bundle is partially compiled, so a script loads
`@angular/compiler` before it, by a path into the repository's `node_modules`: a bare specifier
resolves against the script's own folder. The folder's `SHA256SUMS.txt` has 21 lines. M14 is the
exception to the bundle: it runs on the three packages as the npm registry serves them,
installed under `node-consumer/` by a pinned `package-lock.json`, with `@angular/core`,
`@angular/forms` and `@angular/compiler` 22.2.6.

| Script | SHA-256 | Result | SHA-256 |
| :--- | :--- | :--- | :--- |
| `scripts/lib.mjs` | `614C50E6…5B6CD18F` | — | — |
| `scripts/m1-binding.mjs` | `99242766…676D58A0` | `results/m1-binding.txt` | `995D8B5B…8694B8F7` |
| `scripts/m2-writes.mjs` | `E9378B92…A1B938DD` | `results/m2-writes.txt` | `5EE492E1…EF228051` |
| `scripts/m3-statements.mjs` | `5486F82D…58161F3E` | `results/m3-statements.txt` | `32B1FF3B…AA7038F6` |
| `scripts/m4-recorders.mjs` | `4E0C1494…672153AA` | `results/m4-recorders.txt` | `A33E54B0…8416F8E5` |
| `scripts/m6-deps.mjs` | `3DD117DE…B95BBC3C` | `results/m6-deps.txt` | `C7E5913A…FB8346AB` |
| `scripts/m9-await-names-this.mjs` | `D4DF2167…A99DB7C5` | `results/m9-await-names-this.txt` | `E560F5BB…48339A8E` |
| `scripts/m13-shape-and-colon.mjs` | `0BA89810…88ED93EE` | `results/m13-shape-and-colon.txt` | `B8E8C068…68E18BC6` |
| `node-consumer/node-load.mjs`, arm `none` | `36166AEC…BDE38ACF` | `results/node-load-none.txt` | `6FC4773E…9DD801F0` |
| `node-consumer/node-load.mjs`, arm `compiler` | the same | `results/node-load-compiler.txt` | `9A6AAC43…60D921A5` |
| `node-consumer/package-lock.json` | `2CDF2D5A…C085C2C8` | — | — |

`lib.mjs` is a prototype of § 3.5's run: a subclass of `EvalContext` with the two overrides, the
facts as its original, one pushed scope, and one state per field with the depth-mark unwind. A
script that prints a time ran once in one process. Such a figure answers a design question; it
is not a timing under [SR28](../standing-rules.md#sr28), and none is published.

| # | Question | Answer | Script |
| :--- | :--- | :--- | :--- |
| M1 | How is `calc.x` bound so that a fact cannot shadow it, with an unassigned name reading `undefined`? | A namespace scope is shadowed by a fact named `calc`. A pushed scope is not, and `calc.missing` is `undefined`. A value the library writes into `calc` between two fields is read by the second. Under `caseInsensitive` the pushed scope is a `Registry` copy holding the same null-prototype `calc`. Findings 6 and 18 | `m1-binding` |
| M2 | Which writes are refused, and what do the others do? | Of 72 forms, in each mode: 47 refused by the two overrides; 5 by `eval-core` itself, four destructuring assignments and `Array.prototype.push.call`; 20 not refused. Of the 20: three `delete`s change nothing; five land on a binding of the run's scope; `Reflect.set` writes a fact; seven write a value the walk created or an arrow function's own parameter; four are copying methods, which write nothing. In the three refused rows whose right side is a call, the call ran before the refusal ([SR46](../standing-rules.md#sr46)). Findings 1, 7, 8, 16 and 17 | `m2-writes` |
| M3 | Can a field be told apart as one expression, is that enough with statements off, and what bounds a field? | `extractExpression` gives the expression for `a + 1` and nothing for `a; b`, `let x = 1; x`, an empty text and `{ a: 1 }`. A block-bodied arrow function is one expression, and a walk of its tree finds the `BlockStatement`. The iteration budget, the call stack, and the two forms neither bounds: finding 9 | `m3-statements` |
| M4 | In what order do calls record, and what else can an expression do with a recorder? | Finding 14. With a recorder that returns `undefined`, `a(…) && b(…)` records `a` only | `m4-recorders` |
| M5 | Which forms read `calc`? | Finding 12, 40 forms. `CALC.x` and `Calc.x` read the run's value under `caseInsensitive` and an unknown fact without it | `m4-recorders` |
| M6 | Does `createDependencyTracker` report the facts one field read, and only those? | `order:total > 100 && customer.tier == "gold" && calc.x > 1 && twice(fact)` gave `order:total`, `customer`, `customer.tier`, `fact`: no `calc`, no `twice`. What else it reports and leaves out: finding 19. With no hooks on the state, nothing is collected and the value is the same | `m6-deps` |
| M7 | Does the scope stack return to its starting depth after a field that throws? | Yes, by `eval-core`'s own `finally` blocks, in seven throwing forms. A host function's `this.push` is what strands a scope: finding 22 | `m6-deps`, `m9-await-names-this` |
| M8 | Do `colonIdentifiers` and `caseInsensitive` reach the parse, the walk and the pushed scope as this library passes them? | `order:total + 1` is not one expression without `colonIdentifiers`, and a `BinaryExpression` over one identifier with it. `caseInsensitive`, leg by leg, and what the copy costs: finding 21 | `m6-deps` |
| M9 | What does an `await` do at compile time? | Finding 10. With `allowAwaitOutsideFunction`, `for await` parses and `findUnsupportedStatement` names its `ForOfStatement`; a fact named `await` no longer parses | `m9-await-names-this` |
| M10 | Which names can a rule or a host not use? | Finding 11. A function bound as `calc`, `event`, `labels`, `run` or `error` is callable, so a declaration under a reserved name has to be a compile error of this library's own. `FETCH()` calls a function bound as `FETCH`: the sandbox reads the name as written | `m9-await-names-this` |
| M11 | Can a spec count calls of `eval-core`'s `parse`? | Yes, by a mechanism the repository has: finding 24. No script | — |
| M12 | What does `this` reach? | Finding 15. A read of `this.original`, `this.scopes` or `this.push` is `undefined`, so an expression reaches the scope's bindings and the facts through `this`, and nothing else of the context | `m9-await-names-this` |
| M13 | Which facts does § 8 q7's check admit, what does `instanceof Promise` call a promise, and which texts does § 8 q16's rule flag? | Findings 26, 27 and 28: six of 19 shapes admitted; three of seven values; 16 identifiers over 29 texts, and none over eight in the maintainer's `Q1:1` form, each of which gave its fact's value. Case-sensitive only, since 0.1.0 has no other mode | `m13-shape-and-colon` |
| M14 | Do the three published packages load and evaluate in plain Node? | Finding 25. Arm `none`: the five entry points of the three packages, and `@angular/forms`, threw at import. Arm `compiler`: all loaded, and every row gave its value | `node-load`, two arms |

What step 1 owed: the hashes checked with `sha256sum -c`; and each script run again on the
bundle the step's gate builds, with any row that differs written here as a plan correction
([SR4](../standing-rules.md#sr4)). M14 is not re-run on that bundle: its claim is about the
packages a consumer installs. No script measures finding 3 or finding 5, which are step 2's.

**Step 1's run**, 2026-11-18, in the reviewing chat's sandbox: Linux, Node 26.4.0, npm 12.2.3, a
fresh clone of 51791c9. `sha256sum -c SHA256SUMS.txt` printed `OK` for all 21 lines. The gate's
build wrote `dist/modules/eval-core/fesm2022/zvenigora-ng-eval-core.mjs` with SHA-256
`71936aebff5ac843415f884bc04d274d9b98ed46eb7477b76fda04287f051264`, the hash above, so the bundle
Revision 3 measured is the one 51791c9 builds, and the question of which tree built it is closed.
Each of the seven scripts ran once on it with `REPO` set to the clone, and each exited 0. Four
result files are identical to the pinned ones: `m1-binding`, `m2-writes`, `m4-recorders` and
`m13-shape-and-colon`. In the other three, every line that differs is a time the script prints:
17 lines of `m3-statements`, whose regular expression took 193 ms and 1,386 ms against Revision 3's
165 ms and 1,548 ms; two of `m6-deps`, the per-run copy under `caseInsensitive`; and two of
`m9-await-names-this`, the probe cost. With each time replaced by a placeholder, all seven files
are identical to the pinned ones, and no row of the table above changes. The seven result files and the comparison are pinned in
`ng-eval-12.1-measurements.zip`, whose SHA-256 is in step 1's commit body
([SR47](../standing-rules.md#sr47)), since a pack that holds this text cannot be hashed in it.

## 2. Decisions — recorded, not reopened

From the design sessions, by question. The "Default" rows of the questionnaire were agreed in
blocks; § 8 q4 lists the ones this phase depends on, and its decision confirms them.

| Decision | Q |
| :--- | :--- |
| A rule is a fixed pipeline: `calculations → decisions → outputs`, with `filter`, `triggers`, `onInit`, `onError` | Q1, Q21, Q30, Q47, Q59 |
| Calculations are guarded assignments in order; the first creates the variable; read as `calc.name` | Q7, Q33, Q34 |
| Decisions are flat, first match wins, values are constant labels; `strict` per rule and per decision | Q8, Q26, Q28 |
| Outputs match one decision's labels and hold effect items, evaluated in array order | Q32 |
| Effects are recorded, never performed, by evaluation; the context is read-only outside `calc.` | Q43, Q47 |
| Every expression field is a plain expression; statements by a compile option, off by default | Q35, Q60 |
| A filter is `{ match?, when? }`; a pattern is a subset match with arrays as any-of | Q36, and the unnumbered filter row |
| Labels are read by nothing inside a rule | Q10, Q51 |
| `compileRule` returns every problem at once, each with a path (a `match` at most 101, by the first of its two bounds, § 8 q17 as amended); evaluation never parses | Q11 |
| JSON is canonical; `defineRule` is a typed helper | Q4 |
| Tests are stored beside the rule and never commit | Q18 |
| The cache is keyed by id, reused for the same text or version, bounded at 500 | Q55 |
| Plain functions, no Angular DI; `modules/eval-rules`; from 0.1.0 | Q39 |

Q60 set an endless loop under `statements: true` aside, "not guarded for now". Finding 9 answers
it without a decision: `eval-core` guards it.

From this plan's § 8, decided by the maintainer on 2026-11-12. Each is as its question
recommended, except q2: its question argued for leaving both fields out, and the decision keeps
them. q1, q4 and q5 had no recommendation to follow; each confirms what the plan already did.

| Decision | § 8 |
| :--- | :--- |
| One phase per release: Phases 13 to 16, each with a plan of its own when it starts | q1 |
| `triggers` and `onError` are in the 0.1.0 format, validated and parsed, and run by nothing until Phase 13. So 0.1.0 publishes `onError`'s compile rules, and § 3.4 keeps them strict | q2 |
| No `caseInsensitive` in 0.1.0. Every name is compared as written, and the option is a register entry | q3 |
| The Default rows this phase depends on stand: Q18, Q19, Q20 as revised by Q55, Q26, Q39, Q43, Q47 and Q48 | q4 |
| Q48's step list is internal. 0.1.0 builds no step-kind registry and keeps the compiled form free of the section names | q5 |
| `CompileRuleOptions` declares the names, `functions: string[]` and `effects: Record<string, {}>`. `evaluateRule` takes the implementations, and throws for a declared function that is missing and for one given with no declaration. The recorders are this library's | q6 |
| A filter's `match` is matched against the facts, and there is no `context` input. `facts` is an object whose prototype is `Object.prototype`; any other is refused with a message | q7 |
| A recorder returns `undefined` | q8 |
| A recorded argument is the value the expression produced, by reference | q9 |
| `RuleStatus` is documented as an open union. A timeout folds into `'failed'` unless Phase 16 finds a reason not to | q10 |
| A rule's `id` is any non-empty string. A decision's `name` is an identifier | q11 |
| A host function is bound as the host gave it, with no closure of this library's around it. `eval-core`'s refusal of a call by the function's source text stands, and the README states it as a limit with the message a host sees | q13 |
| A field whose value is an instance of `Promise` fails the run, with a message that names the field. An effect's argument may be one | q14 |
| A caller sets `colonIdentifiers` and no other `eval-core` option. A field runs under the default iteration budget | q15 |
| Under `colonIdentifiers`, an identifier whose first colon-joined segment is a reserved name is a compile error | q16 |

Decided the same day, after the table above. Two rest on a reading of the maintainer's words,
and say so; the maintainer confirmed both at step 1's gate.

| Decision | § 8 |
| :--- | :--- |
| `colonIdentifiers` is an option, off by default, as in `eval-core` and both siblings. The maintainer's earlier rule engine writes colon-joined names in every expression, so its host turns the option on | q12 |
| `compileRule` does not throw for a rule with problems: it returns a value that holds every problem, a `match` at most 101, by the first of its two bounds (amended) | q17 |
| A `RuleProblem` carries a stable `code` beside its `path` and `message` | q18 |
| A rule may carry `description`, a string, and `meta`, any JSON value; both are ignored. Every other unknown field stays a problem | q19 |
| `statements` applies to the expressions of a filter, a calculation and a decision. An effect item is one call of a declared effect in both settings: an effect is the rule's handler for an output | q20 |
| `compileRule` throws for an option it does not define, `caseInsensitive` among them. `caseInsensitive` is to be supported in a later minor, which is additive | q21, with q3 |
| A test is stored apart from its rule and holds the inputs and the expectations, and no function. `runRuleTest` takes the host's implementations as an argument of its own. The second sentence is this plan's reading of "rule tests are separated to test the rules providing the expectations" | q22 |
| 0.1.0 requires an Angular build and promises nothing about plain Node. The maintainer's rule was "if the other libraries work in Node, promise it; otherwise no". They do not as installed, and do with one import no README of theirs documents (finding 25); this plan reads that as "otherwise" (P-1) | q23 |

## 3. Design of 0.1.0

A paragraph that cites a question of § 8 cites a decision, recorded in § 2.

### 3.1 In scope

- The rule format, as TypeScript types and as JSON: [§ 3.2](#32-the-formats-fields).
- `compileRule(rule, options?)`: validation and one parse per field. It returns the compiled rule
  or every problem, a `match` at most 101, by the first of its two bounds, and does not throw for
  a rule (§ 8 q17 as amended).
- `evaluateRule(compiled, input)`: filter, calculations, decisions, outputs. Returns a result.
- `evaluateInit(compiled, input)`: the `onInit` items. Returns a result.
- The result: `calc`, `labels`, `effects`, `status`, `error`, `trace`.
- `runRuleTest(compiled, test, functions?)` (§ 8 q22), and `RuleRegistry`.
- `defineRule`.

### 3.2 The format's fields

`compileRule` rejects an unknown field, so this table is the published format. It is the design's
[§ 2.1](design-session.md#21-a-rule) and [§ 2.9](design-session.md#29-one-rule-in-the-format-proposal),
field by field. "Compiled only" is validated, parsed, and run by nothing in 0.1.0 (§ 8 q2).

| Field | Type | In 0.1.0 |
| :--- | :--- | :--- |
| `id` | A non-empty string | Required. Any text: it need not be an identifier (§ 8 q11) |
| `name` | A string | Carried, not read |
| `description` | A string | Carried, not read (§ 8 q19) |
| `meta` | Any JSON value | Carried, not read: the host's own data about the rule (§ 8 q19) |
| `active` | A boolean, default `true` | Run |
| `strict` | A boolean, default `false` | Run |
| `statements` | A boolean, overriding the compile option | Run, for the expressions of a filter, a calculation and a decision; never for an effect item (§ 8 q20) |
| `debug` | A boolean, default `false` | Run: the trace's expression-level detail |
| `triggers` | `{ event, match? }[]` | Compiled only |
| `filter` | `{ match?, when? }` | Run |
| `onInit` | Effect items | Run by `evaluateInit` |
| `calculations` | `{ name, when?, value }[]` | Run |
| `decisions` | `{ name, strict?, cases: { if?, value }[] }[]` | Run |
| `outputs` | `{ on: { decision, is }, items }[]` | Run |
| `onError` | Effect items | Compiled only |

Not in the format: the design's `log` flag, which has no logger to address until Phase 13 and is
added with it (P-1), and a `version`, which the caller gives the registry beside the rule.

A calculation's and a decision's `name` is an identifier, `[A-Za-z_$][A-Za-z0-9_$]*`, with no
colon, so that `calc.<name>` parses under either parser. A case's `value` is a label: a string, a
number or a boolean. An output's `is` is one label or a non-empty array of labels, and matches
when the decision's label is `===` to one of them.

### 3.3 Out of scope, and where it goes

| Not in 0.1.0 | Goes to |
| :--- | :--- |
| The engine: rule sets, `emit`, the queue, the loop guard, the sink, batch commit, `init()`, `load()`, conflict keys, the `onError` callback, the logger | Phase 13 |
| Acting on `triggers` and `onError` | Phase 13 |
| `sequence`, `branch`, the `kind` registry, `run` exports, reading `labels.<ruleId>.<decision>`, async commit | Phase 14 |
| The `/signals` entry point | Phase 15 |
| `await` in a calculation; the async runner | Phase 16 |
| The `onStep` debugger | The first phase that needs it |
| A converter from an earlier format; `parallel`, `fanOut`; a rule as a `computed`; timer and route sources; a bound on evaluation time and memory (finding 9); `caseInsensitive`, which the maintainer wants in a later minor (§ 8 q3, q21); facts that are a class instance or a `Registry` (§ 8 q7); `maxIterations` as an option (§ 8 q15); running outside an Angular build (§ 8 q23) | The register ([SR5](../standing-rules.md#sr5)), opened by step 1: [E7](../backlog.md#e7) the converter, `parallel` and `fanOut`, the `computed` and the sources; [A62](../backlog.md#a62) the bound; [E8](../backlog.md#e8) `caseInsensitive`, the wider facts and `maxIterations`; [A63](../backlog.md#a63) plain Node |

### 3.4 What `compileRule` rejects

Each is a `RuleProblem`: a `code`, stable from 0.1.0 and documented as an open list, so that a
host tells problems apart without matching text (§ 8 q18); a path such as
`decisions[0].cases[1].if`; and a message. All are returned together, in a value: `compileRule`
gives the compiled rule or the problems, and throws for neither (§ 8 q17). Every rejection here
runs before any evaluation, so none of them stands in a write's path
([SR46](../standing-rules.md#sr46)); the run-time refusals are § 3.5's.

**What `compileRule` throws for** is the caller's own code, not the rule: an option it does not
define (§ 8 q21). The message names the option, and for `caseInsensitive` says that this release
compares every name as written. A sibling library's caller who passes the option out of habit
would otherwise have it ignored, and a rule that reads `Order.Total` over `order.total` would
give `undefined` with no error. It also throws for an option of the wrong type, and for a key in
an effect's declaration, which this release does not define (Revision 7, P-1).

- A structural error: a missing `id`, a section that is not an array, a field § 3.2 does not list,
  a `description` that is not a string, a name that is not an identifier.
- An expression that does not parse, an empty one, and one nested too deeply for the checks'
  call stack, which is a `parse-error` as the parser's own overflow is (the step 3 follow-up).
- A `match` holding a value no pattern holds (`NaN`, an infinity, which JSON writes as `1e999`, or
  what JSON cannot write), or a cycle; one that nests more than 64 arrays and objects, itself the
  first, or holds more than 100,000 values, counting itself and a value once on each path to it
  (the step 3 follow-up, P-1). A `match`'s walk stops at the first of two bounds: at its 101st
  problem it gives its first 100 and one saying there are more (the third follow-up, amending § 8
  q17); past 100,000 values, the size problem alone.
- With statements off, a field that is not one expression, and a statement anywhere below it
  (finding 9, P-1). With statements on, a statement `eval-core` does not evaluate, anywhere, with
  its message (Revision 7, P-1).
- An `await`, an async function and an `import(…)`, anywhere (finding 10).
- **A `this`, anywhere** (finding 15, P-1).
- **The reserved names**, each compared as written, since 0.1.0 has no `caseInsensitive`
  (§ 8 q3):
  - `calc`, in any position but the object of a non-computed member read (finding 12);
  - `labels` and `run`, in any position: nothing reads either until Phase 14 (P-1);
  - `error`, outside an `onError` item, and inside one as a binding, an assignment target or the
    operand of a `delete` (Revision 7, P-1);
  - `event`, as a binding, an assignment target or the operand of a `delete` (the last P-1, by
    the step 3 follow-up: `delete` deletes nothing, finding 8, and the message says "deleted");
  - under `colonIdentifiers`, any of the five as the first segment of a colon-joined identifier,
    in any position: `calc:discount` is one identifier, an unknown fact, where `calc.discount`
    was meant (finding 13, § 8 q16, P-1). The parser gives the joined text as the identifier's
    name (M8), so the check reads the text before the first colon.
- A read of `calc.<name>` that no calculation assigns, or one in a field that comes before every
  assignment of that name. The order is `filter`, `onInit`, `calculations`, `decisions`,
  `outputs`, so a filter and an `onInit` item read no `calc.` name at all. In an `onError` item a
  `calc.` read is rejected too (P-1): which calculations had run when a rule failed is Phase 13's
  to decide.
- A calculation name, or a declared function name, that `eval-core` refuses (finding 11), with
  `eval-core`'s message.
- **A declaration this library cannot bind** (§ 8 q6): a function or an effect declared under a
  reserved name; a name declared as both; a name the parser does not read as one identifier.
- A calculation and a decision with the same name; two decisions with the same name.
- An output whose `on.decision` names no decision, or whose `is` holds a label no case of that
  decision has.
- A decision case after a case with no `if`.
- **An effect item that is not one call of a declared effect function**, with statements on or
  off (§ 8 q20), and a declared effect function anywhere else: in a calculation, a decision, a
  filter, an argument, or as a value (finding 14, P-1, § 8 q6). A declared function's or effect's name as a binding, an assignment
  target (finding 7) or the operand of a `delete` (the last P-1, by the step 3 follow-up).

### 3.5 The evaluation, in order

For one `evaluateRule(compiled, { facts, event?, functions? })`:

1. `active: false` gives `status: 'inactive'`, and nothing else runs.
2. The input is checked, and a failure here throws, since it is the caller's error and not the
   rule's: facts of a shape this release does not read (finding 18, § 8 q7); a declared function
   with no implementation, and an implementation with no declaration (§ 8 q6).
3. One context is built for the run: this library's subclass of `EvalContext` over the facts,
   whose `set` and `checkMemberWrite` refuse, and **one pushed scope** holding `calc`, a fresh
   null-prototype object; `event`; the declared functions, each bound as the host gave it
   (§ 8 q13); and one recorder per declared effect. It is popped in a `finally`, to the depth the
   run started at.
4. Each field below is one walk on a state of its own, followed by an unwind of the scope stack to
   the run's depth (finding 22). A state per field is what makes a `calc` value replaceable and
   not mutable (finding 16); a field being one walk is what gives it its own iteration budget
   (finding 9), since `eval-core` charges the budget per outermost walk, whatever state it runs on
   (measured in step 4: one state shared by every field still gave each its own). No
   state declares a binding `const`: with the names declared at compile time (§ 8 q6), § 3.4
   rejects every write to one before a run exists (finding 7).
5. The filter: `match` against the facts (§ 8 q7), then `when`. A miss gives
   `status: 'skipped'`.
6. Each calculation in order: `when` if present, then `value`; this library, not the expression,
   writes `calc[name]`.
7. Each decision in order: its cases in order, first truthy `if` wins; a case with no `if` always
   matches. No match leaves the label unset, or throws under `strict`.
8. Each output in order whose `on` matches: its items in order, each one call, which appends
   `{ name, args }` to the effect list.
9. `status: 'completed'`.
10. A throw anywhere from step 5's `when` on gives `status: 'failed'`, the `error`, the trace so
    far, and an **empty** effect list. So does a field whose value is an instance of `Promise`
    (§ 8 q14). A thenable that is not one, and a promise of another realm, is a value like any
    other (finding 27).

`evaluateInit` runs steps 1 to 5 and the `onInit` items, with step 10's rule.

**What the run keeps on every path** ([SR44](../standing-rules.md#sr44)): a write is refused at
two places: an assignment or update, to a fact or to a member of an object the expression did not
create; and a call the expression itself makes, directly or through `call`, `apply` or `bind`, of
a built-in in `eval-core`'s table of writers into such an object, or handed as an argument to a
function the rule did not create. Either throws where the write is made, and nothing is written
there. The throw goes where any throw goes: one that leaves a field fails the run, code the host
supplied may catch it on the way, and one from a function the run gave out, called after the run,
reaches that caller (E10; step 4's twelfth and thirteenth reviews, I-1).
The run does not promise the facts unwritten: other routes write, among them a function the host
supplied, among the facts or among the functions (finding 17), and a built-in outside the table
that changes what it is handed ([A64](../backlog.md#a64), amended by step 4's second and fourth reviews). Nor does it
promise that `delete` is refused (it deletes nothing, finding 8), or that a refused write's right
side did not run (it did, M2); and a recorded argument is the value the expression
produced, so an object among the arguments is the host's own object, not a copy (§ 8 q9).

A recorder returns `undefined` (§ 8 q8). Under § 3.4's item rule nothing reads its return value.

What reaches `eval-core` from the caller is `colonIdentifiers`, to the parse, and nothing else
(§ 8 q15): a field runs under `eval-core`'s default iteration budget. `colonIdentifiers` is off
unless the caller sets it, as in `eval-core` and both siblings (§ 8 q12). It is a compile option,
so a compiled rule carries it and `evaluateRule` takes none.

### 3.6 The trace

A tree: the rule, then one entry per field evaluated, in order, each with its path, its value or
error, and, with `debug` on the rule (step 5's decision, below), the names it read. A skipped
calculation records "when was false". A decision records
which case matched. With `debug` on the rule, an entry also carries `eval-core`'s own trace for
that field, and whether `eval-core` truncated it at its bound (finding 23). Timings come from one
clock read per field.

"The names it read" is `createDependencyTracker`'s set, and the README describes it by the
contract `rule-trace.ts` states. The entry's field is named for what it holds, not `facts`.

Kept on every run, the names read needed a read hook on every walk, so every node of every field
dispatched hooks, `debug` on or off. Step 5 measures that cost against a decision rule written
before the run. **If the rule
fails, the names read move under `debug`**, and that is decided in step 5, before the shape is
published: `RuleTraceEntry` is bound from 0.1.0. **Decided in step 5** (12.5e's run): the rule
failed, so the names read, and their read hook, are under `debug`; step 5's fifth commit moved
them.

### 3.7 The package

`modules/eval-rules`, tag `scope:rules`, depending on `scope:core` only. Its peers are
`@zvenigora/ng-eval-core >=0.16.2 <0.17.0`, the floor raised from 0.16.0 by step 4's twelfth pin
(its tenth review, I-1): 0.16.1 checks a computed key as the name it converts to
([A65](../backlog-retired.md#a65)), and the CHANGELOG's blocklist sentence and its "where the host
supplies `Object`" hold only from it; then to 0.16.2 by `eval-core` 0.16.2's release commit, since
the CHANGELOG's "handed as an argument to a function the rule did not create" holds only from it
([A64](../backlog.md#a64)); and `acorn-walk ^8.3.0`, as `eval-forms` declares it
(finding 20). Not `@angular/core`: step 2's lint refuses a peer the source does not import
(finding 3). It imports nothing from `acorn`. Its `tsconfig.json` is `eval-signals`' own,
so its `lib` is `es2020`: `Object.hasOwn`, `Array.prototype.at` and `ErrorOptions` do not compile
here. One barrel, `src/public-api.ts`, is the whole surface, pinned by `export-list.spec.ts` and
`public-api.spec.ts` as in the other two.

`evaluateRule` is also the name of a module-private function in `eval-forms`' `/signals`. That one
is not exported, so no consumer sees two.

The package is built as the other three are, a partially compiled bundle for an Angular build.
Its README says so and promises nothing about plain Node (§ 8 q23): `eval-core`, which it
imports, does not load there as installed (finding 25). This library's own source declares no
injectable, so what a Node host would need is `eval-core`'s to provide, and
[A63](../backlog.md#a63) says that.

### 3.8 What Phases 13 to 16 need from 0.1.0's shapes

A later phase adds; it cannot change what this one published. Each row is checked at the step 1
gate, and again in step 7, the README's, before step 9 sets the version.

| Later need | What 0.1.0 must already be | Where |
| :--- | :--- | :--- |
| Phase 13: an effect function registered with a `key(args)` | A declaration that can gain a property: a map from name to an object, not a list of names | § 8 q6 |
| Phase 13: the engine reads a compiled rule's triggers and its `onError` items | Nothing public. The engine ships in this package, so `CompiledRule` publishes its `id` and no compiled field | § 5 |
| Phase 13: `emit(event)` decides what an expression reads as `event` | An `event` passed through as given and typed `unknown`: 0.1.0 names no field of it | § 3.5 |
| Phase 13: the trace flags a conflict, and a batch "failed, state unknown" | Trace entries a consumer reads and does not build, so a new optional field is additive | § 5 |
| Phases 14 and 16: a cancelled or timed-out run | `RuleStatus` documented as open: a consumer handles a value it does not know. A member added to a closed union breaks an exhaustive `switch` | § 8 q10 |
| Phase 13: `onError` items read `error`; Phase 14: `run` and `labels` | The three names reserved now, so no 0.1.0 rule can hold a fact under them | § 3.4 |
| Phase 14: a node is `{ kind, id, … }` | A rule with an `id` and no `kind`. An optional `kind: 'rule'` is additive, since 0.1.0 rejects the field | § 3.2 |
| Phase 14: a `branch` guard reads `labels.<ruleId>.<decision>` | An `id` that can be written there, or a decision that it need not be | § 8 q11 |
| Phase 16: `await` in a calculation's `value` | A rejection, which a later minor lifts | § 3.4 |
| Phase 16: a calculation whose value is a promise is awaited | A failed run today, not a promise stored in `calc` that a later release would start to await | § 8 q14 |
| Phase 15: a `/signals` entry with an optional `eval-signals` peer | Nothing. The entry, its tag's wider constraint and its peer arrive with it | — |
| A later minor: `caseInsensitive`, wider facts, `maxIterations` | Each refused today, so adding it is additive: `compileRule` throws for the option, no 0.1.0 rule compiles two names that differ by case into one, and no 0.1.0 run reads a class instance | § 8 q3, q7, q15, q21 |
| A later minor: a new kind of problem | A `code` list documented as open, so a host handles a code it does not know | § 8 q18 |
| A later minor: a new rule field | An unknown field rejected today, and `meta` for what the host wants to carry meanwhile | § 8 q19 |

## 4. Work breakdown

One step per session and per commit ([SR2](../standing-rules.md#sr2),
[SR34](../standing-rules.md#sr34)); the gate after each ([SR8](../standing-rules.md#sr8)); the
`code-reviewer` before each commit from step 2 on ([SR33](../standing-rules.md#sr33)). Behaviour
is written test-first ([SR13](../standing-rules.md#sr13)), and every new check gets a probe, applied
alone and read case by case ([SR15](../standing-rules.md#sr15),
[SR16](../standing-rules.md#sr16)). The four existing projects' test counts, the three libraries'
and `demo`'s, do not move in any step but step 8, where `demo`'s does
([SR10](../standing-rules.md#sr10)); step 1 reads the baseline from the gate.

The `step` skill reads a plan's state from this table and from the last step with a recorded
**Outcome**: each step's section ends with that bullet, written in the step's own commit. Every
step's list also holds this document and the skill, whose recorded counts move with the gate's.
The three libraries' rows are 0 / 0 / 0 in every step, and `demo`'s is 0 in every step but step
8; `eval-rules`' count starts at step 2, and it and step 8's `demo` count are recorded in each
Outcome, since no step's rows are counted in advance. A step that adds or closes a register entry
also lists `docs/backlog-history.md`, whose *Unreleased* row moves with it, and
`docs/backlog-in-flight.md`, which records what this plan opened and fixed.

| Step | Subject | Files | Ships in |
| :--- | :--- | :--- | :--- |
| 1 | This plan, its records, and the measurements | `docs/eval-rules/plan.md`, `docs/eval-rules/design-session.md`, `docs/README.md`, `ROADMAP.md`, `CLAUDE.md`, the skill, `docs/backlog.md`, `docs/backlog-history.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | No package |
| 2 | The project, empty and green | `modules/eval-rules/` (new), `tsconfig.base.json`, `eslint.config.mjs`, `tools/release-tags.mjs`, `.claude/agents/code-reviewer.md`, `CLAUDE.md`, the root `README.md` and `CHANGELOG.md`, `tools/published-links.txt`; added by Revision 6: the three libraries' `src/export-list.spec.ts`, `CONTRIBUTING.md`, `docs/README.md`, `ROADMAP.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | No package: `eval-rules` is at 0.0.0 and unpublished until step 9 |
| 3 | The format and `compileRule` | `rule.ts`, `compile-rule.ts`, `pattern.ts`, `define-rule.ts`, their specs, the barrel and its two specs, `package.json`, `README.md`, `CHANGELOG.md` | `eval-rules` 0.1.0 |
| 4 | Evaluation | `rule-context.ts`, `evaluate-rule.ts`, `rule-result.ts`, their specs, the barrel and its specs, `CHANGELOG.md` | `eval-rules` 0.1.0 |
| — | [A64](../backlog.md#a64) code fix — done (47f4634) | Separate track (ended 2026-11-25) | `eval-core` 0.16.2 |
| — | `eval-core` 0.16.2 patch release — published 2026-11-26 | Separate release before step 5 | `eval-core` 0.16.2 |
| 5 | The trace, and the cost of building it | `rule-trace.ts`, its spec, `performance.spec.ts`, `evaluate-rule.ts`, `rule-result.ts`, `CHANGELOG.md` | `eval-rules` 0.1.0 |
| 6 | The tests runner and the registry | `rule-test.ts`, `rule-registry.ts`, their specs, the barrel and its specs, `CHANGELOG.md`, the README's `## What it exports`, `evaluate-rule.ts` (12.6b), `compile-rule.ts` (12.6c) | `eval-rules` 0.1.0 |
| — | [A69](../backlog-retired.md#a69) fix — 12.6e | `rule-test.ts`, its spec, the README's and `CHANGELOG.md`'s `runRuleTest` sentences, `docs/backlog.md`, `docs/backlog-retired.md`, `docs/backlog-history.md`, `docs/backlog-in-flight.md` | `eval-rules` 0.1.0 |
| 7 | The README | `modules/eval-rules/README.md`, `readme-examples.spec.ts`, `CHANGELOG.md`, `tools/published-links.txt`; `evaluate-rule.spec.ts` and `docs/backlog.md`'s F35 (12.7t); `src/lib/pattern.ts` and `src/export-list.spec.ts` (12.7c); `src/lib/rule-trace.ts` and `src/lib/rule-result.ts` (12.7e); `src/lib/rule-test.spec.ts` and the progress sweep's `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md` (12.7f) | `eval-rules` 0.1.0 |
| 8 | The demo pages | Under `apps/demo/src/app/`: `features/rules/` (new, three examples and their specs), `use-cases/` (one example and its spec), `registry.ts`, `app.ts`, `app.spec.ts`, `footer.ts`, `footer.spec.ts`; `apps/demo/project.json`; the root `eslint.config.mjs`; the progress sweep's `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md` (12.8b) | No package: the demo ships in none |
| 9 | The release commit | `modules/eval-rules/package.json`, `CHANGELOG.md` and `README.md` (the demo link, and the "not published" paragraph removed), `SECURITY.md`, `CONTRIBUTING.md`, `tools/published-links.txt` (checked, no line), the root `README.md` and `CHANGELOG.md`, `docs/release-history.md`, `CLAUDE.md`; `docs/backlog.md` (A62's "What is published"), `docs/backlog-history.md` (the *Unreleased* row), this plan, and the progress sweep's `ROADMAP.md`, `docs/README.md` and `docs/backlog-in-flight.md` (12.9a) | The release, `eval-rules` 0.1.0 |
| 10 | The post-publish record | `docs/backlog.md`, `docs/backlog-history.md`, `docs/release-history.md`, `ROADMAP.md`, `CLAUDE.md`, `docs/README.md`, `CONTRIBUTING.md`; this plan and `docs/backlog-in-flight.md`, the progress sweep (12.10a) | No package |
| 11 | The retrospect | This document's § 9 and § 10, `docs/standing-rules.md` if a rule is promoted, `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/release-history.md`; this document's status line, and `docs/backlog.md`, `docs/backlog-history.md` and `docs/backlog-in-flight.md`, for the entry the step opens (12.11a) | No package |

### Step 1 — This plan, its records, and the measurements

**Files**: `docs/eval-rules/plan.md`, `docs/eval-rules/design-session.md`, `docs/README.md`,
`ROADMAP.md`, `CLAUDE.md`, `.claude/skills/step/SKILL.md`, `docs/backlog.md`,
`docs/backlog-history.md`, `docs/backlog-in-flight.md`, `docs/release-history.md`. The last
three were added by this step ([SR4](../standing-rules.md#sr4)): the first two left
`docs/backlog.md` on 2026-11-15, and an entry opened moves the first's *Unreleased* row; the third
lists this plan as not started.

- Read § 2's decisions once more against the rows run on the gate's bundle: a decision a row now
  contradicts goes back to the maintainer, and is not adjusted in place. Confirm, at the
  confirmation gate, the two § 2 marks as this plan's reading, q22 and q23.
- Check the prototype's hashes, run its scripts on the bundle the gate builds, and write any row
  that differs into § 1.3.
- Correct § 3 where a measurement contradicts it.
- Open the register entries § 3.3's last row names.
- Write the demo step, by [`demo/plan.md` § 9](../demo/plan.md#9-contract-after-this-lands)
  (added by this step). § 9 asks for the library's source to be measured compiling in the demo at
  the phase's step 1; there is no source yet, so step 2 measures it.
- Point `design-session.md`'s Q60 row and its § 6 item 1 at finding 9, which answers both.
- Point `CLAUDE.md` and the `step` skill at this plan as the active one.
- Record the gate's baseline counts for the four existing projects.

**Exit criteria**: § 2's two readings are confirmed or corrected; `sha256sum -c` is clean, and
every row of § 1.3 but M14's has been run on the gate's bundle; doc-links is green; the gate is
green with the four projects' counts unchanged.

**The wrong implementation** ([SR20](../standing-rules.md#sr20)): an answer read from `eval-core`'s
source or its README instead of a pinned run, and a row copied from this revision without
running its script on the gate's bundle. Each row therefore names its script, and each result
file's second line names the bundle it ran on.

- **Outcome** (2026-11-18, Revision 5). The prototype's hashes are clean, and every row of § 1.3
  but M14's reproduced on the gate's bundle, which is the bundle Revision 3 measured
  (§ 1.3, "Step 1's run"). No row contradicts a decision of § 2, and § 3 needed no correction.
  The maintainer confirmed q22 and q23 at the gate. The register gains [A62](../backlog.md#a62),
  the unbounded evaluation time and memory; [A63](../backlog.md#a63), no package of the workspace
  loading in plain Node as installed; [E7](../backlog.md#e7), the four parts of the design that no
  phase has; and [E8](../backlog.md#e8), what 0.1.0 refuses and a later minor can admit. Each is
  not scheduled ([SR48](../standing-rules.md#sr48)), and the live entries go from 21 to 25. At
  this phase boundary no backlog batch was chosen: the maintainer started Phase 12, so none runs
  before `eval-rules` 0.1.0. The plan corrections are Revision 5's list. `design-session.md`'s
  Q60 row and § 6 item 1 point at finding 9; `CLAUDE.md`, the skill, `docs/README.md` and
  `ROADMAP.md` name this plan active, step 1 done and step 2 next. The gate on the final tree:
  `eval-core` 3533, `eval-signals` 462, `eval-forms` 391 and `demo` 23, unchanged; doc-links
  422 files, 3264 links, 0 dangling; release-tags 55 rows, 65 tags, 0 failing. Ships in no package.

### Step 2 — The project, empty and green

**Files**: `modules/eval-rules/` (`package.json`, `project.json`, `ng-package.json`,
`eslint.config.mjs`, `jest.config.ts`, the four `tsconfig` files, `README.md`, `CHANGELOG.md`,
`LICENSE`, `src/index.ts`, `src/public-api.ts`, `src/test-setup.ts`, `src/export-list.spec.ts`,
`src/public-api.spec.ts`), `tsconfig.base.json`, `eslint.config.mjs`, `tools/release-tags.mjs`,
`.claude/agents/code-reviewer.md`, `CLAUDE.md`, the root `README.md` and `CHANGELOG.md`, and
`tools/published-links.txt` if the README prints a link into the repository. Added by
Revision 6 ([SR4](../standing-rules.md#sr4)): `modules/eval-core/src/export-list.spec.ts`,
`modules/eval-signals/src/export-list.spec.ts` and `modules/eval-forms/src/export-list.spec.ts`,
whose comparison with `tsconfig.base.json`'s paths goes red on the new path; `CONTRIBUTING.md`,
which counted the gate's libraries; `docs/README.md`, which counted them and named this step
next; and `ROADMAP.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`, which named
this step next.

The package is at version `0.0.0` and exports one constant, so the barrel specs have something to
pin. Nothing is published. The README is a stub that passes the two README gates the barrel specs
bring with them: `## Install` quotes each peer with the manifest's range, and the one export is
named in a code span.

**Exit criteria**
- The gate runs four library projects, and `eval-rules`' build emits a `.d.ts`.
- An import of `@zvenigora/ng-eval-signals` in `modules/eval-rules/src` fails lint. *Probe*: add
  one, see `@nx/enforce-module-boundaries` go red, remove it.
- `export-list.spec.ts` fails on an export it does not list. *Probe*: add an unlisted export.
- `release-tags.mjs` knows the package. *Probe*: a scratch Publication row for `eval-rules` with
  no tag fails it with the missing-tag message, not with "is not a package this workspace
  publishes", which the same row gives before the map changes (finding 5). The row is not
  committed.
- Finding 3 is measured: lint is run once with the `@angular/core` peer and once without, and the
  manifest keeps the form that is green. The result is written into finding 3
  ([SR4](../standing-rules.md#sr4)). The `acorn-walk` peer is declared in step 3, with the first
  import of it, since an unused peer is what finding 3 predicts lint refuses.
- The demo compiles the library's source, as
  [`demo/plan.md` § 9](../demo/plan.md#9-contract-after-this-lands) asks of a library joining it:
  a scratch import of the one constant through the new `tsconfig.base.json` alias, in one demo
  file, and the demo's `build` from a deleted `.angular` ([SR50](../standing-rules.md#sr50)) is
  green. The import is not committed, and the result is written into step 8's text
  ([SR4](../standing-rules.md#sr4)). A red build is this phase's finding, recorded as
  [F32](../backlog-retired.md#f32) was for `eval-core`'s source.

**The wrong implementation**: a project the gate does not run. `nx run-many` skips a project with
no matching target silently, so the criterion counts projects in the gate's output, not its colour.

- **Outcome** (2026-11-19, Revision 6). `modules/eval-rules` is an Nx library, project
  `eval-rules`, tag `scope:rules`, with the root lint letting it depend on `scope:core` alone and a
  `tsconfig.base.json` path for `@zvenigora/ng-eval-rules`. Its configuration files are
  `eval-signals`' with the names changed. The package is at 0.0.0, with `eval-core`'s peer alone,
  and exports one constant, `RULES_PLACEHOLDER`, typed with `eval-core`'s `ParserOptions`, which
  is a type-only import; its README is a stub that names
  it, quotes the peer under `## Install`, and imports it in a fence. Its two barrel specs are the
  other three's, with the reader's cases written for one export: 35 cases, of which 32 are
  `export-list.spec.ts`' 16 counted twice, since `public-api.spec.ts` imports that file. The
  build emits `types/zvenigora-ng-eval-rules.d.ts`. The probes, each applied alone: an import of
  `@zvenigora/ng-eval-signals` in `src` was red with `@nx/enforce-module-boundaries`'
  `A project tagged with "scope:rules" can only depend on libs tagged with "scope:core",
  "scope:rules"`, beside `@nx/dependency-checks` reporting the package missing from the peers; an
  unlisted export was red in two cases, the reader's value-export case and F10's
  documented-or-allowlisted case, each counted twice; the scratch Publication row gave finding 5's
  two messages. Each of the barrel specs' 19 distinct cases was red under at least one of 16
  mutations of the package's specs, README or barrel, each applied alone. Finding 3 is measured and written in. The demo compiles the barrel through the
  alias: step 8's "The source" has the result. `tools/release-tags.mjs`' `PROJECT` map and its
  messages name the package; the `code-reviewer` gains an `eval-rules` list; `CLAUDE.md`,
  `CONTRIBUTING.md` and `docs/README.md` count four libraries. Revision 6's list is what the step
  reached beyond its own. No register entry opened or fixed: 25 live. The gate on the final tree:
  `eval-core` 3533, `eval-signals` 462, `eval-forms` 391 and `demo` 23, unchanged, and
  `eval-rules` 35; doc-links 430 files, 3279 links, 0 dangling; release-tags 55 rows,
  65 tags, 0 failing. The runs are pinned in `ng-eval-12.2-step2.zip`, whose SHA-256 is in this
  step's commit body ([SR47](../standing-rules.md#sr47)). Ships in no package.

### Step 3 — The format and `compileRule`

**Files**: `src/lib/rule.ts` (the types), `src/lib/compile-rule.ts`, `src/lib/pattern.ts`,
`src/lib/define-rule.ts`, their specs, `src/public-api.ts`, the two barrel specs, `package.json`
and the README's `## Install` (the `acorn-walk` peer), `CHANGELOG.md` (an `[Unreleased]` line,
[SR11](../standing-rules.md#sr11)). Added by Revision 7 ([SR4](../standing-rules.md#sr4)):
`CLAUDE.md`, `docs/README.md`, `ROADMAP.md`, `docs/backlog-in-flight.md` and
`docs/release-history.md`, which named this step next, `.claude/agents/code-reviewer.md`,
`.claude/skills/step/SKILL.md`, and `modules/eval-core/src/public-api.spec.ts`, one assertion.

Step 2's placeholder, `RULES_PLACEHOLDER`, goes with this step's first export: from the barrel,
from the README's stub section and its fence, and from the barrel specs' cases that name it
(Revision 6).

**Exit criteria**
- One row per rejection of § 3.4, asserting the message and the path
  ([SR18](../standing-rules.md#sr18)), and one row per rejection showing the nearest valid rule
  compiles.
- A rule with three independent errors returns three, in a value, and `compileRule` does not
  throw for it (§ 8 q17). *Wrong implementation*: return on the first; and a throw that carries
  the list. *Probe*: an early return in the collector; the three-error row goes red.
- Every problem carries a `code`, and each rejection's row asserts its code beside its message
  and path. One case reads the README's list of codes and fails on a code the source can give
  that the list lacks ([SR30](../standing-rules.md#sr30)). *Wrong implementation*: one code for
  every structural error, under which a host cannot tell an unknown field from a missing `id`.
- An option `compileRule` does not define throws, with the option's name in the message:
  `caseInsensitive`, and `maxIterations` (§ 8 q21). The four it defines do not. *Wrong
  implementation*: a test for `caseInsensitive` alone. *Probe*: remove the check; a rule reading
  `Order.Total` then compiles under `{ caseInsensitive: true }`, which the row shows.
- A rule holding `description` and `meta` compiles, with `meta` an object, an array and a
  string; `descripton` is a problem at that path, and so is a `description` that is not a string
  (§ 8 q19). *Wrong implementation*: accepting any unknown field.
- With statements on, an effect item holding `let x = 1; setValue(x)` is a problem, and a
  calculation holding the same `let` compiles (§ 8 q20). *Wrong implementation*: one statements
  switch for every field.
- The never-assigned check has rows for: a name assigned later in the same section, a name
  assigned only under a `when`, a name read in an output, and each form of M5. *Wrong
  implementation*: a check by name set alone, which accepts a read before every assignment; and a
  check of `MemberExpression` alone, which misses `calc?.x`.
- The `this` rejection has rows for `this.calc.x`, `this["calc"].x` and
  `this.setVisible("a", true)` in a calculation, and `this.fact` in a filter. *Wrong
  implementation*: the identifier rules alone, which accept all four (finding 15). *Probe*: remove
  the `this` check; all four compile.
- A binding of a reserved or declared name is a problem whose message says it is a binding:
  `calc => 1`, `(twice = 1) => 1`. *Wrong implementation*: one visitor for both dispatch types,
  reading `node.type`, which reports a binding as a value (finding 20).
- The statement rejection has a row for a block-bodied arrow function with statements off, and
  the same text compiling with them on. *Wrong implementation*: `extractExpression` alone, which
  accepts it (finding 9).
- The `await` rejection asserts its own message for `await f()`, `a + await f()`, an async
  arrow function with no `await`, and `import("x")`. *Wrong implementation*: the parse error,
  whose message a malformed text shares.
- The name probes: a calculation named `toString` and a declared function named `fetch` are each
  a problem carrying `eval-core`'s message, and `discount` and `setValue` are not. *Probe*: skip
  the probe; both rows go red, and the contrast rows stay green by design, so each contrast row is
  probed by a probe that rejects every name ([SR15](../standing-rules.md#sr15)).
- A function declared as `calc`, and a name declared as a function and as an effect, are each a
  problem (M10).
- Under `colonIdentifiers`, `calc:discount` and `event:name` are each a problem that names the
  dot form, as a value, a binding and an assignment target, and `order:calc`, `order:calc:x`,
  `calcs:x` and `obj.calc:x` compile, since only the first segment of an identifier is read
  (§ 8 q16, finding 28). *Wrong implementation*: a test for the reserved name anywhere in the
  text; and one visitor for `Identifier` alone, which misses the binding (finding 20). With
  `colonIdentifiers` off the same text is not one expression, and the row asserts that message
  instead. `colonIdentifiers` is off when the option is absent (§ 8 q12): a row with no options.
- The first host's form compiles and reads its fact (finding 28): `Q1:1`, `Q2:12 > 3`,
  `Q1:1 > 3 && calc.x == 1` and `flag ? (Q1:1) : Q2:12`, each as a calculation whose value step
  4 then asserts over facts keyed `Q1:1` and `Q2:12`. `flag ? Q1:1 : 0` is a problem carrying
  `eval-core`'s message, which names the parentheses. *Wrong implementation*: a first-segment
  rule that flags any colon-joined name.
- An output's `is` as one label and as a list; a list holding a label no case has is a problem
  at that element's path.
- The pattern matcher reads own properties only: `{ "constructor": { "name": "Object" } }` does
  not match `{}`, and a pattern key `__proto__`, which `JSON.parse` makes an own property, matches
  nothing inherited. Rows for a scalar, an any-of array, an array target, a nested object, and a
  key the target lacks.
- A leg for `colonIdentifiers` ([SR19](../standing-rules.md#sr19)): a colon-joined fact parses
  as one identifier with it, and is not one expression without it. There is no `caseInsensitive`
  leg, since no code path of this library reads the option (§ 8 q3); one row pins that, `CALC.x`
  compiling as a read of an unknown fact and not of `calc.x`.
- The `onError` items and the `triggers` compile and are run by nothing (§ 8 q2): a rule holding
  both compiles; an `onError` item reads `error` and no `calc.` name; a trigger with no `event`
  is a problem.
- Each field is parsed once by `compileRule`: the count finding 24's mechanism reads equals the
  number of fields, in a spec file of its own, plus one per name probe, each declared name and
  each distinct calculation name (Revision 7). Step 4 owns the other half, that evaluation adds
  none.
- **Outcome** (2026-11-19, Revision 7). The barrel exports `compileRule`, `defineRule`, the
  format's seven types, and `CompileRuleResult`, `CompiledRule`, `CompileRuleOptions` and
  `RuleProblem`; `RULES_PLACEHOLDER` is gone from it, from the README and from the barrel specs.
  A `CompileRuleResult` is told apart by `ok`, and a problem's `code` is one of 25, in kebab case,
  which the README's `## Problem codes` lists and a `public-api.spec.ts` case compares with the
  source's list in both directions. The compiled rule is a frozen handle holding its `id` alone,
  over a step list that names no section (§ 8 q5). The checks that read a tree are one
  `fullAncestor` walk of `acorn-walk`, now a peer at `^8.3.0`, and the name probes ask
  `eval-core`. `compile-rule.spec.ts` holds 79 rejection rows, each asserting the whole problem
  list, its code, path and message, and the nearest valid rule compiling, with a case that every
  code is given by a row; the M5 forms, 28 of them; and the rows of every criterion above. The
  probes, each applied alone and read case by case: 48 wrong implementations of
  `compile-rule.ts`, `pattern.ts` and the README, each red, among them the early return, the
  removed `this` check, the role read from `node.type`, the statement check removed, `await` left
  to the parser, the probe skipped and the probe refusing every name (168 red), the reserved name
  anywhere in the text, the first-segment rule on `Identifier` alone, a check by name set alone,
  `calc?.x` not read as `calc.x`, the inherited pattern, one statements switch for every field,
  one structural code, and each field parsed twice. One probe stayed green: a blank text was
  refused by a check on the text and again by the empty program it parses to, so the first was
  removed. Lint with the `acorn-walk` import and no peer was red, `@nx/dependency-checks`; with
  § 5's `Record<string, {}>`, red, `@typescript-eslint/no-empty-object-type`. The gate's first run
  was red in `eval-core`, one case, its `SECURITY.md` member reader reading `RuleProblem`'s
  `message`; one assertion of it is removed (Revision 7), and with the reader's filter removed the
  case is red. Revision 7's list is what the step corrected. No register entry opened or fixed: 25 live. The gate on the final
  tree: `eval-core` 3533, `eval-signals` 462, `eval-forms` 391 and `demo` 23, unchanged, and
  `eval-rules` 268: `compile-rule.spec.ts` 219, `pattern.spec.ts` 9, the counting spec 2,
  `define-rule.spec.ts` 2, and the barrel specs 36, of which 32 are `export-list.spec.ts`' 16
  counted twice. doc-links 438 files, 3285 links, 0 dangling; release-tags 55 rows, 65 tags, 0 failing. The runs are pinned
  in `ng-eval-12.3-step3.zip`, whose SHA-256 is in this step's commit body
  ([SR47](../standing-rules.md#sr47)). Ships in `eval-rules` 0.1.0. The follow-up, the review of
  d42d2cf and of its own first two pins, is Revision 7's three paragraphs from "The step 3
  follow-up" to "The second review": 31 cases more,
  `eval-rules` 299, and eighteen probes, each red, pinned in `ng-eval-12.3d-followup.zip`, whose
  SHA-256 is in its commit body. Its first two pins, `ng-eval-12.3b-followup.zip` and
  `ng-eval-12.3c-followup.zip`, stopped at their reviews. The second follow-up, the review of
  7e10e5a, is Revision 7's paragraph "The third review": 5 cases more, `eval-rules` 304, pinned in
  `ng-eval-12.3e-followup2.zip`, whose SHA-256 is in its commit body. The third follow-up, the
  review of 6997575, is the paragraph "The fourth review": 6 cases more,
  `eval-rules` 310, pinned in `ng-eval-12.3h-followup3.zip`, whose SHA-256 is in its commit body;
  it opens E9. Its first two pins, `ng-eval-12.3f-followup3.zip` and
  `ng-eval-12.3g-followup3.zip`, stopped at their reviews.

### Step 4 — Evaluation

**Files**: `src/lib/rule-context.ts`, `src/lib/evaluate-rule.ts`, `src/lib/rule-result.ts`, their
specs, the barrel and its specs, `CHANGELOG.md`; and `CLAUDE.md`, whose paragraph on the
depth-mark unwind names the guards of "both downstream libraries", `eval-signal.ts` and
`evaluate-rule.ts`, and gains this package's (found by step 2's review sweep,
[SR4](../standing-rules.md#sr4)). Since this step adds an `evaluate-rule.ts` of its own, the
paragraph names each file with its package, `eval-forms`' and `eval-rules`' (Revision 7). As
written it also touches: the package README, whose "What it exports" names each new export, as
F10's export-list spec requires of an export the README does not allowlist; the progress
documents (`CLAUDE.md`'s two lines, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`,
`docs/release-history.md`, this plan's status); and, for step 3's carried notes, `compile-rule.ts`'
JSDoc, `pattern.spec.ts` and the code-reviewer's item 3; `pattern.ts`, whose match keeps a memo
(its review's I-3); `compile-rule.ts`' reading of the options, an effect's name and its declaration
by their own keys, with rows in `compile-rule.spec.ts` (the eleventh and twelfth pins); and the
manifest's `eval-core` peer and the README's Install line, raised to 0.16.1 (the twelfth pin,
§ 3.7). By [SR5](../standing-rules.md#sr5) it widens to the register:
`docs/backlog.md` and `docs/backlog-history.md` for [A64](../backlog.md#a64),
[E10](../backlog.md#e10) and [F35](../backlog-retired.md#f35), with `tools/published-links.txt`,
which
binds the README's link to E10. Pins six to nine also widened it, by
[SR31](../standing-rules.md#sr31), to the published packages' sentences that A64 found false:
`SECURITY.md`, both adapters' READMEs and CHANGELOGs, and JSDoc in `eval-core` and
`eval-signals`. The tenth pin returns those files to 1993c81 and moves their correction to A64's
first commit (below, "Its eighth review").

`RuleResult` has no `trace` in this step; step 5 adds it, and nothing is published between them.

**Exit criteria**
- One row per numbered line of § 3.5, at `evaluateRule`, the entry point a caller uses
  ([SR40](../standing-rules.md#sr40)).
- Each refused write of M2 that § 3.4 lets compile is refused, with its message asserted, and
  `delete` leaves the facts as they were. The caller's own facts object is asserted unchanged
  beside each ([SR19](../standing-rules.md#sr19)). *Probe*: remove each override alone.
- The facts' shapes (§ 8 q7, finding 26): each of M13's 13 refused shapes is refused with a
  message that names the shape, before any field runs, and each of its six admitted shapes is
  read, the frozen object and the `Proxy` among them. *Wrong implementation*: passing the object
  on, under which a null-prototype object's facts read `undefined` and the rule completes
  (finding 18); a test by `instanceof Object`, which admits the class instance; and a test by
  `typeof`, which admits the array.
- A declared function with no implementation, and an implementation with no declaration, each
  throw before any field runs (§ 8 q6).
- A fact named `calc` does not answer `calc.x`. *Wrong implementation*: the namespace scope of
  finding 6. *Probe*: bind `calc` as a prior scope.
- `evaluateRule` parses nothing: the count is zero across a run, in the counting spec file.
- A rule that throws in its last output item returns an empty effect list, although earlier items
  recorded effects. *Wrong implementation*: returning the list as built. *Probe*: return it.
- Two runs of one compiled rule share nothing: a `calc` value of the first is absent in the
  second. Each assertion has a fixture of its own ([SR43](../standing-rules.md#sr43)).
- A scope a host function strands does not reach the next field: a function that calls
  `this.push({ a: 'stranded' })`, then a field that reads the fact `a` (finding 22). *Probe*:
  remove the unwind after each field; the second field reads `'stranded'`.
- A `calc` value is replaced and not mutated: `calc.list.push(1)` in a later field is refused,
  and `[...calc.list].sort()` is not (finding 16). *Wrong implementation*: one `EvalState` for the
  whole rule, under which the array is "created by the walk" and the push lands.
- A field whose value is a promise fails the run, with a message that names the field
  (§ 8 q14). A promise passed through as an effect's argument does not. A calculation whose
  value is a thenable that is not a `Promise` completes, with the thenable in `calc`: the
  contrast row that keeps the README to "an instance of `Promise`" (finding 27,
  [SR44](../standing-rules.md#sr44)).
- Effect order: items in array order, outputs in array order.
- `strict` on the rule, off on one decision, and the reverse.

**Step 4, as written.** 176 cases more, `eval-rules` 486: `evaluate-rule.spec.ts` 169, three rows
in `compile-rule.spec.ts`, a row in the parse-count spec, a `pathKey` row, and two
`matchesPattern` rows. Sixty-six probes, each red, and each new case red
under at least one; one of them patches `eval-core`'s `delete` to delete, so the two rows that
witness finding 8 turn red. What it measured, and the readings it took:

- **The run's scope is a plain object.** A null-prototype scope read as empty, since `eval-core`
  reads a context only when it is an instance of this realm's `Object` (finding 18): every
  declared function was "Cannot call undefined or null function". `calc` stays null-prototype,
  being read by member. A probe makes the scope null-prototype, and twenty rows turn red.
- **Finding 22's example strands nothing that answers, on `eval-core` 0.16.0** (and its rows pass on 0.16.1). After a host
  function's one `this.push({ a: 'stranded' })`, the walk's own pop takes the top scope, the
  host's, and leaves an empty one of its own: the depth is one more, and `a` reads the fact. A
  host that pushes twice leaves a scope that answers `'stranded'`, so the row's host pushes
  twice, and the unwind's probe turns it red. Finding 22's mechanism stands; its example does not.
- **The iteration budget is per walk, not per state** (§ 3.5 line 4, corrected): one state shared
  by every field still gave each its own 100,000. A state per field is what keeps a `calc` value
  from being mutated, which its probe shows.
- **A throw from the facts as the filter's `match` reads them is thrown**, as line 2's are: line
  10's rule begins at `when`, which the plan says, and a getter or a `Proxy` trap among the facts
  is the caller's. A row and a probe.
- **P-1, four times**: an own input key `RuleInput` does not name throws, a symbol or a
  non-enumerable one included, as an unknown option does (§ 8 q21); a field the input inherits
  throws (the twelfth pin); an implementation that is not a function throws; and a host function
  that pops the rule's own scope fails the run, with a message naming the field.
- **The facts' shapes are M13's** (step 1's pack, `m13-shape-and-colon.txt`): its thirteen refused
  shapes are rows, with a number besides, fourteen. Five of its six admitted shapes are rows. **What `structuredClone` returns is
  not**: no Jest environment builds it in the test's realm (jsdom has none, and the node
  environment's is the host realm's, whose result the check refuses as of another realm, which
  there it is). M13 measured it read in Node. Step 7's README says that facts cloned by
  `structuredClone` inside a Jest test are refused.
- **The write forms are M2's** (step 1's pack, `m2-writes.txt`), each that § 3.4 lets compile, with
  its fixture's names: forty-three refused, the facts as they were, among them five copies a
  host's built-in makes (`list.slice().sort()`, `concat`, `map`, `filter`, `JSON.parse`), which
  the walk did not create, and five `eval-core` refuses itself (a `prototype` read, and four
  destructuring targets); two writes to the event; eleven that complete, writing only into what
  they created; the two `delete` forms; the right-hand side run once before a refusal; and
  `Reflect.set`, which writes when the host puts `Reflect` among the facts (finding 17), as the
  CHANGELOG says. M2's `this` writes, a member of `calc` and `delete calc.x` are refused at
  compile. Logical assignment does not parse at `compileRule`'s level.
- **Its review** (of the second pin, 12.4b; no Critical, not safe to commit) found three things,
  each fixed here with a row or a probe:
  - **The filter's `match` was exponential over the facts**: a target with shared or cyclic
    paths, an order whose items each name it, reached one object by many paths, and an any-of
    list at each level multiplied the work (its pack's `match-12.4b.log`: about twice a level over
    two items, 2,049 ms at 20 levels for a 499-byte rule, within the depth bound). `matchesPattern`
    now keeps each pair of a pattern node and a target object's answer for the call: 0.1 ms
    (`match-12.4c.log`), and a getter on each item, read 2^17 − 2 times without it, is read twice a
    level, which the rows assert.
  - **"Either throws, before any field runs" holds for an active rule**: line 1 comes before line
    2, so an inactive rule checks nothing but its handle. The README, the CHANGELOG, `@throws` and `RuleInput`
    say so.
  - **"An expression cannot write the facts" is the expression's own**: a function the host
    supplies writes as it is written, one among the functions, a fact's own method or `Reflect`,
    as § 3.5's note and `rule-context.ts` say; the CHANGELOG now does, with a row for each.
- **Its minors, taken with it**: `RuleStatus`' `'failed'` names the strict decision and the popped
  scope; a field's `Promise` is its error's `cause`, so a host can handle a rejection in the same
  turn (Jest does not show an unhandled rejection, measured, so no row can show one; the `cause`
  row can); the scope guard is by identity, so a host that pops twice and pushes twice, which
  leaves the depth as it was, still fails the run (the walk pushes a scope of its own around the
  call, so a host's first pop takes that one); `CLAUDE.md`'s package paragraph names step 4's
  exports. `close()`, the run's last unwind, was said to have no row; the second review showed it
  has one (below).
- **Its second review** (of the third pin, 12.4c; no Critical, not safe to commit) found one
  sentence false on paths it names, I-A, fixed here: **"an expression cannot write the facts"
  held only for the built-ins in `eval-core`'s table of writers**, which a context's
  `checkMemberWrite` is asked about. A regex's `lastIndex`, `RegExp#compile`, a `DataView`'s
  setters, `ArrayBuffer#transfer` and `resize`, an array iterator's `next`, and `getOrInsert` on a `Map`
  or a `WeakMap`, write a fact and the run completes (the pack's `gap-rules.log`, on Node 26.4.0), and so do
  `eval-signals`' and `eval-forms`' contexts over what the host supplied (`gap-signals.log`,
  `gap-forms.log`). So the CHANGELOG, `rule-context.ts` and § 3.5's note name the table and what
  is outside it; `SECURITY.md`'s two write-policy bullets and the two adapters' READMEs, false
  now, were corrected here ([SR31](../standing-rules.md#sr31)), until the tenth pin moved that
  correction to A64's first commit (below); and [A64](../backlog.md#a64) is the
  table's gap, a route past a documented guard, so at [SR48](../standing-rules.md#sr48)'s bar,
  fixed on its own track ([SR3](../standing-rules.md#sr3)) before step 5. Each gap Node 24 has
  is a row that completes; `Atomics`, like `Reflect`, writes when the host supplies it, a row.
  Its minors, taken with it: **`close()` has a row** (M-1): an arrow a calculation gives, called
  after the run, reads `calc` and `event` from the facts, and with `close()` removed reads the
  run's; that a function in a result runs later against the facts alone is a README limit and
  [E10](../backlog.md#e10), not scheduled. `evaluateInit`'s inactive rule has the row
  `evaluateRule`'s has (M-2). The README and the CHANGELOG name the throw from the facts as
  `match` reads them (M-3). The carried `tsc` error in two `test-setup.ts` files is
  [F35](../backlog-retired.md#f35), not scheduled.
- **Its third review** (of the fourth pin, 12.4d; no Critical, not safe to commit) found the
  same claim still overstated in summaries of the table, I-1 and I-2, fixed here:
  `EvalContext.checkMemberWrite`'s JSDoc, which ships in `eval-core`'s types, still said every
  built-in that writes is asked about; and "`WeakMap`'s writers" claimed `getOrInsert` and
  `getOrInsertComputed`, which the table does not hold and which insert into a given `WeakMap`
  (`gap-*.log`). So every sentence that summarises the table now names its methods, or says
  "the table" and lists it once, in the CHANGELOG, `SECURITY.md`, the adapters' READMEs and A64;
  the tenth pin kept that in the CHANGELOG and A64 and moved the rest, `checkMemberWrite`'s JSDoc
  included, to A64's first commit.
  Its minors: a sticky regex's `lastIndex` is moved, not reset, by `replace` and `match` (M-a,
  two rows more); the adapters' "outside the list" meant the README's examples, so that pin named
  `eval-core`'s table there (M-b, moved by the tenth pin); the three bold leads it named now say the table (M-c); and the
  memo's bound is the pattern's nodes times the target's edges, not its objects (M-d).
- **Its fourth review** (of the fifth pin, 12.4e) found a Critical, C-1, fixed here in the
  wording and recorded in A64: **a built-in of the table that native code calls writes** —
  `[1].forEach(list.push, list)` asks about `forEach`, not `push` — under all three contexts
  (`gap-*.log`); since A64's fix it is asked about `push` too, and refused. Each pin's review had found one more route, so the sentences no longer list
  exceptions to "an expression cannot write what it was given"; each states the contract every
  path keeps ([SR44](../standing-rules.md#sr44)): where the policy is asked, an assignment or
  update and a call the expression itself makes of a table built-in, and that other routes write,
  the register keeping the known ones. Three rows pin the callback route, red under probe S47.
  Its I-1: the three published packages' `[Unreleased]` sections each gained a line for their
  corrected sentences (SR11), moved with them by the tenth pin. Its minors: this list names `call-expression.ts` (M-1); `lastIndex`
  is what the regex methods move, not a built-in (M-2); an assignment to `event` is refused at
  compile, so the CHANGELOG says so (M-3); the README names every throw (M-4); A64 says what a
  `/gy` regex does (M-5); the `'method'` kind's JSDoc says the expression's own call (M-6).
- **Its fifth review** (of the sixth pin, 12.4f; no Critical; safe once one line is fixed) found
  that line, I-1: `SignalContextWriteError`'s JSDoc, which ships in `eval-signals`' types, still
  said a call of any built-in that would write is refused; that pin made it say the expression's
  own call of a table built-in, as its `checkMemberWrite` does, and the tenth moved the correction
  to A64's first commit. Its minors: the `eval-signals` CHANGELOG
  line quotes the README's old heading as it was ("Two things"); `SECURITY.md`'s `eval-signals`
  bullet names the key refusal; the README and the CHANGELOG list an input and `functions` that
  are not objects among the throws; and `EvalMemberWrite.method` names the typed arrays' methods.
  The `eval-signals` CHANGELOG line, the `SECURITY.md` bullet and `EvalMemberWrite.method`'s JSDoc
  moved with the tenth pin; the README and CHANGELOG lines are `eval-rules`' and stand.
  The further callers it reported, `push` handed to `filter`, a `Map`'s `forEach` and
  `Array.from`, and `Object.assign` handed to `reduce` or to `sort`, are measured into A64
  (`cb2.log`). No row or probe changes.
- **Its sixth review** (of the seventh pin, 12.4g; no Critical; not as staged) found that pin's
  own new clause false, I-1: "`functions` that is not an object" is false for `null`, which
  `functions ?? {}` reads as none, and no row pinned the throw. The README and the CHANGELOG now
  say what `checkInput` does: an input that is `null`, an array or not an object, and `functions`
  that is an array or not an object, absent or `null` being none. The input's `null`, array and
  function shapes are three assertions added to the input row; `functions` has an `it.each` of
  three shapes and a row for `null` and absent, four cases more. They are red under probes S48
  (the functions check deleted), S49 (the input's `null` clause deleted), S51 (its array clause
  deleted) and S50 (`null` refused); the function shape is asserted and reddened by none of them
  alone. Its minors: `SignalContextWriteError`'s JSDoc said "directly or through
  `call`, `apply` or `bind`", and `SECURITY.md` named the bare-name refusal as measured (a `let` or
  a parameter binds its own), both in that pin and moved by the tenth; A64 says which contexts measured `Object.assign` and `sort`, keeps
  "other methods that take a callback are not measured", names the callers measured since
  (`some`, `every`, `find`, `findIndex`, `findLast`, `flatMap`), and gains a third route, a
  function the host supplies (`Reflect.set`, `deleteProperty` and `apply`, `Atomics.store`,
  `Error.captureStackTrace`); and `cb2.log`, `cb3.log` and `cb4.log` are one script each.
- **Its seventh review** (of the eighth pin, 12.4h; no Critical; not as staged) found
  `SECURITY.md`'s new bare-name clause false for a name on `eval-core`'s blocklist, I-1:
  `constructor = 1`, `__proto__ = 1`, `toString = 1` and `valueOf = 1`, a key or not, are refused
  by `eval-core`'s own `Error` before the context is asked (`bn2.log`), and `eval-forms` rethrows by
  class. That pin's clause said so; the tenth moved it to A64's first commit. Its minors: A64's Verified paragraph names the rows that exist and
  that `push` through `call` was measured under two contexts; its index row names three kinds;
  probe S49 is split, S51 witnessing the input's array clause; `signal-context.ts` said "a bare
  name" where it had said "a key" (moved by the tenth pin); this record says where the input assertions went; `cb3.log` prints
  its Node. The routes it reported are listed in A64 as reported and not measured. No row
  changes; fifty-one probes.
- **Its eighth review** (of the ninth pin, 12.4i; no Critical; not safe to commit as staged)
  found the seventh's defect in more places: `eval-core`'s blocklist runs before the context, for
  a member key as for a bare name (`o.__proto__ = 1`, `o.prototype = 1`). So `SignalContextWriteError`
  is not what `eval-signals`' README and JSDoc, and `eval-forms`' README, promise for those
  writes. That includes two sentences pins six to nine had rewritten. Each of the last four
  reviews found a sentence in the published packages that a pin had fixed only where the review
  pointed. So **the tenth pin narrows the step back to `eval-rules`**:
  - `SECURITY.md`, the adapters' READMEs and CHANGELOGs, and the JSDoc in `eval-core` and
    `eval-signals` return to 1993c81.
  - Their correction is A64's first commit ([SR31](../standing-rules.md#sr31)), before step 5. It
    sweeps every shipped README, `SECURITY.md` and `modules/*/src`'s JSDoc for each error class
    and each "refuses", "throws" and "not caught", against `refuseDangerousName` and
    `resolveMemberTarget`, which run first.
  - The drafts in pins six to nine are its starting text.
  - `eval-rules`' CHANGELOG names the blocklist (`bl.log`: `constructor = 1`, `o.__proto__ = 1`
    and `o.prototype = 1` fail the run with `eval-core`'s `Error`); the eleventh pin replaces that
    sentence (its ninth review, below).
  - Its minors: A64 says ten rows over nine built-ins, and that `Reflect.set`'s probes are broad;
    this record no longer credits a probe with the input row's function shape, which none
    reddens alone.
- **Its ninth review** (of the tenth pin, 12.4j; no Critical; not safe to commit as staged) found
  one shipped sentence false, I-1: the CHANGELOG's blocklist sentence promised `eval-core`'s own
  `Error`, and on a string, number or boolean receiver the six names a primitive keeps readable
  fail with `RuleWriteError`. It reported, beside the step, a route past the blocklist in the
  published `eval-core` 0.16.0, a computed key that is an array, which became
  [A65](../backlog-retired.md#a65), fixed and released in `eval-core` 0.16.1 before this pin. So
  **the eleventh pin, 12.4k, is the tenth rebased onto 0.16.1's record (e74f1e9)**: the register
  counts 31 live, A64, E10 and F35 joining A65, A66 and F36 in the history's Unreleased row; and
  the sentence states what every path keeps on 0.16.1: a write to a listed name fails the run,
  into a given object, a created one or a primitive, and which error it fails with is not
  promised (narrowed to an assignment or update by the tenth and eleventh reviews, below). Measured (`bl3.log`): 572 writes, the thirteen names into ten receivers by four key
  forms, a bare name, a compound assignment, an update and a `delete`; 428 fail with
  `eval-core`'s `Error`, 144 with `RuleWriteError`, and none completes. Eight rows and a contrast,
  red under probes S57 (0.16.0's unconverted key), S58 (the blocklist off) and S59 (a primitive
  receiver's two guards off together, the rules policy and `eval-core`'s refusal of a write to a
  primitive, either of which fails the run alone). Its minors: "any other input key throws" held
  only for own enumerable string keys (M-1), so the input's own keys, the implementations',
  `compileRule`'s options' and an effect declaration's are read by `Reflect.ownKeys`, a symbol
  and a non-enumerable key included, and the input's fields only as own properties, an
  inherited `facts` being no facts (P-1): five rows, red under probes S52 to S56. "Where the host
  supplies `Object`" (M-2) holds on 0.16.1, which refuses `({})[["constructor"]]` under every key
  form (`bl3.log`). `@throws` names every throw the README does (M-3). The records above say what
  the tenth pin moved (M-4), and `CLAUDE.md` names the two adapters it meant by "both packages"
  (M-5). Its note for A64: the first commit's sweep reads its hits against what the blocklist
  lets through to the context, the primitive receiver's six names, as A64 now says.
- **Its tenth review** (of the eleventh pin, 12.4k; no Critical; not safe to commit as staged)
  found three Important. I-1: the blocklist sentence and "where the host supplies `Object`" hold
  only from `eval-core` 0.16.1, and the peer range admitted 0.16.0 (probe S57 turns the array-key
  row red); the twelfth pin, 12.4l, raises the floor to 0.16.1 in the manifest and the README's
  Install line, and § 3.7, finding 4 and step 9 say so (SR4). I-2: "unless the host puts it among
  the facts" was false for the event and for a declared function's return (measured:
  `event.R.set(o, "k", 1)` completes); the CHANGELOG names the three ways, as `rule-context.ts`
  did, finding 17's row writes through each, and A64 says so. I-3: the blocklist sentence claimed
  every write, and `Reflect.set(o, "toString", 1)`, `Reflect` supplied, completes (measured); it
  named an assignment, update or `delete` (SR45), which the eleventh review found
  wider than `bl3.log`, below. Each of its rows
  asserts one of the two guards' messages (SR18), and each is red under the probe its comment
  names: S60 and S61 switch off a bare name's and a given object's two guards, and S62 refuses
  every array key, the contrast's wrong fix (SR15). Its minors: a field the input inherits throws
  (M-1, P-1), and an effect's name is read by its own keys, a symbol throwing (probes S53, S63);
  the P-1 count is four (M-2); `evaluate-rule.ts` cites the ninth and tenth reviews (M-3); the
  Files paragraph names `compile-rule.ts`' reading, its rows, the manifest and the Install line
  (M-4); the CHANGELOG's inactive rule "runs nothing else and checks nothing else", as the README
  says (M-5). Its note, a recorder reaching the host as a value: E10 gains nothing, from a
  `rec.log` whose run held only the `this` routes (the eleventh review, I-2, below).
- **Its eleventh review** (of the twelfth pin, 12.4l; no Critical; not safe to commit) found two
  Important. I-1: the CHANGELOG's `delete` was false on a primitive: a `delete` evaluates its
  operand as a read, which the six names a primitive keeps readable pass, so `delete s.toString`
  completes, deleting nothing. Measured by the thirteenth pin, 12.4m (`bl4.log`, 4,771
  runs: `=`, `+=`, `-=`, `||=`, `??=` and `&&=`, `++` after and `--` before, and `delete`,
  each name into each receiver by each key form; and bare, `=`, `+=`, `-=`, `||=`, `??=`, `++` and
  `--` after; the compound operators not run take the same branch of `eval-core`'s
  `assignmentExpressionVisitor`, one for every operator): every assignment and update that compiles
  fails the run; the logical
  assignments are refused at compile; and `delete` completes in exactly the 144 runs of those six
  names on a primitive. So the sentence names an assignment or update (SR44), the rows comment
  says why `delete` is not among them, and four rows more pin the other forms (`constructor++`,
  `o.__proto__ -= 1`, `({})[["constructor"]]++`, `s.toString += "x"`). I-2: the tenth review's
  record cited `bl3.log` for forms it did not run, and a `rec.log` whose kept run held only the
  `this` routes (the first run's `effect-outside-item` lines were overwritten, and its skipped
  variant was not a skipped run). `rec2.log` runs the eight routes: the name, direct and as an
  item's argument, gives `effect-outside-item`; `this` gives `this-expression`; and a
  `filter: { when: 'false' }` contrast is skipped, so the skipped route was reached. E10 gains
  nothing. Its minors: the rows comment said "every write" (M-1); and a bare name's second guard
  is `set`, so a row accepts the blocklist's message or its target's policy's, `set`'s for a
  bare name, and the map holds (M-2).
- **Its twelfth review** (of the thirteenth pin, 12.4m; no Critical; not safe to commit as staged)
  found one Important, I-1: "either fails the run" and "fails the run too" were false where a
  function the host supplied catches the refusal: the arrow's walk throws, the arrow pops its
  scope, the host catches, and the run completes. Measured on the gate's bundles by the agent, and
  by the fourteenth pin, 12.4n (`catch.log`, through ts-jest on the source, not the bundles): one of
  the host's functions catches each of the five kinds of refused write, to a member, to a fact, to a
  blocklisted member key or bare name, and by a table writer (`catch.log`'s member-key leg wrote
  `1`, which a prototype check cannot see; step 5's first commit writes `{ z: 1 }`, red under S66 at the
  prototype line, as `ng-eval-12.5a.zip`'s `S66.log` pins), and a fact's method and the event's
  each catch a member write; each run completes with nothing written. `eval-core` has no `try`
  statement an expression can write, and an async arrow is refused at compile (`async-expression`). So the CHANGELOG, § 3.5 and the rows comment said: the throw fails the run unless a function
  the host supplied catches it, and then the run completes, a list the thirteenth review found
  short (below). Seven rows and the uncaught contrast; probe S64, a caught refusal that still fails
  the run (the wrong design). Its minors: "Measured in full" overstated `bl4.log` (M-1), and the record names
  the operators it ran and the one branch the others take; `'completed'`'s JSDoc said every field
  ran (M-2); the blocklist rows assert their given objects' prototype and keys (M-3); the progress
  lines say A64's first commit comes before step 5 (M-4). Its note: each implementation was read
  twice, by the check and by the run; it is read once and copied ("check and copy a host's value in
  one reading"), with a row and probe S65.
- **Its thirteenth review** (of the fourteenth pin, 12.4n; no Critical; not safe to commit as
  staged) found one Important, I-1: the sentence's list of catchers was short, and "fails the run"
  is not what a throw after the run does. (a) An arrow a field gives, called after the run, is
  still refused, and the throw reaches its caller (the row on a field's arrow called after the run,
  E10). (b) Other host code catches too, measured by the agent on the gate's bundles: a fact that is
  itself a function, a nested fact's method, and a method of what a declared function returns each
  catch a refused member write, and the run completes with nothing written; by reading, so might a
  `Proxy` trap or an accessor. And a later field can still fail the run. **The fifteenth pin, 12.4o,
  stops listing**: the write throws where it is made, and nothing is written there; the throw goes
  where any throw goes: one that leaves a field fails the run, code the host supplied may catch it
  on the way, and one from a function the run gave out, called after the run, reaches that caller
  (E10). The reviewer verified that nothing of ours catches: every `catch` in `eval-core`'s
  `src/lib` rethrows, sits behind `caseInsensitive`, or guards a callee's `toString` or `name`, and
  `run`'s is the only one around a walk in `eval-rules`. Its minors: the blocklist rows' fixture
  lines were vacuous for `__proto__ = 1` (a non-object prototype is ignored) and unprobed (M-1), so
  the given-object `__proto__` row writes `{ z: 1 }`, the compound row's check is its status, and
  probe S66 writes before it refuses, which turns the two given-object rows red at those lines; S64
  marked only `RuleWriteError` and its flag leaked across rows (M-2): it clears the flag when a run
  starts and reddens exactly the five legs whose guard is the rules context's; of the two
  blocklist legs, S60 reddens the bare name's and S61 the member key's, and S58, the blocklist
  alone off, neither (measured by `ng-eval-12.5a.zip`); the twelfth record overstated `catch.log` (M-3), corrected above;
  and the caught blocklist legs accept either of their target's guards' messages (M-4).
- **Step 3's N-2, measured** (`deeprun-12.4c.log`): every member chain, sum and run of `!` that
  `compileRule` accepted, to 2,000 long, ran to completion; from 2,500 `compileRule` gave
  `parse-error`. A walk that does run out of stack in a field throws, and line 10 fails the run: a
  row, with a host function that recurses.
- **Step 3's carried notes**: N3, a handle `compileRule` did not return, throws a `TypeError`;
  "gives that problem alone" is "gives the size problem alone" in the README, the CHANGELOG,
  `@returns`, the plan and the code-reviewer's item 3; and a `pathKey` row pins "ASCII identifier"
  and "UTF-16 code units".
- **Outcome** (2026-11-22, Revision 7). `evaluateRule` and `evaluateInit`, in 252f618, by "Step 4,
  as written" above: `eval-rules` 486. The step fixed no register entry and opened A64, E10 and
  F35. Written by step 6's progress sweep (2026-11-27); the step's own commits wrote none.

### Step 5 — The trace, and the cost of building it

**Files**: `src/lib/rule-trace.ts`, its spec, `src/lib/performance.spec.ts`, `evaluate-rule.ts`,
`rule-result.ts`, `CHANGELOG.md`.

**Exit criteria**
- The trace of one fixture rule is asserted whole, not by length: paths, values, the matched
  case, "when was false", the names read. Each timing is asserted as a number and nothing more,
  since it is the one part of a trace that differs between two runs.
- The names read hold no `calc` name and no function name (finding 6). *Probe*: bind `calc` as a
  prior scope; the row goes red. They hold each prefix of a member path, and an unknown name
  (finding 19): a row for each, so the README's description has a witness.
- `debug` off carries no per-field `eval-core` trace; `debug` on does, with its truncation flag
  on a field that pushes more than 10,000 values.
- A timing, by [SR28](../standing-rules.md#sr28): the rule evaluated with the trace against the
  same fields evaluated bare through `call`, paired within each rotation, with an A/A control and
  a decision rule written into this section **before** the run, and a memory arm for the trace's
  retained size. Its arms: the read hook on and off; the context built per run; `maxTraceItems`
  at `0` and at `eval-core`'s default (finding 23). The figure is published nowhere until it has
  been measured on the production bundle ([SR22](../standing-rules.md#sr22)).
- § 3.6's decision is made: the names read stay on every run, or move under `debug`, by the rule
  written before the run.

**The decision rule**, written by step 5's first commit, before any run
([SR28](../standing-rules.md#sr28)):
- *Where*: production bundles ([SR22](../standing-rules.md#sr22)), every process alone,
  never beside an nx or Jest run; on a machine with performance and efficiency cores, each
  process is pinned to the performance cores and its affinity read back and reported.
- *The rule timed*: 100 calculations `c0` to `c99`, each `a.b.c + <i>`, over facts
  `{ a: { b: { c: 1 } } }`, `debug` off.
- *The deciding arm*: the names read on every run, against the same commit's bundle with
  the read hook attached only under `debug` (§ 3.6's fallback, that one change).
- *The control*: the bundle with the names read on every run against a copy of itself, in the same run.
- *Reported, not deciding*: the rule with its trace against the same fields evaluated bare
  through `call`; the context built per run against one built once; `debug` on with
  `maxTraceItems` at `0` against `eval-core`'s default.
- *Shape*: 12 rotations, arm order alternated, one process per bundle and arm; each
  process warms up for 2 s and times 8 s, its figure the median time per run over 1-s
  windows; paired within each rotation.
- *Void*: the control meets the cost test below, or its paired median delta exceeds ±3%. A
  void run is repeated and reported, not dropped.
- *A cost*: a paired median delta above +10% with at least 10 of 12 rotations positive
  (about 1.9% under the null).
- *Memory*: in each rotation, one process per bundle, names read on and off, each alone: it
  builds the timed rule's result 1,000 times and keeps them, calls `gc()` under `--expose-gc`
  before and after, and its figure is the `heapUsed` difference over 1,000. The arm's figure is
  the median of the 12 paired ratios, on over off; a cost is that median above 1.5.
- *Decision*: a cost in time on the deciding arm, or in memory, moves the names read under
  `debug` (§ 3.6); otherwise they stay on every run. Each arm's figure is recorded; none is
  published before SR22 holds. § 3.6 decides the names read alone: the trace is bound from
  0.1.0, so its cost against bare `call` is reported, not decided.

Reported: with the read hook on, a fact's getter read by bare name runs twice per read
([A68](../backlog-retired.md#a68)).

**The run**, step 5's timing commit (12.5e), 2026-11-26, 22:32:29–22:47:35 local (UTC−5); the
pack is `ng-eval-12.5e.zip` (`m5e`), its harness in `bench/`, the run in `run.log` and
`run.jsonl`, the dry run in `dry.log`. **Valid at the first run; the deciding arm is a cost, so
the names read move under `debug`.**

- **The harness**, as run:

  ```text
  node 26.4.0, plain Node against the production bundles (fesm2022), @angular/compiler imported first (finding 25)
  child process = one bundle × one arm; children run one at a time (spawnSync); 7 timed + 2 memory per rotation
  bundles: D = ca8adf2's eval-rules; D′ = a byte copy of D; F, G, H = D with one edit to evaluate-rule.ts each;
    one eval-core bundle, ca8adf2's, beside each
  F: the tracker created and installed only under debug; namesRead [] without it
  G: createRuleContext(input.facts) cached in a module-level WeakMap keyed by the facts object
  H: under debug, { maxTraceItems: 0 } in place of {}
  rule: id 'm5e', calculations c0..c99, each a.b.c + <i>; facts { a: { b: { c: 1 } } }, one object per process
  compileRule once per process; one evaluation = evaluateRule(rule, { facts }), status 'completed' checked
  B: the same 100 texts, parse(text, { ...defaultParserOptions, allowAwaitOutsideFunction: true }) and
    compile once per process; one evaluation = call(fn_i, EvalState.fromContext(facts)) for i = 0..99,
    each on a state of its own, eval-core's default options
  arms: D, D′, F, B, G with debug off; Dd = D and H with the rule's debug: true
  loop: rotation 1..12 → arm (odd: D, D′, F, B, G, Dd, H; even: H, Dd, G, B, F, D′, D) → memory (odd: D, F; even: F, D)
  one untimed evaluation, its calc hashed (SHA-256 of its JSON) and checked against D's; then warm-up 2 s, untimed
  then 8 windows of 1 s, each timed by process.hrtime.bigint(); µs per evaluation per window
  per process: the median of its 8 windows is the figure
  pair, per rotation: control (D′ − D)/D; deciding (D − F)/F; reported (D − B)/B, (D − G)/G, (Dd − H)/H
  per pair: median of the 12 deltas; positive = delta > 0
  cost: median > +10% and ≥ 10 of 12 positive; void: the control meets the cost test, or |median| > 3%
  memory, node --expose-gc: gc(); heapUsed; 1,000 evaluations kept in an array; gc(); heapUsed;
    the figure (after − before)/1,000; the arm's figure the median of the 12 ratios D/F; cost: above 1.5
  ```

- **The machine.** A laptop, Intel Core i7-13700H, 14 cores and 20 threads, 31.7 GB. On mains
  power (`Win32_Battery` status 2), the battery at 100%; Windows power plan Balanced. Node 26.4.0.
  **The affinity mask was `0xFFF`**, logical processors 0 to 11: `bench/cpusets.ps1` reads
  `GetSystemCpuSetInformation` (kernel32) and gave efficiency class 1 for logical 0 to 11 (six
  cores, two threads each) and 0 for 12 to 19 (`cpusets.log`). The harness was started by
  `cmd /c start /affinity FFF node bench/harness.mjs`, and every child inherited the mask. Each
  process read its own mask back while it ran, the harness at its start and each child before its
  warm-up, by `(Get-Process -Id <pid>).ProcessorAffinity` in a `pwsh` child, and stopped the run
  on any other value: all 109 read 4095 (`0xFFF`). The Nx daemon was stopped before the run, and
  no nx, Jest or build process ran during it. Two processes not started by this run were present:
  the agent session's CodeGraph MCP servers, and an `npx serve` static server started at 21:49
  local, which had used 0.53 CPU-s in total by the run's end. The control is within ±3%, so neither
  voids the run. Absolute figures moved between the dry run and this one (D 205.8 µs, then 269.5 to
  334.0 µs), so only the paired deltas within this run are compared.

- **The bundles**, SHA-256 of each `fesm2022` file (`bundles.txt`), all built before the harness
  started, under the git-ignored `dist/m5e-bench/`, deleted after. Each variant was one edit,
  built with `npx nx build eval-rules --skip-nx-cache`, copied out, and reverted with
  `git checkout --`, `git status` clean before the next (`bench/variants/*.patch`):

  | Bundle | SHA-256 | Bytes |
  | :--- | :--- | ---: |
  | `eval-core`, every folder | `e37e53f3bd3ec7156e84830fc3558d52d4da0a124d7b200cfe61657dee76b252` | 362,193 |
  | D and D′ | `80efa771c6f5e644dfa6b17421eb023f70e905ec14e8fe1d8644080670bec9d3` | 77,115 |
  | F | `9c2bcb3de1d2209ed6bd040e72af637a619ec3e7ce6b9eac599cdd48b6be589a` | 77,167 |
  | G | `8a4279fc4bad9249bb1d8f411d54b8fb3578eab04dd37013f9c8c9c66b4c9470` | 77,322 |
  | H | `e14e6047db0e1f0b8fe3b844474d1116d83fc93080c7cc0ed631ce3bb3b2e8ee` | 77,133 |

  D and D′ are equal; D, F, G and H differ pairwise; the `eval-core` bundle the later builds wrote
  hashed equal to the first.

- **The arms.** Deltas in %, rotations 1–12:

  | Arm | Pair | Deltas | Median | Positive |
  | :--- | :--- | :--- | ---: | ---: |
  | control | (D′ − D)/D | 0.4, −6.0, 8.3, 10.4, 6.3, 15.9, −23.0, 0.7, −6.7, −9.5, −13.5, 5.9 | +0.55% | 7 / 12 |
  | deciding: names read on every run against under `debug` | (D − F)/F | 179.2, 159.1, 170.6, 120.6, 154.6, 130.0, 215.4, 149.6, 139.1, 197.5, 138.0, 133.6 | +152.08% | 12 / 12 |
  | reported: the rule against bare `call` | (D − B)/B | 116.5, 99.4, 92.5, 74.0, 88.6, 100.4, 148.6, 104.3, 86.0, 129.0, 109.5, 88.1 | +99.88% | 12 / 12 |
  | reported: the context built per run against once | (D − G)/G | 5.9, −7.5, 4.0, 5.6, −7.5, −6.9, 3.3, 4.7, −4.9, 22.6, 17.2, 3.7 | +3.86% | 8 / 12 |
  | reported: `debug` on, `maxTraceItems` default against `0` | (Dd − H)/H | 30.0, 43.2, 38.2, 17.0, 17.4, 27.4, 24.2, 33.8, 58.2, 30.4, 16.0, 25.5 | +28.70% | 12 / 12 |

  Per-process medians, µs per evaluation of the 100 fields, rotations 1–12: D 321.8, 286.9,
  323.3, 278.0, 291.0, 274.4, 269.5, 286.8, 307.3, 333.6, 314.8, 334.0; F 115.2, 110.7, 119.5,
  126.0, 114.3, 119.3, 85.5, 114.9, 128.5, 112.1, 132.3, 143.0. The control's spread, −23.0% to
  +15.9%, is wider than A45's; its median and its 7 of 12 meet the void rule as written. Every
  arm's untimed `calc` equalled D's in every rotation, G's included, so the G arm ran. Each arm
  reached its edit on its untimed run in every rotation (`run.jsonl`'s `shape`): the first
  entry's `namesRead` was `[]` under F and `["a", "a.b", "a.b.c"]` under D; its `evalTrace` held
  0 items under H and 7 under Dd.

- **Memory.** Bytes retained per result, D 24,257.3 to 24,258.3 and F 20,142.2 to 20,143.8 over
  the 12 rotations; the ratio D/F 1.2042 or 1.2043 in each, its median **1.204**, not a cost
  (1.5).

- **The decision**, by the rule: the deciding arm's +152.08% with 12 of 12 positive is a cost in
  time, so **the names read move under `debug`** (§ 3.6). The change, `namesRead` under `debug`
  with its type, its JSDoc and the CHANGELOG line (the second review's note), is the next
  commit's. No figure is published in this commit.

**Step 5's first commit's review** (no Critical, no Important); its minors, recorded, not fixed:
- M-1: "wrote `1`, which shows no write" in the twelfth record reads as "nothing was written"; meant: a prototype check cannot see a write of `1`.
- M-2: *The control*'s "the deciding bundle" is ambiguous, as the deciding arm has two bundles; name the one copied.
- M-3: *Memory* states its threshold, not how its figure is formed: processes per bundle, alone or per rotation, and the statistic.
- M-4: the exit criteria name the trace against bare `call` first, which the rule only reports; it does not say that § 3.6 decides the names read alone.
- M-5 (SR47): the new text cites the pack's logs without naming the pack; the commit body names it and its SHA-256.

M-1 to M-5 fixed by step 5's second commit; the decision rule amended there, before any run.

**Step 5's second commit's review** (no Critical; it stopped on I-1, a sentence `m5b`'s `namesread.log` measured false):
- I-1, fixed: the `namesRead` sentence (`rule-trace.ts`, the CHANGELOG) said "no function" and listed fewer paths than every path keeps; measured, a function the facts hold is in it, and `event`, a fact named as an arrow's parameter and what a function an earlier field gave reads are not. Rewritten as what every path keeps, with three rows; step 7's README follows the rewritten sentence, not § 3.6's shorter list.
- I-2, recorded, not fixed: `tracker.install`'s unsubscribe is discarded, so a function a field gives keeps its field's state's read hook active, and its tracker keeps every read of each later call; `off()` in the `finally` would end it.
- M-1: `at`'s "from the run's start to the field's start" and "a decision that matches no case has no such entry" have no row that goes red.
- M-2: under the read hook, a bare name's read of a fact calls its getter or a `Proxy`'s `get` twice, `getKey` resolving it again; outside `eval-core`'s contract (A49), for step 7's README and § 3.6's decision.
- M-3: a `'matched'` path is counted from the step list, on `compileRule`'s invariant that an accepted rule compiles every decision and case in order; a path on the compiled step would not need it.
- Notes: `evalTrace` publishes `eval-core`'s `EvalTraceItem` in this package's types; if § 3.6's decision moves the names read under `debug`, the timing commit changes `namesRead`'s type, its JSDoc and the CHANGELOG line.

I-2, M-1, M-3 fixed by step 5's third commit; M-2 measured there (`ng-eval-12.5c.zip`'s `getter.log`).

**Step 5's third commit's review** (it stopped on C-1, a sentence rows of `rule-trace.spec.ts` show false; one fix, the gate again, no second review):
- C-1, fixed: `namesRead`'s "each prefix of a member path" and "a name the facts do not hold" read as universal, false for `list.map` (a method hop) and `customer["tier"]`, which the arrow-parameter and computed-member rows pin; rewritten in `rule-trace.ts` and the CHANGELOG as the two measured examples, the exclusion sentence kept.
- I-1, recorded, not fixed: no row pins `at`'s "from the run's start"; an `at` on the absolute clock passes every row, and a row bounding `at` by the run's own elapsed time would go red.
- M-1: `off()` runs after the unwind and the entry; first in the `finally` it would come off whatever follows.
- M-2: the compiled `decide` step's `path` is read nowhere and no row sees it.
- M-3: A68's entry does not say that its fix must replace the I-2 row's witness, which counts A68's second getter call.
- M-4: the spec names the pack `m5c`, the plan and A68 `ng-eval-12.5c.zip` (SR47).
- M-5: the README's ", and its trace" follows a list already closed, and its "its" is ambiguous.
- M-6: A68's Kind "defect" is outside the register's vocabulary.
- I-1 and M-1 to M-6 fixed by step 5's follow-up commit, 12.5d (`ng-eval-12.5d.zip`).
- 12.5d's patch review: the I-2 describe's title still said the hook comes off after the entry; renamed by 12.5e.

**Step 5's timing commit's review** (no Critical, no sentence shown false by the data; recorded, not fixed):
- I-1 (SR47): the battery and power-plan readings, the `npx serve` process's start and 0.53 CPU-s, the stopped Nx daemon and the CodeGraph servers are in no file of `m5e`; they were read by hand.
- I-2 (SR23): `shape` witnesses F's, H's and Dd's edits, not G's: G's untimed run is its process's first, a cache miss, and no field of `run.jsonl` shows a later hit; D′ and B have no edit.
- I-3: B keeps `eval-core`'s default trace and builds a context per field, which D's fields with `debug` off do not, so +99.88% understates the rule's cost over bare `call`; reported, not deciding.
- M-1: "its median and its 7 of 12 meet the void rule as written" reads as void; meant: they do not meet the void test.
- M-2: the dry run's shape (1 rotation, 1 s warm-up, 1 s timed) is not stated, and its log's "decision" cannot fail on one rotation.
- M-3: the dry run's lower D is better explained by its single first window (each arm's first window is 0.82–0.92 of its process median in `run.jsonl`) than by the machine moving.
- M-4: the harness block's "one evaluation = evaluateRule(rule, { facts })" builds the input once per process, not per call.
- M-5: F freezes a new `[]` per field; a fallback that omits `namesRead` without `debug` would make the deciding delta larger, not smaller.
- M-6 (SR5): with the hook under `debug`, A68's reach changes, so the next commit updates its entry.

M-6 fixed by step 5's fifth commit; I-1, I-2, I-3 and the other Minors recorded, not fixed: the run is not repeated.

**Step 5's fifth commit's review** (no Critical, no sentence shown false; recorded, not fixed):
- I-1: the failed-run row now runs with `debug` off, so no row pins `namesRead`, `evalTrace` and `evalTraceTruncated` on the entry of a field that threw under `debug`; an entry that built them only from a value would pass every row.
- I-2 (SR5, SR26): A68's entry names the I-2 row as the one its fix leaves without a witness, and not the debug-off getter row, which also counts A68's second call (4 under a read hook, 2 once A68 is fixed).
- M-1: `rule-trace.spec.ts`'s `field` helper lacks a space after the comma before `evalTraceTruncated`.
- M-2 (SR16): P1 changes two mechanisms, the tracker on every run and `namesRead` on every run; its reds are read apart by row ((a) an own key, (b) a getter count), and no probe changes the tracker alone.
- M-3: `evaluate-rule.ts`'s `tracker ? … : []` under `debug` has a branch no run takes, there for the type checker.
- M-4: § 3.6's two rewritten sentences of the fifth commit's sweep run past the file's line width.
- M-5: § 3.6's README sentence was rewritten by the prompt's item 5, not by the sweep; the old "no … function" was already false (I-1 of the second commit's review).
- M-6: `rule.ts`'s `debug` JSDoc, "Expression-level detail in the trace", does not name `namesRead` or the read hook it now also governs.
- M-7: under `debug`, `namesRead` follows `at` in the entry's key order.

I-1, I-2, M-1, M-3, M-4 and M-6 fixed by step 6's first commit (12.6a); M-2, M-5 and M-7 recorded, not fixed.

- **Outcome** (2026-11-27, Revision 7). The run's trace, `RuleTrace` and `RuleTraceEntry`, in six
  commits, 78e254c, a6f0b27, b83fd90, ca8adf2, ba89ba6 and 3d6ed8f (12.5a to 12.5f): `eval-rules`
  505. The timing commit (12.5e) measured the names read on every run at +152.08%, 12 of 12
  positive, a cost, so the fifth commit (12.5f) reads them under `debug` only. The step fixed no
  register entry and opened A68. Written by step 6's progress sweep (2026-11-27); the step's own
  commits wrote none.

### Step 6 — The tests runner and the registry

**Files**: `src/lib/rule-test.ts`, `src/lib/rule-registry.ts`, their specs, the barrel and its
specs, `CHANGELOG.md`, and the README's `## What it exports`; 12.6b adds `evaluate-rule.ts`,
whose `internalsOf` it exports to `rule-test.ts`, and, for A69, `docs/backlog.md`,
`docs/backlog-history.md` and `docs/backlog-in-flight.md`; 12.6c adds `compile-rule.ts`, whose
`readOptions`, `compileWithSettings` and `Settings` it exports to `rule-registry.ts`.

A registry is constructed with its compile options and holds one set. What a compile gives
depends on them, so a registry that took options per call and keyed by id and text would hand a
rule compiled with statements on to a caller who asked for them off. That is
[A34](../backlog-retired.md#a34)'s shape, in a cache this library owns.

A test is stored apart from its rule and holds the inputs and the expectations, and no function;
a rule may call a declared one (§ 8 q6). So `runRuleTest` takes the host's implementations as a
third argument, by name, as `evaluateRule`'s input does (§ 8 q22).

**The shapes**, written by step 6's first commit (12.6a), before the code; bound from 0.1.0
([SR12](../standing-rules.md#sr12)):

- `RuleTest` is the design's `{ ruleId, given, expect }`
  ([§ 2.7](design-session.md#27-trace-logger-debugger-tests-cache)): `ruleId`, the `id` of the
  rule it tests; `given`, `{ facts, event? }`, the input `evaluateRule` takes without its
  functions; `expect`, `{ calc?, labels?, effects?, skipped? }`. Any other own
  key of the test, of `given` or of `expect` throws, as `RuleInput`'s do: a misspelt expectation
  would otherwise pass.
- `runRuleTest(compiled, test, functions?)` throws when `test.ruleId` is not `compiled.id`, gives
  `functions` to `evaluateRule` as its input's, and lets what `evaluateRule` throws through. It
  returns a `RuleTestResult`: `passed`, the run's `result`, and, when `passed` is `false`, the
  first `difference`.
- A difference is `{ path, message, expected?, actual? }`. `path` names where, such as
  `calc.total`, `labels.tier`, `effects[1].args[0]`, `skipped` or `status`; `message` is for a
  person. `actual` is absent where the result holds no such name or index, `expected` where the
  result holds one the expectation does not, and at `status`.
- Compared in this order, the first difference ending the test: a run whose status is `'failed'`
  fails it at `status`; `skipped`, a boolean, against whether the status is `'skipped'`; `calc`
  and `labels`, each name the expectation lists, in its order, and no other; `effects`, the whole
  list, its length and each `{ name, args }` in order. Values are compared as JSON data: an array
  equals an array of the same length whose items are equal; an object equals a non-array object
  with the same own enumerable string keys whose values are equal, the expectation's keys first;
  any other value by `===`.
- `RuleRegistry` is constructed with `{ compile?, maxEntries? }`: `compile`, a
  `CompileRuleOptions` checked as `compileRule` checks it and copied, so a later change to the
  caller's object changes no compile; `maxEntries`, an integer from 1, default 500. Any other key
  throws.
- `registry.compile(text, version?)` takes the rule's JSON text and a `version` string, and
  returns what `compileRule(JSON.parse(text), compile)` returns; text that is not JSON throws
  `JSON.parse`'s error. Entries are keyed by the rule's `id`. With `version`, an entry stored
  under the same `version` is reused and the text is not compared, the caller's promise; without
  it, an entry stored without one from the same text is reused. A reuse returns the stored result
  object and makes the entry the most recently used. Any other request compiles: a result with no
  problem replaces the id's entry, the least recently used evicted past `maxEntries`; a result
  with problems is not stored, and removes the id's entry.
- `registry.invalidate(id)` removes the id's entry, if it has one.
- `skipped` is whether the filter skipped the run, not a list of skipped calculations: a reading
  of the design's word (its node status "skipped by filter"), confirmed by the maintainer before
  this commit.

**12.6b's decisions**, where the shapes leave a reading open (P-1 where marked):
- The checks run in this order, each a `TypeError` naming `runRuleTest`: 1, the rule, by
  `internalsOf`'s check and message, `evaluate-rule.ts` exporting it to `rule-test.ts` and not
  from the barrel; 2, the test, then its `given`, then its `expect`, each a non-null non-array
  object whose every own key, by `Reflect.ownKeys`, is one its shape defines, and which inherits
  none of them, `functions` in `given` saying to pass them as the third argument; 3, `expect`'s
  fields by type alone, `calc` and `labels` objects, `effects` an array, `skipped` a boolean, their
  contents not checked; 4, a `ruleId` that is not the rule's `id`, the message naming both. Then
  `evaluateRule`, whose throws pass through.
- Each field is read once, as an own property, and the value read is the one used; an own field
  whose value is `undefined` is absent (P-1: it is neither checked nor compared).
- A path names a key that matches `/^[A-Za-z_$][A-Za-z0-9_$]*$/` as `.key`, and any other as
  `[` its `JSON.stringify` `]`; an index as `[i]`.
- `effects`, and any array a value holds, is walked index by index up to the longer side's
  length: an index one side lacks is a difference with that side absent, and an index both hold
  is compared deep. A non-array object is compared at the expectation's own enumerable string
  keys, in its order, then at the result's others, whose `expected` is absent; at the top level,
  `calc` and `labels` stop after the expectation's names.
- The comparison is by own enumerable string keys: a value's prototype and class are not
  compared, and a name it inherits is not one of its keys, so a `Date`, a `Map` or a class
  instance is compared by those keys alone. This narrows the shapes' "as JSON data", which the
  shipped sentences do not use.
- `'inactive'` is compared like any status other than `'failed'`: an empty expectation passes, and
  a listed calculation fails with its `actual` absent.
- A value of the result is read as it is compared, so a host getter runs then, and what it throws
  passes through `runRuleTest`.

**12.6c's decisions**, where the shapes leave a reading open:
- `compile-rule.ts` splits `compileRule` into `readOptions` and `compileWithSettings(rule,
  settings)`, `compileRule` being `compileWithSettings(rule, readOptions(options))`, and exports
  both and the `Settings` type to `rule-registry.ts`, not from the barrel; `compileRule`'s
  behaviour and messages are unchanged. `RuleRegistry` keeps its state in `#` fields, and no
  member, public or `#`, takes a name that is a key of `SECURITY_ALLOWLIST` in
  `eval-core`'s `public-api.spec.ts`.
- The constructor: options `undefined`, or a plain object (`isPlainObject`: prototype
  `Object.prototype` or `null`), else a `TypeError` naming `RuleRegistry`. Every own key, by
  `Reflect.ownKeys`, is `compile` or `maxEntries`, else a `TypeError` naming the key and the two.
  Each field is read once, as an own property; an own field whose value is `undefined` is absent.
  `maxEntries`: `Number.isInteger` and `>= 1`, else a `TypeError`; default 500. `compile`: passed
  to `readOptions` once, at construction; its throws (`compileRule`'s, `Error` or `TypeError`,
  with `compileRule`'s messages) pass through; the `Settings` are kept.
- `compile(text, version?)`: a `TypeError` naming `RuleRegistry.compile` for a `text` that is not
  a string, then for a `version` that is not `undefined` and not a string (an empty string is a
  version). Then `JSON.parse(text)`, whose error passes through. These throws change no entry.
- The key: the parsed value's own `id`, when the parsed value is a non-null non-array object and
  that `id` is a string; else no key.
- Reuse: with a `version`, when the key's entry was stored with the same `version`, the text not
  compared; without one, when the key's entry was stored without a `version` from the identical
  string. A reuse moves the entry to most recently used and returns the stored result object.
- Otherwise `compileWithSettings(parsed, settings)`. A result that is `ok`: the result object and
  its `problems` array are frozen, `{ result, version, text }`, the text only when there is no
  `version`, is stored in place of the key's entry as the most recently used, and the least
  recently used is evicted while the size is over `maxEntries`; it is returned. A result that is
  not `ok`: the key's entry, if any, is deleted, nothing is stored, and it is returned, not frozen.
- `invalidate(id)`: a `TypeError` naming `RuleRegistry.invalidate` for an `id` that is not a
  string; else the entry, if any, is deleted; it returns `undefined`.
- One `Map` holds both the lookup and the recency (`delete`, then `set`). Nothing else is promised
  about the order.

Commits: 12.6a, step 5's fifth commit's review and these shapes; 12.6b, `rule-test.ts`; 12.6c,
`rule-registry.ts`.

**12.6b's record** (`ng-eval-12.6b.zip`, the pack `m6b`): `rule-test.ts`, `runRuleTest` and the
types `RuleTest`, `RuleTestResult` and `RuleTestDifference`, exported from the barrel;
`internalsOf` exported from `evaluate-rule.ts` to `rule-test.ts` only. `rule-test.spec.ts` adds
44 rows, T1 to T44 in `m6b`'s `predictions.txt`: `eval-rules` 506 → 550, the other four
unchanged. Thirty probes, P1 to P30 (`probes.py`, pinned as `P1.patch` to `P30.patch` in
`probes.sha256`), each applied alone against the whole `eval-rules` suite on the final tree; each
turned red exactly the rows its prediction names, and every row is red under at least one
(`probe-table.txt`).

**12.6b's review** (one review, then one fix round, the two-round rule):
- C-1, fixed by rewording: the README's and the CHANGELOG's throw sentences said `runRuleTest`
  throws for any shape `RuleTest` does not describe and for any field of the wrong type; measured,
  an inactive rule's test with `given: {}` or `given: { facts: 5 }` passes, and `labels`' and
  `effects`' contents give a difference, not a throw. Both now list what is checked, and say that
  `given` is left to `evaluateRule`, which checks no input of an inactive rule.
- I-1, fixed by rewording: "values as JSON data" and "`actual` is absent where the result holds no
  such name" claimed more than the comparison does (a `Date` against another `Date`, `{}` against
  a `Map`, an inherited `message`); the CHANGELOG and the JSDoc now state the rule by own
  enumerable string keys, prototype and class not compared.
- I-2, recorded as [A69](../backlog-retired.md#a69), no code change: the comparison recurses once per
  level, so a deep or cyclic pair throws a `RangeError`; stated in the README, the CHANGELOG and the
  JSDoc, and witnessed by the cyclic row, which P30 turns red.
- M-1, fixed: `internalsOf`'s missing space after `=`.
- M-2, recorded, not fixed: `expect.calc` or `expect.labels` as a `Map`, a `Date` or a class
  instance passes the object check and compares nothing; only a JavaScript caller reaches it.

**12.6c's record** (`ng-eval-12.6c.zip`, the pack `m6c`): `rule-registry.ts`, the class
`RuleRegistry` and the type `RuleRegistryOptions`, exported from the barrel; `compile-rule.ts`
split into `readOptions` and `compileWithSettings`, exported with `Settings` to
`rule-registry.ts` only, `compileRule`'s behaviour gated by the existing suite.
`rule-registry.spec.ts` adds 35 rows, R1 to R35 in `m6c`'s `predictions.txt`: `eval-rules`
550 → 585, the other four unchanged. Thirty probes, P1 to P30 (`probes.py`, pinned as `P1.patch`
to `P30.patch` in `probes.sha256`), each applied alone against the whole `eval-rules` suite on the
final tree; each turned red exactly the rows its prediction names, and every row is red under at
least one (`probe-table.txt`). P8, a request without a `version` matched by its text alone, is two
edits of one mechanism: its one-edit form turns no row red, since an entry stored with a `version`
holds no text, so the probe also stores the text in every entry.

**12.6c's review** (one review, then one fix round, the two-round rule): no Critical and no
Important finding, and no counterexample to a shipped sentence.
- M-1, fixed: the row "applies them to every compile: statements on, then off" compiled once per
  registry; it now compiles a second rule on the `statements: true` registry.
- M-2, fixed by step 6's progress sweep: in the README's and the CHANGELOG's last sentences,
  "`compile` throws" named the method two sentences after `compile` names the option; they now say
  `registry.compile` and `registry.invalidate`.
- M-3, fixed: § 4's step 6 row lacked `compile-rule.ts` (12.6c).
- M-4, fixed: § 5's step 6 rows lacked `RuleRegistryOptions`, and `RuleTestDifference` since
  12.6b.
- Noted, not changed: every rule one registry compiles shares its `Settings`' `functions` and
  `effects` arrays in its internals, which are only read; a reuse still runs `JSON.parse` on the
  whole text, and an entry stored without a `version` keeps its text; `CLAUDE.md`'s line on what
  `eval-rules` exports predates 12.6b, and is outside this commit's files.

**12.6e, A69's fix** (its own commit after the step, before step 7; `ng-eval-12.6e.zip`, the pack
`m6e`): `rule-test.ts` bounds the comparison at a depth of 100 (`MAX_DEPTH`), a name of `calc` or
an item of `effects` being at depth 1, and throws a `RangeError` naming `runRuleTest` and the path
where it reaches a value both sides hold deeper; a cycle is bounded, not detected, and a fixed depth is used,
never a measured stack threshold. `rule-test.spec.ts`: the cyclic row now expects that message,
and five rows are added, N1 to N6 in `m6e`'s `predictions.txt` with the cyclic row as N1:
`eval-rules` 585 → 590, the other four unchanged. Five probes, P1 to P5 (`probes.py`, pinned as
`P1.patch` to `P5.patch` in `probes.sha256`), each applied alone against the whole `eval-rules`
suite on 4029cd88, the tree before the review's rewording, which changed comments only; each
turned red exactly the rows its prediction names, and every row is
red under at least one (`probe-table.txt`). A69 is retired.

**12.6e's review** (one review, then one fix round, the two-round rule): no Critical.
- I-1, fixed by rewording, no code change: "throws a `RangeError` where the test and the result
  both hold a value deeper than that" claimed the throw wherever such a pair exists; measured, a
  difference the comparison reaches first ends it, so `{ a: 2, b: nest(100, 1) }` under `calc`
  against `{ a: 1, b: nest(100, 1) }` gives the difference at `calc.a`, and a `skipped` mismatch
  gives that difference. The README's, the CHANGELOG's and both JSDoc sentences, A69's retired
  entry, `backlog-in-flight.md` and this record now say it throws where the comparison *reaches*
  such a value. The rewording changes comments in `rule-test.ts` and no code; the probes ran on the
  tree before it.
- M-1, recorded, not fixed: a hole of a sparse array at depth 101 on both sides throws "both hold",
  though neither side holds a value there; at depth 100 or less a hole compares as `undefined`.
- M-2, noted, not changed: a cyclic pair listed before a name whose values differ throws, since the
  comparison is depth-first in the expectation's order; "a cycle included" covers it.
- M-3, noted, not changed: the README's and the CHANGELOG's "It compares values" follows a sentence
  whose subject is what `evaluateRule` throws; `runRuleTest` is the paragraph's "It", and the
  rewording keeps it.

**Exit criteria**
- A test of a rule that calls a declared function passes with the implementation given as the
  third argument, and throws as `evaluateRule` does when it is missing. *Wrong implementation*: a
  runner that stubs a missing function, under which a test passes on a value no host computes.
- A test passes, and fails naming the first difference, for each of `calc`, `labels`, `effects`
  and `skipped`. *Wrong implementation*: a comparison that passes when `expect` names a key the
  result lacks.
- The registry returns the **same** compiled object for the same id and text, asserted with
  `toBe` ([SR41](../standing-rules.md#sr41)); a different text under the same id compiles again;
  a `version` match reuses without comparing text, which the README states as the caller's
  promise ([SR44](../standing-rules.md#sr44)); the 501st id evicts the least recently used, and a
  read refreshes recency. *Probe*: key by id alone; the changed-text row goes red.
- A rule that does not compile is not cached as compiled: a second request for it reports its
  problems again.
- **Outcome** (2026-11-27, Revision 7). The tests runner, `runRuleTest` with `RuleTest`,
  `RuleTestResult` and `RuleTestDifference` (12.6b, e947b05), and the registry, `RuleRegistry`
  with `RuleRegistryOptions` (12.6c, 4200101), by the shapes 12.6a wrote (e9d4cd0): `eval-rules`
  585. The gate on 4200101: `eval-core` 3566, `eval-signals` 478, `eval-forms` 394 and `demo` 23;
  doc-links 448 files, 3401 links, 0 dangling; release-tags 57 rows, 67 tags, 0 failing. The step
  fixed no register entry and opened A69. This bullet is the progress sweep's (2026-11-27), which
  also fixed 12.6c's M-2. A69 was fixed after the step by its own commit, 12.6e: `eval-rules` 590.

### Step 7 — The README

**Files**: `modules/eval-rules/README.md`, `src/lib/readme-examples.spec.ts`, `CHANGELOG.md`, and
`tools/published-links.txt` if the README links into the repository. 12.7t adds
`evaluate-rule.spec.ts` and `docs/backlog.md`'s F35, and 12.7c `src/lib/pattern.ts`' JSDoc and
`src/export-list.spec.ts`' allowlist; 12.7e `src/lib/rule-trace.ts`' and `src/lib/rule-result.ts`'
JSDoc; and 12.7f `src/lib/rule-test.spec.ts` and the progress sweep's `CLAUDE.md`, `ROADMAP.md`,
`docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`.

Revision 4 had this step and the release commit as one. Revision 5 split them, so that step 8's
demo pages can name the README's headings before the version is set.

**Commits** (decided 2026-11-28, under the 2026-11-25 working rules: one review and one fix round
at most for each). Step 7 is seven commits, each with its gate:

- **12.7a**, the opening and the sections: `## Install` with the command and the peers,
  `## Sibling packages`, `## Security`'s two statements, and the paragraphs `## What it exports`
  held, moved verbatim under the section headings below. `## Problem codes` stays a section of
  its own: `public-api.spec.ts` reads its table by that heading. No spec changes.
- **12.7t**, between 12.7a and 12.7b: `evaluate-rule.spec.ts`' getter among the functions typed
  as a function, the one `TS2322` that `tsc` on the spec config printed for this package's specs
  on 2026-11-28 ([F35](../backlog-retired.md#f35) records the run). No row changes.
- **12.7b**, the format and the quick start, with `readme-examples.spec.ts`: a case for each
  block, and the block counts. Its review reads 12.7a's new sentences too, since 12.7a was
  applied without the `code-reviewer`.
- **12.7c**, an example for each function's section, and `### The result` and `### The trace`,
  each example with its case.
- **12.7d**, `## Limits`: the list below, each limit with its witness.
- **12.7e**, the CHANGELOG entry read against the README, § 3.8 read again against the `.d.ts`,
  and the claim → witness table completed for the CHANGELOG entry.
- **12.7f**, the row 12.7e's table found missing, `runRuleTest`'s comparison by own enumerable
  string keys, with its probes and the `code-reviewer`, which reads 12.7e's sentences too; then
  this step's Outcome, and the progress sweep.

**The headings**, in order, fixed here so that step 8's pages can name one a later commit adds:
Install; Sibling packages; Security; Quick start; The rule format; Compilation — `compileRule`;
Problem codes; Evaluation — `evaluateRule` and `evaluateInit`, with The result and
The trace below it; Testing — `runRuleTest`; Caching — `RuleRegistry`; Limits. 12.7a writes
Install, Sibling packages, Security, the four function sections and Problem codes.

- The README opens as the other three do, documents the format, the two functions, the result,
  the limits, and states that rule text is untrusted and the registered functions are the
  boundary.
- Its limits, each scoped to the fixture its witness runs:
  - an unknown name reads `undefined` (finding 13);
  - a fact held under a reserved name, or under a declared function's, is not reachable from a
    rule (finding 6), and under `colonIdentifiers` neither is one whose name starts with a
    reserved name and a colon (§ 8 q16);
  - evaluation time and memory are not bounded, with the regular expression as the example and
    the iteration budget as what is (finding 9, [A62](../backlog.md#a62));
  - a copy a built-in makes cannot be changed in place, with the two forms that can
    (finding 16);
  - a function the host supplies, among the facts, the event or the functions, can write,
    `Reflect` among them (finding 17; 12.7b's review, I-1);
  - `eval-core` refuses a call of a host function by its source text (finding 11, § 8 q13);
  - which objects are read as facts, an object of another realm not among them (finding 26);
  - a refused write's right side has run (M2);
  - an effect's argument is the host's own object;
  - a promise is not awaited, and a field whose value is an instance of `Promise` fails the
    run; a thenable that is not one is a value (§ 8 q14, finding 27);
  - names are compared as written, and `compileRule` throws for `caseInsensitive` (§ 8 q21);
  - an effect item is one call, whatever `statements` is (§ 8 q20);
  - an Angular build is required, and nothing is promised about plain Node (§ 8 q23,
    [A63](../backlog.md#a63));
  - a `version` match is the caller's promise.
- Every example has a case that fails under the wrong library ([SR30](../standing-rules.md#sr30)).
- A claim → witness table for every sentence of the README and the CHANGELOG entry
  ([SR21](../standing-rules.md#sr21)), each sentence scoped to the fixture its witness runs
  ([SR45](../standing-rules.md#sr45)).
- § 3.8 is read again, row by row, against the `.d.ts` the build emits.

**Exit criteria**: the gate green on the committed tree; the README counts pinned; the review
finds no shipped sentence wider than its witnesses. The version stays `0.0.0`.

**Claim → witness, 12.7a** ([SR21](../standing-rules.md#sr21)). The paragraphs moved verbatim keep
the rows of the commits that wrote them (step 3's for Problem codes; 12.6b, 12.6c and 12.6e for
the functions' paragraphs), and [SR39](../standing-rules.md#sr39)'s re-read of each where it
lands found no word whose antecedent the move changed.

| README sentence | Witness |
| :--- | :--- |
| Not published; at 0.0.0; the first release 0.1.0 | `modules/eval-rules/package.json`'s `"version": "0.0.0"`; `release-tags.mjs` has no row for the package |
| The install command | None while the package is not on npm: held by review. Step 9 removes the "not published" paragraph above it |
| The demo site runs examples from this README in the browser, each page with a link to the section it comes from (step 9, 12.9a, in place of the paragraph two rows up) | `apps/demo/src/app/registry.ts`' four entries whose `readme` is this README, at `quick-start`, `the-trace`, `testing--runruletest` and `problem-codes`; `registry.spec.ts`, "links each entry to a heading of its README". The site serves them from step 10's deploy |
| The peers and their ranges | `public-api.spec.ts`, "quotes every peer in ## Install, and every quoted range as the manifest declares it" |
| `@angular/core` is not one: this package imports nothing from it | `git grep -c "from '@angular/core'" -- 'modules/eval-rules/src/**' ':!*.spec.ts'`: no hits (exit 1) |
| … and it is `eval-core`'s peer | `modules/eval-core/package.json`'s `peerDependencies` |
| The three sibling descriptions | For `eval-core`, its README's `## Supported syntax`; the other two are `eval-core`'s README's `## Sibling packages` lines, witnessed there |
| The sources for all four are in the repository | The four `modules/*/project.json` |
| A rule's expressions are `eval-core` expressions, and `SECURITY.md` applies to them | Held by review: a pointer |
| What a run is given reaches them as the facts, the event and the functions | `evaluate-rule.spec.ts`, "answers calc, event and a function from the run, not from facts of those names (finding 6)" and "binds a host function as given, and records an effect by its declared name" |
| Each function is the host's own code and runs with the host's privileges, whatever arguments a rule passes it | `evaluate-rule.spec.ts`, "writes through a host function, which is the host's code, as the CHANGELOG says (step 4 review, I-2)" |
| Give a rule only the functions you would let its author call | Advice: it claims nothing a row could fail |

**Claim → witness, 12.7b** ([SR21](../standing-rules.md#sr21)). `readme-examples.spec.ts` is new:
one case for `## Quick start`'s block, two for `## The rule format`'s sentences no other row runs
(three label rows and one `match` row), and the two block counts, 2 `ts` and 1 `sh`; the import
line under Compilation runs nothing, and `public-api.spec.ts` resolves its names. Each case was red
under a probe on 2026-11-28, run Claude-side on the README-example harness and again on the tree
by the run: the label check without `Number.isFinite` (the three label rows), a recorder that
drops its first argument (Quick start), the object pattern without `!Array.isArray(target)` (the
`match` row), one more `ts` fence (the `ts` count), and the `sh` fence as `bash` (the `sh`
count). The run is on Claude Code, and its `code-reviewer` reads 12.7a's sentences with these
([SR33](../standing-rules.md#sr33)). The `match` row's scalar line is not a contrast, as this
paragraph first said (12.7b's review, I-2): P6, a scalar that matches an array holding it, as a
Mongo query's does, reds that row by that line (12.7c's run, on its tree).

| README sentence | Witness |
| :--- | :--- |
| A rule is data, whose fields hold `eval-core` expressions as strings | `rule.ts`' expression fields are `string`; `compile-rule.spec.ts`, "an expression that is not a string" |
| `compileRule` checks a rule and compiles it once; `evaluateRule` runs it against facts | `readme-examples.spec.ts`, "completes the open order with its calculations, label and effect, and skips the paid one" |
| The block's printed values | The same case, asserting each |
| The calculations run in order, the decision takes its first truthy case's label, the output on that label runs its item | The same case; `evaluate-rule.spec.ts`, "runs when, then value, in order; a falsy when leaves the name unset", "labels by the first truthy if", "runs the items of each matching output, items and outputs in array order, each one call" |
| `notify` is declared as an effect, so its call is recorded in `effects` and not performed | The same case, which gives no implementation of `notify`; `evaluate-rule.spec.ts`, "binds a host function as given, and records an effect by its declared name" |
| Performing it is the host's | Advice: it claims nothing a row could fail |
| The second order does not match the filter, and the run is skipped | The same case; `evaluate-rule.spec.ts`, "gives 'skipped' for a match that misses, and runs no calculation" |
| A rule can be written in JSON and arrive as text, or in TypeScript, typed by `defineRule` | `rule-registry.spec.ts`, "returns the same result for the same id and text"; `define-rule.spec.ts` |
| Only `id` is required; a section that is absent is empty | `compile-rule.spec.ts`, "a missing id"; the Quick start case's rule, which has no `triggers`, `onInit` or `onError` |
| Every expression field is a string of expression text | `compile-rule.spec.ts`, "an expression that is not a string" |
| A field the table does not list is `unknown-field` | `compile-rule.spec.ts`, "a field the format does not list", "a field a calculation does not have" |
| `id`: a non-empty string, any text | `compile-rule.spec.ts`, "a missing id", "an empty id"; the Quick start case's `order-discount` |
| `name`, `description`: strings, not read | `compile-rule.spec.ts`, "a description that is not a string"; `CompiledRuleInternals` holds neither |
| `meta`: any JSON value, not read | `compile-rule.spec.ts`, "compiles a rule whose meta is %s"; `CompiledRuleInternals` holds no `meta` |
| `active` | `evaluate-rule.spec.ts`, "gives 'inactive', and runs nothing, the input's checks included"; `compile-rule.spec.ts`, "a flag that is not a boolean" |
| `strict`, and a decision's `strict` overriding the rule's | `evaluate-rule.spec.ts`, "fails the run when no case matches under strict: on the rule, and on the decision alone", "lets a decision turn strict off, on a strict rule, and on, on a lenient one" |
| `statements` | `compile-rule.spec.ts`, "lets the rule's statements override the compile option", "an item holding statements, with statements on (§ 8 q20)" |
| `debug` | `rule-trace.spec.ts`, "carries none with debug off", "carries it with debug on, and its truncation flag on a field that pushes more than 10,000 values" |
| `triggers` and `onError`: checked and compiled, not run; `onError` may read `error` | `compile-rule.spec.ts`, "compiles triggers and onError items, which nothing runs in this release (§ 8 q2)", "a trigger with no event", "error outside an onError item" |
| `filter` | `evaluate-rule.spec.ts`, "gives 'skipped' for a match that misses, and runs no calculation", "gives 'skipped' for a when that is falsy" |
| `onInit` | `evaluate-rule.spec.ts`, "runs the onInit items in order under the filter, and gives no calc and no label" |
| `calculations` | `evaluate-rule.spec.ts`, "runs when, then value, in order; a falsy when leaves the name unset" |
| `decisions`, and a case with no `if` always matching | `evaluate-rule.spec.ts`, "labels by the first truthy if", "labels by a case with no if, which always matches", "leaves the label unset when no case matches, by default" |
| `outputs`, and `is` as one label or a non-empty list of its decision's labels | `evaluate-rule.spec.ts`, "runs the items of each matching output, items and outputs in array order, each one call", "runs no item for a decision with no label"; `compile-rule.spec.ts`, "matches an output on one label and on a list", "an output is that no case has, as one label", "… in a list", "an output is that is an empty list" |
| A `name` is an identifier; a decision's is neither a calculation's nor another decision's | `compile-rule.spec.ts`, "a calculation name that is not an identifier", "a decision name with a colon", "a calculation and a decision with the same name", "two decisions with the same name" |
| A label is a constant: a string, a finite number or a boolean | `compile-rule.spec.ts`, "a case whose value is not a label"; `readme-examples.spec.ts`, "refuses %s as a label: a label is a finite number" |
| A case after a case with no `if` is `unreachable-case` | `compile-rule.spec.ts`, "a case after a case with no if" |
| An expression reads a fact by name, `calc.<name>`, `event`, and a declared function | `evaluate-rule.spec.ts`, "answers calc, event and a function from the run, not from facts of those names (finding 6)"; the Quick start case |
| Problem codes lists what `compileRule` refuses | A pointer |
| An effect item is one call of a declared effect, which the run records | `compile-rule.spec.ts`, "an item calling a function that is not an effect", "two effects joined by &&"; `evaluate-rule.spec.ts`, "binds a host function as given, and records an effect by its declared name" |
| A `match`: a scalar by `===`; an array any-of, over a value and over an array target | `pattern.spec.ts`, "matches a scalar by ===", "reads an array as any-of", "matches an array target by any of its elements"; `readme-examples.spec.ts`, "matches an array target by an array, and never by a scalar or an object" |
| An object matches an object that is not an array, by own keys, other keys ignored | `readme-examples.spec.ts`, the same case; `pattern.spec.ts`, "recurses into a nested object", "does not match a target that lacks a key the pattern names", "reads own properties only: an inherited constructor is not a match" |
| A `match` holds only values JSON can write, no `NaN` or infinity | `pattern.spec.ts`, "names every value that is not a pattern"; `compile-rule.spec.ts`, "a pattern holding a value JSON cannot write" |

**Claim → witness, 12.7c** ([SR21](../standing-rules.md#sr21)). It opens with 12.7b's review
corrections, decided 2026-11-28: I-2, the paragraph above, and `pattern.ts`' JSDoc, whose array
bullet read as a scalar matching an array target by its elements; M-2, "or a function", with its
case; M-3, "of a rule". M-4 is left: "or statements where `statements` is on" would be false of an
effect item, which is one call whatever `statements` is. M-5 records nothing: `backlog.md`'s index
holds F13's row, which links to `backlog-retired.md`, and the index covers both files. I-1 and M-1
go to 12.7d's `## Limits`. `readme-examples.spec.ts` gains seven cases: one for each block 12.7c
adds and for Compilation's, which was an import line and now runs; one for The result's sentences
no other row runs; and the function line's. `README_TS_BLOCKS` is 6. `export-list.spec.ts`'
`UNDOCUMENTED` is emptied, as its comment said step 7 would: The trace names `RuleTrace` and
`RuleTraceEntry`, the two it held (the run's first gate was red on them). Each new case, and
12.7b's `match` row, was red under a probe on 2026-11-28, Claude-side on the README-example harness
and again on the tree by the run, each probe run on `readme-examples.spec.ts` alone and red there
on one case (P8, P9 and P11 also change what other specs pin): P6 above (12.7b's `match` row); P7,
a function target read as an
object (the function row); P8, no `unreachable-case` (Compilation); P9, the run's `event` left
`undefined` (Evaluation); P10, no `'skipped'` entry (The trace); P11, a difference's `actual` taken
from the test (Testing); P12, any `version` reusing the stored entry (Caching); and P13, `calc`
frozen on a completed run alone (The result). The review (`m7c\review.md`) was PROCEED; its I-1
(this step's files), I-2 (the Caching comment, cut to what its case asserts), M-1 (the trace's
entries, not an entry for each thing reached) and M-2 (this paragraph) are amended in, and M-3 (two
short source lines) is left. `RuleTrace`'s JSDoc keeps M-1's wording, which `RuleTraceEntry`'s
kinds bound.

| README sentence | Witness |
| :--- | :--- |
| Only `id` is required of a rule | `compile-rule.spec.ts`, "a missing id" |
| An object matches an object that is not an array or a function, by own keys | `readme-examples.spec.ts`, "never matches a function by an object pattern, though the function has the key", "matches an array target by an array, and never by a scalar or an object"; `pattern.spec.ts`, "recurses into a nested object" |
| Compilation's block and its printed values | `readme-examples.spec.ts`, "returns both problems of the shipping rule, and no rule" |
| One call finds both problems, and why each is one | The same case |
| `compileRule` is told of a function by name, in its `functions` option, and each run's `functions` gives its implementation | `readme-examples.spec.ts`, "records onInit's effect from evaluateInit, and calls the declared function from evaluateRule"; `evaluate-rule.spec.ts`, "binds a host function as given, and records an effect by its declared name", "throws for a declared function with no implementation, before any field runs" |
| Evaluation's block and its printed values | `readme-examples.spec.ts`, the same case |
| `status`: `'inactive'`, `'skipped'`, `'completed'` | `evaluate-rule.spec.ts`, "gives 'inactive', and runs nothing, the input's checks included", "gives 'skipped' for a match that misses, and runs no calculation", "gives 'skipped' for a when that is falsy", "gives 'completed', its calc, its labels and its effects, frozen" |
| `'failed'`, such as a field that throws or a strict decision that matches no case | `evaluate-rule.spec.ts`, "keeps no effect when the last item throws, though earlier items recorded effects", "fails the run when no case matches under strict: on the rule, and on the decision alone" |
| The list is open, so a host handles a status it does not know | A statement about later releases and advice: held by review, as `## Problem codes`' open list is |
| `calc` and `labels` hold, by name, what the run reached, and are frozen | `evaluate-rule.spec.ts`, "gives a frozen, null-prototype calc", "leaves the label unset when no case matches, by default"; `readme-examples.spec.ts`, "freezes calc and labels, carries a trace, and an error on a failed run alone, on every status" |
| `trace` on every status; `error` on a failed run alone, what the run threw | `readme-examples.spec.ts`, the same case; `evaluate-rule.spec.ts`, "keeps no effect when the last item throws, though earlier items recorded effects", which asserts the error by identity |
| `trace` is `{ rule, entries }`, the run's entries in the order it reached them, a failed run's up to the failure | `rule-trace.spec.ts`, "holds the paths, the values, a skipped calculation, the matched cases and the names read, whole", "keeps a failed run's entries so far, the field that threw with its error and no value"; `readme-examples.spec.ts`, "gives the order-size run's entries, a skipped value and a matched case among them, in order" |
| A `path` is written as a problem's is, such as `decisions[0].cases[1]` | `rule-trace.spec.ts`, "holds the paths, …, whole"; the Compilation and trace cases, which name `decisions[0].cases[1]` each way |
| `'field'`: the `value` or the `error`, and `at` | `rule-trace.spec.ts`, "holds the paths, …, whole", "keeps a failed run's entries so far, …", "measures each at from the run's start to the field's start", "measures at from the run's start, not from the clock's origin" |
| Under `debug` only, `namesRead`, `evalTrace` and `evalTraceTruncated` | `rule-trace.spec.ts`, "gives no 'field' entry a namesRead", "carries none with debug off", "carries it with debug on, and its truncation flag on a field that pushes more than 10,000 values", "holds each prefix of a member path, in the order the field first read each" |
| `'skipped'` and `'matched'` | `rule-trace.spec.ts`, "holds the paths, …, whole", "gives a decision that matches no case its cases' if entries and no 'matched' entry"; `readme-examples.spec.ts`, the order-size case |
| The kinds are open | A statement about later releases: held by review |
| The trace is frozen, and holds a field's value by reference | `rule-trace.spec.ts`, "holds the paths, …, whole", which asserts the trace, its entries and each entry frozen, and "holds a field's value by reference: an object a field gave is that object" |
| The trace's block, and the sentence after it | `readme-examples.spec.ts`, the order-size case |
| A test's `calc` and `labels` are compared at the names they list, and `effects` as the whole list | `rule-test.spec.ts`, "contrast: does not compare a calc name the test does not list", "contrast: does not compare a label the test does not list", "fails at an effect the result has and the test does not list, with no expected" |
| Testing's block and its printed values | `readme-examples.spec.ts`, "fails the discount test at calc.discount, with the test's value and the run's" |
| Caching's block and its printed values | `readme-examples.spec.ts`, "returns the stored result for the same version, and compiles again for another" |

**Claim → witness, 12.7d** ([SR21](../standing-rules.md#sr21)). It opens with 12.7b's review
items left to it, decided 2026-11-28: I-1, the limit above on a function the host supplies, which
now names the event with the facts and the functions, as the `Reflect` row runs it; and M-1, the
Evaluation paragraph's sentence on a function a field gives, which now says that in the run its
names are the run's and points to `## Limits`. 12.7a's Security sentence was not false: "every
function in the context" covers the facts and the event. `## Limits` has no block, so
`README_TS_BLOCKS` stays 6; it links `SECURITY.md#call-sandboxing`, [A62](../backlog.md#a62) and
[A63](../backlog.md#a63), each added to `tools/published-links.txt`. `readme-examples.spec.ts`
gains three cases under `Limits`, for the sentences no other row runs. Each was red under a probe
on 2026-11-28, Claude-side on the README-example harness, each probe run on
`readme-examples.spec.ts` alone and red there: P14, each declared function bound with
`.bind(undefined)`, which reads as native (the source-text case); P15, facts behind a `Proxy`
whose `get` throws for a name they do not hold, the strict reader a reader might expect (the
unknown-name case); and P16, the facts' functions dropped (the undeclared-call case, and the
source-text case by its held route). The unknown-name case's `null` member is no probe's: it is
`eval-core`'s member read, which no line of this package decides.
The review (`m7d\review.md`) was STOP, on three sentences each with a measured counterexample;
the run reproduced C-1, C-2 and C-3's evasion, and Claude-side measured C-1 and C-2 again on the README-example harness.
The fix round cut each to what its rows witness, and changed no spec and no source, so the probes
stand: C-1, `[fact] = rhs()`, `({ a } = rhs())`, `o.__proto__ = rhs()` and `constructor = rhs()`
fail the run with `rhs` not run, since `eval-core` refuses the target first, so the sentence says
"may have run" with `fact = rhs()` as its example; C-2, `prototype + 1` over facts `{}` fails the
run, a name `eval-core` blocks, so the sentence names the exception; C-3, a function whose source
holds `/* [native code] */` passes as native, so the sentence keeps `SECURITY.md`'s "a heuristic,
which can be evaded", and with M-1 no longer lists who holds the function. I-2: in the review's measurement, a
function an earlier field gave, called three times in a later field, ran 180,000 iterations there, so the
budget is one walk's, and the sentence says so. I-1: the Evaluation clause "where in the run they
name the run's" measured true and no row would fail for a context per field, so it is cut, and
the pointer to Limits kept. M-3 is the "can" of the regular-expression sentence. Recorded, not
fixed: M-2, facts behind a `Proxy` whose `get` throws fail the run, which is the host's code
throwing; M-4, the unknown-name case's `toBeUndefined` passes for a name never assigned; M-5, a
declared effect's name hides a fact of that name too, which the sentence does not claim against.
The prompt's expected "git status after: clean" was wrong: the patch was staged, so the status
lists its four files.

| README sentence | Witness |
| :--- | :--- |
| Limits says which names the run binds (Evaluation) | A pointer |
| An unknown name, and a member of `undefined` or `null`, read `undefined` with no error; `missing + 1` is `NaN`; `order.total` over `order: null` | `readme-examples.spec.ts`, "reads undefined for a name the facts do not hold and for a member of undefined or null, and completes"; `rule-trace.spec.ts`, "holds a name the facts do not hold, which reads undefined" |
| … unless `eval-core` refuses the name, as it refuses `prototype` | `SECURITY.md`'s prototype-pollution guard, by pointer; no row: `prototype + 1` over facts `{}` failed the run in the review's measurement (`m7d\review.md`, C-2), reproduced by the run and Claude-side |
| A mistyped fact is silent | The same rows: a mistyped name is an unknown one |
| The five reserved names | `compile-rule.spec.ts`, the `reserved-name` rows, "labels, read", "run, read", "error outside an onError item", and the `calc` and `event` rows; `compile-rule.ts`' `RESERVED` |
| `calc`, `event` and a declared function's name are the run's, so a fact of that name is not reachable | `evaluate-rule.spec.ts`, "answers calc, event and a function from the run, not from facts of those names (finding 6)" |
| `compileRule` refuses a read of `labels` or `run`, and of `error` outside an `onError` item | `compile-rule.spec.ts`, "labels, read", "run, read", "error outside an onError item" |
| With `colonIdentifiers`, `calc:x` is `reserved-prefix`, so such a fact is not reachable | `compile-rule.spec.ts`, "calc:discount as a value", "event:name as a value", and the binding and assignment rows after them |
| The iteration budget bounds one walk's `for` loops; a run can have many, each field one | `evaluate-rule.spec.ts`, "gives each field its own iteration budget, a field being one walk (finding 9)" |
| Nothing bounds backtracking or an allocation; `/^(a+)+$/` can take time exponential in the text's length | Finding 9's measurement in step 1, and [A62](../backlog.md#a62); no row: a row would time a run |
| A field's own: its literals and a spread into one; not a built-in's copy or an earlier field's value | `evaluate-rule.spec.ts`, "refuses %s, with its message, and the facts are as they were", the five rows under "A copy the host's built-in makes", and "replaces a calc value and does not mutate it: a later push is refused, a spread copy is not (finding 16)" |
| `[...list].sort()` and the copying methods complete | `evaluate-rule.spec.ts`, "completes %s, which writes only into what it created, and the facts are as they were", its `[...list].sort()`, `toSorted`, `toReversed`, `with` and `toSpliced` rows |
| A rule calls a function the facts or the event hold, undeclared | `readme-examples.spec.ts`, "calls a function the facts or the event hold, undeclared"; `evaluate-rule.spec.ts`, "writes through a fact's own method that changes this, which is the host's code too" |
| A function the host supplies is the host's code, whose writes the run does not stop | `evaluate-rule.spec.ts`, "writes through a host function, which is the host's code, as the CHANGELOG says (step 4 review, I-2)", "writes through a fact's own method that changes this, which is the host's code too" |
| `Reflect` among the facts, as the event or by a function writes the fact | `evaluate-rule.spec.ts`, "writes through Reflect when the host supplies it, among the facts, as the event or from a function (finding 17; step 4 tenth review, I-2)" |
| `eval-core` refuses a function by its source text, `globalThis` among the patterns, and the call throws | `readme-examples.spec.ts`, "fails the run for a host function whose source text names globalThis, declared or held by the facts"; `SECURITY.md`'s Call sandboxing, for the patterns |
| The test is a heuristic, which can be evaded and can refuse a benign function | `SECURITY.md`'s Call sandboxing, by pointer; P14, a bound function, is one evasion |
| The facts' prototype is this realm's `Object.prototype`; a `vm` context's plain object, a class instance and a `Map` are refused | `evaluate-rule.spec.ts`, "refuses %s as the facts, before any field runs, naming the shape", its rows for another realm, a class instance and a `Map` |
| A refused assignment may have run its right side: `fact = rhs()` after `rhs` ran once, `fact` unchanged | `evaluate-rule.spec.ts`, "runs the right-hand side once before it refuses the write (M2)" |
| An effect records its arguments by reference, a fact's object included | `evaluate-rule.spec.ts`, "records an argument by reference: an object among them is the host's own (§ 8 q9)" |
| A field whose value is an instance of this realm's `Promise`, an async function's result included, fails the run, the promise its error's `cause` | `evaluate-rule.spec.ts`, "fails a run whose field gives a Promise, naming the field (§ 8 q14)", "fails a run whose field gives an async function's result, and one whose field gives a Promise subclass", "gives the Promise as the error's cause, so a host can handle a rejection in the same turn" |
| A thenable that is not one, and a promise of another realm, are values | `evaluate-rule.spec.ts`, "completes with a thenable that is not a Promise in calc: the test is instanceof Promise (finding 27)", "completes with a Promise of another realm in calc, which instanceof Promise does not call one (finding 27)" |
| An effect's argument is recorded as given, a promise included | `evaluate-rule.spec.ts`, "does not fail a run for a Promise among an effect's arguments: it is the sink's to await" |
| `compileRule` throws for `caseInsensitive` | `compile-rule.spec.ts`, "throws for caseInsensitive, naming it and saying names are compared as written" |
| An effect item is one call, with `statements` on as off | `compile-rule.spec.ts`, "an item holding statements, with statements on (§ 8 q20)", "compiles a calculation holding a let with statements on, and refuses the same in an item" |
| `eval-core` is an Angular library | `modules/eval-core/package.json`'s `peerDependencies`, `@angular/core` |
| Nothing is promised about plain Node | A statement of what is not promised: held by review; finding 25 and [A63](../backlog.md#a63) |
| `registry.compile` reuses the entry stored with the same `version` without comparing the text | `rule-registry.spec.ts`, "reuses the result stored with the same version, the text not compared" |

**§ 3.8 against the `.d.ts`, 12.7e.** Read again on 2026-11-28, row by row, against the `.d.ts`
the build emits at d466453, `dist/modules/eval-rules/types/zvenigora-ng-eval-rules.d.ts` (built
Claude-side by `nx build eval-rules`). Every row holds, and none changes. The effects option is a
map from name to an object, `Readonly<Record<string, Readonly<Record<string, never>>>>`, so a
declaration can gain a property. `CompiledRule` holds its `id` and a type brand, and no compiled
field. `RuleInput`'s `event` and `RuleTest`'s `given.event` are `unknown`. `RuleStatus` and
`RuleTraceEntry`'s `kind` are closed literal unions, documented as open in their JSDoc, which is
the row's reason for the documentation (§ 8 q10), and `RuleProblem`'s `code` is a `string`
documented as open. `Rule` has no `kind`, no index signature, an `id` of type `string` and a `meta`
of type `unknown`. `CompileRuleOptions` has no `caseInsensitive` and no `maxIterations`. The rows
whose place is a compile check or a run (the reserved names, `await`, a promise-valued field) are
not types, and hold by their rows in 12.7b's and 12.7d's tables.

**Claim → witness, 12.7e** ([SR21](../standing-rules.md#sr21)). The CHANGELOG's `[Unreleased]`
entry, read against the README: four of its sentences say what the README narrowed in 12.7c and
12.7d, and now say it as the README does. A trace entry's `path` is written as a problem's is, since
a `'matched'` entry's names a case, and `RuleTraceEntry`'s JSDoc opened with the same sentence. The
facts' prototype is this realm's `Object.prototype`, and `RuleInput`'s JSDoc says so too. A field
fails the run for an instance of this realm's `Promise`, a promise of another realm being a value
(finding 27). The routes outside the two places write and the run does not stop them, which is the
Limits' wording. Steps 3 to 6 wrote the entry's bullets with no table here, so this one covers the
whole entry; a sentence the README states too points to its row in an earlier table. One clause
has no row: 12.7f adds it.

| CHANGELOG sentence | Witness |
| :--- | :--- |
| `Rule` and its parts are the format, as TypeScript types, and `defineRule` types a rule written in TypeScript | 12.7b's row "A rule can be written in JSON and arrive as text, or in TypeScript, typed by `defineRule`" |
| `compileRule(rule, options?)` checks a rule, parses each expression field once, and returns the compiled rule or every problem it found, each with a `code`, a `path` and a `message` | `compile-rule.parse-count.spec.ts`, "parses each of a rule's eleven fields once, and each name it probes once"; `compile-rule.spec.ts`, the rows under "compileRule returns every problem, and throws for none (§ 8 q17)" |
| The README lists the codes | `public-api.spec.ts`, "lists every code the source can give, and no other, once each" |
| A `match`'s walk stops at the first of two bounds: its first 100 problems and one saying there are more, or past 100,000 values the size problem alone | `pattern.spec.ts`, "stops at the first of its two bounds: 100 problems then 100,000 values is the size alone", "stops walking at the 101st problem: a getter after it is not read"; `compile-rule.spec.ts`, "reports a JSON match of 20,000 infinities under keys 1,000 long as 101 problems, each path bounded" |
| For a rule JSON can write, it throws for none of them | `compile-rule.spec.ts`, the rows under "compileRule returns every problem, and throws for none (§ 8 q17)" |
| It throws only for the caller's options: one it does not define, `caseInsensitive` among them, a symbol or a non-enumerable one included, one of the wrong type, an effect named by a symbol, and a key in an effect's declaration | `compile-rule.spec.ts`, "throws for an own option key it does not define, a symbol or a non-enumerable one (step 4 ninth review, M-1)", "throws for caseInsensitive, naming it and saying names are compared as written", "throws for an option of the wrong type, naming it", "throws for an effect named by a symbol, and declares a non-enumerable one (step 4 tenth review, M-1)", "throws for a key in an effect's declaration, which this release does not define" |
| The package peers `acorn-walk ^8.3.0` | 12.7a's row for the peers |
| `evaluateRule(rule, input)` runs a compiled rule against a `RuleInput` of `facts`, `event` and `functions`, and returns a `RuleResult` | 12.7c's rows for the README's Evaluation block |
| A `RuleStatus`, `'inactive'`, `'skipped'`, `'completed'` or `'failed'`, documented as open; the calculations and the labels, frozen; the `error` a failed run threw | 12.7c's rows for `status`, for `calc` and `labels`, and for `error`; that the list is open, held by review |
| The `RuleEffect` records, each an effect's name and its arguments by reference, recorded and not performed | `evaluate-rule.spec.ts`, "binds a host function as given, and records an effect by its declared name", "records an argument by reference: an object among them is the host's own (§ 8 q9)" |
| A failed run keeps no effect | `evaluate-rule.spec.ts`, "keeps no effect when the last item throws, though earlier items recorded effects", and for `evaluateInit` "keeps no effect when an item throws" |
| `evaluateInit` runs the `onInit` items under the same filter | `evaluate-rule.spec.ts`, "runs the onInit items in order under the filter, and gives no calc and no label" |
| Either throws for a rule `compileRule` did not return | `evaluate-rule.spec.ts`, "throws for a rule compileRule did not return (step 3 review, N3)" |
| For an active rule, either throws before any field runs for each input the sentence lists | `evaluate-rule.spec.ts`, "throws for an input that is not an object, and for a key it does not define", "throws for an own key it does not define, a symbol or a non-enumerable one (step 4 ninth review, M-1)", "throws for a field the input inherits, each field being read as its own property (step 4 ninth and tenth reviews, M-1)", "refuses %s as the facts, before any field runs, naming the shape", "throws for functions that are %s (step 4 sixth review, I-1)", "reads functions that are null or absent as none (step 4 sixth review, I-1)", "throws for a declared function with no implementation, before any field runs", "throws for an implementation with no declaration, before any field runs", "throws for an implementation that is not a function" |
| A throw from the facts as the filter's `match` reads them is thrown, the caller's, where the same throw in a field fails the run | `evaluate-rule.spec.ts`, "throws what the facts throw as the match reads them: that is the caller's, as line 2's are", "fails the run for a when that throws: line 10's rule begins at when" |
| An inactive rule runs nothing else and checks nothing else | `evaluate-rule.spec.ts`, "gives 'inactive', and runs nothing, the input's checks included", "gives 'inactive' from evaluateInit too, its input unchecked (step 4 second review, M-2)" |
| The run refuses a write at two places: an assignment or update to a fact or to a member of an object the expression did not create | `evaluate-rule.spec.ts`, "refuses %s, with its message, and the facts are as they were", "refuses %s: the event is read-only too", and the contrast "completes %s, which writes only into what it created, and the facts are as they were" |
| … and a call the expression makes, directly or through `call`, `apply` or `bind`, of a built-in in `eval-core`'s table of writers, or handed as an argument to a function the rule did not create | The same rows, `call` and `apply` among them; "refuses %s with a fact as its target (A64)" for a built-in handed as an argument; the table is `eval-core`'s, `member-write-policy.ts`, whose `member-write-policy.methods.spec.ts` covers `bind` under "through Function.prototype.call, apply or bind" |
| Either throws where the write is made, and nothing is written there | The same rows, which assert the facts as they were |
| The throw goes where any throw goes: out of a field it fails the run, code the host supplied may catch it, and from a function the run gave out, called after the run, it reaches that caller | `evaluate-rule.spec.ts`, "fails the run for the same write uncaught, the contrast (step 4 twelfth review, I-1)", "completes when a function the host supplied catches a refused write to %s, and nothing is written (step 4 twelfth review, I-1)", "pops its scope when the run ends: a function a field gave reads the facts' names after it (E10)", which asserts the throw of a field's arrow called after the run |
| `delete` deletes nothing | `evaluate-rule.spec.ts`, "does not refuse %s, which deletes nothing (finding 8)" |
| An assignment to `event` is refused at compile | `compile-rule.spec.ts`, the `reserved-name` row "event as an assignment target" |
| A write whose target is a name on `eval-core`'s blocklist is refused in the same way, bare or as a member key; which error it throws is not promised | `evaluate-rule.spec.ts`, "fails the run for %s, a name on eval-core's blocklist, and writes nothing (step 4 ninth to twelfth reviews, I-1, I-3, M-3)"; which error, a statement of what is not promised, held by review |
| Other routes write, and the run does not stop them: a table built-in reaching native code other than as an argument of the rule's own call, as an element of an array that `reduce` walks | [A64](../backlog.md#a64)'s entry, which measured it; no row: the route is a native call this package does not see |
| … a built-in outside the table, its examples | `evaluate-rule.spec.ts`, "does not refuse %s, a built-in eval-core does not ask about (A64)", its rows; `getOrInsert`, `getOrInsertComputed` and `transferToFixedLength` in A64's entry, which measured them (no row: Node 24, which CI runs, has no `getOrInsert`) |
| … a function the host supplies, the host's code, such as one among the functions, a fact's own method, or `Reflect`, `Atomics` or `Error.captureStackTrace`, which no expression reaches unless the host supplies it | `evaluate-rule.spec.ts`, "writes through a host function, which is the host's code, as the CHANGELOG says (step 4 review, I-2)", "writes through a fact's own method that changes this, which is the host's code too", "writes through Reflect when the host supplies it, among the facts, as the event or from a function (finding 17; step 4 tenth review, I-2)", "writes through Atomics when the host supplies it, as through Reflect"; `Error.captureStackTrace` in A64's entry; what an expression reaches, `SECURITY.md`'s threat model, by pointer |
| The register keeps the known routes | A pointer |
| A function a field gives runs later against the facts alone: called after the run, its `calc`, `event` and declared functions name the facts' own | `evaluate-rule.spec.ts`, "pops its scope when the run ends: a function a field gave reads the facts' names after it (E10)" |
| A field whose value is an instance of this realm's `Promise` fails the run, the promise its error's `cause` | 12.7d's rows for the README's Promise sentences |
| The `eval-core` peer is `>=0.16.2 <0.17.0` | 12.7a's row for the peers |
| 0.16.1 checks a computed key as the name it converts to, and 0.16.2 asks about a table built-in handed as an argument, which the sentences above rely on | A statement about `eval-core`'s releases: [A65](../backlog-retired.md#a65)'s and A64's entries record each fix; the sentences relying on them are the blocklist row's and the argument row's above |
| A `RuleResult` holds a `trace` on every status: the rule's `id` as its `rule`, and its `entries` in the order the run reached them | 12.7c's rows for `trace` on every status and for `{ rule, entries }` |
| An inactive rule's trace has no entries, and a failed run's holds the entries up to the failure, the entry of the field that threw included | `evaluate-rule.spec.ts`, "gives 'inactive', and runs nothing, the input's checks included", which asserts `entries: []`; `rule-trace.spec.ts`, "keeps a failed run's entries so far, the field that threw with its error and no value" |
| An entry's `kind` is `'field'`, `'skipped'` or `'matched'`, documented as open | 12.7c's rows for the kinds; that they are open, held by review |
| Its `path` is written as a problem's is: a field's, or a matched case's | 12.7c's row for the README's `path`; `readme-examples.spec.ts`, "gives the order-size run's entries, a skipped value and a matched case among them, in order", whose `'matched'` entry is `decisions[0].cases[1]` |
| A `'field'` entry: its `value`, absent when it threw, or its `error`; its `at`, by `performance.now()` | 12.7c's row for `'field'` |
| Under `debug` only, `namesRead`, in first-read order, the examples, and no name the run binds | `rule-trace.spec.ts`, "gives no 'field' entry a namesRead", "holds each prefix of a member path, in the order the field first read each", "holds a name the facts do not hold, which reads undefined", "holds no calc name, no function and no effect, which the run binds (finding 6)", "leaves out event, and a fact named as an arrow parameter the field binds" |
| `evalTrace`, and `evalTraceTruncated`, whether `eval-core` stopped it at its first 10,000 values | `rule-trace.spec.ts`, "carries none with debug off", "carries it with debug on, and its truncation flag on a field that pushes more than 10,000 values" |
| A `'skipped'` entry after the `when`'s; a `'matched'` entry after its `if`'s or alone; a decision that matches no case has none | `rule-trace.spec.ts`, "holds the paths, the values, a skipped calculation, the matched cases and the names read, whole", "gives a decision that matches no case its cases' if entries and no 'matched' entry" |
| Each entry and array is frozen, and a value is by reference | 12.7c's row for the README's sentence |
| A later release can add an optional member or a kind | A statement about later releases, held by review; § 3.8, read above |
| `runRuleTest(rule, test, functions?)` runs a `RuleTest` through `evaluateRule`, with `functions` as its input's | `rule-test.spec.ts`, "passes a rule that calls a declared function, with its implementation as the third argument", "without the implementation, throws what evaluateRule throws" |
| It returns a frozen `RuleTestResult`: `passed`, the run's `result`, and, when the test did not pass, the first `difference` | `rule-test.spec.ts`, "freezes the result and the difference", "passes when calc, labels, effects and skipped match, and has no difference", "fails at the first calc name whose value differs", "fails at a calc name the test lists and the result lacks, with no actual", "fails at a key a nested result object has and the test does not, with no expected" |
| A run that failed fails the test; `skipped` is whether the filter skipped the run | `rule-test.spec.ts`, "fails a run that failed at status, the status its actual, with no expected", and the four rows under "runRuleTest: skipped, whether the filter skipped the run" |
| `calc` and `labels` are compared at the names the test lists, and `effects` as the whole list | 12.7c's row for the README's sentence |
| An array is compared by its length and items, an object by its keys and their values, anything else by `===` | `rule-test.spec.ts`, "descends into a nested array: calc.summary.items[2]", "fails at effects[1].args[1], deep in an effect", "fails at an effect the test lists and the result lacks, with no actual", "fails at a key a nested result object has and the test does not, with no expected", "fails at the first calc name whose value differs" |
| … by its own enumerable string keys: a value's prototype and class are not compared, and a name it inherits is not one of its keys | `rule-test.spec.ts`, "passes %s in the result against a plain expectation of its own keys", "passes a plain result against %s as the expectation", "fails at a name the result only inherits, with no actual" (12.7f) |
| It throws for a rule `compileRule` did not return, a test of another rule, and each shape the sentence lists | `rule-test.spec.ts`, "throws for null, naming runRuleTest", "throws for an object compileRule did not return", "throws for a ruleId that is not the rule's id, naming both", "throws for a test, a given or an expect that is not an object", "throws for an own key the test does not define", "throws for a symbol key of expect", "throws for a non-enumerable key of given", "throws for a field the test, its given or its expect inherits", "throws for a calc, labels, effects or skipped of the wrong type", "reads an own field whose value is undefined as absent" |
| It checks nothing those fields hold, and leaves `given` to `evaluateRule`, which checks no input of an inactive rule | What it does not check, held by review; `rule-test.spec.ts`, "without the implementation, throws what evaluateRule throws"; `evaluate-rule.spec.ts`, "gives 'inactive', and runs nothing, the input's checks included" |
| What `evaluateRule` throws, and what a value of the result throws as it is compared, passes through | `rule-test.spec.ts`, "without the implementation, throws what evaluateRule throws", "throws the error a result value's getter throws" |
| It compares to a depth of 100, and throws a `RangeError` where the test and the result both hold a value deeper, a cycle included | `rule-test.spec.ts`, "passes a pair both sides nest to a depth of 100 below calc", "throws where both sides hold a value at a depth of 101 below calc", "counts an item of effects as depth 1, and throws at 101", "throws a RangeError naming runRuleTest for a cyclic expectation against a cyclic fact under the same key", "gives a difference, not a throw, where only the test holds a name at a depth of 101" |
| `RuleRegistry` caches compiled rules by `id`, under one set of compile options | `rule-registry.spec.ts`, "returns the same result for the same id and text", "applies them to every compile: statements on, then off" |
| `compile`, checked and copied when the registry is constructed; `maxEntries`, an integer from 1, 500 by default | `rule-registry.spec.ts`, "throws what compileRule throws for them, with compileRule's message", "copies them at construction: a later change to the caller's functions changes no compile", "holds 500 ids by default", "holds one rule under maxEntries: 1", "throws a TypeError for a maxEntries that is not an integer from 1" |
| `registry.compile(text, version?)` returns what `compileRule(JSON.parse(text), compile)` returns | `rule-registry.spec.ts`, "applies them to every compile: statements on, then off", "is not stored: a second request reports its problems again, in another result" |
| It returns the stored result, the same object, for the same `version`, or without a `version` from the same text; a `version` is the caller's promise, the text not compared | `rule-registry.spec.ts`, "returns the same result for the same id and text", "reuses the result stored with the same version, the text not compared", "does not reuse an entry stored with a version for a request without one, of the same text", "does not reuse an entry stored without a version for a request with one, of the same text" |
| A reuse makes the entry the most recently used | `rule-registry.spec.ts`, "keeps an id read before the 501st, and evicts the next least recently used" |
| Any other request compiles: a result with no problems is stored, frozen, in place of the id's entry, the least recently used evicted past `maxEntries`; a result with problems is not stored, and removes the id's entry | `rule-registry.spec.ts`, "compiles a changed text under the same id, and does not return the old result", "compiles under another version", "is frozen, and so are its problems", "evicts the least recently used id at the 501st", "is not stored: a second request reports its problems again, in another result", "removes the id's stored result" |
| `registry.invalidate(id)` removes the id's entry, if there is one | `rule-registry.spec.ts`, "removes the id's entry, and returns undefined", "of an id it does not hold, returns undefined and keeps the other entries" |
| The constructor's, `registry.compile`'s and `registry.invalidate`'s throws | `rule-registry.spec.ts`, "throws a TypeError for options that are not a plain object", "throws a TypeError for an own key it does not define, naming it and the two", "throws a TypeError for a symbol key", "throws a TypeError for a non-enumerable own key", "takes an own field whose value is undefined as absent", "throws compileRule's TypeError for compile options that are not an object", "throws a TypeError for a text that is not a string, and changes no entry", "throws a TypeError for a version that is given and is not a string, and changes no entry", "lets JSON.parse's SyntaxError through, and keeps the entry", "throws a TypeError for an id that is not a string" |

**Claim → witness, 12.7f** ([SR21](../standing-rules.md#sr21)). The clause 12.7e's table found
with no row: an object is compared by its own enumerable string keys, as the CHANGELOG says, and as
`runRuleTest`'s JSDoc says but for the inherited name. `rule-test.spec.ts` gains eleven rows under
"runRuleTest: an object compared by its own enumerable string keys", the result's value being a
fact's, which a calculation gives by reference: five where it is a class instance, a
null-prototype object, an object with an inherited name, one with a symbol key or one with a
non-enumerable key, each against a plain expectation of its own keys; the same five as the
expectation, against a plain result; and an expected name the result only inherits, a difference
with no `actual`. `eval-rules` 607 → 618. Six probes, each one line of `rule-test.ts` with
`rule-test.spec.ts` run alone, were run on 2026-11-29 Claude-side on the README-example harness and
again on the tree by the run (`m7f\12.7f-probes.txt`), and each turned red exactly the rows its
prediction names: P1, the result's keys by `Reflect.ownKeys`, its symbol-key and
non-enumerable-key rows; P2, the expectation's keys so, the expectation's two; P3, the prototypes
compared, the class-instance, null-prototype and inherited-name rows on both sides, and the
inherited name's difference; P4 and P5, the keys by `for … in`, on the result's side and on the
expectation's, that side's inherited-name row; and P6, an expected name found by `in`, the
inherited name's difference. P3 reds no older row. Every new row is red under at least one.

**12.7f's review** (`m7f\review.md`): PROCEED, no Critical, three Minors from reading, taken in one
fix round amended into 12.7f. R1: the rows' comment said each row asserts that the result's value
is the fact's own, which only the first five did, and the inherited name's difference row is where
it matters; that row now asserts it too, and the comment names the rows whose result holds the odd
value. The probes were run again on the amended tree, each red exactly as before. R2: "a non-null
non-array object" reads in `typeof`'s sense, which is `isRecord`'s, so a function is compared by
`===`; the CHANGELOG and the JSDoc are left as written, and the reading is recorded here. R3:
`docs/README.md`'s row for this plan ended "Not a plan; nothing is built", written of the design
sessions before the package was built; it now says the sessions are not a plan.

| CHANGELOG clause | Witness |
| :--- | :--- |
| A non-null non-array object is compared with another by its own enumerable string keys and their values | `rule-test.spec.ts`, "passes %s in the result against a plain expectation of its own keys" and "passes a plain result against %s as the expectation", their symbol-key and non-enumerable-key rows |
| A value's prototype and class are not compared | The same two, their class-instance and null-prototype rows |
| A name it inherits is not one of its keys | The same two, their inherited-name rows; "fails at a name the result only inherits, with no actual" |

- **Outcome** (2026-11-29, Revision 7). The README, in seven commits: 12.7a (29854a4), 12.7t
  (2d569d6), 12.7b (6ca970e), 12.7c (1aeedaf), 12.7d (d466453), 12.7e (68f3d8d) and 12.7f. It has
  the eleven headings fixed above, in that order, and six `ts` blocks, each with its case in
  `readme-examples.spec.ts` (`README_TS_BLOCKS` 6). The README's sentences and the CHANGELOG
  entry have their claim → witness rows in the tables above, and § 3.8 was read against the
  `.d.ts` (12.7e). `eval-rules` 607 → 618 (12.7f). The gate on 12.7f: `eval-core` 3566,
  `eval-signals` 478, `eval-forms` 394 and `demo` 23; doc-links 449 files, 3424 links, 0 dangling;
  release-tags 57 rows, 67 tags, 0 failing. The step fixed no register entry and opened none. The
  version stays `0.0.0`. This bullet and the progress sweep are 12.7f's.

### Step 8 — The demo pages

**Files**: under `apps/demo/src/app/`, `features/rules/` (new: three `*.example.ts` and their
`*.example.spec.ts`), one `*.example.ts` and its spec under `use-cases/`, `registry.ts`, `app.ts`,
`app.spec.ts`, `footer.ts` and `footer.spec.ts`; `apps/demo/project.json`; the root
`eslint.config.mjs`. 12.8b adds the progress sweep's `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`,
`docs/backlog-in-flight.md` and `docs/release-history.md`.

Written by step 1, by [`demo/plan.md` § 9](../demo/plan.md#9-contract-after-this-lands), which
is the reference for every item below; this step corrects § 9 where a place it names is missing
([SR4](../standing-rules.md#sr4)). The process for the files under `apps/demo` is
[SR49](../standing-rules.md#sr49): the gate, commits as asked, no `eslint-disable`, and no
`code-reviewer`, probe or claim → witness table. The root `eslint.config.mjs` is not under
`apps/demo`, so the step runs the `code-reviewer` on it alone. A cited build starts from a deleted
`.angular` ([SR50](../standing-rules.md#sr50)).

- **Three feature pages and one use case** (the demo design's Q21). Each is one example, one
  registry entry and one smoke case, shaped as § 9's "A page is added" says: the example reads
  `inject(EXPRESSION)` and `inject(DATA)`, is otherwise its README section's code, and is written
  with LF endings; its entry's `readme` names a heading of `modules/eval-rules/README.md`, which
  step 7 wrote; its summary states what the example does and nothing more. Which three features
  and which use case are chosen at this step's gate, from step 7's README. A use case over the
  first host's names, facts keyed `Q1:1` under `colonIdentifiers` (finding 28), is the
  recommendation.
- **The lint boundary**: the `scope:demo` constraint in the root `eslint.config.mjs` gains
  `scope:rules`. It is a root configuration, so the full gate reads it, not lint alone.
- **The footer**: `project.json`'s build `assets` copy `modules/eval-rules/package.json` to
  `packages/eval-rules/`; `footer.ts`'s `FOLDERS` and `footer.spec.ts`'s list gain the folder. The
  manifest is copied, not aliased (§ 9).
- **The navigation**: `app.ts`'s `FEATURE_GROUPS` gains `features/rules` with its title, and
  `app.spec.ts`'s list of group titles gains it.
- **The source**: the demo compiles `eval-rules` through its `tsconfig.base.json` alias, with
  `isolatedModules: false`, as step 2 measured. Step 2's run: an import of the placeholder in
  `app.ts`, used in one exported constant, and the demo's `build` from a deleted `.angular` was
  green; the same import misspelled was red, with `No matching export in
  "modules/eval-rules/src/index.ts"` and `TS2724`, so the build reads the barrel's source. The
  demo's lint with the import was red with `@nx/enforce-module-boundaries`, `A project tagged with
  "scope:demo" can only depend on libs tagged with "scope:core", "scope:signals",
  "scope:forms"`, which this step's lint boundary item answers. Nothing else needs to change for
  the source to compile.

**Exit criteria**: the gate green, with `demo`'s count up by the four smoke cases and by any row
the footer's and the navigation's specs gain, each counted in the Outcome, and the three
libraries' counts and `eval-rules`' unchanged; `git status --porcelain modules/ tools/` empty; a
cited build of `demo` from a deleted `.angular`; the maintainer's reading of the four pages under
`npx nx serve demo`, which he runs. The site does not change until the workflow is next started,
which is step 10's.

**The wrong implementation**: a page whose example is not its README section's code, which the
registry's cases do not catch; so the review reads each example beside the section its entry
names.

- **Outcome** (2026-11-29, Revision 7). The demo pages, in two commits: 12.8a (64a8445) and 12.8b.
  Chosen at the gate: three feature pages under `features/rules/`, for the README's Quick start
  (`quick-start`), The trace (`the-trace`) and Testing (`testing--runruletest`), each its
  section's rule in code over the data box's facts, the Testing page's data box holding the
  `RuleTest`; and one use case, `use-cases/survey-rule`, which compiles the data's rule under
  `colonIdentifiers` over answers keyed `Q1:1` and `Q2:12`, lists the rule's problems in place of
  a result, and links Problem codes (`problem-codes`). Caching was not chosen: the block creates
  the example again at each edit, so a registry would hold one compile. The lint boundary, the
  footer and the navigation are as § 9 says; every place § 9 names was there, and § 9 needed no
  correction. `demo` 23 → 27, one smoke case per page; the footer's and the navigation's specs
  each gained a list element and no row. The gate on 12.8a: `eval-core` 3566, `eval-signals` 478,
  `eval-forms` 394, `eval-rules` 618 and `demo` 27; doc-links 457 files, 3424 links, 0 dangling;
  release-tags 57 rows, 67 tags, 0 failing. `git status --porcelain modules/ tools/` was empty,
  and the build of `demo` from a deleted `.angular` was green. The `code-reviewer` read the root
  `eslint.config.mjs`'s diff alone and found nothing. The four pages were read under
  `npx nx serve demo` twice: by the maintainer, and by the agent, through headless Chrome's
  DevTools protocol, which read each page's navigation, README link, source view and output
  before and after a data-box edit, and the survey page's `reserved-prefix` problem for `calc:x`.
  The step fixed no register entry and opened none. The root `README.md`'s "the three packages'
  examples" and "twelve feature pages and three use cases" describe the site, which serves
  72585db until step 10's deploy; step 9 takes them up. This bullet and the progress sweep are
  12.8b's.

### Step 9 — The release commit

**Files**: `modules/eval-rules/package.json`, `CHANGELOG.md`, and `README.md` for the demo link
and the "not published" paragraph alone (step 4 raised the peer floor to 0.16.1 in both the manifest and the README's Install line,
and `eval-core` 0.16.2's release commit raised it to 0.16.2 in both, § 3.7; the release keeps it); `SECURITY.md`, `CONTRIBUTING.md`, `tools/published-links.txt`, the root `README.md` and
`CHANGELOG.md`, `docs/release-history.md`, `CLAUDE.md`; `docs/backlog.md` (A62's "What is
published"), `docs/backlog-history.md` (the *Unreleased* row), this plan, and the progress
sweep's `ROADMAP.md`, `docs/README.md` and `docs/backlog-in-flight.md` (12.9a).

- The version becomes 0.1.0 and the CHANGELOG heading is dated by
  [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing), whose table and publish commands
  gain the fourth package.
- The README links the demo site, as Releasing's step 1 says of a package README that does not
  yet; the sentence and its link gain a row in step 7's claim → witness table. Its
  "This package is not published" paragraph goes (12.7a's correction: step 9's list had the demo
  link alone, and the paragraph has stood since step 2, [SR4](../standing-rules.md#sr4)).
- `SECURITY.md` names the package, and its "The budget counts loop iterations, not time or depth"
  gains a built-in's time, the regular expression of finding 9 ([A62](../backlog.md#a62)). The
  root `README.md` and `CHANGELOG.md` list the package, and the root README's demo paragraph
  counts four packages, fifteen feature pages and four use cases (step 8's Outcome).
- `docs/release-history.md` gains the release's line, and `CLAUDE.md` says 0.1.0 is released,
  pending publish; its "Published at" version and its "What this is", four packages published,
  are step 10's, as `eval-core` 0.16.2's "Published at" was its post-publish commit's (4aa4b37).
  `CONTRIBUTING.md`'s Releasing
  counts four, as does its "Why publishing is still manual", whose "All three libraries are now
  configured the same way" the package's `project.json` already meets (Revision 6: step 2 wrote
  the fourth in as not published).

**Exit criteria**: the gate green on the committed tree; the README counts still pinned; the
review finds no shipped sentence wider than its witnesses.
- **Outcome (2026-11-29).** Done with one commit, 12.9a, an exact patch; no code changes, so no
  code review. The version is 0.1.0, and `[Unreleased]` moves under `[0.1.0] - 2026-11-30`, npm's
  UTC date for a publish before 2026-12-01 00:00 UTC; the post-publish commit corrects it if npm's
  differs. The README links the demo site in place of its "not published" paragraph, and the
  sentence has its row in 12.7a's claim → witness table; its pages are step 8's four, which the
  site serves from step 10's deploy. `SECURITY.md` names the package and gives the budget a
  built-in's time, with A62's regular expression, and A62's "What is published" says so.
  `CONTRIBUTING.md`'s Releasing lists and publishes the fourth package and counts four; its
  `npm access get status` sentence names the three it was read for, and step 10 reads the fourth.
  The root `README.md` lists, installs and counts the package, and its demo paragraph counts four
  packages, fifteen feature pages and four use cases, which describe the site after step 10's
  deploy; the root `CHANGELOG.md` lists it. `tools/published-links.txt` gains no line: the demo
  link is not a link into the repository. `CLAUDE.md` says 0.1.0 is released, pending publish,
  and this step's bullet above moves its "Published at" and "What this is" to step 10, as
  `eval-core` 0.16.2's were its post-publish commit's. The Files line and the Phase-table row
  widen for `docs/backlog.md`, `docs/backlog-history.md`, this plan and the progress sweep. The
  gate on 12.9a: `eval-core` 3566, `eval-signals` 478, `eval-forms` 394, `eval-rules` 618 and
  `demo` 27; doc-links 457 files, 3430 links, 0 dangling; release-tags 57 rows, 67 tags,
  0 failing. The step fixed no register entry and opened none.

### Step 10 — The post-publish record

**Files**: `docs/backlog.md` (the Publication status row), `docs/backlog-history.md` (the
release's Register history row, from the *Unreleased* one), `docs/release-history.md`,
`ROADMAP.md`, `CLAUDE.md`, `docs/README.md`, `CONTRIBUTING.md`; this plan and
`docs/backlog-in-flight.md`, the progress sweep (12.10a).

After the publish and the annotated `eval-rules@0.1.0` tag: the row, at the release commit. Then
the maintainer starts the `Pages` workflow from `master` and reads the footer, which names the
commit and `eval-rules` 0.1.0 beside the other three
([CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing), step 7). `CLAUDE.md` gains the
package's "Published at" version and its "What this is" says four packages are published, and
`CONTRIBUTING.md`'s `npm access get status` sentence names the fourth once it reads `public`
(step 9's Outcome).
**Exit criterion**: `release-tags.mjs` green with the row present.
- **Outcome (2026-11-29).** Done with one commit, 12.10a, an exact patch; no file under
  `modules/` or `tools/` changes, so no code review. `eval-rules` 0.1.0 is on npm, published
  2026-11-30T01:46:47.370Z, so the CHANGELOG heading's 2026-11-30 stands; `latest` is 0.1.0. The
  published tarball's seven files equal the build of 8b8f577's tree file for file, after CRLF
  line ends from the maintainer's autocrlf checkout (CHANGELOG, LICENSE, README, and the source
  map's embedded sources). npm also lists `0.0.0-stage`, its placeholder for staged publishing,
  created at 01:44:39Z: not a release of this repository, recorded in the row's notes, with no
  tag. `npm access get status` reads `public`. Tagged annotated at 8b8f577 by the maintainer,
  `eval-rules@0.1.0`. Publication status gains the row, first, and its tag paragraph reads
  fifty-eight and sixty-eight; the register history's *Unreleased* row becomes 0.1.0's (8b8f577,
  32 → 33), and a new one opens empty (33 → 33). `CLAUDE.md` gains the "Published at" and four
  published, and `CONTRIBUTING.md`'s `npm access` sentence reads all four. The gate on 12.10a:
  `eval-core` 3566, `eval-signals` 478, `eval-forms` 394, `eval-rules` 618 and `demo` 27;
  doc-links 457 files, 3431 links, 0 dangling; release-tags 58 rows, 68 tags, all annotated, 0
  failing. The `Pages` deploy from `master` and the footer read follow this commit's push, and
  step 11 records them.

### Step 11 — The retrospect

**Files**: this plan's § 9 and § 10, `docs/standing-rules.md` if a rule is promoted, `CLAUDE.md`,
`.claude/skills/step/SKILL.md`, `ROADMAP.md`, `docs/README.md`, `docs/release-history.md`; this
plan's status line, and `docs/backlog.md`, `docs/backlog-history.md` and
`docs/backlog-in-flight.md`, for the entry the step opens (12.11a).

One retrospect for the track ([SR7](../standing-rules.md#sr7)). It counts P-1's uses, and says
which a later phase has already asked to lift.
- **Outcome (2026-11-30).** Done with one commit, 12.11a, an exact patch; no file under `modules/`
  or `tools/` changes, so no code review. After 12.10a's push the maintainer started the `Pages`
  workflow from `master` and read the footer, on 2026-11-29: "Built from commit c864ef4." and
  `@zvenigora/ng-eval-rules 0.1.0` beside the other three packages' versions; then the four rules
  pages on the live site, each of which worked. § 9 is the contract after this lands, and § 10 the
  retrospect: P-1 was used 25 times, five of them already asked to lift by Phases 13, 14 and 16,
  and is promoted as [SR51](../standing-rules.md#sr51); the working agreements of 2026-11-25 were
  weighed and kept as agreements, by the maintainer's decision. `docs/standing-rules.md`'s opening
  and SR12 say four packages ([SR31](../standing-rules.md#sr31)). At this phase boundary the
  maintainer chose one backlog batch, [A70](../backlog-retired.md#a70) alone
  ([SR48](../standing-rules.md#sr48)): the README's `{}` in an effect's declaration, opened here,
  for `eval-rules`' next release; live 33 → 34. No plan is active: `CLAUDE.md`, the skill and
  `docs/README.md` name none. The gate on 12.11a: `eval-core` 3566, `eval-signals` 478,
  `eval-forms` 394, `eval-rules` 618 and `demo` 27; doc-links 457 files, 3502 links,
  0 dangling; release-tags 58 rows, 68 tags, all annotated, 0 failing.

## 5. Public API surface added

All from `@zvenigora/ng-eval-rules`. Names are proposals until step 3 writes them; from 0.1.0
their shapes are bound ([SR12](../standing-rules.md#sr12)). A result, a trace and a problem are
objects a consumer reads and does not build, and the README says so: that is what lets a later
phase add an optional field to one. A `CompiledRule` is a handle: it publishes the rule's `id`,
and what `compileRule` built is not a public field of it (§ 3.8).

| Symbol | Kind | Step |
| :--- | :--- | :--- |
| `Rule`, `RuleFilter`, `RuleTrigger`, `RuleCalculation`, `RuleDecision`, `RuleDecisionCase`, `RuleOutput` | Types | 3 |
| `compileRule`, `CompileRuleResult`, `CompiledRule`, `CompileRuleOptions`, `RuleProblem` | Function and types | 3 |
| `defineRule` | Function | 3 |
| `evaluateRule`, `evaluateInit`, `RuleInput`, `RuleResult`, `RuleEffect`, `RuleStatus` | Functions and types | 4 |
| `RuleTrace`, `RuleTraceEntry` | Types | 5 |
| `runRuleTest`, `RuleTest`, `RuleTestResult`, `RuleTestDifference` | Function and types | 6 |
| `RuleRegistry`, `RuleRegistryOptions` | Class and type | 6 |

Shapes § 2 has fixed:

- `CompileRuleOptions` holds `statements` and `colonIdentifiers`, both off by default,
  `functions: string[]` and `effects: Record<string, Record<string, never>>`, an empty object per
  effect (Revision 7). Any other key throws.
- `compileRule` returns a `CompileRuleResult`: the compiled rule and no problem, or no rule and
  at least one problem. It is a value a consumer reads and narrows.
- A `RuleProblem` is `{ code, path, message }`, its `code` from a list documented as open.
- `RuleInput` holds `facts`, `event` and `functions`, the implementations by name, and no
  `context`.
- `RuleStatus` is `'inactive' | 'skipped' | 'completed' | 'failed'`, documented as open.
- A `RuleEffect` is `{ name, args }`, its arguments by reference.
- `runRuleTest(compiled, test, functions?)`, and a `RuleTest` that holds no function.

Left to step 3, which writes the types: the field that tells the two forms of a
`CompileRuleResult` apart, and the spelling of each `code`. Neither is a decision § 8 holds; the
step's gate shows both before they are exported. Step 3 wrote them: `ok`, `true` with the
`rule` and an empty `problems`, `false` with no `rule` and at least one problem; and 25 codes in
kebab case, `RuleProblem.code` typed `string` since the list is open, each listed in the README's
`## Problem codes` and given by a row of `compile-rule.spec.ts`. `compileRule` takes the rule as
`unknown`, since it checks every field at run time, and `defineRule` takes and returns a `Rule`.

## 6. Verification gates

The gate of [SR8](../standing-rules.md#sr8), unfiltered, after every step. From step 2 it runs
four library projects, the `demo` application and the root. A green `test` is not a type-check
([SR9](../standing-rules.md#sr9)): the specs' use of the public types is compiled by `build` only
through the barrel, so a type exported wrongly is caught by `public-api.spec.ts`' import, not by
Jest.

## 7. Risks

| Risk | What goes red |
| :--- | :--- |
| A write reaches the host's facts through a path M2 did not list | Step 4's refusal rows, by the path; a path with no row is a gap, recorded |
| A field rebinds `calc`, `event` or a function for the fields after it | Step 3's reserved-name and function-name rows, at compile time. No run-time line stands behind them (§ 3.5) |
| A field reaches the run's scope without naming an identifier | Step 3's four `this` rows. No other route was found; M12 lists what was tried |
| A fact shadows `calc` or a function | Step 4's shadow row |
| Facts of a shape `eval-core` does not read complete a rule on `undefined` | Step 4's shape rows |
| A shape published in 0.1.0 cannot carry what a later phase needs | Nothing in the gate. Held by § 3.8, read at step 1's gate and in step 7 |
| The never-assigned check rejects a valid rule | Step 3's "nearest valid rule compiles" rows |
| The never-assigned check accepts a read it cannot see | Step 3's M5 rows and its `this` rows; the bare-value rejection is what makes the check complete |
| A name `eval-core` starts refusing after 0.1.0 | The name probe follows the installed `eval-core`, so the rule fails at compile, with the message. No row can witness a future list |
| A host function `eval-core` refuses by its source text | Nothing at compile. The run fails with `eval-core`'s message, and the README states the limit |
| A consumer's build rewrites a recorder's source into a text `eval-core` refuses | Nothing in the gate, which runs the source and this package's own bundle |
| The trace costs more than the evaluation | Step 5's timing, by its decision rule, and § 3.6's fallback |
| A scope stranded on the run's context | Step 4's stranded-scope row |
| A host names a fact under `calc:`, `labels:`, `run:`, `error:` or `event:` | `compileRule` returns the problem, with step 3's message. Not the first host's case: the maintainer's names are `Q1:1` and the like, which step 3's legacy-form rows compile (finding 28) |
| A rule of the earlier engine holds a colon-joined name bare in a conditional's consequent, `flag ? Q1:1 : 0` | `compileRule` returns `eval-core`'s parse error at the field's path, which says to write `(Q1:1)`. Step 3's row asserts it. Nothing rewrites the rule: a converter from an earlier format is a register entry (§ 3.3) |
| A host forgets `colonIdentifiers`, which is off by default | `compileRule` returns "not one expression" for each colon-joined field, at its path; step 3's leg row. It is never silent |
| A host expects `caseInsensitive`, as the siblings accept it | `compileRule` throws; step 3's unknown-option row |
| A host imports the package in plain Node | Nothing in the gate, which runs Jest's Angular preset. The import throws `eval-core`'s JIT message (finding 25), and the README states the requirement |
| A shipped sentence wider than its witnesses | Held by review, [SR45](../standing-rules.md#sr45) |

## 8. Questions, all decided

Questions 1 to 5 are the draft's, 6 to 12 Revision 2's, 13 to 16 Revision 3's and 17 to 23
Revision 4's, which Revision 3 had left to later gates without a number. Each of 6 to 23 is a
published shape § 3 could not settle from the design. **All are decided**, by the maintainer on
2026-11-12: they stay here with their reasons, and § 2 holds the decisions. None is open.

1. **The later slices are Phases 13 to 16**, numbered here and in `ROADMAP.md`. Is one phase per
   release the granularity wanted, or one plan for the engine and workflows together?
   *Decided*: one phase per release.
2. **`onError` and `triggers` in 0.1.0** are validated and compiled, and run by nothing. The
   alternative is to leave both out of the 0.1.0 types and add them in Phase 13, which is additive
   too, and publishes nothing unused. P-1 argues for the alternative: this phase would otherwise
   fix `onError`'s compile rules before the phase that runs it has decided them. Revision 3 adds a
   second argument: nothing public reads the compiled form of either (§ 3.8). *Decided*: both
   stay in the format, compiled only. A rule written for the engine, the design's § 2.9 example
   among them, then compiles in 0.1.0. What the decision costs is what the question named: Phase
   13 inherits § 3.4's rules for an `onError` item, and can lift a rejection but not add one.
3. **`caseInsensitive`** is carried through as an option because both sibling libraries carry it.
   What it costs here, measured: the option is passed in three places and each alone is wrong
   (finding 21); the facts are copied into a `Registry` on each run, and the copy drops a
   prototype's getters (finding 18); the names read are spelled as the rule wrote them
   (finding 19); reserved names and name clashes are compared by case; and `Calc.x` means two
   things in the two modes (finding 13). *Decided, as recommended*: not in 0.1.0; it is additive
   later.
4. **The Default rows this phase depends on**: Q18 (tests), Q19 (the trace), Q20 as revised by
   Q55 (the cache), Q26 (`strict`), Q39 (the package), Q43 (evaluate, then commit), Q47 (read-only
   context, no `conditions`) and Q48 (sections compiled to a step list). *Decided*: they stand.
5. **Q48's step list** is internal. This plan does not build a step-kind registry; it only keeps
   the compiled form free of the section names. Is that enough for 0.1.0? *Decided*: it is.
6. **Where functions and effects are declared.** The draft took both at `evaluateRule`. Then
   `compileRule` cannot reject a call of an unknown function, an effect call outside an item, an
   effect function used as a value, or a name `eval-core` refuses, and each surfaces only when a
   run reaches it; and the one run-time line found against a rebound function is not published
   API (finding 7). *Decided, as recommended*: `CompileRuleOptions` declares the **names**, as
   `functions: string[]` and `effects: Record<string, {}>`, a map so that Phase 13's `key(args)`
   has a place; `evaluateRule` takes the host functions' **implementations**, and throws for a
   declared one that is missing and for one given with no declaration, before any field runs. The
   recorders are this library's.
7. **What a filter's `match` is matched against, and what `facts` may be.** The design's § 2.1
   says "the context", and its § 2.3 calls the facts "the context object"; the draft's
   `evaluateRule` took a `context` beside the facts. *Decided, as recommended*: the facts, and no
   `context` input. And `facts` is an object whose prototype is `Object.prototype` (P-1), refused
   otherwise with a message. That refuses a null-prototype object, which `eval-core` would read
   as empty (finding 18); an `EvalContext` the caller built, the entry path
   [SR40](../standing-rules.md#sr40) names; and a class instance and a `Registry`, which
   `eval-core` reads today and a later minor can admit. Revision 3 wrote here that an
   `EvalContext` "would be walked without this library's write guard"; measured, it reads
   nothing (finding 26), and is refused for that.
8. **What a recorder returns.** The draft had `true`, "a convenience and not a contract". In a
   published package what a caller can observe is the contract, whatever the plan calls it.
   *Decided, as recommended*: `undefined`, with § 3.4's item rule, under which no expression can
   read it.
9. **A recorded argument is the host's own object.** A copy would cost on every effect, and no
   copy is general: `structuredClone` throws on a function. *Decided, as recommended*: by
   reference, stated as a limit.
10. **`RuleStatus` is `'inactive' | 'skipped' | 'completed' | 'failed'`.** Phase 14's
    cancellation and Phase 16's timeout may want a fifth. *Decided, as recommended*: document the
    union as open, and fold a timeout into `'failed'` unless Phase 16 finds a reason not to.
11. **A rule's `id`.** Phase 14 reads `labels.<ruleId>.<decision>`, which needs an identifier,
    and a rule stored in a database may be keyed by a number or a GUID. Accepting any string now
    cannot be narrowed later. *Decided, as recommended*: any non-empty string in 0.1.0, with Phase 14
    reading a label by a computed member where the id is not an identifier; a decision's `name`
    is an identifier either way.
12. **`colonIdentifiers`' default.** Every rule in the design is written with colon-joined names,
    and the option is off by default in `eval-core` and in both siblings. A default cannot change
    after 0.1.0 without a breaking release. No recommendation: it turns on how the first host
    names its facts. *Decided*: off by default, set by the option, as in `eval-core` and both
    siblings. The first host is the maintainer's, whose earlier rule engine writes colon-joined
    names in every expression; it sets the option once, on its registry.
13. **A host function `eval-core` refuses by its source text** (finding 11). This library could
    bind each implementation inside a closure of its own, whose text `eval-core` would read
    instead; a wrapped function that mentions `globalThis` was called. That would switch off a
    check of `eval-core`'s for every host function, silently. *Decided, as recommended*: bind the
    implementation as given, and state the limit with the message a host will see.
14. **A field whose value is a promise.** A host function may return one, and no tree shows it.
    Left alone, the promise is stored in `calc`, and a decision that reads it takes the truthy
    branch. Phase 16 awaits a calculation's value, so storing one now is behaviour a later
    release would change. *Decided, as recommended*: a field whose value is an instance of `Promise` fails
    the run, with a message that names the field (P-1). An effect's argument may be one: it is
    the sink's to await.
15. **Which `eval-core` options a caller can set.** `maxIterations` is the one with a use: a host
    may want a lower budget than 100,000 per field, or `Infinity`. Every option forwarded is a
    published field of `CompileRuleOptions` or of the input. *Decided, as recommended*: none but
    `colonIdentifiers` in 0.1.0 (P-1); `maxIterations` is additive when a host asks.
16. **`calc:name`, the colon for the dot.** Under `colonIdentifiers` it is one identifier, an
    unknown fact, and reads `undefined` with no error (finding 13). The design writes facts with
    colons and variables with a dot, so the slip is likely. *Decided, as recommended*: under
    `colonIdentifiers`, an identifier whose first segment is a reserved name is a compile error
    (P-1). It costs a host nothing unless it names a fact `calc:…`. Revision 4 measured the rule
    and found that sentence too narrow: the cost is a fact under any of the five prefixes,
    `event:` and `error:` among them (finding 28, § 7). The maintainer then confirmed the
    decision with the cost in view: the earlier engine's names are an identifier and an index,
    `Q1:1` or `Q2:12`, and none starts with one of the five.
17. **What `compileRule` gives for a rule with problems**: a value holding them, or a throw. The
    design's "returns all problems at once" reads as the first, and a throw carries one message.
    *Decided*: it does not throw; it returns the problems. *Amended* by the step 3 third
    follow-up (Revision 7, "The fourth review"): a `match`'s walk stops at the first of two bounds
    it meets: at its 101st problem it gives its first 100 and one saying there are more; past
    100,000 values it gives the size problem alone, whatever it had found. So what `compileRule`
    returns stays bounded; every other field returns every problem. Not P-1, which lifts a rejection later: an amendment, whose bound a later minor
    can raise.
18. **Whether a `RuleProblem` carries a stable `code`** beside its `path` and `message`. Without
    one a host tells problems apart by matching text, and the text becomes a contract.
    *Decided*: yes.
19. **A free-form field on a rule**, given that an unknown field is an error. A stored rule
    usually has a description, and a host may keep data of its own beside it. *Decided*:
    `description`, a string, and `meta`, any JSON value, both ignored; every other unknown field
    stays a problem, so a misspelt field is still caught.
20. **Whether `statements` applies to an effect item.** *Decided*: no. Statements are for the
    expressions of a rule's conditions and calculations; an effect is the rule's handler for an
    output, and an item is one call of a declared effect in both settings (§ 3.4).
21. **An option `compileRule` does not define.** Both sibling libraries accept `caseInsensitive`,
    and a caller who passes it here would have it ignored, with a rule's names then read as
    written and no error anywhere. *Decided*: `compileRule` throws in 0.1.0. `caseInsensitive`
    is to be supported in a later minor, which is additive, since the option is refused today.
22. **Where `runRuleTest` takes the host's function implementations.** *Decided*: the
    maintainer's answer was "rule tests are separated to test the rules providing the
    expectations". This plan reads it as: a test is data stored apart from its rule, so the
    implementations are an argument of their own. Confirmed by the maintainer at step 1's gate.
23. **Whether 0.1.0 promises to run in plain Node.** *Decided*, by the maintainer's rule: "do
    other libraries work in Node? If yes, we can make such the promise, otherwise no". Measured
    (finding 25): as installed, none loads; with `@angular/compiler` imported first, all three
    load and evaluate; no README of theirs documents that import. This plan reads that as
    "otherwise" (P-1): no promise in 0.1.0, and a register entry, [A63](../backlog.md#a63).
    Confirmed by the maintainer at step 1's gate.

## 9. Contract after this lands

Written by step 11, from the code at `8b8f577`, which the tag `eval-rules@0.1.0` names. It is what
Phase 13's plan starts from, and what a release of `eval-rules` before Phase 13 keeps.

**What there is.** `@zvenigora/ng-eval-rules` 0.1.0 on npm, published 2026-11-30, whose peers are
`@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and `acorn-walk` `^8.3.0`; the names of
[§ 5](#5-public-api-surface-added), whose shapes are bound from 0.1.0
([SR12](../standing-rules.md#sr12)); its README, whose sentences have their claim → witness rows in
step 7's tables and whose `ts` blocks each have a case in `readme-examples.spec.ts`; and four pages
of the demo, under `features/rules/` and at `use-cases/survey-rule` (step 8), on the site since its
deploy from `c864ef4`.

**What a later phase adds to, and cannot change**, is
[§ 3.8](#38-what-phases-13-to-16-need-from-010s-shapes)'s fourteen rows, each read against the
`.d.ts` in step 7 (12.7e) and each held. A problem's `code`, `RuleStatus` and a trace entry's `kind`
are documented as open, so a new value is additive; a result, a trace and a problem are read and
not built, so a new optional field is additive; an effect's declaration is an object, so Phase 13's
`key(args)` is a property of it; `CompiledRule` publishes its `id` alone, so the engine reads the
compiled form inside the package; and `labels`, `run` and `error` are reserved. A refusal of 0.1.0
can be lifted by a later minor, and an acceptance cannot be withdrawn: [§ 10.2](#102-p-1-counted)
lists the refusals P-1 made, now [SR51](../standing-rules.md#sr51), and which of them a later phase
already asks to lift.

**What Phase 13 inherits** (§ 8 q2): `onError` and `triggers` are compiled and run by nothing, so
§ 3.4's rules for an `onError` item are published. Phase 13 can lift one of them and cannot add
one.

**A release of `eval-rules`** follows [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing),
as the other three packages' do. Its `eval-core` peer stops below 0.17.0, so an `eval-core` 0.17.0
releases `eval-rules` in the same commit, with the range raised
([SR42](../standing-rules.md#sr42)). Its next release carries [A70](../backlog-retired.md#a70), the
backlog
batch chosen at this phase's boundary ([SR48](../standing-rules.md#sr48)).

**Left open.** The entries this phase opened and did not fix, each in the register and each but
A70 not scheduled: [A62](../backlog.md#a62), [A63](../backlog.md#a63), [A64](../backlog.md#a64),
[A67](../backlog.md#a67), [A68](../backlog-retired.md#a68), [E7](../backlog.md#e7),
[E8](../backlog.md#e8),
[E9](../backlog.md#e9), [E10](../backlog.md#e10) and [F35](../backlog-retired.md#f35).

## 10. Retrospect

Written in step 11, 2026-11-30 ([SR7](../standing-rules.md#sr7)). Like the Phase 19 plan's, it
keeps what a later plan can reuse; each step's Outcome in § 4 says what that step did.

### 10.1 What landed

`@zvenigora/ng-eval-rules` 0.1.0, a new package, published 2026-11-30 and tagged at `8b8f577`, in
ten steps and 30 commits from 2026-11-18 to 2026-11-29, and this record. Beside the plan, between
its steps 3 and 5, ran `eval-core` 0.16.1, [A65](../backlog-retired.md#a65)'s security fix
(`188c0d9`, recorded by `e74f1e9`), a register note (`c3f0288`), and A64's track and `eval-core`
0.16.2.

| Step | Commits | Trailer | `eval-rules` cases |
| :--- | :--- | :--- | ---: |
| 1 | `b3fc6be` | Claude Sonnet 5.5 | — |
| 2 | `3a5e544`, `e73bc28` | Claude Sonnet 5.5 | 35 |
| 3 | `d42d2cf`, and three follow-ups, `7e10e5a`, `6997575` and `1993c81` | Claude Opus 5.5 | 268 → 310 |
| 4 | `252f618` | Claude Opus 5.5 | 486 |
| A64's track and `eval-core` 0.16.2 | `ed8dc0c`, `47f4634` and `b117c9d`; `52fced7` and `4aa4b37` | Claude Opus 5.5; Gemini 4 Neon for `b117c9d` and `4aa4b37` | 486 |
| 5 | Six, 12.5a to 12.5f, `78e254c` to `3d6ed8f` | Claude Opus 5.5; Gemini 4 Neon for 12.5d | 505 |
| 6 | Four, 12.6a to 12.6d, `e9d4cd0` to `57bbf67`, and 12.6e, `d016637` | Claude Opus 5.5, with Gemini 4 Neon for 12.6a and 12.6d | 585 → 590 |
| 7 | Seven, 12.7a, 12.7t and 12.7b to 12.7f, `29854a4` to `0a21961` | Claude Opus 5.5, with Gemini 4 Neon for 12.7a, 12.7t, 12.7e and 12.7f | 618 |
| 8 | `64a8445`, `c135956` | Claude Opus 5.5, with Gemini 4 Neon for 12.8b | 618; `demo` 23 → 27 |
| 9 | `8b8f577` | Claude Opus 5.5 and Gemini 4 Neon | 618 |
| 10 | `c864ef4` | Claude Opus 5.5 and Gemini 4 Neon | 618 |
| 11 | This commit | This commit's | 618 |

The other libraries' counts moved with `eval-core`'s work beside the plan, and in no step of it
([SR10](../standing-rules.md#sr10)): `eval-core` 3533 → 3553 in 0.16.1, then 3566, `eval-signals`
462 → 478 and `eval-forms` 391 → 394 in A64's track. The register's live entries went from 21 to 34:
the plan opened twelve, [A62](../backlog.md#a62) to [A64](../backlog.md#a64),
[A67](../backlog.md#a67) to [A70](../backlog-retired.md#a70), [E7](../backlog.md#e7) to
[E10](../backlog.md#e10) and [F35](../backlog-retired.md#f35), and fixed one, A69, before the
release;
0.16.1's post-publish commit opened [A66](../backlog-retired.md#a66) and
[F36](../backlog-retired.md#f36), and A65,
which it retired.

### 10.2 P-1, counted

[§ 0](#0-rules-the-plan-adds)'s rule was used 25 times, each marked where it was made. A use is a
refusal, or a promise left out, that a later minor can lift without a breaking release.

| # | What 0.1.0 refuses, or does not promise | Where | Asked to lift by |
| ---: | :--- | :--- | :--- |
| 1 | A `this`, anywhere | § 3.4, finding 15 | — |
| 2 | With statements off, a statement below a field's root | § 3.4, finding 9 | — |
| 3 | With statements on, a statement `eval-core` does not evaluate | Revision 7 | — |
| 4 | `labels` and `run`, in any position | § 3.4 | Phase 14, which reads both (§ 3.8) |
| 5 | `error` in an `onError` item as a binding, an assignment target or the operand of a `delete` | Revision 7 | — |
| 6 | `event` as the operand of a `delete` | Step 3's follow-up | — |
| 7 | A declared function's or effect's name as the operand of a `delete` | Step 3's follow-up | — |
| 8 | Under `colonIdentifiers`, a reserved name as an identifier's first segment | § 8 q16 | — |
| 9 | A `calc.` read in an `onError` item | § 3.4 | Phase 13, which decides what had run when a rule failed |
| 10 | A declared effect anywhere but as the one call of an item | § 3.4, finding 14, § 8 q6 | — |
| 11 | An optional call as an effect item | Revision 7 | — |
| 12 | A name declared twice in one list | Revision 7 | — |
| 13 | A label that is not a finite number, a string or a boolean, and a pattern value JSON does not write, `NaN` and the infinities among them | Revision 7 | — |
| 14 | A `match` past 64 nested levels or 100,000 values | Step 3's follow-up | — |
| 15 | A key in an effect's declaration, which throws | Revision 7 | Phase 13's `key(args)` (§ 3.8) |
| 16 | The design's `log` flag, which is an unknown field | § 3.2 | Phase 13, with the logger (§ 3.3) |
| 17 | An own input key `RuleInput` does not name, which throws | Step 4 | — |
| 18 | A field the input inherits, which throws | Step 4 | — |
| 19 | An implementation that is not a function, which throws | Step 4 | — |
| 20 | A host function that pops the rule's own scope, which fails the run | Step 4 | — |
| 21 | Facts whose prototype is not `Object.prototype` | § 8 q7 | A later minor, when a host needs it ([E8](../backlog.md#e8)) |
| 22 | A field whose value is an instance of `Promise`, which fails the run | § 8 q14 | Phase 16, which awaits it (§ 3.8) |
| 23 | An `eval-core` option other than `colonIdentifiers`, `maxIterations` among them | § 8 q15 | A later minor, when a host needs it (E8) |
| 24 | No promise to run in plain Node | § 8 q23 | — ([A63](../backlog.md#a63)) |
| 25 | A `RuleTest` field whose value is `undefined`, read as absent: neither checked nor compared | 12.6b | — |

Five are already asked to lift by a later phase of the design: rows 4, 9, 15, 16 and 22. Two more,
rows 21 and 23, are in E8 for a later minor, and wait for a host; E8's third, `caseInsensitive`,
which the maintainer already wants, was refused by § 8 q3 without the mark. None is lifted yet:
0.1.0 is the package's first release, so this table is what the next retrospect counts from.

Twice the rule was weighed and not applied. In § 8 q2 it argued for leaving `onError` and
`triggers` out of 0.1.0, and the maintainer kept both, compiled only, so Phase 13 inherits their
compile rules (§ 9). § 8 q17's bound on a `match`'s problems is an amendment, not a use: it lifts
no refusal.

### 10.3 How the commits ran

**Before 2026-11-25, a commit took as many rounds as its review asked for.** Step 3 was one commit
and three follow-ups. Step 4 was one commit, `252f618`, pinned fifteen times, 12.4a to 12.4o, under
thirteen reviews, and A64's first commit, `ed8dc0c`, nine times. On 2026-11-25 the maintainer
wrote: "10 iterations for something named a small commit is not good". The working agreements of
that day (§ 10.5) followed.

**From step 5 on, each commit had at most one review and one fix round**: 22 commits in steps 5 to
10. A re-cut for the reviewing chat's own pre-flight miss, before the review, was not counted as a
round; 12.7a and 12.7c each had one, a red first gate. Where a second review would still have
stopped a commit, the text was cut to the contract and the finding recorded. Step 7's README took
seven commits and opened no entry.

**The commits were split by what they needed.** Twelve name Antigravity's Gemini 4 Neon in their
message: three written by it, `b117c9d`, `4aa4b37` and `ca8adf2`, and nine written in the reviewing
chat as an exact patch or a delta, which it applied through the index, compared with the stated
tree, gated and committed: `e9d4cd0`, `57bbf67`, `29854a4`, `2d569d6`, `68f3d8d`, `0a21961`'s amend,
`c135956`, `8b8f577` and `c864ef4`. Claude Code on Opus kept the commits that needed the
`code-reviewer`, a new spec file or exploration on the maintainer's tree. The reviewing chat
measured what it could in its sandbox first: doc-links and release-tags, the README's examples on a
harness over the published `eval-core` 0.16.2, and the spec type-check; Jest does not run there.

### 10.4 Process traps

- **A count outlives a release sweep in a file the sweep did not read.** `docs/standing-rules.md`'s
  opening said "all three libraries", and SR12 "All three packages are published", through 12.9a and
  12.10a, whose sweeps read the package documents, the root files and the progress lines. This
  commit says four ([SR31](../standing-rules.md#sr31)).
- **A release commit's file list is the previous release commit's, not the step's alone.** 12.9a's
  pre-flight read `52fced7`'s: it had also touched the register's *Unreleased* row and the progress
  lines, which step 9's Files line did not name, and A62's "What is published", which
  `SECURITY.md`'s change made false.
- **"Published" written before the publish is a prediction.** 12.9a wrote "released, pending
  publish"; "Published at" is 12.10a's, as `eval-core` 0.16.2's was `4aa4b37`'s.
- **A CHANGELOG date written in the evening in Toronto is the next day in UTC.** 12.9a was written
  at 19:37 EST, 00:37 UTC, and dated 2026-11-30, which npm's date confirmed.
- **What npm holds is the maintainer's checkout.** The tarball's seven files equal the build of
  `8b8f577` after CRLF line ends in the CHANGELOG, the LICENSE, the README and the source map's
  sources, from `core.autocrlf`; and npm listed `0.0.0-stage`, its own placeholder for staged
  publishing, which is no release of this repository and has no tag (step 10).
- **A new package's first gate is read by the other packages' specs.** Step 3's first run was red
  in `eval-core`, whose `SECURITY.md` member reader reads every exported type's members across the
  packages and met `RuleProblem`'s `message` (Revision 7). A README that names an exported type
  turns `export-list.spec.ts` red while the type is allowlisted (12.7c), and `public-api.spec.ts`
  reads two of the README's headings (12.7a).
- **A redirected gate logs no counts without `--output-style=static`** (12.7b), and the
  maintainer's environment colours the log (12.7c): a script that reads it strips the ANSI codes
  and normalizes whitespace first.
- **A limit stated over a run is a claim over `eval-core`'s refusals too.** 12.7d's review stopped
  on three sentences, each with a measured counterexample: a destructuring or blocked target that
  `eval-core` refuses before the right side runs (C-1), a name it blocks (C-2), and a function's
  source text that passes its heuristic as native (C-3). The fix round cut each to what its rows
  witness.

### 10.5 Rules weighed

Each rule of § 0, and the agreements of § 10.3, were weighed against the steps they governed. The
rule texts are in `docs/standing-rules.md`, each with its *Origin* and *Red*.

| Candidate | Decision | Reason | *Origin* in this plan |
| :--- | :--- | :--- | :--- |
| P-1, where the design leaves a reading open, 0.1.0 ships the stricter one | **Promote, SR51** | Used 25 times, each found by its mark, five already asked to lift by a later phase (§ 10.2). It holds for every first release and every new shape, and the Phase 17 plan's § 0 carries the same rule under the same name, which a citation can replace | § 0; § 10.2 |
| The working agreements of 2026-11-25: at most one review and one fix round per commit, a review that stops only on a Critical or on a shipped sentence a measured counterexample shows false, the text cut to the contract and the finding recorded otherwise; a pre-flight that greps every sentence a change makes false before a prompt is written; shipped text that states the contract only; and the exact-patch and delegation routes | **Kept as agreements**, recorded here | They held through 22 commits (§ 10.3). They govern how the reviewing chat and the local agents divide a commit, outside this repository, and the contract-only rule is [SR44](../standing-rules.md#sr44) and [SR45](../standing-rules.md#sr45) in practice. The maintainer's decision at this step | § 10.3 |
| A release commit's file list read from the previous release commit's | **Declined**, recorded here | [SR3](../standing-rules.md#sr3) and [SR4](../standing-rules.md#sr4) widen a Files line in the step that finds it, as 12.9a's pre-flight did; nothing reached the maintainer's checkout wrong | § 10.4 |
| A CHANGELOG date in UTC | **Declined** | [SR11](../standing-rules.md#sr11) and CONTRIBUTING's Releasing already say npm's publish date in UTC | § 10.4 |
