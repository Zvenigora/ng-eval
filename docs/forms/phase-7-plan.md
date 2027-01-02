# Phase 7 Plan — `@zvenigora/ng-eval-forms` 0.12.0, a field's state in an expression

**Status: Revision 1, complete: steps 1 to 9 done, `eval-forms` 0.12.0 published 2026-12-31.** Step
1 made the plan active, step 2 added the states at `/reactive`, step 3 those at `/signals`, with
`root`, step 4 the refusal of a state that depends on the rule, step 5 the README's sections, and
step 6 two pages of the demo. Step 9 wrote [§ 9](#9-contract-after-this-lands), what a later minor
starts from, and [§ 10](#10-retrospect).

An expression of `eval-forms` reads the values of a form's fields. This phase lets it read five
things about a field's state too, by the same names at both entry points: `email$touched`,
`email$dirty`, `email$valid`, `email$invalid` and `email$pending`. The phase is reserved in
[`ROADMAP.md`](../../ROADMAP.md), and its brief is [E1](../backlog-retired.md#e1), whose premises
[§ 1.2](#12-findings-that-shape-the-plan) corrected.

Its questions, D1 to D12, were decided by the maintainer on 2026-12-29, each as recommended, via
four question cards, whose wording was Claude's. [§ 2](#2-decisions--recorded-not-reopened) holds
them, and the readings that follow from them, which are Claude's and were not put as questions.

A statement here about how `eval-forms` or Angular behaves is a row of
[§ 1.3](#13-mechanism-questions-measured), or it says it is a prediction.

**No question is open.** The phase ships **one release, `eval-forms` 0.12.0**, a minor, and no other
package's.

## 0. Rules the plan adds

None. [SR51](../standing-rules.md#sr51), the stricter reading, is marked **P-1** where it is used,
so that the retrospect counts the uses.

## 1. Current state

### 1.1 What exists today

- Published: `eval-core` 0.16.6, `eval-signals` 0.10.0, `eval-forms` 0.11.0, `eval-rules` 0.5.0 and
  `eval-template` 0.1.0.
- `/reactive`: `createControlSource` mirrors each control of a flat `FormGroup` as an accessor over
  one `toSignal` of its `valueChanges`; `sync`, on the group's `events`, re-points the mirror of a
  replaced control, closes a removed one's and opens an added one's. Each field's context has one
  lookup, over that source.
- `/signals`: `createExpressionRules(model, options)` reads the model only. Each rule's context has
  one lookup, over one `computed` per key and casing rule. No registrar uses the field context
  Angular hands its logic function.
- `applyErrorPolicy`, in the package's root, lets a `SignalContextWriteError` and a
  `BlockedWriteError` through every `onError`.
- The README's "What an expression can name" says that form state is not addressable, and why. Its
  "What is not here" says so again, and so does each of the two worked examples.
- The gate at bda7d10: `eval-core` 3755, `eval-signals` 503, `eval-forms` 605, `eval-rules` 1106,
  `demo` 60 and `eval-template` 1152, 7 projects; doc-links 548 files, 4835 links, 30 published, 0
  dangling; release-tags 71 rows, 81 tags, 0 failing.

### 1.2 Findings that shape the plan

1. **E1's two shapes were not the only two, and the flat one costs what a value costs** (M1). Until
   this plan, E1 said that per-field state needs nested signals or one signal for all of it. A flat
   name read through its own `computed` needs neither. One signal for all state re-runs every rule
   that names any state, and at `/signals` it cycles (finding 2).
2. **At `/signals` a rule can close a cycle, which E1 did not mention** (M2). Angular computes a
   field's `touched`, `dirty`, `valid`, `invalid` and `pending` from its `hidden` and `disabled`,
   which `evalVisible` and `evalDisabled` set. So a rule cannot read its own field's state, nor that
   of the top-level field that holds its field; and a rule on the whole form cannot read any
   field's, since each inherits from the form. Under the default `onError` the rule reads as absent,
   and Angular throws "Detected cycle in computations." later, where the application reads
   `form().valid()`. `evalText`, `evalClass`, `evalStyle` and `evalTemplate` write metadata, which
   no state reads, and do not cycle. `/reactive` writes nothing back to the form, and does not
   cycle.
3. **Only half of the mechanism exists at `/signals`** (M3). A rule's context exposes its own
   field's state. Another field's is reached from the schema's root path, which a rule does not
   have, so the host gives it (D2, D9).
4. **`control.events` is enough at `/reactive`** (M4). E1 named `statusChanges` for `valid`;
   `events` carries that change too, on Angular 19.0.0 and on the workspace's.
5. **The two Angulars disagree about a disabled field** (M5). A disabled reactive control keeps its
   `touched` and `dirty` flags and is not `valid`; a disabled signal field reads as not touched, not
   dirty and valid. D3 takes the second at both. One difference is left, and no formula over a
   control removes it: a `markAsTouched()` made while the field is disabled is kept by a reactive
   control and dropped by a signal field, so the two disagree once the field is enabled again.
   `markAsDirty()` is kept by both.
6. **A template's names cannot be read before it renders** (M6). `compileTemplate` returns an opaque
   value. So what D6 refuses at registration in a rule can be refused in a template only when a
   macro reads the name, and the same holds for a computed name, `this["email$" + x]` (D11).
7. **The state subscription can wait for the first read** (M7). `toSignal` throws inside a
   `computed`; a plain subscription that writes a signal does not, and `control.events` emits
   nothing on subscribing. So `/reactive` opens one subscription, on the one control a name reads,
   the first time it is read. No name has to be collected from the rules, and a computed name is
   covered.

### 1.3 Mechanism questions, measured

Run in the reviewing chat's sandbox on 2026-12-29, on the source at bda7d10 under Jest, Angular
22.2.3, and not pinned ([SR47](../standing-rules.md#sr47)). M4, M5 and M7's `/reactive` rows ran on
Angular 19.0.0, 22.0.0 and 22.3.4 too, with the same output, and M2, M3, M5, M6 and M8's `/signals`
rows on 22.0.0 and 22.3.4; M2 names the differences. `setErrors` in M4 ran on 19.0.0 and 22.2.3
only, and M1, M2's marked item of an array, M3's option type and M8's last sentence were run on
22.2.3 only. A prototype of both adapters gave M2 to M8, and `eval-forms`' 605 cases passed over it
unchanged. No shipped sentence is to rest on a row alone: the step that ships it pins it with a
case.

| Row | Question | Result |
| :--- | :--- | :--- |
| M1 | Twenty fields, one text rule each on its own `touched`; one field touched; three shapes: a flat name, one signal of all state, and an object of getters | Rules run again: 1, 20 and 1, at both entry points. A value write runs none |
| M2 | `evalVisible` and `evalDisabled` rules, `onError: 'throw'`, reading each of the five states of: the rule's own field; the field that holds it; any field, from a rule on the whole form; the array that holds it, under `applyEach`; another field | The first four: `valid`, `invalid` and `pending` cycle, but the array's `pending` not on 22.0.0; `touched` and `dirty` do once a field is marked, an item's for the array. Another field: all five read, a group's among them. `evalText` on its own field and on the whole form: all five read. Two `evalVisible` rules that read each other's `valid` or `invalid`, under the default `onError`: `form().valid()` throws, and on 22.0.0 for `pending` too |
| M3 | Ways to another field's state | `ctx.stateOf(p.email)` from the root path `p`, from a rule of a nested schema and of `applyEach` too. A name the model lacks throws NG01901. One factory and one model under two forms: each form's rule reads its own form's state. `SchemaPath<object>` as the option's type takes `p` and a group's path, and refuses a leaf's path, `{}` and a signal |
| M4 | Does `control.events` alone follow `markAsTouched`, `markAsDirty`, `setValue`, `disable`, `enable`, `setErrors`, `reset` and an async validator that settles? | Yes |
| M5 | The five states by D3's formula ([§ 3.3](#33-the-states-at-reactive)) and at `/signals`: initial, touched, dirty, disabled, enabled again, written, reset, marked while disabled, then enabled | Equal in every row but the last, where `touched` is `true` at `/reactive` and `false` at `/signals` |
| M6 | A state name with no root path: in each registrar's rule, in a template, as a computed name | A rule's names can be refused when it registers; the other two when they are read |
| M7 | `/reactive`'s subscriptions to `events` | None with no state name, none before a read. Four properties naming three states of one control, one of them a template and one a computed name: one, on that control. None after `destroy()`. A rule that reads `b$touched`: a value write or a `markAsDirty()` of `b` does not run it again, a `markAsTouched()` does once |
| M8 | A wrong root path: a nested schema's, a group's, another form's, one under a factory over another model | Each told from the right one by whether `ctx.valueOf(root)` is the factory's model value. Without that check, a nested schema's path reads a field of the same name inside the group |

## 2. Decisions — recorded, not reopened

| # | Question | Decided | Alternatives put |
| :--- | :--- | :--- | :--- |
| D1 | How an expression spells a field's state | Flat, `email$touched`; a model key or a control of that name wins | An object, `$state.email.touched` |
| D2 | How a `/signals` rule reaches another field's state | The schema's root path `p`, an option | A function that returns the form |
| D3 | `touched`, `dirty` and `valid` of a disabled field | The same at both: `/reactive` answers as Signal Forms does | Each Angular's own answer |
| D4 | A `visible` or `disabled` rule at `/signals` that reads state depending on itself | Own and parent state refused, naming the key, whatever `onError` is; two rules that read each other's state are documented, not detected | Also detect loops between rules; document only |
| D5 | Which states | `touched`, `dirty`, `valid`, `invalid`, `pending` | The first three; the five with `pristine` and `untouched` |
| D6 | A state name at `/signals` with no root path given | Refused at registration, naming the option; a model that holds the key when the rule registers still works | Reads `undefined`, as today |
| D7 | The whole form's state, `$valid` | Out of scope, recorded here | Include it |
| D8 | A field hidden by its `visible` rule, at `/reactive` | The control's own state, so `email$valid` agrees with `form.valid`; the README says that a hidden field reads differently at the two entry points | The same as `/signals` |
| D9 | The option of D2 | `root: p`, on the factory and on each registration, a registration's winning; a root that is not the form's own throws under every `onError` | The same with no check; on the factory only |
| D10 | A new exported error class for the refusals | None: a plain `Error`. `applyErrorPolicy` and the root's exports do not change | Export a class |
| D11 | A template that names a state with no root path given | Throws at the first read, under every `onError`, naming the key and the option, and so does a computed name in a rule. It amends D6 for those two | Render as missing; release an `eval-template` that lists a template's names first |
| D12 | A demo step before the release | Two examples, one under `forms-reactive` and one under `forms-signals` | None |

**Readings that follow**, Claude's:

- **R1. The name.** A state name is split at its last `$`: the state is what follows, one of the
  five, and the field is what precedes, not empty. So `a$b$touched` is the field `a$b`, and
  `email$tuched` and `$touched` are ordinary names, which read as absent where nothing holds them.
- **R2. "Wins" is by presence, not by value.** A model that holds the key `email$touched`, or a
  group that holds a control so named, answers for it even while its value is `undefined`.
  At `/reactive` that is a control the binding mirrors: a nested group, which it refuses, or a
  control added with `{ emitEvent: false }`, which it never learns of, is not asked (corrected by
  step 2).
- **R3. A field that is not there.** With a root path, a state of a field that the model lacks, or
  holds as `undefined`, reads `undefined`, as such a field's value does, and is followed when the
  field appears: Angular has no field for either. `/reactive` reads `undefined` for a control the
  group lacks.
- **R4. D6 refuses the name, not the field** (**P-1**). With no root path, `nope$touched` is refused
  though the model has no `nope`. A name the expression binds itself, as in `x$valid => x$valid`, is
  not refused.
- **R5. A rule on the whole form** (**P-1**). D4's "own and parent" is read as every field state
  that depends on the rule. An `evalVisible(p, …)` or `evalDisabled(p, …)` that names any field's
  state is refused, since M2 shows it cycles, though the model lacks the field (step 4).
- **R6. When D4 refuses.** At registration, where the name is the rule's own field at the top level,
  or the rule is on the whole form. Otherwise when the rule first runs, since Angular tells a rule
  its place in the form only then; a path of a schema that `applyWhen(p, …)` applies to the whole
  form is told then too (added by step 4). A name written in the rule is refused then whichever
  branch the rule takes (**P-1**), so a rule fails when it is tried and not when its data changes; a
  computed name is refused when it is read while the rule runs, and not in a function called after
  the run, when nothing waits on the rule (corrected by step 4).
- **R7. Casing.** Under `caseInsensitive` at `/signals`, the field is matched as a model key is,
  exactly first and then without case, and the state's own name without case. D4 and D6 check the
  corrected name.
- **R8. The helpers are written at each entry point**, as
  [Phase 18's P17](phase-18-plan.md#2-decisions--recorded-not-reopened) has it, since an entry point
  cannot import a file the root does not export. So the root exports nothing new.
- **R9. `createControlSource` keeps its behaviour.** It is exported, and its record holds values
  only. The state lookup is `bindFieldProperties`' own.
- **R10. A wrong `root` value** (**P-1**). Anything but `undefined` or an object throws where it is
  given, naming the option: the factory's when the factory is created, a registration's when it
  registers.

## 3. Design of 0.12.0

File names are proposals until the step that writes them.

### 3.1 What an expression reads

| Name | `/reactive`, for a control of the group | `/signals`, for a top-level field of the model |
| :--- | :--- | :--- |
| `email$touched` | `touched && enabled` | `stateOf(p.email).touched()` |
| `email$dirty` | `dirty && enabled` | `….dirty()` |
| `email$valid` | `valid \|\| disabled` | `….valid()` |
| `email$invalid` | `invalid` | `….invalid()` |
| `email$pending` | `pending` | `….pending()` |

At `/signals` a top-level field can be a group or an array, and its state is Angular's for the whole
of it. A write to a state name is refused as every write to a key is, by a
`SignalContextWriteError`.

### 3.2 Where each part lives

- `/reactive`: `field-state.ts`, R1's reader; `control-mirror.ts`, what `control-source.ts` holds
  today and the state lookup, not in the barrel; `control-source.ts`, `createControlSource` over it
  (R9); `field-schema.ts`, one more lookup on each field's context, after the form's.
- `/signals`: `field-state.ts`, R1's reader again (R8), and the private error with the policy that
  lets it through; `state-reader.ts`, the checks and the read; `model-source.ts`, a memo of which
  spelling the model holds, and a state lookup for a key whose value is absent; `rules.ts`, the
  option `root`, and each registrar handing its rule the field context Angular gives.
- The root: nothing.

### 3.3 The states at `/reactive`

- The first read of a state of a control opens one subscription to the `events` of that control,
  which ticks a signal, and keeps one `computed` for each state read, over that signal and § 3.1's
  formula. A rule depends on the `computed`, so an event that leaves the state as it was does not
  run it again.
- The value handed to the rule is read from the control, and not from the `computed`, as a value is
  today: so `invalidate()` recovers a `markAsTouched({ emitEvent: false })`.
- A rule that recovered a state so holds what the `computed` does not. The next event may leave the
  state as the `computed` last had it, which would not run the rule again. So a read that answers
  otherwise than the `computed` is remembered, and the first event after it counts as a change
  (added by step 2).
- The subscription follows the mirror's own channel: a replaced control is followed at once, a
  removed one is let go of, and `destroy()` ends them all.
- What the README says of values holds for state: a removed control's state stays at its last value,
  and an added control's is not seen, until `invalidate()`.

### 3.4 The states at `/signals`

- `root` joins `ExpressionRuleOptions`, typed `SchemaPath<object>`, resolved per key as `onError`
  is. A factory made inside the schema function takes it once; one made outside is given it at each
  registration that names a state.
- A rule's lookup asks the model first. For a key whose value is absent it asks R1's reader, then
  whether the model holds the key itself (R2), then for the root path (D6, D11), then whether the
  state depends on the rule (D4), then for the field (R3), then whether the root is the form's own
  (D9), and then reads the field below the one that `root` stands for (corrected by steps 3 and 4).
- The field that `root` stands for is found in each run, through the context Angular hands the logic
  function, and kept after it: a function that a rule hands out can read a state later, as it can a
  value. It is not found when a state is read, since Angular climbs from a context by the depth of
  the rule that is running, and such a function can be called inside another field's rule. Step 4's
  check asks which field a rule runs for, so it needs the context of the run that is under way, and
  to put back an outer run's (corrected by step 3).
- D9's check compares `ctx.valueOf(root)` with the model's value, both untracked, so that the rule
  does not come to depend on the whole model. A path of another form, which makes Angular throw, is
  refused by the same message.

### 3.5 The refusals

Each is an `Error` that leaves the read under every `onError`, or is thrown at registration, from
`form()`. Each message names the registrar and the key:

| Refusal | When |
| :--- | :--- |
| A state name with no root path (D6, D11) | At registration for a name written in a rule; at the first read for a template's and for a computed name |
| State that depends on the rule (D4, R5) | At registration for the rule's own top-level field and for a rule on the whole form; otherwise at the rule's first run (R6). `evalVisible` and `evalDisabled` only |
| A root that is not the root path of a form over the factory's model (D9) | At the first read of a state |

The error is a class private to `/signals`, told apart by the policy each registrar builds from
`onError`; `evalTemplate`'s render gets the same policy. `applyErrorPolicy` stays the outermost call
of each logic function, as its count spec requires.

### 3.6 Out of scope, and where it goes

| Not in 0.12.0 | Goes to |
| :--- | :--- |
| The whole form's state, `$valid` (D7) | Here. A name with nothing before its `$` stays an ordinary name (R1), so a later minor can give it a meaning |
| `pristine` and `untouched` (D5) | Nothing: `!email$dirty` and `!email$touched` say them |
| Loops between rules (D4) | The README: two rules that read each other's state are not detected. Angular throws its error for a cycle, or a rule's `onError` takes it, and the form can then read as valid (corrected by step 5) |
| The state of a nested field, `address.street$touched` | Nothing: a name reads a top-level field. At `/signals`, `address$touched` reads the group |
| A field's errors | Nothing: none was asked, and it is additive |
| `compatForm` | Measured by step 3's review: a field over a `FormControl` reads the control's own `touched`, `dirty` and `valid`, disabled or not. No sentence of the README is about it (corrected by step 3) |

## 4. Work breakdown

One step per session and per commit ([SR2](../standing-rules.md#sr2),
[SR34](../standing-rules.md#sr34)); the gate after each ([SR8](../standing-rules.md#sr8)); the
`code-reviewer` before each commit that changes a file under `modules/`
([SR33](../standing-rules.md#sr33)), but for the files under `apps/demo` in step 6
([SR49](../standing-rules.md#sr49)). Behaviour is written test-first
([SR13](../standing-rules.md#sr13)), and every new check gets a probe, applied alone
([SR15](../standing-rules.md#sr15), [SR16](../standing-rules.md#sr16)). `eval-forms`' count moves in
steps 2 to 5, and `demo`'s in step 6; no other project's count moves
([SR10](../standing-rules.md#sr10)). No step times anything.

The `step` skill reads a plan's state from this table and from the last step with a recorded
**Outcome**, a bullet that ends each step's section and is written in the step's own commit. Every
step's list holds this plan and the lines that say which step is next, in the skill, `CLAUDE.md`,
`ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`. A step
that adds a line under the CHANGELOG's `[Unreleased]` names it in its Outcome
([SR11](../standing-rules.md#sr11)).

| Step | Subject | Files | Ships in |
| :--- | :--- | :--- | :--- |
| 1 | The plan active | This plan, the state lines, and `docs/backlog.md`'s E1, whose status names the plan | No package |
| 2 | `/reactive`'s states | Under `reactive/src/lib/`: `field-state.ts`, `control-mirror.ts`, `control-source.ts`, `field-schema.ts` and their specs, and `control-refusals.ts`, whose comment names the file that holds `sync`; `docs/backlog-retired.md`, whose D1 links a line of `control-source.ts`; `CHANGELOG.md`; the README's and `docs/forms/worked-example.md`'s sentences that it makes false | `eval-forms` 0.12.0 |
| 3 | `/signals`' states, with `root` | Under `signals/src/lib/`: `field-state.ts`, `state-reader.ts`, `model-source.ts`, `rules.ts`, `template-rule.ts` if the render's policy moves there, and their specs; `CHANGELOG.md`; the README's and `docs/forms/worked-example-signals.md`'s sentences that it makes false | `eval-forms` 0.12.0 |
| 4 | `/signals`: state that depends on the rule | `state-reader.ts`, `rules.ts` and their specs, `CHANGELOG.md`; `docs/backlog.md`, `docs/backlog-retired.md` and `docs/backlog-history.md`, E1 retired | `eval-forms` 0.12.0 |
| 5 | The README | `modules/eval-forms/README.md`, both entry points' `readme-examples.spec.ts`, the specs that witness its sentences (`field-schema.state.spec.ts`, `rules.state.spec.ts`, `rules.own-state.spec.ts`), `docs/forms/worked-example.md` and `worked-example-signals.md`, whose links name its sections, `CHANGELOG.md`, `SECURITY.md` if a limit is copied there, the root `README.md`'s row if it names what an expression reads | `eval-forms` 0.12.0 |
| 6 | The demo's two examples | Under `apps/demo/src/app/`: an example and its spec in `features/forms-reactive/` and in `features/forms-signals/`, and `registry.ts`; and, for the maintainer's request at his reading, `app.ts`, `app.spec.ts` and `styles.css` | No package: the demo ships in none |
| 7 | The release commit | The previous release's list (67b4ad5's, its `eval-forms` part), adapted: `package.json`, `CHANGELOG.md`, the README's publication sentences, and the state lines | The release, `eval-forms` 0.12.0 |
| 8 | The post-publish record | The previous record's list (bda7d10's), adapted | No package |
| 9 | The retrospect | § 9 and § 10 of this plan, `docs/standing-rules.md` if a rule is promoted, `docs/backlog.md`'s A73 and E2, which the maintainer chose at this boundary, the state lines | No package |

### Step 1 — The plan active

The state lines name this plan and step 2 as next, and the skill is retargeted, with the gate's
counts it starts from.

**Exit criteria**: the state lines agree with each other; doc-links green; the gate green, no count
moved.

- **Outcome** (2026-12-29, Revision 1). `CLAUDE.md`, the skill, `ROADMAP.md`, whose table of phases
  gains Phase 7's row, `docs/README.md`, `docs/release-history.md` and `docs/backlog-in-flight.md`
  name this plan active, step 1 done and step 2 next. [E1](../backlog-retired.md#e1)'s status said that no
  step had run; it and the entry's index row now say that the plan is active, and this step's Files
  row names `docs/backlog.md` for it ([SR4](../standing-rules.md#sr4)). E1 is the one live entry
  that names this phase. The step fixes no entry and opens none.

  The gate on the final tree, the counts the next steps start from: `eval-core` 3755, `eval-signals`
  503, `eval-forms` 605, `eval-rules` 1106, `demo` 60 and `eval-template` 1152, unchanged; doc-links
  549 files, 4885 links, 30 published, 0 dangling; release-tags 71 rows, 81 tags, all annotated, 0
  failing. Ships in no package.

### Step 2 — `/reactive`'s states

By [§ 3.3](#33-the-states-at-reactive). `control-source.ts`'s content moves to `control-mirror.ts`
first, with every spec unchanged and green, in the same commit.

**Exit criteria**
- M5's `/reactive` rows and an async validator's, each state in each row, through
  `bindFieldProperties`.
- M7's rows: no subscription to `events` without a state name or before a read; one for several
  properties naming one control; none after `destroy()`.
- A rule on `b$touched` does not run again on a value write or a `markAsDirty()` of `b`, and runs
  once on a touch, by a count of walks.
- A control replaced by a touched and by an untouched one, removed, added again and added late, as
  § 3.3 says; `markAsTouched({ emitEvent: false })` seen after `invalidate()`.
- A control named `email$touched` wins, while its value is `undefined` too (R2); `a$b$touched`,
  `email$tuched`, `$touched`, `nope$touched` and `constructor$touched` read as R1 and R3 say; a
  write throws a `SignalContextWriteError`; a template, a computed name and, under
  `provideColonIdentifiers()`, `Q1:1$touched` read.
- `createControlSource`'s record holds the group's names and no other (R9).
- The gate green.

**The wrong implementation**: the states without D3's formula, which the disabled rows turn red; a
dependency on the tick itself, which the count row turns red; the value read from the `computed`,
which the `emitEvent` row turns red; a subscription opened when the control is mirrored, which M7's
rows turn red.

- **Outcome** (2026-12-30, Revision 1). A rule or a template of `bindFieldProperties` reads the five
  states. The move of `control-source.ts`'s content was run first with every spec as it was, the
  state lookup in place: 605 of 605. `createControlSource` is now the values half of
  `createControlMirror`.

  Two things the prototype behind M2 to M8 did not show. A state touched with
  `{ emitEvent: false }`, recovered by `invalidate()` and then untouched by an event left the rule
  at `true`: the `computed` had `false` before and after. [§ 3.3](#33-the-states-at-reactive) has
  the rule that answers it ([SR4](../standing-rules.md#sr4)). And a function that a rule hands out
  can read a state for the first time after `destroy()`, where Angular 19.0.0 refuses the
  registration and rxjs reports its NG0205 later: past the teardown a state is read and nothing is
  subscribed to.

  The cases are `field-state.spec.ts`, `field-schema.state.spec.ts`, `control-mirror.spec.ts` and
  one in `control-source.spec.ts`. One case in `field-schema.spec.ts` changed: its title said that
  the form's resolver is a context's only lookup, and its `toEqual(['CA'])` passed over the second
  lookup's `undefined`; it is now a `toStrictEqual` that names both. Every new case is red under at
  least one of the step's 25 probes, and each probe's red set is pinned in the pack (m7-2a2). In the
  reviewing chat's sandbox the specs under `reactive/src/lib/` also ran on Angular 19.0.0, 20.0.0,
  22.0.0 and 22.3.4, where only cases that fail there on this step's parent fail, and none of this
  step's; that run is not pinned ([SR47](../standing-rules.md#sr47)).

  The first cut, m7-2a, was not committed: its code review measured two sentences to be false. "A
  control that has the whole name is read instead" was false where the binding does not mirror that
  control, and is now said of a mirrored one ([R2](#2-decisions--recorded-not-reopened)). The
  README's first sentence on reactivity was false of a value read after a silent write, as 0.11.0's
  is, and now has that exception. Of its other findings, a row and a probe pin that one event only
  is counted after a silent change; two wordings are corrected; and what Angular's directives change
  silently is [step 5](#step-5--the-readme)'s.

  Sentences the step made false and fixed, beyond those that said a state is not addressable: the
  README's Entry points, its row for `createControlSource`, the first sentence of Reactivity and two
  bullets of What is not here; and two passages of `bindFieldProperties`' JSDoc. The README's and
  `rules.ts`' "the same rule string means the same thing at both entry points" stay: each is about
  the polarity of `visible`, or about colon-joined names. `worked-example-signals.md` stays true
  until step 3. [D1](../backlog-retired.md#d1)'s link to line 165 of `control-source.ts` would
  dangle, now that the file is short, and is a permalink at the commit it cites
  ([SR6](../standing-rules.md#sr6)).

  The gate on the final tree: `eval-forms` 684 (+79); `eval-core` 3755, `eval-signals` 503,
  `eval-rules` 1106, `demo` 60 and `eval-template` 1152, unchanged; doc-links 554 files, 4894 links,
  30 published, 0 dangling; release-tags 71 rows, 81 tags, all annotated, 0 failing. Ships in
  `eval-forms` 0.12.0, by the line under its CHANGELOG's `[Unreleased]`. The step fixes no entry and
  opens none.

### Step 3 — `/signals`' states, with `root`

By [§ 3.4](#34-the-states-at-signals), without D4's check, which step 4 adds.

**Exit criteria**
- M5's `/signals` rows, each state in each row, and an async validator's; the same list as step 2's
  for the two entry points, so that a difference shows. The one difference, a touch made while
  disabled, is a row at each.
- `root` at the factory and at a registration, the registration's winning; a rule of a nested schema
  and one under `applyEach`, with the outer `p`; one factory under two forms, each reading its own.
- D6 for each registrar that takes an expression, for a field the model lacks, and not for a bound
  name (R4) or for a key the model holds; D11 for a template and for a computed name; each under
  `'undefined'`, `'throw'` and a function, which is not called.
- D9's four wrong paths, each refused under the three policies; R10's wrong values, at the factory
  and at a registration.
- R3's rows: a field added, removed and `undefined`; R2's; R7's in each casing, at each level.
- A colon-joined field, in a rule and in a template.
- A value write to `b` does not run a `computed` that reads a text rule on `b$touched` again; a
  touch does.
- The invocation-count specs green and unchanged.
- The gate green.

**The wrong implementation**: the root compared with nothing, which the nested schema's row turns
red; the model's value read tracked in D9's check, which a count of walks on an unrelated write
turns red; the field context dropped after the run, which the row of a function handed out turns red
(corrected by step 3: here a context kept too long turns no row red, and step 4's check is what
tells); `onError` handed on unwrapped, which the policy rows turn red.

- **Outcome** (2026-12-30, Revision 1). `ExpressionRuleOptions` gains `root`, and a rule or a
  template of `createExpressionRules` reads the five states through it. The code was run first with
  every spec as it was: the 260 cases under `signals/` pass.

  Two things differ from the prototype behind M2 to M8. A function that a rule hands out answers a
  state after the run, where the prototype gave `undefined` ([§ 3.4](#34-the-states-at-signals),
  [SR4](../standing-rules.md#sr4)). And D6's check leaves out a name that the rule also binds or
  assigns, wherever each stands: `email$touched ? (email$touched = 1) : 0` is refused when it is
  read and not when it registers, and the README and the JSDoc say so. `++` and `--` count as
  assignments, and under `caseInsensitive` the names are compared without case. M5's list differs
  from step 2's in two more places than the plan has: Signal Forms has no `setErrors`, and the async
  validator is a row of its own.

  The cases are `rules.state.spec.ts` and `field-state.spec.ts`. No existing case changed. Every new
  case is red under at least one of the step's 29 probes, but for 14 that the pack lists, and each
  probe's red set is pinned in the pack (m7-3a2). In the reviewing chat's sandbox the specs under
  `signals/src/lib/` also ran on Angular 22.0.0 and 22.3.4; that run is not pinned
  ([SR47](../standing-rules.md#sr47)).

  The first cut, m7-3a, was not committed: its code review measured the README's sentence on a
  hidden, a disabled and a read-only field to be false for a `compatForm`. The re-cut bounds it to
  `form()`, and takes the review's other findings: a rule's own variable in another case under
  `caseInsensitive` was refused, and so was a correct `root` once a function that a rule hands out
  was called first inside a deeper rule. Two things are left as they are. Under `caseInsensitive` an
  assignment to the name of a state that may not be read throws the error of a read, which the
  README says. And `root: p` does not compile in a helper that is generic over the model.

  Sentences the step made false and fixed: in the README, Entry points, what `onError` routes, the
  memo a factory keeps, the list of options and two bullets of What is not here; the CHANGELOG's "No
  declaration changes" of step 2; in `worked-example-signals.md`, the bullet on form state and the
  memo; and the JSDoc of `onError` and of `createExpressionRules`.

  Between this step and the next a `visible` or a `disabled` rule can close a cycle
  ([M2](#13-mechanism-questions-measured)). The gate on the final tree: `eval-forms` 845 (+155, from
  690, D14's count); `eval-core` 3755, `eval-signals` 503, `eval-rules` 1106, `demo` 60 and
  `eval-template` 1152, unchanged; doc-links 558 files, 4907 links, 30 published, 0 dangling;
  release-tags 71 rows, 81 tags, all annotated, 0 failing. Ships in `eval-forms` 0.12.0, by the line
  under its CHANGELOG's `[Unreleased]`. The step fixes no entry and opens none.

### Step 4 — State that depends on the rule

D4, by R5 and R6. Between step 3 and this one a rule can cycle, so the two ship together and nothing
is published between them.

**Exit criteria**
- For `evalVisible` and for `evalDisabled`, each of the five states: the rule's own field and the
  whole form refused at registration; the group that holds the field, and the array under
  `applyEach`, refused at the first run, from `hidden()` or `disabled()` and from `form().valid()`;
  each under the three policies.
- `city || !address$valid` on `address.street` refused while `city` is truthy (R6); a computed name
  refused when it is read.
- Another field's state read, a group's among them, by a rule on a field and on a group; `evalText`,
  `evalClass`, `evalStyle` and `evalTemplate` on their own field's state read.
- Under `caseInsensitive`, `EMAIL$Valid` on `email` refused.
- Two rules that read each other's `valid`: a row pins that nothing of this package's refuses them,
  and that `form().valid()` throws.
- [E1](../backlog-retired.md#e1) retired, and every link to it re-pointed.
- The gate green.

**The wrong implementation**: the check on the rule's own path only, which the group's row turns
red; the check only where a name is read, which the `city ||` row turns red; the check on every
registrar, which the `evalText` rows turn red; the check asked of the last run's context and not of
the one under way, which a row of one schema applied to two groups turns red (added by step 3, and
corrected by step 4: the items of one array have one top-level field).

- **Outcome** (2026-12-30, Revision 1). A rule of `evalVisible` or `evalDisabled` that names a state
  that depends on it is refused: at registration for its own top-level field and on the whole form,
  and otherwise when it runs. The code was run first with every spec as it was: the 415 cases under
  `signals/` pass.

  The check asks which top-level field the run under way is for. One registration can run for
  several: a schema applied to two groups registers its rules once. So a run that starts inside
  another puts the other's context back. `applyEach` over an array, which this plan named for that
  row, does not show it, since its items share their top-level field
  ([SR4](../standing-rules.md#sr4)). The check comes before the one for a field that is not there,
  so a rule on the whole form is refused though the model lacks the field. The rule's own top-level
  field is told at registration by the identity of Angular's path object, and a path that misses it
  is told by the first run.

  The first cut, m7-4a, was not committed: its code review measured a sentence of the README and of
  `root`'s JSDoc to be false. A name was said to throw when it is read, and a function that the rule
  hands out reads it after the run, as a case of the same cut pins. The re-cut changes the words,
  there and in the CHANGELOG. The review's Minor is kept: a rule on a group or below it, given that
  group's path as `root`, can be told that the state depends on the rule, and not that the root is
  wrong.

  The cases are `rules.own-state.spec.ts`. No existing case changed. Every new case is red under at
  least one of the step's 18 probes, but for the one that asks for the root first, and each probe's
  red set is pinned in the pack (m7-4a2). In the reviewing chat's sandbox the specs under
  `signals/src/lib/` also ran on Angular 22.0.0 and 22.3.4; that run is not pinned
  ([SR47](../standing-rules.md#sr47)).

  [E1](../backlog-retired.md#e1) is retired, and the links to it re-pointed. Step 5 has the README's
  section, and what it says of two rules that read each other's state. A state that such a rule
  reaches through a function which another rule hands out is not refused either: the check is on the
  names of the rule itself. The gate on the final tree: `eval-forms` 911 (+66); `eval-core` 3755,
  `eval-signals` 503, `eval-rules` 1106, `demo` 60 and `eval-template` 1152, unchanged; doc-links
  559 files, 4911 links, 30 published, 0 dangling; release-tags 71 rows, 81 tags, all annotated, 0
  failing. Ships in `eval-forms` 0.12.0, by the line under its CHANGELOG's `[Unreleased]`.

### Step 5 — The README

A section on a field's state beside "What an expression can name": the five names, D1's precedence,
each entry point's way of reading, `root`, § 3.5's three refusals, and the differences between the
entry points: a field hidden (D8), a touch made while disabled (finding 5), and a field Signal Forms
has as `readonly`, which reads there as a disabled one does. It says that two rules which read each
other's state are not detected. Steps 2 and 3 keep true what they make false
([SR31](../standing-rules.md#sr31)).

It says too that a state can change with no event though the application never passes
`{ emitEvent: false }`: Angular's own directives pass it when an input is mounted. In step 2's
review an async validator had settled before its input was mounted, a rule read `email$pending` as
`true` after the mount, and it stayed so once the validator had settled again. A row pins that case
(added by step 2).

The heading "Reactivity, and its two holes" stands over three since D14's fix, which added an object
changed in place: it is renamed, with the two links to its anchor (added by step 3).

Each sentence gets a claim → witness row here ([SR21](../standing-rules.md#sr21),
[SR45](../standing-rules.md#sr45)), and is run by a script before the review.

**Exit criteria**: each new sentence has its row; the README gates green; the gate green.

- **Outcome** (2026-12-30, Revision 1). The README gains two sections, "A field's state" under "What
  an expression can name" and "A field's state, and `root`" under "Signal Forms", each with a block
  that its `readme-examples.spec.ts` runs. "Reactivity, and its two holes" is "Reactivity, and its
  limits", and says what Angular's directives do. No code changed. The paragraphs that steps 2 to 4
  wrote moved into the sections, those on `root` and on a rule's own state with one word dropped.

  Four sentences of the first draft were measured false before the review, or only in part true, and
  are narrower. A removed control's state does not read as absent until `invalidate()`. A field
  touched before it is disabled stays touched at both entry points. A validator that was still
  running at the mount does settle with an event. And the error of two rules that wait on each other
  does not always reach the form's `valid()`: where a field's `valid()` is read first, `onError`
  takes it inside a rule, and under the default policy the form can then read as valid. D4's
  "documented, not detected" stands, and the README says so.

  The first cut, m7-5a, was not committed: its code review measured another to be false. A property
  that read `email$pending` was said to stay at `true` until `invalidate()` or the control's next
  event, and one that reads another field as well is right once that field changes. The re-cut says
  when a property is right again and lists no ways to it, names `formGroup`, which the review found
  to do the same, and takes the review's other findings on the text.

  The new sentences and what goes red ([SR21](../standing-rules.md#sr21)). The paragraphs on `root`
  and on a rule's own state have the cases of steps 3 and 4:

  | Claim | Witness |
  | :--- | :--- |
  | The message of each entry point's block, before and after a touch | both `readme-examples.spec.ts`: "should answer the two values the README prints" |
  | Each of the five is `true` or `false` | `field-schema.state.spec.ts`, `rules.state.spec.ts`: the rows of M5, each of which checks it, and "followed from the start"; "first read then" |
  | `/reactive`: a disabled control; a control of the whole name, while `undefined` too; no such control | `field-schema.state.spec.ts`: the disabled rows of M5, and "should read a control of the whole name instead of the state"; "should read it instead while its value is undefined too"; "as absent" |
  | `/reactive`: a control added or removed later is seen after `invalidate()` | `field-schema.state.spec.ts`: "should keep a removed control's last state until invalidate(), and then read as absent"; "should see a control added later after invalidate(), and follow it from there" |
  | The last `$`; a name that ends in none of the five | `field-schema.state.spec.ts`, `rules.state.spec.ts`: "should split a name at its last $"; "as absent" |
  | A hidden field differs | `field-schema.state.spec.ts`, `rules.state.spec.ts`: "should read the control's own state for a field its visible rule hides (D8)"; "should read a field that is %s as not touched, not dirty and valid" |
  | A field first touched while disabled differs | `field-schema.state.spec.ts`, `rules.state.spec.ts`: M5's row, and "marked while disabled, then enabled" |
  | A read-only field at `/signals` | `rules.state.spec.ts`: "should read a field that is %s as not touched, not dirty and valid" |
  | Three directives start a settled validator with no event, `formGroup` for a control with no input; the property stays, and is right once computed again | `field-schema.state.spec.ts`: "should leave a rule that read pending after %s at true once it has settled, until invalidate()"; "should show it settled after %s once something else that the rule reads changes"; "should show it settled after %s at the control's next event" |
  | "that had settled" | `field-schema.state.spec.ts`: "should show a validator still running at %s as settled, since that has an event" |
  | A group's and an array's state | `rules.state.spec.ts`: "should read the state of a group and of an array, for the whole of it" |
  | `caseInsensitive`: the exact spelling first, the state in any case | `rules.state.spec.ts`: "should prefer the field spelled exactly under caseInsensitive"; "should read %s under caseInsensitive, from the factory and from a registration" |
  | Two rules that wait on each other, and where the error goes | `rules.own-state.spec.ts`: "should not refuse two rules that read each other's state, which Angular finds"; "should show such a cycle in the form's valid(), or hide it in a rule's onError, by what is read first" |
  | A state reached through another rule's function | `rules.own-state.spec.ts`: "should not refuse a state reached through a function that another rule hands out" |

  The new cases are red under at least one of the step's seven probes, each run over the package's
  whole suite; the red sets are pinned in the pack (m7-5a2), with the one prediction that missed.
  The directives' cases also ran in the reviewing chat's sandbox on Angular 19.0.0, 20.0.0, 22.0.0
  and 22.3.4; that run is not pinned ([SR47](../standing-rules.md#sr47)). One differs, on 19.0.0:
  under `formControlName` a validator that was still running settles with no event either, of which
  the README says nothing. `SECURITY.md` and the root README name no state of a field, and do not
  change. The two worked examples' links go to the new sections, and `ExpressionRuleOptions`' row
  names `root`, which step 3 had missed.

  The gate on the final tree: `eval-forms` 930 (+19); `eval-core` 3755, `eval-signals` 503,
  `eval-rules` 1106, `demo` 60 and `eval-template` 1152, unchanged; doc-links 559 files, 4918 links,
  30 published, 0 dangling; release-tags 71 rows, 81 tags, all annotated, 0 failing. Ships in
  `eval-forms` 0.12.0, by the line under its CHANGELOG's `[Unreleased]`. The step fixes no entry and
  opens none.

### Step 6 — The demo's two examples

One small form at each entry point whose message appears once a field is touched and invalid. Each
example has its README section as its link. It stops for the maintainer's reading
([SR49](../standing-rules.md#sr49)), and its final gate builds the demo from a deleted `.angular`
([SR50](../standing-rules.md#sr50)).

**Exit criteria**: each example's case green; the registry's cases green; the maintainer's reading;
the gate green.

- **Outcome** (written 2026-12-30, Revision 1). Three commits. **6a**, f2b883c (pack `m7-6a`): the
  pages `features/forms-reactive/field-state`, "A field's state", and
  `features/forms-signals/field-state`, "A field's state, and root", each after its group's last.
  Each has one required input, `email`, with the README's rule as its expression and the rule's text
  under the input, and a list of the field's own `touched` and `invalid`. The first links the
  README's "A field's state" and the second "A field's state, and `root`". Each has a smoke case,
  which reads the page as it opens, after the empty input is left, and once it is filled.

  The pages were read first from the built site, in a headless browser in the reviewing chat's
  sandbox, through the same three states and with the expression
  `email$dirty ? 'changed' : 'as it was'`, which shows `as it was` until something is typed. The
  maintainer read both before the commit and asked for no change to them (its pack's `reading.md`,
  in words Claude had suggested).

  **A second commit**, 035e476 (pack `mnav1a`), is what he asked for at that reading: the navigation
  marks the link of the page shown. The mark is `aria-current="page"`, by the router's
  `RouterLinkActive`, and the style is on that attribute, with a colour for each colour scheme. Its
  case goes to each page of the registry over an empty component and finds one marked link. He saw
  it before its commit too. He confirmed D4 for 0.12.0 on the same day: two rules that read each
  other's state stay documented and not detected, though the form can then read as valid, which step
  5 measured.

  **6b**, this commit: the Files row above widened to what the second commit changed outside it,
  this Outcome, and the state lines. `demo` 60 → 63: 6a's two cases and the second commit's one. The
  gate on the final tree: `eval-core` 3755, `eval-signals` 503, `eval-forms` 930, `eval-rules` 1106,
  `demo` 63 and `eval-template` 1152; doc-links 563 files, 4918 links, 30 published, 0 dangling;
  release-tags 71 rows, 81 tags, all annotated, 0 failing. The step fixes no entry and opens none.
  Ships in no package.

### Step 7 — The release commit

By [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing). The version is 0.12.0 if no other
`eval-forms` release comes first. The CHANGELOG's heading says what a consumer of 0.11.0 can meet:
at `/reactive` a name of R1's form that read as absent now answers, and at `/signals` a rule with
such a name is refused unless `root` is given or the model holds the key.

**Exit criteria**: the published `.d.ts` files against 0.11.0's differ by `root` and by comments
only; every line under the heading read again under [SR45](../standing-rules.md#sr45); the gate
green.

- **Outcome** (written 2026-12-30, `m7-7a2`). `package.json`'s version is 0.12.0, and the
  CHANGELOG's `[Unreleased]` moves under `[0.12.0] - 2026-12-31`, npm's UTC date for a publish
  between 19:00 Toronto time on 2026-12-30 and 19:00 on 2026-12-31; step 8 corrects it if npm's
  differs.

  The heading's summary rests on a comparison with npm's 0.11.0 tarball, which the pack's `dts.txt`
  pins on the gate's build: with comments removed, and the names in an import sorted, the `.d.ts`
  files gain `root` and nothing else changes. The three ranges of this repository's packages and the
  four others in `peerDependencies` are 0.11.0's.

  Each line under the heading was read again against its paths ([SR45](../standing-rules.md#sr45)),
  and the pack brings scripts that run them on the build and, where a line contrasts, on 0.11.0;
  `dts.py` compares the declarations, and the line on Angular's own directives has its cases in
  `field-schema.state.spec.ts`. Two lines were wider than the code. With no `root`, "such a name
  throws … when the name is read" is false of a name that the rule binds itself, as in
  `email$valid => email$valid`, and the line speaks of reading a state now, as the README does. The
  other stopped the first cut, `m7-7a`, at its review: an `evalVisible` or `evalDisabled` rule "that
  reads by name a state that depends on the rule … throws too" is false where the state depends on
  it through another field, as where two rules wait on each other. It names the fields whose state
  is refused now, as the README does, and says that no other loop is looked for.

  The README is unchanged: it holds no publication sentence, its floors do not move, and it links
  the demo site. So are `SECURITY.md`, `CONTRIBUTING.md` and the root `README.md` and
  `CHANGELOG.md`: none holds a sentence that 0.12.0 makes false. No other package's range names
  `eval-forms`, so none is released with it ([SR42](../standing-rules.md#sr42)). `CLAUDE.md`'s
  "Published at" is step 8's; the progress lines, the register's [D14](../backlog-retired.md#d14)
  and [E1](../backlog-retired.md#e1) and its history say released, pending publish, and
  `docs/release-history.md` lists the phase under what shipped. No code changes, and no register
  entry is opened or fixed. The gate on the commit: `eval-core` 3755, `eval-signals` 503,
  `eval-forms` 930, `eval-rules` 1106, `demo` 63 and `eval-template` 1152; doc-links 563 files, 4923
  links, 30 published, 0 dangling; release-tags 71 rows, 81 tags, all annotated, 0 failing.

### Step 8 — The post-publish record

After the maintainer publishes and the tag `eval-forms@0.12.0` is pushed.

**Exit criteria**: release-tags green with the new row; the tarball compared with the gate's build;
the gate green.

- **Outcome** (written 2026-12-30, Toronto's date, `m7-8a`). One commit, documents only, no review.
  The release: 33a49ae is pushed, and the maintainer published `eval-forms` 0.12.0 from the `dist/`
  of `m7-7a2`'s gate, at 2026-12-31T01:34:44.644Z by npm, so the CHANGELOG's date holds; `latest` is
  0.12.0 and access public. The annotated tag `eval-forms@0.12.0` is on 33a49ae and on the remote.
  The published tarball's 13 files are those of the gate's build, byte for byte, by the pack's
  `dist-manifest.txt`; npm leaves out that build's `.npmignore`, `reactive/package.json` and
  `signals/package.json`, as it did in 0.11.0.

  Step 7's review, once, was of the first cut, `m7-7a` (`review.md`): no Critical, the one Important
  that stopped it, in step 7's Outcome above, and three Minors. M-1, that the message said more than
  the scripts run, was taken in `m7-7a2`. M-2 is kept: at `/signals` under `caseInsensitive`, an
  assignment to a state's name with no `root`, or a wrong one, throws a plain `Error` where 0.11.0
  threw `SignalContextWriteError`; the README says so and the CHANGELOG does not, and the write is
  refused in both. M-3, that `docs/release-history.md` named the phase both under what shipped and
  among the plans not released, is answered there: the second place says that it is published, and
  listed until step 9.

  The Publication status row is first, with its tag, and the tag paragraph counts it; the register
  history's *Unreleased* row is 0.12.0's, with a new empty one; D14 and E1 read published and
  tagged; `CLAUDE.md`'s "Published at" is 0.12.0. No register entry is opened or fixed. The gate on
  the commit: `eval-core` 3755, `eval-signals` 503, `eval-forms` 930, `eval-rules` 1106, `demo` 63
  and `eval-template` 1152; doc-links 563 files, 4925 links, 30 published, 0 dangling; release-tags
  72 rows, 82 tags, all annotated, 0 failing. The `Pages` deploy from `master` and the footer read
  follow this commit; step 9 records them.

### Step 9 — The retrospect

[§ 9](#9-contract-after-this-lands) and [§ 10](#10-retrospect): the uses of P-1, what the text
script found, the next batch ([SR48](../standing-rules.md#sr48)) and the next phase.

- **Outcome** (written 2026-12-30, `m7-9a`). One commit, documents only, no review. § 9 and § 10 are
  written, and no plan is active: `CLAUDE.md`, the skill and `docs/README.md` name none, and
  `ROADMAP.md`, `docs/README.md`, `docs/release-history.md` and `docs/backlog-in-flight.md` list the
  phase as complete. The Files row above gains `docs/backlog.md` ([SR4](../standing-rules.md#sr4)):
  the entries of the backlog batch and of the next phase name the choice.

  **The deploy step 8 left to this one.** The maintainer started the `Pages` workflow from `master`
  after 7d0188d's push. The footer, read on 2026-12-30: "Built from commit 7d0188d.", `eval-core`
  0.16.6, `eval-signals` 0.10.0, `eval-forms` 0.12.0, `eval-rules` 0.5.0 and `eval-template` 0.1.0.
  The page "A field's state, and root" opens, and the navigation marks its link.

  Two commits stand outside the steps beside md14a2: step 6's second, 035e476, and mdeps6 (67450f1),
  between step 8 and this one, which lifts `js-yaml` and `ws` in the lockfile for four Dependabot
  alerts and records two on `glob` in [F16](../backlog.md#f16). The gate on the commit: `eval-core`
  3755, `eval-signals` 503, `eval-forms` 930, `eval-rules` 1106, `demo` 63 and `eval-template` 1152;
  doc-links 563 files, 4963 links, 30 published, 0 dangling; release-tags 72 rows, 82 tags, all
  annotated, 0 failing. The step fixes no entry and opens none. Ships in no package.

## 5. Public API surface added

| Entry point | Added |
| :--- | :--- |
| `@zvenigora/ng-eval-forms` | Nothing |
| `@zvenigora/ng-eval-forms/reactive` | No declaration; names an expression can read |
| `@zvenigora/ng-eval-forms/signals` | `ExpressionRuleOptions.root?: SchemaPath<object>`; names an expression can read |

The peer ranges do not change. `/signals` requires Angular 22, as today.

## 6. Verification gates

The gate of [SR8](../standing-rules.md#sr8), unfiltered, after every step.

## 7. Risks

| Risk | What goes red |
| :--- | :--- |
| A cycle that no check meets, so that `form().valid()` throws far from the rule | Step 4's rows for each place a rule can stand. Two rules in a loop: nothing, and the README says so |
| The same rule means two things at the two entry points | Step 2's and step 3's rows, one list for both |
| A wrong root path reads another field's state | Step 3's wrong-path rows |
| A rule comes to depend on the whole model or on every event of a control | Step 2's and step 3's count rows |
| A form that names no state pays for this | Step 2's subscription rows; `createControlSource`'s and the memory specs, unchanged |
| A later Angular changes what a state depends on, or `pathKeys` | Steps 3 and 4's rows, on the workspace's Angular; another version is a gap, recorded |
| A shipped sentence wider than its witnesses | Step 5's script and review ([SR45](../standing-rules.md#sr45)) |

## 8. Questions

None open. D1 to D12 are decided ([§ 2](#2-decisions--recorded-not-reopened)).

## 9. Contract after this lands

Written by step 9, from the code at `33a49ae`, which the tag `eval-forms@0.12.0` names. It is what a
later minor of `eval-forms` starts from, and what a release of `eval-forms` keeps.

**What there is.** `@zvenigora/ng-eval-forms` 0.12.0 on npm, published 2026-12-31, with 0.11.0's
peers; the five names of [§ 3.1](#31-what-an-expression-reads) at both entry points; one member more
in the declarations, `ExpressionRuleOptions.root`; the README's two sections, "A field's state" and
"A field's state, and `root`", whose claims have their witnesses in step 5's table; and the demo's
two pages, on the site since its deploy from `7d0188d`.

**What a later minor adds to, and cannot change.** A name's meaning by R1 and R2: the state is what
follows the last `$`, and a control or a model key of the whole name wins. A name with nothing
before its `$` and a name that ends in none of the five are ordinary names, so a later minor can
give either a meaning, and a rule that holds one can then give another result.
`createControlSource`'s record holds values only (R9). A refusal of 0.12.0 can be lifted, and an
acceptance cannot be withdrawn: [§ 10.2](#102-p-1-counted) lists the refusals that were readings.

**What [E2](../backlog-retired.md#e2), arrays, inherits.** A state name reads a top-level field, at both
entry points: no name reads the state of a field inside a group or of a row's own field. At
`/signals`, `items$valid` is the state of the whole array, and an `evalVisible` or `evalDisabled`
rule on a field of one item is refused it, since the check goes by the rule's top-level field (R5,
step 4). At `/reactive` the binding refuses a control that is not a `FormControl`, so no state of a
`FormArray` is read. A name for a row's own state needs a spelling that D1 did not decide.

**A release of `eval-forms`** follows [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing).
Its `eval-core` peer stops below 0.17.0 and its `eval-signals` peer below 0.11.0, so a release of
either past its range releases `eval-forms` in the same commit, with the range raised
([SR42](../standing-rules.md#sr42)).

**Left open**, none of it in the register:

- `root: p` does not compile in a helper that is generic over the model (step 3).
- A rule on a group or below it, given that group's path as `root`, can be told that the state
  depends on the rule, and not that the root is wrong (step 4).
- Loops between rules are not detected (D4), and the form can then read as valid. The README names
  two rules that wait on each other, and a state reached through a function that another rule hands
  out. One rule can close such a loop too, through a validator of the application's on another
  field, which step 7's review measured and the README does not name.
- Under `caseInsensitive` an assignment to a state's name with no `root` throws a plain `Error`,
  where 0.11.0 threw a `SignalContextWriteError`; the README says so, and the CHANGELOG does not
  (step 8).

## 10. Retrospect

Written in step 9, 2026-12-30 ([SR7](../standing-rules.md#sr7)). It keeps what a later plan can
reuse; each step's Outcome in § 4 says what that step did.

### 10.1 What landed

`@zvenigora/ng-eval-forms` 0.12.0, published 2026-12-31 by npm's UTC date and tagged at `33a49ae`,
in eight steps and ten commits on 2026-12-29 and 2026-12-30, and this record; Revision 1 was a
commit of its own, `b39d96c`, on 2026-12-29.

| Step | Commits | Trailer | `eval-forms` cases |
| :--- | :--- | :--- | ---: |
| 1 | m7-1a, `75a6ad6` | Claude Opus 5.6 and Gemini 4 Neon | 605 |
| 2 | m7-2a2, `1de3763`, the re-cut of m7-2a | Claude Opus 5.6 | 684 |
| — | md14a2, `9358d06`, the re-cut of md14a: [D14](../backlog-retired.md#d14), outside the plan | Claude Opus 5.6 | 690 |
| 3 | m7-3a2, `2825819`, the re-cut of m7-3a | Claude Opus 5.6 | 845 |
| 4 | m7-4a2, `d5a9e44`, the re-cut of m7-4a | Claude Opus 5.6 | 911 |
| 5 | m7-5a2, `216fefb`, the re-cut of m7-5a | Claude Opus 5.6 | 930 |
| 6 | m7-6a, `f2b883c`; mnav1a, `035e476`; m7-6b, `707def2` | Claude Opus 5.6 | 930; `demo` 60 → 63 |
| 7 | m7-7a2, `33a49ae`, the re-cut of m7-7a | Claude Opus 5.6 | 930 |
| 8 | m7-8a, `7d0188d` | Claude Opus 5.6 | 930 |
| 9 | This commit | This commit's | 930 |

No other library's count moved ([SR10](../standing-rules.md#sr10)), and no file changed under
`modules/` outside `modules/eval-forms`. The register's live entries went from 24 to 23: D14 opened
and was fixed, and E1 was fixed.

### 10.2 P-1, counted

[SR51](../standing-rules.md#sr51), the stricter reading, was used four times, each in
[§ 2](#2-decisions--recorded-not-reopened):

| # | What 0.12.0 refuses | Where | Asked to lift by |
| ---: | :--- | :--- | :--- |
| 1 | A state name with no `root`, though the model has no such field | R4 | — |
| 2 | Any field's state in an `evalVisible` or `evalDisabled` rule on the whole form, though the model lacks the field | R5 | — |
| 3 | A state that depends on the rule, written in a branch that the rule does not take | R6 | — |
| 4 | A `root` that is neither `undefined` nor an object | R10 | — |

### 10.3 How the commits ran

**Each of the six code reviews stopped its commit**: those of steps 2, 3, 4, 5 and 7, and md14a's.
None found a Critical, and each stopped on a sentence that a run showed to be wider than the code.
One found faults in the code too: `m7-3a`'s, a rule's own variable refused in another case, and a
correct `root` refused after a function was called inside a deeper rule. No re-cut had a second
review. Phase 16's release commit, whose lines were checked before its review, had not been stopped;
this one, checked too, was.

**Every commit was Claude's exact patch**, written and measured in the reviewing chat's sandbox and
applied through the index with the tree compared. Antigravity ran Revision 1 and step 1; Claude Code
ran the others. The maintainer read the demo's pages and the navigation before their commits
([SR49](../standing-rules.md#sr49)). No gate was red.

### 10.4 Predictions that missed, and process traps

- **A script answers for the sentences it was written against** (`m7-7a`). Its pack held a case that
  shows the CHANGELOG's sentence on a rule's own state false, and called it a witness of the
  README's, which says it rightly. One contract stated in two documents is two sentences.
- **A sentence is run on the case it names, not on a neighbour of it** (`m7-3a`): a `compatForm` had
  been run with a touched control, and the sentence was on a disabled one.
- **"When it is read" and "while the rule runs" are two times** (`m7-4a`). A function that a rule
  hands out reads after the run.
- **"Until A or B" is a closed list** (`m7-5a`). A property that reads a second field is computed
  again for that field. A sentence on a rule or a property is run on one that reads something else
  as well.
- **Taking an exception out of a sentence claims it again, whole** (`md14a`): "changes a value"
  needs what is compared with what, and by what equality.
- **The prototype did not show two of `/reactive`'s states**: one recovered by `invalidate()` and
  then put back by an event, and one first read after `destroy()` (step 2). D14, the first of the
  two for a value, was found while that step was written.
- **The plan named rows that could not turn red**: step 3's, for a field context kept too long, and
  step 4's, for the last run's context under `applyEach`, whose items share their top-level field.
  The steps said so, and one schema applied to two groups is the row that can.
- **One probe prediction missed in step 5**, corrected and said so in its pack
  ([SR16](../standing-rules.md#sr16)).
- **`npx eslint` on one file from the root misses a project's own rules**: a component's selector
  prefix showed only under the Nx lint.

What held: D1 to D12, none of which was changed, D4 confirmed by the maintainer once step 5 had
measured its cost; [§ 1.3](#13-mechanism-questions-measured)'s results, wherever a step used them;
every published case of both entry points but the one that step 2 names; and the declarations, one
member apart from 0.11.0's.

### 10.5 Rules weighed

| Candidate | Decision | Reason | *Origin* in this plan |
| :--- | :--- | :--- | :--- |
| Before a pack with new README, CHANGELOG or JSDoc text goes to its review, Claude runs a script with checks for its sentences | **Kept as an agreement, tightened**, the maintainer's decision at this step, as recommended: each shipped sentence is checked in the words of its own document, and each gets one attempt to break it. The alternatives put were to make it a standing rule, to keep it as it was, and to drop it | Each first cut brought such a script and each was stopped, the last on a sentence the script had checked in another document's words | § 10.3; § 10.4 |
| [SR45](../standing-rules.md#sr45), a shipped sentence claims no more than its witnesses run | **Stands**, unchanged | Six reviews stopped on it before a commit, and none of 0.12.0's sentences is known to have shipped against it | § 10.3 |
| [SR51](../standing-rules.md#sr51), the stricter reading | **Stands**, unchanged | Marked at each use | § 10.2 |
| The working agreements of 2026-11-25 | **Kept as agreements** | They held: no commit had a second review | § 10.3 |

At this phase boundary the maintainer chose the backlog batch ([SR48](../standing-rules.md#sr48)):
[A73](../backlog-retired.md#a73), alone, `caseInsensitive` read in places that can disagree. Claude had
recommended no batch, as it knew of no live entry past the fix bar; the other alternative put was
[A64](../backlog.md#a64). A73's fix is a decision not yet made, and comes first. The phase after the
batch is arrays in `eval-forms`, [E2](../backlog-retired.md#e2), where Claude had recommended an async
`/signals` engine in `eval-rules` 0.6.0; the other alternatives put were [E13](../backlog.md#e13)'s
two minors and [E3](../backlog.md#e3). `ROADMAP.md` reserves it as Phase 21, a number of Claude's
choosing. It has no design session and no plan.
