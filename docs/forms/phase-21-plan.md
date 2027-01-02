# Phase 21 Plan — `@zvenigora/ng-eval-forms` 0.14.0, arrays

**Status: Revision 1, active: steps 1 to 6 done, step 7 next.** Step 1 made the plan active.

A form can hold rows: the lines of an order, the people of a household. This phase lets the
expressions of `eval-forms` work in a row, by the same names at both entry points: `quantity` in a
row's rule is that row's `quantity`, `$index` is the row's position, `$form.quantity` is the form's
own, and `quantity$touched` is the state of the row's field. At `/signals` such a rule is registered
under Angular's `applyEach`, and at `/reactive` it is given in the schema,
`{ name: 'items', rows: [ … ] }`, over a `FormArray`. The phase is reserved in
[`ROADMAP.md`](../../ROADMAP.md), and its brief is [E2](../backlog-retired.md#e2), whose premises
[§ 1.2](#12-findings-that-shape-the-plan) corrected. What it starts from is
[Phase 7's § 9](phase-7-plan.md#9-contract-after-this-lands).

Its questions, D1 to D15, were decided by the maintainer on 2026-12-31, each as recommended, via
four question cards, whose wording was Claude's. [§ 2](#2-decisions--recorded-not-reopened) holds
them, and the readings that follow from them, which are Claude's and were not put as questions.

A statement here about how `eval-forms` or Angular behaves is a row of
[§ 1.3](#13-mechanism-questions-measured), or it says it is a prediction.

**No question is open.** The phase ships **one release, `eval-forms` 0.14.0**, a minor, and no other
package's.

**Words used here.** A *row* is an item of an array, and a *cell* a field of a row. A row's
*levels*, innermost first, are the row, each row around it, and the form.

## 0. Rules the plan adds

None. [SR51](../standing-rules.md#sr51), the stricter reading, is marked **P-1** where it is used,
so that the retrospect counts the uses.

## 1. Current state

### 1.1 What exists today

- Published: `eval-core` 0.17.0, `eval-signals` 0.11.0, `eval-forms` 0.13.0, `eval-rules` 0.6.0 and
  `eval-template` 0.2.0.
- `/signals`: a rule's context has one lookup, over the model's top-level keys, then a field's
  state. One context is made for each registration. No registrar looks at where in the form its rule
  runs, but for the check of a state that depends on the rule.
- `/reactive`: `bindFieldProperties` refuses a group that holds a control other than a
  `FormControl`, and the mirror refuses one that is added later. A field's context asks the mirror
  for a value, then for a state.
- The README's "What an expression can name" and "What is not here" say that `FormArray` is out of
  scope, and so does [`worked-example.md`](worked-example.md).
  [`worked-example-signals.md`](worked-example-signals.md) says that `applyEach` has no
  expression-driven counterpart.
- The gate at bacfd09: `eval-core` 4008, `eval-signals` 524, `eval-forms` 958, `eval-rules` 1106,
  `demo` 63 and `eval-template` 1150, 7 projects; doc-links 568 files, 4985 links, 30 published, 0
  dangling; release-tags 77 rows, 87 tags, 0 failing.

### 1.2 Findings that shape the plan

1. **At `/signals` a row's rule already registers, and reads the form** (M1). E2 did not say so. In
   0.13.0 `quantity` in a rule on `item.name` is the form's `quantity`, and a name only the row has
   reads as absent, with no error. So D1 changes an answer: a rule that reads a form's name which
   its row holds too will read the row's.
2. **The state names collide the same way, and one accepted rule becomes a refused one** (M1, M6).
   `evalVisible(item.quantity, '!quantity$valid')` reads the form's `quantity` today. With D3 it
   names its own state, and is refused.
3. **E2's `ctx.index` is not there for a cell** (M1). Angular throws NG01906 when a rule on
   `item.quantity` asks for `index()`; only a rule on the row itself has one. `ctx.pathKeys()` gives
   the whole path at any depth, so a row, the rows around it and the position are all read from it,
   with no option.
4. **Nothing limits the levels to two.** E2 said that the composition has no third level. A
   context's lookups are a list, and rows in rows need no more than a longer walk (M2, M8).
5. **`array.value` leaves disabled rows out** (M7), so an index into it is not the row's. D6 takes
   the raw value. That is a new object at each call, so it is kept until `array.value` is another
   object, which every write that reaches the array makes it, a silent one and one to a disabled
   cell included.
6. **`/reactive` can follow rows through the one subscription it has**, to the group's `events`: a
   change of the array's rows reaches it, and so does another array put in its place (M8). A row
   needs its own mirror, and an injector of its own to end it by.
7. **A mirror cannot be opened inside an effect today, and that is a defect of 0.13.0** (M12).
   `addControl` called in an `effect` reaches the mirror's `toSignal` in a reactive context, which
   throws NG0602 out of band, and the control is missing until the form's next event. A row pushed
   in an effect would meet the same. D15 fixes it for both.
8. **An array's own `touched` and `dirty` are not computed the same way by the two Angulars** (M9).
   A `FormArray` keeps its flag when the row that set it is removed, `markAsTouched()` on it marks
   it alone, and a cell marked while it is disabled marks it. A signal field for an array computes
   its state from its rows and from a mark of its own, and `markAsTouched()` on it marks its rows
   too. No formula over the control removes that; the README's table of differences gains it.

### 1.3 Mechanism questions, measured

Run in the reviewing chat's sandbox on 2026-12-31 under Jest, on a prototype of both adapters
written into the source at bacfd09, and M1, M5 and M12 on that source as it is; Angular 22.2.3, and
not pinned ([SR47](../standing-rules.md#sr47)). M2 to M11 ran on 22.0.0 and 22.3.4 too, and M4's,
M7's, M8's, M10's and M11's `/reactive` rows on 19.0.0, with the same output but for what M5 names;
the row pushed in an effect did not run on 19.0.0. No shipped sentence is to rest on a row alone:
the step that ships it pins it with a case.

| Row | Question | Result |
| :--- | :--- | :--- |
| M1 | 0.13.0's `/signals`, a rule on `item.name` under `applyEach`, over a form that has a `quantity` too | `quantity` is the form's; `price`, the row's alone, `$index` and `$form` read as absent; `items[1].quantity` reads the cell; `quantity$touched` is the form's field's; `evalVisible(item.quantity, '!quantity$valid')` is accepted. `ctx.index()` answers in a rule on the row and throws NG01906 in one on a cell |
| M2 | `/signals`, the names of [§ 3.1](#31-what-an-expression-reads) from a cell, from an object inside a row, from an item of an array of strings, from a matrix, over a model that is itself an array, from a row in a row, under `applyWhen`, with `caseInsensitive`, in a template | Each reads as § 3.1 says. Under `applyEach` over an object, the form's names and no `$index` |
| M3 | Who answers: a key `$index` or `$form` in the row and in the form; a key `price$touched` in either, its value `undefined` too, where the row has `price`; a name the row holds as `undefined`, as `null`, or lacks | The key, each time. `undefined` and `null` are the row's; a lacked name is the form's. Equal at both entry points |
| M4 | `$form` | Reads values and states, in a rule in no row too; the same object at each read in a rule; `in` answers for the form's keys and not for a state's name; a write to it, or through it, throws `SignalContextWriteError`; `"" + $form` and a template literal throw a `TypeError`; `$form.constructor` is refused by `eval-core` |
| M5 | Angular alone: `hidden` and `disabled` rules on a cell and on a row, reading each of the five states of: the rule's own cell; its row; the array; another cell of the row; a cell, from a rule on the row | All cycle but another cell's, which reads; `touched` and `dirty` cycle once a cell is marked. On 22.0.0 the array's `pending` reads |
| M6 | The refusal by path ([§ 3.4](#34-states-in-a-row)), in `evalVisible` | Refused: the rule's own cell, the array, a cell from a rule on the row, an order's `lines$valid` from one of its lines, and `$form.items$valid` when it is read. Read: another cell, an order's `quantity$valid` from its line, `$form.name$valid` from a rule on the row |
| M7 | `array.value` and `getRawValue()` after a write, a silent write, a write to a disabled cell and to a cell of a disabled row, a silent push, and a touch; row 0 disabled | `array.value` is a new object after each but the touch; a write with `onlySelf` leaves it as it was too. The raw value holds every row. Over it, `items[$index]` is each rule's own row |
| M8 | `/reactive`'s rows through a push, an insert, a removal, a move, a silent push, a push in an effect, another array by `setControl`, `removeControl` and `addControl`, and rows in rows | Each followed; `rows()` holds a kept row's binding as the same object, and a row that is taken out and put in again as a new one. After `destroy()`, or the end of the injector: no subscription left |
| M9 | One script of eleven changes, at both entry points, a rule in each row and one on the form that print values, `$index` and the five states | Eight equal. The other three, and a cell marked while disabled, are finding 8's |
| M10 | What `/reactive` refuses, at bind and later | As [§ 3.5](#35-what-reactive-refuses) says, a later one reported once |
| M11 | 200 rows, 600 rules: rules that run again after one cell is written, after a write to a field no rule reads, and after an insert at the front | `/signals` 1 or 2, 0 and 203: the rules that name the cell, none, and those that read `$index` with the new row's. `/reactive` the same and one more, a form's rule over the array. A rule on a cell's state does not run for a write to the cell. `/reactive`, no state being named, holds one subscription for each control and one for each group |
| M12 | 0.13.0, `addControl` in an `effect` | NG0602 out of band; the control's name reads as absent after `invalidate()`, and is read after a later event of the form |
| M13 | `eval-forms`' 958 cases over the prototype | 940 pass. The others state what this phase changes: nine that a `FormArray` is refused, five that quote the message, and one check, run by four spec files, that names an export the README does not name yet |

## 2. Decisions — recorded, not reopened

| # | Question | Decided | Alternatives put |
| :--- | :--- | :--- | :--- |
| D1 | A bare name in a row's rule | The row first, then the form, at both entry points, with no option | The same only with an option `row: item`; always the form, a row through `$row.quantity` |
| D2 | New names | `$index`, the row's position, and `$form`, the form's names past the row's. A form's own key of that name wins | `$index` only; the two and `$row` |
| D3 | `price$touched` in a row's rule | The row's own `price`, in this release; a `visible` or `disabled` rule stays refused a state that depends on itself; `/signals` still needs `root: p` | Refuse it for now; keep reading the form's |
| D4 | The release | Both adapters in 0.14.0, one plan | `/signals` first, `/reactive` in 0.15.0; `/signals` only |
| D5 | How a host gives the rows' rules at `/reactive` | In the same schema, `{ name: 'items', rows: [ … ] }`, read as `binding.fields['items'].rows()`, a signal of one binding a row; one `destroy()` | A separate `bindRowProperties` |
| D6 | What `items` reads as a value at `/reactive` | Every row, the disabled ones too, so `items[$index]` is this row, as at `/signals` | Angular's `array.value` |
| D7 | Rows inside rows | Yes, at both: the line, then its order, then the form; `$index` is the line's | One level at `/reactive`; one at both |
| D8 | A `FormArray` for which the schema gives no `rows` | Accepted as a value; a nested `FormGroup` is still refused | Keep refusing it, the message naming `rows` |
| D9 | `$form.name$touched` | The state of the form's `name`; the refusal of a state that depends on the rule covers it | Throw; leave it `undefined` |
| D10 | `$form` in a rule that is not in a row | Works everywhere; `$index` reads as absent outside a row | Only in a row |
| D11 | A demo step before the release | Two examples, one an adapter | One, `/signals` only; none |
| D12 | What a row's binding holds at `/reactive` | `fields` and `group`, the row's own `FormGroup` | `fields` only; those two and an `index` signal |
| D13 | `price$touched` where the row has `price` and the form a key of that whole name | The key, at any level, as Phase 7's D1 has it: values first, from the row outward, then states in the same order, then `$index` and `$form` | The row's state |
| D14 | An entry of an object under `applyEach` | Not a row: its rules read the form's names, as today, and the README says so | A row, with `$index` absent or the key |
| D15 | The defect of finding 7. This table's D15, and not the register's, whose next D entry has the same number | Opened as a register entry and fixed by step 2, shipped in 0.14.0 | A commit of its own first; a patch, 0.13.1, before step 1 |

**Readings that follow**, Claude's:

- **R1. What a row holds.** The names of a row are the own keys of an item that is an object and not
  an array. An item that is a string or an array holds none, and has an `$index`: in `grid[1][0]` it
  is 0. At `/reactive` the names of a row are the controls of its `FormGroup`.
- **R2. "Holds" is by presence.** A name that the row holds as `undefined` or `null` is the row's. A
  name that it lacks is asked of the next level out, with no error: a line with no `quantity` reads
  its order's. The README says both.
- **R3. D13 in full.** The value of the name, from the row outward to the form. Where no level holds
  the name and it is of the form `field$state`, the state of `field` at the innermost level that
  holds `field`. Then `$index` and `$form`. So a row's own key `$index` wins as a form's does (D2).
- **R4. `$form`** is an object with no prototype, and read-only. A rule that turns it into a string
  throws a `TypeError`, which `onError` handles. `$form.$index` and `$form.$form` read as absent.
- **R5. A row's state with no `root`** (**P-1**). At `/signals` it is refused as Phase 7's R4 has
  it: at registration for a name written in a rule, since no row is known then, though every row
  should hold a key of that whole name; when it is read for `$form.name$touched`, a computed name
  and a template's.
- **R6. The refusal goes by path.** An `evalVisible` or `evalDisabled` rule is refused the state of
  a field that is the rule's own, holds it, or is inside it. In a row that is told when the rule
  first runs, whichever branch it takes, as Phase 7's R6 has it for a group; for a name read through
  `$form` or `this`, when it is read. The message's words, which name the form and not a row, are
  widened to fit.
- **R7. `items` at `/reactive`** follows Angular's own `value` of the array: a silent write is
  recovered by `invalidate()`, as a control's is, and one with `onlySelf`, which Angular keeps from
  the array, is not seen through it.
- **R8. What `rows` takes** (**P-1**). A name with no control has no rows until a `FormArray` of
  that name comes. A control that is not a `FormArray`, and a row that is not a `FormGroup`, are
  refused. A row's own controls are held to the form's rule: a `FormControl` or a `FormArray`, and
  no name off `Object.prototype`.
- **R9. A row's rules are checked at bind, whether or not there is a row** (**P-1**): a rule that
  does not parse, one that `guardIdentifiers` refuses, a template that does not compile, a name
  given twice in one `rows`, and a `rows` that is not an array. Otherwise a bad rule would wait for
  the first push.
- **R10. A row's binding is its control's.** It is kept while the control is in the form's array of
  that name, wherever it moves in one change. A row that is gone ends: its properties read as
  destroyed ones do, and the same `FormGroup` put back gets a new binding. After `destroy()`,
  `rows()` is empty.
- **R11. No hatch for a silent change of the rows** (**P-1**). A `push` with `{ emitEvent: false }`
  is seen at the next event of the group that holds the array, the form or a row, as a silent
  `addControl` is at that of its group. `rows` is a plain `Signal`.
- **R12. An array's state at `/reactive`** is
  [Phase 7's formula](phase-7-plan.md#33-the-states-at-reactive) over the `FormArray`'s own flags,
  so `items$valid` agrees with `form.valid`. Finding 8's differences go into the README's table.
- **R13. `createControlSource`** holds an array too, by D6, where in 0.13.0 it holds `array.value`
  for one that is there when it is called, and refuses one that is added later. The CHANGELOG says
  so.
- **R14. The helpers are written at each entry point**, as
  [Phase 7's R8](phase-7-plan.md#2-decisions--recorded-not-reopened) has it. The root exports
  nothing new.

## 3. Design of 0.14.0

File names are proposals until the step that writes them.

### 3.1 What an expression reads

In a rule on a row, or on anything inside one, at both entry points:

| Name | What it reads |
| :--- | :--- |
| `quantity` | The row's, if it holds one; else that of the row around it; else the form's |
| `quantity$touched`, and the four other states | The state of the field that `quantity` finds, unless a level holds a key of the whole name |
| `$index` | The position of the innermost row, from 0 |
| `$form.quantity`, `$form.quantity$touched` | The form's own, whatever a row holds |
| `items`, `items[0].quantity`, `items.length` | The array, with its disabled rows |

In a rule that is in no row, `$form` reads the same, and `$index` reads as absent.

### 3.2 Where each part lives

- `/signals`: `row-scope.ts`, the rows a place is in, by name, by path and by position;
  `model-source.ts`, the lookup in R3's order, and `$form`; `rules.ts`, one context for each
  registration and one more for each field in a row that the rule runs for; `state-reader.ts`, a
  row's state and R6's check.
- `/reactive`: `control-mirror.ts`, an array as a value, the hook that a change of the control set
  calls, and D15's fix; `control-refusals.ts`, the messages; `field-names.ts`, the lookups over a
  list of mirrors, and `$form`; `field-schema.ts`, `rows` in the schema, its checks, and the types;
  `row-binding.ts`, a row's binding and the rows of one name.
- The root: nothing.

### 3.3 Names in a row, at `/signals`

- A rule's place is the `pathKeys` signal of the context Angular hands it. The rows are the items
  met on a walk of the model along it.
- For each place, name and casing rule there is one `computed` for the value, and one for the path,
  which does not change with the value. So a rule on `quantity` runs again only when that cell
  changes, and one on `quantity$touched` not for a write to the cell (M11).
- **One context is made at registration, and one more for each field in a row that the rule runs
  for.** The first is what lets registration refuse, as today, a wrong `caseInsensitive`. The others
  are what make a function that a rule hands out answer for its own row after another row's rule has
  run. They are held by the field's own signal, so they go with the row.

### 3.4 States in a row

- `/signals`: the path that the name finds is followed down from the form's root, which D9 of Phase
  7 has checked. The refusal of R6 compares that path with the rule's place: one is the start of the
  other.
- `/reactive`: each row's mirror reads the states of its own controls, as the form's does, with one
  subscription for a control whose state is read.

### 3.5 What `/reactive` refuses

| Refusal | At bind | In a later change |
| :--- | :--- | :--- |
| A nested `FormGroup`, in the form or in a bound row | Throws | Reported once, out of band; the name is not mirrored |
| A name off `Object.prototype`, in either | Throws | The same |
| `rows` for a control that is not a `FormArray` | Throws | Reported once; `rows()` is empty |
| A row that is not a `FormGroup` | Throws | Reported once; the other rows are bound, and their `$index` counts it |
| R9's | Throws | Not checked again: the schema does not change |

"Out of band" is what the README says of a control added later today. Inside an array whose rows are
not bound, anything is a value: a nested group there is not refused.

### 3.6 Rows at `/reactive`

- `FieldSchema` gains `rows?: readonly FieldSchema[]`, and `FieldProperties` gains
  `rows?: Signal<readonly RowBinding[]>`. `RowBinding` is `{ fields, group }` (D12), exported from
  the entry point.
- Rows are made and ended when the control set changes, and never when `rows()` is read: a mirror
  cannot be opened inside a `computed`. The work runs `untracked`, so a push from an effect is
  followed (D15).
- Each row has a child injector, which ends its mirror, and its bindings are ended before it. A bind
  that throws part-way releases every row made so far.

### 3.7 Out of scope, and where it goes

| Not in 0.14.0 | Goes to |
| :--- | :--- |
| A nested `FormGroup` at `/reactive` | [E2](../backlog-retired.md#e2) does not ask for it. Still refused (D8) |
| A field of the row around a row, once the inner row holds the same name, and that outer row's position | Here, and in the README. `$form` reaches the form alone, and `$index` is the inner row's, so nothing names either. A later minor can add a name |
| Rules on the items of a `FormArray` of bare controls | Here. The array is a value; `rows` refuses it (R8) |
| An entry of an object as a row (D14) | Here |
| A hatch for a silent push (R11) | Here |
| Loops between the rules of two rows | The README's sentence on two rules, as Phase 7 left it |
| `compatForm` | Not measured, and no sentence claims it |

## 4. Work breakdown

One step per session and per commit ([SR2](../standing-rules.md#sr2),
[SR34](../standing-rules.md#sr34)); the gate after each ([SR8](../standing-rules.md#sr8)); the
`code-reviewer` before each commit that changes a file under `modules/`
([SR33](../standing-rules.md#sr33)), but for the files under `apps/demo` in step 7
([SR49](../standing-rules.md#sr49)). Behaviour is written test-first
([SR13](../standing-rules.md#sr13)), and every new check gets a probe, applied alone
([SR15](../standing-rules.md#sr15), [SR16](../standing-rules.md#sr16)). `eval-forms`' count moves in
steps 2 to 6, and `demo`'s in step 7; no other project's count moves
([SR10](../standing-rules.md#sr10)). No step times anything.

The `step` skill reads a plan's state from this table and from the last step with a recorded
**Outcome**, a bullet that ends each step's section and is written in the step's own commit. Every
step's list holds this plan and the lines that say which step is next, in the skill, `CLAUDE.md`,
`ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`. A step
that adds a line under the CHANGELOG's `[Unreleased]` names it in its Outcome
([SR11](../standing-rules.md#sr11)). Each shipped sentence is checked by a script in the words of
its own document, and gets one attempt to break it, before the review: the working agreement that
[Phase 7's § 10.5](phase-7-plan.md#105-rules-weighed) kept.

| Step | Subject | Files | Ships in |
| :--- | :--- | :--- | :--- |
| 1 | The plan active | This plan, the state lines, and `docs/backlog.md`'s E2, whose status names the plan | No package |
| 2 | `/reactive`: an array as a value, `$form`, and D15's defect | Under `reactive/src/lib/`: `control-mirror.ts`, `control-refusals.ts`, `control-source.ts`, `field-names.ts`, `field-schema.ts` and their specs; `CHANGELOG.md`; the README's and `docs/forms/worked-example.md`'s sentences that it makes false; `docs/backlog.md`, `docs/backlog-retired.md` and `docs/backlog-history.md` for the defect | `eval-forms` 0.14.0 |
| 3 | `/reactive`: rows | Under `reactive/src/lib/`: `field-schema.ts`, `row-binding.ts`, `control-mirror.ts`, `field-names.ts` and their specs; `CHANGELOG.md`; the README's sentences that it makes false, and its line for `RowBinding` | `eval-forms` 0.14.0 |
| 4 | `/signals`: names in a row | Under `signals/src/lib/`: `row-scope.ts`, `model-source.ts`, `rules.ts` and their specs; `CHANGELOG.md`; the README's and `docs/forms/worked-example-signals.md`'s sentences that it makes false | `eval-forms` 0.14.0 |
| 5 | `/signals`: states in a row, and their refusal | Under `signals/src/lib/`: `state-reader.ts`, `row-scope.ts`, `model-source.ts`, `rules.ts` and their specs; `CHANGELOG.md`; the README's sentences that it makes false; the three register files, E2 retired | `eval-forms` 0.14.0 |
| 6 | The README | `modules/eval-forms/README.md`, both entry points' `readme-examples.spec.ts`, `CHANGELOG.md`, `SECURITY.md` if a limit is copied there, the root `README.md`'s row if it names what an expression reads | `eval-forms` 0.14.0 |
| 7 | The demo's two examples | Under `apps/demo/src/app/`: an example and its spec in `features/forms-reactive/` and in `features/forms-signals/`, and `registry.ts` | No package: the demo ships in none |
| 8 | The release commit | 33a49ae's list, adapted: `package.json`, `CHANGELOG.md`, the README's publication sentences, and the state lines | The release, `eval-forms` 0.14.0 |
| 9 | The post-publish record | 7d0188d's list, adapted | No package |
| 10 | The retrospect | § 9 and § 10 of this plan, `docs/standing-rules.md` if a rule is promoted, `docs/backlog.md` for what the maintainer chooses at this boundary, the state lines | No package |

### Step 1 — The plan active

The state lines name this plan and step 2 as next, and the skill is retargeted, with the gate's
counts it starts from: [§ 1.1](#11-what-exists-today)'s, where it now names 67450f1's.

**Exit criteria**: the state lines agree with each other; doc-links green; the gate green, no count
moved.

- **Outcome** (written 2026-12-31, Revision 1). `CLAUDE.md`, the skill, `ROADMAP.md`, whose table of
  phases gains Phase 21's row, `docs/README.md`, `docs/release-history.md` and
  `docs/backlog-in-flight.md` name this plan active, step 1 done and step 2 next.
  [E2](../backlog-retired.md#e2)'s status said that no step had run; it and the entry's index row now say
  that the plan is active, and this step's Files row names `docs/backlog.md` for it
  ([SR4](../standing-rules.md#sr4)). E2 is the one live entry that names this phase. The step fixes
  no entry and opens none.

  Four sentences beside those lines, three in `docs/release-history.md` and one in `ROADMAP.md`,
  said that Phase 20's edits to the package READMEs wait for a release. They have shipped: in
  `eval-core` 0.16.6, `eval-signals` 0.10.0 and `eval-forms` 0.11.0, and since 2026-12-31 in
  `eval-rules` 0.6.0 and `eval-template` 0.2.0. One is gone and three say so.

  The gate on the final tree, the counts the next steps start from: `eval-core` 4008, `eval-signals`
  524, `eval-forms` 958, `eval-rules` 1106, `demo` 63 and `eval-template` 1150, unchanged; doc-links
  569 files, 5047 links, 30 published, 0 dangling; release-tags 77 rows, 87 tags, all annotated, 0
  failing. Ships in no package.

### Step 2 — `/reactive`: an array as a value, `$form`, and D15's defect

A `FormArray` is mirrored as a control is, by D6 and R7, in the form and in `createControlSource`
(R13). `$form` reads values and states (D9, D10). `$index` reads as absent, no rows being there yet.
The mirror's work on a changed control set runs `untracked`, and the register entry for the defect
is opened and fixed here.

**Exit criteria**
- M7's rows through `bindFieldProperties`: `items.length` and `items[1]` with row 0 disabled; a
  write, a silent write and `invalidate()`; a write to a disabled cell; `onlySelf`.
- A form's rule over the array runs once for a cell written, and not for a touch or for another
  control's write, by a count of walks; two reads with no change between them give the same object.
- The five states of an array, each in M9's rows that are equal at both entry points, and finding
  8's three as rows that pin `/reactive`'s answer.
- M4's rows for `$form`; a control named `$form` or `$index` wins, while its value is `undefined`
  too.
- `addControl` in an effect: the control is read after `invalidate()` and nothing is reported, for a
  `FormControl` and for a `FormArray`; an effect that adds a control does not run again when that
  control changes.
- A nested `FormGroup` refused at bind, added and swapped in, by the new message; a `FormArray`
  accepted in the same three.
- `createControlSource`'s record over an array, there at the call and added later.
- The gate green.

**The wrong implementation**: `array.value`, which the disabled row turns red; the raw value read at
each call, which the count row or the same-object row turns red; the raw value kept by the tick
alone, which the silent write turns red; `untracked` left out, which the effect's rows turn red.

- **Outcome** (written 2027-01-01, Revision 1). `/reactive` reads a `FormArray` as a value:
  `control-mirror.ts`' `valueReader` hands out `getRawValue()` and keeps it until the array's
  `value` is another object (D6, R7). `field-names.ts` is `$form`, one object for a binding, over
  the same mirror (D9, D10, R4). `control-refusals.ts` refuses a nested group alone, by a new
  message (D8).

  **`$form` is read-only to a function of the host's too.** R4 has it read-only, and `eval-core`
  refuses a rule's write into it. A rule can also hand it to a function, and a write by that
  function would have landed on the object behind it with no error; it throws a `TypeError` now, in
  strict mode.

  [D15](../backlog-retired.md#d15) is opened and fixed: the mirror's comparison runs `untracked`.
  The register: 115 opened, 135 closed, 22 live.

  Fourteen cases of 0.13.0 stated what changes. Nine said that a `FormArray` is refused: the eight
  in `control-source.spec.ts`, from one row of a table, are gone, and the ninth, in
  `field-schema.spec.ts`, says now that one is accepted. Five quoted the message. Every other case
  is as it was. `eval-forms` 998 → 1075 (+77): `field-schema.array.spec.ts` and
  `field-schema.form-name.spec.ts` are new, and `control-source.spec.ts` gains nine cases. The wrong
  implementations are the probes of the pack m21-2a2, each applied alone and reverted.

  The README's sentences that this step made false are corrected, in the validation table, "What an
  expression can name" and "What is not here", with one paragraph on what an array reads as.
  `$form`, and finding 8's differences, are step 6's. The CHANGELOG gains four lines under
  `[Unreleased]`: two Added, one Changed and one Fixed.

  **This is the second cut.** The first, m21-2a, stopped at its review, on `text: '$form'`, whose
  `TypeError` passed `onError`. That was a defect of 0.13.0 at both adapters,
  [D16](../backlog-retired.md#d16), and D16's own review found [D17](../backlog-retired.md#d17). The
  maintainer chose a commit for each before this step, as recommended, via question cards whose
  wording was Claude's. The second cut is on top of them, and corrects what else that review found:
  a sentence of `createControlSource`'s JSDoc, the README's list of what the mirror cannot see, and
  three smaller ones. That a rule over an array can run again for a change that leaves it equal is
  step 6's to say.

  The gate on the final tree: `eval-core` 4008, `eval-signals` 524, `eval-forms` 1075, `eval-rules`
  1106, `demo` 63 and `eval-template` 1150; doc-links 572 files, 5071 links, 30 published, 0
  dangling; release-tags 77 rows, 87 tags, all annotated, 0 failing. Ships in `eval-forms` 0.14.0.

### Step 3 — `/reactive`: rows

By [§ 3.5](#35-what-reactive-refuses) and [§ 3.6](#36-rows-at-reactive), with the names and the
states of [§ 3.1](#31-what-an-expression-reads) and rows in rows (D7).

**Exit criteria**
- § 3.1's names in a row's `visible`, `text`, `template`, `class` and `style`; R2's three rows; R3's
  order, each pair of neighbours in it; a colon-joined name in a row under
  `provideColonIdentifiers()`.
- M8's rows: each change, with the values, `$index`, and which bindings are the same object;
  `row.group` is the array's control at that place.
- Rows in rows: three levels' names, a push into an inner array, the removal of an outer row.
- § 3.5's table, each cell; each later one reported once, and again once it has left and come back.
- R9's five, over an array with no row, each thrown at bind.
- No subscription left after `destroy()`, after a row is removed, after the caller's injector ends,
  and after a bind that throws with rows made; `destroy()` twice.
- A cell written runs the rules that name it, and an insert at the front those that read `$index`,
  by counts.
- A binding made in a `computed` throws as today.
- The gate green.

**The wrong implementation**: lookups that stop at `undefined`, which R2's row turns red; states
asked before the outer values, which R3's row turns red; bindings kept by position, which the
insert's same-object row turns red; rows made when `rows()` is read, which a read inside a
`computed` turns red; a row's rules checked when a row is made, which R9's rows turn red.

- **Outcome** (written 2027-01-01, Revision 1). A field's `rows` are bound: `row-binding.ts` keeps
  one `RowBinding` for each `FormGroup` of the array and compares the two after each event of the
  form (R8, R10, R11). `field-schema.ts`' `bindLevel` binds the form and each row by the same code,
  and is called again for a row in a row (D7). `field-names.ts` is the lookup of a field's names
  over the levels, in R3's order. `control-mirror.ts` answers with what it refused, its own and the
  rows', and its subscriber throws it once (§ 3.5).

  **The schema is read once, at the bind.** A row that comes later is bound from what was checked
  then, so a caller who changes the schema's objects afterwards changes nothing. § 3.5 rested on a
  schema that does not change, and nothing held it to that.

  **A control that is refused holds its name all the same.** A later row with a nested group `at` is
  reported, and a rule of that row that names `at` reads `undefined`, and not the form's `at`: R2's
  presence is the control's, and not its mirror's.

  **A nested group put in the array's place is reported once, by the mirror's message**, and not by
  a second one of the rows'. A teardown goes on past a signal that throws as it ends, in the form's
  own fields too, and then throws the first error: a row's injector does not end with the one it was
  made under.

  `eval-forms` 1075 → 1174 (+99): `field-schema.rows.spec.ts` and `field-schema.rows-throw.spec.ts`,
  which makes the factory of the signals throw, since no schema and no form can make a bind throw
  once it has made a row. No case of step 2 changed. The five wrong implementations, and 28 more,
  are the probes of the packs m21-3a and m21-3a2, each applied alone and reverted.

  **This is the second cut.** The first, m21-3a, stopped at its review, on two sentences and not on
  the code, which is the same but for comments. A silent change inside a row is learnt at an event
  of that row, and not at any event of the form, since each row has a mirror of its own; R11 said
  the form's. And a row that stays in its array has a new binding if the array is taken out of the
  form and put back; R10 is narrowed too.

  **A refused control of a state's whole name hides the state**, at the form too: a nested group
  added under the name `price$touched` is reported, and a rule's `price$touched` then reads
  `undefined`, where 0.13.0 read the state of `price`. `$form.price$touched` still reads it. Kept:
  the name is the refused control's.

  In the README: `rows` in the schema, its refusals, what a name is in a row, `RowBinding`, and the
  sentences that this made false or too narrow. One was false before: a silent change of the control
  set is learnt at a later event of the group, where the README said never. The example, and the
  sections on `$form` and on an array's states, are step 6's.

  The gate on the final tree: `eval-core` 4008, `eval-signals` 524, `eval-forms` 1174, `eval-rules`
  1106, `demo` 63 and `eval-template` 1150; doc-links 575 files, 5073 links, 30 published, 0
  dangling; release-tags 77 rows, 87 tags, all annotated, 0 failing. Ships in `eval-forms` 0.14.0.

### Step 4 — `/signals`: names in a row

By [§ 3.3](#33-names-in-a-row-at-signals), without the states, which step 5 adds. Between the two a
row's rule reads the row's values and the form's states, so they ship together and nothing is
published between them.

**Exit criteria**
- The same lists as step 3's for names, R2 and R3's values, and rows in rows, so that a difference
  between the entry points shows.
- M2's shapes: an object in a row, an array of strings, a matrix over a form with a field `length`,
  a model that is an array, `applyWhen`, one schema for two arrays, `applyEach` over an object
  (D14).
- `$form` in each registrar that takes an expression, on the whole form too; M4's rows; under
  `caseInsensitive`, `$FORM` and `$INDEX`.
- A name that a row gains, loses or holds as `undefined`, followed each time.
- Functions that a rule hands out in two rows, called after both have run, each answer for their own
  row.
- A wrong `caseInsensitive` is still refused at registration; the invocation-count and the
  model-source-count specs green and unchanged.
- M11's counts, by walks.
- D1's changed answer as a row of its own.
- The gate green.

**The wrong implementation**: one context for all rows, which the functions' row turns red; the
context made at the first run, which the registration's rows turn red; the row found by
`fieldTreeOf`, which the `undefined` row turns red; one `computed` for the whole row, which the
counts turn red.

- **Outcome** (written 2027-01-01, Revision 1). A rule inside `applyEach` reads its row:
  `row-scope.ts` finds the rows of a place by a walk of the model, and keeps one `computed` for each
  name that a place is asked for, held by the place. `model-source.ts` asks the row, then the form,
  then a state, and `$index` and `$form` where the form has no key of the name (R3). `rules.ts`'
  `createContexts` makes one context at registration and one more for each field in a row, when the
  rule first runs for it.

  **Whether a rule is in a row is a `computed` of its own.** Read in the rule, the keys of the place
  ran every rule of the array again at an insert, for a position that no rule had named. A field of
  the form itself is in a row only where the model is an array, so a rule on one walks nothing.

  **A row that is gone.** Angular throws NG01904 when a rule reads its place after its row was taken
  out of the array. A rule there reads the form's names, as it did in 0.13.0, and does not throw.

  **`$form` is written again here**, over the model, as Phase 7's reader of a state is: one entry
  point reaches another through a published specifier alone. The specs of both hold most of the same
  rows, and the pack's script runs 31 rules at both entry points.

  `eval-forms` 1174 → 1249 (+75): `rules.rows.spec.ts`, and `rules.rows-count.spec.ts`, which counts
  the contexts over a mock and so has a file of its own. No case of an earlier step changed. The
  four wrong implementations, and 32 more, are the probes of the pack m21-4a, each applied alone and
  reverted. That pack was the first cut, and this is the second, m21-4a2.

  **This is the second cut.** The first, m21-4a, stopped at its review, on a sentence of the README
  and not on the code: that a row's key `price$touched` is read instead of the state, which is
  refused in a rule with no `root`, as R5 has it, and can be refused in an `evalVisible` or
  `evalDisabled` rule. The sentence, and a line of the CHANGELOG on `$form.country$touched`, were
  Claude's, and are narrowed. The code is the same but for two comments.

  In the README: "Rules in a row" at `/signals`, without an example, and the lifetime of what a
  row's field keeps; the worked example said that `applyEach` has no counterpart. That a state's
  name is the form's in a row is written there as it is between this step and the next, and step 5
  replaces it.

  The gate on the final tree: `eval-core` 4008, `eval-signals` 524, `eval-forms` 1249, `eval-rules`
  1106, `demo` 63 and `eval-template` 1150; doc-links 578 files, 5077 links, 30 published, 0
  dangling; release-tags 77 rows, 87 tags, all annotated, 0 failing. Ships in `eval-forms` 0.14.0.

### Step 5 — `/signals`: states in a row, and their refusal

By [§ 3.4](#34-states-in-a-row), R5 and R6.

**Exit criteria**
- § 3.1's states in a row, from each registrar that can read them; followed after a swap, an insert
  and a removal.
- Step 2's and step 3's list of states, the same script at both entry points: what is equal in M9
  equal, and finding 8's rows apart.
- M6's refusals and M6's reads, for `evalVisible` and `evalDisabled`, each of the five states, under
  the three policies; a refused name in a branch not taken; the message read for each place a rule
  can stand, on a cell, on a row, on a group in a row and on the whole form.
- For each read that is let through, `form().valid()` answers.
- R5's rows; `$form.name$touched` with a wrong `root`; a model key of the whole name with no `root`,
  accepted as in 0.13.0.
- Finding 2's rule refused.
- A rule on a cell's state does not run again for a write to the cell, and runs once for a touch.
- [E2](../backlog-retired.md#e2) retired, and every link to it re-pointed.
- The gate green.

**The wrong implementation**: the check by the top-level field, as today, which another cell's row
turns red; the check that asks only whether the named field holds the rule's, which the rule on the
row turns red; the path taken from the `computed` that holds the value, which the count row turns
red.

- **Outcome** (written 2027-01-01, Revision 1). `price$touched` in a row is the state of the field
  that `price` is, by R3, at the innermost level that holds it. `state-reader.ts` asks
  `row-scope.ts` which row holds the name, and finds the field below the one that `root` stands for,
  along the keys of the rule's place. A name through `$form` is the form's alone.

  **What is kept is the row's depth and the name's spelling, and not the path** that
  [§ 3.3](#33-names-in-a-row-at-signals) proposes. A path has the row's position in it, so a rule
  that reads a state would run again at each insert above its row. The field itself is found in a
  `computed`, which gives the same field after a move. Such a rule runs again for the state, and not
  for a write to the cell or a move of its row.

  **R6 by path.** The field that the rule names is refused where its path and the rule's are the
  start of one another. A row's rule is refused when it runs; the check at registration is Phase 7's
  and knows the form's own fields alone. The message ends in "or of a field inside it", which is
  true of a rule on the whole form and of one on a row. A field whose row was taken out is refused
  nothing, since it counts for no state in the form.

  `eval-forms` 1249 → 1423 (+174), in `rules.rows-state.spec.ts`. One case file of an earlier step
  changed, in the words of the message. The three wrong implementations, and 31 more, are the probes
  of the pack m21-5a, each applied alone and reverted. That pack was the first cut, and this is the
  second, m21-5a2. M9's script runs at both entry points in the pack, since a spec does not import
  another entry point: eight of its eleven changes give equal answers, and the other three are
  finding 8's.

  **This is the second cut.** The first, m21-5a, stopped at its review, on a sentence of the JSDoc
  of `root` and not on the code: that a row's key of the whole name is read instead of the state,
  which is so only given `root` (R5). The sentence was Claude's, and is narrowed there and in the
  README; the CHANGELOG's line now has the name that only a row holds, too. The code is the same but
  for that comment. One thing that the review noticed is 0.13.0's too, and is kept with no entry:
  over a model that is itself an array, `length$valid` in a row's rule fails with a `TypeError`,
  since Angular answers a number for `length` there.

  The README's "Rules in a row" says whose state a name is, `root`, and the refusal; the paragraph
  that step 4 wrote is gone. [E2](../backlog-retired.md#e2) is retired, and the links to it
  re-pointed: 115 opened, 136 closed, 21 live.

  The gate on the final tree: `eval-core` 4008, `eval-signals` 524, `eval-forms` 1423, `eval-rules`
  1106, `demo` 63 and `eval-template` 1150; doc-links 579 files, 5081 links, 30 published, 0
  dangling; release-tags 77 rows, 87 tags, all annotated, 0 failing. Ships in `eval-forms` 0.14.0.

### Step 6 — The README

A section on rows shared by both entry points: what a name reads (R2, R3), `$index`, `$form`, a
row's state, and the two things nothing names ([§ 3.7](#37-out-of-scope-and-where-it-goes)). One at
`/reactive`: `rows`, `RowBinding`, `row.group` in a template, what is refused, a silent push. One at
`/signals`: `applyEach`, `root`, D14, the refusal. The table of differences gains finding 8's. "An
empty control reads as absent" says today that an empty field lets the form's value show through,
which is false of a row (R2). Steps 2 to 5 keep true what they make false
([SR31](../standing-rules.md#sr31)).

Each sentence gets a claim → witness row here ([SR21](../standing-rules.md#sr21),
[SR45](../standing-rules.md#sr45)), and is run by a script before the review.

**Exit criteria**: each new sentence has its row; the README gates green; the gate green.

- **Outcome** (written 2027-01-02, Revision 1). The README has three places for rows. "Rows of an
  array", among the sections that both entry points share, is a table of what a rule in a row can
  name, with R2, R3, `$form`, and the two things that nothing names. "The rows of a `FormArray`" has
  `/reactive`'s example, its template, and the life of a `RowBinding`. "Rules in a row" has
  `/signals`' example, D14, `root` and the refusal. What steps 2 to 5 had said in two places is said
  once. No code changed.

  **Two things the reviews of steps 3 and 4 had left for this step** are in: that a subscriber of
  the array itself hears of a change before the form does, so `rows()` and the rows' rules can
  answer as before it there, and for a subscriber of the form's `events` that was there before the
  binding; and that a signal in a row is called where the rule names it, and not as
  `lines[0].ready`.

  **The move of a row at `/reactive`.** A `FormArray` has no call that moves a row, and `removeAt`
  with `insert` are two changes, so the binding finds the row gone in between: it gets a new
  `RowBinding`, and in a template new elements. The first draft said that the elements move with the
  row, and its case showed it false.

  "An empty control reads as absent" says of a row that the form's value does not show through.
  Finding 8's rows are in the table of differences, for `touched`, with one for a field whose value
  is `undefined`. `SECURITY.md` and the root README name nothing of an array, and do not change.

  **This is the second cut.** The first, m21-6a, stopped at its review, on three sentences that a
  run showed false. "Not seen at all until a later event", of a row added with no event, was false
  of a rule that reads the array; the key of the whole name that needs `root` at `/signals` was said
  of the line alone, and is so of the row around it too; and "Development" still said that no
  template block is executed, while the new case renders one. The pack's script had run `rows()` for
  the first, and the line for the second. No case and no code differs between the two cuts. Of the
  review's Minors, the missing rows of the table below, the sentence on a key of the model, the
  state of a field whose value is `undefined`, the CHANGELOG's "each" and the template's `orderForm`
  are corrected.

  The new sentences and what goes red ([SR21](../standing-rules.md#sr21)). The paragraphs on D14,
  `root` and the refusal have the cases of steps 4 and 5:

  | Claim | Witness |
  | :--- | :--- |
  | `price` is the line's, the row's around it, then the form's | `/reactive`, `field-schema.rows.spec.ts`: "should be %s" under "what a name reads"; "should read the line, then its order, then the form, $index being the line's". `/signals`, `rules.rows.spec.ts`: the rows of "what a name reads", and those on rows in rows |
  | `undefined` and `null` are the row's; a name that it lacks is the form's | `field-schema.rows.spec.ts`: "should be the row's as undefined and as null, and the form's where there is none"; `rules.rows.spec.ts`: "should read a name that the row holds as undefined or null as the row's", and the rows of "what a name reads" |
  | A state is that of the field that the name is; through `$form`, the form's | `field-schema.rows.spec.ts`: "should have the row's state then, and not the form's"; `rules.rows-state.spec.ts`: "whose state a name is" |
  | A key of the whole name, and one named `$index` or `$form`, first | `field-schema.rows.spec.ts`: "should be a row's key of the whole name before the row's state"; "should be a control named $index or $form, a row's first, before the names' own"; `rules.rows.spec.ts`: "which of two answers" |
  | The state of a field whose value is `undefined`: its control's, or absent | `field-schema.rows.spec.ts`: "should have the row's state then, and not the form's"; `rules.rows-state.spec.ts`: "should follow a row that gains the name, holds it as undefined, and loses it"; `rules.state.spec.ts`: "should follow a field the model gains, loses, and holds as undefined" |
  | At `/signals`, a key of the whole name needs `root` where it is of a row, and not where it is of the model | `rules.rows-state.spec.ts`: "should refuse %s at registration, whatever a row has"; "should read a key of the model of the whole name, which registers". Of a row around the line, a check of the pack's `lines.mjs` |
  | `$form` in no row; its names; no write; a string of it fails | `field-schema.form-name.spec.ts`: "should read %s"; "should refuse the write %s under every policy, and leave the form as it was"; "should not turn into a string, which is a failure of the rule: %s"; `rules.rows.spec.ts`: its block on `$form` |
  | The array has its disabled rows, at their places | `field-schema.array.spec.ts`: "should hold a disabled row and a disabled control, at their own places"; at `/signals`, a check of the pack's `lines.mjs` |
  | A rule that names `price` does not run for another line's, and one that reads the array can for any | both, "should be as its names say, for %s"; "should be for a write in any row, for a rule that reads the array" (new) |
  | The values of the two examples, and the template's elements | both `readme-examples.spec.ts`: "should answer the values the README prints, before and after a write and an insert"; "should render the README's template, a row keeping its elements with its binding"; "should answer the four values the README prints" (new) |
  | A row added with no event is not in `rows()`, and a rule that reads the array can see it | `field-schema.rows.spec.ts`: "should see a silent push at the form's next event, and not before (R11)"; "should see a silent push into an inner array at an event of its order alone"; `field-schema.array.spec.ts`: "should not see %s with { emitEvent: false } until invalidate()" |
  | A `RowBinding` is kept, and ends; a row taken out and put back gets a new one, and new elements | `field-schema.rows.spec.ts`: "should keep rows() the same array while no row comes, goes or moves"; "should read a row that was taken out as a destroyed binding"; "should bind the inner rows anew when their order is taken out and put back"; `/reactive`'s `readme-examples.spec.ts`: "should render the README's template, a row keeping its elements with its binding" (new) |
  | Inside a subscriber of the array, or an earlier one of the form | `field-schema.rows.spec.ts`: "should be as before the change for a subscriber that hears of it first" (new); for an effect, "should bind a row pushed in an effect, and leave the effect at one run (D15)" |
  | An array with no `rows` is a value, and can hold bare controls; one with `rows` cannot | `field-schema.array.spec.ts`: "should read an array of controls, and one with nested groups in its rows"; `field-schema.rows.spec.ts`: "should ask nothing of the rows of an array that the schema gives no rows"; "should throw at the bind for %s, and leave no subscription" |
  | An array's own `touched`, three rows of the table | `/reactive`, `field-schema.array.spec.ts`: "should keep its flags when the row that set them is removed"; "should be touched alone by its own markAsTouched()"; "should be touched and dirty by a control marked while that one is disabled". `/signals`, `rules.rows-state.spec.ts`: the three of "an array's own state" (new) |
  | A signal that a row holds is called by its name, and not through the array | `rules.rows.spec.ts`: "should not call a signal that a row holds where it is read through the array" (new) |

  `eval-forms` 1423 → 1433 (+10). The new cases are red under at least one of the step's seven wrong
  implementations, the probes of the pack m21-6a, which ran over the same code and cases. In two
  cases of "an array's own state" the red is an assertion before the one that the title is about:
  that marking the array marks its rows, and that a field marked while it is disabled does not touch
  the array once it is enabled, is Angular's doing, and no probe of this package shows it. The step
  fixes no entry and opens none.

  The gate on the final tree: `eval-core` 4008, `eval-signals` 524, `eval-forms` 1433, `eval-rules`
  1106, `demo` 63 and `eval-template` 1150; doc-links 579 files, 5101 links, 30 published, 0
  dangling; release-tags 77 rows, 87 tags, all annotated, 0 failing. Ships in `eval-forms` 0.14.0.

### Step 7 — The demo's two examples

Order lines at each entry point: a line's total, a rule that uses `$index`, and buttons that add and
remove a line (D11). Each example has its README section as its link. It stops for the maintainer's
reading ([SR49](../standing-rules.md#sr49)), and its final gate builds the demo from a deleted
`.angular` ([SR50](../standing-rules.md#sr50)).

**Exit criteria**: each example's case green; the registry's cases green; the maintainer's reading;
the gate green.

### Step 8 — The release commit

By [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing). The version is 0.14.0 if no other
`eval-forms` release comes first. The CHANGELOG's heading says what a consumer of 0.13.0 can meet:
at `/signals`, a row's rule that reads a form's name which the row holds too answers otherwise (D1),
one that names the state of such a name can be refused (finding 2), and `$form` and `$index` answer
where they read as absent; at `/reactive`, a `FormArray` is accepted where it was refused, and
`createControlSource` holds a disabled row (R13).

**Exit criteria**: the published `.d.ts` files against 0.13.0's differ by
[§ 5](#5-public-api-surface-added) and by comments only; every line under the heading read again
under [SR45](../standing-rules.md#sr45); the gate green.

### Step 9 — The post-publish record

After the maintainer publishes and the tag `eval-forms@0.14.0` is pushed.

**Exit criteria**: release-tags green with the new row; the tarball compared with the gate's build;
the gate green.

### Step 10 — The retrospect

[§ 9](#9-contract-after-this-lands) and [§ 10](#10-retrospect): the uses of P-1, what the text
script found, the next batch ([SR48](../standing-rules.md#sr48)) and the next phase.

## 5. Public API surface added

| Entry point | Added |
| :--- | :--- |
| `@zvenigora/ng-eval-forms` | Nothing |
| `@zvenigora/ng-eval-forms/reactive` | `FieldSchema.rows?: readonly FieldSchema[]`, `FieldProperties.rows?: Signal<readonly RowBinding[]>` and `RowBinding`, `{ fields, group }`; names an expression can read |
| `@zvenigora/ng-eval-forms/signals` | No declaration; names an expression can read |

The peer ranges do not change. `/signals` requires Angular 22, as today.

## 6. Verification gates

The gate of [SR8](../standing-rules.md#sr8), unfiltered, after every step.

## 7. Risks

| Risk | What goes red |
| :--- | :--- |
| A row's rule reads the form's value and nobody notices, since a name the row lacks falls through | Nothing: that is D1 with R2. The README says it, and steps 3 and 4 pin it |
| The same rule means two things at the two entry points | Steps 3, 4 and 5's rows, one list for both |
| A rule in a row answers for another row | Step 4's functions and step 3's insert rows |
| A cycle that no check meets, so that `form().valid()` throws far from the rule | Step 5's row for each read that is let through. Two rules in a loop: nothing, and the README says so |
| A row that is gone is kept alive, or its subscriptions are | Step 3's subscription rows. At `/signals` a prediction: the contexts are held weakly, by the field's own signal |
| Every rule runs for every write in a long array | Steps 3 and 4's counts |
| A later Angular changes `pathKeys`, or what a `FormArray` emits | The rows on the workspace's Angular; another version is a gap, recorded |
| A shipped sentence wider than its witnesses | Each step's script and review ([SR45](../standing-rules.md#sr45)) |

## 8. Questions

None open. D1 to D15 are decided ([§ 2](#2-decisions--recorded-not-reopened)).

## 9. Contract after this lands

Written by step 10.

## 10. Retrospect

Written by step 10.
