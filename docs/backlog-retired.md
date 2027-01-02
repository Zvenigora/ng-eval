# Backlog — retired entries

Entries from `docs/backlog.md` that are no longer live, each kept with its reason and its
evidence, in their original order and section. There is no index here: the one in
`docs/backlog.md` covers both files, and its retired rows link to this one.

---

# A. `eval-core` — visitor, context and service defects

<a id="a1"></a>
## A1 — `await-expression.ts` downgrades a synchronous throw to a promise rejection

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-09-30**; released
2026-10-01 in `eval-core` 0.7.0, tagged 724d831

`awaitVisitor` wrapped `callback(node.argument, st)` in a `try`/`catch` inside a `Promise`
executor ([`await-expression.ts`](../modules/eval-core/src/lib/internal/visitors/await-expression.ts)),
so a child that throws synchronously — a prototype-pollution guard rejection, for instance —
did not propagate. It became a rejected promise that only surfaced when something awaited it,
and the visitor continued to its own `pushVisitorResult`. In the async path a security rejection
therefore arrived as a rejected value rather than a throw, and in the sync path it may never have
been observed at all.

This was also the visitor that made [A9](#a9)'s class of defect quiet: it swallowed a child's
throw between its own `beforeVisitor` and `afterVisitor`, so it looked healthy to the hook layer
while the **value** stack was silently one entry out.

*Recorded*: [`side-effects/step-3-summary.md` § 5.1](side-effects/step-3-summary.md).
*Verified*: source read, 2026-09-06.

*Fixed* 2026-09-30: the `callback` and its pop moved out of the executor and are left uncaught,
as in every other visitor, so the throw propagates and `evaluate`'s `catch` unwinds the open
nodes. What happens once the value exists is unchanged: the timeout race, and the
"at position" suffix on an asynchronous rejection. A synchronous throw under `await` now throws
from `simpleEval` / `eval`, and `evalAsync` rejects with the guard's own error object.

Specs: `eval.service.await.spec.ts`, four cases. **Probe** — the executor wrapping restored:
6 failed / 1080 — the three sync-throw cases (`simpleEval`, `eval`, `evalAsync` by identity) and
the three pre-existing cases rewritten below; the position case stays green. **Second probe** —
the position suffix dropped: 1 failed / 1080, the position case alone.

**Five pre-existing cases pinned the old shape and were rewritten, not deleted**: four in
`hooks.spec.ts`'s describe for a visitor that swallows its child throw, now "an await whose
operand throws synchronously", and the README's second `completed: false` example with its
`readme-examples.spec.ts` case. That example was the only built-in route to a `completed: false`
event *without* an error; the README now shows the same expression producing the first kind,
and says the second kind stays in the hook contract.

<a id="a2"></a>
## A2 — Three silent fall-throughs in the two write visitors, one shape

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-09-30**; released
2026-10-01 in `eval-core` 0.7.0, tagged 724d831

**Widened 2026-09-10 from one member to three**, while planning Phase 2. The entry previously
described `(a)++` alone, which read as a single exotic bug behind a non-default parser option. It is
one instance of a shape that appears **twice in the code and three times in behaviour**, and two of
the three need no option at all.

The shape: an `if`/`else if` chain over the node types a write visitor knows how to handle, with
**no final `else`** — so an unhandled type reaches `afterVisitor` having pushed nothing, and every
node downstream of it pops its neighbour's value.

| # | Expression | Needs an option? | What happened |
| - | ---------- | ---------------- | ------------- |
| 1 | `(a)++` | `preserveParens: true` | `argument.type === 'ParenthesizedExpression'`; neither branch of [`update-expression.ts`](../modules/eval-core/src/lib/internal/visitors/update-expression.ts) matched. Pushed nothing |
| 2 | `[a, b] = arr` | **no** | `left.type === 'ArrayPattern'`; neither branch of [`assignment-expression.ts`](../modules/eval-core/src/lib/internal/visitors/assignment-expression.ts) matched |
| 3 | `({m} = o)` | **no** | `left.type === 'ObjectPattern'`; same chain, same fall-through |

*Measured 2026-09-10*, against the built package: 2 and 3 both return `undefined`, throw nothing,
and leave the context **unchanged** — destructuring assignment is silently a no-op, which is a wrong
answer on the default path rather than an untidy bracket.

**Why this is one entry and not three.** The fix is one decision — what a write visitor does with a
target it does not handle — applied at two sites. Handling `ParenthesizedExpression` alone leaves
the two default-path members live; adding a `default:` that throws fixes all three and changes what
`[a, b] = arr` does from "nothing" to "a diagnostic", which is the behavioural half that needs a
version bump. Implementing destructuring assignment properly is a third, larger option and is the
only one that makes 2 and 3 *work* rather than *report*.

**Phase 2 deliberately left this alone** ([`statements/phase-2-plan.md`](statements/phase-2-plan.md)
§ 1.7 and § 8.4): that phase reviews the same fall-through shape in five new statement dispatchers
and requires a throwing `default:` in each, so fixing one of these three in passing would be
arbitrary rather than principled.

**Confirmed at the close of Phase 2, by measurement rather than by reading the diff.** Step 6 ran
all three against the pre-phase tree and against 0.4.0: `[a, b] = arr` and `({m} = o)` both return
`undefined` with the context unchanged and **nothing stranded**, identically before and after; `(a)++`
needs `preserveParens` and its chain in `update-expression.ts` is untouched. The two-statement form
`[a, b] = arr; a` ran through `Program` and still returned the unchanged `a`.

**"One shape" is a claim about these three, and [A11](#a11) is the reason to say so out loud.**
A11 is a fourth silent wrong answer in the same layer — renaming destructuring binds the wrong key
to the wrong value — and it is *not* this shape: no chain is fallen through, a branch matches and
computes the wrong thing. Repairing A11 turned up [A13](#a13) and [A14](#a14), both of that second
shape. "Silent wrong answer in the pattern layer" is a larger set than any one entry registered.

*Recorded*: [`side-effects/step-3-summary.md` § 5.1](side-effects/step-3-summary.md) (member 1);
[`statements/phase-2-plan.md` § 1.7](statements/phase-2-plan.md) (members 2 and 3).
*Verified*: source read, 2026-09-06; members 2 and 3 measured against `dist/`, 2026-09-10.

*Fixed* 2026-09-30, by the decision this entry named — a throwing default, not destructuring
assignment. Both visitors unwrap `ParenthesizedExpression` first (`unwrapParentheses` in
`visitors/utils.ts`), so `(a)++`, `--((a))`, `(o.x)++` and `(a) = 7` work under `preserveParens`;
`(a) = 7` was a fourth member nobody had listed, the same fall-through in the assignment chain.
Any other target throws `Unsupported assignment target: <type>` /
`Unsupported update target: <type>` and pushes nothing. In `assignment-expression.ts` the check
sits **above** the operands rather than as the chain's final `else`, so neither side is evaluated
for an assignment that cannot happen. `[a, b] = arr; a` now throws.

Specs: `write-targets.spec.ts`, eight cases. **Probes**, each against 1088: both throwing defaults
removed — 4 failed, exactly the four unhandled-target cases; the unwrap removed — 4 failed, exactly
the four parenthesised cases; the assignment check moved after the right operand — 1 failed, the
"evaluates neither side" case. The update visitor's default is reached only by a hand-built node:
acorn rejects every source that would reach it. The root README's node list now says what the two
write visitors accept.

<a id="a11"></a>
## A11 — `evaluateObjectPattern` binds the key from the pattern and the value from the *wrong name*

**Package** core · **Kind** fix · **Status** **Retired — fixed, `eval-core` 0.5.0, 2026-09-17.**
`Property.value` is bound as a pattern against the source property instead of being walked as an
expression against the source object. Covered by
[`pattern.destructuring.spec.ts`](../modules/eval-core/src/lib/internal/visitors/pattern.destructuring.spec.ts),
every shape below through both routes. See [A13](#a13) and [A14](#a14), which the repair's own
specs found in the same function

**The entry's own fixture was the unlucky case, and that is worth carrying forward.** The table
below measures `{ a: b }` over a source holding **both** `a` and `b`, which makes the defect read as
"binds `a` to `src.b`" — a wrong *value*. That is the special case. The general rule is that the
value name resolves to **nothing**, so the ordinary symptom was `undefined` on both sides:
`({a: x, b: y}) => x` bound neither `x` nor `y` and left `a` and `b` holding `undefined`, because
neither `x` nor `y` was a source key. A wrong value needs the renamed-*to* name to exist on the
source as well. This matters twice over — it is why most consumers saw nothing rather than something
wrong, and it is why a fixture carrying the renamed-to name cannot discriminate the fix: the old code
would find that name and return a plausible value either way.

**Found Phase 2 step 3**, while routing binding writes through the pollution guard. Renaming
destructuring — `{ a: b }` — is wrong in **both** halves, and has been for as long as the binder has
existed.

[`evaluateObjectPattern`](../modules/eval-core/src/lib/internal/visitors/pattern.ts) takes the
binding name from `Property.key`, then pushes the argument as a scope and evaluates `Property.value`
through `callback` **as an expression**. For `{ a: b }` that resolves the identifier `b` against the
argument. So it binds `a` to `arg.b`, where JavaScript binds `b` to `arg.a`. Both names are wrong at
once, which is why the shorthand form works and hides it: `{ a }` has `key` and `value` both naming
`a`, so resolving the wrong one lands on the right answer.

*Measured 2026-09-13*, against `src` = `{ a: 'VALUE_OF_A', b: 'VALUE_OF_B' }`:

| Expression | JavaScript | This library |
| ---------- | ---------- | ------------ |
| `(({a: b}) => b)(src)` | `'VALUE_OF_A'` | **`undefined`** — `b` is not bound at all |
| `(({a: b}) => a)(src)` | `ReferenceError` | **`'VALUE_OF_B'`** — `a` is bound, to the wrong value |
| `let { a: b } = src; b` | `'VALUE_OF_A'` | **`undefined`** |
| `let { a: b } = src; a` | `ReferenceError` | **`'VALUE_OF_B'`** |

**Nested destructuring is the same branch and a second symptom.** `Property.value` of type
`ObjectPattern` is handed to `callback` just as an `Identifier` is, so acorn-walk's base walker
descends it as a pattern, pushes nothing, and `popVisitorResult` binds the *outer* key to
`undefined`. *Measured 2026-09-13* against `src` = `{ a: { b: 'B', c: 'C' } }`:

| Expression | JavaScript | This library |
| ---------- | ---------- | ------------ |
| `let { a: { b } } = src; b` | `'B'` | **`undefined`** — nothing named `b` is bound |
| `let { a: { b } } = src; a` | `ReferenceError` | **`undefined`** — `a` is bound, to nothing |

**The value stack does not desync**, checked specifically because it is the failure that would make
this urgent: `let { a: { b } } = src; 1` returns `1` with 0 stranded and `scopes.length` 0, and the
same pattern under a pending operand stays balanced. So this is a wrong *answer*, not corruption,
which is why it is filed rather than fixed in flight.

**Reachable from arrow parameters, i.e. shipped since before Phase 1**, with no option required.
Phase 2 step 3 widens *what* reaches it — declarations are a second route to the same code — without
changing the defect.

**Read this beside [A2](#a2), and re-read A2's framing when you do.** A2 is titled "one shape"
and its claim is that three instances share a single fix: an `if`/`else if` chain over node types
with no final `else`. This is a fourth silent wrong answer in the same *layer* and it is **not** that
shape — nothing falls through a chain here; a branch matches and computes the wrong thing. Two
consequences:

- A2's "one shape, one decision, two sites" reasoning is about A2's three members and does not
  extend to cover this. A reader who takes A2 as the register of silent-wrong-results in the pattern
  and write layer will not find this one in it.
- Step 3 did add a throwing `default:` to both of `pattern.ts`'s `switch` statements, and it does
  **not** reach this: the wrong binding is produced by a case that matched.

**The near miss worth recording.** Step 3's own divergence note (plan § 3.6.6) named
`let { a = 1 } = o` as reaching `evaluatePattern`'s fall-through. It does not — a default in an
object pattern is `Property.value` of type `AssignmentPattern`, handed to `callback` by the same
branch described above. The guard placed where node types are *enumerated* missed the path that
reaches the node through a `callback`, and the example the plan used to justify the guard was on
that path. Caught because the spec written for it failed; it would otherwise have shipped a
`default:` that covered two of the three forms it was written for.

**The repair, and the two entries it produced.** `Property.value` is now handed to
`evaluatePattern` with the *source property* as its argument, so an `Identifier` binds that name,
and a nested `ObjectPattern` or `ArrayPattern` recurses — one change covering renaming, nesting,
deep renaming and both key spellings at once. Two consequences worth reading before touching the
function again:

- **The scope push is gone.** `evaluateObjectPattern` pushed the source so the value could resolve
  against it; that push *was* the defect's mechanism, not a safety measure, and nothing reads a
  scope once the value is a binding target. `pattern.ts` is therefore no longer one of the visitors
  [A9](#a9)'s `finally` idiom applies to. Checking that also found `CLAUDE.md`'s "only two visitors
  push scopes" had been wrong since Phase 2 — which added three — and it is now corrected there
  with the reason rather than a new number.
- **The blocklist moved to the source key**, checked before the read. `safeGetProperty` returns
  early for a non-object target *before* it tests the key, so relying on it would have quietly
  dropped the existing `(({ valueOf: v }) => v)(o)` rejection when `o` is unbound. Caught by that
  spec failing.

*Recorded*: this entry, 2026-09-13.
*Verified*: measured against the working tree at Phase 2 step 3, 2026-09-13; re-measured against the
built **0.4.0** bundle 2026-09-16, all six rows reproducing, and fixed 2026-09-17.

<a id="a13"></a>
## A13 — An object rest element binds the whole source, not the remainder

**Package** core · **Kind** fix · **Status** **Retired — fixed, `eval-core` 0.5.0, 2026-09-17.**
Opened and closed in the same change

`evaluateRestElement` was handed `arg` itself from `evaluateObjectPattern`'s `RestElement` branch,
so a key a sibling property had already taken stayed on the rest record. *Measured against the built
0.4.0 bundle, 2026-09-16*, `src` = `{ a: 'A_VAL', b: 'B_VAL' }`:

| Expression | JavaScript | 0.4.0 |
| ---------- | ---------- | ----- |
| `(({a, ...r}) => r.a)(src)` | `undefined` | **`'A_VAL'`** |
| `(({a, ...r}) => r.b)(src)` | `'B_VAL'` | `'B_VAL'` |

Array rest was correct — `evaluatePatterns` slices, so `[p, ...t]` never saw this. Both routes,
same as [A11](#a11).

**The one shape in this family whose wrong answer was a real value.** Every other row of A11 and
[A14](#a14) returned `undefined`, which a consumer notices. This returned the source's own property,
so an expression reading `r.a` worked and kept working, and nothing would have surfaced it. That is
why it carries the migration note's only "you may have been relying on this" line.

*Recorded*: found while measuring [A11](#a11) against the built bundle, 2026-09-16 — not by reading
the function, which had been read several times.
*Verified*: fixed by excluding the keys taken by sibling properties, **by their source name** rather
than their binding name, so `{ a: x, ...r }` removes `a`. Covered by `pattern.destructuring.spec.ts`.

<a id="a14"></a>
## A14 — A computed key in an object pattern is not evaluated

**Package** core · **Kind** fix · **Status** **Retired — fixed, `eval-core` 0.5.0, 2026-09-17.**
Opened and closed in the same change

`{ [keyName]: q }` parses with `Property.key` an **`Identifier`** and `computed: true`. The key
branch tested `key.type === 'Identifier'` before it tested `computed`, so it took the identifier's
**spelling** and read `src.keyName` where JavaScript reads `src[keyName]`.

**Hidden the same way [A11](#a11) was hidden by shorthand.** The literal computed form
`{ ["a"]: q }` takes the `Literal` branch, and a literal's value *is* the key — so the wrong branch
produced the right answer, and the only form that exposes it is a computed key that is not a
literal.

*Recorded*: 2026-09-17. **Found by a spec written for [A11](#a11)**, not by inspection: the
computed-key case used a decoy context where `keyName` resolved to `'a'` in the enclosing scope and
to `'DECOY'` on the source, so each way of getting it wrong produced a different value. A fixture
without the decoy passes over this defect, and the first version of that spec — asserting only
`{ ["a"]: q }` — did exactly that.
*Verified*: `computed` is tested first; the key is walked through `callback`, which runs **before**
the source property is read and with no scope pushed, so it resolves in the enclosing scope as
JavaScript does. Both arms covered in `pattern.destructuring.spec.ts`.

<a id="a3"></a>
## A3 — `import-expression.ts` has a dead `afterVisitor`

**Package** core · **Kind** fix (cosmetic) · **Status** **Retired — fixed 2026-09-26**;
released 2026-09-30 in `eval-core` 0.6.1, tagged 587ebf1

`importExpressionVisitor` called it after an unconditional throw
([`import-expression.ts:12`](../modules/eval-core/src/lib/internal/visitors/import-expression.ts#L12)),
so the line could never run. Nothing broke.

*Recorded*: [`side-effects/step-3-summary.md` § 5.1](side-effects/step-3-summary.md).
*Verified*: source read, 2026-09-06.

*Fixed* 2026-09-26: the line deleted, and its `afterVisitor` import with it, which lint then
reported unused. Nothing else in the visitor changed. **The published artifact does change**: the
built `fesm2022` bundle, compared against a build of the parent commit, differs by exactly that
one line (and its source map with it); the `.d.ts` is byte-identical. Test counts unchanged.

<a id="a4"></a>
## A4 — `EvalContext.getKey` cannot case-correct a namespace, and does not resolve through the same chain as `get`

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-01**, with [A10](#a10) as
one defect; released 2026-10-02 in `eval-core` 0.8.0, tagged c56f987. Was Open, Covered

Two related gaps in one method
([`eval-context.ts`](../modules/eval-core/src/lib/internal/classes/eval/eval-context.ts), lines
283–309 at 0.7.0), both surfaced by Phase 1 step 4's read hooks, which report `getKey`'s answer as
the key that was read.

**The namespace gap.** `getKey` searched `scopes`, then `original`, then **inside** each prior
scope's `context` — but never a scope's `namespace`. An `EvalScope` resolves its namespace in
`EvalScope.get`, which `getKey` had no counterpart for. So with a scope namespaced `dog`, the
expression `Dog.Says()` reported an uncorrected `'Dog'` for the identifier while the member hop
correctly reported `says`. **Covered** by `internal/visitors/read-hooks.spec.ts`; a fix had to
update that spec deliberately.

**The divergence from `get`.** `getKey` omitted the `lookups` loop that `get` runs, so a key
resolved by an `EvalLookup` reported nothing. And the two disagreed about absent values: `get`
treats `undefined` as "not found" and continues to prior scopes and lookups, while `getKey`
returned the first spelling it found. Under `caseInsensitive` the reported key could therefore
come from a *different source* than the value did.

**Confirmed to reach further than "a diagnostic" — Phase 3 step 2.** The `lookups` divergence
also stripped the key off a library-owned error. `assignment-expression.ts` and
`update-expression.ts` resolve their target through `getKey` **before** writing, so under
`caseInsensitive` a key that lives only in `lookups` — which is every key of a
`@zvenigora/ng-eval-signals` context — came back `undefined`, and any error raised from the
write named `'undefined'` instead of the key:

```
Cannot assign to 'undefined' in expression 'COUNT = 5': the keys of a signal context are read-only.
```

Both gaps are behavioral changes to an exported method. They matter most to dependency tracking,
which keys on what `getKey` returns. See [C3](#c3) for the question of whether
`eval-signals` should contain this locally, which was assigned to a step and never answered.

**A third divergence was found in Phase 2 step 1 and is filed as [A10](#a10), which argues it is the
same defect as this one.** If that reading holds, this entry is bigger than it looks: the fix has to
reach `getKeyValue` in `visitors/utils.ts` as well as `eval-context.ts`, and — the part that matters
for sequencing — **A10 sits in front of both gaps above**, so a fix to either that leaves A10 in
place does nothing whenever a scope is pushed, which since step 1 is every evaluation.

*Recorded*: [`side-effects/step-4-summary.md` § 5.2](side-effects/step-4-summary.md);
[`signals/phase-3-plan.md` § 3.6.4 gap 2](signals/phase-3-plan.md).
*Verified*: source read, 2026-09-06 — no `lookups` loop, no namespace check. The
`get`/`getKey` disagreement was then *measured* 2026-09-13 under [A10](#a10)'s probe, which
caught this entry's own third paragraph in the act: with `caseInsensitive` on, a
case-sensitive `Registry` original and a key spelled `A`, `get` returns `undefined` while
`getKey` returns `'a'` — the reported key coming from a different source than the value, exactly
as written here. *Re-measured* 2026-10-01 on master 955f0c9, every row reproducing: that one; a
prior scope namespaced `dog` giving `getKey('Dog')` undefined and read keys `['Dog', 'says']`; a
lookup-only key giving `get('COUNT')` 5 and `getKey('COUNT')` undefined; and a fourth, the same
defect — `getKey` searched inside every prior scope's context, `EvalScope.get` only inside a
`global` one, so a key held by a non-global scope was reported and never resolved.

*Fixed* 2026-10-01, with [A10](#a10), as the one defect A10 argued it was. `get` and `getKey` now
walk one module-private resolver in `eval-context.ts`, `resolve`, which follows `get`'s order —
pushed scopes by presence (`scopeHolding`), the original, each prior scope through `EvalScope.get`
itself, then lookups — and answers the value together with what held it. `get` reads the value;
`getKey` derives the spelling from the holder:

- a case-insensitive `Registry` — the spelling it holds; any other `Context` — the key itself,
  since `get` reads it by exact key;
- a prior scope matched on its namespace — the namespace as declared. The test is
  `matchesNamespace` in `eval-scope.ts`, which `EvalScope.get` now calls too, so it is one copy;
- a lookup — the key as written, since a lookup returns no key;
- nothing — undefined, exactly when `get` finds nothing.

It is the shape Phase 2 step 1 gave `get` / `getFromScopes` / `hasInScopes`. The resolver is a
function, not a method, so the class's `.d.ts` changes in documentation only. **The entry's
prediction about `getKeyValue` did not hold**: `getKey` no longer calls `getContextKey`, so neither
it nor `getKeyValue` needed to change, and neither did. `getKey`'s callers are `identifier.ts`
(`emitRead`, which falls back to the source name), `member-expression.ts` (`evaluateMember`'s
context branch), and `assignment-expression.ts` / `update-expression.ts` (identifier targets) — the
last three only under `caseInsensitive`. `getContextKey` (public, `classes/common`) is left with no
caller in the library; `getKeyValue`'s other caller, `getValueIgnoreCase`, is untouched.

What changes, all of it in the `eval-core` 0.8.0 CHANGELOG: a namespace read reports the namespace's
declared spelling (`read-hooks.spec.ts`'s covered case, `'Dog'` → `'dog'`, updated deliberately); an
unbound name gets no key; a lookup-resolved key comes back as written, so the signal-context write
error names `'COUNT'` (`eval-signals`' `signal-context.spec.ts` case that pinned `'undefined'` is
rewritten); a key inside a non-global prior scope is no longer reported. And one that follows
rather than being designed: `member-expression.ts` reads a member of the context itself as
`get(getKey(key))`, so `This.COUNT` on a lookup-only key and `This.Dog` on a namespace now resolve —
both were `undefined`, measured with the old `getKey` body restored.

Specs: `eval-context.get-key.spec.ts`, 17 cases — each measured row as it should be, the two
`This.` reads, and an invariant over a grid of 144 contexts (case-sensitive or not; a plain,
case-sensitive `Registry` or case-insensitive `Registry` original; no scope, a plain scope as an
arrow pushes it, or one pushed with the walk's options; no prior scope, a global, a namespaced, or a
global namespaced one; with and without a lookup) × 20 keys: `getKey(k)` is undefined iff `get`
finds nothing (`get(k) !== undefined || hasInScopes(k)`), and what it answers `get` resolves to the
same value. Plus one `read-hooks.spec.ts` case, an unbound name reporting its source spelling.
`eval-core` 1110 → 1128.

**Probes**, each reverted, against 1126 (before the two `This.` cases): the old scopes step
restored ahead of the resolver — 3 failed, both A10 rows and the grid. `getKey`'s own original and
prior-scope loops restored in place of the resolver's — 9 failed: the three absent-value rows, both
namespace rows, the non-global row, the grid, and both `read-hooks.spec.ts` namespace cases. The
lookups step dropped (a lookup answering undefined) — 3 failed, the absent-value row a lookup
resolves, the lookup row and the grid, and `eval-signals` 1 failed / 131, the write-error case.
Rerun on this file once the `This.` cases were added: the lookups probe fails `This.COUNT` as well
(4 / 17), and losing the prior-scope answers fails `This.Dog` (5 / 17).
`internal/performance.spec.ts` green throughout.

<a id="a10"></a>
## A10 — `getKey`'s scopes step reports **every** key as present against a plain-object scope

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-01**, with [A4](#a4);
released 2026-10-02 in `eval-core` 0.8.0, tagged c56f987. Was Open — latent, not live

**The shape — the sibling of the defect Phase 2 step 1 fixed, one method over.** Step 1 closed
`EvalContext.get`'s scopes step reading a plain record by *value*, which walked the prototype chain
and let an empty scope answer for `toString` and `constructor`. `getKey` had the matching fault and
did not get the matching fix: its scopes step called `getContextKey`, which for a plain object calls
[`getKeyValue`](../modules/eval-core/src/lib/internal/visitors/utils.ts), and `getKeyValue` under
`caseInsensitive: false` returns `[key, obj[key]]` **without asking whether the object holds the
key at all**. Any name matched. Since step 1 a scope is pushed on every evaluation, so the first
step of `getKey`'s resolution order answered for everything, always.

*Measured* 2026-09-13 against the built package, a plain-object scope pushed on an `EvalContext`
whose original is a `Registry` holding `a`:

| key | `get` | `getKey` |
| --- | ----- | -------- |
| `zzz-never-bound` | `undefined` | **`'zzz-never-bound'`** |
| `toString` | `undefined` | **`'toString'`** |
| `a` | `'A'` | `'a'` |
| *control, no scope pushed* | `undefined` | `undefined` |

The control is what shows the scopes step is the culprit rather than a later one.

**Why it was harmless, and this half was not a footnote.** Nothing resolved and nothing leaked:

- With `caseInsensitive: false` there is no correction to get wrong. `getKey` returned the key **as
  written**, which is the same string every later step would have returned for that input, so no
  consumer read a spelling it would not otherwise have read.
- Under `caseInsensitive` the case could not arise. `fromContext` copies a plain record into a
  `Registry` when the flag is set, and a `Registry` is Map-backed and answers `undefined` for an
  unbound name — measured in the same probe. So the shape existed only on the path where it cost
  nothing.

So this was **not** the security-shaped defect its sibling was.

**What would make it bite**, and why it was to be fixed *with* [A4](#a4): it sat **in front of**
every step a fix to A4 would add. **A fix to A4 that left this in place would have silently done
nothing**, and would have passed a suite that tested it with no scope pushed.

**One defect or two: one.** `getKey` was a parallel re-implementation of `get`'s resolution order
rather than a derivation of it, so every change to `get` widened the gap without anyone touching
`getKey`. The repair is one chain answering two questions, the shape `get` / `getFromScopes` /
`hasInScopes` were given in step 1. It was filed under its own ID so that the "harmless today"
finding had somewhere to live.

*Recorded*: Phase 2 step 1, from the review of the `get` fix.
*Verified*: **measured**, 2026-09-13, on `dist/modules/eval-core` — table above; re-measured
2026-10-01 on master 955f0c9.

*Fixed* 2026-10-01 in [A4](#a4)'s commit; the fix, specs and probes are recorded there. This
entry's own rows are two cases of `eval-context.get-key.spec.ts` (`zzz` and `toString` answer
nothing with a plain scope pushed), and the old scopes step restored ahead of the resolver fails
them and the grid, 3 / 1126.

<a id="a5"></a>
## A5 — Every service-layer entry point discards the error it caught

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-09-30**; released
2026-10-01 in `eval-core` 0.7.0, tagged 724d831

Each caught and raised a new `Error` built from `error.message` alone. That replaced the thrown
object: its **type**, its `cause`, its stack and any property it carried were gone, and the caller
received a bare `Error` whose only surviving information was the message string.

**Twelve sites across four services.** The roadmap entry this replaced named six methods in two
services; that was an undercount, corrected on 2026-09-06 by grepping across `modules/`:

| Service | Method | Named in the old entry? |
| ------- | ------ | ----------------------- |
| `EvalService` | `simpleEval` | yes |
| `EvalService` | `eval` | yes |
| `EvalService` | `simpleEvalAsync` | **no** |
| `EvalService` | `evalAsync` | **no** |
| `CompilerService` | `compile` | **no** |
| `CompilerService` | `simpleCall` | yes |
| `CompilerService` | `call` | yes |
| `CompilerService` | `compileAsync` | **no** |
| `CompilerService` | `simpleCallAsync` | yes |
| `CompilerService` | `callAsync` | yes |
| `DiscoveryService` | `extract` | **no — service not mentioned** |
| `ParserService` | `parse` | **no — service not mentioned** |

It included the **parser**, so a syntax error lost its type and position properties the same way
an evaluation error did. `evaluate` / `evaluateAsync` never did this, so the loss was entirely in
the service wrappers. Rethrowing the original, or wrapping it with `cause` set, were the
candidates.

Phase 3 routed around it: `createEvalSignal` calls the free `call(fn, state)` so
`SignalContextWriteError` survives to the factory
([`signals/phase-3-plan.md` § 3.6.3](signals/phase-3-plan.md)). That routing did **not** save
[A6](#a6), and it stays, since the downstream peer ranges still admit the versions with the defect.

*Recorded*: [`signals/phase-3-plan.md` § 3.6.3](signals/phase-3-plan.md).
*Verified*: grep + source read, 2026-09-06.

*Fixed* 2026-09-30, by decision: **rethrow the original**. The twelve `try`/`catch` blocks are
deleted rather than reduced to `catch (error) { throw error; }`, which ESLint's
`no-useless-catch` rejects and which is the same thing. Three of the sites also replaced a thrown
non-`Error` with a fixed message (`'call'`, `'error in compile'`, `'error in callAsync'`); that
value now propagates as thrown too. Grep afterwards: no rebuild from `error.message` in
`actual/services/`.

Two facts the table did not show. `simpleEvalAsync` and `evalAsync` only ever caught a **parse**
error: their walk runs inside the `async` `evaluateAsync`, whose rejection never passes through the
service's `catch`. And that parse error is thrown synchronously, not rejected — unchanged.

Specs: `services.error-identity.spec.ts`, one case per site, twelve. A walk error is thrown from an
accessor on the context, so no call frame — and so no [A6](#a6) — stands between it and the
service; it must arrive as the same object, of its class, with its `cause` and an extra property.
A parse error must arrive as acorn's `SyntaxError` with `pos`. **Probes**, against 1100:
`CompilerService.call`'s wrapper restored — 1 failed, that case alone; `ParserService.parse`
wrapping with `cause` set, the rejected alternative — 6 failed, every parse-error case, since all
six reach the parser.

`eval-signals`' comment on why it uses the free `call` is put in the past tense.

*Coverage gap closed in [A6](#a6)'s commit*: the non-`Error` half was unpinned. A case for
`CompilerService.simpleCall` with a thrown plain object was added there, since it is reached
through a call; restoring only that site's `'call'` replacement fails it alone, 1 / 1102.

<a id="a6"></a>
## A6 — `safeCall` destroys the class of any error thrown *through* a call

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-09-30**; released
2026-10-01 in `eval-core` 0.7.0, tagged 724d831

[A5](#a5) one layer down, and on a path no caller can route around. `safeCall` caught whatever
the callee threw and re-raised a new `Error` with the message prefixed `Function call error: `
([`call-expression.ts`](../modules/eval-core/src/lib/internal/visitors/call-expression.ts)),
so an error crossing a call frame arrived as a bare `Error` carrying only a decorated message.
Same consequences as [A5](#a5)'s — but calling the free `call(fn, state)` did not help, because
this wrapper is inside the walk itself.

**Surfaced by Phase 6 step 3, which is where it stopped being abstract.** `applyErrorPolicy`
([`error-policy.ts`](../modules/eval-forms/src/lib/error-policy.ts)) guarantees that
`SignalContextWriteError` is re-thrown rather than routed through the consumer's error policy.
That guarantee held for a top-level assignment and **failed for an assignment nested inside a
call**: `[1].map(x => (country = "CA"))` reached `applyErrorPolicy` as a plain `Error`, failed
the `instanceof`, and was policy-routed to `undefined`. **No** custom error type survived a call
frame anywhere in the evaluator.

*Recorded*: [`forms/phase-6-plan.md` § 3.4](forms/phase-6-plan.md);
[`forms/phase-6-step-3-summary.md`](forms/phase-6-step-3-summary.md); `eval-forms`' README.
*Verified*: source read, 2026-09-06.

*Fixed* 2026-09-30, by decision: **rethrow the original**. The `try`/`catch` around the
`apply` is deleted; the security checks before it are unchanged. **A deliberate behaviour change
to a pinned spec**: `eval.service.call-security.spec.ts`'s "should handle function that throws
error" matched `/Function call error: Test error/` and now asserts the callee's own error by
identity. The message loses the prefix.

**The same fix is applied to `new`**: `new-expression.ts`'s `safeNew` rethrows what the
constructor threw instead of prefixing it `Constructor error: `. Spec: "should keep the class of a
custom error thrown by a constructor"; with the wrapper restored, it alone fails, 1 / 1110 on the
final tree. No spec pinned that prefix.

Specs: in `eval-core`, the rewritten case and "should keep the class of a custom error thrown
through a native call", `[1].map(x => fail(x))`, two call frames. In `eval-forms`, the case this
entry describes, in `evaluate-rule.spec.ts`: the nested assignment now reaches
`applyErrorPolicy` as `SignalContextWriteError` and is rethrown. **The `/signals` README case
pinned the old boundary** ("should route an assignment nested inside a call through `onError`
instead") and is rewritten to the new behaviour, not deleted; the README passage it covered now
says the guarantee holds through a call with `eval-core` 0.7.0 or later. Prose only, so F13's
block counts are unchanged. The root README's note quoting the prefix is put in the past tense.

**Probe** — the wrapping restored: `eval-core` 2 failed / 1101 (both new-or-rewritten cases),
`eval-forms` 2 failed / 267 (the new case and the rewritten README case), `eval-signals` 0 / 131.

<a id="a7"></a>
## A7 — `EvalScopeOptions.thisArg` is documented and never applied

**Package** core · **Kind** decision, then fix · **Status** **Retired — decided and fixed
2026-09-30**; released 2026-10-01 in `eval-core` 0.7.0, tagged 724d831. **Rewritten 2026-09-29** from
"`EvalContext.getThis` reads the wrong object in its `priorScopes` loop", when the fix planned for
`eval-core` 0.6.1 was measured and did not hold

**What it was.** `EvalScopeOptions.thisArg` was declared in
[`eval-scope.ts`](../modules/eval-core/src/lib/internal/classes/eval/eval-scope.ts) and advertised
in the package README's Scopes section, and nothing in `eval-core`'s source read it. So a scope's
`thisArg` never became a call's receiver on any path.

**The documented path could not show it.** `ns.fn()` resolves `ns` through `EvalScope.get`, which
returns `scope.context` on a namespace match. The member hop `.fn` then reads a plain object, so
the call's receiver was the scope's own object, whatever `thisArg` said. Every case in the suite
set `thisArg` to that same object, so none could tell the difference. *Probed 2026-09-29*: the
README case with `thisArg` set to `{ name: 'Other' }` stayed green.

**`getThis`'s `priorScopes` loop was dead.** `getThis` is reached only for `this.fn()`, from the
member visitor's context branch
([`member-expression.ts`](../modules/eval-core/src/lib/internal/visitors/member-expression.ts)).
The loop tested `_original` rather than the scope, so it could match only a key the block before it
had already returned for. The one-word repair, `getContextValue(scope, key)`, fails to compile
(TS2345: an `EvalScope` is not a `Context`); the two-line repair, `scope.get(key)` returning
`scope.options.thisArg`, builds and is green, but reaches only `this.fn()` — the documented
`ns.fn()` never reaches `getThis`.

**The `lookups` loop returned the lookup function itself**, so `this.fn()` for a lookup-resolved
key ran with the resolver as `this`, and `eval-signals`' `signal-context.spec.ts` pinned it.

*Recorded*: this entry, rewritten from a failed fix for `eval-core` 0.6.1; originally
[`signals/phase-3-plan.md`](signals/phase-3-plan.md), Phase 3 step 2.
*Verified*: the one-word fix built 2026-09-29 (TS2345); the two-line fix run against `eval-core`'s
suite, 1078 green; the README case probed with a foreign `thisArg`, green.

*Decided and fixed* 2026-09-30: **`thisArg` is the receiver for methods reached through a scope**,
and a bare namespace still evaluates to the scope's object. Both hold, so no option needed
choosing between them. Three changes:

- **`ns.fn()`** — `call-expression.ts`'s `scopeReceiver` maps a call's receiver to a prior scope's
  `thisArg` when the receiver **is** that scope's object, by identity; the first scope holding the
  object answers. It is done at the call and nowhere earlier, because `evaluateMember`'s first slot
  is also the target of `ns.x = v`, and a write belongs on the scope's object. One length check
  per member call when no prior scope is registered.
- **`this.fn()`** — `getThis`'s prior-scope loop asks `scope.get(key)` and returns that scope's
  `thisArg`, undefined when it sets none, so the member visitor's fallback applies as before.
- **Lookups** — the loop is deleted: a lookup is a resolver, not an object holding the key, so
  `getThis` answers nothing and `this.fn()` receives the fallback, the context.

Not changed: a bare `fn()` still receives the context, and the member visitor's `EvalScope`
branch — an `EvalScope` *instance* used as a value — still passes the instance.

Specs: `eval.service.scope-this.spec.ts`, seven cases — (a) `cat.whoAmI()` with a foreign
`thisArg` → it; (b) unset → the scope's object; (c) `this.fn()` through a global scope → `thisArg`;
(d) `cat` → the scope's object, and `cat === self` holds; (e) `this.fn()` through a lookup → the
context, not the lookup; and two guards, `cat.name` reads and `cat.label = "x"` writes the scope's
object, not `thisArg`. The README's Scopes example now uses `thisArg: { name: 'Mister Whiskers' }`
and prints `'Mister Whiskers says meow 3 times'`, and its caveat is gone. `eval-signals`'
`signal-context.spec.ts` case that pinned the lookup receiver is rewritten to the new one: no
receiver from `getThis`, and `this.probe()` receives the context.

**Probes**, against 1109: `thisArg` ignored on both paths — 3 failed, (a), (c) and the README
case; the rejected alternative, `EvalScope.get` returning `thisArg` for the namespace — 5 failed,
(d), both guards, (a) and the README case; the lookups loop restored — 1 failed, (e), and
`eval-signals` 1 failed / 131, the rewritten case.

<a id="a8"></a>
## A8 — `EvalService._activeStates` grows unboundedly

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-09-25, released 2026-09-26**, both
halves; `eval-core` 0.6.0, tagged f26f987, under `CHANGELOG.md`'s `[eval-core 0.6.0]`

**This entry is why this file exists.** See [R4](#r4) for the cross-references that hid it.

**Fixed in two steps.**

- **Step 1** ([`docs/a8/plan.md`](a8/plan.md), 2026-09-24) made `simpleEval` and
  `simpleEvalAsync` remove their state from the set when the call returned. That included a walk
  that throws and a promise that rejects.
- **Step 2** ([`docs/a8/step-2-plan.md`](a8/step-2-plan.md), 2026-09-25) deleted the set.
  `EvalService` now keeps no state and no context. `ngOnDestroy` marks the service destroyed and
  drains nothing. Who owns a state that `createState` hands back was an ownership decision, taken
  in [`docs/a8/step-2-decision.md`](a8/step-2-decision.md). It compared three options: the caller
  owns the state, weak tracking, and an explicit release. It chose the first.

**Step 2 withdrew a published promise.** From 0.3.0 to 0.5.0, destroy cleared the hook
registries of the states `createState` built, including the caller's `options.hooks`. Withdrawing
it reverses [A21](#a21)'s decision to keep the clear. It also removes the drain that
[A17](#a17) reordered and the `catch` that [B3](#b3) silenced.

**Coverage.** Step 1's cases 1.1–1.5, 1.7 and 1.8 and step 2's 2.1–2.9 cover it, in
`eval.service.memory-leaks.spec.ts` and `eval-signal.memory.spec.ts`. Every wrong implementation
each plan names was run against every case, and the results were read case by case. The tables
are in `plan.md` § 2.5 and `step-2-plan.md` § 6. Step 2's 2.10 pins the destroyed flag, not
retention. It was added after that run, from the code-reviewer's finding, and was probed against
P5 alone.

*The rest of this entry is the defect as recorded, with the notes each step added.*

Step 1 carried [A17](#a17) and [B3](#b3)'s `ngOnDestroy` site too, as this entry asked. It also
narrowed one published sentence. Destroy clears an adopted hook registry only for states that
`createState` handed back, because it no longer reaches a `simpleEval` state. That is a trade
with a small cost. A hook that stores `event.state` where only the hook can reach it now keeps
that state for as long as the caller keeps the registry, and no longer only until destroy. The
plan's § 2.2 weighs it. *Step 2 declined weak tracking, which could have reopened this. It
extended the same trade to `createState` states instead, so destroy clears no registry at all.*

`EvalService.createState` adds every state it builds to a strong `Set` (`eval.service.ts:45`),
and nothing removes an entry except `simpleEval`'s and `simpleEvalAsync`'s own. The set is
drained only in `ngOnDestroy` (`:53`). *(Both lines as of `10dd98f`. Step 2 deleted both, so
they are no longer linked.)* `EvalService` is `providedIn: 'root'`, so that is application
teardown.

*(Until step 1. Then true of every `createState` state the caller dropped, until step 2.)* Every `simpleEval` /
`simpleEvalAsync` call therefore retains its `EvalState` — and with it the
AST, the value stack, the trace and anything a hook closure captured — for the life of the
application. The cost grows with uptime and with call volume, which is the profile of a
long-running form or dashboard: exactly this repository's stated audience.

**"The trace" became a much larger term in Phase 2 step 5, and [A12](#a12)'s fix shrank it
again.** It used to be bounded by the expression's node count; with `for` loops registered, one
retained state could hold hundreds of thousands of trace items. **As of A12's fix — released 2026-09-26,
`eval-core` 0.6.0 — it is bounded by `maxTraceItems`, default 10,000**, so a
retained state holds ~0.5 MB of trace rather than ~34 MB, and `EvalService.ngOnDestroy` now
clears it *(until step 2, which removed that drain with the set)*. The two entries still compound, just by two orders of magnitude less: A12 is how much
one state can hold, A8 is why it is never released. **A8 is unchanged by that fix** — the `Set`
still grows, every `simpleEval` still retains its state *(until step 1; `createState`'s did
until step 2)*, and the trace is only one of the things a retained state keeps.

**It compounds two other entries.** [`phase-1-plan.md:1095`](side-effects/phase-1-plan.md)
records that because the `Set` is strong, frames abandoned on the open-node stack keep their AST
nodes alive "for the life of the service, which is exactly the retention `ngOnDestroy` is called
to prevent". And a leaked scope from [A9](#a9) sits on a context those retained states reference.

**Covered, in a way a fix must plan for.** *(As found by step 1, 2026-09-24: the first spec was
replaced. The second went red only in its `simpleEval` cases, and its control stayed green
because it goes through `createState`. The third went red at its count and was re-driven through
`createState`, which is what its comment always described, so it stays at 5. The control and
that count were step 2's red specs. The plan's § 1.3 has each. Step 2 deleted the first and
replaced the second, as the notes below say.)* Three specs read the private
field:

- `eval.service.memory-leaks.spec.ts:84-90` *(as of `c0c385b`; replaced by step 1, so no longer
  linked)* asserts the set is non-empty before `ngOnDestroy` and empty after — so it pins the current
  behaviour in both directions. *Step 1:* it fed the set through `simpleEval`, went red at its
  first assertion, and was replaced by the plan's criterion 1.6, which asserts the reverse.
- The same file's `contexts passed in are not retained (A20)` block *(added 2026-09-24 by
  [A20](#a20)'s fix)*. Its `collect` helper clears the set by hand before forcing a GC, and its
  control case, "should still retain the context through A8's state set", asserts that a
  context **is** still retained when the set is left alone. A fix turns the control red. It is
  deleted then, together with the clear in `collect`. *Step 1:* its two `simpleEval` cases now
  run with the set intact. The control goes through `createState`, stayed green, and (`:288`) is
  step 2's to turn red. `collect` keeps its clear for the two `createState` cases. *Step 2:* the
  control and the clear were deleted, as planned. Every case now runs on the service as it is,
  and a positive control (2.3), a context whose state the test holds, replaced the old one.
- `eval-signal.memory.spec.ts:80-114` uses it as a **contrast probe** in a different library: it
  is the reason `createEvalSignal` builds its states through `CompilerService` instead. A fix turns
  that spec red at one named line, and the comment above it says so. *Step 1:* it drove
  `simpleEval` and went to `0`. Its comment said `createState`, so it now drives `createState`,
  and it stays at `5` until step 2 (`:113`). That count is a symptom. The behaviour it guards is
  the `0` above it. *Step 2:* with no field to read, the case was replaced by a behavioural one
  (2.9). Each recompute's state is caught as a `WeakRef`, and all five must be collected except
  one the test holds. It is not a spy on `EvalService.createState`, which would pin a choice whose
  reason had gone. *(Line numbers here are as of `10dd98f`, and are no longer linked.)*

So a fix is not one file. It is: drain the set at the end of each evaluation (or make it weak),
update the `eval-core` specs that pin non-drainage, and update the `eval-signals` contrast probe
whose whole point is that the two paths differ.

**A8 now also holds every context passed in.** *(Added 2026-09-24, by [A20](#a20)'s fix.)* A
state holds its context, so each context passed to `createState`, `simpleEval` or
`simpleEvalAsync` stays reachable through the state in this set until destroy. `_activeContexts`
held the same objects for the same lifetime, which is why deleting it changed nothing a consumer
can observe, except for a `caseInsensitive` context, where the state holds a copy. **So this fix is the one that makes contexts collectable, and its `CHANGELOG.md`
entry should say so.** A20's control case observes that retention. The `eval-signals`
documented pattern, `simpleEval(expr, createSignalContext(...))`, is the case worth naming:
each signal context passed that way is kept, with the signal sources its lookup closure reads.
*Step 1 released every context passed to `simpleEval` and `simpleEvalAsync`, that pattern's
included, and its `CHANGELOG.md` entry says so. Step 2 released every context passed to
`createState`, once the caller drops the state.*

**The step that fixes this carries [B3](#b3) and [A17](#a17) too.** *(Step 1 carried both.)* All three are in
`ngOnDestroy`, and B3 already asks to be revisited with A8. **[A20](#a20) and [A21](#a21) are the
same method's siblings**, filed 2026-09-23. Both are fixed, and neither needed this fix. A21 was
fixed in `c86b586`. A20 deleted `_activeContexts` ([`docs/a20/plan.md`](a20/plan.md)). *(Corrected
2026-09-24, twice. It first said "A20 should ride with this fix". Then it said A20's fix stood
alone. The code change does stand alone, but the benefit depends on this fix: before A20's fix,
the second set would have kept every context alive even after this set was fixed.)*

*Recorded*: originated [`side-effects/phase-1-plan.md:1095`](side-effects/phase-1-plan.md) and
[`side-effects/step-2-summary.md` § 4.2](side-effects/step-2-summary.md); stated as its own item
in [`signals/step-4-summary.md` § 5.2](signals/step-4-summary.md); carried forward in all six
`docs/forms/step-*-summary.md` § 5.3 tails.
*Verified*: source read, 2026-09-06. Step 1: red first and probed, 2026-09-24
([`docs/a8/plan.md`](a8/plan.md) § 2.5). Step 2: red first and probed, 2026-09-25
([`docs/a8/step-2-plan.md`](a8/step-2-plan.md) § 6).

<a id="a9"></a>
## A9 — The arrow-scope leak's root cause: no `try`/`finally` at either push site

**Package** core · **Kind** fix · **Status** **Retired — fixed** — Phase 2 step 0, 2026-09-11; released in
`eval-core` 0.4.0

**Fixed.** Both sites now push, then open a `try` whose `finally` pops. The rest of this entry is
the record of what the defect was and why it took five phases to get a home; it is no longer
work. What the fix closes and what it does not:

- The **escaped-closure residual** below is closed. It was the part no downstream containment
  could reach, because the arrow's push happens when the closure is *called*, which may be after
  any recompute boundary has run its own `finally`. A pop that travels with the push does not
  care when the call happens.
- The two downstream containments — `eval-signals`' snapshot-and-restore around each recompute,
  `eval-forms`' `evaluateRule` choke point — are **redundant but not removable**, and step 0 did
  not touch them. Both unwind with `while (scopes.length > depth) { pop() }`, so with the leak
  closed the loop body simply never runs: no double-pop, no new failure mode. They stay because
  both packages declare `"@zvenigora/ng-eval-core": "^0.3.0"`, a range that still admits the
  **leaking** 0.3.0 — so a consumer on `eval-signals` 0.1.0 + `eval-core` 0.3.0 is a supported
  installation that the guard is still load-bearing for. Removal is gated on raising both peer
  ranges, which is a breaking release of two packages. They also remain the downstream backstop
  for the three push sites Phase 2 still adds.
- **Step 0 left the branch red, on purpose; step 0b closed it.** Two pre-existing downstream specs
  pinned the leak as known behaviour and failed because it is fixed — `eval-signals`'
  `signal-context.spec.ts:248` and `eval-forms`' `field-schema.spec.ts:347`. Editing either from a
  step scoped to `eval-core` is what § 2 forbids, so the handling was
  [`statements/phase-2-plan.md`](statements/phase-2-plan.md) **step 0b**, which also covered three
  containment specs that had gone vacuous and four downstream comments that had gone false. The
  second of those mattered most: those specs are the downstream detector for a missing `finally`
  at the push sites steps 1, 2 and 5 add. **Done, 2026-09-12** — all three restored, and all
  three driven now through `EvalContext.push` / `pop` rather than through the fixed defect,
  since a public push on a published class is the one route no visitor fix can close. The red
  sets, named rather than counted, from whole-suite runs:
  - `evaluate-rule.ts`'s unwind loop removed → **exactly 2**: `evaluateRule` *should unwind a
    stranded scope to the caller's depth mark, not to zero* and *should resolve its own source
    key when the same rule is invoked again after a strand*.
  - the same loop changed to drain to zero rather than to the mark → **exactly 1**: the
    depth-mark case. This is what makes the caller-pushed `marker` scope load-bearing rather
    than decorative.
  - `eval-signal.ts`'s unwind loop removed → **exactly 1**: *should contain a scope stranded
    through the published push to the recompute that made it*.
  - step 0's own `finally` reverted in `arrow-function-expression.ts` → **exactly 2**, both in
    `signal-context.spec.ts`, and **zero** in `eval-forms` — which is the measurement behind
    the escaped-closure note below.
- **What step 0b found about `field-schema.spec.ts` § 3.4.1** — recorded because the plan
  anticipated the opposite outcome and reserved a backlog entry for it. That block asserted
  "one `EvalContext` per field" *through* the leak, and with the leak gone its surviving case
  passed under a single shared context (measured, by hoisting `createFieldContext` out of
  `bindFieldProperties`' loop). The property is **not** ungated: a replacement observable was
  found that needs no defect at all. An arrow's parameter scope is on its field's context
  *legitimately* for the duration of the body, so a form control whose value is a function,
  called as that body, opens a window in which another field can be read — it resolves against
  the shared scope or not, and that is the discrimination. The case carries a positive control
  (the same window read through the *owning* field, which must see the pushed binding) so that
  a run in which no scope was pushed cannot pass it silently.
- **The escaped-closure claim is now gated, and was briefly not.** This entry, the plan and two
  containment docblocks all assert the escaped-closure residual is closed. Step 0b's review found
  nothing asserting it: `arrow-function-expression.spec.ts` drives the arrow as an IIFE *inside*
  the walk in all its cases, and the one place in the repository that stored an escaped closure,
  called it after the walk returned and made it throw was `field-schema.spec.ts`'s leak case —
  retired earlier in 0b because the leak it observed was gone. `signal-context.spec.ts` gained a
  case for it (*should contain the scope of an arrow that escapes the walk and throws when
  called*), confirmed red when step 0's `finally` is reverted. Worth keeping as a pattern: the
  step that *removes* the last observation of a path is the step most likely to be the one
  newly asserting something about it.
- **Two stale comments left outside 0b's closed file list**, recorded here rather than edited,
  because the list is what § 2's exception is scoped to and widening it from inside the step is
  the condition the plan calls stop-and-replan. Both are present-tense claims that step 0
  falsified, of exactly the class 0b was convened to remove, and nothing in `run-many` flags
  either:
  - `modules/eval-signals/README.md` § "The arrow-scope guard covers `createEvalSignal`, not a
    raw context" — all three of its clauses are now false, and the third ("an arrow function
    that escapes the walk and throws when you call it later" still leaks) is contradicted by a
    comment 0b itself wrote in `eval-signal.ts`. This is **published prose in a shipped
    package**, so it is the most visible of the family. `readme-examples.spec.ts` does not
    reach it: that gate runs snippets, it does not check what surrounding prose asserts.
  - `modules/eval-forms/src/lib/field-context.ts` — motivates one-context-per-field with "an
    arrow function's leaked scope, say". Hedged rather than false, but its `/reactive` twin in
    `field-schema.ts` was rewritten in 0b to drop that framing, so the shared core and the
    adapter now explain the same decision differently.

  Also noted and not acted on: `.claude/agents/code-reviewer.md` carries
  `pattern.ts:110-113` for the scope push, which step 0 moved. Repository tooling, not a
  library, and outside every list this phase has.
- It is a **behavioural change to a published path**, carried by Phase 2's `0.4.0` bump: on a
  reused `EvalContext`, a throwing arrow body used to leave a scope that shadowed a source key of
  the same name for the life of that context, and no longer does.

**Where the detectors are.** `arrow-function-expression.spec.ts` (three cases, on a *reused*
`EvalContext` — a fixture building its context inline cannot observe this) and `pattern.spec.ts`'s
`ObjectPattern` fixture. Reverting each `finally` separately was run, and the red sets are
disjoint: the arrow revert reddens the three arrow cases and no pattern case; the pattern revert
reddens the two `ObjectPattern` cases and no arrow case.

**The idiom, for the three push sites Phase 2 still adds.** The `try` opens on the line *after*
the push, never around it. Both sites write `st.context?.push(...)`, so a `try` opened one line
early pairs a `finally` pop with a push the optional chain had skipped — and, at the arrow site,
swallows a throw from `evaluatePatterns` into a pop as well. Neither failure is visible to any
suite. Recorded in [`statements/phase-2-plan.md`](statements/phase-2-plan.md) § 4 step 0.

---

The defect, as it stood:

The third stack invariant in `CLAUDE.md`: exactly one `st.context.pop()` per
`st.context.push()`, on every exit path including the ones an exception takes. Only two visitors
pushed scopes and **neither used `try`/`finally`**, so a body that threw skipped the pop:

- [`arrow-function-expression.ts:16-18` at `ef5ac2b`](https://github.com/Zvenigora/ng-eval/blob/ef5ac2b4be987577a868baf2cd48739d5d55a1be/modules/eval-core/src/lib/internal/visitors/arrow-function-expression.ts#L16-L18)
- [`pattern.ts:110-113` at `ef5ac2b`](https://github.com/Zvenigora/ng-eval/blob/ef5ac2b4be987577a868baf2cd48739d5d55a1be/modules/eval-core/src/lib/internal/visitors/pattern.ts#L110-L113)

**Why this outlives the walk.** The value stack and the open-node stack are on `EvalState`, which
`evaluate` builds per walk and discards. The scope stack is on `EvalContext`, and one
`EvalContext` can back any number of evaluations. A leaked scope therefore outlives the walk, and
every later evaluation on that context reads it first — scopes are step 1 of `EvalContext.get`'s
resolution order. Nothing drains it. One throwing arrow body permanently shadows a source key of
the same name.

**Recorded everywhere as a containment, nowhere as a defect.** This is the entry's history and
the reason it had no home:

| Where | What it says |
| ----- | ------------ |
| `CLAUDE.md` | States the invariant and both sites. Not a work item |
| [`signals/phase-3-plan.md` § 3.8.3](signals/phase-3-plan.md) | `eval-signals` snapshots `scopes.length` and pops back in a `finally` around each recompute |
| [`forms/phase-4-plan.md` § 9.1](forms/phase-4-plan.md) | Warns the `/signals` path would not inherit that containment |
| `ROADMAP.md` Phase 5 | Names it as an open question for `callAsync` |
| `ROADMAP.md` Phase 6 | Named it as the phase's one correctness precondition |

Two libraries now carry workarounds for three lines of core, and each workaround is a correct
implementation that a tidying edit can silently disable.

**Premise retired — the Phase 6 half is discharged.** Phase 6 built the choke point
(`evaluateRule`), so the `/signals` precondition is met and `ROADMAP.md`'s Phase 6 section should
not be read as pending work. What is *not* discharged is the core defect, and the containments
remain partial: the **escaped-closure residual** survives all of them. `arrow-function-expression`
pushes its parameter scope when the closure is *called*, not when it is visited, so
`createEvalSignal('x => x.foo()', ctx)` hands the consumer a function whose push — and skipped pop
— happen after the recompute's `finally` has run. That leak is permanent on the shared context
and is not containable at a recompute boundary by construction: there is no recompute in progress
when it happens.

**Fixing it in `eval-core` is the only thing that closes the residual**, and `phase-3-plan.md`
§ 3.8.3 says so in as many words while ruling it out of *that* phase's scope. Phase 2 step 0 is
that fix.

*Recorded*: `CLAUDE.md`; [`signals/phase-3-plan.md` § 3.8.3](signals/phase-3-plan.md);
[`forms/phase-4-plan.md` § 9.1](forms/phase-4-plan.md).
*Verified*: source read, 2026-09-06 — no `try` at either site. Measured on the built package,
[`statements/phase-2-plan.md` § 1.3](statements/phase-2-plan.md): `scopes.length` **1** after a
throwing arrow body, and the later read returning the shadowed `'SHADOW'` rather than `'SOURCE'`.
*Fixed*: 2026-09-11, Phase 2 step 0, with both reverts probed separately.

---

<a id="a12"></a>
## A12 — `EvalResult.trace` grows per loop iteration, so the iteration budget bounds time and not memory

**Package** core · **Kind** fix / decision · **Status** **Retired — fixed 2026-09-23, released 2026-09-26**;
`eval-core` 0.6.0, tagged f26f987, recorded under [`CHANGELOG.md`](../CHANGELOG.md)'s
`[eval-core 0.6.0]`. **Created by Phase 2 step 5**, found in its review

**Fixed.** `maxTraceItems` bounds the trace, defaulting to 10,000; `EvalResult.traceTruncated`
and `tracePushCount` report what the bound cost; `EvalResult.clearTrace()` is the only reset,
and `EvalService.ngOnDestroy` calls it. *(Until [A8](#a8)'s step 2, 2026-09-25. That step
removed the destroy drain before it shipped, because the service no longer keeps the states it
drained. `clearTrace()` is now called by nothing in the library, and a caller who wants a trace
emptied calls it.)* The rest of this entry is the record of what the defect was and what
measuring it produced.

**The measurements stand as three figures, not one, and none corrects another.** This entry's
original "roughly 45 MB" was taken **without** a forced collection and says so. A measurement
with one, 2026-09-17, gave **34.4 MB**. The same conditions gave **34.2 MB** two days later. The 45 is a different
measurement, not a wrong one; the 34.4 and the 34.2 are the same measurement on two days.

**What the fix did not close, and it is not in this entry.** Exit criterion 6 of the step that
shipped the bound could not detect its own named wrong implementation — see [A19](backlog.md#a19). That is
a defect in a criterion rather than in the trace, which is why it has its own entry.

`pushVisitorResult` appended to `st.result.trace` on **every** push, unguarded, and
`EvalResult.start()` did not reset the trace — the array is built once in the constructor and
accumulated for the life of the state.

Before Phase 2 step 5 the trace was bounded by the expression's **node count**. With
`ForStatement` registered it became bounded by **iterations × nodes**, a different order of
quantity from a fixed expression — and it is now bounded by `maxTraceItems`. Measured against
`dist/` after `build:production`, on the code that step shipped:

| source | trace items |
| ------ | ----------- |
| `for (let i = 0; i < 100000; i++) { i }`, `maxIterations: Infinity` | **700,007** |
| `for (;;) { i }`, default budget, to the throw | **300,000** |
| `for (let i = 0; i < 1000; i++) { i }` three times on one state | 7,007 → 14,014 → 21,021 |

Roughly 45 MB of heap for the first, though heap deltas measured without a forced collection are
soft; the **item counts are the firm number** and are what a fix would have to bound.

**Two things made this worth an entry rather than a shrug.** The trace **survived the throw** —
where the budget *did* stop a loop, as in the `for (;;)` row, the runaway case paid the whole
allocation and *then* raised, so the budget converted a hang into a large allocation plus an
error rather than into a cheap error. And [A8](#a8) keeps every `EvalService`-created state in a
strong `Set` for the life of the application, so under `simpleEval` that memory is retained. A8
already said a retained state keeps "the trace"; what it could not anticipate was that one
expression could put ~700 k items in one.

**`maxIterations: Infinity` was the sharp edge.** The plan's § 3.4 offers it as "a caller may
raise it, or set `Infinity` and own the consequence", and the consequence it had in mind was a
hang. With the trace unbounded the consequence was an out-of-memory instead. That is no longer
so: `maxTraceItems` bounds the trace whatever the budget does, and the option's docblock now
says that rather than the warning it used to carry.

**Not fixed in step 5, and the reason is scope rather than difficulty.** Capping or per-run
resetting `EvalTrace` changes what `EvalResult.trace` contains on an already-published path —
a versioned-release decision, and one that belongs with whoever decides what the trace is *for*
(it is the dependency-tracking channel `eval-signals` and `eval-forms` were built against). Step 5's
file list does not admit `eval-result.ts` or `visitor-result.ts`, and widening it under a
performance observation is the move this register exists to prevent.

> **Two of this entry's own reasons for deferring were measured false before the fix** (2026-09-19,
> by grepping all three packages for readers of the trace and reading both READMEs), and both are
> quoted above, so a reader working from the deferral reasoning should stop here.
>
> - **The trace is not the dependency-tracking channel.** That is `createDependencyTracker`
>   installed on `EvalHooks`, consuming `read` events. **No library code in any of the three
>   packages reads the trace** — every non-spec hit outside `eval-core` is a doc comment. The
>   deferral rested on a downstream owner who does not exist.
> - **Nothing documents accumulate-across-runs.** The root README's example is `createState` +
>   **one** `eval`, and the package README mentioned the accumulation only to call it a wart.
>   What *is* documented as per-state running totals is `nodeTimings`, a different accumulator.
>
> Neither changes the deferral's *conclusion* — step 5 was right not to widen its file list —
> but both were load-bearing in the argument for it, and they are the kind of claim a retired
> entry carries forward unchallenged.

**Options, for whoever takes it**: a cap with a documented truncation marker; a
`trace: false` option; resetting per `evaluate` in `start()` (which changes the documented
accumulate-across-runs behaviour the `createState` + repeated `eval` style relies on); or
recording loop bodies once rather than per iteration. None is obviously right, which is why this
is filed rather than guessed at.

*Found*: 2026-09-14, Phase 2 step 5 review.
*Measured*: 2026-09-14 against the built package, numbers above, re-run independently of the
review that raised it; re-measured against the built 0.5.0 bundle **2026-09-17, all three item
counts reproducing exactly** (700,007 / 300,000 / 7,007 → 14,014 → 21,021), and **2026-09-19,
the 700,007 row only**, with the heap at 34.2 MB. Attributed per date rather than to both,
because only the first run covers all three.
*Recorded*: this entry; [`eval-options.ts`](../modules/eval-core/src/lib/internal/classes/eval/eval-options.ts)'s
`maxIterations` docblock; cross-referenced from [A8](#a8).
*Fixed*: first implemented 2026-09-19 in two steps, each probed — ten wrong implementations
against the bound and five against `clearTrace()`. The probe record, with which cases went red
under each, is the header of
[`trace-bound.spec.ts`](../modules/eval-core/src/lib/internal/visitors/trace-bound.spec.ts).
Default path measured unchanged at 598 → 588 ns/walk; the 100k loop 98 → 49 ms and 34.2 →
0.6 MB. Replayed onto this line 2026-09-23 as three steps, recorded in
[`docs/trace2/`](trace2/step-1.md).

---

<a id="a16"></a>
## A16 — `EvalTraceItem.start` and `end` are declared and never set

**Package** core · **Kind** decision · **Status** **Retired — decided and documented 2026-09-24,
released 2026-09-26**; `eval-core` 0.6.0, tagged f26f987. Recorded under
[`CHANGELOG.md`](../CHANGELOG.md)'s `[eval-core 0.6.0]`. Opened
2026-09-19, deliberately not decided by the [A12](#a12) fix

**Decided 2026-09-24, by [`docs/trace-surface/plan.md`](trace-surface/plan.md): documented as
reserved.** Both fields now have JSDoc saying nothing sets them. It points at `expression` for
source text and at `EvalState.nodeTimings` for timing. Each field keeps its type. The three
options, with their costs:

- **Document as reserved** (chosen). Two docblocks that ship in the `.d.ts`, and one
  `CHANGELOG.md` line. No shape change, so no bump of its own; it rides the next release. It
  closes neither other option: filling an optional field later is additive, and dropping it later
  is the same breaking change it is today.
- **Populate.** The declaration carries no meaning to populate *with*, so a meaning has to be
  chosen first. Source offsets would add two properties to every kept item, written on the
  per-node push path that `performance.spec.ts` gates. Timestamps would add a clock read per push.
  That is the timing hook's job, and it sits behind `trackTime` for that reason. Either is a
  feature nobody has asked for.
- **Drop.** Breaking for code that assigns them, such as a consumer building `EvalTraceItem`
  literals for a test double. That needs a breaking release, and it gains nothing a reader of
  the JSDoc does not already have.

**Why Retired, when [D7](backlog.md#d7) and [A15](backlog.md#a15) stay Open.** D7 accepts a defect that stands. The
defect here was two fields that look like a timing facility and are not one, and the JSDoc is
what removes it. Nothing is left pending and there is no reopen condition to watch. That is
[F4](#f4)'s root README precedent, decided, dropped and Retired. Populating them would be a new
feature, and it would get its own entry.

[`eval-trace.ts`](../modules/eval-core/src/lib/internal/classes/eval/eval-trace.ts)'s
`EvalTraceItem` declares `start?: number` and `end?: number`. **Nothing in any of the three
packages ever assigns either** — grepped, not assumed. `EvalTrace.add` sets `type`, `value` and
optionally `expression`, and no other writer exists.

Both are optional, so nothing breaks either way: a consumer reading them gets `undefined`, which
is what the type already promises. Removing them from an exported interface **is** a breaking
change for a consumer who assigns them; keeping them costs nothing but leaves two fields that look
like a timing facility and are not one.

**Not decided by the A12 fix, and the reason is the register's own.** It is a published-surface
question with no connection to memory, and riding it along inside a bounding change is exactly
what [A12](#a12)'s own deferral paragraph declined to do with the bound itself. Whoever decides it
should decide it as a surface question: drop them in a major, populate them, or document them as
reserved.

*Recorded*: this entry; the A12 fix listed it as out of scope.
*Verified*: grepped across all three packages 2026-09-17 — `EvalTrace.add` is the only writer of
an `EvalTraceItem`, and it sets neither field. Re-grepped 2026-09-24 with the same result.
`eval-trace.ts` has one commit in its history, `c1d6c05` (2024-01-11), which declared both
fields, so `add` has never set them. `git log -G "trace\.(push|add)\(" -- modules` returns
`c1d6c05` and `e6192cd`, and both write through `add`, so no other writer has ever existed.
*Fixed*: 2026-09-24, the docblocks in `eval-trace.ts`. After `build:production` they are present
in the built `.d.ts`.

---

<a id="a17"></a>
## A17 — `EvalService.ngOnDestroy` drains under one `try`, so one throw skips the rest

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-09-24, and never
released**: [A8](#a8)'s step 2 removed the drain before it shipped, so no `CHANGELOG.md` entry
describes this fix — opened 2026-09-19, found reviewing the [A12](#a12) fix's
`clearTrace()` change

**Its subject is gone. The drain it reordered was then removed by [A8](#a8)'s step 2, on
2026-09-25, before either change shipped.** The service no longer keeps any state, so
`ngOnDestroy` has nothing to drain, and the three cases below were deleted with it. The entry
stays retired: there is no drain left to fail.

**Fixed** by [A8](#a8)'s step 1 ([`docs/a8/plan.md`](a8/plan.md) § 2.1), using the second option
below. The order is now the value stack, the hook bookkeeping, the hook registry, and then the
trace. The state's own structures go first, then the two caller-owned drains, with the one that
matters for retention ahead of the other. Three cases in `eval.service.memory-leaks.spec.ts`
freeze the trace and destroy. Two of them failed against the old order. Each probe order turned
exactly its own case red: trace before hooks, and bookkeeping left last. The third case pins the
per-state `catch`, which [B3](#b3)'s change had to keep.

*(The next paragraph describes the drain as step 1 left it. It lapsed with the drain in step
2.)* **One exposure remains, by choice.** A registry whose `clear` throws, for example a frozen one,
still skips the trace drain for that state. The two caller-owned drains cannot both come last.
The hook clear goes first because it is the one this entry says matters. A `try` per drain
would close this too. It was not chosen, because the throw can only come from the caller's own
object and costs only that object.

*The rest of this entry is the defect as recorded.*

[`eval.service.ts`](../modules/eval-core/src/lib/actual/services/eval.service.ts)'s `ngOnDestroy`
drains each state inside **one** `try`/`catch`: the value stack, then the trace, then the hook
registry, then the hook bookkeeping. *(Four since [A21](#a21)'s fix, 2026-09-23, which deleted a
fifth, the context drain, between the trace and the hook registry.)* A throw from any of them lands in the single
`catch`, which logs and moves to the next **state** — so every drain *after* the throwing one is
skipped for that state.

**The order makes it worse than it sounds.** The hook-registration drop is last but one, and the
method's own comment identifies it as the drain that matters most for retention: a registry the
caller still holds keeps every state its closures captured reachable. A throw in an earlier drain
silently costs exactly that.

**Two of the four drains call into objects the caller owns**, which is where a throw comes
from. *(Corrected twice. It first said three, counting `state.context.clear()`. The first
correction, 2026-09-23, dropped it to two on the ground that the call never runs, because
`EvalContext` has no `clear` method. That was nearly right. The call did run for a caller's
`EvalContext` subclass that declared one, and [A21](#a21)'s spec observed it. A21's fix then
deleted the call, so two stands.)* `hooks.clear()` has carried that exposure since
before the trace work — [`eval-options.ts`](../modules/eval-core/src/lib/internal/classes/eval/eval-options.ts)'s
`hooks` docblock says an adopted registry is "adopted as-is and never cloned" and that this
method empties it *(it no longer says the second, since [A8](#a8)'s step 2)*. `clearTrace()` (`eval-core` 0.6.0) is the second: `EvalResult.trace` is a
published getter handing out the live array, so a consumer who `Object.freeze`d it makes
`this._trace.length = 0` a `TypeError` under module strict mode.

**Not a defect in the change that surfaced it** — it is a property of the method, and it predates
that change. Filed here rather than in a step summary because the next person to touch
`ngOnDestroy` will look here.

**Options**: a `try` per drain; or order the drains so the caller-owned calls come last; or keep
one `try` and document that a hostile caller can skip the rest. The second is the cheapest and
does not change the method's shape — but note it has to move `hooks.clear()` too, and that is
the drain this entry calls the one that matters, so "order the caller-owned calls last" and
"protect the hook drop" are the same requirement rather than two.

*Recorded*: this entry.
*Verified*: source read 2026-09-19. Not exploited — no probe was written, and the frozen-array
route is reasoned from `trace`'s published getter rather than demonstrated. **Demonstrated
2026-09-24** by the fix's cases 3.1 and 3.2, which freeze the trace and failed against the old
order ([`docs/a8/plan.md`](a8/plan.md) § 2.5).

---

<a id="a20"></a>
## A20 — `EvalService._activeContexts` grows with every distinct `Registry` context

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-09-24, released 2026-09-26**;
`eval-core` 0.6.0, tagged f26f987, under `CHANGELOG.md`'s `[eval-core 0.6.0]` — recorded 2026-09-23, found while sizing [A8](#a8). **Rescoped 2026-09-24 by [A21](#a21)'s
fix**: wider, because every `EvalContext` enters the set too, and simpler, because the set can
now be deleted

**Fixed** by [`docs/a20/plan.md`](a20/plan.md). The field, both `add`s and the `clear()` are
deleted. The service keeps no reference of its own to a context passed in, and since [A8](#a8)'s
step 2 it keeps no state that could hold one either. Five cases in
`eval.service.memory-leaks.spec.ts` show each context kind being collected by a forced GC, and all
five went red against the old code. The instrument is a `WeakRef`, with `gc` reached through
`v8.setFlagsFromString` and `vm`, so [A19](backlog.md#a19)'s "Jest has no `global.gc`" is no obstacle for
a retention-shaped defect. A19's own conclusion is unaffected: its defect is shaped by
allocation, not retention. A19's "What Jest can do" records the technique and that distinction.

**The probes found the plan's own criterion backwards.** The draft said case 4, an
`EvalContext`, excluded "narrowing the set to `Registry` instances". Running that
implementation turned cases 1–3 red and left case 4 **green**: a set narrowed to registries
still holds registries. Case 4's real target is the opposite fix, one scoped to A20's title,
which exempts registries and keeps tracking everything else. The plan was corrected in the same
commit. **The practice is worth keeping, not the instance.** It surfaced only because every
wrong implementation was run against every case, and the result was read per case. The suite
did go red under that probe, so "the named wrong implementation makes the suite fail" would
have passed the draft. The same approach found that case 2 is not uniquely load-bearing: its
probe also turns case 4 red. This is `CLAUDE.md`'s "read **which** tests went red", applied to
the criteria and not only to the specs.

**For most contexts, the fix changes nothing a consumer can observe yet.** The plan found this,
and the entry had missed it. A state holds its context, and [A8](#a8)'s `_activeStates` holds
every state `createState` builds. The two sets filled in the same call and drained in the same
`ngOnDestroy`. So almost every context this set held was also reachable through a state, for the
same lifetime. Four of the specs therefore drop A8's references by hand, and a control case
leaves them in place and observes the retention. For these contexts, the benefit arrives with
A8's fix. Without this fix, A8's fix would have left every context that has a `type` alive. A8
records this now, and the control case is the spec its fix turns red. *(Narrowed 2026-09-24 by
A8's step 1, [`docs/a8/plan.md`](a8/plan.md). A8 was split. Its first step released
`simpleEval`'s states, so the two `simpleEval` cases here now run with A8's set intact. The
control goes through `createState`, so it stayed green, and it is A8's step 2 that turns it red.
Contexts passed to `createState` are the ones still waiting.)* *(Closed 2026-09-25 by A8's step 2,
[`docs/a8/step-2-plan.md`](a8/step-2-plan.md). That step deleted `_activeStates`, so every context
passed to `createState` is now collectable once the caller drops the state. The benefit this
paragraph waited for has arrived. **The control case is deleted**, and so is `collect`'s
hand-clear. It was replaced by a positive control, the step's 2.3: a context whose state the test
still holds is not collected. That is what shows the other cases are not vacuous, now that
nothing is held out by hand. Cases 1 and 3 run on the service as it is, as the step's 2.1 and
2.2.)*

**The exception is observable now: `caseInsensitive`.** The plan's draft missed it and the
code-reviewer found it. Under `caseInsensitive`, `fromContext` copies a plain object into a new
`Registry`, and the state holds the copy. `'type' in context` added the caller's object itself.
So a plain object or class instance with a `type`, evaluated case-insensitively, was kept by this
set alone until destroy. It is now collectable with A8 unchanged. The fifth case shows that
without holding anything out, and it is what the `CHANGELOG.md` line is for. A second exception
is contrived: a registry nested under a wrapper's `context` key, where the caller later replaces
the key.

*The rest of this entry is the defect as recorded.*

[A8](#a8)'s shape, on a different field. `EvalService.createState` adds a context to a second
strong `Set`, `_activeContexts`
([`eval.service.ts`](../modules/eval-core/src/lib/actual/services/eval.service.ts)), whenever the
context has a `type` property. `Registry` declares `type = 'Registry'`, so every `Registry` passed
to `createState`, or to `simpleEval` / `simpleEvalAsync` (which call it), is added. A plain
object nested under a `context` key is added too, if it has a `type`. Nothing removes an entry
before `ngOnDestroy`.

**Every `EvalContext` is added too.** *(Added 2026-09-24. The paragraph above names only
registries.)* `EvalContext` declares `type = 'EvalContext'`, so passing one in is enough. That
includes the pattern `eval-signals` documents, `simpleEval(expr, createSignalContext(...))`
([`signal-context.ts`](../modules/eval-signals/src/lib/signal-context.ts)). Each signal context
passed that way is retained, together with its lookup closure and the signal source that closure
reads, until destroy. It also covers `eval-forms`' field contexts, if a caller passes them to
`EvalService`. Observed by A21's case 5, where the context loop called `clear` on an `EvalContext`
subclass, which therefore had to be in the set.

**It grows per *distinct* registry, not per call, unlike A8.** A `Set` dedupes by identity.
Measured against the built bundle: three `simpleEval` calls on one `Registry` left the set at 1,
and a second `Registry` took it to 2. So the growth is in the number of distinct registries an
application creates over its life, and each one is kept with everything it holds. That is less
urgent than A8's per-call growth, and the same defect.

**Never mentioned in this register before today**, although it sits four lines below A8's field
and the two share a method. This is the second time this service's state tracking has hidden a
leak.

**Fix — superseded 2026-09-24. Delete the field, independently of A8.** *Previously*: "The same
shape as A8's. Adopting A8's 'don't keep `simpleEval`'s state' approach should carry
`simpleEval`'s contexts with it." That would have left every `createState` caller's contexts
retained. After [A21](#a21)'s fix (`c86b586`), `_activeContexts` has no use but being emptied in
`ngOnDestroy`. Nothing reads its entries, so it is pure retention. Deleting the field, both
`add`s and the `clear()` fixes every path at once, and it does not need to ride with A8.
**One spec changes with it:**
`eval.service.memory-leaks.spec.ts:76-89` *(as of `cffae78`; deleted by this entry's fix, so no
longer linked)*,
"should track and clean up active contexts", reads the private field and pins that it is
non-empty before destroy. It goes when the field goes. A21's five cases do not read the field and
stay as they are.

*Recorded*: this entry.
*Verified*: source read, and measured 2026-09-23 by a script outside the repository against
`dist/modules/eval-core` built from this branch: set size 1 after three calls on one registry, 2
after a second registry.

---

<a id="a21"></a>
## A21 — `EvalService.ngOnDestroy` empties the caller's own `Registry` contexts

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-09-23, released 2026-09-26**;
`eval-core` 0.6.0, tagged f26f987 — recorded the same day, found while sizing [A8](#a8). **This destroyed the caller's data. It was not a leak**

**Fixed** by [`docs/a21/plan.md`](a21/plan.md). `ngOnDestroy` no longer calls `clear()` on any
context the caller supplied. It still drops its references, and still drains each state's
stack, trace, hooks and bookkeeping *(until [A8](#a8)'s step 2, which removed that drain: see
the reversal below)*. **The fix removed code and recorded nothing new.** Every
entry in `_activeContexts` was already caller-owned by construction, because `createState` adds
its argument and never what `fromContext` builds from it. So the service-built context the brief
assumed was being drained never was. The plan has the argument. The fix deleted two drains: the
`_activeContexts` loop, and `state.context.clear()` in the per-state loop. The second fired on a
caller's `EvalContext` subclass that declared `clear`, which that loop cleared a second time. Five
cases in `eval.service.memory-leaks.spec.ts` reproduce the table below and went red against the
old code. [A20](#a20)'s retention is untouched, but its fix becomes simpler. A20 says how.

**One caller-owned object is still cleared, on purpose: an `EvalHooks` registry adopted through
`options.hooks`.** It has the same shape as this defect, and the fix considered it and kept it.
This is not a gap A21 missed. It is published behaviour: the `hooks` JSDoc in
[`eval-options.ts`](../modules/eval-core/src/lib/internal/classes/eval/eval-options.ts) says
clearing is "the one thing the library does *to* an adopted registry". The eval-core README says
the same, and `eval.service.memory-leaks.spec.ts`'s "should clear a caller-owned registry that
outlives the service" pins it. It also has a reason that contexts lack. A hook's closure usually
captures the state it observes, so a registry that outlives the service keeps dead states and
their AST reachable. And those registrations cannot be dropped selectively. A context holds the
caller's data, which the service has no business emptying. Reversing the hooks behaviour would be
a published change and would need its own entry.

**Reversed 2026-09-25, by [A8](#a8)'s step 2.** Destroy no longer clears any registry.
A21 was right with what it knew then. What changed its premise was A8's step 1, which came after
it. Step 1 released `simpleEval`'s states when the call returned, so destroy could no longer reach
a registry passed only to `simpleEval`. **The clear then depended on the entry point**: the same
registry was cleared if the caller had used `createState`, and not if they had used `simpleEval`.
Step 2 had to decide who owns a `createState` state. It chose the caller, and the service now
keeps no state at all ([`docs/a8/step-2-decision.md`](a8/step-2-decision.md)). That resolves the
asymmetry in the direction A21 itself took for contexts: destroy changes nothing the caller
passed in, whichever method they passed it to.

A21's reason for keeping the clear is still true. A hook's closure usually captures the state it
observes. But what it keeps alive is reachable from a registry the caller holds, and the caller
can release that registry with the unsubscribe `on` returns, or with `hooks.clear()`. The
reversal is a published change, and it has its own record, though not a new entry: A8's step 2
carries it, with `CHANGELOG.md`'s *Changed* and *Upgrading* entries. The spec named above was
inverted to "should not clear a caller-owned registry that outlives the service" (step 2's 2.7).

*The rest of this entry is the defect as recorded.*

`ngOnDestroy` walks [A20](#a20)'s `_activeContexts` and calls `.clear()` on each entry. Those are
objects the caller supplied and may still hold. `Registry.clear()` empties the registry, so when
the root `EvalService` is destroyed, every `Registry` an application ever evaluated against is
emptied under it.

**Observed, not inferred.** Measured 2026-09-23 against `dist/modules/eval-core` built from this
branch:

| Path | Before `ngOnDestroy` | After |
| ---- | -------------------- | ----- |
| `createState(registry)`, then `eval('a * 2', state)` | `20`; `registry.get('a')` is `10` | `registry.get('a')` is `undefined`, and `has('a')` is `false` |
| `simpleEval('a + 1', registry)` three times | `registry.get('a')` is `10` | `undefined` |
| `createState({ a: 10 })`, a plain object | — | `obj.a` is still `10`; untouched |

**It fires on the documented `createState` path, not only through `simpleEval`.** So **A8's
retention fix does not fix this.** Dropping `simpleEval`'s contexts from the set leaves every
`createState` caller's registry registered, and emptied at destroy. The fix here is to stop
clearing objects the caller owns, not to stop keeping them.

**Filed apart from [A20](#a20) on purpose.** One is retention and the other is data loss. They
differ in urgency and in fix, and filing both under one title is how [A8](#a8) spent a year inside
a commit called "Memory Leak Fixes (5/6)".

**What was not measured.** Whether any real consumer destroys the root injector while holding a
registry it goes on using. That happens in tests, in SSR per request, and in micro-frontend
teardown, but it was not observed in any consumer, and nothing in this repository's downstream
libraries passes a `Registry` to `EvalService`.

*Recorded*: this entry.
*Verified*: observed 2026-09-23 by a script outside the repository, as tabled above.

---

<a id="a22"></a>
## A22 — Five memory-leaks cases assert nothing about memory

**Package** core · **Kind** test gap · **Status** **Retired — consolidated 2026-09-26** —
recorded 2026-09-25, found by the code-reviewer on [A8](#a8)'s step 2

**Consolidated, not removed.** "`ngOnDestroy` does not throw" still guards something: a drain
reintroduced without its per-state `catch`, which is [A17](#a17)'s history. Five copies spread
across unrelated cases were noise. **One is kept**, in "should handle repeated async
evaluations, then destroy without throwing". None of the five used hooks or an adopted registry.
All five evaluate against a `Registry`. The async case is the only one whose states are written
again when the promise settles, the shape [A8](#a8)'s plan (§ 1.5) found a racing drain could
corrupt. So it is the richest state shape the five exercise.

The other four lost their destroy calls. Three were retitled to what they test:

| Was | Now |
| --- | --- |
| "should handle repeated evaluations without memory accumulation" | "should evaluate repeatedly against a changing registry" |
| "should clean up complex nested object evaluations" | "should read a deeply nested object" |
| "should handle large arrays without memory leaks" | "should read the length of a large array" |

The fourth, "should handle objects with many properties", kept its title and lost a comment
calling it a memory-leak test. The `describe` "Repeated Operations Memory Stability" became
"Repeated Operations".

**What the kept guard adds is narrow.** Probed with an `ngOnDestroy` that throws every time: 436
of 1074 `eval-core` cases failed, because TestBed's teardown destroys the service. So the kept
case earns its place only against a drain that throws on some state shapes and not others.
A17's own case, a drain reaching caller-owned objects, needs no new fixture: 2.4–2.8
(`docs/a8/step-2-plan.md`) each destroy with a caller-held state or registry. A drain that
mutates it breaks their assertions, and step 2's probe table shows this for P0 and P2. A drain
that throws on it fails their unguarded `ngOnDestroy()` call.

*The rest of this entry is the gap as recorded.*

Five cases in `eval.service.memory-leaks.spec.ts` sit under "Repeated Operations Memory
Stability" and "Large Data Handling":

- repeated evaluations;
- repeated async evaluations;
- complex nested objects;
- large arrays;
- objects with many properties.

Each evaluates, checks the result, and then calls `service.ngOnDestroy()`. Three do it inside
`expect(...).not.toThrow()`, and two do it bare, under `// Should clean up without issues`. Their
titles say "without memory accumulation" and "without memory leaks". **Nothing in them observes
memory.** Their result assertions are real, and duplicate what other specs cover. The destroy call
was always weak evidence: `ngOnDestroy`'s drain swallowed every throw in a per-state `catch`.
Since A8's step 2, `ngOnDestroy` is a single assignment, so that part now tests nothing at all.

**Not changed by that step, on purpose.** `CLAUDE.md` forbids weakening or deleting an existing
assertion without asking. Nor was this one of the cases the step's brief named. Options:

- retitle them, and drop the destroy call and its claim;
- replace them with retention cases on A20's `WeakRef` instrument;
- delete them as duplicates of the result assertions elsewhere.

*Recorded*: this entry. *Verified*: source read, 2026-09-25, at the working tree of A8's step 2
(`eval.service.memory-leaks.spec.ts:430-510`).

<a id="a23"></a>
## A23 — `safeSetProperty` defines the property instead of assigning it

**Package** core · **Kind** decision, then fix · **Status** **Retired — decided and fixed
2026-10-03**; released 2026-10-04 in `eval-core` 0.10.0, tagged 0c3299e. Was Open

**The cause.** [`safeSetProperty`](../modules/eval-core/src/lib/internal/visitors/prototype-pollution-guard.ts#L109-L155)
runs its refusals — a non-object target, a blocklisted key, a built-in constructor, a built-in
prototype — and then writes with
`Object.defineProperty(target, key, { value, writable: true, enumerable: true, configurable: true })`
rather than `target[key] = value`. The member branches of `assignment-expression.ts` and
`update-expression.ts` write through it, so every `o.k = v`, `o.k += v` and `o.k++` an expression
makes is a property *definition*. `pattern.ts` writes through it too, into the binding records it
has just created with `{}`. On a fresh plain object with no such key a definition and an
assignment cannot be told apart, so those are unaffected.

**The effects**, measured 2026-10-03 on 8d96fa7's code (the release commit was amended before push
in one CHANGELOG sentence only) through `evaluate` over a plain context, with no member-write
policy in force:

| Write | Result |
| ----- | ------ |
| `let r = /a/g; r.lastIndex = 3` | throws `Failed to set property "lastIndex": Cannot redefine property: lastIndex` — `lastIndex` is a non-configurable own property |
| `let a = [1, 2]; a.length = 0` | throws the same, for `length` |
| `o.f = 2`, `f` the caller's own writable, non-configurable data property | throws the same — the general case of the two rows above |
| `o.v = 5`, `v` an own accessor on the caller's object | returns `5`, and the setter runs **0** times. `Object.getOwnPropertyDescriptor(o, 'v')` afterwards is a data property, `{ value: 5, writable: true, enumerable: true, configurable: true }`: the accessor is gone from the caller's object, and the value behind it is still `1` |
| `b.v = 5`, `v` an accessor on a class's prototype | returns `5`, and the setter runs **0** times. `b` gains an own data property `v` that hides the prototype's accessor, which is itself untouched; the field the setter would have written still holds `1` |
| `o.h = 2`, `h` an existing non-enumerable, configurable data property | succeeds, and **`h` becomes enumerable**: `Object.keys(o)` goes from `[]` to `['h']` |

None of them needs a member-write policy, and none is new: the `defineProperty` predates
`eval-core` 0.10.0.

**The link to [C1](#c1).** Under `eval-signals` 0.3.0's policy a regex literal is the expression's
own and may be written, but `r.lastIndex = 0` — the usual way to reset a global regex — still
throws, for this reason and not the policy's. C1's spec row writes `r.tag` instead.

**Why it is not fixed with C1.** `safeSetProperty` is the write half of the prototype-pollution
guard. `eval.service.prototype-pollution.spec.ts` pins its refusals, and `SECURITY.md` describes
the guard it belongs to — § 1, and its review of GHSA-pj3p-xpg7-h7gw, whose spec
(`eval.service.case-variant-guard.spec.ts`) exercises the read half. The refusals all run before
the last line and would not move. What would move is what a write *does*: an assignment runs the
caller's setter, where today no setter ever runs. That is a behaviour change, in a published
library, to a function a security document describes.

**How big that change is: reads already run the caller's getters.** `safeGetProperty` ends in a
plain bracket read, and so do the member visitor's own reads (`member-expression.ts`, both paths,
and the key probe under `caseInsensitive`). Measured: `o.v` over an own getter runs it once; over an
inherited getter, once, by dot access, by computed access, and under `caseInsensitive`. The write
path runs it as well: `o.v = 5` above called the getter **twice**, because the assignment visitor
evaluates its target as a read before writing. Running a caller's accessor code from inside a walk
is therefore not new. Running its *setters* would be.

**Options, none chosen:**

- **Assign** — `target[key] = value`, after the existing refusals. JavaScript's own semantics:
  setters run, `lastIndex` and `length` are writable, enumerability is kept, and a non-writable
  property throws a `TypeError`, since library code is strict. The behaviour change above, and a
  failure message to settle.
- **Define only where nothing is there to respect** — assign when the key is on the chain as an
  accessor or as a non-configurable or non-enumerable property, define otherwise. Today's result
  for the common case and the rows above fixed, at the cost of two write paths in a security
  function.
- **Keep the definition, refuse an accessor** — throw when the chain holds an accessor for the
  key, rather than silently replacing or hiding it. Setters still never run, and `lastIndex` and
  `length` still throw unless handled separately.
- **Keep it, and document** the six rows as the evaluator's write semantics.

**Related, and already worked around.** Two notes record `defineProperty` being the wrong write for
a *scope*: [`variable-declaration.ts`](../modules/eval-core/src/lib/internal/visitors/variable-declaration.ts#L62-L67)
and [`EvalContext.setInScope`](../modules/eval-core/src/lib/internal/classes/eval/eval-context.ts#L439-L446).
A `caseInsensitive` scope is a Map-backed `Registry`, and defining a property on the instance
inserts nothing into its map, so both write scopes through `setContextValue` instead. The same
mechanism with a different victim: those keep `safeSetProperty` away from scopes, and this entry is
about the objects an expression's member writes reach.

*Recorded*: found 2026-10-03, writing C1's regex row. *Verified*: each row above, by a throwaway
spec that was not committed.

**Decided 2026-10-03: assign.** Every refusal ahead of the write is unchanged; the last line is
`target[key] = value` in place of the definition, inside the same `try`, with the same
`Failed to set property "…": ` prefix on a write the object refuses. The module is strict, so a
refused write throws rather than failing silently. The reason it was safe to take: the getter
measurement above. Running a caller's accessor code from inside a walk was already the case on
every read and on the write's own read of its target, so a setter running is the one behaviour
this adds — and it is what the caller's object asks for.

Neither guard spec needed a change: `eval.service.prototype-pollution.spec.ts` and
`eval.service.case-variant-guard.spec.ts` pass unedited, because every refusal they pin runs
before the line that changed. The two scope notes still hold, reworded: an assignment to a
`Registry` instance inserts nothing into its map either. C1's `eval-core` spec row now writes
`r.lastIndex = 3` instead of `r.tag`.

*Fixed* 2026-10-03. Specs: `prototype-pollution-guard.spec.ts` (8) — `r.lastIndex = 3` is `3`;
`a.length = 0` leaves `[]`; an own setter runs and is still an accessor afterwards; an inherited
setter runs, through an assignment and an update, and no own property appears; a non-enumerable
property stays non-enumerable; a writable, non-configurable property is written; a frozen object
and an accessor with no setter both throw with the prefix. In `eval-signals`, C1's allowed rows
gain `let r = /a/g; r.lastIndex = 0` → `0`, through `EvalService` and through the factory (2).
`eval-core` 1276 → 1284, `eval-signals` 158 → 160.

**Probe**: `Object.defineProperty` restored. `eval-core`: 8 failed — seven of the eight new rows
and C1's `lastIndex` row. The frozen-object row stays green, as it must: a frozen object refuses a
definition as it refuses an assignment, so that row pins the message and not the mechanism.
`eval-signals`: 2 failed, exactly the two regex rows.

<a id="a24"></a>
## A24 — An `await` is a pass-through: inside an `async` arrow it hands the walk a promise as an operand

**Package** core · **Kind** decision, then fix · **Status** **Retired — decided and fixed 2026-10-30**,
as step 4 of the [A24 plan](a24/plan.md); released 2026-10-31 in `eval-core` 0.15.0, tagged 67486ab.
Was Open. Opened 2026-10-07 by the Phase 5 plan

*Fixed* 2026-10-30. An `await` is accepted only where its value is the walk's result (that plan's
§ 3.2): as the walk's root, which an arrow's expression body is for the arrow's own walk, or as the
expression of the last statement of a `Program` or of an arrow's `BlockStatement` body.
`acceptedAwait` reads that `await` off the root one level deep, stripping `preserveParens`' wrappers
from the root and from the last statement's expression, and nowhere else. A walk that has one dispatches
through a fresh `Object.create` over the shared visitor table, with an own `AwaitExpression` entry
that accepts that node alone, and the shared entry refuses every `await`. So nothing is stored on
the state or on a node, and nothing is cached (that plan's § 8 q4). The refusal sits above
`beforeVisitor`, as the `var` kind check does, so a refused `await` fires no hook and leaves no trace
entry. Its message names `await` and the rule, with no second sentence (§ 8 q2):

> `Unsupported await position: an await is evaluated only as the result of the expression - the whole expression, an arrow function's expression body, or the last statement of a program or of an arrow function's block body.`

An accepted `await` keeps its hook and trace events and passes its operand through
([A25](#a25)). `async` stays ignored, and `eval-core`'s README now says so: the arrow returns no
promise of its own.

| Row, `p` resolving to 2 | 0.14.1, under `evalAsync` | Fixed |
| :--- | :--- | :--- |
| `(async () => (await p) * 10)()` | `NaN`, on both paths | the refusal, on both paths |
| `await p; 1`; `(async () => { await p; 1 })()` | `1`, on both paths | the refusal |
| `(async () => [await p])()`; `(async () => { let x = await p; x })()` | `[2]`; `2` | the refusal |
| `(async () => f(await p))()`; `(async () => c ? await p : 0)()`; `(async () => await await p)()` | `2` | the refusal |
| `await p`; `(async () => await p)()`; `1; await p`; `(async () => { 1; await p })()` | `2` | `2`; on the sync path `p` itself, since A25 |
| one `AwaitExpression` node walked alone, and inside `(await p) * 10` | — | accepted alone and refused inside, in either order |
| under `preserveParens`: `(async () => (await p))()`; `(async () => { 1; ((await p)) })()`; `(await p)`; `(async () => ((await p)) * 10)()` | — | `2`, `2` and `2`; the refusal |

*Verified*: test-first, by the plan's step 2. `visitors/await-position.spec.ts`'s 32 cases marked
`4`, eight positions on both paths and in both modes, were red against the pinned `a24.patch` (that
step's outcome), and are rewritten in place to assert the message in full, as is
`eval-signal-async.spec.ts`'s operand row, red against it too. The spec gains 7 cases: R1 and R2,
one node walked as a root and as an operand, in both orders; H1, a refused `await` under a hook,
which sees no `before` for it and every node opened above it unwound with the refusal; and Q1 to Q4,
the four `preserveParens` rows above, each over both paths. `eval-core` 3252 → 3259; `eval-signals`
444 and `eval-forms` 380 unchanged. Wrong implementations, each applied alone against all three
projects, each red set as predicted:
- **every `await` in an arrow's walk accepted**, the enclosing arrow's `async` read as permission:
  29 failed, the 28 cases of P6 to P12 and the `eval-signals` operand row; run again on `eval-core`
  after the Q rows, Q4 as well;
- **an `await` accepted as any statement of the root's body**: 8, P4 and P6, the statements that
  are not the last;
- **the position passed through a conditional's branches**: 4, P11;
- **the accepted node marked in a module-level `WeakSet`**: 1, R1, where the node is accepted
  first;
- **the refusal below `beforeVisitor`**: 1, H1;
- **every `await` refused**, option C: 39. In `eval-core` 38: the spec's 16 accepted P cases, A2's
  two, T's, K's and C's three each, S's two, R1 and R2; `eval.service.await.spec.ts`'s four, A1's
  three rows and the asynchronous rejection; two of `hooks.spec.ts`'s four `await` rows, the throw
  and the unwound order; and `readme-examples.spec.ts`' synthesised-failure example. In
  `eval-signals` 1, `eval-signal.spec.ts`'s tail-position row. Run again on `eval-core` after the Q
  rows, Q1 to Q3 as well;
- **no unwrap under `preserveParens`**: 3, Q1 to Q3;
- **one level unwrapped instead of all**: 1, Q2, the one with two levels.

**The entry as it stood:**

`awaitVisitor` pushes its operand — up to 0.14.1 a new promise racing it against a timer
([A25](#a25)) — and the walk carries on with a promise operand as the value. Nothing waits for it. Only promises left in the result
tree are resolved, by `evaluateAsync`, after the walk; the sync entry points resolve nothing. So an
`await` gives the right answer only where its value reaches the result unchanged.

**Reachable today at default parser options.** Top-level `await` is a `SyntaxError` there, but an
`async` arrow parses at `ecmaVersion: 2020`, and the arrow visitor builds a plain closure that
ignores `async`. Measured 2026-10-07:

| Expression | `simpleEval` | `simpleEvalAsync` |
| :--- | :--- | :--- |
| `(async () => await p)()`, `p` resolving to 2 | a promise | `2` |
| `(async () => (await p) * 10)()` | `NaN` | `NaN` |
| `(async () => await p + await q)()` | `"[object Promise][object Promise]"` | — |
| `(async () => (await u).name)()`, `u` resolving to `{ name }` | — | `undefined` |
| `(async () => 1)()` | `1`, not a promise | — |

The same table at top level, with `allowAwaitOutsideFunction` set, is the Phase 5 plan's § 1.2
finding 2. Up to `eval-signals` 0.4.0 its README offered the `async`-arrow form as the way to use
`await` in an expression, and `eval-signal.spec.ts:998-1012` pins it in tail position, where it is
right. **Since 0.5.0 the README says what this entry does**: under "Async expressions", in "Two
signals instead of `await`", an `async` arrow's `await` is a pass-through, right only as the
arrow's result, with `(async () => (await loadUser(id)).name)()` as `undefined` and a second
signal as the tracked way to use a resolved value.

**Two ways out, and leaving it is not one of them**, since it ships silent wrong answers:

- **Refuse**: an `await` that is not in a result position throws, at parse or at walk time, and an
  `async` arrow either does the same or returns a promise. A behavioural `eval-core` release.
- **Implement**: a suspending walk. The Phase 5 plan costs it (§ 3.1, option A) as a rewrite of the
  walker and every visitor, and finds that it still loses Angular's tracking for every read after the
  first `await`.

**Why not Phase 5**: that plan keeps `await` out of its async signal (§ 3.1, option C), and this path
exists whatever Phase 5 decides. Its step 4 rewrote the README line above to say the `await` is a
pass-through — documentation of the defect, not a fix, so the entry stays Open.

**Decided 2026-10-30.** An `await` is accepted only (a) as the walk's root, (b) as an arrow's concise
body, or (c) as the expression of the final `ExpressionStatement` of a `Program` or of an arrow's
block body. Anywhere else it throws a refusal naming `await` when the walk reaches it. An accepted
`await` passes its operand through unchanged ([A25](#a25)). `async` stays ignored, and documented,
and the arrow returns no promise. The hook and trace events of an accepted `await` stay as they
are. Option C, refusing every `await`, was declined: it breaks the documented tail form for no gain
in correctness. Releases: `eval-core` 0.15.0, a minor breaking by behaviour, then `eval-signals` and
`eval-forms` minors for their peer ranges.

*Measured 2026-10-30* on the published 0.14.1 bundle, in a sandbox: `(async () => [await p])()`,
`(async () => { await p })()` and `let x = await p; x` resolve correctly on the async path today, and
`(await p) * 10` is `NaN` under `caseInsensitive` too.

*Recorded*: this entry; the evidence is [`signals/phase-5-plan.md`](signals/phase-5-plan.md) § 1.2
findings 2 and 3.
*Verified*: measured 2026-10-07 at d080707, with a throwaway spec deleted the same day (that plan's
§ 1.3, P1 and P1c).

<a id="a25"></a>
## A25 — `awaitVisitor`'s timeout race: an uncleared timer, an undocumented key, a mutated error

**Package** core · **Kind** fix · **Status** **Retired — decided and fixed 2026-10-30**, as step 3 of
the [A24 plan](a24/plan.md); released 2026-10-31 in `eval-core` 0.15.0, tagged 67486ab. Was Open.
Opened 2026-10-07 by the Phase 5 plan

*Fixed* 2026-10-30. `awaitVisitor` walks its operand, pops it and pushes it unchanged (that plan's
§ 3.1). `createTimeoutPromise`, `ensurePromise`, `DEFAULT_AWAIT_TIMEOUT`, the `__awaitTimeout` read
and the `catch` that converted and suffixed a rejection are deleted. So nothing races the operand,
nothing arms a timer, nothing reads the key and nothing is written onto the caller's error. A
non-thenable is not wrapped, so the sync path gives `1` for `(async () => await 1)()`, and a
rejection that is not an `Error` is converted by `evaluateAsync`'s `ensureError` at the caller, as
it is with no `await`. Nothing replaces the 30 s bound. In the same commit `evaluateAsync`'s outer
`catch` calls `stop()` after `unwindTo`, the sync order, so a hook that fires during a failure's
cleanup reads `duration` `undefined` on both paths. That had no entry: [A27](#a27)'s batch found it
and recorded it in its report.

| Row | 0.14.1 | Fixed |
| :--- | :--- | :--- |
| `(async () => await p)()` under `eval`, `p` resolving to 2 | a new promise resolving to 2 | `p` |
| `(async () => await 1)()` under `eval` | a promise resolving to `1` | `1` |
| `await p` under `evalAsync` or `eval` | one `setTimeout` of 30 000, no `clearTimeout` | no timer |
| the same with `__awaitTimeout: 1` on a plain object; on an `EvalContext`'s `original`; under `caseInsensitive` | delays 1; 1; 30 000 | no timer |
| `await rejecting()`, rejecting the caller's `Error('later')`, once; through two evaluations | `later at position 0-17`; `later at position 0-17 at position 0-17` | `later`, by identity |
| the same rejecting `'x'`; `{k:1}`; `undefined` | `Await expression failed: x at position 0-17`; `… [object Object] …`; `… undefined …` | `x`; `Promise rejected with object: {"k":1}`; `Promise rejected with undefined` |
| a hook during an `evalAsync` failure's cleanup | reads `duration` a number | reads `undefined`, as under `eval` |

*Verified*: test-first, by the plan's step 2. `visitors/await-position.spec.ts`'s 30 cases marked
`3` and `eval.service.await.spec.ts`'s suffix case were red against the pinned `a25.patch` (that
step's outcome), and are rewritten in place to the values above; the key line of
`eval.service.async-error-handling.spec.ts`'s case, vacuous since its expression has no `await`, is
deleted and the case renamed. `functions/evaluate.result.spec.ts` gains 2 cases, a hook during the
cleanup under `eval`, a guard green before the fix, and under `evalAsync`, red before it. `eval-core`
3250 → 3252; `eval-signals` 444 and `eval-forms` 380 unchanged. Wrong implementations, each applied
alone against all three projects, and none moved a downstream row:
- **the operand re-wrapped**, `Promise.race([value])`: 19 failed, group P's 18 sync identity cases
  and A2's sync case;
- **the race kept, with the key's delay, its timer cleared once the operand settles**: 25 failed,
  group T's three and group K's three, which saw delays of 30 000, 30 000, 30 000 twice, and 1, 1
  and 30 000, and the first probe's 19;
- **the suffix dropped by wrapping**, `new Error(message, { cause })`: 21 failed, the moved
  `eval.service.await.spec.ts` case, group S's two, and group P's 18 sync identity cases, since a
  visitor intercepts a rejection only by chaining a new promise. The plan predicted the three;
- **`stop()` restored before `unwindTo`**: 1 failed, the `evalAsync` duration row.

**The entry as it stood:**

Three defects in `await-expression.ts`, reached wherever `awaitVisitor` runs — an `async` arrow at
default options ([A24](#a24)), or an AST the caller parsed with `allowAwaitOutsideFunction`:

- **A 30 s timer per `await`, never cleared** (`:14-20`, `:56-59`). Each evaluation of the node races
  its operand against a `setTimeout`, and nothing clears it when the operand settles first. Measured:
  one `setTimeout(…, 30000)` and no `clearTimeout`. Under Angular's zone the timer outlives the
  evaluation — `NgZone.hasPendingMacrotasks` was `true` after the result had settled and `false` only
  once the timeout elapsed — so an application waiting for stability, server rendering included,
  waits out 30 s per `await` evaluated. The race does not cancel the operand either.
- **An undocumented context key** (`:50-53`). The timeout is read from
  `context.original['__awaitTimeout']`, documented nowhere and sitting in the consumer's own data
  namespace. Measured from a plain-object context and from an `EvalContext`'s `original`.
- **The caller's error is mutated** (`:67-69`). On a rejection that is an `Error` — the caller's own
  object, by identity — `" at position …"` is appended to its `message`, once per evaluation that sees
  it: a shared error read `boom at position 0-12 at position 0-12` after two.

**A fix has a pinned spec to move.** `eval.service.await.spec.ts:82` asserts the suffix
(`'later at position 0-17'`), so a fix that stops mutating decides where the position goes — a
wrapping error with `cause`, say — and updates that assertion deliberately, raising it first as
CLAUDE.md requires.

**Why not Phase 5**: its async signal keeps `await` out (plan § 3.1), so it reaches this visitor only
through an `async` arrow, exactly as the sync path does today. It adds no reach.

**Decided 2026-10-30.** No race, no timer, no `__awaitTimeout`, no suffix: a rejection reaches the
caller as it was raised. *Corrected 2026-10-30 by the [A24 plan](a24/plan.md)'s step 1*: this said
"as their own value", which holds at the visitor and not at the caller. Only an `Error` rejection
reaches an `evalAsync` caller by identity: `evaluateAsync`'s `ensureError` turns any other rejection
into a new `Error`, a conversion that is not A25's and stays. Reported by the request of 2026-10-30
as measured on 0.14.1, in a sandbox whose script is not recorded, and matching `ensureError`'s code:
`'x'` becomes an `Error` `"x"`, `{k:1}` `"Promise rejected with object: {\"k\":1}"`, and `undefined`
`"Promise rejected with undefined"`. Read from code at d62eee4, an `await` today converts first, to
`Await expression failed: …` with the suffix, so those three hold under an `await` from A25's fix;
the plan's step 2 measures it. `eval.service.await.spec.ts:82` moves to `rejects.toBe(e)` with the
message `'later'`. The key at `eval.service.async-error-handling.spec.ts:188` is vacuous, since its
expression has no `await`: the line goes and the case is renamed. 0.7.0's CHANGELOG line, "An
asynchronous rejection still carries ` at position <start>-<end>`", stays as history. Released with
[A24](#a24) in `eval-core` 0.15.0.

*Measured 2026-10-30* on the published 0.14.1 bundle, in a sandbox: the sync path arms the timer
too; under `caseInsensitive` the key is ignored, since `original` is then the `Registry` copy; and a
rejection that is not an `Error` is replaced by a new `Error`.

*Recorded*: this entry; [`signals/phase-5-plan.md`](signals/phase-5-plan.md) § 1.2 finding 4.
*Verified*: measured 2026-10-07 at d080707, with a throwaway spec deleted the same day (that plan's
§ 1.3, P2 and P2b).

<a id="a26"></a>
## A26 — The parse cache ignores parser options

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-10**, as step 1 of the
[Phase 9 plan](colon-identifiers/phase-9-plan.md); released 2026-10-14 in `eval-core` 0.12.0, tagged
3466c80. Was Open

*Fixed* 2026-10-10. `ParserService` caches an AST under the expression and a fingerprint of the
options that change the parse, the service's merged with the call's, so a cached AST is served only to
a parse whose parse-relevant options match the one that cached it (that plan's § 3.2). The fingerprint
is every option but `cacheSize`, the four callbacks and `program`, as sorted `[key, value]` pairs in
JSON, and its sha256, in hex, is `getHashKey`'s namespace, which was always empty: 64 characters and
no colon, so the `namespace:text` join is unambiguous and the hash input stays short. A key present as
`undefined` is written `[key]`, apart from a missing one, since acorn reads the two differently:
`checkPrivateFields` defaults to `true`. A parse carrying a callback or a `program` with a value acorn
acts on neither reads nor writes the cache; `defaultParserOptions` carries all five as `null`, so the
test is on the value, not the key. The digest is built once per pair of option objects and remembered
by identity in a memo each `ParserService` holds (`actual/services/parse-fingerprint.ts`), so
`EvalService` pays two `WeakMap` lookups per parse for it, not a serialization and a digest. Two inputs
that parsed before the fix still do: options that are not an object, such as a JavaScript caller's
`false`, are fingerprinted as none, and options JSON cannot hold, a cycle or a `BigInt`, bypass the
cache. The text-only key came in with the cache itself, 8db6968, when the package was at 0.0.1, so
every published `eval-core` to 0.11.1 is affected.

**Not fixed by this retirement**: `CompilerService`'s string cache, which keys a compiled function on
the text alone and never asks the parser again (that plan's § 1.2 finding 6). Nothing observable can
vary its parse until `colonIdentifiers` exists; that plan's step 3 keys it on the same fingerprint.
And a write into an options object in place keeps its remembered fingerprint:
[A34](#a34), opened by this fix.

*Verified*: test-first, seventeen cases in `parser.service.spec.ts`, "ParserService cache keyed on
parse-relevant options (A26)", against that plan's step 1 criteria: criterion 1, the permissive parse
then `simpleEval('await p')`; criterion 2 in both orders; criterion 3 through the setter; criterion 4
for each of the four callbacks and for `program`, each passed the same options object on both parses,
then the write half — a parse with a `program` leaves nothing the services' parse of that text reads —
and a callback on the service's own options; criterion 5 by identity, and over two equal option
objects and DiscoveryService's `cacheSize: undefined`; criterion 6 by a spy on the exported
`buildParseFingerprint`, which intercepts the memo's call; a key present as `undefined` against a
missing one; and the two inputs above, `false` and a cyclic `startLocation`. Against the old key, 10 of
the first twelve failed — criteria 1, 2 twice, 3, the five bypass rows and 6 — and the two criterion-5
cases, the controls, passed. The last four came from the step's review; the two inputs failed with a
`TypeError` each against the first version of the fix, which threw on both. `eval-core` 2055 → 2072.

Wrong implementations, each against the whole `eval-core` suite of 2072, on the final code. All but
the last were run earlier too, the first ten before the review's four cases existed; four rows fail
more now, each by those cases alone:

| Wrong implementation | Failed | Which |
| :--- | :---: | :--- |
| The key on the text alone, bypass and memo kept | 5 | Criteria 1, 2 twice, 3, and the `undefined` case |
| The fingerprint without `extractExpressions` | 3 | Criterion 2 twice, criterion 3 |
| The fingerprint from the per-call options alone | 2 | Criterion 3, and the service-options callback case |
| No bypass, the five left out of the key | 7 | The five criterion-4 rows, the write-half case and the service-options callback case |
| No bypass, the five keyed like any option | 6 | The five rows and the service-options callback case. The write-half case passes for a real reason: `program` in the key files that entry where the services' parse never reads |
| The cache bypassed on every call | 3 | Both criterion-5 cases, and the memory-leak spec's "should clean up cache on service destruction" |
| The memo removed | 1 | Criterion 6: 2 builds, not 1 |
| Keyed by the options' identity, not their content | 1 | Criterion 5's equal-options case |
| `cacheSize` in the key | 1 | The same case, at its `cacheSize: undefined` line |
| A JSON object, which drops a key whose value is `undefined` | 1 | The `undefined` case |
| A bypassed parse still writes, under the key without the five | 1 | The write-half case |
| The bypass decided on the call's options alone | 1 | The service-options callback case |
| A non-object call option used as the `WeakMap` key | 1 | The `false` case |
| No `catch` around the serialization | 1 | The cyclic `startLocation` case |
| The digest cut to its first 4 hex characters | 0 | None |

The suite cannot see a truncated digest unless two option sets it compares collide, and none do: their
digests begin `312f` (the service's own options), `581d` (merged with `defaultParserOptions`) and
`28db` (criterion 1's permissive call). A collision is caught where there is one, and the text-only key,
the first row, is the case where every option set collides. Truncation makes one only for particular
pairs, which no fixture can promise, so the namespace is the whole sha256.

*Cost*, best of five runs of 20 000 calls in Jest, in ms, the lowest of four rounds each, all in one
session: before the fix; with the whole fingerprint as the namespace, as the fix first stood; and with
its digest.

| Path | Before | Whole fingerprint | Digest |
| :--- | ---: | ---: | ---: |
| A cache hit, no options | 105.5 | 118.2 | 111.4 |
| A cache hit, `defaultParserOptions` | 151.0 | 162.1 | 155.0 |
| `simpleEval` over five cached expressions | 190.0 | 200.6 | 194.6 |
| A miss | 358.6 | 367.5 | 365.2 |
| A new options object on every call | 107.1 | 244.2 | 267.6 |

With the digest a cached parse costs 0.2–0.3 µs more than before, against 0.55–0.65 µs with the whole
fingerprint, and `simpleEval` about 2.5% where it was 5.5%. A caller that passes a new options object
on every call pays a serialization and a digest each time, about 8 µs; no service does, since each
passes one object for its lifetime. Rounds of one variant differed by up to 20%, the first of each
pair the slowest.

**The entry as it stood:**

`ParserService.parse` merges each call's options over its own (`parser.service.ts:122`) and caches
the result under `getHashKey('', expr)` (`:135`) — the expression string alone. So the first parse
of a string decides what every later caller gets for it, whatever options they pass, and
`ParserService` is a root singleton whose `parse` is public.

Measured: at default options `EvalService.simpleEval('await p')` throws a `SyntaxError`. After one
`ParserService.parse('await p', { ecmaVersion: 2022, allowAwaitOutsideFunction: true })` on the
same injector, the same `simpleEval` returns a promise.

Read, not measured: `ParserService` defaults to `extractExpressions: true` (`parser.service.ts:44-47`)
while `EvalService` and `CompilerService` pass `defaultParserOptions`, which sets it `false`, so the
two share entries holding differently shaped nodes for one string. **Measured 2026-10-10, both
directions** (Phase 9 plan § 1.2 finding 5): after `ParserService.parse('a + b')`, a caller passing
`defaultParserOptions` got the cached `BinaryExpression`; after `simpleEval('x + y')`,
`ParserService.parse('x + y')` got a `Program`. And a change through the `parserOptions` setter after
first use is ignored for text already cached and honoured for new text.

`CompilerService` has a second cache of the same shape: it keys a compiled string on the text alone
and never calls the parser again for it (that plan's finding 6). The Phase 9 plan fixes it in its
step 3, where it first becomes observable.

**Fix**: key the cache on the options that change the AST as well as the string.

**Why not Phase 5**: its plan changes no parser options (§ 3.1). A later design that parses some path
with options of its own needs this first — the plan's option B is the worked case.

*Recorded*: this entry; [`signals/phase-5-plan.md`](signals/phase-5-plan.md) § 1.2 finding 11. Opened
2026-10-07 by the Phase 5 plan; scheduled 2026-10-10 as step 1 of the Phase 9 plan.
*Verified*: measured 2026-10-07 at d080707, with a throwaway spec deleted the same day (that plan's
§ 1.3, P5).

<a id="a27"></a>
## A27 — A nested `evaluate` writes the enclosing walk's `EvalResult`

**Package** core · **Kind** decision · **Status** **Retired — decided and fixed 2026-10-30**;
released 2026-10-31 in `eval-core` 0.15.0, tagged 67486ab. Was Open — recorded, not scheduled.
Opened 2026-10-08 by Phase 5 step 1

*Decided and fixed* 2026-10-30, as a one-commit item of a batch. `state.result` describes the last
entry-point walk on the state, and nothing else:
- **An arrow's body walks without writing the result.** `walkWithoutResult`, internal to
  `functions/evaluate.ts` and not exported, does everything `evaluate` did — the walk base,
  `enterWalk` / `exitWalk`, the depth-mark unwind, the rethrow — except `start`, `stop`,
  `setSuccess` and `setFailure`. `evaluate` calls it and writes the outcome around it, and
  `arrow-function-expression.ts` calls it instead of `evaluate`. The exported `evaluate` and
  `evaluateAsync` keep their signatures and their writes.
- **`EvalResult.start()` resets the outcome**: `value`, `error`, `errorMessage`, `isSuccess`,
  `isError`, `isUndefined` and the end time, so `duration` reads `undefined` while a walk is
  pending, where on a reused state it read the previous end less the new start. It leaves the
  trace, `tracePushCount` and `traceTruncated`, which span every evaluation on the state
  ([A15](backlog.md#a15)).
- **`setSuccess` and `setFailure` each write every outcome field**: `setSuccess` clears `error` and
  `errorMessage`, `setFailure` clears `value` and sets `errorMessage` only from an `Error`.
  `isUndefined` is `value === undefined`, so it is `true` after a failure too, since the failure
  clears the value. It was never `true` before.

No exported shape changes; `EvalResult`'s JSDoc says what the outcome describes, and the published
JSDoc that said an arrow's body re-enters `evaluate` says it re-enters the walk. Neither downstream
package reads the outcome, by grep of their source.

Measured 2026-10-30 on the published 0.14.1 bundle, and by the spec rows against the fix
(`load` resolves after 5 ms, `safe` catches and returns `0`, `fail` throws `Error('inner')`):

| Row | 0.14.1 | Fixed |
| :--- | :--- | :--- |
| `evalAsync('load(safe(() => fail()))')`, at return | `isError` `true`, `error` `inner` | neither |
| the same, once settled | `0`, `isSuccess` `true`, `error` `inner` | `0`, `isSuccess` `true`, no `error` |
| one state: `evalAsync('r()')` rejecting `run1`, then `evalAsync('ok()')` resolving `20`, at return | `isError` `true`, `error` `run1` | neither |
| the same, once settled | `error` `run1` | no `error` |
| `eval('safe(() => fail())')` | `0`, `isSuccess` `true`, `error` `inner` | no `error` |
| `eval('spin(() => 1)')`, `spin` busy-waiting 20 ms before calling its argument | `duration` 0.29 ms | `duration` ≥ 20 ms |
| `fn = eval('x => x + 1', st); fn(41)` | `st.result.value` `42` | still `fn` |
| `eval('undefined')`; `eval('1')` | `isUndefined` `false`; `false` | `true`; `false` |
| `eval('call(() => 1) + boom()')`, `boom` throwing `outer` | throws `outer`, `value` `1` | throws `outer`, `value` `undefined`, `error` `outer` |

The first row holds under `caseInsensitive` too, as `LOAD(SAFE(() => FAIL()))`. The sixth row is
the witness for the README's "`state.result.duration` already provides one", which was false after
any arrow call, and is true as the README states it.

*Verified*: test-first. `functions/evaluate.result.spec.ts` gains 9 cases, one per row above with
the first row's `caseInsensitive` leg, and the trace on a reused state still cumulative across two
evaluations ([A15](backlog.md#a15)); `classes/eval/eval-result.spec.ts` gains 2, each setter after
the other and `start()` after a finished, failed walk with a truncated trace. The at-return rows
assert `isError` and `isSuccess` both `undefined`, a pending walk. Against master, 10 of the 11
failed; the trace case passes there, as the guard it is. Wrong implementations, each applied alone
against all of `eval-core`:
- **the writes gated on `walkDepth > 0`**, the arrow calling `evaluate` again: 1 failed, the
  function called after the walk, which runs at depth 0;
- **`start()` clearing the trace**: 4 failed, the trace case, `start()`'s unit case and two existing
  `trace-bound.spec.ts` cases that accumulate across walks;
- **`start()` resetting nothing**: 2 failed, the reused-state row and `start()`'s unit case;
- **`setSuccess` leaving the error**, and separately **`setFailure` leaving the value**: 1 failed
  each, the setters' unit case. The entry points cannot show either, since `start()` resets first;
- **`isUndefined` always `false`**: 1 failed, the `isUndefined` row;
- **the arrow calling `evaluate` again, the setters fixed**: 4 failed, the first row's two legs,
  `duration` and the later call. Predicted 6: the sync caught-throw row and the `boom` row pass,
  since the outer walk's own setter now overwrites what the nested walk wrote, so each fails only
  with both halves broken, as on master;
- **`start()` keeping the end time**: 1 failed, `start()`'s unit case;
- **`evaluateAsync` recording success at return**, before the promises settle: 3 failed, the
  at-return rows.

The fix's code review (its W1) found the sweep of "the arrow re-enters `evaluate`" incomplete,
published JSDoc among the misses, and (W2) a class doc naming `duration` among the reset fields
when `start()` left the end time; both were folded in, with the last two probes above.

**The entry as it stood:**

The arrow-function visitor calls `evaluate(node.body, st)` on the walk's own state
(`arrow-function-expression.ts:29`), and `evaluate` ends in `setSuccess` or `setFailure` on
`st.result`. So every call of an arrow overwrites the enclosing walk's flags and error, mid-walk. The
sync entry points write their own outcome when the outer walk ends, so their flags are right on
return; `evaluateAsync` writes its outcome only after its `await`, so between return and settlement
`state.result` describes the last nested walk to finish.

Measured (Phase 5 plan § 1.3, P7): `load(safe(() => fail()))`, where `safe` catches what its argument
throws, has `isError` `true` and `error` the thrown object when `callAsync` returns, and resolves to
`0`. A succeeding walk that called an arrow reports `isSuccess` `true` at return.

**Related: `EvalResult.start()` clears nothing.** It records a start time and leaves the previous
run's flags and error in place, and `setSuccess` does not clear `error` either. Measured 2026-10-08,
on one state reused across `evaluateAsync` runs: after a run that rejected, a run that resolves to
`20` reads `isError` `true`, and the first run's error, at return; once it settles, `isSuccess` is
`true` and `error` is still the first run's. The sync path shows the second half on a fresh state:
`safe(() => fail())` returns `0` with `isSuccess` `true` and `error` the throw `safe` caught.

**Not scheduled, and nothing downstream needs it.** `eval-signals` does not read `state.result` at
return: the Phase 5 plan's § 3.4 settles every outcome, a walk failure included, through the
promise. Whether a nested walk gets its own result, and whether `start()` resets one, is a behaviour
change on a published path — what `state.result` reports mid-walk and between return and
settlement — so it is a decision before it is a fix.

*Recorded*: this entry; [`signals/phase-5-plan.md`](signals/phase-5-plan.md) § 1.2 finding 1 and
§ 8 q5.
*Verified*: measured 2026-10-08 against the gate-built `eval-core` bundle, by scripts outside the
repo — P7 in that plan's § 1.3, and the reused-state and sync-path cases above. `eval-core`'s source
is the same at cc0761e and 9d5715d.

<a id="a28"></a>
## A28 — `scoped` is documented as a scope pushed during this walk; the code asks the whole scope stack

**Package** core · **Kind** docs · **Status** **Retired — fixed 2026-10-10**, documentation
comments only; released 2026-10-10 in `eval-core` 0.11.1, tagged 7ee65fc. Was Open

*Fixed* 2026-10-10. The docblocks now say what the code asks: a read is `scoped` when any scope on
the context's scope stack binds the name when it is read, whoever pushed it. That is an arrow call's
parameters, the lexical scope `program.ts`, `block-statement.ts` or `for-statement.ts` pushes, or a
scope a caller pushed with `EvalContext.push` before the walk, which is how `eval-signals` binds
`abortSignalKey`. `priorScopes` stay excluded, for the lifetime reason the comments already gave.
Five docblocks: the four below, and `EvalContext.getFromScopes`, which this entry did not name. Its
"the scopes pushed during this evaluation" is the same claim, in a docblock that names the flag.
`emitRead`'s last paragraph also said the stack is empty for any expression without an arrow
function. `program.ts` pushes a scope at the root of every walk through `EvalService`, so it now
says the stack is empty only for a walk that does not start at a `Program` and has nothing pushed by
its caller, and keeps the point that the length check short-circuits that case.

*Verified*: comment tokens only. TypeScript's scanner, trivia skipped, gives the same token stream
before and after in all four source files; run against `identifier.ts` before f96f1d0, the same
check diverges at token 49, so it does see a code change. Every `+` and `-` line of `git diff -U0`
over them is a comment line. `grep` finds no "during this walk", "during this evaluation" or
"pushed during" in the four. The built `.d.ts` against HEAD's build: four hunks, 30 lines, every one
a comment line, in `getFromScopes`, `hasInScopes`, `EvalReadEvent.scoped` and
`createDependencyTracker`; `emitRead`'s does not ship. The fix was expected to change
`EvalReadEvent.scoped`'s alone. The other three are on published symbols too, and their JSDoc ships
with them.

**The entry as it stood:**

`identifier.ts`'s doc comment (`:26`) says a read's `scoped` flag marks a name bound by a scope
pushed *during this walk*. The code asks `EvalContext.hasInScopes` (`:43-45`), which searches the
whole scope stack, so a scope pushed before the walk is flagged too.

`eval-signals` relies on the code, not the comment. Phase 5 step 3's `abortSignalKey` binds each
run's `AbortSignal` as a scope pushed before the walk ([`signals/phase-5-plan.md`](signals/phase-5-plan.md)
§ 3.6). Its read is flagged `scoped`, and the dependency tracker's rule 1 drops it, so the key never
reaches `dependencies` — step 3's criterion 4, met by the tracker alone, with no filter in
`eval-signals`. If the code were tightened to match the comment, the key would appear in
`dependencies`, and the criterion-4 cases ("dependencies (step 3 criterion 4)" in
`eval-signal-async.spec.ts`) would catch it.

The same narrower wording is in three more docblocks, read rather than measured:
`EvalReadEvent.scoped` (`eval-hooks.ts:71`, "a scope pushed *during this evaluation*"), which ships in
the published `.d.ts`; `EvalContext.hasInScopes` (`eval-context.ts:292`); and the tracker's rule 1
(`dependency-tracker.ts:49-50`).

**Fix**: correct the comment to what the code asks — a scope on the stack when the name is read,
whoever pushed it — and the three above with it. Documentation only: no behaviour changes, and the
`.d.ts` differs in a documentation comment.

*Recorded*: this entry; Phase 5 step 3's report, under "noticed, not fixed". Opened 2026-10-09 by
Phase 5 step 3.
*Verified*: Phase 5 step 3's criterion-4 probe, 2026-10-08, on the working tree committed as dafe5f3:
rule 1 disabled in `dependency-tracker.ts`, then reverted, turned both criterion-4 cases red with
`"abort"` in `dependencies` — so the key is dropped as a `scoped` read, which the comment says it
is not.

<a id="a29"></a>
## A29 — `CompilerService` keys a compiled AST by type, start, end and `toString()`

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-10**; released 2026-10-10 in
`eval-core` 0.11.1, tagged 7ee65fc. Was Open

*Fixed* 2026-10-10. `compile` and `compileAsync` cache a string only. Any other input — an AST, or
nothing — is compiled on every call and never enters `_compilationCache`, and `generateCacheKey`
takes a string. Not the entry's `WeakMap`: compiling a node is `evaluate.bind(null, node)`
(`functions/compile.ts`), so a cache keyed by the node's identity would save one `bind` and add a
second map to keep in step with the LRU and the TTL. A string is cached as before, under the same
key. The defect came in with c087f69, so every published `eval-core` from 0.2.1 to 0.11.0 is
affected, 0.10.1 included; a string input never was.

*Verified*: test-first, four cases in `compiler.service.spec.ts`, "AST inputs": two ASTs of one shape
and span, `a * b` and `c * d`, each a `Program` from 0 to 5, through `compile` and through
`compileAsync`, over `{ a: 1, b: 3, c: 3, d: 4 }`; one text parsed twice, two node objects, each
correct through both; and the control, a string compiled twice returning one function by identity,
through both. Before the fix, the two shape cases failed, `12` expected and `3` received; the other
two passed. Wrong implementations, each against the whole spec: the original key — both shape cases
red, nothing else; a key of type, start and end without `toString()` — the same two; the bypass in
`compile` only, `compileAsync` on the original key — the async shape case alone. No other case in the
suite compiles an AST through the service.

The fix's grep for other keys built from an object's shape found two, neither in `CompilerService`:
[A31](#a31), the case-insensitive property cache, live, and fixed since; and [A32](#a32), the
disabled visitor result cache.

**The entry as it stood:**

`CompilerService.compile` and `compileAsync` accept an AST as well as a string, and cache the compiled
function under `generateCacheKey` (`compiler.service.ts:108-120`), which for a node is `ast:`, its
type, a JSON of its type, start and end, and `expression.toString()`. An acorn node does not define
`toString`, so the last part is `[object Object]` for every node, and any two ASTs with the same root
type and span share one key.

Measured: `compile(parse('a + b', defaultParserOptions))`, then
`compile(parse('c * d', defaultParserOptions))`, returned the same function, under the key
`ast:Program:{"type":"Program","start":0,"end":5}:[object Object]`; `simpleCall` of the second over
`{ a: 1, b: 2, c: 3, d: 4 }` gave `3`, not `12`. A silent wrong answer, for up to the cache's
10-minute TTL, to any caller that compiles ASTs it parsed itself.

**Fix**: key a node by identity — a `WeakMap` beside the string cache — rather than by a description
of it. Nothing in this repository compiles an AST through the service: `eval-signals` passes strings,
and `eval-forms` uses the free `compile`.

**Why not Phase 9**: its design passes `CompilerService` strings only, and its step 3, which rewrites
the string key, is told to leave the AST branch alone. The finding does close one of that plan's
options, "parse it yourself and compile the AST" (§ 3.1, option A).

*Recorded*: this entry; [`colon-identifiers/phase-9-plan.md`](colon-identifiers/phase-9-plan.md) § 1.2
finding 7. Opened 2026-10-10 by the Phase 9 plan.
*Verified*: measured 2026-10-10 at af81e24, with a throwaway spec deleted the same day (that plan's
§ 1.3, P8).

<a id="a30"></a>
## A30 — `ParserService.parserOptions` reaches the services for no acorn option

**Package** core · **Kind** decision · **Status** **Retired — decided 2026-10-29: documented**;
released 2026-10-30 in `eval-core` 0.14.1, tagged 95932e6, documentation only. Was Open. Opened 2026-10-10 by the Phase 9 plan

*Decided* 2026-10-29, as a one-commit item: `ParserService.parserOptions` keeps its behaviour, and its
JSDoc says what it configures. Making the services honour the setter would change behaviour on a
published path, so that change is not made. The getter's JSDoc says it returns the constructor's
options or the last value given to the setter. The setter's says:

- the value configures direct `ParserService.parse` calls, which merge their own options over it,
  the call's key winning, for every key but `cacheSize`;
- `EvalService`, `CompilerService` and `DiscoveryService` pass their own options on every parse, and
  those carry every key of `defaultParserOptions`, so for each of them the service's key wins,
  `cacheSize` again aside;
- only `cacheSize` and a key `defaultParserOptions` does not carry reach them through the setter,
  and `colonIdentifiers` is the one the README relies on;
- `cacheSize` is read from this value alone, never from a call's or a service's options. It sizes
  the parse cache once, at construction, and a later value does not resize it. Whether a parse uses
  the cache is read from it on every parse, so a later falsy one stops every parse using the cache,
  the services' included.

The item's prompt said "`cacheSize` is read once, at construction". That is true of the cache's size
and not of the key: `parse` reads `cacheSize` again on every call to decide whether to use the cache.
The JSDoc says both, and witness cases (e) and (f) pin them.

**`cacheSize` is the exception, found by the code review.** The first draft said the call's key wins
and that only a key `defaultParserOptions` does not carry reaches the services, and both were false
for `cacheSize`. `parse` reads it from `this.parserOptions` alone (its `isCache`), and the
fingerprint leaves it out, so a call's own `cacheSize`, `DiscoveryService`'s `undefined` included,
changes nothing. Meanwhile the setter's falsy one stops the services' parses using the cache too. No
case covered that leg; (g) and (h) were added for it.

No code changed, and nothing on the published surface but the two JSDoc blocks. After the build the
`.d.ts` and `fesm2022/zvenigora-ng-eval-core.mjs` each carry the new text, so the item ships in the
next release as documentation, with an `[Unreleased]` line in `eval-core`'s CHANGELOG.

*Verified*: re-measured first, since the entry was measured at af81e24, before A26's fingerprint and
Phase 9. Twelve cases in `parser.service.spec.ts`, "ParserService.parserOptions configures direct parse
calls (A30)", a fresh root injector each, so the root `ParserService`'s cache serves no AST parsed
under other options. The setter is given the current options with `allowAwaitOutsideFunction: true`,
`ecmaVersion: 2022` and `colonIdentifiers: true`. Every case agreed with the entry.

| Case | Claim | Its setup check, where the claim would be false |
| :--- | :--- | :--- |
| (a) | the setter configures a direct parse, and the getter returns its value | `parse('await q')` is a `SyntaxError` before the setter |
| (b) ×3 | a key `defaultParserOptions` carries loses to each service's own options: `Unexpected token (1:6)` from `simpleEval`, `compile` and `extract` | the key is in `defaultParserOptions`, and a direct parse of the same text succeeds under the setter |
| (c) ×3 | a key `defaultParserOptions` lacks reaches each service: `3` from `simpleEval` and from `simpleCall` over `{ 'Q1:1': 2 }`, and `extract` finds `Q1:1` | the key is not in `defaultParserOptions`; before the setter, the walk refuses the labelled statement and `extract` finds no identifier |
| (d) | a per-call key beats the setter on a direct parse | without the per-call key, the setter's value parses the text |
| (e) | a later `cacheSize` does not resize the cache | a cache of one would evict the first of two texts |
| (f) | a later falsy `cacheSize` stops parses using the cache | the cache serves a second parse before the setter |
| (g) | a call's own falsy `cacheSize` does not stop a direct parse using the cache | read from the merged options, `cacheSize: 0` would bypass the cache |
| (h) | `DiscoveryService`'s own `cacheSize: undefined` changes nothing, and the setter's falsy one reaches it | its parses are served from the cache before the setter |

Two hand-written values were corrected when they ran. Before the setter, case (c) expected `simpleEval`
to give something other than `3`; it throws `Unsupported statement type: LabeledStatement`, which
is now asserted. `extract` was expected to find the label `Q1`; it finds nothing.

Probes, each applied alone against `parser.service.spec.ts` only and reverted by hand, run on the
final twelve cases:

| Probe | Predicted red | Observed red |
| :--- | :--- | :--- |
| P1: `parse` merges `{ ...options, ...this.parserOptions }`, the setter winning | 19: (b) ×3, (d), (c) on `EvalService` and `CompilerService`, and 13 existing cases | the same 19 |
| P2: the setter ignores every write after the constructor's | 13: (a), (b) ×3, (c) ×3, (d), (f), (h), and 3 existing cases | the same 13 |
| P3: the setter rebuilds the cache from a truthy `cacheSize` | (e) | (e) |
| P4: `parse` uses the cache whenever one exists | (f), (h) | (f), (h) |
| P5: `parse` reads `cacheSize` from the merged options | (g), (h), and criterion 5's "cacheSize is no part of the key" | the same 3 |

- **The services' leg of the falsy `cacheSize`** is witnessed through `DiscoveryService` alone. Only
  its result shows whether an AST was cached; `EvalService` and `CompilerService` reach the same
  `isCache` through `BaseEval.parse`.
- **P1 on the first four cases.** Run against an earlier form of the cases, P1 was predicted to turn
  (b) and (d) red, as the item's prompt said. It turned (c) red too, at its setup check. Under P1 the
  service's own `extractExpressions: true` beats `EvalService`'s `false`, so the labelled statement
  extracts to nothing and `simpleEval` gives `undefined` instead of refusing it. `DiscoveryService`'s
  (c) row stays green under P1 for the same reason: its "before" is already no identifier.
- **The 13 existing cases under P1** are the per-call cases of the A26 and Phase 9 describes. The
  service's own options spread acorn's `defaultOptions`, so their `null` callbacks and `program`,
  and their `extractExpressions: true`, beat every per-call value.
- **The three existing cases under P2** are the ones that write through the setter: criterion 3, the
  key present as `undefined`, and the callback on the service's own options.
- **P2 is not a literal no-op setter**, which would break construction, since the constructor
  installs its options through the setter.
- **(b) and (d) go red under P2 as well as P1**, which the prompt did not predict, because each
  checks its own setup: under P2, the setter-in-effect parse fails.

| Claim | Witness, red when it is false |
| :--- | :--- |
| JSDoc: the getter gives the constructor's options or the last value given to the setter | (a)'s `toBe(options)`; P2 |
| JSDoc: the setter configures direct `ParserService.parse` calls | (a); P2 |
| JSDoc: the call's key wins, for every key but `cacheSize` | (d); P1, and (g); P5 |
| JSDoc: the three services pass their own options, and their key wins, `cacheSize` aside | (b) ×3; P1, and (h); P5 |
| JSDoc: only `cacheSize` and a key `defaultParserOptions` does not carry reach them, `colonIdentifiers` among them | (c) ×3; P2, and (h); P2 and P4 |
| JSDoc: `cacheSize` is read from this value alone | (g), (h) and criterion 5; P5 |
| JSDoc: `cacheSize` sizes the cache once, at construction | (e); P3 |
| JSDoc: a later falsy `cacheSize` stops every parse using the cache, the services' included | (f) and (h); P4 |
| CHANGELOG: the same claims, and "no behaviour changes" | the rows above; no source line but the JSDoc differs from 4bcb221, and the 3154 earlier cases pass at the gate |
| CHANGELOG: the JSDoc reaches the `.d.ts` and the bundle | a grep of both after the build |

The sweep for claims the decision makes false: [`eval-core`'s README](../modules/eval-core/README.md),
§ Colon-joined names, says that setting `ParserService.parserOptions` to a new object makes "every
later parse or compile" follow it. In that section the subject is `colonIdentifiers`, which (c)
shows reaches every service, so the sentence is true and is not changed. Its example reads the
getter, `parser.parserOptions.colonIdentifiers`, and is unaffected. The other mentions of the
setter, in `compiler.service.ts`, `parse-fingerprint.ts` and `colon-identifiers.provider.ts`, are
about the cache key and reading the provider, and stay true. The CHANGELOG's history entries stay as
written.

The three links in the Phase 9 plan and its summary that pointed at this entry in `backlog.md` are
re-pointed here. That was widened at the item's gate, as was done for [A26](#a26) and [A29](#a29).

**The entry as it stood:**

`EvalService`, `CompilerService` and `DiscoveryService` parse through `BaseEval.parse`, which passes
their own options per call — `defaultParserOptions`, or a copy of it (`base-eval.ts:41`). Those carry
all of acorn's `defaultOptions`, 23 keys in all, and `ParserService.parse` lets a per-call key win
(`parser.service.ts:123`). So a value set through `ParserService`'s public `parserOptions` setter is
overridden, on every service path, for every key acorn defines; it reaches only callers of
`ParserService.parse` itself.

Measured: with the setter carrying `allowAwaitOutsideFunction: true`, `preserveParens: true` and
`colonIdentifiers: true`, the options `simpleEval` handed `acorn.parse` held `null`, `false` — the
defaults — and `true`; `simpleEval('await q')` still threw.

**The decision**: whether the setter is meant to configure the services. If it is, the services'
per-call options should stop restating acorn's defaults; if not, its JSDoc should say it configures
direct `ParserService.parse` calls only. Either way the Phase 9 plan relies on the half that works —
a key `defaultParserOptions` does not carry reaches every service — and on `defaultParserOptions`
never carrying `colonIdentifiers` (§ 1.2 finding 4).

*Recorded*: this entry; [`colon-identifiers/phase-9-plan.md`](colon-identifiers/phase-9-plan.md) § 1.2
finding 4.
*Verified*: measured 2026-10-10 at af81e24 by spying on `acorn.parse`, with a throwaway spec deleted the
same day (that plan's § 1.3, P6).

<a id="a31"></a>
## A31 — The case-insensitive property cache keys an object by its key count and first five keys

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-10**; released 2026-10-10 in
`eval-core` 0.11.1, tagged 7ee65fc. Was Open

*Fixed* 2026-10-10. The cache is a `WeakMap` from the object to its answers, by lower-cased search
key, together with the object's own-key count when they were made. A cached key is returned only
while it is still an own property of the object, which `hasOwnProperty` checks without a scan; a key
deleted or renamed since is scanned for again. A cached miss stands while the own-key count is
unchanged, and a changed count makes the object's answers afresh. The one change it does not see is a
key added in the same interval as another is deleted, which leaves the count as it was, so a cached
miss can outlive it; catching that would mean comparing every name on every miss. *Noted 2026-11-01*, as
step 2 of the [A33 plan](a33/plan.md): [A33](#a33) made that comparison, and a cached miss now stands only
while the object's own names are the ones it was made from. An entry lives as long as its object, so nothing one object answered is read for another, and the old five-minute expiry
and thousand-entry bound go with the shape key. `getPropertyLookupCacheStats` now counts the entries
made since the last clear, the one figure a `WeakMap` can give; only `performance.spec.ts` reads it,
and no barrel exports the module.

**Kept, not removed.** The three strategies called directly, interleaved in one process, eleven runs
of each, in two sessions; the lowest time per lookup, old shape key / identity / no cache:

| Lookup | Old shape key | Identity | No cache |
| :--- | ---: | ---: | ---: |
| 3-key object, hit | 546–2,180 ns | 54–115 ns | 2,384–8,075 ns |
| 50-key object, hit on the last key | 2,564–3,582 ns | 55 ns | 125,508–486,409 ns |
| 50-key object, miss | 4,506–4,539 ns | 1,508–1,590 ns | 121,510–122,640 ns |
| 1000-element array, `list.map` | 47,215–47,508 ns | 25,872–26,205 ns | 2.48–2.57 ms |

Without a cache every read scans the object's names with `localeCompare`. `performance.spec.ts`,
three runs each: its two lookup cases and its benchmark took 12–13, 4 and 18–19 ms on the old cache
and 7–8, 2–3 and 13–14 ms on this one, and the whole spec 96–101 ms against 61–65 ms.

*Verified*: test-first. A regression table in `eval.service.case-variant-guard.spec.ts`, "after a
colliding cache entry, caseInsensitive: true": for each of the 15 spellings — the 12 upper-cased
`Object.prototype` names and the four spellings of `constructor` — the spelling is read first as data
from an object holding it, then from a second object with the same count and first five names, and
must be refused. All 15 were red on the old cache. And eight cases in `property-lookup-cache.spec.ts`:
two objects sharing their first five names, in both read orders; a fresh service after an earlier
one's objects; two objects whose names join alike with `_`; two objects holding the same names in
different orders; a key added after a cached miss; a cached key renamed away; and the control, one
object read twice resolving one key. The old cache failed the first four of those. Wrong
implementations, each against the cache, guard, carve-out and performance specs: the old key — the 15
rows and those four, 19 in all; a key of the count and every name — only the joined-names case, and
not the reordering case, since the order is part of the joined key; a cached key returned without the
own-property check — only the renamed-key case; a cached miss kept whatever the count — only the
added-key case.

**The entry as it stood:**

Under `caseInsensitive`, the member visitor asks `getCachedCaseInsensitiveProperty` which own key of
the object matches the name (`member-expression.ts:183`). The answer is cached under
`generateObjectHash` (`property-lookup-cache.ts:30-37`) — the object's own-key count and its first
five own property names — plus the lower-cased name. Two objects with the same count and the same
first five names share every entry, whatever their other keys are called. The cache is one instance
for the whole module (`:135`), so it is shared by every evaluation, every service and every injector
in the process; an entry lives five minutes from its last hit.

Measured, with `caseInsensitive`: over `two = { a, b, c, d, e, EXTRA: 'two' }`, `o.extra` is `'two'`.
After `o.extra` over `one = { a, b, c, d, e, Extra: 'one' }`, the same read over `two` is `undefined`
— the cached key is `Extra`, which `two` does not have — and so it is from an `EvalService` in a new
`TestBed` configuration. An object with five own keys or fewer is hashed on all its names, so two such
objects differ whenever their spellings do: `{ Name: 'x' }` and `{ NAME: 'y' }` read `'x'` and `'y'`.

**A collision can also turn a case-variant refusal into a silent `undefined`.** The prototype-pollution
re-check runs on whatever key the cache returns (`isDangerousProperty(foundKey)`,
`member-expression.ts:211`), and a key cached from another object is that object's spelling, not a
blocked name. Measured, for the 12 upper-cased `Object.prototype` names and the four spellings of
`constructor` in `eval.service.case-variant-guard.spec.ts`: each read is refused on a clean cache;
with a colliding entry primed — the same spelling read first as data from an object of the same
shape — each returns `undefined` instead, 15 of 15. The key read is the other object's non-blocked
spelling, so no blocked property is reached. Otherwise the wrong answer is a missing or misattributed
property, silently. The cache came in with c087f69, A29's commit, so every published version from
`eval-core` 0.2.1 is affected.

**Fix**: key the cache by the object's identity — a `WeakMap` — and decide what makes an entry stale
when the object gains or renames a key, since a hash of its names was the only invalidation it had; or
remove the cache. `performance.spec.ts` pins its existence ("should cache case-insensitive property
lookups", `:97`, and `propertyStats.size` at `:213`), so a removal changes those assertions
deliberately.

*Recorded*: this entry, by the grep the A29 fix ran for other keys built from an object's shape.
Opened 2026-10-10 by A29's fix.
*Verified*: measured 2026-10-10 at d839072 with a throwaway spec, deleted before A29's commit; the
refusal rows on A29's commit, with another, deleted the same day.

<a id="a32"></a>
## A32 — The disabled visitor result cache keys a node by a subset of it

**Package** core · **Kind** decision · **Status** **Retired — decided and deleted 2026-10-29**;
released 2026-10-30 in `eval-core` 0.14.1, tagged 95932e6, comments only. Was Open. Opened 2026-10-10 by [A29](#a29)'s
fix

*Decided* 2026-10-29, as a one-commit item: deleted, not redesigned. `visitor-result-cache.ts` is gone,
and so are the commented-out import and the two commented-out cache blocks, with their "Disable
visitor result caching" lines, in `binary-expression.ts` and `member-expression.ts`. The module was
disabled from the start: c087f69 added it with both call sites already commented out, so no
published `eval-core` ever called it, and nothing exported it. A redesign would have had no caller to
measure against. A future result cache starts from this entry: its key has to hold what the result
depends on, the node itself rather than a description of it, as [A29](#a29) found for the compiler's
cache, and every value of the context the node reads.

**What ships.** Measured on the production bundle, before and after. Before, at bb61c42,
`zvenigora-ng-eval-core.mjs` held 8 matches for `VisitorResultCache|generateNodeHash|CachedVisitorResult`,
on 6 lines, every one of them a comment: the commented-out import and blocks, which ng-packagr keeps.
The `.d.ts` held none. After, 0 and 0. The next release's bundle loses those comment lines and no
code, so the item ships in `eval-core`'s next release as documentation, with an `[Unreleased]` line
in its CHANGELOG. The item's prompt had predicted 0 before, as the witness that it shipped in no
package, and was widened at its gate to that CHANGELOG. The deletion did nothing else: the module's
own code, the class, its global instance and `generateNodeHash`, was never in the bundle, since only
`performance.spec.ts` imported it.

*Verified*: `performance.spec.ts` loses its import of the module, both `clearVisitorResultCache()`
calls and the five `getVisitorResultCacheStats()` reads with their `size` expects, in the four
former "Visitor Result Caching" cases and the `caseInsensitive` benchmark. The module they measured is
gone, so none of them could fail. Every evaluation-result expect stays, and so does the benchmark's
`propertyStats` expect. The describe is now "Repeated Evaluation", and its four cases are named for
what they check: the same result twice, for a binary expression, a member expression and a literal,
and a changed context re-read. No case was added or removed: `eval-core` 3154, `eval-signals` 444,
`eval-forms` 380. The commented blocks were not code, so the equivalence is the build and the full
suite.

The sweep for the dead claim, by `visitor result cach`, `visitor-result-cache`, `VisitorResultCache`
and `cache-key-includes-context` across the repository, and by `visitor.result.cach` as a regular
expression, which alone finds the spelling `visitor-result cache`: `CLAUDE.md`'s "exists but is deliberately
disabled … don't re-enable it without solving cache-key-includes-context", rewritten to say the cache
was deleted; this entry's index row, retired; [A29](#a29)'s mention above, kept as history, its link
re-pointed here; and two rows of [`phase-10-plan.md`](documentation/phase-10-plan.md) § 3.3, a design
record, kept as written, which name A32 in plain text. Nothing else.

**The entry as it stood**, but for one count corrected in place:

`visitor-result-cache.ts` keys a node by `generateNodeHash` — its type, its `name`, `value`,
`operator` or property name if it has one, and its start — and a context by a hash of its JSON, or for
an `EvalContext` its size and `Date.now()`. A node's operands are not in its key, so `a + b` and
`c + d` both hash as `BinaryExpression_+_0`. Measured: `setCachedVisitorResult` for `a + b` over
`{ a: 1, b: 2, c: 3, d: 4 }`, then `getCachedVisitorResult` for `c + d` over the same context, read `3`.

**Latent, not live.** Both call sites are commented out (`binary-expression.ts:163`,
`member-expression.ts:52`), and the module is imported only by `performance.spec.ts`, which asserts the
cache stays empty. `CLAUDE.md` says not to re-enable it without making the key include the context;
the node half of the key is a second reason, recorded nowhere until now.

**The decision**: delete the module and the spec's eight references to it, or redesign both halves of
the key before anything calls it. Nothing calls it today. (Corrected 2026-10-29 from "two": the spec
held an import, two clears and five reads, and the deletion removed all eight.)

*Recorded*: this entry, by the grep the A29 fix ran for other keys built from an object's shape.
*Verified*: measured 2026-10-10 at d839072 with a throwaway spec, deleted before A29's commit.

<a id="a33"></a>
## A33 — The case-insensitive property cache keeps a miss across a same-count key swap

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-11-01**; released 2026-11-02 in
`eval-core` 0.15.1, tagged 9e88d18. Was Open. Opened 2026-10-10, after the `eval-core` 0.11.1 tag, from a limit
[A31](#a31)'s fix documents

*Fixed* 2026-11-01, as step 2 of the [A33 plan](a33/plan.md). The cache entry keeps the own-key
names its answers were made from, the array the miss path already lists, in place of their count.
A cached miss stands only while the object's own names are those names, in the same order, each
compared with `===`; any difference, a key added as another is deleted included, and the object's
answers are made afresh. The code is the plan's candidate B1, pinned by SHA-256, with its doc
comments rewritten. No exported shape or `.d.ts` change.

**The stale miss also skipped a refusal.** A case variant of a blocked own name that is not an own
property of the object's immediate prototype — `prototype` on a plain object, every blocked name but
`constructor` on an instance of a class that declares none of them, any on an object made by
`Object.create(null)` or `Object.create({})` — is found only by the own-name scan, since the
fallback reads the immediate prototype's own names alone. After a cached miss and the swap it read
`undefined`, and a write through it made a sibling key, where it is refused when no miss was cached.
The blocked property's value was neither returned nor written. Both are now refused: an expression
that read `undefined` there now throws.

**Its cost in memory**, recorded rather than designed out (the plan's D1 and § 7): the entry keeps
the names array for as long as its object lives, for every object a `caseInsensitive` member access
with a string key reaches, where every lookup that was not a cached hit used to drop it after the
call. About 8 to 9 bytes per own name, and about 32 per index name of an array of a million elements.

**The evidence** is the plan's [§ 1.3](a33/plan.md#13-measurements-run-for-this-plan) and
[§ 1.4](a33/plan.md#14-the-measurements): the probe rows on the production bundles of 509b007 and
B1, the write and guard legs among them, and the timed runs under rules written before them, in
which B1 cost +1.6% on a miss on a 50-key object and +1.4% on `a.map` over a 100-element array,
against a +10% rule, with the hit path, unchanged, at −1.0%; and the memory measurement, made after
the decision and outside its rule.

Nine rows, written first and run on the unfixed code:

| Row | Spec | Unfixed | Fixed |
| :--- | :--- | :--- | :--- |
| R1: `o.C` after `delete o.a; o.c = 3`, a miss cached | `property-lookup-cache.spec.ts` | red: `undefined` | `3` |
| R2: `w.C = 9` after the same swap; `Object.keys(w)`, `w.c` | the same | red: keys `b`, `c`, `C` | `9`; `b`, `c`; `9` |
| R3: `u.C += 1` after the same swap | the same | red: `NaN` | `4`; `b`, `c`; `4` |
| R4: `y.CONSTRUCTOR`, before and after an own `constructor` takes `a`'s place | `eval.service.case-variant-guard.spec.ts` | refused, refused | the same |
| R5: `y.CONSTRUCTOR = 1` after that swap; `y.constructor` | the same | refused; `7` | the same |
| R6r: plain `{ a: 1, b: 2 }`, `y.PROTOTYPE` read, then an own `prototype` of `7` takes `a`'s place; `y.PROTOTYPE`, `Object.keys(y)`, `y.prototype` | the same | `undefined` first; red: the read `undefined` | `undefined` first; refused; `b`, `prototype`; `7` |
| R6w: the same object and swap, its own; `y.PROTOTYPE = 1`, `Object.keys(y)`, `y.prototype` | the same | `undefined` first; red: the write not refused, a sibling key made | `undefined` first; refused; `b`, `prototype`; `7` |
| R7r, R7w: the same two over `Object.create(null)`, with `constructor` | the same | the same, red | the same |

Each refusal asserts its message, `Access to dangerous property "<name>" is blocked for security
reasons`. Probes, each applied alone to the fixed code and reverted, every `eval-core` case read:

| Probe | What it breaks | Red |
| :--- | :--- | :--- |
| P2-1 | `sameNames` reduced to its length test, the count check this replaces | 7: R1, R2, R3, R6r, R6w, R7r, R7w; nothing else |
| P2-2 | the read path's resolved-key re-check, `isDangerousProperty(foundKey)`, never true | 26: R4; R5 at its first line, the read that caches the miss; R6r and R7r, the read giving `7`; the guard spec's five advisory-chain rows and fifteen colliding-entry rows, and `eval.service.colon-identifiers.spec.ts`' two criterion 7 refusals. R6w and R7w stay green |
| P2-3 | `resolveMemberTarget`'s resolved-key re-check never true | 1: `assignment-target.spec.ts`' `o.CONSTRUCTOR = f()`, the check before the right side. R5, R6w and R7w stay green: `safeSetProperty` refuses with the same message |
| P2-3b | P2-3, and `safeSetProperty`'s `isDangerousProperty(key)` never true | 8: R5, R6w and R7w, the write succeeding; `assignment-target.spec.ts`' two `o.CONSTRUCTOR` rows and three in `variable-declaration.spec.ts`. R6r and R7r stay green |

The write refusals of R5, R6w and R7w are witnessed by the two write layers together, not by either
alone.
P2-2's prediction had R5 green: the guard probe it came from asserted no refusal before the swap, and
R5's first line is a read, which only the read path refuses.

**The entry as it stood**, with one correction appended:

Since A31's fix, `getCachedCaseInsensitiveProperty` keeps an object's answers until its own-key count
changes, and returns a cached miss while the count is unchanged (`property-lookup-cache.ts:59-65`). A
key added in the same interval as another is deleted leaves the count as it was, so the miss outlives
the new key: under `caseInsensitive`, a case variant of it is not found. The function's doc comment
says so (`property-lookup-cache.ts:37-38`): "Not caught: a key added in the same interval as another is
deleted, which leaves the count as it was, so a cached miss can outlive it."

Measured: over `x = { a: 1, b: 2 }`, `x.C` reads `undefined`, as it should. After `delete x.a` and
`x.c = 3`, `x.C` still reads `undefined`, while `x.c` reads `3`. Adding `c` without the delete changes
the count, and `x.C` reads `3`.

**Impact: a wrong `undefined`, never a skipped refusal.** On a cached miss the member visitor falls
back to the key as written, then to the prototype's names (`member-expression.ts:190-208`), so the read
returns `undefined` for the new key unless the spelling as written exists. The resolved-key re-check
(`member-expression.ts:211`) runs on whatever key that fallback reads: with an own `constructor`
swapped in the same way, `x.CONSTRUCTOR` was refused before the swap and after it.

*Corrected 2026-11-01*: the impact was wider than a wrong `undefined`. On the write path the miss
made a second own key: after the swap, `w.C = 9` wrote a new `C` beside `c`, and `u.C += 1` wrote
`NaN` to a new `C`. Measured at 509b007 on the production bundle (`write-probe-A.json`, in the
plan's pinned folder); earlier releases were not measured. And "never a skipped refusal" was false:
the paragraph's one fixture was a name the plain object's prototype holds, so the prototype scan
refused it either way. A blocked own name that is not an own property of the immediate prototype,
`prototype` on a plain object or `constructor` on an object made by `Object.create(null)` or
`Object.create({})`, read `undefined` after the swap and a write through it made a sibling key, the
blocked value neither returned nor written (`crit-A.json`, the same folder). The code review of the
fix measured an instance of a class that declares none of the blocked names the same way on the
unfixed bundle: every blocked name but `constructor` behaved so.

**Fix**: compare the own key names, not only their count, on every cached miss. The miss path already
lists them (`property-lookup-cache.ts:57`); the cost is a stored copy per object and the comparison,
on the path A31's measurements timed at 1.5 µs for a miss on a 50-key object. Measure it if this is
fixed.

*Recorded*: this entry; the doc comment at `property-lookup-cache.ts:35-38`, written by A31's fix
(8ace46d).
*Verified*: measured 2026-10-10 at 7ee65fc through `EvalService.simpleEval` with `caseInsensitive:
true`, with a throwaway spec deleted the same day. The fix: the nine rows above, red then green as
the table says, and the four probes; `eval-core` 3288 → 3297.

<a id="a34"></a>
## A34 — The parse fingerprint's memo does not see options written in place

**Package** core · **Kind** fix · **Status** **Retired — decided 2026-11-01: a documented limit**;
released 2026-11-02 in `eval-core` 0.15.1, tagged 9e88d18, documentation only. Was Open. Opened 2026-10-10 by [A26](#a26)'s fix,
Phase 9 step 1

*Decided* 2026-11-01, as step 3 of the [A33 plan](a33/plan.md): no code fix. The memo stays keyed by
the options objects' identity, and the limit is written where a consumer reads it: the
`ParserService.parserOptions` getter's JSDoc, `parse`'s `@param options`, a new JSDoc on
`defaultParserOptions`, and a sentence in the README's colon-identifier section after the setter's.
The contract each states is that a value written into an options object is not reliably seen;
replace the object instead. The getter's JSDoc and this entry give the mechanism. The memo holds one
digest per pair of objects, the service's options and the call's, built the first time the pair is
parsed. A later parse through a pair fingerprinted before the write keeps that digest: a text still
cached under it keeps its earlier reading, and a new text is parsed with the written values and
cached under it, as if the options had not changed. `EvalService` and `CompilerService` always parse
through one pair, passing `defaultParserOptions` itself. A parse through a new call-options object
builds its digest from the values as written, and so sees the write (W6). So does a parse of a text
evicted from `ParserService`'s cache since, read from the code, not measured: a text evicted by its
limit of 100 entries, or by its five-minute cleanup, which clears the cache when it is over 80% full,
is parsed again with the current values. A string `CompilerService` evicts, by its own limits, is
compiled again through `ParserService.parse` and the same pair, so it sees the write only if that
parse does; read from the code, not measured. Neither eviction is published: "not reliably seen"
covers it without stating the cache's policy. `parseFingerprint`'s and `CompilerService`'s doc comments keep
their text and point here. Freezing was not taken: it refuses a write a consumer can make today, a
breaking change, and does not reach a caller's own options object.

*Corrected before the step's commit*, by its code review: the first wording said a written value "is
not seen for a text parsed or compiled before", which a new call-options object makes false. W6
pins that half.

**The evidence** is the plan's [§ 1.4](a33/plan.md#14-the-measurements). Its candidate V, a memo
entry that keeps a snapshot of both objects' keys and values and checks it on every lookup, flipped
every symptom below on the production bundle (`probe-V.json`), and cost +7.0% on
`EvalService.simpleEval('a + 1', { a: 1 })`, 12 of 12 positive, about 0.4 µs a call, in the rerun
its rules required after run 1 was void on that path. The rule, written before any timed run, shipped
V at +5% or less.

Six witness rows pin the documented contract, green on the code as it is, each measured first on
the production bundle (`a34doc-A.json` and `a34doc2-A.json`, in the plan's pinned folder):

| Row | Spec | Claim | Assertions |
| :--- | :--- | :--- | :--- |
| W1 | `parser.service.spec.ts` | the getter's object, a text parsed before | `parse('k + 1')` a `BinaryExpression`; `parserOptions.extractExpressions = false` written in place; `parse('k + 1')` still a `BinaryExpression` |
| W2 | the same | the getter's object, a text parsed after | after the same write, `parse('k + 2')` a `Program`; `parse('k + 2', { extractExpressions: true })` served that `Program`; `parse('k + 3', { extractExpressions: true })` a `BinaryExpression`, the control |
| W3 | the same | an object passed again | `o = { extractExpressions: true }`; `parse('k + 4', o)` a `BinaryExpression`; `o.extractExpressions = false`; `parse('k + 4', o)` still a `BinaryExpression` |
| W4 | `compiler.service.spec.ts` | compiled strings | `compile('Q1:1 == 1')` throws `Unsupported statement type: LabeledStatement` when called; `colonIdentifiers = true` written into `ParserService`'s object; `compile('Q1:1 == 1')` the same function, still throwing; `compile('Q1:1 == 2')` with `{ 'Q1:1': 2 }` is `true` |
| W5 | `eval.service.spec.ts` | `defaultParserOptions` | `simpleEval('await p', { p: 1 })` throws `Unexpected token (1:6)`; 2022 and `allowAwaitOutsideFunction` written in; `simpleEval('await q', { q: 1 })` is `1`; both written back; `await q` still `1`, `await r` throws again; restored in a `finally` |
| W6 | `parser.service.spec.ts` | not reliably: a new object sees the write | after `parse('k + 1')` and the getter's `extractExpressions = false` written in place, `parse('k + 1')` a `BinaryExpression`, and `parse('k + 1', {})` a `Program` |

The setter's rows, `parser.service.spec.ts`' and `compiler.service.spec.ts`' "criterion 3", are the
other contrast: a new object installed through the setter is seen, for a text parsed before as for
a new one. A memo validated by value, V, fails W1–W5, each at its own claim's line; it also fails
W6, but only at W6's first line, which repeats W1's read, and W6's own line, `parse('k + 1', {})` a
`Program`, holds under V, which sees the write too. W6's claim is witnessed against a cache keyed by
the text alone, which fails it at that line, and fails the setter's rows. The probe,
`parse-fingerprint.ts` made to the pinned V's code and reverted by hand: W1–W6 red as just said, and
every other case green but one. The exception was F10's "allowlists no name
the package README names", red with or without the probe: the README's new code span documents
`defaultParserOptions`, so its allowlist entry in `export-list.spec.ts` came off.

**The entry as it stood**:

A26's fix keys `ParserService`'s cache on a fingerprint of the parse-relevant options, built once per
pair of option objects, the service's `parserOptions` and the call's, and remembered by identity
(`parse-fingerprint.ts`, `parseFingerprint`). A change made by writing into one of those objects keeps
the old fingerprint. Three kinds of object are open to it: the one the `parserOptions` getter returns,
written in place rather than replaced through the setter; an options object a direct
`ParserService.parse` caller passes again after writing into it; and the exported
`defaultParserOptions`, which `EvalService` and `CompilerService` pass on every parse.
`parseFingerprint`'s doc comment says so.

Measured: (a) after `ParserService.parse('k + 1')`, a `BinaryExpression`, and
`parserOptions.extractExpressions = false` written in place, `parse('k + 1')` was still a
`BinaryExpression` and `parse('k + 2')` a `Program`. That `Program` is cached under the old
fingerprint, so a caller whose own options produce that fingerprint is served it:
`parse('k + 2', { extractExpressions: true })` returned the `Program`, where
`parse('k + 3', { extractExpressions: true })` returned a `BinaryExpression`. (b) With
`defaultParserOptions` written in place to `ecmaVersion: 2022` and `allowAwaitOutsideFunction: true`,
`EvalService.simpleEval('await p')` returned a promise; with both values written back, it still did.
The permissive AST stays cached under the default fingerprint, which is A26's own symptom. (c) With
`o = { ecmaVersion: 2020 }`, `parse('await p', o)` threw a `SyntaxError`; with `o` written in place to
`ecmaVersion: 2022` and `allowAwaitOutsideFunction: true`, `parse('await p', o)` was an
`AwaitExpression`, and so was `parse('await p', { ecmaVersion: 2020 })`, which shares `o`'s old
fingerprint.

**No worse than before A26's fix**: with the text-only key, every read above gives the same answer.
Cached text is served with the old options, and new text is parsed with the new ones. Nothing in this
repository writes into either object (`git grep`).

**A second memo, since Phase 9 step 3.** `CompilerService` keys a compiled string on the same
fingerprint, over `ParserService.parserOptions` and its own per-call options, in a memo of its own, so
a write in place into either leaves a string it compiled before serving the old function. Read, not
measured. No worse than before either: its key was the text alone, and ignored every change.

**Fix, if ever**: freeze the options the service stores, or validate the memo cheaply, for instance
by comparing a stored copy of the values on each lookup. Freezing `defaultParserOptions` or the
getter's object would refuse a write a consumer can make today; a comparison runs on every parse,
on the path the memo exists to keep cheap. Measure it if this is fixed.

*Recorded*: this entry; `parseFingerprint`'s doc comment, written by A26's fix.
*Verified*: measured 2026-10-10 on A26's fix, uncommitted on 6e7fafb, through `ParserService.parse`
and `EvalService.simpleEval`, with throwaway specs deleted the same day; (c) after the step's review
found the per-call case.

*Corrected 2026-11-01*: (b)'s "returned a promise" is what the sync path gave up to 0.14.1, when an
`await` handed the walk a promise; since 0.15.0 it gives its operand itself, so W5 reads `1`. The
cached reading the measurement showed is unchanged. "Read, not measured" of the second memo: W4
measures it. And "Three kinds of object are open to it" holds only for a pair parsed before the
write: a new call-options object sees it (W6).

<a id="a35"></a>
## A35 — A dangerous function value reachable from the context is callable past the name-based call sandbox

**Package** core · **Kind** decision, security · **Status** **Retired — fixed 2026-10-18**, as steps
2, 4, 7 and 8 of the [A35 plan](a35/plan.md). Steps 2 and 4 released 2026-10-17 in `eval-core`
0.12.1, tagged 7cc8d30, as partial hardening; steps 7 and 8 released 2026-10-20 in `eval-core`
0.13.0, tagged f7f27f7; advisory
[GHSA-qrqj-3445-3rjx](https://github.com/Zvenigora/ng-eval/security/advisories/GHSA-qrqj-3445-3rjx).
Was Open

*Fixed* 2026-10-18, when its last open route, [A39](#a39), closed. Four steps, each its own commit:
- **Step 2 (0.12.1)**: the call, `new` and tag sites refuse a dangerous function by its **value**,
  against an identity set of the realm's own dangerous functions, whatever name it was reached by. A
  bound function whose name, stripped of its `bound ` prefixes, is a listed name is refused too.
- **Step 4 (0.12.1)**: one funnel at `pushVisitorResult` refuses such a value at every read the walk
  makes, outside the callee and `typeof`'s operand. So it cannot be handed to native code as an
  argument, a receiver, an element, a branch or a result.
- **Step 7 (0.13.0)**: `this` evaluates only as the object of a member access, and is refused
  anywhere else.
- **Step 8 (0.13.0)**: a function the context holds is called with a guarded view of the context,
  never the context or the object behind it. That closes the routes that reached native code with no
  value on the walk's stack at all.

**What stays open is a limit, not this entry**: a container the host itself provides, spread by the
expression into a native call, hands its elements to native code without the walk pushing them. The
plan's § 8 q2 decided against a shallow check on it, and `SECURITY.md` states it as a limit. The
host's mitigation holds in every version: place no listed function in the context, nor an object
from which one is reachable.

*Verified*: test-first in every step, each fix probed by removing it, the failures read case by
case. The plan's § 4 records each step's cases, probes and counts. In brief:
- **step 2**: `eval.service.dangerous-values.spec.ts`, the C cases and S1;
- **step 4**: the V cases, with each exemption probed widened and narrowed;
- **step 7**: `eval.service.this-position.spec.ts`, P1, P2, G1, E1–E9, H1–H2 and O1–O5;
- **step 8**: `eval.service.context-receiver.spec.ts`, R1–R4, B1–B3, S2–S5 and N1–N4, with every R
  case red against step 7's commit and against the guard removed.

**The entry as it stood:**

**The class.** The call sandbox (`call-expression.ts`) refuses a call in three ways:
- by the callee's **name** as the expression writes it, against fourteen names;
- by **identity** only for `Function`, and only when `Function` is the callee;
- by the **source text** of a callee that is not native.

So a dangerous function *value* — `eval`, `Function`, a timer, any other function the list names —
that the context holds, or that is reachable from it, is callable whenever the call does not name
it. The expression's author chooses how, not only the host.

Measured 2026-10-14 against the built `eval-core`. `eval` was in the context under its own name, and
`eval("1+1")` is refused:

| Route | Expression | Result |
| :--- | :--- | :--- |
| Alias | `run("1+1")`, with `eval` bound as `run` | 2 |
| `call` | `eval.call(null, "1+1")` | 2 |
| `apply` | `eval.apply(null, ["1+1"])` | 2 |
| `bind` | `eval.bind(null)("1+1")` | 2 |
| `Function` through `call` | `Function.call(null, "return 7")()`, with `Function` bound | 7, where `Function("return 7")()` is refused |
| A native callback | `["1+1"].map(eval)` | `[2]` |
| `Reflect.apply` | `Reflect.apply(eval, null, ["1+1"])`, with `Reflect` bound | 2 |
| A promise callback | `Promise.resolve("1+1").then(eval)`, with `Promise` bound | resolves to 2 |
| A host function the source test refuses | `host.call(null)` | runs, where `host()` is refused |

In each route, the function the sandbox checks is a native method, `call`, `apply`, `bind`, `map`,
`Reflect.apply` or `then`, or a value under a name not on the list. The dangerous function is an
argument or a receiver, which no check reads. The write policy already follows `call`, `apply` and
`bind` to their target ([C5](#c5)); the call checks do not.

**The reach** is bounded by the context: the target must be something the context holds, or
something reachable from it. **The host's mitigation**, stated in `SECURITY.md`: never place `eval`,
`Function`, the timers or any other member of the call sandbox's list in the context, under any
name, nor an object from which one is reachable.

**A candidate direction, not a decision**: refuse at value resolution, not at the call, by identity
against the real globals. When an identifier, a member read or a scope resolves to the realm's own
`eval`, `Function`, a timer or another listed global, refuse there, whatever the name. The value then
never reaches a call, an argument or a callback, and every route above closes at once. What it leaves:
- **`bind`'s loss of identity.** `eval.bind(null)` is a new function, and nothing in the language
  recovers its target. Within an expression, reading `eval` to bind it is already refused. But a
  bound dangerous function the host places in the context matches nothing, and needs a decision of
  its own: refuse `bind` on a listed value, or accept that a host-made bound function is the host's.
- **Which realm.** The real globals are this realm's, read once. A function from another realm, such
  as an iframe's `eval`, has another identity.
- **What a host loses.** A host that today exposes `setTimeout` on purpose loses it. That is a
  behaviour change.

**The release is shape (i)**, chosen 2026-10-16 (the [A35 plan](a35/plan.md)'s § 2):
- **0.12.1 first, as partial hardening**, released 2026-10-17, tagged 7cc8d30. Both downstream
  peer ranges admit it: `eval-signals`'
  `>=0.11.0 <0.13.0` and `eval-forms`' `>=0.12.0 <0.13.0`. The route through `this` ([A39](#a39))
  and a host container are stated limits.
- **Then 0.13.0 closes `this`.** One advisory follows it.

*Recorded*: this entry; `SECURITY.md`, "Dangerous function values", which since the A35 plan's step 5
states the refusals as protections and the routes still open as limits. Until then it recorded this
entry under "Documented limits".
*Verified*: found by the code review of Phase 10 step 2. Measured on 2026-10-14 against
`dist/modules/eval-core` built at 3f00e3c plus that step's uncommitted spec, with no library change.
The measurement used throwaway scripts outside the repository that called `evaluate(parse(…),
EvalState.fromContext(…))` and awaited the result. The cause is at `call-expression.ts:181-196`: a
member call passes the property name as the checked name, and `safeCall` checks only the function it
is handed.

**Planned**: [`docs/a35/plan.md`](a35/plan.md), steps 2 and 4. [A36](#a36) was
its step 1 and [A37](#a37) its step 3, both fixed 2026-10-15. The plan measures
more routes than this entry's table: a member, a call result, destructuring, `this`, a scope
namespace, `(0, eval)`, `(c ? eval : f)`, a parenthesised callee, a host container, and a case
variant under `caseInsensitive`.

Step 4's code review found two things, each now its own entry:
- **[A39](#a39)**: a route the funnel cannot see, through `this`, by which native code reaches a
  listed function the context holds. Its detail is in advisory
  [GHSA-qrqj-3445-3rjx](https://github.com/Zvenigora/ng-eval/security/advisories/GHSA-qrqj-3445-3rjx),
  and its probes are regression cases in five `eval-core` specs, listed in [A39](#a39).
- **[A40](#a40)**: under the funnel, a postfix update of a listed function writes, then throws.

So A35 stays open until the route through `this` is closed. It retires with A39, in the plan's step 8.

<a id="a36"></a>
## A36 — A tagged template's tag is called with no sandbox check

**Package** core · **Kind** fix, security · **Status** **Retired — fixed 2026-10-15**, as step 1 of
the [A35 plan](a35/plan.md); released 2026-10-17 in `eval-core` 0.12.1, tagged 7cc8d30; advisory
[GHSA-qrqj-3445-3rjx](https://github.com/Zvenigora/ng-eval/security/advisories/GHSA-qrqj-3445-3rjx).
Was Open

*Fixed* 2026-10-15. The tag is called as a callee is.
- **A member tag** goes through `callMember`, which the call visitor's member branch became
  (`call-expression.ts`), so the two cannot drift. It is checked under its property name, a computed
  key included. It is called with its object as `this`, or a prior scope's `thisArg`. The context's
  write policy is asked first.
- **Any other tag** goes through `safeCall` with the context as `this`, after the same question, as a
  bare call does.

The tag is still evaluated before the template's expressions.

Besides the refusals, a consumer can see three things:
- a member tag's `this` used to be the context, so `` a.push`x` `` wrote into the context and now
  appends to `a`;
- a member tag's own `MemberExpression` no longer raises `before` or `after` node-hook events or
  leaves a trace entry, as a member callee never has. Its read event still fires;
- a tag that is not a function throws the call's error, where it threw a `TypeError` from `apply`.

The visitor was unchanged from 2023-12 until this fix, so every published `eval-core` up to 0.12.0 is
affected.

*Verified*: test-first, with ten cases in `tagged-template-expression.spec.ts`, the plan's T1–T10:
- the call sandbox's three checks, through a tag:
  - `Function` bound: T1, by name;
  - `eval`: T2;
  - `setTimeout`: T3;
  - a host tag whose source names `globalThis`: T4;
  - `obj.fetch`: T5;
  - `obj["fetch"]`: T7;
  - `FUNCTION` under `caseInsensitive`: T8, by identity;
- a benign tag's arguments and its `this`, the context: T6;
- the write policy, through a member tag and through an identifier tag: T9;
- a member tag's receiver, and a prior scope's `thisArg`: T10.

Before the fix, nine cases failed and T6 passed. Wrong implementations, each run against the whole
`eval-core` suite:
- **the old visitor restored**: T1–T5 and T7–T10 failed, nine in all, and nothing else;
- **the write policy dropped from the tag path only**: T9 alone failed. With it dropped from one
  branch at a time, T9 alone failed each time, on that branch's own leg.

The step's confirmation gate measured T7's and T8's routes on the old visitor (the plan's M10).

**The entry as it stood:**

`tagged-template-expression.ts:25` calls the tag as `tag.apply(st.context, [quasi,
...quasiExpressions])`. It does not go through `safeCall`, so none of the call sandbox's three
checks runs: neither the name, nor the identity of `Function`, nor the source text. Measured
2026-10-14 against the built `eval-core` at efe2803:
- with `Function` in the context under its own name, `` Function`return 7`() `` gives 7, where
  `Function("return 7")()` is refused;
- with `eval` bound as `run`, `` run`1+1` `` calls `eval`. It returns the strings array, since `eval`
  of a non-string returns its argument.

A35's class covers values under other names. This one needs no other name at all.

**Fix**: call the tag through `safeCall`, with the tag's identifier or property name as the checked
name. Planned as step 1 of [`docs/a35/plan.md`](a35/plan.md), fixed alone, and released with A35 in
`eval-core` 0.12.1.

*Recorded*: this entry; the A35 plan, § 1.2 finding 2. Opened 2026-10-14 by the A35 plan.
*Verified*: read at `tagged-template-expression.ts:25`, then measured with a throwaway script against
`dist/modules/eval-core`, built from efe2803 with no library change.

<a id="a37"></a>
## A37 — `SequenceExpression` has no visitor, and leaves values on the stack

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-15**, as step 3 of the
[A35 plan](a35/plan.md); released 2026-10-17 in `eval-core` 0.12.1, tagged 7cc8d30. Was Open

*Fixed* 2026-10-15. `sequence-expression.ts` is registered for the node. It evaluates each expression
in order, pops each value as it arrives, and pushes the last, so a sequence leaves exactly one value
on the stack. It brackets its body with `beforeVisitor` and `afterVisitor`, and pushes no scope.

No value an expression evaluates to changes. A consumer can see three things:
- nothing is left on the stack, so a reused state no longer accumulates values;
- each sequence raises one `before` and one `after` node-hook event, the `after` carrying the last
  value, where it raised none. So under `trackTime`, `nodeTimings` gains a `SequenceExpression`
  entry;
- each sequence leaves one trace entry, carrying the last value, where it left none. So
  `tracePushCount` counts one more per sequence, and `traceTruncated` can be set on a walk that used
  to fit under `maxTraceItems`.

The leftovers were worse than one entry per sequence. Within one walk, a `for` loop whose update is
a sequence left one entry per iteration, and an arrow body that is a sequence one per call. The
step's code review measured both on the built bundle with only the registration removed:
`for (let i = 0, j = 10; i < 5; i++, j--) {…}` left 5 entries, and `[1,2,3,4].map(x => (x, x * 2))`
left 4. With the visitor, each leaves none, with the same values.

The node never had a visitor, so every published `eval-core` up to 0.12.0 is affected.

*Verified*: test-first, with six cases in `sequence-expression.spec.ts`, the plan's Q1–Q6:
- the stack left empty: `(0, 1)`, Q1; `((1, 2), 3)`, Q2; a sequence as an element and as an
  argument, Q3;
- each expression evaluated once, left to right, Q4: `(x = 1, x + 1)` gives 2, and `(n++, n++)` gives
  1 and leaves `n` at 2;
- one `before` and one `after` event and one trace entry, each carrying the last value, Q5;
- a reused state, after three evaluations of `(0, 1)`, with its stack still empty, Q6.

Before the fix, five cases failed, each at its stack or hook assertion, and Q4 passed. Wrong
implementations, each run against the whole `eval-core` suite:
- **the visitor unregistered**: Q1, Q2, Q3, Q5 and Q6 failed, and nothing else;
- **the last value pushed and the others left on the stack**: Q1, Q2, Q3 and Q6 failed, and nothing
  else. Q4 and Q5 stayed green: no value changes, the `after` event reads the top of the stack, which
  is still the last value, and the one push still makes the one trace entry;
- **each expression evaluated twice**: Q4 failed at its counting leg. So did the existing
  `member-write-policy.spec.ts` case that writes through `(xs[0] = 7, xs[0])`, which recorded two
  writes;
- **the push made without its trace entry**: Q5 alone failed, at its trace leg.

Before the fix, the step searched every spec in the three projects for a comma expression asserted
through hook events or trace entries, and found none.

**The entry as it stood:**

`recursive-visitors.ts` registers no `SequenceExpression` visitor, so `acorn-walk`'s base walker walks
its expressions. Each pushes its value, and nothing pops the ones before the last. That breaks the
first stack invariant `CLAUDE.md` names: a node pushes exactly one value. Measured 2026-10-14 against
the built `eval-core`, reading `state.result.stack.length` after the walk:
- `(0, 1)` gives 1 and leaves one entry;
- `(0, eval)("1+1")` gives 2 and leaves one entry.

The value read is right only because the sequence's last expression is pushed last. `ChainExpression`
and `ParenthesizedExpression` have no visitor either, but they wrap a single child, and measured, they
leave nothing behind.

Measured further for the plan (its M9), the value is right every time, since each consumer pops
only the top entry. Every sequence leaves its other values on the stack: `[(1, 2), 3]`,
`f((1, 2), 3)`, `(x = 1, x + 1)`, `1 + (2, 3)` and `(1, 2) + 10` leave one entry each, and
`((1, 2), 3)` leaves two. No hook sees the node. A reused state accumulates the leftovers.

**Fix**: a `SequenceExpression` visitor that evaluates each expression, pops each value, and pushes
the last, so it leaves exactly one. Planned as step 3 of [`docs/a35/plan.md`](a35/plan.md), before
its funnel, so the funnel's `(0, eval)` case runs on a correct walk. It ships in `eval-core` 0.12.1
as a Fixed entry.

*Recorded*: this entry; the A35 plan, § 1.2 finding 4. Opened 2026-10-14 by the A35 plan.
*Verified*: the A35 plan's M3, a throwaway script against `dist/modules/eval-core` built from efe2803.

<a id="a38"></a>
## A38 — A tag's strings array is not JavaScript's

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-30**; released 2026-10-31 in
`eval-core` 0.15.0, tagged 67486ab. Was Open. Opened 2026-10-15 by the code review of the A35 plan's
step 1

*Fixed* 2026-10-30, as a one-commit item of a batch. `tagged-template-expression.ts` hands a tag
JavaScript's template object: the cooked strings, an invalid escape's cooked string `undefined`
where acorn gives `null`, with a non-enumerable `raw` of the uncooked strings, both arrays frozen.
One object per `TemplateLiteral` node, cached in a module-level `WeakMap` keyed by the node and
never cleared, as `dangerous-values.ts`' `exemptNodes` is, a weak map keyed by an object as
`property-lookup-cache.ts` is. Unlike that cache it has no clear and no statistics, since an entry
never goes stale for an AST its caller leaves alone. The object is shared by every walk of the node, over any state and
context, and through the parse cache by every consumer parsing the same text with the same options;
it is frozen and holds only the template's strings. **Not recorded as created**, which keeps
`EvalMemberWrite.createdByEvaluation`'s JSDoc true as written: a write policy is asked about the
object with `false`, as before, and a policy that refuses what the walk did not create, as
`eval-signals`' does, still refuses `` Object.assign`x` ``. No exported shape or `.d.ts` change.

Measured 2026-10-30 on the published 0.14.1 bundle, and by the spec rows against the fix, over
`{ f: (s) => s, String, Object }`:

| Row | 0.14.1 | Fixed |
| :--- | :--- | :--- |
| `` Object.isFrozen(f`a`) `` | `false` | `true` |
| `` f`a\nb`.raw `` | `undefined` | `["a\\nb"]`, frozen |
| `` String.raw`a\nb` `` | throws `TypeError` | `"a\\nb"` |
| `` let g = () => f`x`; g() === g() `` | `false` | `true` |
| `` f`x` === f`x` ``, two sites | `false` | `false` |
| `` (s => s.y = 1)`a` `` | `1` | throws `Failed to set property "y": Cannot add property y, object is not extensible` |
| `` f`\unicode`[0] ``; its `raw[0]` | `null`; — | `undefined`; `"\\unicode"` |
| `` Object.assign`x` `` under a policy refusing what the walk did not create | refused, asked with `false` | the same |
| one parsed node, evaluated over two contexts | two arrays | one object |
| `` F`a` `` over `{ f }`, `caseInsensitive` | not frozen | frozen |

The sixth row's message was predicted as the engine's bare `TypeError`; measured, it is an `Error`
from `safeSetProperty` in `prototype-pollution-guard.ts`, which wraps the engine's message with the
key.

**`SECURITY.md`**, corrected in the same commit, since it was false now: it said a tag that is not a
member "is called with the context as `this`". Since 0.13.0 the receiver is a guarded view, as its
own "`this`, and the receiver of a call" section says.

| Claim | Witness |
| :--- | :--- |
| A tag that is not a member is called with a guarded view of the context as `this`, as a bare call is | `tagged-template-expression.spec.ts` T6: `this` is not `state.context`, has no own key and a null prototype, and has a `push` |

*Verified*: test-first. `tagged-template-expression.spec.ts` gains 10 cases, T13–T22, one per row
above. Against master, 8 failed; T17, two sites, and T20, the policy, pass there, as the rows that do
not move. Wrong implementations, each applied alone against all of `eval-core`:
- **cached by the template's text**: 1 failed, T17, the two sites;
- **cached per state**, a map on the walk's `EvalState`: 1 failed, T21, the node over two contexts;
  T16, one site run twice in one walk, passes, as it would for any per-walk cache;
- **`raw` not frozen**: 1 failed, T14;
- **acorn's `null` kept for an invalid escape**: 1 failed, T19;
- **the object recorded as created**: 1 failed, T20, the policy now allowing the tag;
- **the strings array not frozen**: 3 failed, T13, T18 and T22.

**The entry as it stood:**

`tagged-template-expression.ts` passes a tag a plain array of the template's cooked strings, and
builds it again on every evaluation (`templateArguments`). JavaScript passes the call site's
template object instead. That object is frozen, carries a frozen `raw` array of the uncooked strings,
and is the same object every time the site runs. Measured 2026-10-15 against `dist/modules/eval-core`
built from step 1's tree, beside the same tags run natively:

| Property | JavaScript | The evaluator |
| :--- | :--- | :--- |
| Frozen | `true` | `false` |
| `raw`, for `` f`a\nb` `` | `["a\\nb"]`, frozen | `undefined` |
| `` String.raw`a\nb` ``, with `String` bound | `"a\\nb"` | throws `TypeError: Cannot convert undefined or null to object` |
| One site run twice, `` let g = () => f`x`; g() === g() `` | `true` | `false` |

**Not recorded as created.** The walk builds the array but never adds it to `st.createdObjects`. A
write policy is therefore told the walk did not create it. A policy that refuses such targets, as
`eval-signals`' does, refuses a built-in that writes into its first argument when it is used as a tag.
Measured under such a policy:
- `` Object.assign`x` `` is refused, and the policy was asked with `createdByEvaluation: false`;
- `Object.assign(["x"])` is allowed, asked with `true`.

JavaScript freezes the array, so a write into it fails there too. Whether the array counts as
created is part of the fix.

**Fidelity, not security.** No check is skipped: a tag still goes through the call sandbox and the
write policy ([A36](#a36)). **It is not in 0.12.1.**

**A direction, not a decision**: build the array from `value.cooked`, and its `raw` from
`value.raw`, freezing both. The fix also has to settle two questions:
- whether one parsed node keeps one array, as a JavaScript call site does;
- what a write policy is told about the array.

*Recorded*: this entry. The policy rows were also the step's code review's N1.
*Verified*: measured 2026-10-15 with a throwaway script outside the repository. It called
`evaluate(parse(…), EvalState.fromContext(…))` against the built bundle, used a subclass of
`EvalContext` whose `checkMemberWrite` refuses what the walk did not create, and ran the same tags
natively beside it.

<a id="a39"></a>
## A39 — a route through `this` reaches a dangerous function past the funnel

**Package** core · **Kind** fix, security · **Status** **Retired — fixed 2026-10-18**, as steps 7
and 8 of the [A35 plan](a35/plan.md); released 2026-10-20 in `eval-core` 0.13.0, tagged f7f27f7;
advisory
[GHSA-qrqj-3445-3rjx](https://github.com/Zvenigora/ng-eval/security/advisories/GHSA-qrqj-3445-3rjx).
Was Open

*Fixed* 2026-10-18, in two halves, each a breaking change released together:
- **The value route (step 7).** `this` evaluates only as the object of a member access — `this.k`,
  `this["k"]`, `this.fn()` — which resolves against the context as before. Anywhere else it throws
  `Access to "this" outside a member access is blocked for security reasons`, `typeof this`
  included. The position is a mark on the AST node, made by the member visitor before it visits its
  object.
- **The receiver (step 8).** Every receiver the evaluator resolves out of the context's own chain —
  a bare call's, a bare tag's, and `this.fn()`'s for any key the context resolves — is now a guarded
  view of the context: `push` and `pop` act on the real context, every other read throws a named
  refusal, and a write is refused by the view's frozen target. Which receivers those are is carried
  out of `evaluateMember` as the receiver's origin, since an identity test at the call could see the
  context but not the object behind it. `obj.fn()`, `ns.fn()` and a prior scope's declared `thisArg`
  are unchanged, and the member-write policy still receives the real context.
- **Nothing retains a view.** Each call gets its own. The first form cached one per context, and
  measured in a production bundle that cache made a bare call ~45% slower on the ordinary one-shot
  path; uncached, it came in within the baseline's own spread (the plan's N-d).

**What it does not close**: a container the host itself provides. That is the plan's § 8 q2, a
documented limit, and distinct from this entry because here the library supplied the container.

*Verified*: test-first, through `EvalService`, each fix probed by removing it and the failures read
case by case. The plan's § 4 steps 7 and 8 record every case and count:
- **step 7**: P1, P2 and G1 red against the parent commit, and red again with the refusal removed;
  the positional mark removed turns 402 existing `eval-core` cases red, and the downstream suites'
  `this.k` reads with them;
- **step 8**: R1–R4, one per receiver, each red against step 7's commit; B1–B3 and S2–S5, a
  structural pin per receiver; probe (i), the guard removed, turns the same 13 red. **R4** — `this.fn()`
  for a key the original holds — stopped the step's first run (the plan's Revision 13) and is why
  the origin is carried rather than inferred. **S5**, a context that holds a reference to itself, is
  the case that makes that carry load-bearing: without it the guard's condition can drop the origin
  and every other case in three projects stays green.

The route's mechanism is in advisory
[GHSA-qrqj-3445-3rjx](https://github.com/Zvenigora/ng-eval/security/advisories/GHSA-qrqj-3445-3rjx),
published 2026-10-21 after 0.13.0, which ended the plan's § 2 disclosure rule for it. Its probes are
regression cases on the default branch, in five `eval-core` specs that the advisory names, each at
tag `eval-core@0.13.0`:
- `src/lib/actual/services/eval.service.this-position.spec.ts` — the value route, P1, P2 and G1;
- `src/lib/actual/services/eval.service.context-receiver.spec.ts` — the receivers, R1–R4, B1–B3,
  S2–S5 and N1–N6;
- `src/lib/actual/services/eval.service.context-write.spec.ts` — writes onto the context and the
  context as a value, W1–W11 and L1–L11 ([A42](#a42));
- `src/lib/actual/services/eval.service.dangerous-values.spec.ts` — a dangerous value by another
  path, C1–C15 and V1–V21 ([A35](#a35));
- `src/lib/internal/visitors/tagged-template-expression.spec.ts` — the unsandboxed tag call, T1–T12
  ([A36](#a36)).

The entry below is quoted as it stood before the fix. Where it says the mechanism and probes are held
in the draft advisory and not on the default branch, both halves have since changed: the advisory is
published, and the probes are the specs above.

**The entry as it stood:**

**The route.** When an expression evaluates `this`, a value escapes from which native code can reach
a dangerous function the host placed in the context, past the funnel ([A35](#a35) step 4). The
funnel sees only what passes through the walk's own stack, and this route does not. It needs no
container from the host — the library supplies one — which is what makes it distinct from the
host-container limit, the plan's § 8 q2.

**Held off the default branch until the fix ships.** The route's mechanism and the probes that
reproduce it are in the repository's draft security advisory, not here, under the disclosure rule the
[A35 plan](a35/plan.md) § 2 sets (Revision 7). This entry says only that the route exists, that
0.13.0 closes it, and how a host stops it.

**The mitigations**, which hold whatever the route: a host places no listed function in the context,
under any name, nor an object from which one is reachable. In a browser, a Content Security Policy
without `'unsafe-eval'` stops `eval`, `Function` and a string timer.

**The fix changes what `this` evaluates to**, which is published behaviour. So it is a breaking
change, released as `eval-core` **0.13.0**, not 0.12.1. Neither downstream peer range admits 0.13.0:
`eval-signals` declares `>=0.11.0 <0.13.0` and `eval-forms` declares `>=0.12.0 <0.13.0`. So each
needs a release of its own to take the fix.

What `this` should return instead is the A35 plan's § 8 q4, which is decided from a measurement
first.

*Recorded*: this entry; the [A35 plan](a35/plan.md)'s finding 8, § 3.4, § 8 q4 and § 9;
`SECURITY.md`, "What these checks do not cover" and "Documented limits", at the plan's § 2 prose
limit, since its step 5. The probes that reproduce the route are held in the repository's draft
security advisory, not on the default branch, under the plan's § 2 disclosure rule.
*Verified*: found by the code review of the A35 plan's step 4, and reproduced on 2026-10-16 with
throwaway scripts outside the repository, against the built bundles at step 3's commit (eea3555) and
step 4's. The measurements are recorded in the draft advisory.

---

<a id="a42"></a>
## A42 — A member write on `this` lands on the `EvalContext` instance

**Package** core · **Kind** fix, security · **Status** **Retired — fixed 2026-10-19**, in the
[A35 plan](a35/plan.md)'s step 9 under its Revision 16; released 2026-10-20 in `eval-core` 0.13.0,
tagged f7f27f7; referenced in advisory
[GHSA-qrqj-3445-3rjx](https://github.com/Zvenigora/ng-eval/security/advisories/GHSA-qrqj-3445-3rjx)
as additionally fixed in 0.13.0, not its subject. Was Open — opened 2026-10-18 by the code review of that step

A member write whose object is the context — `this.k = v` — was written straight into the target
the member visitor returns, which for a key nothing in the context's chain resolves is the
`EvalContext` instance itself. So an expression could add an own property to the evaluator's own
object, or overwrite one of its fields.

**What it was measured to be, 2026-10-19, through `EvalService`.** The first version of this entry
said it was "not a route to a dangerous value **or to the context itself**". The second half of
that was **wrong**, and the correction came from the code review of step 9 together with a probe
run to check it:

- **A key the context resolves** is unaffected, then and now: the write lands on the caller's own
  object, as `EvalContext.set` has always done. Documented behaviour.
- **A key it does not resolve** landed on the instance, where nothing read it back — `get`
  resolves through the scopes, the original, the prior scopes and the lookups, and consults no own
  property of the instance.
- **But an own property shadows a method of the class, and the evaluator calls those methods
  itself.** `program.ts`, `block-statement.ts`, `for-statement.ts` and
  `arrow-function-expression.ts` each call `st.context.push(...)`, and the resolution and write
  paths call `get`, `getKey`, `scopeHolding`, `set`, `setInScope` and `checkMemberWrite`. A planted
  **function** under one of those names was therefore invoked **by the evaluator**, with the real
  `EvalContext` as its `this`. Measured: two invocations for one arrow call, every one receiving
  the real context.
- **A context so captured disclosed the caller's object across contexts.** Within the context it
  was captured from it stayed contained — the member visitor's identity branch resolves `this.k`
  through the chain and reads nothing off the instance — but read under a **second** context the
  identity test fails, the generic branch applies, and `_original` is an ordinary property. A
  planted secret was retrieved that way.
- **No listed dangerous value could be planted**, which is why [A39](#a39)'s retirement was sound
  throughout: `eval`, `Function` and a call's result are each refused at the read by the step-4
  funnel, over `push` and over `pop` alike.
- **Availability.** An arrow written in the expression and planted over `push` recursed through the
  re-entrant `evaluate` in `arrow-function-expression.ts` until the stack was gone, and the own
  property persisted, so **every later evaluation on that context threw**
  `Maximum call stack size exceeded`. A fresh context was unaffected. On the construct-once pattern
  that is a lasting failure of one signal or one field.
- **Integrity.** `_original`, `_scopes`, `_priorScopes`, `_lookups` and `_options` are own
  properties too, so a write could replace the caller's object or the scope stack outright. No
  amount of method resolution reaches that.

*Fixed* 2026-10-19, as three layers. The shape below is the **second** one: the first put the
read refusal on the member visitor alone, and the step's second code review measured four ways
round it — object spread and destructuring, which need nothing from the host, and `Object.values`
and `JSON.stringify`, which need a native the host supplied. Each disclosed `_original` in full,
and the spread copy also handed out the live scope `Stack` by reference, which poisoned every
later evaluation on a reused context. The refusal therefore sits at the **value funnel**:

- **An `EvalContext` is not a value an expression may hold** — `refuseContextRead`, raised from
  `pushVisitorResult` in
  [`visitor-result.ts`](../modules/eval-core/src/lib/internal/visitors/visitor-result.ts), so it
  covers every value the walk pushes whatever node pushed it: an identifier, a member read, a
  spread or destructuring source, a call's result, an arrow's body. The one exemption is the
  walk's **own** context as a member's object, matched by identity as well as by position — keyed
  on position alone it was as wide as `markThisPositional`, which under `caseInsensitive` marks
  every identifier before a `.`, so a host-supplied foreign context passed it there. That was the
  step's third code review. This is the layer the rest is now claimed on.
- **The write is refused, by class** — `refuseContextWrite` in
  [`prototype-pollution-guard.ts`](../modules/eval-core/src/lib/internal/visitors/prototype-pollution-guard.ts),
  reached from `safeSetProperty`, so it covers every write form the evaluator offers: dotted and
  computed member writes, compound writes, and the update expressions. The same refusal is applied
  to a **native** writer handed a context — `Object.assign`, `Object.defineProperty`,
  `Object.setPrototypeOf`, `Object.freeze`, `Reflect.set` and their kin, including through `call`,
  `apply` and `bind` — from
  [`member-write-policy.ts`](../modules/eval-core/src/lib/internal/visitors/member-write-policy.ts),
  after a context's own policy has been asked, so a policy's refusal is still the one that
  surfaces. Nothing is lost: the property the write used to create was unreadable by any
  expression.
- **The methods the evaluator invokes are taken from the context's class** —
  [`context-method.ts`](../modules/eval-core/src/lib/internal/visitors/context-method.ts) — at the
  scope pushes and pops, the write path and the policy, so an own property arriving by any other
  route is not what the evaluator calls. Kept where it is free; it was measured at every
  resolution too and cost ~15% on the bare-call path and ~22% on the member-read path, which is
  the plan's M19.

**The native-writer refusal is coverage, and hop-following is a second line.** `Object.assign`,
`Reflect.set`, `Object.setPrototypeOf`, `Object.freeze` and their kin are refused when handed a
context, through `call`, `apply`, `bind`, `Reflect.apply` and `Reflect.construct`. That is
reachable rather than theoretical: the L11 residual below hands the real context into a call's
arguments, and each of those writers was measured arriving there and being refused. What cannot
be complete is the hop-following itself — any native function that calls another with arguments
of its own (`map`, `sort`, `then`, `Array.from`, an accessor, a `Proxy` trap) is a hop, and the
list grows with the language — so it is a second line, not a boundary. A by-class refusal that
also sat on the member read **was removed** in the final pass: it turned no case red and cost
~2.5% of every member read, which is overhead that reads like protection rather than depth.

**What is not covered, measured rather than implied.** The funnel reads the value a node pushes.
It does not look inside one, and it does not run on `evaluateAsync`'s promise unwrap, which
happens after the walk. So a host that places its own context inside a value an expression can
read — nested in an object, in an array, or behind a promise — gets it back as a result; no host
*function* is needed, which an earlier wording implied. Reading it back one hop later is refused.
The trace is a third destination of the same kind: the exempt positional `this` reaches
`EvalResult.trace`, as every `this` did before step 7. A fourth needs no host-held context at
all, only an AST shape: a **host-built** tree reusing one `this` node, the member use visited
first, carries the positional mark to the second use, and the context reaches a host function or
leaves nested in the result. No source produces it — a parser never shares a node — and the other
visit order is refused. It is pinned as a tripwire (L11) rather than closed; closing it means
consuming the mark at the pop, which is per-node state on the hot path. None of these is
constructible by an expression.

**Code execution is not reachable from a captured context, and that was measured rather than
argued.** Eighteen routes from a captured context, plus five across two contexts and one through a
planted `get`: every listed function was refused, at the read by the step-4 funnel or at the call
by the sandbox, and every `constructor` and `__proto__` route by the pollution guard. What a
capture yielded was disclosure of the host's own object, and the integrity and availability
damage above — not execution.

**Breaking**, and listed as such in the [CHANGELOG](../modules/eval-core/CHANGELOG.md): a write
that used to succeed now throws a named refusal.

**Downstream.** Neither `@zvenigora/ng-eval-signals` nor `@zvenigora/ng-eval-forms` was exposed,
and both are named because both reuse one context by design, which is what made the availability
half durable rather than per-walk. A signal context implements `checkMemberWrite` and refuses a
write to a target the walk did not create, so the planting write never landed; `eval-forms`
evaluates through `eval-signals` and is covered by the same refusal. A plain `eval-core` context
was exposed, and is what this fixes.

**For the advisory.** The availability half is new information for
[A39](#a39)'s calculator pass: a reused context can be bricked by an expression, which reads as
A:L rather than A:N. Step 11 re-runs the vector with this entry in hand.

*Recorded*: this entry; the [A35 plan](a35/plan.md)'s Revision 16, § 9 and M19;
`SECURITY.md`, "`this`, and the receiver of a call".
*Verified*: `eval.service.context-write.spec.ts`, whose W1–W12 pin the write refusal and L1–L6 the
other two layers; each layer removed in turn, and the cases that went red recorded in the plan's
§ 9. The enumeration of the write forms, and of the sites where the evaluator invokes a method on
a context, is in the plan's § 9.

<a id="a40"></a>
## A40 — A postfix update of a listed function writes, then the funnel refuses it

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-22**, as a consequence of
[A41](#a41)'s fix; released 2026-10-22 in `eval-core` 0.13.2, tagged dc4302d. Was Open

*Fixed* 2026-10-22, by A41's fix rather than the one this entry proposed. An update converts its
operand to a number before it writes, and its postfix result is that converted old value. A listed
function converts to `NaN`, so the push the funnel guards never holds a function: `tools.eval++`
and `e++` give `NaN` and write `NaN`, as JavaScript does, and nothing throws. No failed evaluation
leaves a write behind, because the evaluation no longer fails.

The entry's own fix, checking the operand before writing and refusing, was not taken. It would have
made the update throw where JavaScript gives `NaN`, and left the postfix result unconverted for
every other operand, which is A41.

**What it leaves.** The update writes `NaN` over the listed function, where an assignment over it,
`obj.e = 1`, `e = 1` or `obj.e += 1`, is refused. That refusal is the read's, not the write's: an
assignment evaluates its target as an operand before it writes ([A45](#a45), whose part 2 changes
that for `eval-core` 0.14.0), and no
write path refuses overwriting a listed function. Nor is the update's overwrite new: the prefix form
already wrote over it, with a string, before this fix, as the table below shows. No function value
is handed on. `SECURITY.md` states it.

*Verified*: `update-expression.spec.ts`, "a listed function as the operand (A40)", in both modes:
`tools.eval++` with `tools = { eval }` and `e++` with `e = eval` give `NaN`, as the same update run
natively does, and leave `NaN`. Against the visitor before the fix, both cases threw
`Access to dangerous function "eval" is blocked for security reasons`, in both modes. Two of A41's
wrong implementations turn them red: `++` back to `value + 1`, which leaves
`"function eval() { [native code] }1"`, and the postfix result unconverted, which the funnel refuses
again. Measured 2026-10-22 through `EvalService`, `eval` in the context: `obj.e = 1`, `e = 1` and
`obj.e += 1` throw the funnel's message, and `obj.e++`, `++obj.e` and `e++` give `NaN` and write it.

**The entry as it stood:**

For a postfix update, `update-expression.ts` does three things in order:
1. reads its target;
2. writes the new value;
3. pushes the old value, which is the update's result.

Under the funnel, step 4 of the [A35 plan](a35/plan.md), the push in step 3 throws when the old
value is a listed function. By then the write has happened, so the failed evaluation leaves it
behind. Measured 2026-10-16 with `eval` in the context:

| Expression | Step 3's bundle | Step 4's bundle | Afterwards, on both |
| :--- | :--- | :--- | :--- |
| `tools.eval++`, `tools = { eval }` | gives `eval` itself | throws `Access to dangerous function "eval" is blocked for security reasons` | `tools.eval` is `"function eval() { [native code] }1"` |
| `e++`, `e = eval` | gives `eval` itself | throws, the same | `e` is that string |
| `++tools.eval` | gives the string | gives the string | the same |

Step 3's column is an [A35](#a35) route that the funnel closes: the postfix result was the listed
function itself. What it leaves is not a security route either. The write replaces the listed
function with a string, and the old value reaches nothing. It is a failed evaluation with a side
effect. The prefix form pushes the new value, so it never throws.

**The fix**: check the operand before writing. A listed old value is then refused before the
write, so the update throws having changed nothing.

*Recorded*: this entry; `modules/eval-core/CHANGELOG.md`'s `[0.12.1]` › Security entry, from
step 4, and its `[0.13.2]` › Fixed line.
*Verified*: the code review of the A35 plan's step 4 found it (its W1). Measured 2026-10-16 with a
throwaway script outside the repository, against step 3's bundle and step 4's.

<a id="a41"></a>
## A41 — An update on a string or an object concatenates, and a postfix update gives the operand unconverted

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-22**; released 2026-10-22
in `eval-core` 0.13.2, tagged dc4302d. Was Open

*Fixed* 2026-10-22. `update-expression.ts` runs the update natively on a copy of the operand,
`let updated = value; const old = node.operator === '++' ? updated++ : updated--`, inline in each
branch. That is JavaScript's
own conversion, made once, BigInt included, which `Number()` or a unary `+` is not. `old` is the
postfix result, and `updated` the value written and the prefix result. Both branches, the identifier
and the member, convert before `assignToBinding`, `consultMemberWrite` and `safeSetProperty`, so an
operand that cannot convert, a Symbol or a throwing `valueOf`, throws with nothing written.
`updateOperators` is removed.

What a consumer sees change: `"5"++` gives `5` and writes `6`, not `"5"` and `"51"`; an object that
does not convert to a number, or a non-numeric string, gives `NaN` and writes `NaN`; a postfix update of `null`, `undefined`, `true` or
`[2]` gives its number, not the operand; and an update of a BigInt updates it, where it threw
`Cannot mix BigInt and other types`. A number operand, and a prefix `--` on anything, evaluate as
before. The fix closes [A40](#a40) as a consequence.

*Verified*: test-first, in `update-expression.spec.ts`, a new spec beside the visitor. Its case
matrix runs nine operands, `"a"`, `"5"`, `{}`, `[2]`, `null`, `undefined`, `true`, `5` and `5n`, in
the four forms, on an identifier and on a member. Each case asserts the result and the operand
afterwards against the same update run natively inside the spec, not against a typed table. The
whole matrix runs again under `caseInsensitive`, the operand read back through the context. Beside
the matrix, in both modes and on both targets:
- a Symbol operand throws the native TypeError's message, and the target still holds the Symbol;
- a `valueOf` that throws `boom` throws it, and the target still holds the operand;
- under a context that records every write and member-write consultation, neither of those two
  reaches one;
- under a policy that refuses what the walk did not create, as `eval-signals`' does, `tools.x++` is
  refused with the policy's message and `tools.x` is unchanged;
- an operand whose `valueOf` counts its calls is converted exactly once in each of the four forms.

Against the visitor before the fix, 100 of the two visitor specs' 181 cases failed: 22 matrix rows
per target and mode, the three forms other than `--x` on `"a"`, `"5"`, `{}` and `[2]`, the two
postfix forms on `null`, `undefined` and `true`, and all four `5n` forms; two more in the `caseInsensitive` identifier leg,
which are [A43](#a43); both A40 cases in each mode; and A43's six update cases. The conversion count
passed there too: `value + 1` also converts once, so the count is 1 in each form before the fix and
after it. Wrong implementations, each applied alone and run against the two specs:
- **`++` back to `value + 1`, the rest fixed**: 48 failed. The `++` rows on `"a"`, `"5"`, `{}` and
  `[2]`, at the operand afterwards; the `++` rows on `5n`; the conversion count; and both A40 cases,
  in both modes. The `--` rows, and the `++` rows on `null`, `undefined`, `true` and `5`, which
  `+ 1` converts the same, stayed green.
- **the postfix result unconverted**: 66 failed. Every postfix row whose operand is not a number or
  a BigInt, both A40 cases in each mode, and A43's six update cases, whose postfix result is `NaN`.
  The prefix rows stayed green.
- **the conversion moved after a write of the operand as read**: 8 failed, the Symbol and
  throwing-`valueOf` cases, at their write record. Their "the target still holds it" leg stayed
  green, since that write put the same value back; the record is what catches it.
- **`Number(value)` in place of the native update**: 16 failed, the `5n` rows in every form, target
  and mode. The Symbol case stayed green: `Number` throws the same TypeError message.

Before the fix, the batch searched every spec in the three projects for an update whose operand is
not a number, and found none: no existing assertion's expected value changes.

**The entry as it stood:**

`update-expression.ts` computes the new value as `value + 1` or `value - 1` on the operand as it was
read. JavaScript first converts the operand to a number, then adds or subtracts, and a postfix
update gives that converted old value. So for an operand that is not a number, two things differ:
- **`++` concatenates.** On a string, a numeric string or an object, `+` joins rather than adds, and
  the update writes a string.
- **A postfix update gives the operand as read**, not its number: the string, or the object itself.

`-` converts, so `--` writes what JavaScript writes, and a prefix `--` matches it in full.

Measured 2026-10-16 against this tree's production bundle, beside the same updates run natively.
An identifier target and a member target gave the same results:

| Operand | Form | JavaScript: result, then the operand | The evaluator: result, then the operand |
| :--- | :--- | :--- | :--- |
| `"a"` | `x++` | `NaN`, `NaN` | `"a"`, `"a1"` |
| `"a"` | `x--` | `NaN`, `NaN` | `"a"`, `NaN` |
| `"a"` | `++x` | `NaN`, `NaN` | `"a1"`, `"a1"` |
| `"5"` | `x++` | `5`, `6` | `"5"`, `"51"` |
| `"5"` | `x--` | `5`, `4` | `"5"`, `4` |
| `"5"` | `++x` | `6`, `6` | `"51"`, `"51"` |
| `{}` | `x++` | `NaN`, `NaN` | the object itself, `"[object Object]1"` |
| `{}` | `x--` | `NaN`, `NaN` | the object itself, `NaN` |
| `{}` | `++x` | `NaN`, `NaN` | `"[object Object]1"`, `"[object Object]1"` |

`--x` matches JavaScript on all three, and a number operand matches it in all four forms.

**Distinct from [A40](#a40).** A40 is the order of a write and the funnel's refusal, for a listed
function. This entry is the arithmetic, for any operand that is not a number. A40's table shows it on
a function: the string it writes ends in `}1`.

**Fidelity, not security.** No check is skipped. **It is not in 0.12.1.**

**A direction, not a decision**: convert the operand once, as JavaScript does, and use the converted
value for the new value and for the postfix result. That changes what the updates above evaluate to,
so which release can carry it is part of the fix.

*Recorded*: this entry.
*Verified*: noticed in the A35 plan's step 5, while measuring the routes `SECURITY.md` states, where
a postfix update of `fetch` wrote its source text and `1`. Measured 2026-10-16 with a throwaway
script outside the repository. It called `evaluate(parse(…), EvalState.fromContext(…))` against the
production bundle built from step 5's tree, both as built and as the Angular linker links it, and ran
each update natively beside it. The two gave the same table.

<a id="a43"></a>
## A43 — Under `caseInsensitive`, an identifier write to a name the context resolves to nothing writes the key `undefined`

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-22**; released 2026-10-22
in `eval-core` 0.13.2, tagged dc4302d. Opened and fixed the same day, in the [A40](#a40) and [A41](#a41) batch,
whose case matrix found it under `caseInsensitive`

Under `caseInsensitive`, `assignment-expression.ts` and `update-expression.ts` take an identifier's
key from `EvalContext.getKey`. `getKey` returns `undefined` exactly when `get` finds nothing, which
is documented, public, and overridden by `eval-signals`' signal context, and both sites used the
result unguarded, so the key written was `undefined`. `identifier.ts`, the read side, already fell
back with `?? node.name`. `get` finds nothing for a name absent from the context, and for one bound
to `undefined`.

Measured 2026-10-22 through `EvalService.simpleEval` under `caseInsensitive`, on the tree with A41's
fix and without this one. Every result was JavaScript's; the write was not:

| Expression | Context | A plain object, copied into a `Registry` by `fromContext` | A case-insensitive `Registry` | A plain object the context holds as it is |
| :--- | :--- | :--- | :--- | :--- |
| `x = 1` | `{ x: undefined }` | `x` stays `undefined`; the key `undefined` holds `1` | the same | `x` stays `undefined`; the property `"undefined"` holds `1` |
| `x += 1`, `x++` | `{ x: undefined }` | the same, holding `NaN` | the same | the same, holding `NaN` |
| `y = 1`, `y++` | `{}` | no `y`; the key `undefined` holds the value | the same | no `y`; the property `"undefined"` holds the value |

A plain object passed to `simpleEval` is copied into a `Registry` the caller never sees, so the first
column is what such a write reaches. The last is an `EvalContext` constructed on the object. A case
variant that resolves, `foo = 2` on `{ Foo: 1 }`, wrote `Foo` in both `Registry` columns; a plain
object held as it is resolves no case variant, for a read either, and wrote the property
`"undefined"` there too.

`eval-signals`' signal context refuses every key write. Run against it, `y = 1` and `y++` reached its
`set` with the same key, `undefined`, and its error read `Cannot assign to 'undefined'`.

*Fixed* 2026-10-22: `st.context.getKey(target.name) ?? target.name` at both sites, the fallback
`identifier.ts` takes. `getKey` does not change. Every row above now writes the intended key, and the
signal context's refusal reads `Cannot assign to 'y'`, its `key` `"y"`. For the name `undefined`, the
fallback wrote the key `undefined`, which [A46](#a46) recorded and its fix refuses. A matched case variant
still writes the matched spelling. A case-insensitive `Registry` keeps the spelling it was last
written with (`spellingIn`'s doc comment, `eval-context.ts`), so `X = 1` over `{ x: undefined }`
respells the key `X`; reads are unaffected. On a plain object held as it is, `foo = 2` now writes `foo` beside
`Foo`: that context matches no case variant, and the fallback writes the name as spelled.

*Verified*: the assignment rows are in `assignment-expression.spec.ts`, a new spec beside the visitor,
and the update rows in `update-expression.spec.ts`, each in the three context shapes above. Each case
asserts the result, the intended key's value, and the store's whole key list, which catches the
stray key whether it is the string `"undefined"` or the value; a plain object also asserts it has no
own `"undefined"`. `Registry.has('undefined')` could not stand in for the key list: a case-insensitive
`Registry` lower-cases a string key and keeps any other as it is, so the stray key `undefined` is not
the string, and the check is false on the defect too. A case-variant case, `foo = 2` and `foo++` on
`{ Foo: 1 }`, runs in the two `Registry` shapes, and the update matrix's `caseInsensitive` leg covers
an `undefined` operand. Each fallback removed alone: the update site's turned 10 cases red, the
matrix's four `caseInsensitive` rows on `undefined` and the six update cases; the assignment site's
turned 9, the assignment cases. Neither turned the other's red, and the case-variant cases stayed
green under both.

*Recorded*: this entry; `modules/eval-core/CHANGELOG.md`'s `[0.13.2]` › Fixed.

<a id="a46"></a>
## A46 — An expression can rebind `undefined`, and under `caseInsensitive` a case variant of `undefined`, `null`, `true` or `false`

**Package** core · **Kind** fix, decision · **Status** **Retired — fixed 2026-10-22**; released
2026-10-22 in `eval-core` 0.13.2, tagged dc4302d, with [A43](#a43). Was Open, scheduled before that release. Opened 2026-10-22 by the code review of the [A40](#a40) and [A41](#a41) batch (its W1)

*Fixed* 2026-10-22, as decided below. `assignToBinding` (`variable-declaration.ts`), the one write
path of both its callers, the assignment visitor and the update visitor, refuses before
`contextSet`, in its branch where no pushed scope binds the name, with
`Assignment to read-only name "<name as written>".`. The name test, `isLiteralName`, sits beside
the `literals` registry in a small internal module, `literal-names.ts`, which `identifier.ts` now
imports the registry from; nothing on the published surface changed. The context's `set` is compared
with `EvalContext.prototype.set` through `context-method.ts`'s `prototypeMethod`, the class-method
lookup every other context call uses, so no second lookup was written and no import cycle appeared.

**What it leaves**, pinned rather than refused: a context class that overrides `set` decides these
writes itself, so one whose override only records and calls `super.set` lets `undefined` be rebound
on it. A key the context resolves to a value other than `undefined` stays writable, one the host
holds or one a lookup answers, and the write lands on the context's own store, which is read before
the lookups, so a later read sees the written value. A key held as `undefined` resolves to nothing,
as [A43](#a43) counts it, so `undefined = 1` over `{ undefined: undefined }` is refused.

**Widened before release, from the fix's code review (its W1).** Under a case-sensitive walk the
name test first matched `undefined` only as spelled, but a context built with `caseInsensitive` on
the context alone, the split the README warns of, stores into a case-insensitive `Registry`. There
`UNDEFINED = 1` landed, and the case-sensitive read of `undefined`, which asks that store for
`undefined`, found it. Measured on `EvalContext.fromContext({}, { caseInsensitive: true })` with walk
options `{}`: `UNDEFINED = 1` gave `1` and `undefined` then read `1`. A plain-object original under
context-level `caseInsensitive`, as `new EvalContext({}, { caseInsensitive: true })` holds, is not
such a store: there `undefined` still read `undefined`. So any spelling of `undefined` now also
counts when the store the write lands in, the context's original, compares keys case-insensitively.
`TRUE`, `NULL` and `FALSE` keep the walk's mode, since a case-sensitive walk never reads them as
literals. The store test is `isCaseInsensitiveStore`, in `classes/common/context.ts`, the one copy of
the predicate `eval-context.ts`'s `spellingIn` also calls. Six cases pin it and its neighbours:
- `UNDEFINED = 1` and `Undefined++` over that store, walked case-sensitively, are refused, leave the
  key list empty, and leave `undefined` reading `undefined`;
- `TRUE = 0` over the same store and walk writes, as an ordinary name;
- `undefined = 1` over `{ undefined: undefined }`, case-sensitively, is refused;
- under `caseInsensitive`, `(undefined => (UNDEFINED = 2))(1)` and `(TRUE => (True = 2))(1)` are
  refused with no scope left, since [A47](#a47)'s parameter scope does not match the case
  variant. A47's fix, 2026-10-28, made both a parameter write, and moved the row.

The store test dropped, the two refusal rows over that store failed and nothing else did.

**Condition (a) is implied by (b), for `EvalContext`'s own `getKey`.** `getKey` resolves through the
pushed scopes first, by presence, so a name a scope binds is always resolved, and (b) alone keeps a
parameter's shadowing legal. The two part only on a context class that overrides `getKey` and keeps
`EvalContext`'s `set`, and a case with such a class is what proves (a) load-bearing. The fix's first
probe, (a) dropped, stayed green against every other case, which is how this was found.

*Verified*: test-first, in `read-only-names.spec.ts`, a new spec beside the visitor, 28 cases, and
six more from the widening above, 34 in all.
Against the visitor before the fix, the 14 refusal cases failed, each at "expected a throw", and the
other 14 passed, since they pin what stays allowed. In both modes:
- `undefined = 1`, `undefined++`, `--undefined` and `undefined += 1` throw the message with
  `undefined`, which covers both `assignToBinding` callers and the compound path, and leave the
  context's whole key list empty and no scope on the stack; afterwards `undefined` reads `undefined`
  and `x === undefined` is `true`;
- `(undefined => (undefined = 2, undefined))(1)` gives `2` and leaks nothing, on a plain context and
  on one whose `getKey` resolves nothing;
- a context class whose `set` throws an error of its own throws that error;
- a context class whose `set` records and calls `super.set` is written, the limit above.

Case-sensitively, `TRUE = 0`, `NULL = 1` and `UNDEFINED = 1` are allowed, as ordinary names. Under
`caseInsensitive`, `UNDEFINED = 1`, `Undefined++`, `TRUE = 0`, `NULL = 1`, `FALSE = 1` and
`False += 1` throw with the name as written and leave the key list empty, the literal still reading
as itself. In the same mode, `(TRUE => (TRUE = 5, TRUE))(1)` gives `5`, `TRUE = 2` on `{ TRUE: 1 }`
writes the host's key, and `undefined = 1` where a lookup answers `undefined` with `7` writes and reads
back `1`. In `eval-signals`' `signal-context.spec.ts`, two cases, one per mode, assert that
`undefined = 1` on a signal context still throws `SignalContextWriteError`. That spec ships in no
package.

Wrong implementations, each applied alone and run against all 28 cases:
- **(a) dropped, the check made whether or not a scope binds the name**: 2 failed, the shadowing case
  on the context whose `getKey` resolves nothing, in each mode. Against the 26 cases before that
  case existed, nothing failed;
- **(b) dropped**: 2 failed, the host-held `TRUE = 2` and the lookup case;
- **(a) and (b) dropped together**, run against the 26: 5 failed, the three shadowing cases on a
  plain context and the two above;
- **(c) made case-sensitive in both modes**: 6 failed, the `caseInsensitive` rows for `UNDEFINED`,
  `Undefined`, `TRUE`, `NULL`, `FALSE` and `False`;
- **(d), the check's decision made before `contextSet` and thrown after it**: 14 failed, every
  refusal row, each at its key list after its message passed;
- **(e), the class comparison dropped**: 4 failed, the two overriding classes in each mode, and
  `eval-signals`' two new cases with them.

**The entry as it stood:**

ESTree parses `undefined` as an `Identifier`, not a `Literal`, and under `caseInsensitive` so is a case
variant of a literal name, `TRUE` or `NULL`, which reads as the literal. An identifier write to such
a name lands on the context like any other key, and `identifier.ts` reads the context before it
falls back to the literal, so every later evaluation on that context reads the written value.
JavaScript's global `undefined` is not writable: in strict code `undefined = 1` throws a `TypeError`,
and in sloppy code it writes nothing. `true`, `null` and `false` are literals, and assigning to one is
a `SyntaxError`; JavaScript has no case variant of them.

Measured 2026-10-22 against the production bundle, on `EvalContext.fromContext({})` and on
`EvalContext.fromContext({}, { caseInsensitive: true })`, each write on a fresh context and then the
reads on that same context. *Before* is the same bundle without [A43](#a43)'s fallback, which is the
tree before the A40/A41 batch for these rows:

| Mode | Write | Key written | Then reads | Before A43's fallback |
| :--- | :--- | :--- | :--- | :--- |
| case-sensitive | `undefined = 1` | `"undefined"` | `undefined` is `1`; `x === undefined` is `false` | the same |
| case-sensitive | `undefined++` | `"undefined"` | `undefined` is `NaN`; `x === undefined` is `false` | the same |
| case-sensitive | `UNDEFINED = 1`, `TRUE = 0`, `NULL = 1`, `FALSE = 1` | the name | that name reads the value; nothing else changes | the same |
| `caseInsensitive` | `undefined = 1` | `"undefined"` | `undefined` and `UNDEFINED` are `1`; `x === undefined` is `false` | the value `undefined` written as a key; nothing rebound |
| `caseInsensitive` | `undefined++` | `"undefined"` | `undefined` and `UNDEFINED` are `NaN`; `x === undefined` is `false` | the same as the row above |
| `caseInsensitive` | `UNDEFINED = 1` | `"UNDEFINED"` | `undefined` and `UNDEFINED` are `1`; `x === undefined` is `false` | the same as the row above |
| `caseInsensitive` | `TRUE = 0` | `"TRUE"` | `TRUE` is `0`; `true` is still `true` | the same as the row above; `TRUE` stays `true` |
| `caseInsensitive` | `NULL = 1` | `"NULL"` | `NULL` is `1`; `null` is still `null` | the same; `NULL` stays `null` |
| `caseInsensitive` | `FALSE = 1` | `"FALSE"` | `FALSE` is `1` | the same; `FALSE` stays `false` |
| both | `(undefined => undefined)(1)` | none | gives `1`, as JavaScript does: a parameter may shadow `undefined` | the same |

On a fresh context, before any write, `undefined`, `x === undefined`, `true` and `null` read as
JavaScript's in both modes. Case-sensitively, `UNDEFINED`, `TRUE`, `NULL` and `FALSE` are ordinary
names that read `undefined`; under `caseInsensitive` they read as the literals.

**What predates the batch, and what it introduced.** The two case-sensitive `undefined` rows predate
it, unchanged. The case-sensitive rows for `UNDEFINED`, `TRUE`, `NULL` and `FALSE` are not a defect:
those are ordinary names in that mode, and rebinding one shadows nothing. Every `caseInsensitive` row
was introduced by A43's fallback. Before it, each of those writes went to the value `undefined` as a
key, which no read can match, so nothing was rebound. That was A43's own defect; the fallback fixed
it and opened this one.

**Fidelity, not security.** `SECURITY.md`'s threat model leaves writing a context key within an
expression's reach: a write to a key the context resolves "lands on the caller's own object", and
`eval-core`'s one write policy is the member-write check, while refusing key writes is what
`eval-signals` adds. Rebinding `undefined` is such a write. Its harm is to later evaluations on the
same context, which read the rebound value. `eval-signals` and `eval-forms` cannot reach it, since a
signal context's `set` refuses every key write. A plain `EvalContext` reused across expressions from
different authors can.

**Decided 2026-10-22, before the fix**: refuse, by throwing
`Assignment to read-only name "<name as written>".`, the shape of the `const` error, a binding write
where all four hold:
- **(a)** no pushed scope binds the name, so a parameter or a `let` may still shadow it, as
  `(undefined => undefined)(1)` does in JavaScript;
- **(b)** the context does not resolve the name, `getKey` giving `undefined`, so a host that holds
  the key keeps it writable;
- **(c)** the name is one the evaluator resolves to a built-in value: `undefined` in both modes, and
  under `caseInsensitive` any spelling of a name in `identifier.ts`'s `literals` registry,
  `undefined`, `null`, `true` and `false`. `NaN` and `Infinity` are not in the set: measured on an
  empty context, the evaluator resolves neither, and `NaN`, `Infinity` and `INFINITY` each give
  `undefined` in both modes;
- **(d)**, decided at the fix's gate: the context's `set`, resolved by class as `context-method.ts`
  resolves methods, is `EvalContext.prototype.set`. **A context class that overrides `set` decides
  these writes itself.** Without (d) the refusal would pre-empt a signal context's
  `SignalContextWriteError`, which `eval-forms` and `eval-signals` promise for every assignment and
  which `eval-forms`' error policy rethrows by class, so a rule `undefined = 1` would have rendered a
  silent blank under the default policy.

A throw rather than a no-op: it names the misuse, where a no-op would leave `undefined = 1` giving
`1` and the context unchanged, which reads as a write that happened. The check runs before
`contextSet`, so a refused write leaves the context unchanged.

*Recorded*: this entry; [A43](#a43)'s retired entry and the `[0.13.2]` A43 and A46 lines in
`modules/eval-core/CHANGELOG.md`.
*Verified*: found by the batch's code review, which measured the `undefined` rows against the
built bundle. Re-measured 2026-10-22 with a throwaway script outside the repository, against the
production bundle built from the batch's tree and against the same tree built without A43's
fallback, the Angular compiler loaded.

<a id="a44"></a>
## A44 — Under `caseInsensitive`, a member write to a case variant creates a new key

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-24**, as step 3 of the
[A45 plan](a45/plan.md); released 2026-10-26 in `eval-core` 0.14.0, tagged 0d305a3. Opened
2026-10-22 by the [A40](#a40) and [A41](#a41) batch, whose `caseInsensitive` case matrix found it.
It predates that batch

Under `caseInsensitive`, a member read matches a case variant of the property, and a member write
does not. The write uses the property as the expression spells it, so a case variant creates a new
key beside the one the read matched. Measured 2026-10-22 against the production bundle built from
the batch's tree, under `caseInsensitive`, the context a plain object:

| Expression | On `{ obj: { x: 1 } }` | `obj` afterwards |
| :--- | :--- | :--- |
| `OBJ.X = 2` | gives `2` | `{ x: 1, X: 2 }` |
| `OBJ.X += 1` | gives `2`, from the matched `x` | `{ x: 1, X: 2 }` |
| `OBJ.X++` | gives `1`, from the matched `x` | `{ x: 1, X: 2 }` |
| `obj.X = 2` | gives `2` | `{ x: 1, X: 2 }` |

The root identifier is not the cause, since `obj.X = 2` does the same; an identifier write corrects
its key ([A43](#a43) is its case where nothing matches). The read and the write of one compound
assignment or update therefore reach different keys.

**What it held back.** `update-expression.spec.ts`'s `caseInsensitive` leg spelled every source as
the data spells it, `x` and `obj.x`, because a case-variant spelling of the member rows failed on
this entry and not on the update. The fix added those rows: the matrix again, with the property
spelled as a case variant.

**Related, and documented rather than recorded.** A plain object handed to `new EvalContext`, with
`caseInsensitive` on the context and on the walk, matches no case variant at all, for a read either:
measured the same day, `2 + 3 * A` on `{ a: 10 }` gives `NaN`, where `EvalContext.fromContext`, a
plain object handed to the walk and a case-insensitive `Registry` each give `32`. The `eval-core`
README says so, since 0.13.2.

*Fixed* 2026-10-24, in the plan's step 3 (its D4, § 3.4). `evaluateMember` returns the key its lookup
matched in a fifth tuple slot, and update's member branch and the compound branch write to it; the
`=` resolver matches the key without reading the value. `OBJ.X = 2`, `obj["X"] = 2`, `OBJ.X += 1`
and `OBJ.X++` on `{ obj: { x: 1 } }` write `x`, and `c.G = 1` calls the setter `g` an instance
inherits. A key the lookup matches on nothing, `obj.Y = 2`, is written as spelled.

*Verified*: the plan's characterisation spec, `assignment-target.spec.ts`, group A, whose eight
`caseInsensitive` rows flipped at step 3, each against the native run of its `nativeAs`, the matched
key; and `update-expression.spec.ts`'s "under caseInsensitive, a case variant of the member (A44)",
36 cases, `OBJ.X` over `{ obj: { x } }` against the native update, each asserting that `obj`'s own
keys are exactly `['x']`. Step 3's probe (v), the key as spelled in the resolver, the compound branch
and the update, turned exactly those 44 cases red. The defect itself was found by the A40/A41
batch's matrix, and measured 2026-10-22 with a throwaway script outside the repository, against the
production bundle: `OBJ.X = 2`, `OBJ.X += 1` and `OBJ.X++` through a temporary spec, and the table
above through `evaluate(parse(…), EvalState.fromContext(…))`.

*Recorded*: this entry; `modules/eval-core/CHANGELOG.md`'s `[0.14.0]` › Fixed.

<a id="a45"></a>
## A45 — An assignment evaluates its target as an operand and its right side unconditionally

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-24**: part 1 on 2026-10-22,
released 2026-10-23 in `eval-core` 0.13.3, tagged 021d5e4; part 2 in steps 2 and 3 of the
[A45 plan](a45/plan.md), released 2026-10-26 in `eval-core` 0.14.0, tagged 0d305a3. Opened
2026-10-22 by the [A40](#a40) and [A41](#a41) batch

`assignment-expression.ts` evaluated `node.left` as an operand and `node.right` after it, then
applied the operator to the two values. For a member target it then evaluated the target a second
time, through `evaluateMember`, to find the object and key it writes. Up to 0.13.2 it did that, and
wrote, in every case. JavaScript evaluates a member target's object and key once, reads the target's
value only for a compound or logical operator, skips the right side when a logical assignment
short-circuits, and then writes nothing.

Measured 2026-10-22 against the production bundle built from the batch's tree, through
`evaluate(parse(…), EvalState.fromContext(…))`, beside the same expressions run natively. The table
was one; its short-circuit and policy rows are part 1's, and the rest are part 2's.

**Two parts, both fixed.** Part 1 is a logical assignment that short-circuits; part 2 is the target
evaluated as an operand, and twice for a member.

**1. A logical assignment that short-circuits — Retired 2026-10-22, fixed.** Released
2026-10-23 in `eval-core` 0.13.3, tagged 021d5e4.

| Expression | Up to 0.13.2 | Now | JavaScript |
| :--- | :--- | :--- | :--- |
| `a \|\|= f()`, `a` truthy | `f` called once | `f` not called | `f` not called |
| `a &&= f()`, `a` falsy | `f` called once | `f` not called | `f` not called |
| `a ??= f()`, `a` not nullish | `f` called once | `f` not called | `f` not called |
| the same three on a member target, `o.a` | `f` called once each | `f` not called | `f` not called |
| `o.g \|\|= 1`, the getter truthy | getter 2, setter 1 | getter 1, setter 0 | getter 1, setter 0 |
| `o.a \|\|= 9`, `o.a &&= 9`, `o.a ??= 9`, each short-circuiting, under a policy that refuses what the walk did not create | refused, `o.a` unchanged | no write, so nothing to refuse | no write, so nothing to refuse |

The value of every short-circuited row was already JavaScript's: the evaluator computed the operator
on the two values and wrote back the value the target already held. What differed was effects: a
right side that should not run ran, and a logical assignment always wrote, so a write policy refused
a short-circuited one that JavaScript would not write.

The fix is `logical-expression.ts`'s rule, applied once the left value is popped: for `||=` on a
truthy value, `&&=` on a falsy one and `??=` on one that is not nullish, the visitor pushes that
value and returns. The right side is not evaluated, and `evaluateMember`, the policy,
`assignToBinding` and `safeSetProperty` are not reached. The `o.g ||= 1` row follows from that
without being aimed at: its second read was `evaluateMember`'s, which only the write path calls. A
logical assignment that does not short-circuit still read a member target twice; that was part 2.

Logical assignment is ES2021, and `EvalService` parses at `ecmaVersion: 2020`, which refuses it at
the parse. It reaches the visitor only through a caller's own parser options, as `parse` with
`ecmaVersion: 2021` does.

*Verified*: `assignment-expression.spec.ts`, "a logical assignment that short-circuits (A45 part 1)",
64 cases. 28 compare against the same expression run natively: the 16 identifier value rows, each
operator short-circuiting and not in both modes, and the 8 member value rows, for the result, the
target afterwards and the right side's call count; the 3 policy rows above that do not throw, for
the result; and the `o.g ||= 1` row, for the result and the getter and setter counts. The 24
recorder rows check the writes, through a context's `set`, a recording policy and a proxy on the
member's object, against each row's short-circuit flag, which the value rows confirm natively. The
other 12 check values written in the case: the policy's refusal of a write that does not
short-circuit; the read hooks of `a ||= b` and the `'after'` node hook of `a ||= f()`, each
short-circuiting and not; the value stack and the scopes after the expression runs in an arrow body;
`const c = 1; c ||= 2`, which gives `1`; `TRUE ||= 1` under `caseInsensitive`, which gives `true`;
and `fetch ||= 1`, refused by the funnel as `fetch || 1` is, a pin of existing behaviour that passed
before the fix and does not discriminate it. Each probe was applied alone and reverted, and its
failures read case by case:
- the right side evaluated once, before the test: 17 red, every short-circuiting call-count row, the
  read hook rows, the two short-circuiting arrow rows and the short-circuiting node hook row;
- the write kept on a short-circuit: 18 red, the short-circuiting recorder rows, the three policy
  rows, and the getter, `const` and `TRUE` rows;
- `??=` tested as falsy: 14 red, every `??=` row on `0` or `''`;
- no early return, falling through to the old path: 35 red, the unfixed code's set and the four rows
  added since, each on its first effect assertion: call count, writes, the policy's refusal, the
  read of `b`, the getter count, a write path's refusal, or a second `'after'` event. The values stay
  right, since `evaluate` pops the top value and the stray one sits under it;
- since that probe reds the arrow rows before their stack assertion, one more: a second push of the
  value on the short-circuit path, 2 red, the two short-circuiting arrow rows, at the stack
  assertion. Nothing else in the spec sees a stray push;
- the short-circuit path's `afterVisitor` dropped: 1 red, the short-circuiting node hook row, at
  `completed`. Its event count stays 1, since `exit` flushes the open frame when the enclosing
  statement closes, synthesised and without a value; the row asserts both.

The node hook row that does not short-circuit is the arm that tells the two apart, on the path the
fix leaves alone; no probe reds it. The `o.g ||= 1` row was first measured after the fix through a
temporary spec, deleted after, and is now the spec's getter row.

**2. A target evaluated as an operand — Retired 2026-10-24, fixed** in steps 2 and 3 of the
[A45 plan](a45/plan.md), which reopened Phase 1's decision that assignment targets emit read events
([`side-effects/phase-1-plan.md`](side-effects/phase-1-plan.md):274-280). Released 2026-10-26 in
`eval-core` 0.14.0, tagged 0d305a3.

| Expression | Up to 0.13.3 | From 0.14.0 | JavaScript |
| :--- | :--- | :--- | :--- |
| `o.g = 1`, `g` an accessor | getter 2, setter 1 | getter 0, setter 1 | getter 0, setter 1 |
| `o.g += 1` | getter 2, setter 1 | getter 1, setter 1 | getter 1, setter 1 |
| `o.g &&= 1`, the getter truthy | getter 2, setter 1 | getter 1, setter 1 | getter 1, setter 1 |
| `getObj().x = 1` | `getObj` called twice | once | once |
| `obj.fetch = 1` and `fetch = 1`, `fetch` the listed function | throws `Access to dangerous function "fetch" is blocked for security reasons`; the function stays | writes `1` | writes `1` |

The `o.g &&= 1` row was measured 2026-10-22 with part 1's fix, through the same temporary spec; it
is the double read on a logical assignment that does not short-circuit. What differed was effects,
in two kinds:
- **a member target was evaluated twice**: its getter and its object expression ran twice, and the
  write reached whatever the second evaluation yielded;
- **the funnel refused an assignment over a listed function**, since the target was read as an
  operand even for `=`. That refusal was the read's, not the write's. No write path refuses
  overwriting a listed function: `++obj.fetch` has overwritten one since before 0.13.0, and
  `obj.fetch++` does from [A40](#a40)'s fix, with `NaN`, and no function value reaches anything.
  `SECURITY.md` states it.

**Fidelity; no refusal skipped.** Every extra evaluation passed through the same visitors as the
first, so each extra read and call was checked as the first was, and the table's deviations added a
refusal, the funnel's at an `=` target, rather than skipped any.

**The direction this entry recorded**, which the plan decided as its D1–D6: evaluate a member
target's object and key once, and read its value only for a compound or logical operator. That is
the decision Phase 1 made the other way: `a.b = 1` reported a read of `a.b`, by design. It cost three
things, which is why it needed a plan:
- **`evaluateMember`'s split, on the M19 hot path.** `evaluateMember` resolves the object and key
  and reads the value in one call, for every member read, a call's callee and an update's operand as
  well as an assignment's target. The plan kept the read path's shape (its D6) and gave `=` its own
  resolver instead; its step 4 measured the member read at −0.86% by median, positive in 4 of 12
  rotations, and the member write at −20.90%, positive in 0 of 12.
- **Node hooks and trace.** The target was walked as an operand, `callback(node.left)`, so a node
  hook saw it enter and exit and the trace recorded its value. It is no longer walked: node hooks
  and the trace see the target's object and a computed key, and an identifier target not at all.
- **`SECURITY.md`.** The funnel's refusal of `obj.fetch = 1` and `fetch = 1` is gone, and they write
  as an update does. "Reads that only inspect the value throw too" lost its assignment bullet.

`fetch ||= 1` was not part 2's: a logical assignment reads its target's value in JavaScript too, so
the funnel's refusal there stays, as it does for `fetch || 1`. Part 1's spec pins it.

**Logical assignment is unreachable downstream today**, because `CompilerService`, `/reactive` and
`/signals` pass `defaultParserOptions`, at `ecmaVersion: 2020`, on every call. Whoever raises the
default `ecmaVersion` to 2021, or writes into `defaultParserOptions` in place (the route
[A34](#a34) records), has to revisit the downstream sites that call a
`SignalContextWriteError` "illegal on every recompute with every dataset": a short-circuit makes that
write error depend on the data. `git grep` on 2026-10-22 finds three in source (`eval-signal.ts` and
`error-policy.ts` twice), four in specs (`eval-signal.spec.ts`, `field-schema.spec.ts`,
`rules.spec.ts` and `evaluate-rule.spec.ts`), and one in `eval-forms`' README; that package's
CHANGELOG says it of a released version.

*Fixed* 2026-10-24, part 2. Step 2 gave a compound or logical target update's shape, one
`evaluateMember` call for a member and no walk for an identifier, and passed the value it reads
through the funnel's check, so `fetch += 1` and `obj.fetch ||= 1` are still refused. Step 3 gave `=`
its own resolver, which walks the object and a computed key, makes the read path's key checks before
the right side (the plan's D7), and reads nothing. The identifier update gained the blocklist checks
and the read event an assignment target had (D8, D9). Read events follow the reads: `a.b = 1`
reports `a`, `x = 1` nothing, and a compound or logical assignment one read of its target. The
release is breaking by behaviour, not by shape (the plan's § 5).

*Verified* (part 2): `assignment-target.spec.ts`, the plan's characterisation spec, 214 cases in both
modes: 184 written at its step 1, each row marked with the step that flips it, group T's 16 added by
the plan's Revision 4, group V's 8 by step 2 and three D7 rows' 6 by step 3. The plan's prototype
turned red exactly the marked cases of step 1. Before step 2's rows were rewritten, its code turned
exactly 28 cases red, every one marked `2`; before step 3's, exactly 55, every one marked `3`;
nothing else in `eval-core` either time. Each step's probes, applied alone and reverted, are in the
plan's step 2 and step 3 outcomes: the funnel's check dropped turned 9 cases red, the walk restored
for `=` 37, and D9's read event dropped from the update 4. The 18 held cases name the entries that
keep them, [A48](#a48)–[A51](#a51). The defect was noticed in the A40/A41
batch, while correcting `SECURITY.md`'s account of why `obj.fetch = 1` threw, and measured
2026-10-22 with a throwaway script outside the repository, against the production bundle with the
Angular compiler loaded, each row run natively beside it.

*Recorded*: this entry; `SECURITY.md`, "No write path refuses overwriting a listed function";
`modules/eval-core/CHANGELOG.md`'s `[0.13.3]` › Fixed and `[0.14.0]` › Breaking.

<a id="a47"></a>
## A47 — An arrow's parameter scope is pushed without the walk's options, so it is case-sensitive under `caseInsensitive`

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-28**; released 2026-10-30 in
`eval-core` 0.14.1, tagged 95932e6. Was Open, not scheduled. Opened 2026-10-22 by the code review of the
[A40](#a40) and [A41](#a41) batch (its N1); it predated that batch

*Fixed* 2026-10-28, as a one-commit item. `arrow-function-expression.ts` pushes the parameter scope
as `contextPush(st.context, newContext, st.options)`, as `program.ts`, `block-statement.ts` and
`for-statement.ts` push theirs, so under `caseInsensitive` `fromContext` copies the parameter
bindings into a case-insensitive `Registry`. No other source changed, and nothing on the published
surface. Under `caseInsensitive` an arrow's parameters are now matched case-insensitively, and a
case-variant write reaches the parameter, not the caller's context. A case-variant write to a
parameter named like a literal is a parameter write: [A46](#a46)'s refusal needs no pushed scope to
bind the name, and the scope now binds it.

Re-measured 2026-10-28 against the production bundle, before and after the fix, over each of the
three store shapes a caller hands the walk under `caseInsensitive` — a plain object, a
`Registry.fromObject(…, { caseInsensitive: true })` and `EvalContext.fromContext(…,
{ caseInsensitive: true })` — with the same result on each:

| Expression | Context | Before | After |
| :--- | :--- | :--- | :--- |
| `(x => X)(1)` | `{}` | `undefined` | `1` |
| `(x => X)(1)` | `{ x: 10 }` | `10`, the context's `x`; a dependency tracker records `X` | `1`; the tracker records nothing |
| `(x => (X = 5, x))(1)` | `{}` | `1`, and `X` holds `5` on the context | `5`, the context empty |
| `(x => (X = 5, x))(1)` | `{ x: 10 }` | `5`, `x` still `10` | the same |
| `(({ a }) => A)({ a: 4 })` | `{}` | `undefined` | `4` |
| `(undefined => (UNDEFINED = 2))(1)` | `{}` | throws `Assignment to read-only name "UNDEFINED".` | `2`, the context empty |
| `(TRUE => (True = 2))(1)` | `{}` | throws `Assignment to read-only name "True".` | `2`, the context empty |

Every row leaves the scope stack empty. A plain object's write lands on the `Registry` copy
`fromContext` makes, never on the caller's own object, before the fix as after. The second row is
the one the fix changes most: the caller's data was read where the parameter was meant, and with a
dependency tracker, `items.map(item => ITEM.n)` over `{ items: [{ n: 1 }], item: { n: 9 } }` gave
`[9]` and recorded `items`, `ITEM` and `ITEM.n`, and now gives `[1]` and records `items` alone. The
read event itself is unchanged, the key `x` on the context; what changes is that it is a scope
read. With `caseInsensitive` off, the same rows are unchanged by the fix: a case variant is
another name, so `(x => X)(1)` is `undefined` and `X = 5` writes `X` on the caller's object. And a
case-insensitive `EvalContext` walked case-sensitively, the split the README warns of, is unchanged
too, since the scope follows the walk's options: there `(x => X)(1)` over `{ x: 10 }` gives `10`.

*Verified*: test-first. `arrow-function-expression.spec.ts` gains 20 cases: the five rows above
without the literal names, under `caseInsensitive` over each of the three store shapes, each
asserting the value, an empty scope stack, the caller's own object and `context.original`, and the
`{ x: 10 }` read the tracker's dependencies as well; the four sources with `caseInsensitive` off
over a plain object, asserting the value and the caller's object; and the split shape's read. `read-only-names.spec.ts`'s
two literal-named rows move from a refusal to a parameter write, reading the parameter back, as
`(TRUE => (True = 2, TRUE))(1)`, and asserting `2`, an empty scope stack and an empty key list, with
the same count. Against the visitor before the fix, 11 cases failed at first: the three
`caseInsensitive` rows read over `{}`, on each of the three shapes, and the two moved rows. The
`{ x: 10 }` write passes before the fix as after, on every shape, since the context corrects `X` to
`x` through its own key; it pins that the fix keeps that route. The fix's code review (its W1)
found the `{ x: 10 }` read, which no case had pinned, and its three cases were added red. It also
found (its W2) that the moved rows asserted only the assignment's own value, which is `2` wherever
the write lands, hence the read-back. Wrong implementations, each applied alone:
- **the options dropped**, the fix reverted, against all of `eval-core`: 14 failed, the 11 and the
  three `{ x: 10 }` reads, and nothing else did;
- **the scope always pushed with `{ caseInsensitive: true }`**, against all of `eval-core`: the
  four cases with `caseInsensitive` off and the split shape's failed, and nothing else did;
- **`EvalContext.setInScope` reporting a write it did not make**, against the two specs alone,
  since across `eval-core` it hung the run: 13 failed, among them both moved rows and the six
  parameter writes above, the rest the existing shadowing rows of `read-only-names.spec.ts`.

**The entry as it stood:**

`arrow-function-expression.ts:35` pushes the parameter scope as `contextPush(st.context, newContext)`,
without `st.options`. So under `caseInsensitive` the scope is a plain record, read by exact key, while
the context and every other scope are case-insensitive. The other three scope pushers pass the
options: `program.ts:50`, `block-statement.ts:54` and `for-statement.ts:81` each call
`contextPush(st.context, {}, st.options)`, and `block-statement.ts`'s comment says why: `fromContext`
copies a plain record into a `Registry` only when the option reaches it.

Measured 2026-10-22 against the production bundle, under `caseInsensitive`, through
`EvalContext.fromContext(…, { caseInsensitive: true })`:

| Expression | Context | Result | Context afterwards | JavaScript, read case-insensitively |
| :--- | :--- | :--- | :--- | :--- |
| `(x => X)(1)` | `{}` | `undefined` | unchanged | `1` |
| `(x => (X = 5, x))(1)` | `{ x: 10 }` | `5`: the parameter was written | `x` still `10` | `5` |
| `(x => (X = 5, x))(1)` | `{}` | `1`: the parameter was not written | `X` holds `5` | `5`, and the context unchanged |
| `{ let x = 1; X }` | `{}` | `1` | unchanged | `1` |

The second row writes the parameter only by way of the context: `getKey` corrects `X` to `x` through
the context, and `assignToBinding` then finds `x` in the parameter scope. With nothing to correct it
against, the third row writes the consumer's context. Before
[A43](#a43)'s fallback it wrote the key `undefined` there. The last row is the
contrast: a block scope, pushed with the options, matches the case variant. Every row leaves the
scope stack empty.

**Fidelity**: an arrow body reads and writes its own parameters case-sensitively in a mode that
promises otherwise, and a write can land on the consumer's context instead of the parameter.

**Since [A46](#a46), a literal-named parameter is the exception.** A case-variant
write to one, `(undefined => (UNDEFINED = 2))(1)` or `(TRUE => (True = 2))(1)`, throws
`Assignment to read-only name` instead of rebinding the literal on the consumer's context, the third
row's outcome before A46. `read-only-names.spec.ts` pins the throw. This entry's fix turns it into a
parameter write, and moves that pinned row.

*Recorded*: this entry; `modules/eval-core/CHANGELOG.md`'s `[0.14.1]` › Fixed.
*Verified* (as opened): found by the batch's code review. Re-measured 2026-10-22 with a throwaway
script outside the repository, against the production bundle with the Angular compiler loaded.

<a id="a52"></a>
## A52 — Under `caseInsensitive`, an identifier holding `null` reads as `undefined`

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-10-24**, as step 2 of the
[A45 plan](a45/plan.md) (its D10); released 2026-10-26 in `eval-core` 0.14.0, tagged 0d305a3.
Opened 2026-10-23 by the plan's Revision 2, whose measurement of its D9 found it. It predates that
plan

`identifierVisitorCaseInsensitive` read `context.get(name) ?? literals.get(name)`. The literal
fallback, which resolves `TRUE`, `Undefined` and their kin, was taken for `null` as well as for
`undefined`. So a context key holding `null` read as whatever the literals registry holds under that
name, which is `undefined` for every ordinary name. A member's `null` was unaffected. Measured
2026-10-23 against the production bundle, on `{ x: null, o: { x: null } }`:

| Expression | Case-sensitive | `caseInsensitive` | JavaScript |
| :--- | :--- | :--- | :--- |
| `x` | `null` | **`undefined`** | `null` |
| `x === null` | `true` | **`false`** | `true` |
| `x += 1` | `1` | **`NaN`**, and writes `NaN` | `1` |
| `x ??= 5` | `5` | `5` | `5` |
| `x++` | `0`, writes `1` | `0`, writes `1`: the update reads through `get` | `0` |
| `o.x` | `null` | `null` | `null` |

**Why it was found then.** The A45 plan's D9 has the identifier update read through the same target
read as a compound assignment. Run with this fallback, that turned `update-expression.spec.ts`'s four
`caseInsensitive` `null` rows red (`x++`, `x--`, `++x` and `--x` on `null` gave `NaN`). Taken only on
`undefined`, the fallback kept all 2880 cases green and gave `x += 1` its JavaScript value. The plan
adopted that for its own target read (its D9, Revision 2).

**The fix, as planned** (the plan's D10, Revision 3). The identifier visitor reads through the same
function, so there is one `caseInsensitive` identifier read, with the fallback on `undefined` only.
Measured 2026-10-23 with the plan's prototype (its M11):
- all three suites stayed green, at 2880 / 443 / 380;
- every row above gave JavaScript's value, in both modes;
- `n.x = 1` on a `null` `n` now throws the case-sensitive message, `…non-object: object`.

*Fixed* 2026-10-24, as planned: `readCaseInsensitive` (`identifier.ts`) is the one
`caseInsensitive` identifier read, the visitor's and the target read's, and it falls through to the
literals registry only for `undefined`.

*Verified*: the plan's characterisation spec, `assignment-target.spec.ts`: group N's `x === null`
and group B's `n.x = 1`, under `caseInsensitive`, flipped at step 2, and N's `x += 1` gives `1`.
Step 2's probe (vi), `??` in the shared read, turned 3 cases red, and (vii), `??` in the visitor
alone, exactly those two; step 3's (xi), the target read's fallback by `??`, turned 6 red, among
them `update-expression.spec.ts`'s four `null` rows. The defect was measured 2026-10-23 with a
throwaway script outside the repository, against the production bundle built at db287da and the
plan's prototype, with the Angular compiler loaded; the four red cases by running `eval-core`'s suite
against the prototype.

*Recorded*: this entry; the [A45 plan](a45/plan.md) § 1.4, M9; `modules/eval-core/CHANGELOG.md`'s
`[0.14.0]` › Fixed.

<a id="a53"></a>
## A53 — Under `caseInsensitive`, a timing harness's processes slow 5–9× about 2.7 s in, on one machine

**Package** core · **Kind** decision, then fix · **Status** **Retired — decided 2026-10-31: a limit of
the harness on one machine, not the library**; ships in no package. Was Open. Opened 2026-10-25 by the
[A45 plan](a45/plan.md)'s step 5, from its step 4's timing. Present in 0.13.3's code and 0.14.0's
alike, so it predates the plan

On one machine, Windows with Node 26.4.0, almost every `caseInsensitive` process in the A45 plan's
step 4 harness slowed 5–9× partway through its timed rounds. That held in both bundles, the plan
commit's (db287da) and step 3's (93d76b2), and on every path, the identifier read included. A
process's slow round is its first round above twice the fastest of its first three. Measured
2026-10-25, the harness and machine as the plan's step 4 outcome records them:
- **(a) By elapsed time, not by evaluation count.** 175 of 180 processes slowed. The time to a
  process's first slow round, its warm-up estimated as 20,000 × round 1's µs plus its preceding
  rounds, was 2.50–3.29 s, median 2.72 s. Each bundle and path's median lay between 2.54 s and
  2.80 s. So db287da's member write, at about 6.7 µs per evaluation, slowed at round 7 or 8, and step
  3's, at about 3.9 µs, at round 12 or 13: the same time, after different counts. The five processes
  that never slowed ran 3.10–6.32 s in total, three of them in one rotation.
- **(b) One case-sensitive member write, 60 rounds of 60,000, run alone**: 0.747–0.832 µs in every
  round, with no rising trend, through 2.87 s of timed evaluation. 150 of the 175 had slowed by that
  point. No case-sensitive process in the pass ran longer than 0.81 s.
- **(c) A cloud run**, as reported: Linux, Node 22.22.0 and 26.12.1, both bundles, `obj.x = 1` and
  `obj.x` under `caseInsensitive`, 20,000 + 15 × 60,000. No slowdown, and the heap flat at 22–40 MB.

So what the bundles differ in decides only how many evaluations a process makes before the
slowdown, not whether it comes. No arm separates the two candidate causes: the platform or Node
version, and something the `caseInsensitive` path builds per evaluation. **First decide which it
is**; a cause in the library is then a fix, and one in the platform a documented limit of the
harness. [A48](#a48) records an earlier harness's bimodal `caseInsensitive` write medians (the
plan's M7), which may be the same effect.

**Lead, unverified: allocation-driven garbage collection from the per-evaluation `Registry` copy.**
Under `caseInsensitive`, `EvalContext.fromContext` copies a plain context into a `Registry` on every
evaluation ([SR19](standing-rules.md#sr19), the plan's § 0 rule 7). If collecting those copies triggers the slowdown, its onset
would follow allocation over time rather than evaluation count. That would look the same across
bundles, as (a) does. No run has tested it.

**To verify** — this entry's runs, not yet made, each one process at a time with nothing else
running:
1. **The case-sensitive member write as one process**, 300 rounds of 60,000 (about 14 s): per-round
   µs, and when, if ever, it slows. (b) ran only 2.87 s, inside the 2.50–3.29 s window of (a), so it
   did not settle whether a case-sensitive process slows too.
2. **One `caseInsensitive` member-write process**, 30 rounds, with `process.memoryUsage().heapUsed`
   recorded after each round: whether the heap grows until the slowdown.

*Recorded*: this entry; the [A45 plan](a45/plan.md)'s step 4 outcome, "The `caseInsensitive`
slowdown, measured and not explained".
*Verified*: (a) from step 4's per-round data, with no new run; (b) a run after step 4's passes, its
bundle rebuilt from db287da and hash-equal to the run's; (c) reported from a cloud session, not
re-run here.

**Decided 2026-10-31: a limit of the harness on one machine, not the library.** Measured
2026-10-31 at 03bcb94, one process at a time, A45 § 3.8's loop with `heapUsed` read after each
round, the bundle built on both machines hash-equal (`F49E097E…19DB0D97`), and the decision rule
stated before the run. On Linux with Node 26.4.0: `caseInsensitive` `obj.x = 1`, 30 rounds, twice,
ran at 4.7–6.5 µs with no slow round in about 10 s; the case-sensitive write, 300 rounds, had none
in 16.4 s; the heap was a flat sawtooth, 22–38 MB. On this machine: (1) the case-sensitive write,
300 rounds, ran 0.62–1.31 µs, then slowed at round 298, 12.5 s of timed evaluation in, to 2.35,
6.90 and 4.31 µs. This is "To verify" run 1, and a case-sensitive process slows too, later.
(2) `caseInsensitive`, 30 rounds, slowed at round 10, 2.59 s in, to 14.3–33.9 µs for four
rounds, then ran 3.95–5.36 µs to the end. The heap was a 22–37 MB sawtooth, with no growth
before the slowdown. This is run 2. (3) The same, pinned to logical CPUs 0–11 (the performance
cores), had no slow round in 30, at 4.0–5.8 µs. (4) Pinned to 12–19 (the efficiency cores), it
ran 10.5–14.7 µs throughout. So the slowdown is an episode that passes, not a state: the A45
harness's 15 rounds ended inside one. It reaches a case-sensitive process too, pinning to the
performance cores removes it, and Linux with the same Node and bundle shows none. **Not
explained**: why a `caseInsensitive` process meets its first episode about 2.6 s in and the one
case-sensitive process at 12.5 s, and why the episode's 34 µs is slower than the efficiency
cores' 10.5–14.7 µs (scheduling on them at a reduced clock would fit; not measured). Neither
changes the decision. [SR28](standing-rules.md#sr28) now pins timed processes on such a machine.

<a id="a54"></a>
## A54 — Under `caseInsensitive`, a cached hit outlives an earlier own name that also matches

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-12-23** by ma54c (dba7303), a
re-cut of ma54a and ma54b, the first fix commit of `eval-core`'s backlog batch, its own commit after
the [Phase 14 plan](eval-rules/phase-14-plan.md); released in `eval-core` 0.16.4, published
2026-12-23, tagged at 7ebcd4c. Opened 2026-11-01 by the code review of the [A33 plan](a33/plan.md)'s
step 2. Present in `eval-core` 0.15.0 and unchanged by [A33](#a33)'s fix; the backlog batch chosen
at the Phase 14 plan's boundary ([SR48](standing-rules.md#sr48)), with [A68](#a68) and [F32](#f32)

As opened: a found key is reused while it is still an own key of the object
(`property-lookup-cache.ts`, the hit path), with no scan. A fresh lookup answers the first own name,
in own-name order, that matches. So after `y = { Prototype: 1 }` and a read of `y.PROTOTYPE`, then
`y.prototype = 7; delete y.Prototype; y.Prototype = 1`, which leaves the order
`prototype, Prototype`, `y.PROTOTYPE` reads `1` and `y.PROTOTYPE = 2` writes `Prototype`, where on a
fresh object of that order the read and the write are both refused "prototype" (measured,
`arms-A.json` and `arms-B1.json`), and `Prototype` keeps its value.

**Impact: a skipped refusal**, as A33's was. The blocked property's value is neither returned nor
written: `prototype` stays `7`.

**Fix, as opened**: re-validate a hit as A33's fix re-validates a miss, which costs the hit its
O(1); measure it ([SR28](standing-rules.md#sr28)).

**Measured before the choice** (2026-12-22, the reviewing chat's sandbox, Linux, Node 22.24.0, on
candidates made from 24cb015's bundle; pack `ma54a`'s `timing/`). The decision rule was written
before any timed run: 12 paired rotations with an A/A control, a path void when its control's median
is over ±3% and then rerun once, and a regression a median over +3% with at least 10 of 12 positive.
F1 is the fix as opened, every hit compared with the object's own names in order; F2 does not
remember a key found for a name that matches a blocked one. Each path is `caseInsensitive`:

| Path | 24cb015 | F1 | F2 |
| :--- | ---: | ---: | ---: |
| `x.K2`, 5 own keys | 4.8 µs | +1.1%, 8/12 | −0.6%, 5/12 |
| `x.K25`, 50 own keys, the rerun | 4.9 µs | +6.8%, 9/12 | +1.3%, 7/12 |
| `a.length`, an array of 100 | 4.9 µs | **+68.0%, 12/12** | −4.1%, 0/12 |
| `a.length`, an array of 10,000 | 4.8 µs | **715 µs, 12/12** | +2.8%, 7/12 |
| `o.K2`, a first lookup on a new object of 5 keys | 21.3 µs | +1.7%, 7/12 | +0.1%, 6/12 |

A miss on 50 own keys was void in both runs, its control at +3.8% and +10.0%, so no figure stands
for it; F2 changes nothing a repeated miss runs. An array's own names include its indices, so F1
lists all of them on each read of `length`. A third candidate, F1 with arrays exempt, answered an
ordinary pair of names as a fresh lookup does and still grew with the object, by about 60% on
`x.K25` over 1,000 own keys, by four runs of each, outside the rule. The fix's own build, timed the
same way beside 24cb015's, does not regress on `x.K2` (+1.3%, 7/12), `x.K25` (+1.9%, 7/12),
`a.length` over 100 items (−4.1%, 6/12) or, in the rerun after a void control, the first lookup
(+0.7%, 7/12). No candidate keeps more memory than 24cb015: 7.53 MB each for 10,000 objects of 50
keys, one hit each.

**Decided 2026-12-22 by the maintainer**, as recommended, via the question card, whose wording was
Claude's: F2, where the alternatives put were F1 with arrays exempt, F1, and no code change. So the
skipped refusal is fixed, and one part of the entry is a documented limit: for two own names that
differ only in case, neither matching a blocked one, the name found can still be answered after a
deletion and an addition have put the other before it. It is answered until a lookup on the object
that is not a cached hit, of a missing name or a first one, lists the names, finds them changed and
drops every remembered key. `eval-core`'s README, where it describes `caseInsensitive`, tells a host
not to rely on which of them an access reaches.

**Fixed** (ma54c): `getCachedCaseInsensitiveProperty` does not remember a found key when the
lower-cased name matches a blocked one, so each such lookup scans the object's own names, finds a
blocked one that comes first, and `member-expression.ts`' resolved-key re-check refuses it.
`matchesDangerousProperty`, new in `prototype-pollution-guard.ts` and internal, compares as the
lookup does. The entry named case variants only; the fix's measurement found the same skipped
refusal on more spellings, since `localeCompare` at base sensitivity ignores accents and most
control characters: `prötotype`, dotted or computed, and `prototype` with a NUL inside it, which
takes a computed key. The filter identifiers use, `mayMatchDangerousProperty`, does not catch the
second, so it is not used here. No exported shape and no `.d.ts` changes.

Witnessed by `eval.service.case-variant-guard.spec.ts`' "after a blocked own name comes to stand
before the name found, caseInsensitive: true", eleven rows: a read, a write and a compound
assignment of `prototype` over a plain object and of `constructor` over a null-prototype one, an
update and a computed write of the first, a read of `constructor` over a plain object, and the two
spellings above, each by a computed key. The limit is witnessed by `property-lookup-cache.spec.ts`'
"should still answer %s, after %s has come to stand before it, to `o.%s`", three rows, each beside a
fresh object of the same order, and its other side by "should answer the name that has come to stand
first once %s has listed the names", three rows. Every row is red under a probe in pack `ma54c`.

ma54a and ma54b, the first two cuts, were applied and not committed. ma54a's README, its CHANGELOG
and this entry said the name found *is* still answered, with nothing said of the lookups between;
its agent, Claude Code, stopped before the review with the counterexamples measured, `obj.missing`
between the change and the second read among them. ma54b's README said that, of two own names that
differ only in case, an access reaches the first however it is spelled; its code review, with no
Critical, measured `obj.constructor` refused over `{ Constructor: 1, CONSTRUCTOR: 2 }`, and
`obj.foo` answered by an earlier `fóo`. ma54c says in the README only what a host may not rely on,
corrects two sentences the review found false or too narrow, on control characters and on computed
keys, and adds the three rows it found missing. The code is ma54a's, so its timing stands. Recorded
and not changed: `SECURITY.md`'s bullet on this entry goes with the fix, before 0.16.4 is published,
and some re-pointed links leave a short line.

*Recorded*: this entry. *Verified*: as opened, measured 2026-11-01 on the production bundles of
0.15.0's code and of A33's fix, with `i3m3.mjs` and `arms.mjs`, pinned in the A33 plan's prototype
folder, and by the reviewer; the fix, by the rows above and by `arms.mjs` in pack `ma54a`'s
`timing/`, on 24cb015's bundle and on each candidate.

<a id="a48"></a>
## A48 — Under `caseInsensitive`, a member read calls a prototype accessor twice

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-11-05**; released 2026-11-08 in
`eval-core` 0.16.0, tagged 7d9d488. Was Open. Opened 2026-10-23 by the [A45 plan](a45/plan.md), Revision
2 (its § 8 q2). It predates that plan

*Fixed* 2026-11-05, as step 2 of the [A48 plan](a48/plan.md), with [A55](#a55). When no own property
matches the key, `evaluateMember`'s `caseInsensitive` lookup tests the key with `key in obj`, as the
`=` resolver already did, and reads it once: the plan's prototype, `P48.patch`, with its comment
pointing here and the `catch`'s reason added. Measured on the production bundle of bdaa542 with it
(`rows.mjs`, the `A48` rows; the output in the plan's supplement 8): an inherited accessor is read once by `c.g`,
`c.g++`, `c.g += 1`, `c.g ||= 5` and `` `${c.g}` ``, and a proxy's `get` trap once for a key no own
property matches, where it is now preceded by its `has` trap, `has:zz, get:zz`; the CHANGELOG states
that under `### Breaking`. The test now agrees with the write: over a chain holding `foo: undefined`
behind an accessor `Foo`, `p.foo` read `Foo`'s value and `p.foo += 1` wrote through `Foo`'s setter,
where `p.foo = 1` wrote `foo`; each now reads or writes `foo`. The `catch` around the test and the
search of the prototype's names stays (the plan's § 8 q1): it swallows a throw from a trap
JavaScript's read does not call, a `has` on the chain or a prototype's `ownKeys`, and the key is then
read as written, whose throw reaches the caller since A55's fix. The A45 plan's characterisation
spec, `assignment-target.spec.ts`, no longer holds its three `P` rows: under `caseInsensitive` they
read once, as JavaScript does. The README's "Three kinds of read remain" passage loses its third kind.

*Measured after the fix*, by the plan's step 3, on published 0.15.1 and on 0dc9c15 (`a50.mjs`, in its
supplement 11): `in` reaches a proxy with no `has` trap too, and answers from its target. A key such a
proxy answers by `get` but its target does not hold is then searched for a case variant on the
target's prototype, as `=` already searched it: over an instance whose prototype has a method `getX`,
`px.getx` reads `getX`, and `px.getx += 1` reads and writes it; a variant that is a blocked name is
refused, so over `{}` `px.tostring` throws `Access to dangerous property "toString" is blocked for
security reasons`. Up to 0.15.1 the read tested the key by reading it and read it as spelled. `px.q`,
a key with no such variant, and a case-sensitive read are unchanged. Step 2 left this out of the
CHANGELOG; step 3 states it under `### Breaking`, with four `member-read.spec.ts` rows and a contrast,
`px.getx = 1`, and records it as [A59](backlog.md#a59).

When no own property matches the key, `evaluateMember`'s `caseInsensitive` lookup tests the key by
reading it, `obj[key]` (`member-expression.ts:226` at db287da), and then reads `obj[foundKey]`. A key
that an accessor on the prototype answers is therefore read twice. An own accessor is matched by the
lookup cache, which reads no value, so it is read once. Measured 2026-10-23 against the production
bundle, `class C { get g(); set g(v) }`:

| Expression | Case-sensitive | `caseInsensitive` | JavaScript |
| :--- | :--- | :--- | :--- |
| `c.g` | get 1 | **get 2** | get 1 |
| `c.g++` | get 1, set 1 | **get 2**, set 1 | get 1, set 1 |
| `c.g += 1`, under the A45 plan's prototype | get 1, set 1 | **get 2**, set 1 | get 1, set 1 |
| `o.g`, an own accessor | get 1 | get 1 | get 1 |

The A45 plan keeps the read path's shape (its D6), so its step 2 leaves `c.g += 1` at two reads under
`caseInsensitive`. Its characterisation spec holds that row and the two above it under this ID. The
plan's resolver for `=` matches the key with `in` and reads nothing, which is one possible fix here.

**The `caseInsensitive` path cannot be timed with the plan's harness** (the plan's M7). Every path
costs about 5.5–6 µs, a bare identifier read included, because the context is copied per evaluation.
The write path's medians were bimodal in the harness, 6.7–66 µs at the same settings, while three
standalone runs measured 10.5–11 µs with no heap growth. Since [A53](#a53)'s
decision, those medians are most likely its slowdown episodes, not re-measured. A timing pinned to the
performance cores as [SR28](standing-rules.md#sr28) asks, or run on Linux, can time this path.

*Recorded*: this entry; the [A45 plan](a45/plan.md) § 1.4, M1f and M7.
*Verified*: measured 2026-10-23 with a throwaway script outside the repository, against the
production bundle built at db287da with the Angular compiler loaded, each row run natively beside it.
The fix: `member-read.spec.ts`' A48 and § 8 q1 rows and the three `P` rows, those the fix changes red
on bdaa542's code, all green with it, and their probes (the [A48 plan](a48/plan.md) § 4, Step 2).

<a id="a55"></a>
## A55 — `safeGetProperty` swallows a getter's throw and reads `undefined`

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-11-05**; released 2026-11-08 in
`eval-core` 0.16.0, tagged 7d9d488. Was Open. Opened 2026-11-03 by the [A48 plan](a48/plan.md), step 1
(its § 1.4, finding 1). It predates that plan

*Fixed* 2026-11-05, as step 2 of the [A48 plan](a48/plan.md), with [A48](#a48). `safeGetProperty`'s
`catch` is gone, as in the plan's prototype, `P55.patch`, its comment pointing here: a getter's or
a proxy `get` trap's throw reaches the caller in both modes, the thrown value itself, an `Error` or
not, as in JavaScript. An own or inherited getter that throws now throws from `x.t`, `x["t"]`,
`x.t += 1`, `x.t++` and `x.t || 1`, and from a destructuring read, `let {t} = x; 1`, in both modes,
the getter called once. Unchanged: a null or undefined object reads `undefined` by the early return; a
case variant, `x.T`, reads as before; and a revoked proxy throws at the evaluator's own
`getPrototypeOf`. No `eval-core` case pinned the swallow, so the rows came first and were red on
bdaa542's code ([SR27](standing-rules.md#sr27)). Outside both `catch`es, and unchanged by the fix, a
proxy's `getPrototypeOf` trap, which the evaluator's own class checks call before every member read,
and under `caseInsensitive` its `ownKeys` trap, which the lookup cache calls, throw to the caller
where JavaScript's `x.k` calls neither (`member-read.spec.ts`, § 8 q1's last two rows); recorded as
[A59](backlog.md#a59) by the plan's step 3.

`safeGetProperty` (`prototype-pollution-guard.ts`) reads `target[key]` inside a `try` whose `catch`
returns `undefined`, so a throw from a getter or a proxy trap is read as `undefined`. Measured
2026-11-02 on the production bundle of 9bf1bc8 (`rows.mjs`, the `A55` rows), a getter `t` that throws
`boom`:

| Expression | Case-sensitive, own or inherited | `caseInsensitive`, own | `caseInsensitive`, inherited | JavaScript |
| :--- | :--- | :--- | :--- | :--- |
| `x.t` | `undefined` | throws `boom` | `undefined`; the getter called twice | throws `boom` |
| `x.t += 1`, `x.t++` | throws at the write, `Failed to set property "t": …` | throws `boom` | throws at the write; the getter called twice | throws `boom` |
| `x.t \|\| 1` | `1` | throws `boom` | `1` | throws `boom` |
| `x.T` | `undefined`, no read | throws `boom` | throws `boom`; the getter called once | `undefined` |

A throw that is not an `Error` is swallowed alike. Under `caseInsensitive` an own accessor read as a
member is read directly after the cache match, so `x.t` already throws; an inherited one is read twice, by
[A48](#a48)'s test and then by `safeGetProperty`, which swallows the second. A revoked proxy throws in
both modes, at `getPrototypeOf`, outside the catch. A destructuring read swallows in both modes, own or
inherited: `let {t} = x; 1` is `1`, the getter called once (`s4.mjs`, the `destructure` rows; P55
makes it throw). A null-ish object, `u.t` or `u?.t`, reads
`undefined` by an early return, which is not this defect.

**Fix**: the catch goes, so a getter's or a proxy `get` trap's throw reaches the caller as in
JavaScript. The `caseInsensitive` branch of `evaluateMember` has a `catch` of its own, around its test
of the key and its search of the prototype's names, which swallows a proxy trap's throw there; the
plan's step 2 decides it with its rows. No suite case pins the
swallow: the prototype, `P55.patch`, turns no `eval-core` case red, so a characterisation comes first
([SR27](standing-rules.md#sr27)). With A48's fix the inherited rows throw as well, so the two land
together. A breaking change by behaviour: `eval-signals`' `onError: 'throw'` and `eval-forms`'
`'throw'` and function policies then see the error (the plan's § 1.4, finding 8).

*Recorded*: this entry; the [A48 plan](a48/plan.md) § 1.4. *Verified*: measured with `rows.mjs` and the suites,
pinned in the plan's prototype folder, `a48-prototype`. The fix: `member-read.spec.ts`' A55 rows and
contrasts, those the fix changes red on bdaa542's code, all green with it, and their probes (the
[A48 plan](a48/plan.md) § 4, Step 2).

---

<a id="a49"></a>
## A49 — The context branch reads what it tests: `getThis` reads the value, `getKey` calls lookups

**Package** core · **Kind** fix · **Status** **Retired — decided 2026-11-06: a documented limit**;
released 2026-11-08 in `eval-core` 0.16.0, tagged 7d9d488, documentation only. Was Open. Opened
2026-10-23 by the [A45 plan](a45/plan.md), Revision 2 (its § 8 q3). It predates that plan

*Decided* 2026-11-06, as step 5 of the [A48 plan](a48/plan.md) (its D5): no code fix. How many times
the evaluator calls a getter or a lookup is not part of the contract, and a fix needs a presence test
on `EvalContext`, a published class, for a cost no consumer has reported. The limit is written where a
consumer reads it, as what every path keeps ([SR44](standing-rules.md#sr44)): the README's
`AssignmentExpression` entry, `EvalContext`'s `lookups` JSDoc for a lookup and its `getThis` JSDoc
for the getter it reads. The README states that how many times an expression calls a getter on the
context or on a scope's object, or a lookup, is not part of the contract: one can run where
JavaScript reads nothing, or more than once for one read, and a registered read hook can add a call.
It keeps one example, which holds with or without a hook: case-sensitively, with a getter `g` on the
context, `this.g = 1` calls it once, where JavaScript calls none. No count is promised.

The README said "two kinds of read remain beyond JavaScript's", with counts for each. Measured on
0.15.1 and the plan's step 4 code, the same on each (`a49.mjs`, 394 rows, without and with a read hook
registered, its output in the plan's supplement 15), both case modes:

- **Without a hook**, beyond those two: a getter on the context reached through `this` is called
  twice by `this.g`, `this.g++`, `this["g"]`, `this.g()` and the logical forms through `this`, where
  JavaScript reads it once; a lookup under `caseInsensitive` twice by `this.g` and by `g++`; a getter
  on a global prior scope's object twice by `this.g` case-sensitively and three times under
  `caseInsensitive`, and once by `g = 5` under `caseInsensitive`, where JavaScript has no prior scope.
  A plain `g` calls a getter on the context once, as JavaScript does.
- **With a read hook**, as `eval-signals`' dependency tracking registers: every identifier read
  resolves its key again for the hook, so it calls a getter on the context, a lookup, or a getter on
  a prior scope's or a pushed scope's object once more. Case-sensitively a plain `g` calls a getter
  on the context twice, and in both modes one on a prior scope's object or on a scope pushed without
  options twice; under
  `caseInsensitive` `g += 1`, `g++` and `g &&= 5` call a lookup three times (the `L` row's `x += 1`
  likewise). A read through `this` is unchanged.
- Under `caseInsensitive` a getter on the context, or on a scope pushed with `caseInsensitive`, is
  read when it is copied, not by the expression; a scope pushed without options is not copied.

So the README's lookup counts, `x = 1` once and `x += 1` twice, held without a hook only, and step 5
as first pinned (the plan's supplement 13) kept them; its code review measured three with a hook and
stopped the commit. The step's measurement had no hook leg ([SR19](standing-rules.md#sr19)).

The rows held under this ID are re-marked `design: A49, a documented limit`; the prior scope's getter
is pinned by `assignment-target.spec.ts`' `Q` rows, and a read hook's extra call by an `L` row
(`x += 1`) and a `C` row (`g`), each labelled `a read hook`.

`EvalContext.getThis` decides which object holds a key by reading the key's value, through
`getContextValue`. `getKey` resolves through `resolve`, which reads the value and calls each lookup in
turn. Both are on the member read's context branch, and the A45 plan's `=` resolver calls both by
design (its D6). So a getter on the context, or a lookup function, runs where JavaScript reads nothing.
Measured 2026-10-23 against the production bundle: a getter `g` on the context object, and an
`EvalContext` with a lookup that answers `x`:

| Expression | Today, case-sensitive | Under the A45 plan's prototype | JavaScript |
| :--- | :--- | :--- | :--- |
| `this.g` | get 2 | get 2 | get 1 |
| `this.g = 1` | get 4, set 1 | **get 1**, set 1 | get 0, set 1 |
| `this.g += 1` | get 4, set 1 | **get 2**, set 1 | get 1, set 1 |
| `x = 1`, the lookup, `caseInsensitive` | 2 calls | **1 call** (`getKey`) | — (a resolver; 0 reads) |
| `X = 1`, the same | 2 calls | **1 call** | — |
| `x += 1`, the same | 2 calls | **2 calls** | — (1 read) |
| `x = 1`, the lookup, case-sensitive | 1 call | 0 calls | — |

Under `caseInsensitive` a getter on the context is read when the context is copied, before the walk,
so it shows 0 in that mode. A fix needs a presence test on `EvalContext`, a published class, or a
documented limit. The A45 plan's characterisation spec held the bold rows under this ID until the
decision.

*Recorded*: this entry; the [A45 plan](a45/plan.md) § 1.4, M1j.
*Verified*: measured 2026-10-23 with a throwaway script outside the repository, against the
production bundle built at db287da and the A45 plan's prototype, with the Angular compiler loaded.
The decision: `assignment-target.spec.ts`' `C` and `L` rows, re-marked, its new `Q` rows and its two
rows with a read hook, with their probes (the [A48 plan](a48/plan.md) § 4, Step 5).

---

<a id="a50"></a>
## A50 — A member write through `this` lands on a `Registry` original's instance, not in its map

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-11-06**; released 2026-11-08 in
`eval-core` 0.16.0, tagged 7d9d488. Was Open. Opened 2026-10-23 by the [A45 plan](a45/plan.md), Revision
2 (its § 8 q4, first half). It predates that plan. Corrected 2026-11-03 and 2026-11-06

*Fixed* 2026-11-06, as step 3 of the [A48 plan](a48/plan.md). A member write goes through
`writeMemberTarget`, new in `member-expression.ts`: a `Registry` that is the context's original, and
that the context branch chose as the receiver, is written through its map, `Registry.set`, as the
identifier write `k = 5` already wrote it, and anything else through `safeSetProperty`, as before. The
assignment and update visitors pass the receiver's origin, which `evaluateMember` already carried
for `callMember`. That is the plan's prototype, `P50.patch`, corrected: P50 tested the identity alone,
so the original reached as a value, a host `Registry` holding itself, `self.k = 5`, was written to
the map and `self.q = 7; self.q` read `undefined`; the step's code review found it before the commit. Measured on the production bundle of
0dc9c15 with it (`a50.mjs`, the output in the plan's supplement 11): `this.k = 5`, `this.k += 5`,
`this.k ||= 5`, `this.k++` and `++this.k` write the map, a later `k` and `this.k` read the new value,
and no own `k` is left on the instance, under `caseInsensitive` on the copy of a plain context, and
in both modes on a host's `Registry`. Under `caseInsensitive` the write stays in the copy, which
persists across evaluations on the same `EvalContext` and never reaches the caller's object, as an
identifier write's does; the A45 plan's characterisation spec marks those rows
`design: a write into the caseInsensitive copy`, as it marks its identifier rows. Its two `C` rows,
`this.g = 1` and `this.g += 1` over a context accessor under `caseInsensitive`, kept their outcome:
the copy holds the accessor's value, read once when it is made, and the write goes to the copy. A
key no receiver holds is still refused, by [A42](#a42)'s by-class refusal, and a
`Registry` reached as a value, the original included, is written as any object is, an own property
read back by the same path, as up to 0.15.1. The new branch bypasses `safeSetProperty`,
so it refuses a blocked name itself, with the same message; it stands behind `resolveMemberTarget`'s
refusals, and for an update the read's, which refuse first, before the right side runs. The
plan's probes reach each layer (its § 4, Step 3).

Under `caseInsensitive`, `EvalContext.fromContext` copies a plain context into a case-insensitive
`Registry`, which becomes the context's original. For a key the original holds, `getThis` answers the
original, so `this.k = v` writes `safeSetProperty(registry, k, v)`. That sets an own JavaScript
property on the `Registry` instance. Its map is not changed, so every later read of `k` sees the old
value, and the expression's own result is the only sign of the write. Measured 2026-10-23 against
the production bundle, on `{ k: 1 }`:

| Expression | Case-sensitive | `caseInsensitive` |
| :--- | :--- | :--- |
| `this.k = 5` | `5`; the caller's `k` is `5` | `5`; an own `k` on the `Registry`; `get('k')` is `1` |
| `this.k += 5` | `6`; `k` is `6` | `6`; the same; `get('k')` is `1` |
| `this.k++` | `1`; `k` is `2` | `1`; the same; `get('k')` is `1` |
| `this.K = 5` | refused, `Write to the evaluation context is blocked for security reasons` | `5`; an own `k` on the `Registry` |
| `this.g = 1`, a setter `g` on the context | set 1 | **set 0** |

A key the original does not hold is refused in both modes, by [A42](#a42)'s
by-class refusal. The A45 plan's prototype gave the same rows: its resolver calls `getThis` as the
read path does. The plan's characterisation spec holds the `caseInsensitive` rows under this ID. The
case-sensitive `this.K = 5` refusal is A42's decision, not this defect.

*Corrected 2026-11-03* by the [A48 plan](a48/plan.md) (its § 1.4, finding 3; [SR4](standing-rules.md#sr4)): the defect
is a `Registry` that is the context's original, not the `caseInsensitive` copy alone. A host's
`Registry` passed as the context shows it in both case modes, measured 2026-11-02 on the production
bundle of 9bf1bc8 (`rows.mjs`, the `A50 hostRegistry` rows), on `new Registry([['k', 1]])`:

| Expression | Case-sensitive and `caseInsensitive` |
| :--- | :--- |
| `this.k = 5` | `5`; an own `k` on the instance; a later `k` reads `1`; the map keeps `1` |
| `this.k += 5` | `6`; the same |
| `this.k++` | `1`; the same |

The identifier write, `k = 5`, writes the map in both modes, and a later `k` reads `5`. A `Registry`
held as a value, `r.k = 5`, sets an own property and leaves the map, as for any object.

*Corrected 2026-11-06* by the [A48 plan](a48/plan.md)'s step 4 ([SR31](standing-rules.md#sr31)), from its
step 3's code review: the fix reaches one more path than this entry said, and the path is kept, as
the same fix. Where the original does not hold a key but a global prior scope that holds it has the
original as its `thisArg`, `getThis` answers the original, the context branch chose it, and the
write goes through its map: over a host `Registry` holding `a`, with a global prior scope
`{ k: 10 }` whose `thisArg` is that `Registry`, `this.k = 2`, `this.k += 2` and `this.k++` write the
map, and `k` and `this.k` then read the new value, in both modes; under `caseInsensitive` the same
holds for the copy of a plain context as `thisArg`. Up to 0.15.1, and at 0dc9c15, the instance took
an own `k` and `k` read `10` (`s12.mjs`, its `THISARG` rows, the plan's supplement 12). So "a key
the original does not hold is still refused", as this entry said, held only where no receiver holds
it. A `Registry` `thisArg` that is not the original keeps the shape this entry fixed, unchanged,
which [A56](backlog.md#a56) records. Pinned by `assignment-target.spec.ts`' `Y` rows.

*Recorded*: this entry; the [A45 plan](a45/plan.md) § 1.4, M1d and M1j.
*Verified*: measured 2026-10-23 with a throwaway script outside the repository, against the
production bundle built at db287da and the A45 plan's prototype, with the Angular compiler loaded.
The fix: `assignment-target.spec.ts`' `S` rows under `caseInsensitive` and its new `H` and `K`
rows, those the fix changes red on 0dc9c15's code, all green with it, and their probes (the
[A48 plan](a48/plan.md) § 4, Step 3).

---

<a id="a51"></a>
## A51 — A member write to an `EvalScope` held as a value lands on the instance, and reaches its fields

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-11-06**; released 2026-11-08 in
`eval-core` 0.16.0, tagged 7d9d488. Was Open. Opened 2026-10-23 by the [A45 plan](a45/plan.md), Revision
2 (its § 8 q4, second half). It predates that plan. Corrected 2026-11-06, twice

*Fixed* 2026-11-06, as step 4 of the [A48 plan](a48/plan.md). `safeSetProperty` refuses an
`EvalScope` target, by class, `Write to an evaluation scope is blocked`, after `refuseContextWrite`
and before its blocklist, so it names its own layer whatever the key. That is the plan's prototype,
`P51.patch`, as pinned, its comment pointing here. Through an expression the refusal therefore runs
after the right side and after a write policy, `EvalContext.checkMemberWrite`, has been asked, as the
plan's P-1 asks: a refusal earlier would run ahead of a policy such as `eval-signals`' signal
context, whose own error bypasses `onError`, so a policy that refuses still gives its own error.
Measured on the production bundle of 6086872 with it (`s12.mjs`, the output in the plan's
supplement 12), both case modes alike, on a global scope, a namespaced one and a subclass's
instance: `ns.k = 5`, `ns.k += 5`, `ns.k++`, `++ns.k`, `ns["k"] = 5`, `ns.K = 5`, `ns.z = 5`, the
logical forms that write, and `ns._context = 9`, `ns._options = 9` and `ns.type = 9` are refused,
the scope's context and fields as they were; `ns.k = f()` calls `f` first; and an `EvalScope` that is
a global prior scope's `thisArg` is refused through `this`, `this.k = 2`. A blocked name is refused
first by `resolveMemberTarget`'s `EvalScope` branch, before the right side, as before. Unchanged:
`ns.n.k = 7` writes into a namespaced scope's object, which is not a scope, and `ns.k ||= 5` with `k`
set writes nothing and is not refused. On a proxy target the refusal's `instanceof` calls its
`getPrototypeOf` trap once more ([A59](backlog.md#a59)).

The same step opened [A60](#a60), which this refusal does not cover: a host `Registry`
that is the context, reached as a value in the host's own data, can have its methods shadowed by a
member write, `self.get = 1`, which this entry recorded as *Related* until then. The refusal is of
an `EvalScope`, and a `Registry` reached as a value is written as any object is ([A50](#a50)).

*Corrected 2026-11-06*, by the plan's step 5 ([SR31](standing-rules.md#sr31)), from step 4's code
review: the title's "reaches its fields" is closed for a member write only. A native function the host
also places in the context, `Object.assign`, `Reflect.set` or `Object.defineProperty`, still writes
the scope and its fields, as on 0.15.1; that is [A61](#a61).

*Corrected 2026-11-06* ([SR4](standing-rules.md#sr4)): "a prior scope is never reachable as one",
below, holds for the scope itself, not for its `thisArg`: an `EvalScope` that is a global prior
scope's `thisArg` is the receiver of `this.k = v` for a key that scope holds
([A56](backlog.md#a56)), and was written as one held as a value is, an own `k` on the instance
(`s12.mjs`, the same on 0.15.1, 0dc9c15 and 6086872).

A member read whose object is an `EvalScope` goes through `EvalScope.get`. A member write to one
never reaches `EvalScope.set`: `safeSetProperty` sets an own property on the instance. So the scope's
context is unchanged, and a later read through `get` does not see the write. The write can also
replace the instance's own fields. The branch is reached only when the host places an `EvalScope` in
the context as a value; a prior scope is never reachable as one. Measured 2026-10-23 against the
production bundle, both case modes alike:

| Expression | `new EvalScope({ k: 1 }, { global: true })` | Namespaced, `{ namespace: 'n' }` |
| :--- | :--- | :--- |
| `ns.k` | `1` | `undefined`, by `EvalScope.get`'s rule |
| `ns.k = 5` | `5`; an own `k` on the instance; the context stays `{ k: 1 }`; a later `ns.k` is `1` | `5`; an own `k`; a later `ns.k` is `undefined` |
| `ns.k += 5` | `6`; the same | `NaN`; the same |
| `ns.k++` | `1`; the same | `NaN`; the same |
| `ns._context = 9`, `ns._options = 9`, `ns.type = 9` | each replaces that field | the same |

A host that wants such writes refused can use a write policy, `EvalContext.checkMemberWrite`, which is
asked first. The A45 plan's prototype gave the same rows. Its characterisation spec held the
`ns.k = 5` and `ns.k += 5` rows under this ID until the fix, which marks them
`design: A51, a write to an evaluation scope refused`.

*Recorded*: this entry; the [A45 plan](a45/plan.md) § 1.4, M1h and M1i.
*Verified*: measured 2026-10-23 with a throwaway script outside the repository, against the
production bundle built at db287da and the A45 plan's prototype, with the Angular compiler loaded.
The fix: `assignment-target.spec.ts`' `J` rows and its two `S` rows, and `prototype-pollution-guard.spec.ts`'
four, those the fix changes red on 6086872's code, all green with it, and their probes (the
[A48 plan](a48/plan.md) § 4, Step 4).

<a id="a60"></a>
## A60 — A member write to a `Registry` that is the context can shadow the method the evaluator calls on it

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-12-24** by ma60b (b1555ad), a
re-cut of ma60a, the first fix commit of `eval-core`'s backlog batch, its own commit after the
[Phase 15 plan](eval-rules/phase-15-plan.md); released in `eval-core` 0.16.5, published 2026-12-25,
tagged at f7532bf. Opened 2026-11-06 by the [A48 plan](a48/plan.md), step 4, at the maintainer's
decision, from what its step 3 measured. It predates that plan; the backlog batch chosen at the
Phase 15 plan's boundary ([SR48](standing-rules.md#sr48)), with [A61](#a61)

As opened: the evaluator reads a `Registry` that is the context by calling its methods, `get` to
read a name and `set` to write one. A host that also holds that `Registry` in its own data lets an
expression reach it as a value, and a member write to a value is written as to any object, an own
property, which [A50](#a50)'s fix keeps so. An own property named for a method shadows it. Over
`new Registry([['k', 1]])` passed as the context and holding itself as `self`:

| Expression | Then |
| :--- | :--- |
| `self.get = 1` or `this.self.get = 1` | every later `k` and `this.k` on that `EvalContext` throws `context.get is not a function`; under `caseInsensitive` so does `k = 5` |
| `self.set = 1` | every later `k = 5` throws `registry.set is not a function` |
| `self.has = 1`, `self.getKey = 1` | `k`, `this.k` and `k = 5` as before |

Both case modes alike but where the table says. Measured 2026-11-06 on 0.15.1, 0dc9c15, 6086872 and
the plan's step 4 code (`shadow.mjs`, the output in its supplements 11 and 12), the same on each. It
is [A51](#a51)'s shape for a `Registry`: A51's refusal is of an `EvalScope`, by class.

**Measured before the choice** (2026-12-24, the reviewing chat's sandbox, on 0.16.4's code, both
modes; `widen.mjs` in pack `ma60a`). The table holds, and is narrower than the defect:

- `self.get = x => 99` makes a later `k` and `this.k` answer `99`, with no error;
- a `Registry`'s fields are open as its methods are: after `self._registry = 1`, `k`, `this.k` and
  `k = 5` throw, and after `self._registry = ({ get: x => 99 })`, `k` answers `99`;
- under `caseInsensitive` a case variant reaches the member, `self.GET = 1`;
- a global prior scope with a namespace, over a `Registry`, hands that `Registry` out under the
  namespace, so `ns.get = 1` makes `k`, which that scope holds, throw, with no `Registry` in the
  host's data;
- a native function the host places in the context writes them too,
  `Object.assign(self, { get: 1 })`.

**Decided 2026-12-24 by the maintainer**, as recommended, via the question card, whose wording was
Claude's: refuse a member write to the class's own members, on any `Registry`. The alternatives put
were to refuse the native writers on a `Registry` as well, which would refuse
`Object.assign(self, { k: 5 })` too, a write that lands; to call `Registry`'s methods from its
prototype, which leaves the fields open and changes the read path; and to document it. So two routes
stay open, by that decision: a native writer the host supplies, and a write one object further in,
`self._registry.get = 1`, to the store the field holds.

**Fixed** (ma60b): `safeSetProperty` refuses a target that is a `Registry`, by class, a subclass's
instance included, when the key names a member `Registry.prototype` defines or one of the three
fields an instance holds, `_registry`, `type` and `options`:
`Write to a registry's own member "get" is blocked`. It runs after `safeSetProperty`'s other
refusals, so a blocked name keeps its own message, and on the key as converted. Through an
expression it runs after the right side and after a write policy, as [SR46](standing-rules.md#sr46)
asks. Through `createEvalSignal` over a record holding the `Registry`, a signal context's own
refusal, `SignalContextWriteError`, still comes first, in both modes; over a caller's own
`EvalContext`, which has no such policy, this refusal reaches the signal's `onError` (`signal.mjs`
in the pack). The read path does not change, so it was not timed ([SR28](standing-rules.md#sr28)).
The write path gains the check: a rough micro-benchmark of ma60a's code review put it at about 50 ns
a write, and did not see it over a whole expression, a figure outside SR28's rule.

It is a refusal by class, so it holds for a `Registry` the evaluator never reads: `r.type = 1` over
a context holding `r` replaced that field up to 0.16.4, and now throws. Under `caseInsensitive` a
case variant that reaches a member is refused as the member, `self.GET = 1`. `self.k = 5` still
lands on the instance ([A50](#a50)). `size`, `keys`, `values` and `entries` have no setter, so a
write to one already threw, and now gives this message. On a proxy target, a write to a name
`Registry` also uses, `p.type = 1`, calls its `getPrototypeOf` trap once more, five times where it
was four ([A59](backlog.md#a59)).

Witnessed by `prototype-pollution-guard.spec.ts`' "a registry's own members are not written",
thirty-seven cases. The first reads the members off the class and off an instance, so a member added
to either is asked about. Each case is red under at least one probe in pack `ma60a`.

ma60a, the first cut, was applied and not committed. Its CHANGELOG, and this entry, said that a
write to any other key lands as before; its code review, with no Critical, measured
`self.toString = 1`, `self.valueOf = 1` and `self.__proto__ = 1`, each refused as a blocked name
before and after. ma60b gives the example instead of the rule, names the case variant, and records
the two costs above. The code is ma60a's, so its probes and measurements stand.

*Recorded*: this entry; the [A48 plan](a48/plan.md) § 4, Steps 3 and 4. *Verified*: as opened, by
`shadow.mjs`, pinned with its output on each bundle above; the fix, by the cases above, and by
`widen.mjs` on the code before and after it.

<a id="a61"></a>
## A61 — A native function in the context writes an `EvalScope` held as a value, past A51's refusal

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-12-25** by ma61b (0491fc2), a
re-cut of ma61a, the second and last fix commit of `eval-core`'s backlog batch, its own commit after
the [Phase 15 plan](eval-rules/phase-15-plan.md); released in `eval-core` 0.16.5, published
2026-12-25, tagged at f7532bf. Opened 2026-11-06 by the [A48 plan](a48/plan.md), step 5, at the
maintainer's decision, from step 4's code review. It predates that plan; the backlog batch chosen at
the Phase 15 plan's boundary ([SR48](standing-rules.md#sr48)), with [A60](#a60)

As opened: [A51](#a51)'s fix refuses a member write to an `EvalScope`, in `safeSetProperty`. A
native function that writes its argument does not go through that path. A host that places an
`EvalScope` in the context as a value, `ns`, and also a writing native, lets an expression write the
scope's fields. Measured 2026-11-06 on 0.15.1 and the plan's step 4 code, the same on each and in
both case modes (`assign.mjs`, its output in the plan's supplement 15), over a global scope holding
`k: 1`:

| Expression, the host's data holding | Then |
| :--- | :--- |
| `Object.assign(ns, { _context: 9 })`, `Object` | the scope's context replaced |
| `assign(ns, { _context: 9 })`, `Object.assign` as `assign` | the same |
| `Reflect.set(ns, "_context", 9)`, `Reflect` | the same |
| `Object.defineProperty(ns, "type", { value: 9 })`, `Object` | the scope's `type` replaced |
| `Object.assign(ns, { k: 5 })`, `Object` | an own `k` on the instance, which `ns.k` never reads back |

The evaluator refused these natives on an `EvalContext` only (`refuseContextMethodWrite`, the
[A35 plan](a35/plan.md)), where they are a second line: an expression cannot obtain the context as a
value at all. An `EvalScope` it can, when the host places one.

**Decided 2026-12-24 by the maintainer**, as recommended, via the question card, whose wording was
Claude's: refuse them on an `EvalScope` too. The alternative put was to document it.

**Fixed** (ma61b): `refuseContextMethodWrite` asks about an `EvalScope` where it asks about a
context, by class, a subclass's instance included: `Write to an evaluation scope is blocked`, A51's
message, from one function both now call, `refuseScopeWrite`. It follows `call`, `apply`, `bind` and
`Reflect.apply` as before, and asks about the argument or receiver each writer it lists writes, so
`Object.assign({}, ns)` still copies from a scope. More writers were open than the rows above name:
`Object.freeze(ns)`, `Object.setPrototypeOf(ns, null)`, `Reflect.deleteProperty(ns, "_context")` and
`push.call(ns, 1)` each changed the scope, and are refused.

`Reflect.set` writes its fourth argument, the receiver, where it is given one, and the check asked
about its first alone, for a context too. It asks about both now, so
`Reflect.set({}, "_context", 9, ns)` is refused, and so is `Reflect.set(ns, "type", 9, o)`, which
writes `o`. As a tag, `` Reflect.set`a${"_context"}${9}${ns}` ``, it is handed the scope fourth as
well: a member tag was asked about already, and any other tag, `` set`…` ``, is now.

The refusal runs after the arguments and after a write policy, as [SR46](standing-rules.md#sr46)
asks. Through `createEvalSignal` over a record, a signal context's own refusal of
`Object.assign(ns, …)`, `SignalContextWriteError`, still comes first; `Reflect.set`, which that
policy is not asked about ([A64](backlog.md#a64)), wrote the scope there up to 0.16.4, by either
argument, and is refused now, to the signal's `onError` (`signal.mjs` in pack `ma61b`, both modes).

**Still open.** The check covers the calls an expression makes of the writers it lists, and no sweep
of the specification has been made, so this is not a complete list. Measured the same before and
after (`scope.mjs` in the pack): a writer that native code calls, `[ns].map(Object.freeze)`; one
bound before it is given the scope, `Object.assign.bind(null)(ns, { _context: 9 })`; a built-in
outside the list, `Error.captureStackTrace(ns)`, which adds a `stack`; a function of the host's own,
`put(ns, "_context", 9)`; and a write into an object a field holds, through a copy,
`({ ...ns })._options.global = false`. The first three are [A64](backlog.md#a64)'s kinds of route.
An ordinary call asks nothing new, since the check returns at its first lookup, so it was not timed
([SR28](standing-rules.md#sr28)); a tag that is not a member gains that lookup.

Witnessed by `eval.service.context-write.spec.ts`' "a native writer does not write an evaluation
scope (A61)", forty cases, and by its W10e, which gains `Reflect.set`'s fourth argument for a
context. Each of the forty is red under at least one probe in pack `ma61b`.

ma61a, the first cut, was applied and not committed. Its CHANGELOG, and this entry, listed what can
still write a scope as if in full; its code review, with no Critical, measured
`Reflect.set({}, "_context", 9, ns)`, which wrote the scope and was not in the list. ma61b fixes
that call, and the tag, which measuring it found, and gives examples in place of the list.

*Recorded*: this entry; the [A48 plan](a48/plan.md) § 4, Step 5. *Verified*: as opened, by
`assign.mjs`, pinned with its output on each bundle above; the fix, by the cases above, and by
`scope.mjs` and `signal.mjs` on the code before and after it.

<a id="a65"></a>
## A65 — A computed member key that is not a string passed the blocklist unconverted

**Package** core · **Kind** fix, security · **Status** **Retired — fixed 2026-11-21**; released
2026-11-22 in `eval-core` 0.16.1, tagged 188c0d9. Opened and retired by 0.16.1's post-publish
commit: found on 2026-11-21 by the code review of a [Phase 12 plan](eval-rules/plan.md) step 4 pin,
and recorded only once the fixed release was public

*Found* 2026-11-21. `isDangerousProperty` matched a string key only, and `safeGetProperty`
converted the key with `String(key)` at the access. So a computed key that converts to a
blocklisted name, an array such as `["__proto__"]`, passed the check and was read by the name it
converts to: `o[["constructor"]]` was `Object`, and `o[["__proto__"]]` was `Object.prototype`. The
route was open on every receiver branch of the member visitor (a plain object, the context through
`this`, a primitive, an `EvalScope` held as a value), for a read, an optional read, a call, a write,
an update and a compound assignment, under `caseInsensitive` too, and for an object literal's
computed key.

**What it reached**, measured on each of the 30 releases npm serves (0.1.101 was unpublished: npm
keeps its time, and its tarball answers 404):

- **0.1.102 to 0.12.0: code execution.** `o[["constructor"]][["constructor"]]` is the `Function`
  constructor, and `.call(0, "return typeof process")()` runs the body in the host, giving
  `"object"` under Node; so do `.apply` and `.bind`. From 0.2.1 a direct call is refused. The 0.1
  releases refuse no names at all, so `o.constructor.constructor` does the same there.
- **0.12.1 to 0.16.0: writes into `Object.prototype`.** The `Function` constructor is refused by its
  value from 0.12.1 ([A35](#a35)'s check), and `o[["constructor"]].assign(o[["__proto__"]], { pwn: 1 })`
  sets `pwn` on `Object.prototype`.

*Fixed* 2026-11-21, 188c0d9. `toPropertyKey`, in `prototype-pollution-guard.ts`, converts a computed
key that is not a string, number or symbol once, by an object literal's own computed-key
conversion, where the key enters: `evaluateMember` (reads, optional reads, calls, updates,
compound assignments), `resolveMemberTarget` (writes) and an object literal's computed property.
Every check, the primitive carve-out and the `caseInsensitive` match among them, and the access see
the converted key, so a key object cannot answer the check with one name and the access with
another. A written key is converted before the right side runs, where JavaScript converts it
after. A destructuring pattern's computed key accepts only a string or a number, as before. Under
`eval-signals`, `o[["__proto__"]] = 1` now fails with the blocklist's `Error`, as
`o["__proto__"] = 1` always has, where it raised `SignalContextWriteError`.

The fix: the twenty rows of `eval.service.prototype-pollution.spec.ts`' "a computed key is checked
as the property key it converts to (0.16.1)", one refusal per receiver branch and access kind, each
asserting the blocklist's message and that nothing it reached changed, with the contrasts, the key
object converted once and the write order; and `eval-signal.spec.ts`' two, on the error and the
key under `eval-signals`. Six probes, each applied alone: the read path unconverted, the write path
unconverted, the object literal unconverted, no conversion at all, the key converted twice, and a
narrower fix that checks plain-object reads only. Every new row is red under one of them, and no
other test is. The first pin's review stopped on a Critical in its CHANGELOG, which said `Function`
stayed out of reach, false up to 0.12.0; the per-release measurement and the rows per branch answer
it.

Placed from `ng-eval-0.16.1-fix-b.zip` (SHA-256 26b91124…2701b3), patch a3ebc8a9…076408, tree
f644292c…. The published tarball equals the build of that tree file for file, and its `.d.ts` and
README equal 0.16.0's. Left for the next release: [A66](#a66).

<a id="a66"></a>
## A66 — `eval-core` 0.16.1's CHANGELOG left out two consequences of its key conversion

**Package** core · **Kind** docs · **Status** **Retired — fixed 2026-12-13** by ma75b (a6db56a), the
fix commit of `eval-core`'s backlog batch, its own commit after the
[Phase 18 plan](forms/phase-18-plan.md), a re-cut of ma75a; released in `eval-core` 0.16.3,
published 2026-12-14, tagged at 0962d26. Opened 2026-11-22 by 0.16.1's post-publish commit, from
188c0d9's code review; the backlog batch chosen at Phase 18's boundary
([SR48](standing-rules.md#sr48)), with [A75](#a75)

As opened: [A65](#a65)'s fix converts a computed key before every check. Two consequences
hold in 0.16.1 and are not in its `[0.16.1]` CHANGELOG section:

- **An object literal's computed key that is not a string or number creates the property**, as in
  JavaScript: `({ [null]: 1 })` is `{ null: 1 }`, `({ [1n]: 1 })` is `{ "1": 1 }`, `({ [true]: 1 })`
  is `{ true: 1 }`, and `({ [k]: 1 })` with `k` the array `["a"]` is `{ a: 1 }`. 0.16.0 gave `{}` for
  each: the property was dropped. The section's "`{ [["a"]]: 1 }` is `{ a: 1 }`" is true, and does
  not say that this changed. `toPropertyKey`'s JSDoc says a literal key is not passed through it,
  which holds in a member access and not in an object literal, where every computed key is; that
  JSDoc is internal and does not ship.
- **A read hook and a write policy receive the converted key.** For `o[["a"]]` a read hook's
  `EvalReadEvent.key` was the array `["a"]`, outside its declared `string | number | symbol`, and
  is `"a"`; for `o[["a"]] = 1` a write policy's `EvalMemberWrite.key` was `["a"]` and is `"a"`. The
  section names only `SignalContextWriteError.key`.

**Verified** by the reviewing chat on the build of 188c0d9's tree, against 0.16.0's published
bundle: `m1.mjs` and `m2.mjs`, with their logs, in `ng-eval-0.16.1-record.zip`.

**Not corrected in 0.16.1**: neither is false on a path the shipped section names, so they wait
for the next release, as 0.16.0's M1 and M2 did (bf01f87).

**The fix**: a line for each in `eval-core`'s next CHANGELOG section, saying it changed in 0.16.1;
the JSDoc qualified to a member access; and a row for each, an object literal's non-string key and
the key a read hook and a write policy receive.

**Fixed** (ma75b): `eval-core`'s CHANGELOG names both in its Unreleased section, under Fixed,
measured on 0.16.0 and 0.16.1 installed from npm and on the fix's build. It scopes the first to a
key whose value is not a string, a number or a symbol: 0.16.0 kept a symbol key. `toPropertyKey`'s
JSDoc says that a literal key is not converted in a member access and is in an object literal.
Witnessed by `eval.service.prototype-pollution.spec.ts`' "creates the property an object literal's
computed key of %s converts to, which 0.16.0 dropped (A66)", over `null`, a BigInt, a boolean and an
array held in a name, and "hands a read hook and a write policy the converted key, not the array
(A66)".

<a id="a67"></a>
## A67 — A blocklisted name's write is routed through `onError`, so `'undefined'` renders a blank

**Package** core, signals, forms · **Kind** fix · **Status** **Retired — fixed 2026-12-29** by ma67b
(e57ccc7), the last fix commit of its backlog batch: `eval-signals` and `eval-forms` throw
`eval-core`'s `BlockedWriteError` under every error policy; released in `eval-signals` 0.10.0 and
`eval-forms` 0.11.0, published 2026-12-29, tagged at 67b4ad5. Its first commit, ma67a (471601f),
gave the refusal that class, released in `eval-core` 0.16.6, published 2026-12-29, tagged at
bb71d8a. Opened 2026-11-25 by [A64](backlog.md#a64)'s first commit, from its sweep; the backlog
batch chosen at the Phase 20 plan's boundary ([SR48](standing-rules.md#sr48))

As opened: `eval-core` refuses an assignment or update of a name on its blocklist of dangerous names
(`prototype` and `Object.prototype`'s twelve own names) with its own `Error`, before a
context is asked: a bare name in `identifier.ts`'s `refuseIdentifierTarget`, and a member key
in `resolveMemberTarget` for an assignment and in `evaluateMember` for a compound, logical
or update target, except on a string, number or boolean receiver, where it refuses
only seven and lets the six a primitive keeps readable reach the context. Under
`caseInsensitive` it also refuses any spelling of `this` as a bare name, `THIS = 1`, with its
own `Error`, and a case variant of a blocklisted name as a member key where its case-insensitive
lookup finds the name among the receiver's own keys or its immediate prototype's own names:
`o.CONSTRUCTOR = 1` on a plain object, an array or a map. On a primitive, a null-prototype
object, a function, an object whose dangerous name is further up the chain, `a.HASOWNPROPERTY`
on an array, or an own key spelled alike, the variant reaches the context and throws
`SignalContextWriteError`; a bare variant, `CONSTRUCTOR = 1`, does too (`a64-ci.log`,
`a64-ci2.log`). A case variant is not always refused: written into an arrow or an array the
expression created, where the lookup finds no dangerous name, `f.CONSTRUCTOR = 1` and
`a.HASOWNPROPERTY = 1` write an own key in that spelling, and nothing reaches
`Object.prototype`; on a created object, an array's `constructor` or a regex the variant is
refused (`a64-ci3.log`). `eval-signals`' `createEvalSignal` and `eval-forms`'
`applyErrorPolicy` take a `SignalContextWriteError` out of `onError` by class, because a
write violation is static and a blank would hide a bug in the expression. `eval-core`'s
`Error` is not that class, so it is routed like a runtime failure: under `'undefined'`, which
is `eval-forms`' default, `o.constructor = 1` renders a blank and `s.toString = 1` throws.
`guardIdentifiers` refuses twelve of the bare names when an `eval-forms` rule is registered,
all but `prototype`.

**Verified** by A64's first commit's measurements (`ng-eval-a64.9.zip`, A64's entry has the
counts), and pinned, until the fix, by its rows: `eval-signals`' "a write of a blocklisted name
(A67)" and the 0.16.1 row for `o[["__proto__"]] = 1`; `/reactive`'s blank row and its contrast;
`/signals`' "should route a write eval-core's blocklist refuses through the policy (A67)".

**Scheduled** on 2026-12-28, as the backlog batch the maintainer chose at the
[Phase 20 plan](documentation/phase-20-plan.md)'s boundary ([SR48](standing-rules.md#sr48)). Until
then it was not scheduled, by SR48: nothing is written, so it is not a route past a guard, and the
sentences that said otherwise were A64's first commit. A blank for a static error is what the bypass
exists to prevent, so the fix is the bypass's, not the README's.

**The fix**, chosen by the maintainer on 2026-12-28, as recommended, via the question card, whose
wording was Claude's: a class from `eval-core`, `BlockedWriteError`, a subclass of `Error` with the
same message, which the bypass matches, and which the adapters throw as it is. It changes what
`onError` receives, so it is a minor for `eval-signals` and `eval-forms`, whose `eval-core` floors
rise to the version that exports the class. In order:

1. ma67a (471601f), in `eval-core`: the class, thrown where an assignment's or an update's target
   is refused because its name is on the blocklist and, under `caseInsensitive`, for a bare spelling
   of `this`. Not refused for its name, and so not of the class: one of the six names on a
   primitive, as above, and, without `caseInsensitive`, a compound assignment or an update of a
   member of `null` or `undefined`. The adapters did not match it yet, and routed it as before.
   Rows: `blocked-write.spec.ts`; one row of `eval-template`'s, which prints the error, now prints
   the class's name.
2. mc166a (bb71d8a), the release of `eval-core` 0.16.6 with it, published 2026-12-29, before the
   adapters' commit, since the workspace lint reads each peer range against the workspace version.
3. ma67b (e57ccc7), the adapters: the four places that match `SignalContextWriteError`, in
   `eval-signal.ts`, `eval-signal-async.ts`, `eval-forms`' `error-policy.ts` and `/reactive`'s
   `field-template.ts`, match this class too, and throw it as `eval-core` threw it, so it carries no
   expression. `/signals` takes it from `applyErrorPolicy`. The rows above that read a blank
   flipped. Beside them are contrasts: a refused read, and a write to a `const`, still go through
   the policy. The two `caseInsensitive` rows of `eval-signals`, `THIS = 1` and `o.CONSTRUCTOR = 1`,
   checked the message and that the error is not a `SignalContextWriteError`, which stayed true;
   they check the class now.
4. mr067a2 (67b4ad5), the release of `eval-signals` 0.10.0 and `eval-forms` 0.11.0 with it, in one
   commit ([SR42](standing-rules.md#sr42)), published 2026-12-29.

The alternatives put, each measured on built bundles before the choice:

- To check the name in the adapters' contexts first, this entry's second way. A context has nowhere
  to do it: for `constructor = 1`, `eval-core` refuses before it asks the context about the name. As
  a check of the source text it misses `o[k] = 1`.
- To have `eval-core` ask the context's write policy before it refuses. A write to an object the
  expression created, `({}).constructor = 1`, would still render a blank.
- To change nothing.

**What it does not reach**: a write `eval-core` refuses for another reason, with a plain `Error`,
which the policy still handles: a write to a `const`, a destructuring assignment
such as `[o.constructor] = [1]`, a declaration or a parameter of a blocklisted name, and an object
literal's key among them.

<a id="a68"></a>
## A68 — With a read hook installed, a fact's getter read by bare name runs twice per read

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-12-23** by ma68c (44b3ba1), a
re-cut of ma68a and ma68b, the second fix commit of `eval-core`'s backlog batch; released in
`eval-core` 0.16.4, published 2026-12-23, tagged at 7ebcd4c. Opened 2026-11-26 by the
[Phase 12 plan](eval-rules/plan.md)'s step 5, from its second commit's review (M-2); the backlog
batch chosen at the Phase 14 plan's boundary ([SR48](standing-rules.md#sr48)), with [A54](#a54) and
[F32](#f32)

As opened, measured at `a6f0b27` (`ng-eval-12.5c.zip`'s `getter.log`): a counting getter on a plain
object, read through bare `call` on an `EvalState` built from it with `maxTraceItems` 0, once
without a read hook and once with `createDependencyTracker().install(state.hooks)`; and the same
field through `eval-rules`' `evaluateRule`, which at `a6f0b27` installed a tracker on every field's
state; from step 5's fifth commit it installs one only under the rule's `debug`, so a rule without
it calls the getter once per read.

| Field | Getter calls, hook off | Hook on | `evaluateRule` |
| :--- | ---: | ---: | ---: |
| `fact + 1` | 1 | 2 | 2 |
| `fact + fact` | 2 | 4 | 4 |
| `obj.fact + 1`, the getter on `obj` | 1 | 1 | 1 |

**Cause**: the identifier visitor read the value with `EvalContext.get`, and `emitRead` then asked
`getKey` for the key to report. Each is a resolution of its own, and a resolution reads the value to
decide.

**Fixed** (ma68c): `readWithKey`, in `eval-context.ts`, internal and not in the barrel, gives both
answers from one resolution, and `identifier.ts` reads a name through it when a read hook is
registered; the read of a compound assignment's or an update's identifier target goes the same way.
With no read hook the visitor calls `get` as before. A context that overrides `get` or `getKey` is
still asked both, since only its own methods know its answers.

**Measured** (the reviewing chat's sandbox, on dba7303's bundle and on the fix's), getter or lookup
calls with a read hook: one, where it was two, for `fact + 1`, `fact += 1`, `fact++`, `fact()`, an
arrow's body, a getter that gives `undefined`, a getter in a global prior scope, a lookup in either
mode, and a host's own `EvalContext` over a plain object under `caseInsensitive`; two, where it was
four, for `fact + fact`, through `eval-rules`' `evaluateRule` under the rule's `debug` too. Each is
the count without a hook. Unchanged: two for a context of `eval-signals`' `createSignalContext`,
which overrides `getKey`, over a source with a getter; and `this.fact`, two with a hook or without
([A49](#a49)). The second run could change a result or a reported key. Three cases on an
`EvalContext` that overrides neither method, under a hook: case-sensitively, over a plain object
whose getter counts its calls from 1, `fact + fact` was 4 and is 3, as without a hook;
case-sensitively, over `{ reads: 0, get fact() { this.reads++; return 2; } }`, `fact + reads` was 4
and is 3, as without a hook; and under `caseInsensitive`, over a case-insensitive `Registry`, with a
lookup that stores its answer there as `Fact`, `FACT` was reported as `Fact` and is reported as
`FACT`.

**Timed** ([SR28](standing-rules.md#sr28)), `a + b + c` on one reused context, under a rule written
before the runs, 12 paired rotations with an A/A control: case-sensitive with a hook, −16.5% (4/12
slower); `caseInsensitive` without a hook, −0.7% (6/12); `caseInsensitive` with one, −1.8% (5/12),
the rerun of a void path. Case-sensitive with no hook was void twice, so a second rule, written
before its one run, took the fastest round over 30 rotations: +1.1%, 19/30, its control +0.1%. No
path regresses. The scripts and results are in pack `ma68a`'s `timing/`.

Witnessed by `read-hooks.spec.ts`' "one resolution for the value and the key", eleven rows. The rows
elsewhere that told a hook from none by the second resolution have another witness: the two of
`performance.spec.ts`' read-emission guard that spied on `getKey` spy on the search of the context's
keys; and the two of `eval-rules`' `rule-trace.spec.ts` this entry named, on a field's read hook
removed after the run and on a fact's getter with the rule's `debug` off, count the read events
dispatched, the second with `debug` on beside it. Two rows of `assignment-target.spec.ts` pinned the
second call itself and pin one fewer, `x += 1` over a lookup in both modes and `g` over a getter
case-sensitively, each under a read hook; case-sensitively both are JavaScript's counts now, so they
lose [A49](#a49)'s mark there. Every new or changed row is red under a probe in pack `ma68c`.

ma68a, the first cut, was applied and not committed. Its code review, with no Critical, found 1,336
cases without side effects equal on both sides, and measured one CHANGELOG sentence false: that for
a getter or a lookup that answers the same each time, the values and the keys are as they were,
where one with a side effect changes them. ma68b said none of that, and gave the mode of the
CHANGELOG's example; its probes were as predicted and its gate was red in
`assignment-target.spec.ts`' rows above, which Claude's pre-flight had not run, so it was not
committed either. ma68c corrects them. No file outside the specs and the docs differs between the
three, so ma68a's timing stands. Recorded from the review and not changed: a getter or a lookup that
registers the first read hook as it runs no longer has its own read reported, since the hook is
looked for before the read; and on a context that overrides neither method, a replacement of
`EvalContext.prototype.get` or `getKey` itself, as a spec's spy makes, is not called for the read of
a name under a hook.

*Recorded*: this entry. *Verified*: by the rows and the measurements above.

<a id="a69"></a>
## A69 — `runRuleTest`'s comparison recurses once per level of nesting

**Package** rules · **Kind** fix · **Status** **Retired — fixed 2026-11-27** by 12.6e, its own
commit after the [Phase 12 plan](eval-rules/plan.md)'s step 6, for `eval-rules` 0.1.0; no published
version had the defect. Opened 2026-11-27 by its step 6, from 12.6b's review (I-2)

`runRuleTest`'s comparison (`rule-test.ts`, `compareValues` and `compareNames`) recursed once per
level of nesting the expectation and the result share, so a deep enough pair, or a cyclic
expectation against a cyclic value, threw a `RangeError` from inside the comparison, after
`evaluateRule` had returned. The README, the CHANGELOG and the JSDoc stated it as "a comparison
nested deeper than the stack allows throws a `RangeError`". 12.6b's reviewer measured the threshold
near 2,000 levels on one host, a JSON-parsed expectation against a host fact of the same depth on
the built bundle: that is its measurement, not this register's, and not a bound.

**The fix** (12.6e): a fixed bound, since the stack's depth moves between hosts. The comparison
reads values to a depth of 100, a name of `calc` or an item of `effects` being at depth 1, and
throws its own `RangeError`, naming `runRuleTest` and the path, where it reaches a value the test
and the result both hold deeper than that; a cycle in both is bounded, not detected. Verified by six rows of
`eval-rules`' `rule-test.spec.ts` (the plan's step 6, 12.6e's record): the cyclic row, which
expected any `RangeError` and now expects that message; a pair at depth 100 that passes and one
that differs there; a pair at depth 101 under `calc`, and one under `effects`, that throw; and a
name only the test holds at depth 101, a difference. Probes P1 to P5 of 12.6e turn each red.

<a id="a70"></a>
## A70 — `eval-rules`' README did not say what the `{}` in an effect's declaration is

**Package** rules · **Kind** docs · **Status** **Retired — fixed 2026-12-06** by r011a
(6c54a6e), the fix commit of `eval-rules`' backlog batch, its own commit after the
[Phase 17 plan](eval-template/plan.md); released in `eval-rules` 0.1.1, published 2026-12-07,
tagged at a65a5ef. Opened 2026-11-30 by the
[Phase 12 plan](eval-rules/plan.md)'s step 11, from a
reader's question on the Quick start; the backlog batch chosen at Phase 12's boundary
([SR48](standing-rules.md#sr48)), and again at Phase 17's, with [A71](#a71) and [A72](#a72)

As opened: the README's Quick start declares its effect as
`compileRule(…, { effects: { notify: {} } })`, and no sentence of the README says what the `{}` is.
A reader of the Quick start asked whether `notify` should be a function or an object. It is the
effect's declaration, which takes no key in 0.1.0: a key throws, as an unknown option does. Only
`CompileRuleOptions.effects`' JSDoc, which reaches the `.d.ts`, and the 0.1.0 CHANGELOG entry say
so. The declaration is an object so that a later phase can give it a property, Phase 13's
`key(args)` (the plan's § 8 q6 and § 3.8). No sentence is false.

**The fix**: one README sentence after the Quick start's example, saying that the `{}` is the
effect's declaration and takes no key in this release, with its claim → witness row,
`compile-rule.spec.ts`' "throws for a key in an effect's declaration, which this release does not
define"; and a CHANGELOG line at that release. Its wording is measured when it is written.

**Fixed** (r011a): the paragraph after the Quick start's example says that the `{}` is the
effect's declaration, an object that takes no key in this release, and that a key in it throws,
as an unknown option does. Its witnesses are `compile-rule.spec.ts`' "throws for a key in an
effect's declaration, which this release does not define" and "throws for maxIterations, naming
it". The CHANGELOG's Unreleased section says so, under Changed.

<a id="a71"></a>
## A71 — `compileRule` read `null` as an absent `functions` or `effects` option

**Package** rules · **Kind** fix · **Status** **Retired — fixed 2026-12-06** by r011a
(6c54a6e), the fix commit of `eval-rules`' backlog batch, its own commit after the
[Phase 17 plan](eval-template/plan.md); released in `eval-rules` 0.1.1, published 2026-12-07,
tagged at a65a5ef. Opened 2026-12-03 by its own docs commit, from the
[Phase 17 plan](eval-template/plan.md)'s step 4 review (I1, reported out of scope); at the fix bar
([SR48](standing-rules.md#sr48)), a published sentence false, in the backlog batch chosen at Phase
17's boundary with [A70](#a70) and [A72](#a72)

As opened: `compileRule`'s options reader takes `functions` and `effects` with `??`, so `null` gives
the default, no functions and no effects, and the rule compiles; `statements: null` and
`colonIdentifiers: null` throw. `RuleRegistry` reads its `compile` options through the same reader.
The 0.1.0 CHANGELOG entry, which the npm package ships, says that `compileRule` throws for the
caller's options, among them "one of the wrong type": for these two, `null` is a wrong type that
does not throw. `CompileRuleOptions` admits no `null` for either, so a caller meets it only outside
TypeScript's strict null checks, or with options read from JSON. No README sentence says that an
option of the wrong type throws.

**Verified** 2026-12-03 by the reviewing chat, on `@zvenigora/ng-eval-rules` 0.1.0 installed from
npm, with a rule of one calculation: `compileRule(rule, { functions: null })` and
`compileRule(rule, { effects: null })` each return `ok: true`, and so do
`new RuleRegistry({ compile: { functions: null } })` and the same with `effects`, which return a
registry; `{ statements: null }` and `{ colonIdentifiers: null }` throw a `TypeError`, as do
`{ functions: 5 }` and `{ effects: [] }`. Phase 17's step 4 review found it by reading
`compile-rule.ts`, where `eval-template`'s options reader, written as `compileRule`'s, had
inherited it; `compileTemplate` refuses `null` from that step (9f66d9a).

**The fix**: the reader takes only `undefined` as absent for the two options, so `null` throws
each option's existing `TypeError`; a row for each in `compile-rule.spec.ts`, beside the
wrong-type rows, and one through `RuleRegistry`; and a CHANGELOG line at that release. A caller
that passes `null` today then throws, as the 0.1.0 entry said it would. The other reading, `null`
as absent, would leave that entry false for 0.1.0 and need a sentence of its own, and it could
not be withdrawn later; it is not taken.

**Fixed** (r011a): `readOptions` takes only `undefined` as an absent `functions` or `effects`,
so `null` throws each option's `TypeError`. Witnessed by `compile-rule.spec.ts`' "throws for a
null option of each key, null being of the wrong type (A71)", over all four keys, and
`rule-registry.spec.ts`' "throws compileRule's TypeError for a null functions or effects among
them (A71)". The CHANGELOG's Unreleased section says so, under Fixed.

<a id="a72"></a>
## A72 — `checkFacts`' comment and finding 26 said `eval-core` reads nothing from an array, a `Map`, a `Date` or a function

**Package** rules · **Kind** docs · **Status** **Retired — fixed 2026-12-06** by r011a
(6c54a6e), the fix commit of `eval-rules`' backlog batch, its own commit after the
[Phase 17 plan](eval-template/plan.md); released in `eval-rules` 0.1.1, published 2026-12-07,
tagged at a65a5ef. Opened 2026-12-04 by its own docs commit, from the
[Phase 17 plan](eval-template/plan.md)'s step 5 (`m17-5a`'s `shapes.log`); below the fix bar: no
README, CHANGELOG or `.d.ts` sentence is false; the backlog batch chosen at Phase 17's boundary
([SR48](standing-rules.md#sr48)), with [A70](#a70) and [A71](#a71)

As opened: the comment on `checkFacts` in `modules/eval-rules/src/lib/rule-context.ts` and finding
26 of the [Phase 12 plan](eval-rules/plan.md) say that `eval-core` reads nothing from a
null-prototype object, an object of another realm, an array, a `Map`, a `Date` or a function, so
refusing them as the facts loses nothing. For the last four it is false: given one as the context,
`eval-core` reads an array's and a function's own keys and `length`, a `Map`'s `size`, and inherited
members, such as an array's `map` and a `Date`'s `getTime`; under `caseInsensitive` it copies the
object's own enumerable keys and reads those alone. For a null-prototype object and an object of
another realm the sentence holds. The refusals stand, by the plan's decision; the reason given for
them is what is false. `checkFacts` is not exported, so its comment reaches no `.d.ts`; it ships as
a comment in `eval-rules` 0.1.0's bundle, `fesm2022/zvenigora-ng-eval-rules.mjs`, and its source
map.

**Verified** 2026-12-04 by the reviewing chat, on `@zvenigora/ng-eval-core` 0.16.2 installed from
npm, through `EvalService.simpleEval` with each shape as the context (`ma72`'s `a7273.log`, from
`a7273.mjs`): an array with an own `k` of `5` reads `k` as `5`, `length` as `3` and `typeof map`
as `"function"`; a function with the same `k` reads `k` as `5` and `length` as `0`;
`new Map([['a', 1]])` reads `size` as `1` and `a` as `undefined`; `typeof getTime` over a `Date`
is `"function"`. Under `caseInsensitive` the array's and the function's `k` read `5`, `length` and
`size` read `undefined`, and `typeof getTime` is `"undefined"`. A null-prototype object and an
object from `vm.runInNewContext` read their own `k` as `undefined` in both modes. Phase 17's
step 5 measured the array, function and `Map` reads on built bundles (`m17-5a`'s `shapes.log`),
and another realm's (`realm.log`).

**The fix**: the comment gives the measured reason, that refusing these shapes costs what
`eval-core` would read from them, as it costs a class instance's, in `eval-rules`' next release,
beside [A70](#a70) and [A71](#a71); its wording is measured when it is written. Finding 26 is a
dated record of a closed plan, so it gains a note pointing here and keeps its text.

**Fixed** (r011a): the comment says that `eval-core` reads nothing from a null-prototype object
or an object of another realm, and names what it reads from the other refused shapes,
case-sensitively as `eval-rules` runs it, so that refusing each costs those reads. Finding 26
gains a note pointing here. No README, CHANGELOG or `.d.ts` changes for it.

<a id="a73"></a>
## A73 — `caseInsensitive` is read in places that can disagree

**Package** core, signals, forms, template · **Kind** decision · **Status** **Retired — fixed
2026-12-31** by ma73a2 (f39b0dc), the backlog batch chosen at the
[Phase 7 plan](forms/phase-7-plan.md)'s boundary ([SR48](standing-rules.md#sr48)); released in
`eval-core` 0.17.0, `eval-signals` 0.11.0, `eval-forms` 0.13.0, `eval-rules` 0.6.0 and
`eval-template` 0.2.0, published 2026-12-31, tagged at 289f62a. Opened 2026-12-04 by its own docs
commit, from the [Phase 17 plan](eval-template/plan.md)'s step 5 (17-5b's I-1); below the fix bar:
the READMEs document `caseInsensitive: true`, and each sentence they give holds for it

As opened: `eval-core` and `eval-signals` read `caseInsensitive` in these places:

- A `Registry` fixes its mode when it is built, case-insensitive only when
  `options.caseInsensitive` is the boolean `true`, and keeps the caller's options object as its
  public `options`, which can be reassigned, or mutated by the caller, afterwards.
  `eval-core`'s store test, `isCaseInsensitiveStore` (`context.ts`), reads
  `options.caseInsensitive === true` at each call, and a write's spelling follows it.
- The evaluation options are read truthy: by the identifier and member visitors, and by
  `fromContext`, which copies a plain record into a `Registry` built from those options.
- An `EvalContext`'s own `options` reach only its lookups (`eval-context.ts`), whatever its
  store's mode.
- `createSignalContext` reads `!!options.caseInsensitive` once, and its lookup matches by it
  (`signal-context.ts`); the context keeps the value as given in its `options`.

So the readings can disagree. A case-insensitive `Registry` whose `options` is reassigned `{}`,
or whose caller's options object is set to `caseInsensitive: false`, still reads `COUNT` as
`count`'s value; through an `EvalContext` under case-insensitive evaluation, `COUNT = 5` then
stores the key spelled `COUNT`, where the same write to an unchanged registry keeps `count`.
`EvalOptions` is a `Record<string, unknown>`, so a typed caller can pass `caseInsensitive: 1`:
then a member read matches case-insensitively and a bare name does not, since `fromContext`'s
copy is a `Registry`, built case-sensitive.
`new EvalContext(<a case-insensitive Registry>, {})` reads `COUNT` by its store and hands its
lookups `{}`. `eval-signals` takes `1` as case-insensitive, where a `Registry` built with it is
case-sensitive. From Phase 17's step 5, `eval-template`'s render reads a `Registry`'s option as
`=== true`, and refuses an `EvalContext` whose own `caseInsensitive` is set and is not a boolean
(17-5b).

**Verified** 2026-12-04 by the reviewing chat, on `@zvenigora/ng-eval-core` 0.16.2 and
`@zvenigora/ng-eval-signals` 0.9.0 installed from npm (`ma72`'s `a7273.log`, from `a7273.mjs`):
a `Registry` of `count` `1` built with `{ caseInsensitive: true }` reads `COUNT` as `1`, and as
`1` after `options = {}` and after the caller's object is set to `false`; under
`{ caseInsensitive: true }` evaluation, `COUNT = 5` leaves its keys `["count"]`, and
`["COUNT"]` after `options = {}`. Under `{ caseInsensitive: 1 }`, `o.COUNT` over
`{ o: { count: 1 } }` reads `1`, and `COUNT` over `{ count: 1 }` reads `undefined`, as does
`COUNT` over a `Registry` built with `{ caseInsensitive: 1 }`. `new EvalContext(…, {})` over the
case-insensitive `Registry` reads `COUNT` as `1`, and a lookup it holds receives `{}`.
`createSignalContext({ count: signal(1) }, { caseInsensitive: 1 })` reads `COUNT` as `1`, its
`options` `{"caseInsensitive":1}`. Pinned by no row.

**The decision** the entry asked for: which test is the contract, `=== true` everywhere, or a
non-boolean refused where the option is taken, as `eval-template` does for an `EvalContext`'s own;
and whether a `Registry`'s mode follows its `options` or its `options` are fixed with it at build.

**Measured again before it, 2026-12-31**, on the released `eval-core` 0.16.6, `eval-signals` 0.10.0,
`eval-forms` 0.12.0 and `eval-template` 0.1.0. `null`, `0` and `''` read as off in every place but
`eval-template`, which refuses them. `1`, `'true'`, `'false'` and `{}` turned the option on by half:
in `eval-core` for a member and a literal, and not for a bare name over a plain object; in
`eval-signals` and at `eval-forms`' `/signals` for a source's names too, and in none of the three
for a name the expression binds, as `ITEM` in `let item = 7; ITEM`. On a case-insensitive `Registry`
of `count` whose `options` had changed, `COUNT = 5`, `this.COUNT = 5` and `COUNT++` under
`caseInsensitive` left the key spelled `COUNT`, and `UNDEFINED = 1` was accepted and `undefined`
then read `1`.

**The fix**, both halves chosen by the maintainer on 2026-12-31, as recommended, via the question
card, whose wording was Claude's:

- A value that is neither `undefined` nor a boolean throws a `TypeError` where the option is given:
  in `eval-core`, by the constructors of `Registry`, `EvalContext`, `EvalScope` and `EvalState`, by
  the function `fromContext` and by the static methods of that name; in `eval-signals`, by its two
  factories too, since over a caller's own `EvalContext` nothing is built until a recompute, where
  `onError` would take it. `eval-forms`' rules meet `eval-core`'s when they register, but for a
  template rule, whose own check was there before. A value written into the caller's options object
  later is not looked at until the object is given again: a signal meets it at its next recompute,
  through `onError`, and a walk at the next scope it opens, a block's or an arrow function's.
- A `Registry`'s `options` are a frozen copy of those given, with `caseInsensitive` a boolean,
  behind a getter with no setter. `isCaseInsensitiveStore`, and `eval-template`'s copy of it, are
  unchanged and right. The field that holds the copy is named among the members of a `Registry` that
  an expression may not write, [A60](#a60)'s list.

The alternatives put: only `true` turns it on, or any truthy value does; and to keep the mode apart
from an `options` that stays changeable, or to document it.

Rows: `case-option.spec.ts` in `eval-core` and in `eval-signals`, and `rules.case-option.spec.ts` in
`eval-forms`. In `eval-template` the four rows that pinned the disagreement are two that pin its
absence, and those of an `EvalContext`'s own value write it after the context is built; in
`eval-forms`, the template rule's rows for a value that is not a boolean expect the other registrars
to refuse it.

<a id="a74"></a>
## A74 — `eval-template`'s README did not say where a write through `this` goes

**Package** template · **Kind** docs · **Status** **Retired — fixed 2026-12-05** by 17-6e, its own
commit after the [Phase 17 plan](eval-template/plan.md)'s step 6, for `eval-template` 0.1.0; no
published version had the gap. Opened 2026-12-04 by its own docs commit, from that plan's step 6
(17-6c's review, R4, and 17-6d's review, M-5)

As opened: the README's limits on writes, under `## Limits`, spoke of a name write and of a member
write to a nested object. A write through `this` is neither: its target is the context's own
object, or under `caseInsensitive` the copy of it, so `this.x = 5` writes where `x = 5` would,
while `this.y = 1`, for a name no receiver holds, is refused by `eval-core`
([A56](backlog.md#a56)), where `y = 1` writes `y`.

- With `contextReadOnly` on, `{{ this.x = 5 }}` is a member write, and it is refused over a plain
  object, a class instance and a `Registry`, in both case modes, the caller's `x` unchanged. Under
  `caseInsensitive`, for a name the context does not hold, the refusal names `'undefined'`:
  `{{ this.y = 1 }}` fails with `Cannot assign to member 'undefined'` ([A75](#a75)).
- With it off, `{{ this.x = 5 }}|{{ x }}|{{ this.x }}` over `{ x: 1 }` prints `5|5|5`.
  Case-sensitively the caller's `x` becomes `5`, over a plain object, a class instance, a `Registry`
  and a caller's `EvalContext`. Under `caseInsensitive`, over a plain object or a class instance,
  the copy's `x` does and the caller's stays `1`; over a `Registry`, the `Registry`'s does. Under
  `caseInsensitive` `{{ this.X = 7 }}` writes `x`; case-sensitively it is refused.
- With it off, `{{ this.y = 1 }}` fails with
  `Write to the evaluation context is blocked for security reasons` in both modes, while
  `{{ y = 1 }}|{{ y }}` prints `1|1`, writing `y` to the caller's object case-sensitively and to the
  copy under `caseInsensitive`.

Verified 2026-12-04 by the reviewing chat, under `onError: 'throw'`, on bundles built from
4b67235, `eval-template` `01132b53…` and `eval-core` `e37e53f3…`, Node 22 (`ma74`'s `thiswrite.mjs`,
`namewrite.mjs` and `thiswrite.log`).

**Two corrections, 17-6e.** The rule is the object's value, not the name's: `EvalContext.getThis`
answers the object only where its value for the key is not `undefined`, so `this.u = 3` over
`{ x: 1, u: undefined }` is refused too, in both case modes, and the refusal is a failure, which
`onErrorPrint` prints (`ma74b`'s `claude-rows.log`). And a write through `this` never reads a
pushed scope, so inside an arrow function whose parameter shares the name it still writes the
object, or is refused by the object's value, while a name write there writes the parameter:
`{{ ((x) => this.x = 5)(1) }}|{{ x }}` prints `5|5` and `{{ ((x) => x = 5)(1) }}|{{ x }}` `5|1`;
`((y) => this.y = 1)(0)` is refused and `((x) => this.x = 5)(undefined)` writes (`ma74b`'s
`arrow.log`, 17-6e's review, C1). "Writes where `x = 5` would", above, holds only outside an
arrow function that binds the name. 17-6e's second review (C1 of `review-2.md`) measured that the
`undefined` rule is one of `eval-core`'s refusals, not all of them: `this.toString = 5` and
`this.constructor = 5` are refused as dangerous properties in every shape and mode, and
case-sensitively over a plain object or a class instance the object's value is a function there;
over a class instance a getter with no setter refuses `this.g = 5`. Each refusal is a failure,
which `onErrorPrint` prints (`ma74b`'s `review2-paths-b.log` and `claude-rows-3.log`).

**The fix** (17-6e): the `contextReadOnly` limit says that a write through `this` is a write to a
member, `{{ this.x = 5 }}` failing too (inside an arrow function as well, 17-6e's review measured);
the limit for the option off says that over a plain object, a class instance or a `Registry` a
write through `this` goes to that object, the copy or the `Registry`, never to an arrow function's
parameter, and that `eval-core` may refuse it, as it does in either case mode where the object's
value for the name is `undefined`, a refusal being a failure. Verified by
`readme-examples.spec.ts`' case "a write through this: refused as a member write under
contextReadOnly; with it off written to the object, never to an arrow function's parameter, or
refused where the object's value is undefined, over a plain object, a class instance and a
Registry in both modes"; 17-6e's record in the plan names its probes.

<a id="a75"></a>
## A75 — Under `caseInsensitive`, a write through `this` to a name no receiver held reached the write policy with no `key`

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-12-13** by ma75b (a6db56a), the
fix commit of `eval-core`'s backlog batch, its own commit after the
[Phase 18 plan](forms/phase-18-plan.md), a re-cut of ma75a; released in `eval-core` 0.16.3,
published 2026-12-14, tagged at 0962d26. Opened 2026-12-04 by its own docs commit, from the
[Phase 17 plan](eval-template/plan.md)'s step 6 (measured for [A74](#a74)); below the fix bar; the
backlog batch chosen at Phase 18's boundary ([SR48](standing-rules.md#sr48)), with [A66](#a66)

As opened: under `caseInsensitive`, `this.y = 1` over a context whose object does not hold `y` asks
`EvalContext.checkMemberWrite` with `key` undefined. Case-sensitively the same write gives `'y'`,
and `o.y = 1` gives `'y'` in both modes. The walk then refuses the write,
`Write to the evaluation context is blocked for security reasons`: with no receiver, the target is
the context ([A56](backlog.md#a56)). A policy that names the key in its own refusal names
`undefined`:
`eval-template`'s `contextReadOnly` refusal reads `Cannot assign to member 'undefined'`
([A74](#a74)).

**Verified** 2026-12-04 by the reviewing chat on `@zvenigora/ng-eval-core` 0.16.2 installed from npm
(`ma74`'s `key.mjs` and `key.log`): an `EvalContext` subclass that records each `checkMemberWrite`,
over `{ x: 1 }` and, under `caseInsensitive`, over a `Registry` built from it, through
`EvalService.simpleEval` with `onError: 'throw'`. `this.y = 1` records no `key` under
`caseInsensitive` and `'y'` case-sensitively; `this.x = 5` records `'x'`; `this.X = 7` records `'x'`
under `caseInsensitive`; `o.y = 1`, `o["y"] = 1` and `o.y++` over `{ o: { x: 1 } }` record `'y'`,
and `o.X = 1` records `'x'` under `caseInsensitive` and `'X'` case-sensitively. Pinned by no row.

**Fix**: hand the policy the key as the expression wrote it when the target holds no spelling of it,
and say so in the JSDoc; `eval-template`'s refusal then names the key. It changes what a published
policy receives, so it waits for a release of `eval-core`.

**Fixed** (ma75b): both context branches of `member-expression.ts` fall back to the key as written
when `getKey` finds no spelling, as an identifier write does ([A43](#a43)): `resolveMemberTarget`'s,
which `=` takes, and `evaluateMember`'s, which a compound or logical assignment and an update take.
The entry measured the policy's key for `this.y = 1`; the fix's measurement, on 0.16.2's published
bundle, found the same `undefined` on `this["y"] = 1`, through the first, and on `this.y += 1`,
`this.y ??= 1`, `this.y ||= 1` and `this.y++`, through the second. The fix's code review (ma75a)
measured what the entry did not: the walk read and wrote under that `undefined` key too, so over an
`EvalContext` a host built on a plain object whose property named `undefined` is not `undefined`,
under `caseInsensitive`, `this.y = 1`, `this["y"] = 1`, `this.y += 1` and `this.y++` wrote that
property, with or without a policy, and `this.y` read it, and over a context with a lookup `this.y`
read the lookup's answer for `undefined`; a `Registry` store does not answer that key, which is why
the first measurement saw a refusal. Under the fix the key as written is read and written: where
`getKey` finds no spelling, `getThis` finds no receiver for it either, since it reads the original
and the prior scopes as `getKey` does, so `this.y` reads `undefined` and the walk refuses the write,
as case-sensitively; a name the context holds is still corrected to its spelling.
`EvalMemberWrite.key`'s JSDoc says so, and the CHANGELOG's Unreleased section, under Fixed, with
`eval-template` 0.1.0's refusal measured over the fix's build. Witnessed by
`member-write-policy.spec.ts`' "should hand the policy the key as written for %s, as
case-sensitively", over six writes in both modes, "should keep the spelling of a key no source
holds, folding no case", "should still hand the policy the spelling the context holds, and write
it", "should refuse %s over a plain object holding a property named undefined, writing nothing",
over three writes, and "should read undefined, not a property or a lookup's answer for the key
undefined".

<a id="a76"></a>
## A76 — `compileRule`'s messages for an effect's declaration read "A effect"

**Package** rules · **Kind** fix · **Status** **Retired — fixed 2026-12-16** by the [Phase 13 plan](eval-rules/phase-13-plan.md)'s step 6 (d82e6b4); released in `eval-rules` 0.2.0, published 2026-12-19, tagged at 19926d7: each message reads "An effect" for an effect, and a row witnesses each. Opened 2026-12-14 by its own docs commit, from the reviewing chat's sandbox work for the plan's step 3 (pack `m13-3a`); scheduled for step 6 by the maintainer on 2026-12-14, as recommended, via the question card

`compileRule` checks the declared names, and builds its `invalid-declaration` messages for a
declaration from one template, `A ${kind}`, whose `kind` is `function` or `effect`
(`compile-rule.ts`, the declaration check). For a function they read "A function", and rows assert
them; for an effect they read "A effect", and no row asserts them:

- for a reserved name, or a name whose first segment is reserved: "A effect cannot be declared as
  "calc": calc is a reserved name.";
- for a name that is not one identifier: "A effect's name is one identifier, as the parser reads it,
  and "event.x" is not."

Read, not measured: from the plan's step 3, `createRuleEngine`'s `TypeError` for a declared name
carries `compileRule`'s message, unreleased.

**Verified** 2026-12-14 by the reviewing chat, on `@zvenigora/ng-eval-rules` 0.1.1 installed from
npm, with `@zvenigora/ng-eval-core` 0.16.3, on Node v22.23.5:
`compileRule({ id: 'r' }, { effects: { calc: {} } })` gives `invalid-declaration` at
`options.effects.calc` with the reserved name's message above, and `{ effects: { 'event.x': {} } }`
gives it at `options.effects.event.x` with the identifier's. Pinned by no row.

**The fix**, in the plan's step 6: the article follows the kind, "An effect" for an effect; a row
for each message's effect form, and a line in the CHANGELOG's `[Unreleased]`.

<a id="a77"></a>
## A77 — `evaluateRule` and `evaluateInit` pass on what the facts throw as their prototype is read

**Package** rules · **Kind** fix · **Status** **Retired — fixed 2026-12-16** by the [Phase 13 plan](eval-rules/phase-13-plan.md)'s step 6 (d82e6b4); released in `eval-rules` 0.2.0, published 2026-12-19, tagged at 19926d7: each function's `@throws` names it, and a row witnesses each; step 7 wrote the README's sentence. Opened 2026-12-15 by the plan's step 4 (pack `m13-4a`), from the reviewing chat's sandbox work for it; scheduled for step 6 by the maintainer on 2026-12-15, as recommended, via the question card

Before any field runs, `evaluateRule` and `evaluateInit` check that the facts are a plain object by
reading their prototype (`checkFacts`, in `rule-context.ts`). Facts whose prototype read throws,
such as a `Proxy` whose `getPrototypeOf` trap throws, make either function throw what the trap
threw. Their `@throws`, which reach the `.d.ts`, name a `TypeError` for facts that are not a plain
object, and what the facts throw as the filter's `match` reads them, and not this; the README's
sentence on the two functions, under "Evaluation", says the same.

**Verified** 2026-12-15 by the reviewing chat, on `@zvenigora/ng-eval-rules` 0.1.1 installed from
npm, with `@zvenigora/ng-eval-core` 0.16.3, on Node v22.23.5: for a rule that compiles,
`evaluateRule(rule, { facts })` and `evaluateInit(rule, { facts })`, with `facts` a `Proxy` over
`{}` whose `getPrototypeOf` trap throws, each throw the trap's own error. Pinned by no row.

**The fix**, in the plan's step 6: the two `@throws` name what the facts throw as their prototype is
read, with a row for each function; the README's sentence follows in step 7, which rewrites the
README's 0.1.x sentences. The engine, which checks the facts the same way, says so since step 4.

# B. `eval-core` — security and hygiene

<a id="b1"></a>
## B1 — The primitive carve-out in `member-expression.ts`

**Package** core · **Kind** decision, then fix · **Status** **Retired — fixed 2026-10-02**;
released 2026-10-03 in `eval-core` 0.9.0, tagged eb403c0. Was Open, Covered

Surfaced while checking GHSA-pj3p-xpg7-h7gw (reported against the sibling `jse-eval`) against
this repo. The advisory itself does not apply — see [`SECURITY.md`](../SECURITY.md), "Reviewed
External Advisories" — but the check walked the surrounding guard and found this.

**Status: not exploitable as far as probed. Not cleared.** No escalation was found; that is not
the same as none existing, and the probing was one session's worth against one threat model.

**What it is.** Both dangerous-property checks in the member visitor (lines 144 and 188 of
[`member-expression.ts`](../modules/eval-core/src/lib/internal/visitors/member-expression.ts) at
0.8.0) are gated on `!isPrimitive`, so when the receiver is a string, number or boolean the
blocklist is skipped entirely. `"abc".constructor` therefore returns the real `String` function.

**Why deleting the gate is not the fix.** The blocklist holds `toString`, `valueOf` and
`hasOwnProperty`, which are ordinary reads on a primitive. Enforcing it there would refuse
`s.toString()`. Worse, simply removing `!isPrimitive` does not narrow the carve-out at all — it
removes primitive member access outright, because `safeGetProperty` returns `undefined` for any
target that is not an object or a function *before* it consults the blocklist, so
`s.toUpperCase` becomes `undefined` rather than blocked (confirmed by probe). A fix has to keep a
primitive read path and enforce a subset of the blocklist on it.

**Probe results, so nobody re-derives them.** Against `{ s: 'abc', n: 1, b: true }`:

- `s.constructor` → the `String` function. Likewise `n.constructor` → `Number`,
  `b.constructor` → `Boolean`.
- `s.constructor.call` → `Function.prototype.call`, and it is callable —
  `s.constructor.call(null, "hi")` → `"hi"`. This is the one hop past the constructor that is not
  on the blocklist. `this` is the `String` function, so it yields a string.
- `s.constructor.constructor` → **throws**. So does `s.constructor.prototype`,
  `s.constructor.__proto__`, `s.constructor.call.constructor`, `s.trim.constructor` and
  `s.sub.constructor`.
- Every escalation tried dead-ends at hop 2, and by the same mechanism: the receiver is then a
  plain function, not a primitive, so the read goes through `safeGetProperty`, which does enforce
  the blocklist.
- A second, independent barrier sits behind that one: the case-insensitive lookup block is gated
  on `typeof obj === 'object'`, and functions are not. So no case variant reopens the chain —
  `s.constructor.CONSTRUCTOR`, `s.constructor.PROTOTYPE` and `s.trim.CONSTRUCTOR` all resolve to
  `undefined` under `caseInsensitive: true`. This barrier is incidental rather than designed,
  which is a reason not to lean on it.

**Covered, not fixed.** `eval.service.primitive-carve-out.spec.ts` pins the boundary in both
directions. Confirmed load-bearing: skipping the carve-out reddens the first two blocks,
extending it to function receivers reddens the third. A fix is expected to change its first
`describe` block and leave the other two intact.

Behavioural — anything reading `s.constructor` today starts throwing.

*Recorded*: [`SECURITY.md`](../SECURITY.md), the GHSA-pj3p-xpg7-h7gw section.
*Verified*: source read, 2026-09-06. *Re-measured* 2026-10-02 on master 92dcf0b, over the same
context: `s.constructor` is `String`, and callable through `.call`, `.bind`, `.fromCharCode` and
`.raw`; `n.constructor.MAX_SAFE_INTEGER` reads; `s.__proto__` is `String.prototype`, and
`n.__proto__.toFixed.call(1.5, 0)` runs; `s.__lookupGetter__` and `s.__defineGetter__` are callable
functions. Already refused: every second hop to a dangerous name, and every write to a built-in
prototype (`s.__proto__.x = 1` throws, and `String.prototype` is untouched).

*Fixed* 2026-10-02. A string, number or boolean receiver is refused `constructor`, `__proto__`,
`prototype`, `__defineGetter__`, `__defineSetter__`, `__lookupGetter__` and `__lookupSetter__`, with
the blocklist's own error, on both the case-sensitive and the `caseInsensitive` path of
`member-expression.ts`. The seven are `DANGEROUS_PRIMITIVE_PROPERTY_NAMES`, defined beside
`DANGEROUS_PROPERTY_NAMES` in `prototype-pollution-guard.ts` and tested by the module-internal
`isDangerousPrimitiveProperty`. `toString`, `valueOf`, `toLocaleString`, `hasOwnProperty`,
`isPrototypeOf` and `propertyIsEnumerable` stay readable. The primitive read path is kept: after
the check the read is still direct, not through `safeGetProperty`.

**Case variants are not refused, deliberately.** The subset is checked by exact key, under
`caseInsensitive` too. A primitive receiver is never case-corrected — the lookup that corrects
case is gated on `typeof obj === 'object'` — so `s.Constructor` and `s.CONSTRUCTOR` read
`'abc'['Constructor']` and `'abc'['CONSTRUCTOR']`, both `undefined`, and never reach `String`. The
last test of the spec's third block (`s.CONSTRUCTOR` under `caseInsensitive` → `undefined`) fails
if a primitive is ever case-corrected, and the variants would then need refusing.

Behavioural, so a breaking minor: an expression reading one of the seven off a primitive now
throws. Nothing in `eval-signals` or `eval-forms` — source, specs or READMEs — reads one off a
primitive. Their `user.constructor` cases register an expression over an object model and never
evaluate it on a primitive; nor does anything in `eval-core`'s other specs or its README.

Specs: `eval.service.primitive-carve-out.spec.ts`, 8 → 113 cases. The first block, which pinned
what the carve-out permitted, now asserts refusal: each of the seven names on each of `s`, `n` and
`b`, by dot and by computed literal, under both option settings; a key computed at runtime; calls
through the constructor and the prototype (`s.constructor("x")` among them);
`s.constructor.CONSTRUCTOR` under `caseInsensitive`; the two variants reading `undefined`; and the
eight ordinary reads under both settings. The second block is unchanged. In the third, the cases
whose first hop is now refused were reworked to test what each is named for:

- `s.constructor.call.constructor` → `s.trim.call.constructor`, as a case of its own: `s.trim.call`
  reaches `Function.prototype.call` through allowed hops.
- `s.constructor.CONSTRUCTOR` → `s.sub.CONSTRUCTOR`, and `s.constructor.PROTOTYPE` →
  `s.trim.PROTOTYPE`, both still `undefined`: a function receiver reached through an allowed hop.
  `s.constructor.CONSTRUCTOR` moved to the first block as a refusal.
- `s.constructor.constructor`, `s.constructor.prototype` and `s.constructor.__proto__` kept, now
  asserting the first-hop refusal, the case retitled to say the second hop is unreachable from a
  primitive. No allowed member of a string, number or boolean yields a global constructor or a
  built-in prototype — checked over every own property name on each one's prototype chain, 55, 9
  and 6 names.

`eval-core` 1128 → 1233.

**Probes**, each reverted, against 1233. The `!isPrimitive` gate restored on both paths — 90 failed,
all in this spec: the 88 refusal cases, `s.constructor.CONSTRUCTOR`, and the kept first-hop case
(`s.constructor.prototype` is then refused at the second hop, as `"prototype"`). The 16 ordinary
reads stay green, and so do the reworked third-block cases, which exercise their later hop either
way. The full blocklist applied to primitives — 13 failed: the 12 ordinary reads of a blocklisted
name (`s.length` and `s.toUpperCase()` are not on it) and the second block's ordinary-reads case;
every refusal case green.

<a id="b2"></a>
## B2 — `pattern.ts:83` logs the whole `EvalState`

**Package** core · **Kind** fix · **Status** **Retired — fixed** — Phase 2 step 0, 2026-09-11; released in
`eval-core` 0.4.0

**Fixed.** The call is gone and the throw now reads
`` `${pattern.type} is not supported as a binding target.` `` — the node type being the only part
of the old argument list a caller could act on. Deleting it left `st`, `callback` and `arg`
unused, so `evaluateMemberExpression` is down to its one remaining parameter; it is
module-private and both call sites are in `pattern.ts`, so nothing outside the file moved. **Not
behavioural** — the branch is unreachable, per the three checks below, which is why the count of
`console.*` reaching the bundle drops from four to three without a consumer seeing anything.

Detector: `pattern.spec.ts`'s `MemberExpression` fixture, which asserts the message *and* spies
on `console.log`. Reverting both halves reddens that one case and nothing else.

**The remaining three are [B3](#b3)**, and this entry closing does not close that one.

---

The defect, as it stood:

`eval-core` has ~20 `console.*` calls in source. Most are unreachable and tree-shaken; **four
reach the published FESM bundle**, verified by building and grepping
`dist/modules/eval-core/fesm2022/`. This entry was one of them; the other three are [B3](#b3).

[`pattern.ts:83` at `ef5ac2b`](https://github.com/Zvenigora/ng-eval/blob/ef5ac2b4be987577a868baf2cd48739d5d55a1be/modules/eval-core/src/lib/internal/visitors/pattern.ts#L83) is
`console.log(pattern, st, callback, arg)`, inside `evaluateMemberExpression`, guarded by
`if (pattern.type === 'MemberExpression')`, and the *next* line is
`throw new Error('evaluateMemberExpression is not implemented.')`. So it is not per-node work:
`performance.spec.ts` is not the gate for it and there is no cost to recover.

**It is currently unreachable**, which is what decides its priority. Three checks:

- `evaluateMemberExpression` is reached only through `evaluatePatterns` / `evaluatePattern`, and
  the only caller of either inside the library is `arrow-function-expression.ts:15`, on an arrow
  function's parameter list.
- A `MemberExpression` is not a valid binding target in a parameter list, so acorn rejects every
  form of it — `(a.b) => 1`, `({x: a.b}) => 1`, `([a.b]) => 1`, `({...a.b}) => 1` — with
  `Assigning to rvalue`, at `ecmaVersion` 2020 (this library's default), 2022 and `latest`.
- Neither function is exported from the built package, so a consumer cannot call them directly to
  route around the parser.

*Were* it reachable it would be a **disclosure**, not a hygiene item: the second argument is
`st`, the whole `EvalState` — the call would dump the caller's entire evaluation context to the
console of any application whose user wrote that pattern.

**Phase 2 is what makes it live.** Statement support brings destructuring declarations
(`let [a, b] = c`, `let {x} = o`) and assignment destructuring, where a `MemberExpression` target
*is* legal — `[a.b] = arr` parses. If that work routes through `pattern.ts`, this branch becomes
reachable with a state dump already in it. **Delete it ahead of any code that widens what reaches
these functions**, not as a floating cleanup.

Scope: delete the call and fold anything worth keeping into the throw's message; the node type is
the only part a caller could act on. Not behavioural — the one call that could expose anything
cannot currently run.

*Verified*: source read, 2026-09-06. *Fixed*: 2026-09-11, Phase 2 step 0.

<a id="b3"></a>
## B3 — Two service-layer `console.*` calls reach the published bundle

**Package** core · **Kind** decision · **Status** **Retired — fixed 2026-09-29**;
released 2026-09-30 in `eval-core` 0.6.1, tagged 587ebf1. The last call deleted, and the published bundle has none. Was one since
2026-09-24, two since 2026-09-23

**Decided and fixed 2026-09-29: the cache-timer call is deleted.** It did not qualify for the
`isDevMode()` carve-out, for the same reason as the `ngOnDestroy` site below: clearing the parser
cache is the service doing its job, not a misuse that fails silently. The `clear()` stays; only
the `console.debug` after it went. No spec referenced it.

*Verified*: `console.` in `eval-core` source now finds eleven calls, all in `memory-manager.ts`.
The built `fesm2022` bundle has **no** `console.` call. A grep for `console.` there finds three
lines, and all three are comments: two in `timing-hook.ts`'s docblock, which ships in the bundle,
and one in `pattern.ts`, recording the [B2](#b2) dump that was removed. Test counts unchanged.

**The entry as it stood:**

| Site | Call |
| ---- | ---- |
| ~~`parser.service.ts:67`~~ | ~~`console.debug('Parser cache cleared…')`~~ *(deleted 2026-09-29, above)* |
| ~~`eval.service.ts:89`~~ | ~~`console.warn('Error cleaning up EvalState:', error)`~~ *(deleted 2026-09-24, below)* |

**The `ngOnDestroy` site is decided: deleted, and the `catch` is now silent.** [A8](#a8)'s
step 1 did it, as the last paragraph here asked ([`docs/a8/plan.md`](a8/plan.md) § 2.1). It did
not qualify for the `isDevMode()` carve-out. After [A17](#a17)'s reorder, only the two drains
that reach a caller's object can throw: a frozen trace, or a registry whose `clear` throws. A
throw costs only that object. The carve-out is for a misuse that harms something the caller
could not have caught. The `catch` stays so that one state cannot stop the rest being drained.
One case asserts that no warning is logged. It failed against the old warn, and against a warn
guarded by `isDevMode()`, since Jest runs in dev mode. **`parser.service.ts:67` is still open.**
It is in a `setInterval` callback, not `ngOnDestroy`, so the A8 step left it alone.

**The silent `catch` is gone too, removed 2026-09-25 by [A8](#a8)'s step 2 before it shipped.**
That step deleted the drain loop it sat in: the service keeps no state, so `ngOnDestroy` drains
nothing and nothing in it can throw. The case asserting no warning was deleted with the loop,
since nothing is left that could log. What ships is the same for this entry: `ngOnDestroy` does
not call `console.*`. The count below is unchanged.

The third, `console.warn('Error cleaning up Context:', error)`, guarded `ngOnDestroy`'s loop that
cleared each tracked context. [A21](#a21)'s fix deleted that loop, since it emptied the caller's
registries, and the call went with it. That was not clean-up in passing: the call had nothing
left to guard.

**How the published bundle's count moved.** *(Moved here 2026-09-25 from `CLAUDE.md`, which now
keeps only the rule, the current count and where the calls are tracked.)* Four calls survived
tree-shaking when this register was opened. [B2](#b2)'s `pattern.ts:83` state dump was the
fourth, and Phase 2 step 0 deleted it: three. A21's fix deleted the context loop's warn: two.
A8's step 1 deleted `ngOnDestroy`'s remaining warn: one, `parser.service.ts:67`. Counted
2026-09-25 in the built `fesm2022` bundle, not in source. Source then held thirteen calls, and
tree-shaking removes the rest. [B4](#b4)'s deletion of the dead component took one of them,
`eval-core.component.ts:7`, which was never in the bundle: **twelve** in source since 2026-09-26
(eleven in `memory-manager.ts`, one in `parser.service.ts`), by grep, and still one in the bundle.
*(2026-09-29: eleven in source and none in the bundle, above.)*

*As recorded, before the `ngOnDestroy` site was decided above; it now applies to
`parser.service.ts:67` alone.* Decide whether these become the `isDevMode()` carve-out
(`CLAUDE.md`, Conventions), a no-op, or stay. Not behavioural. Note the `eval.service.ts` call sits inside `ngOnDestroy`'s cleanup
loop, which is the same method [A8](#a8) touches — if A8 is fixed, revisit it in the same
step rather than separately.

<a id="b4"></a>
## B4 — `eval-core.component.ts` is dead generator scaffold

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-09-26**; no published artifact
changed

`modules/eval-core/src/lib/eval-core/` held an empty `EvalCoreComponent` plus a stray `ngEval()`
that parsed `"1 + 1"` and logged the result. Nothing imported it but its own spec, and it was
**not** in the FESM bundle, so this was dead source rather than a published-surface problem. It
carried a template, a stylesheet and a spec with it — four files.

*Fixed* 2026-09-26: the directory deleted, all four files. *Verified*:
`grep -rn "EvalCoreComponent\|ngEval\b\|eval-core.component" modules/` finds nothing; `eval-core`'s
tests went from 1074 to 1073 in 58 suites, down exactly the spec's one case and one suite. **The
"not in the bundle" claim held**: the built `fesm2022` bundle, its source map and the `.d.ts` are
byte-identical to a build of the parent commit, and neither build names the component, `ngEval` or
its selector. The `console.log` at `eval-core.component.ts:7` went with it — see [B3](#b3) for the
source count.

<a id="b5"></a>
## B5 — `eval-core` exports seventeen symbols nothing uses

**Package** core · **Kind** decision, then fix · **Status** **Retired — decided and fixed
2026-10-04**: all seventeen removed, a breaking minor; released 2026-10-07 in `eval-core` 0.11.0,
tagged 776885a

*Decided* 2026-10-04: remove them. A consumer that imports one breaks, which the CHANGELOG says
symbol by symbol, with a replacement for the three that have one. Nothing in this repository
imports any of them, and keeping them cost a `.d.ts` that declared shapes the library does not
use, two of them a hook vocabulary `EvalHooks` contradicts.

*Fixed* 2026-10-04. Re-counted first, on the commit before: no non-spec `.ts` file under
`modules/` names any of the seventeen outside the five files that declare them and the two
barrels that export them. One comment named `getContextKey`, in `eval-context.ts`, to say why
`hasContextKey` does not use it; that clause went with the function. Removed:

- `internal/interfaces/recursive-visitors.ts`, `scope-type.ts` and `queue-type.ts`, which
  declared nothing else, and `classes/common/queue.ts`;
- `getContextKey` and `isRegistryContext` from `classes/common/context.ts`, with the two
  imports only `getContextKey` used;
- their lines in the two barrels;
- `queue.spec.ts`, which tested `Queue` and nothing else;
- the seventeen `unused` entries in [F10](#f10)'s allowlist. The reason stays in the vocabulary
  of all three spec copies, with no entry under it. The reader's case for a type-only export used
  `QueueType` and `RecursiveVisitorState` as its fixtures, and now uses `StackType` and `Context`.
  Its comment had called `RecursiveVisitorState` a type alias, which it never was; `Context` is
  one;
- `Queue`'s line in [`docs/common-classes.md`](https://github.com/Zvenigora/ng-eval/blob/811b2cb62dc6438b83ec8b416387f3cb05067e4d/docs/common-classes.md).

*Verified*: the built `.d.ts` against npm's 0.10.0 lists 59 exports to 76, missing exactly the
seventeen and adding none, and every other line it changes is a removal, 133 of them. The built
FESM bundle no longer contains `class Queue`, `RecursiveVisitorResultType`, `getContextKey` or
`isRegistryContext`, the four that had runtime code. `eval-core`'s tests went from 1300 in 66
suites to 1295 in 65, down `queue.spec.ts`'s five cases and its suite.

**The entry as it stood:**

[F10](#f10)'s allowlist gives these seventeen the reason `unused`: nothing in
the three libraries' non-spec sources references them beyond their own declaration and the
barrels, counted 2026-10-04. They are:

- the ten types in `internal/interfaces/recursive-visitors.ts`: `AggregateType`,
  `RecursiveAggregateVisitor`, `RecursiveVisitor`, `RecursiveVisitorContext`,
  `RecursiveVisitorOptions`, `RecursiveVisitorRegistryResult`, `RecursiveVisitorResult`,
  `RecursiveVisitorResultType`, `RecursiveVisitorStackResult` and `RecursiveVisitorState`;
- `ScopeOptions`, `ScopeType` and `RegistryOptionType` in `scope-type.ts`. `EvalScope` does not
  use them, since it has `EvalScopeOptions`;
- `Queue` and its `QueueType`;
- `getContextKey` and `isRegistryContext` in `classes/common/context.ts`.

**Two of them have had a removal deferred where nothing tracked it.** Phase 1 marked
`RecursiveVisitorState` and `RecursiveVisitorResult` `@deprecated`, pointing at `EvalHooks`, and
its plan made their "removal … a follow-up for the next breaking version"
([`side-effects/phase-1-plan.md`](side-effects/phase-1-plan.md), step 6's edit list). The deferral
lived in the plan alone. `eval-core` has since shipped at least three breaking minors, 0.7.0, 0.8.0
and 0.9.0, with both still exported.

**The decision is whether to remove them, and when.** Removing an export is a breaking release.
Most of the seventeen are types, which a consumer can import, and nothing establishes that none
does. Keeping them costs a `.d.ts` that declares shapes the library does not use, and two of them
are a hook vocabulary that contradicts `EvalHooks`.

*Recorded*: while building F10's allowlist, 2026-10-04; the reference counts are that step's.

<a id="b6"></a>
## B6 — Identifier resolution reaches `Object.prototype` members

**Package** core · **Kind** fix, security · **Status** **Retired — fixed 2026-10-05**; released
2026-10-07 in `eval-core` 0.10.1, tagged d77fa16, and 0.11.0, tagged 776885a; advisory
[GHSA-jh43-xc7j-93c2](https://github.com/Zvenigora/ng-eval/security/advisories/GHSA-jh43-xc7j-93c2)

*Fixed* 2026-10-05. Two routes resolve a name against the context rather than against an object
the expression holds, and both refuse a name on the prototype-pollution blocklist,
`DANGEROUS_PROPERTY_NAMES`, with the member visitor's own error:

- **An identifier** (`identifier.ts`, both visitors). The name is refused before any lookup.
  Under `caseInsensitive` the key the lookup matched is refused too, asked of `getKey`, as
  `member-expression.ts` re-checks `foundKey` for another object.
- **A member of `this`**, `this.k` or `this["k"]` (`member-expression.ts`, the
  `object === st.context` branch), on the same two terms. `getKey` already ran there under
  `caseInsensitive`, so the matched-key check costs nothing extra.

The member visitor's third branch, an `EvalScope` the caller put in the context as a value, reads a
global scope's object the same way, and refuses the name as well. It has no case correction, so
there is no matched key to check.

**The plan named the identifier only; the other two were added in this step.** Measured on the
commit before the fix, over a plain object: `this.constructor` and `this["constructor"]` were
`Object` and `this.__proto__` was `Object.prototype`, through the context branch, which no
check guarded. C4's entry had recorded `this.constructor` beside `constructor`. Fixing the
identifier alone would have left `Object` reachable, and the Security section untrue.

**The matched-key check is behind a filter**, `mayMatchDangerousProperty`, because the
performance spec's read-emission guard asserts that an identifier does not pay a `getKey` call
when no read hook is registered. A context matches another spelling by `toLowerCase()` (a
case-insensitive `Registry`, an `eval-signals` source) or by `localeCompare` at base sensitivity
(a prior scope's namespace), which ignores accents too. So a name is let through when its
lower-case form is a blocklisted name's, or when it holds any character outside ASCII.

*Affected*, from the code history only: every published version from the first to 0.10.0.
`getContextValue` has read a plain object as `context[key]` since 8240885 (2023-12-15). The
identifier visitor's lookup, `context?.get(node.name)`, dates from d259729 (2024-01-07), the
commit tagged `eval-core@0.1.104`, the first published `eval-core` tag. At that tag the member
visitor's context branch was `st.context.get(key)` with no check either. No version of
`identifier.ts`, `eval-context.ts` or `common/context.ts` at any `eval-core` tag contains a
dangerous-name check. 0.1.102, published and never tagged, has the same identifier path at its
release commit, 156114e.

*Advisory*: [GHSA-jh43-xc7j-93c2](https://github.com/Zvenigora/ng-eval/security/advisories/GHSA-jh43-xc7j-93c2),
severity high, published 2026-10-07: `@zvenigora/ng-eval-core` `< 0.10.1` affected, patched in
0.10.1, and in 0.11.0. Listed in [`SECURITY.md`](../SECURITY.md).

*Verified*: `eval.service.identifier-guard.spec.ts`, 635 cases. Each of the thirteen names is
refused as an identifier, `this.k` and `this["k"]`, over five kinds of context: a plain object, a
`Registry`, a class instance, an `EvalContext` over a plain object, and a global prior scope. Each
is refused with and without `caseInsensitive`, and on an `EvalScope` in the context. Under
`caseInsensitive` an upper-case variant is refused over each correcting kind holding the name and
over a prior scope namespaced with it, and so is an accented variant of a namespace. An ordinary
key, a case variant of one, a near miss (`Constructor`, `myConstructor`, `toStringValue`) and the
literal names still resolve. `signal-context.spec.ts` gains 120 rows for a signal context. Three
`program.spec.ts` cases read `toString` and its kin as identifiers to show that the empty program
scope answers no prototype name; they now read through `get`, from a function the expression
calls, and the first also asserts the refusal. With the old value-based `hasContextKey` restored,
two of the three go red on the rerouted assertion, as they did before; the third,
`caseInsensitive`, describes itself as the arm that was already green. The prototype-pollution and
case-variant specs are unchanged.

Probes, each against all three projects' whole suites and read case by case, then reverted. The
suites before the fix: `eval-core` 1357, `eval-signals` 185, `eval-forms` 343; after, 1992, 305
and 343.

| Probe | `eval-core` | `eval-signals` | `eval-forms` |
| ----- | ----------- | -------------- | ------------ |
| Drop the identifier name check | **107**: 106 identifier rows, and `program.spec.ts`'s new refusal assertion. 24 identifier rows stay green: under `caseInsensitive` over a plain object read as written, an `EvalContext` the caller built or a global prior scope, the matched-key check refuses the twelve names the object inherits. `prototype`, which it does not inherit, goes red | **14**: the 13 case-sensitive rows, and `prototype` under `caseInsensitive` | **0** |
| Drop the identifier matched-key check | **53**: the 39 identifier variant rows, the 13 namespace rows and the accented row | **13**: the identifier variant rows | **0** |
| Drop the `this.k` name check | **212**: the `this.k` and `this["k"]` rows, with the same 24 per form green for the same reason | **28** | **0** |
| Drop the `this.k` matched-key check | **106**: the 78 variant rows, the 26 namespace rows and the 2 accented rows | **26** | **0** |
| Drop the `EvalScope` check | **52**: exactly its rows | **0** | **0** |
| The filter without its non-ASCII clause | **1**: the accented identifier row | **0** | not run |
| The filter always true | **1**: the read-emission guard in `performance.spec.ts`, an existing case | **0** | not run |

No probe turned red anything outside the new rows except the program-scope assertion added with
them and, for the filter, the existing performance guard that the filter exists to keep green.

**The entry as it stood:**

For a context built from a plain object, `getContextValue` reads the context with a bare
property access, so an identifier resolves members inherited from `Object.prototype`. The
dangerous-name check guards member access to other objects, not identifier resolution. Through
`Object`'s own static functions, an expression can then modify shared prototypes.

- Signal contexts refuse `Object`'s mutators since [C4](#c4); identifier
 resolution there is still affected.
- `eval-forms` refuses such identifiers at bind time ([D2](#d2)).

**Fix:** refuse an identifier whose name, or whose matched key under `caseInsensitive`, is in
the dangerous-name set. Details are withheld until a fixed version is published.

*Recorded*: found while building C4, 2026-10-04.

---

# C. `eval-signals`

<a id="c1"></a>
## C1 — A member-target write escapes the read-only policy

**Package** signals · **Kind** decision · **Status** **Retired — decided and fixed 2026-10-03**;
released 2026-10-04 in `eval-signals` 0.3.0, with `eval-core` 0.10.0, tagged 0c3299e. Was Open,
Covered

The most serious unlisted behavioural entry in the repository.

`assignment-expression.ts` and `update-expression.ts` each have a second branch,
`node.left.type === 'MemberExpression'`, which writes with `safeSetProperty(object, key, value)`
and never touches the `EvalContext`. Reproduced end-to-end:

```ts
createEvalSignal('user.name = "Bob"', { user: signal({ name: 'Ada' }) })
// no throw, returns 'Bob', and user() is now { name: 'Bob' }
createEvalSignal('user.n++', { user: signal({ n: 1 }) })
// no throw, and user() is now { n: 2 }
```

This is a write *through* a signal-backed key rather than *to* one, which is why § 3.6's wording
("a write to a signal-backed key") does not reach it. Two things make it a genuine open problem
rather than a wording nicety: it is a mutation performed from inside a `computed()`, and it lands
in **data this library does not own** — the object the consumer's signal holds — so it is **not
containable at the `EvalContext`** the way every other instance of this shape is.

**The chokepoint framing, added 2026-09-11 while planning Phase 2.** `eval-signals` enforces its
read-only policy in exactly one place: it subclasses `EvalContext` and overrides `set` to throw
([`signal-context.ts:112-117`](../modules/eval-signals/src/lib/signal-context.ts#L112-L117)). So
`EvalContext.set` is the **single policy chokepoint**, and this entry is definitionally *the class of
write that never enters it* — `safeSetProperty` writes the resolved object directly and no context
method is called. That is a harder question than "stop this write": there is nothing to override,
and the three mechanisms below are each an attempt to *reach* a write that bypasses the chokepoint
rather than to tighten one that passes through it.

Two consequences worth having recorded. A fix that adds a check to `EvalContext` cannot work, by
construction. And the sibling defect — [`statements/phase-2-plan.md` § 1.4](statements/phase-2-plan.md),
an identifier write reaching the caller's object because `set` consults no scope — is *not* this
entry: it goes **through** the chokepoint and lands on the wrong target, which is why Phase 2 can fix
it and cannot fix this one. Phase 2 § 3.2 preserves the chokepoint deliberately: its `setInScope`
returns false unless a pushed scope already binds the key, so every write that targets the source
still reaches `set`.

Three candidate mechanisms, none costed:

- a static AST check at `createEvalSignal` — shares its cost with [C2](#c2), catches it before the
  first read, but the guard then does not exist for `createSignalContext` used standalone;
- freezing or wrapping the resolved value — per-read cost, and it changes what an expression
  observes;
- documenting it as a limitation, the way the escaping-closure residual of [A9](#a9) is.

**Covered**: the runtime behaviour is pinned by spec, so whichever way this goes, the change is
visible.

*Recorded*: [`signals/phase-3-plan.md` § 3.6.4 gap 1](signals/phase-3-plan.md) and
[§ 8 q6](signals/phase-3-plan.md).

**Decided 2026-10-03: none of the three — a runtime guard in the context, with the walk telling it
what is the expression's own.** The chokepoint framing was right that a check on `EvalContext`
*alone* cannot work: the context has no way to see the write. So `eval-core` 0.10.0 makes the walk
ask it. The member branches of both write visitors call `EvalContext.checkMemberWrite` before
writing, with the target, the key, and whether the walk created the target; a context that
implements the method opts in, and the walk then records, per `EvalState`, every object it creates
for the expression to hold. `SignalEvalContext` implements it and refuses a target the walk did not
create, with `SignalContextWriteError` of `kind` `'member'`.

The rule, as the package README states it: **a signal expression may write into what it created —
object, array and regex literals, rest values, arrow functions — and not into anything it was given
or got back from a call.**

*Measured* on cbb00cb with `createEvalSignal` over `{ user: signal({ name, n, tags: [...] }) }`, and
on 0.3.0:

| Expression | Up to 0.2.x | 0.3.0 |
| ---------- | ----------- | ----- |
| `user.name = "Bob"` | writes into `user()` | refused, `kind` `'member'` |
| `user.n++` | writes into `user()` | refused |
| `let u = user; u.name = "Bob"; u.name` | writes into `user()` | refused |
| `[user].map(u => (u.name = "Bob"))[0]` | writes into `user()` | refused |
| `let o = {}; o.a = 1; o.a` | `1` | `1` |
| `let t = 0; for (let i = 0; i < 3; i++) { t += i; } t` | `3` | `3` |
| `user = 1` | refused, `kind` `'key'` | refused, `kind` `'key'` |
| `user.tags.push("x")` | mutates `user().tags` | mutates `user().tags` — [C4](#c4) |

**What the first cut refused that it should not have.** Step 1 was first written recording object
and array literals only. Run through a context applying the rule, nine writes into data the
expression had made itself were refused. Each group was decided on its own:

| Group | Expression | Decision |
| ----- | ---------- | -------- |
| A method's result | `let m = [1, 2].map(v => v * 2); m[0] = 0; m[0]` | **Refused, accepted and documented.** A call can return an existing object as easily as a new one — `[user].find(u => true)` returns the object inside `user()` — and the walk cannot tell them apart, so no call result is created. Spread it into a literal first: `[...xs.map(f)]` |
| | `let f = [3, 1, 2].filter(v => v > 1); f[0] = 9; f[0]` | as above |
| | `let t = [1, 2].slice(); t[0] = 0; t[0]` | as above |
| | `let c = [1].concat([2]); c[0] = 5; c[0]` | as above |
| | `let s = "a,b".split(","); s[0] = "c"; s[0]` | as above |
| A rest value | `let [first, ...rest] = [1, 2, 3]; rest[0] = 9; rest[0]` | **Allowed — recorded.** A rest is a fresh one-level copy, as a spread is |
| | `let { a, ...others } = { a: 1, b: 2 }; others.b = 5; others.b` | as above |
| | `((...xs) => (xs[0] = 7, xs[0]))(1, 2)` | as above |
| An arrow function | `let fn = x => x; fn.tag = 1; fn.tag` | **Allowed — recorded.** A new function on each evaluation of the arrow |

A `new` result stays unrecorded for the call's reason: a constructor can return an existing object.

**The survey of every place the walk creates an object found a tenth: a regex literal**, refused
because acorn builds its `RegExp` once per parse. That was a defect in its own right — every
evaluation of one parsed tree shared the object, so a global regex carried `lastIndex` from one
evaluation into the next — and `eval-core` 0.10.0 fixes it: the literal visitor pushes a copy per
evaluation, and records it. The spec row for it writes `r.tag`, not `r.lastIndex`: `lastIndex` is a
non-configurable own property, and `safeSetProperty` writes through `Object.defineProperty`, which
refuses to redefine one whatever the policy says. That was [A23](#a23), fixed the same day for the
same release; the row now writes `r.lastIndex`.

*Fixed* 2026-10-03: the `eval-core` hook, then the regex fix, then this library's guard, each its
own commit. Specs: `member-write-policy.spec.ts` in
`eval-core` (32); in `eval-signals`, the two known-gap cases in `signal-context.spec.ts` changed
deliberately and the rows above added there through `EvalService` (9) and in `eval-signal.spec.ts`
through the factory (10), with the README's spread-copy block executed (1); in `eval-forms`, one
member-write row per adapter (2). `eval-signals` 140 → 158, `eval-forms` 267 → 269.

**Probes**, each reverted:

| Probe | Against | Failed | Which |
| ----- | ------- | -----: | ----- |
| The signal context does not opt in | `eval-signals` | 11 | every member refusal, both message rows, the `onError` row; the allowed rows, the key rows and the `push` gap stay green |
| It refuses every member write | `eval-signals` | 2 | the two object-literal rows; the loop rows write identifiers only |
| The signal context does not opt in | `eval-forms` | 2 | exactly the two adapter rows |

`eval-core`'s own probes are in the commits that added the hook and the regex fix.

<a id="c2"></a>
## C2 — Detect a write violation at construction rather than at first recompute

**Package** signals · **Kind** decision · **Status** **Retired — decided 2026-10-03**. Was Open

Because the violation is *static* (`count = 5` is illegal on every recompute with every dataset),
it could be found by inspecting the AST for `AssignmentExpression` / `UpdateExpression` nodes at
`createEvalSignal` time and failing there, instead of on the first read. Strictly earlier and
strictly more informative.

It is **not** a replacement for the runtime throw: the `EvalContext.set` override is the
correctness guarantee and covers a context reached by any route, including `createSignalContext`
used standalone with `EvalService`.

Cost: it needs the AST, and § 5 currently admits only `CompilerService.compile`, which returns a
`stateCallback` closed over the AST rather than the AST itself.

Decide with [C1](#c1) — the static-check mechanism is one of C1's three candidates, so deciding
C2 alone forecloses the cheaper half of C1.

*Recorded*: [`signals/phase-3-plan.md` § 8 q5](signals/phase-3-plan.md).

**Decided 2026-10-03, with [C1](#c1): no construction-time check.** The runtime guard is the
guarantee — both halves of it, the `set` override and C1's member guard, live in the context, so
they hold for a context reached by any route — and it fires on the first read. A static pre-check
would add an earlier error at one entry point and nothing a consumer could not already see by
reading the signal once. And it could not decide C1's half at all: whether a member write is
allowed depends on whether the walk created its target, which `let u = user; u.name = 'x'` and
`let u = {}; u.name = 'x'` share an AST shape and differ in.

<a id="c3"></a>
## C3 — Whether `eval-signals` should work around [A4](#a4) locally

**Package** signals · **Kind** decision · **Status** **Retired — decided and fixed 2026-10-01**;
released 2026-10-02 in `eval-signals` 0.2.0, tagged c56f987. Was Open — decision point passed
unrecorded

A containment for [A4](#a4)'s `lookups` divergence exists entirely inside this library: override
`getKey` on the adapter's subclass to fall back to the source, reusing `resolve()`.

It was **not** taken in Phase 3 step 2, for a stated reason: `getKey` also feeds
`EvalReadEvent.key`, which is what step 3's `dependencies` set reports, so changing it there would
silently change step 3's output. § 8 q3 was therefore **reopened and assigned to step 3**, "with
the two consumers on the table together".

**Step 3 never recorded an answer.** [`signals/step-3-summary.md` § 5.3](signals/step-3-summary.md)
carries it forward under "still carried from earlier steps", and all six Phase 4 summaries inherit
that phrasing. There is no settlement in the plan's step 3 section either. The decision point
passed and the question is still open — logged here so it is not inherited a seventh time.

*Recorded*: [`signals/phase-3-plan.md` § 8 q3](signals/phase-3-plan.md).

*Re-measured* 2026-10-01 on master 955f0c9: `createEvalSignal('COUNT + 1', { count }, …)` with
`caseInsensitive` and `trackDependencies` reported `['COUNT']`.

**Decided 2026-10-01: the source's key.** Under `caseInsensitive`, a key a signal context
resolves from its own source is named as the source spells it — in `getKey`, so in read events
and in `SignalContextWriteError.key`, and in the first segment of each `dependencies` path.
[A4](#a4)'s fix, the same day, already stopped the write error naming `'undefined'`; it names
the key *as written*, and this names the source's.

**One premise of the entry was wrong, and it cost a stop.** "`getKey` also feeds
`EvalReadEvent.key`, which is what step 3's `dependencies` set reports" — it does not.
`createDependencyTracker` collects `event.path`, which `emitRead` builds from the source text
(`node.name`, or `readPath(node)` for a member), and `getKey` reaches only `event.key`. With the
override alone in place, measured, the write error and `getKey('COUNT')` said `'count'` and
`dependencies` still said `['COUNT']`. So the fix has two halves:

- **`SignalEvalContext.getKey`**, under `caseInsensitive` only. Whether the source answered is
  asked of `get` itself: the adapter's resolver records the source key it matched (`match()`,
  formerly `resolve()`, now returns the key), and `get` reaches the resolver only when scopes,
  `original` and prior scopes found nothing. Otherwise `eval-core`'s answer stands — a pushed
  scope still shadows the source, and a prior scope or a lookup a caller added answers as on any
  `EvalContext`. `get`'s order is the same in every `eval-core` the peer range admits, so there
  is no version check. The cost is a second `get` per `getKey`, under `caseInsensitive` only.
- **`createEvalSignal`'s `dependencies`**, under `caseInsensitive` only (the factory's `eval`
  options or the context's own): after each recompute, each path's first segment is rewritten to
  the key the identifier read of that name resolved to, from `tracker.reads`. `reads`, the
  identifier read's `key` from `getKey` and its `path` from `node.name` are all present at
  `eval-core` 0.3.0, checked at the tag.

**Top-level segments only**, because they are the keys of the context — the only spelling this
library owns. Later segments are property names inside a consumer's value: their resolved key is on
a member read that a computed member gives no path at all, and respelling them would turn a lookup
by root into a walk of each chain. So `user.NAME` reports `user.NAME`, documented in the README's
`trackDependencies` section and in `EvalSignal.dependencies`.

**`eval-forms`**, measured with a throwaway spec over `createFieldContext` under
`caseInsensitive`: a field-half key reports the source's spelling (`NAME` → `name`), and a
form-half key the key as written (`COUNTRY` → `COUNTRY`), in read events and in `getKey`. The form
half is the resolver of a second `createSignalContext` that `createFieldContext` discards after
taking its `lookups`, so that resolver's match lands on the discarded context, not on the field's.
Not widened, as decided. **No entry filed**: no consumer reads those keys. `/reactive` builds its
signals without `trackDependencies` and its field contexts without options, so its re-exposed
`dependencies` is always empty; `/signals` tracks nothing either, and its rule lookup is not a
signal-context source, so it gets `eval-core`'s answer, the key as written.

*Fixed* 2026-10-01. Specs: in `eval-signal.spec.ts`, five under `trackDependencies` —
`'COUNT + 1'` over `{ count }` → `['count']`; `'USER.name'` → `['user', 'user.name']` (the
tracker records the root read as well, as `'a.b + c'` → three paths always has); `'user.NAME'` →
`['user', 'user.NAME']`; an arrow parameter `count` shadowing the source's `count` → `['items']`;
and without the option `'COUNT + count'` over both spellings → both, unchanged. In
`signal-context.spec.ts`, the write error names `'count'`, and four `getKey` cases: `'COUNT'` →
`'count'`, a pushed scope shadowing the source, another lookup keeping core's answer, and
case-sensitive unchanged. `eval-signals` 131 → 140.

**Probes**, each reverted, against 140:

| Probe | Failed | Which |
| ----- | -----: | ----- |
| A: the rewrite removed | 2 | `'COUNT + 1'`, `'USER.name'`; the write error stays green |
| B: the override removed | 4 | the write error, `getKey('COUNT')`, `'COUNT + 1'`, `'USER.name'` — the rewrite reads the override's answer |
| C: later segments respelled too | 1 | `'user.NAME'` |
| D: dependencies rebuilt from every identifier read | 1 | the arrow parameter |
| E: the source asked directly rather than through `get` | 1 | the pushed scope |
| F: a non-source answer replaced with a lowercased key | 1 | the other lookup |

Every case went red under at least one probe except the case-sensitive pair, which pins
behaviour no plausible break of *this* code moves: without `caseInsensitive` the resolver matches
exactly, so the override's answer equals `eval-core`'s, and over a signal context alone an ungated
rewrite maps every root to itself. The gate is therefore mostly a cost guard. Not wholly: a prior
scope a caller registers with its own `caseInsensitive` corrects its namespace in `getKey` whatever
the walk's options, and only the gate keeps a case-sensitive signal's `dependencies` from
respelling that root. No case covers that combination.

<a id="c4"></a>
## C4 — A mutating method call escapes the member-write policy

**Package** signals · **Kind** accepted, then fix · **Status** **Retired — fixed 2026-10-04**;
released 2026-10-07 in `eval-core` 0.11.0, `eval-signals` 0.4.0 and `eval-forms` 0.4.0, tagged
776885a: `eval-core` asks the policy before a built-in method writes, and `eval-signals` refuses one with `kind`
`'method'`; `eval-forms` by consequence. Was Open, documented

*Fixed* 2026-10-04, in two packages, and opt-in in the first.

- **`eval-core`.** The call visitor asks `EvalContext.checkMemberWrite` before calling a
  function that is, by identity, a built-in that writes into an object it is handed: `Array`'s
  `copyWithin`, `fill`, `pop`, `push`, `reverse`, `shift`, `sort`, `splice` and `unshift`;
  `%TypedArray%`'s `copyWithin`, `fill`, `reverse`, `set` and `sort`; `Map`'s `set`, `delete`
  and `clear`; `Set`'s `add`, `delete` and `clear`; `WeakMap`'s `set` and `delete`; `WeakSet`'s
  `add` and `delete`; every `Date.prototype` setter, sixteen in V8 with Annex B's `setYear`; and
  `Object`'s `assign`, `defineProperty`, `defineProperties`, `setPrototypeOf`, `freeze`, `seal`
  and `preventExtensions`. The target is the receiver the call is made with, the context itself
  for a bare call, or the first argument for `Object`'s. `createdByEvaluation` comes from
  [C1](#c1)'s record, so `let a = []; a.push(1)` and `[...user.tags].push(1)` still work. `key`
  is undefined, and `EvalMemberWrite` gains an optional `method`, `'Array.prototype.push'`. Both
  branches of the visitor ask, member call and bare call. A context with no policy pays one field
  read per call, as for a member write. The table and `consultMethodWrite` are in
  `member-write-policy.ts`.
- **`eval-signals`.** `SignalContextWriteError.kind` gains `'method'`, with `key` naming the
  method as `eval-core` does, and a message that names it and what to use instead: `toSorted`,
  `toReversed`, `toSpliced`, `with`, or a spread into a literal, and nothing for a `Date`, a
  `WeakMap` or a `WeakSet`, which have no copy to make.
- **`eval-forms`** changes no code. One case per adapter, in `field-schema.spec.ts` and
  `rules.spec.ts`, and the README's "So does a write into the form's data" gains the method.

**Object and Reflect, measured** before either was added. `Object`, `Reflect`, `globalThis`,
`window`, `self` and `global` as identifiers all evaluate to `undefined`, and every member route to
a `constructor` is refused by the prototype-pollution guard. **But the bare identifier
`constructor` evaluates to `Object`**, inherited by the context's own `original`, and so does
`this.constructor`. So `Object` is reachable, and its seven first-argument mutators are in the
table. Through a signal context, `constructor.assign(user, { x: 1 })` wrote into `user()` before
the fix and is refused after it. How `constructor` resolves at all is new, and a security defect
in its own right: [B6](#b6). *(Since B6's fix, 2026-10-05, neither `constructor` nor
`this.constructor` resolves, so `Object`'s seven are matched only when a context supplies
`Object`. The CHANGELOGs and READMEs say so.)* **Reflect was not reached.** It is not a property of
`Object`, and no other route found it, so its mutators are not in the table. A caller who puts
`Reflect` into a context reaches them, and they are not asked about.

**Bounds**, recorded and not closed:

- **A regex the caller supplied keeps its `lastIndex` behaviour.** Measured on Node 26 with
  `lastIndex` 1: with a global or sticky regex, `test` and `exec` advance it to 2; `match`,
  `replace` and `replaceAll` with a global one reset it to 0, and a sticky `replace` advances it;
  `search`, `split` and `matchAll` leave it at 1. Refusing `test` and `exec` would break
  `pattern.test(value)`, the commonest rule there is. A spec pins `test`'s case as not asked about.
- **A method the caller wrote is the caller's own code**, and is not asked about, whatever it is
  called. A spec pins a caller's own `push`.
- **A call's result counts as given**, as under C1: `a.slice().push(4)` is refused.
- **A built-in reached through `call`, `apply` or `bind` is not asked about.**
  `[].push.call(user.tags, "x")` still writes into `user()`, because the function the visitor
  calls is `call`. Measured after the fix, and recorded as [C5](#c5) rather than
  folded in here. *(Closed since, 2026-10-05: [C5](#c5)'s fix asks about the method they run.)*
- **A built-in from another realm is not recognised.** An array made in an iframe holds that
  realm's `push`, which is not the function in the table. Read, not measured.
- **`evaluateCall`** in `call-expression.ts` calls functions without asking. It has no caller in
  the repository, and was left alone.

*Verified* by four probes, each run against all three projects' whole suites and read case by case,
then reverted. The suites before the probes: `eval-core` 1357, `eval-signals` 185, `eval-forms`
343, none red.

| Probe | `eval-core` | `eval-signals` | `eval-forms` |
| ----- | ----------- | -------------- | ------------ |
| Drop the check: both calls in the visitor removed | **57** red: all 47 refusal rows, the 6 allowed rows (never asked), and the bare-call, call-result, arrow-body and scope-pop cases. The five that assert "not asked" stay green | **12** red: every method refusal, message and `onError` row; the 3 allowed rows stay green | **2** red: both new cases |
| Match by name: the call site's spelling looked up in the table's short names | **13** red. The caller's own `push` is refused. `let p = a.push; p(4)` is not asked about. 11 refusal rows are refused, write nothing, and report the wrong method, since a short name shared by several owners (`set`, `delete`, `clear`, `add`, and `t.*` against `Array`'s) picks the first | **0** | **0** |
| Every receiver created | **51** red: all 47 refusal rows, and the bare-call, call-result, arrow-body and scope-pop cases. All 6 allowed rows green | **12** red, the same rows as the first probe | **2** red |
| No receiver created, the opposite direction | **6** red: exactly the 6 allowed rows | **3** red: exactly the 3 allowed rows | **0**: neither case allows anything |

The name probe goes red in `eval-core` only. The two downstream packages call real built-ins by
their own names, where name and identity agree, so the identity property is pinned by two
`eval-core` rows, the caller's own `push` and the bare call.

**The entry as it stood:**

[C1](#c1)'s fix refuses a member write whose target the expression did not
create, and it is asked about every write the two write visitors make. A method that mutates its
receiver writes from native code instead: the call visitor calls it, and no write visitor runs. So
`user.tags.push("x")` over `{ user: signal({ tags: ['a'] }) }` returns `2` and leaves `user().tags`
as `['a', 'x']`, mutated from inside a `computed()` — and so do `splice`, `sort`, `reverse`,
`fill`, `Map#set`, `Set#add` and their kin. Pinned as current behaviour in `signal-context.spec.ts`
and `eval-signal.spec.ts`, and a paragraph in the package README's "Writes are not supported".

Closing it would need the call visitor to know which methods mutate their receiver — a list per
built-in type, which the call sandbox does not keep — or the value frozen or wrapped before the
call, which is C1's rejected second mechanism. Kept here because "accepted and documented" is a
state a later phase may want to revisit, not a closed question.

*Recorded*: C1's decision, 2026-10-03.

<a id="c5"></a>
## C5 — A built-in mutator reached through `call`, `apply` or `bind` escapes C4's check

**Package** signals, mechanism in core · **Kind** fix · **Status** **Retired — fixed 2026-10-05**;
released 2026-10-07 in `eval-core` 0.11.0, with `eval-signals` 0.4.0 and `eval-forms` 0.4.0 by
consequence, tagged 776885a

*Fixed* 2026-10-05, in `eval-core`'s `consultMethodWrite` (`member-write-policy.ts`), which the call
visitor already asks before every call when the context has a policy. When the function about to
be called is `Function.prototype.call`, `apply` or `bind`, it asks about the function they run
instead, as a direct call of it: the receiver is the `this` argument they pass, and the arguments
are the rest, or `apply`'s second argument read as an array-like. So the table's own rule,
receiver or first argument, picks the target, and `Object.assign.call(null, o, p)` asks about `o`.
The question recurses, so `call.call`, `call.apply`, `bind.call` and `call.bind` are followed to
the method they reach. `bind` is asked at bind time, about the bound `this` and bound arguments,
since the bound function is new and no table could recognise it when it is called: binding a
built-in to an object the walk did not create is refused before the bound function exists. The
table and the question are C4's, unchanged. A context with no policy never reaches this code.

*Verified*: `member-write-policy.methods.spec.ts` gains 15 cases. A given array is refused, with
nothing written and one write asked about, through `call`, `apply`, `bind`, and `bind` then a
call. A copy is allowed through each of the three, asked about once as created. Four nested
forms are followed to `Array.prototype.push`. `Object.assign` through each of the three is asked
about its first argument. A non-mutating built-in, and the caller's own `push`, through them are
not asked about. `signal-context.spec.ts` gains 7: `SignalContextWriteError` with `kind`
`'method'` and `user()` unchanged through `call`, `apply`, `bind` and `call.call`, and a copy
allowed through each of the three. Probes, each against all three projects' whole suites, read
case by case, then reverted:

| Probe | `eval-core` | `eval-signals` | `eval-forms` |
| ----- | ----------- | -------------- | ------------ |
| Drop the `call` branch | **7**: the `call` refusal, copy and `Object.assign` rows, and the four nested rows, each of which has a `call` hop | **2**: `call` and `call.call` | **0** |
| Drop the `apply` branch | **4**: the `apply` refusal, copy and `Object.assign` rows, and `call` through `apply` | **1**: `apply` | **0** |
| Drop the `bind` branch | **6**: both `bind` refusal rows, the copy and `Object.assign` rows, `bind` through `call` and `call`, bound | **1**: `bind` | **0** |

The `eval-signals` copy rows stay green under every probe, and are not meant to go red: a signal
context cannot show whether it was asked, only what it refused, so they guard against
over-refusal. Whether a copy was asked about is pinned in `eval-core`, whose policy records every
question.

**The entry as it stood:**

[C4](#c4)'s fix recognises a built-in that writes by its identity, at the call
that invokes it. Through `Function.prototype.call`, `apply` or `bind`, the function the call
visitor invokes is `call`, `apply` or a new bound function, none of which is in the table, so the
policy is never asked. Measured after the fix, over
`createSignalContext({ user: signal({ name: 'Ada', tags: ['a'] }) })`:

| Expression | Result |
| ---------- | ------ |
| `user.tags.push("x")` | refused, `kind` `'method'` |
| `let p = user.tags.push; p("x")` | refused, `kind` `'method'`: a bare call asks about the context as receiver |
| `[].push.call(user.tags, "x")` | `2`, and `user().tags` is `['a', 'x']` |
| `[].push.apply(user.tags, ["x"])` | the same |
| `[].push.bind(user.tags)("x")` | the same |
| `[].push.call.call([].push, user.tags, "x")` | the same |

`[].push` is reachable from any expression: a literal's methods are ordinary reads. So is
`call`, off any function.

**What a fix would do**, sketched and not designed. When the function is
`Function.prototype.call` or `apply` and its receiver is a function, ask about that function, with
`args[0]` as its receiver and the rest as its arguments, repeatedly for `call.call`. For `bind`,
ask when a built-in in the table is bound, with `args[0]` as the target, since the bound
function's identity is new; or refuse that bind outright. The table and the question are C4's.
The work is in `call-expression.ts`.

Documented meanwhile in the `eval-signals` README's "Writes are not supported" and the
`eval-forms` README's error-policy section.

*Recorded*: C4's fix, 2026-10-04, from a probe run after it.

<a id="c6"></a>
## C6 — The README's `resource` composition does not compile at Angular 19, inside the peer range

**Package** signals · **Kind** docs · **Status** **Retired — fixed 2026-10-09**, docs and tests
only, by the Phase 5 plan's step 4; ships in the `eval-signals` 0.5.0 README

*Fixed* 2026-10-09. The README's "Async expressions" section, rewritten by
[Phase 5](signals/phase-5-plan.md)'s step 4, gives the composition in both spellings under "The
sync path still carries the promise": `params` from Angular 20, and `request` at 19, the loader's
parameter named to match in each.

*Verified*: `readme-examples.spec.ts` now executes the `params` block — the signal carries the
promise, the resource loads it, and it reloads when `id` changes. With the read moved into
`loader`, that case fails on the reload and no other case does, so it carries the prose's "put the
read in `params`". The `request` block cannot compile at the workspace's Angular 22 and is not
executed; the spec's coverage list says so, and that the spelling is read from 19.2.25's published
typings — this entry's evidence below — rather than from the plan's § 8 q1 matrix, which ran the
async signal's own specs and not this block. **The old exclusion is how this entry went unseen**:
the spec left the whole composition out as "Angular's API rather than this library's", so neither
spelling ever ran.

**The entry as it stood:**

The "Async expressions" section shows `resource({ params: () => user() as Promise<User>, loader:
({ params }) => params })` (`modules/eval-signals/README.md:284-290`). At `@angular/core` 19.x the
option and the loader's parameter are named `request`; `params` arrives in 20.0.0. The package's peer
range is `@angular/core >=19.0.0`, and the README presents the composition as working "at your own
Angular floor" — at 19 it does not compile. `readme-examples.spec.ts` deliberately does not execute
it (its header, `:68-72`), and the workspace runs 22, so nothing here could have caught it.

**Fix**: give both spellings. Phase 5's step 4 rewrites the section and does
([`signals/phase-5-plan.md`](signals/phase-5-plan.md) § 4).

*Recorded*: this entry; that plan's § 1.2 finding 6. Opened 2026-10-07 by the Phase 5 plan.
*Verified*: read 2026-10-07 from `ResourceLoaderParams` and `BaseResourceOptions` in the published
`.d.ts` of `@angular/core` 19.2.25 and 20.0.0, unpacked outside the repository.

<a id="c7"></a>
## C7 — Phase 3's scope-containment case discriminates only through its depth assertion

**Package** signals · **Kind** test gap · **Status** **Retired — fixed 2026-10-10**, test only;
ships in no package. Was Open

*Fixed* 2026-10-10. The case's `strand` pushes `{ x: 'stranded' }` twice, as Phase 5's criterion-10
fixture does. `program.ts`'s `finally` pops the second, so the first survives the walk and shadows
`x`. The comment that said the end-to-end read gives `'stranded'` without the guard is now true, and
it says why: one push leaves only the `Program`'s empty scope behind. The depth expectation stays
1. The guard restores to the caller's mark, the same however many scopes a recompute strands;
without the guard the depth is 3 (P1 below).

*Verified*: four probes on the working tree, all reverted, `eval-signal.ts` matching HEAD afterwards.
P2 is the one this entry is about: the guard loop in `eval-signal.ts` disabled and the case's two
direct assertions removed, **1 failed of 421**, this case, at the end-to-end
`expect(plain()).toEqual('from source')`, received `"stranded"`. The same with the single push put
back: 421 passed, which is this entry's measurement reproduced. P1, the guard disabled with the
assertions present: 1 failed, this case, at `expect(context.scopes.length).toEqual(1)`, received 3.
P3, the guard popping to the bottom of the stack rather than to the mark: 1 failed, this case, the
same assertion, received 0. No other case went red in any probe. With all of it reverted, the suite
is green at 421, the count it had before.

**The entry as it stood:**

`eval-signal.memory.spec.ts`'s "should contain a scope stranded through the published push to the
recompute that made it" strands a scope through a source function that pushes one and does not pop
it, then asserts two things: the context's scope depth after the recompute, and, end to end, that a
later recompute of `x` reads the source rather than `'stranded'`. Only the first discriminates.
Measured by the reviewer: with the guard loop in `eval-signal.ts` disabled and the depth assertions
removed, the end-to-end read still passes.

The mechanism is the one [`signals/phase-5-plan.md`](signals/phase-5-plan.md) § 3.5 records for its
own criterion 10. The walk's own `Program` scope is on the stack when the source function runs, and
`program.ts`'s `finally` pops whatever is on top — so it pops the single stranded scope, and what is
left behind is the `Program`'s empty scope, which shadows nothing. The case's comment, "without the
guard this reads `'stranded'`" (`:321`), is false.

**Fix**: push twice, as Phase 5's criterion 10 fixture does (`eval-signal-async.spec.ts`, "the
scope-depth restore"), and correct the comment. Test only; it ships in no package.

*Recorded*: this entry. Opened 2026-10-08 by Phase 5 step 2.
*Verified*: measured 2026-10-08 by Phase 5 step 2's reviewer — the guard loop disabled and the depth
assertions removed, the case still green. The mechanism measured the same day by that step: with one
push, its own criterion 10 case stayed green against a restore moved to settlement, and a probe
showed the depth back at 1, the `Program`'s scope, when the run returned.

---

# D. `eval-forms`

<a id="d1"></a>
## D1 — The throwing-subscriber premise is false in both halves

**Package** forms · **Kind** fix + decision · **Status** **Retired — decided and fixed
2026-10-03**; released 2026-10-04 in `eval-forms` 0.3.0, tagged 0c3299e. Was Open, Premise retired

**The premise.** Four places in `eval-forms` state that a throw inside the `group.events`
subscriber "unsubscribes it and silently ends all diffing for the life of the form".

**It is false in both halves**, measured against this repo's `rxjs@7.8.2` with the same pipeline
shape `createControlSource` uses — a `Subject` exposed through `asObservable()`, piped through
`takeUntil`, with a function next-handler:

```
next(1) returned normally to the caller
closed after 1st throw: false | handler calls: 1 | observers: 1
closed after 2nd throw: false | handler calls: 2 | observers: 1
ASYNC UNHANDLED: boom  (x2)
```

RxJS 7's `ConsumerObserver` catches the handler's throw and re-reports it through
`reportUnhandledError`, **asynchronously**. The subscription stays open, and later emissions are
still delivered. `reportUnhandledError` (rxjs 7.8.2) schedules a timer whose callback calls
`config.onUnhandledError` when one is set and otherwise rethrows the error, where the host's
global error handling receives it. *(Corrected 2026-10-03: this sentence used to say that in an
Angular application the error reaches the unhandled-error path, which nothing here cited.)* So the
failure is *loud and non-fatal*, not *silent and terminal* — the opposite of the premise on both
axes.

**The four sites**, all stating it as established fact, all verified still present 2026-09-06:

- [`control-source.ts:165` at `ef5ac2b`](https://github.com/Zvenigora/ng-eval/blob/ef5ac2b4be987577a868baf2cd48739d5d55a1be/modules/eval-forms/reactive/src/lib/control-source.ts#L165)
  — the own-property read in `sync`.
- [`field-schema.ts:199`](../modules/eval-forms/reactive/src/lib/field-schema.ts#L199) —
  `validate`'s group loop.
- [`control-source.spec.ts:409`](../modules/eval-forms/reactive/src/lib/control-source.spec.ts#L409)
  — the prototype-name removal case. This comment **already measured something that does not fit
  it**: it goes on to record that "the throw lands in that key's own subscriber and not back in
  `sync`, so the diff loop itself survives". The contradiction was sitting in one comment and was
  not read as one.
- [`forms/phase-4-plan.md:1438`](forms/phase-4-plan.md) — and it cites "§ 3.5.5" as the source,
  which does **not** contain the claim. The citation is what made it look settled.

**This is not a comment fix.** The premise is load-bearing for a shipped design decision:
enforcement is construction-time only, and `validate` is not re-run for a control added later,
*because* throwing from the diff was held to be unavailable. If a throw there is merely reported
and diffing continues, that argument no longer decides the question, and the alternatives reopen —
reject a late `addControl` from the diff, surface it through a channel the consumer can observe,
or keep the current behaviour on a different and stated ground (a throw cannot un-add the control,
and it fires far from the call that caused it, which may well still be decisive).

Scope: correct the four sites; decide the question again on the real behaviour and record which
ground it now rests on; and add a spec that pins what actually happens when the diff throws, since
none exists — the case above pins the *symptom* the guard prevents, not the subscriber's fate.
Behavioural if the decision changes, documentation-only if it does not.

**Pinned first, on the real mirror, 2026-10-03.** A throw forced out of `createControlSource`'s
own `sync` — a record the consumer had made non-extensible, so `open`'s `defineProperty` throws
for any new key — measured: `addControl` returned normally; nothing was reported synchronously;
after a macrotask `config.onUnhandledError` had received **two** errors, one per `group.events`
emission that one `addControl` fires (value, then status); the subscription stayed open, one
observer; a later `removeControl` was still diffed; and every later emission reported the error
again — 4, then 6. That case is now a spec, and it runs on a path any version of the refusal below
leaves throwing.

**Decided 2026-10-03: reject a late prototype-named control from the diff, and report it once.**
The ground the old decision stood on is gone, and the two that might have replaced it do not
decide it either. "A throw cannot un-add the control" is true and does not matter: the refusal is
*not mirroring* it, which the diff can do, and no expression could have read it anyway. "It fires
far from the call" is true of the out-of-band report and is the price of a diff in a subscriber;
it is still loud, it names the control, and it is the only diagnostic there was ever going to be
for this misuse — before, there was none.

So `sync`, for a control it has not mirrored whose name is off `Object.prototype`: does not open
it; finishes the rest of the emission — every replacement, removal and other addition; then throws
`bindFieldProperties`' construction-time message, shared now from one module-private helper,
naming each such control, each name once. A name leaves the reported set when its control leaves
the group, so a later re-add is reported afresh. The *class* half of `validate` — a nested group
or `FormArray` — was left construction-time only by this decision, and extended the same day;
see below.

**The four sites**, corrected to the measured behaviour: `control-source.ts`'s `sync` comment now
says a bare read's throw lands in that key's own subscriber, and documents the refusal;
`field-schema.ts`'s "Construction-time only" comment is rewritten for what runs once and what
`sync` now does; `control-source.spec.ts`'s removal case no longer says the subscriber
unsubscribes; and `forms/phase-4-plan.md` carries a dated correction under the original sentence,
which is left standing as the design record it is. The README sentence the field-schema comment
pointed to, under "It is validated when you bind", is rewritten too.

*Fixed* 2026-10-03. Specs, `control-source.spec.ts` (4): the pin above; `addControl('constructor', …)`
returns normally and `onUnhandledError` receives exactly one error, with the construction-time
message; the control is not mirrored while one added in the **same emission** is — both added
with `emitEvent: false`, then `markAsTouched()` for exactly one emission, because `addControl`
fires two and a `sync` that gave up mid-loop mirrored the second control on the second one
anyway; and later emissions still diff without the name being reported again. `afterEach` settles
a macrotask before restoring the handler, so a report from a case that failed early lands in that
case and not the next. `eval-forms` 280 → 284.

**Probes**, each reverted, against the whole `eval-forms` suite, on the final spec:

| Probe | Failed | Which |
| ----- | -----: | ----- |
| The refusal dropped — not mirrored, never thrown | 3 | the three refusal rows; the pin stays green |
| The name mirrored anyway, still reported | 1 | the "not mirrored" row |
| A throw at the refused name, before the loop finishes | 1 | the same-emission row — green with a two-event `addControl` fixture, which is why the row uses `markAsTouched` |
| Reported names not remembered | 2 | "report once" (two emissions, two reports) and "not reported again" |

**Extended 2026-10-03, for the same release: a nested `FormGroup` or `FormArray` added later is
refused on the same path**, with construction's `Control '…' is not a FormControl …` message —
not mirrored, reported once, thrown after the rest of the emission. The two messages and their
predicates now live together in a module-private `control-refusals.ts`; a late control is checked
in construction's order, the name first. A key that already had a channel was not re-checked at
first, so `setControl` replacing a mirrored control with a group still re-pointed it; that was
closed the same day, below. Lifting flat-only is still [E2](#e2)'s. Specs (6): the
report-once, same-emission and later-emissions rows, for a late `FormGroup` and a late
`FormArray`; `eval-forms` 292 → 298. Probes, each reverted: the class check dropped, 6 failed —
all six rows, the prototype-name rows green; a late group mirrored anyway, still reported, 2 —
the two "not mirrored" rows; a late group reported on every emission, 4 — "report once" and "not
again" for each, the single-emission rows green.

**And swapped in, 2026-10-03, for the same release: a nested `FormGroup` or `FormArray` that
`setControl` swaps in for a mirrored control is refused on the same path.** `sync`'s replaced
branch used to re-point the channel at whatever arrived, so the key went on being mirrored as
the group's aggregate value. Now a replacement that is not a `FormControl` closes the key, as a
removal does, and the loop over unmirrored controls then refuses it exactly as an added one —
construction's `is not a FormControl` message, reported once, thrown after the rest of the
emission. A `FormControl` swapped back later is mirrored again, and since mirroring a name now
also takes it out of the reported set, a group swapped in after that is reported afresh: kept in
the set, it would have been refused with nothing reported. Specs (10), for a `FormGroup` and a
`FormArray` each: `setControl` returns and the refusal is reported once; the key stops being
mirrored while a second `setControl` and an `addControl` in the **same emission** are applied —
`country`, the swapped key, is the first the diff visits; later emissions diff without a second
report; a `FormControl` swapped back is mirrored again, behind a setup guard that the key had
stopped; and a second swap after that is reported afresh. `eval-forms` 298 → 308. Probes, each
reverted:

| Probe | Failed | Which |
| ----- | -----: | ----- |
| The check dropped — the replaced branch re-points whatever arrives | 10 | all ten rows |
| The key kept mirrored, still reported once | 4 | the two "stops being mirrored" rows, and the two swap-back rows at their setup guard |
| A swapped-in refusal reported on every emission | 6 | "report once" (`setControl` fires two emissions), "not again" and "afresh" for each; the single-emission and swap-back rows green |
| A refused name never mirrored again while it stays in the group | 4 | the swap-back and "afresh" rows for each |
| Mirroring a name not taking it out of the reported set | 2 | the two "afresh" rows |

The prototype-name and late-addition rows stayed green under every one.

<a id="d2"></a>
## D2 — Should `/reactive` reject prototype-shadowed identifiers in expressions too?

**Package** forms · **Kind** decision, **breaking** · **Status** **Retired — decided and fixed
2026-10-03**; released 2026-10-04 in `eval-forms` 0.3.0, tagged 0c3299e. Was Open

**The asymmetry, as it now ships.** `@zvenigora/ng-eval-forms/signals` walks every expression at
registration and throws on any `Identifier` whose name is an own property of `Object.prototype` —
`constructor`, `toString`, `valueOf`, `hasOwnProperty` and the other eight. `/reactive` does not:
its two **prototype-name** checks (`reactive/src/lib/field-schema.ts:172-178` over the schema's
field names, `:214-220` over the group's controls) inspect **names**, never expressions — and
neither do the other two construction-time rejections that entry point makes. So
`{ name: 'city', visible: 'constructor' }` throws under `/signals` and, under `/reactive`, binds
cleanly and renders a field that has no data — because the identifier resolves off
`Object.prototype`, a function is truthy, and truthy means visible.

One authored rule string, two behaviours, and the silent one is the unsafe one. Shipped knowingly
because the alternative was leaving both entry points silently wrong.

**Why it is not a bug fix.** `/reactive` is released and an expression that registers today would
start throwing. That needs three things a docs step cannot supply: a phase, a major-version
decision, and a migration note for a consumer whose form genuinely has a field named
`constructor`.

**What a phase would have to settle:**

- **Where the check runs.** `/signals` guards between `parse` and `compile` inside its own
  registrar. `/reactive` compiles inside `bindFieldProperties`, so the natural site is there —
  a fifth construction-time rejection beside the four the README documents.
- **Whether the residual is acceptable at both.** A *member* expression — `user.constructor` — is
  `eval-core`'s prototype-pollution guard and not this check's business at either entry point, and
  [B1](#b1)'s carve-out applies (narrowed in `eval-core` 0.9.0). A check that
  rejects the bare identifier and passes the member access is the same shape at both, and is
  worth stating rather than discovering. **The answer here has to be the same sentence at both
  entry points**, which is what ties this entry to [B1](#b1).
- **Whether the deliberate over-rejection ports.** `/signals` rejects a name an expression *binds*
  itself — `'[1].map(valueOf => valueOf)'` throws — because a scope-aware guard would be a second
  copy of `eval-core`'s frame logic. The same reasoning applies unchanged at `/reactive`, but it
  is a false positive that a released entry point would be *acquiring* rather than shipping with.
- **The migration note.** The fix for a real `constructor` field is renaming the model key, which
  a consumer may not control if the schema arrives from a server. Whether that is a rename, an
  escape hatch, or an accepted break is the substance of the decision.

Scope if taken: the guard is already written and module-private to `/signals`
(`signals/src/lib/guard-identifiers.ts`), so the mechanism is a **move** rather than a design. The
work is the version decision, the migration note, and the `acorn-walk` peer already being
declared.

*Recorded*: [`forms/phase-6-plan.md` § 3.8 and § 3.8.1](forms/phase-6-plan.md);
[`forms/phase-6-step-6-summary.md` § 4.4](forms/phase-6-step-6-summary.md).

**Numbering note.** The roadmap entry this replaces called this "a Phase 8 question", while
`eval-forms`' README and `CHANGELOG.md` both say only "a later major". No Phase 7 or Phase 8
section exists in `ROADMAP.md` — see [E1](#e1). The consumer-facing wording is deliberately
vaguer; this file is the single source for the commitment.

**Decided 2026-10-03: `/reactive` refuses it too, in `eval-forms` 0.3.0.** Each of the three
things the entry said a docs step could not supply, answered:

- **The phase** was not needed. The mechanism was a move, as the entry said: `guardIdentifiers`
  moved to the core entry point, beside `applyErrorPolicy` and exported the same way, and
  `/reactive`'s `validate` calls it over every `visible` and `text` expression in the pass that
  checks field and control names. Same predicate, same message. A rule that does not parse is
  left to `createEvalSignal`, which throws it as before — after the mirror is built — so the
  binding's release-on-failure path keeps the rule that reaches it.
- **The version.** `eval-forms` 0.3.0 is already a breaking minor, for C1, and pre-1.0 a minor is
  where this package breaks.
- **The migration note** is that no refused expression ever produced a value from the form's
  data, and the entry's own objection is what shows it for one of the two kinds. An expression
  that *reads* such a name: a consumer "whose form genuinely has a field named `constructor`"
  could never build that form — `/reactive` already refused a field named off `Object.prototype`
  (`field-schema.ts:172`) and a control named off it (`:214`) — so the identifier only ever read
  the prototype's function. A control added *after* construction is [D1](#d1)'s case: even before
  D1's fix the name resolved off `original` ahead of the mirror, and since that fix, in the same
  release, it is not mirrored at all. An expression that *binds* such a name itself — an arrow
  parameter or a `let` — is the other kind, and this note first missed it; see the correction
  below. What changes for both is that the schema fails at bind time instead of rendering.

The two bounds are now the same sentence at both entry points, as the entry required: a member
expression is `eval-core`'s guard's business, and a name the expression binds itself is refused.

**Corrected 2026-10-03, for the same release, measured at b941b80** (before this fix): every
`/reactive` rule binding one of the twelve names — `[1].some(valueOf => valueOf)`,
`let toString = 'x'; toString`, and so on for all twelve, as an arrow parameter and as a `let` —
*bound* at `bindFieldProperties` and threw on every evaluation, `Access to dangerous property
"valueOf" is blocked for security reasons`: `eval-core` refuses to bind those names. The default
`onError` rendered that as a blank (`visible()` false, `text()` `""`); with `onError: 'throw'` the
error surfaced. A plain `[1].some(v => v)` evaluated to `true`. So the refused expressions that
bind a name never worked either, and "no form that worked loses anything" holds for them too — for
that reason, not the one first written. The same measurement retires the premise of the entry's
third bullet above: refusing a name the expression binds itself is not an over-rejection, since the
binding would not have resolved; `/signals`' README and `guardIdentifiers`' JSDoc said it would,
and are corrected. `[1].map(valueOf => 1)` still registered at both entry points when this was
written — the binding was never visited — and threw that error on every evaluation; it has been
refused since, below.

*Fixed* 2026-10-03. Specs, in `field-schema.spec.ts` (11): `constructor` refused under `visible`
and under `text`; the message names the expression and the identifier; `__lookupGetter__`, one of
the five names the illustrative seven omit; a name the expression binds itself; `CONSTRUCTOR`,
`country.constructor` and `[1].map(valueOf => 1)` accepted; the refusal comes before any
subscription; and the migration claim, by construction — a field named `constructor` and a control
named `constructor` are both refused by their *name* check, which runs first. The README case
pairing the two entry points, `signals/src/lib/readme-examples.spec.ts`, pinned the asymmetry —
`/reactive`'s `visible()` was `true` — and was changed deliberately, agreed before the change, to
assert that both throw. `eval-forms` 269 → 280.

**Probes**, each reverted, against the whole `eval-forms` suite:

| Probe | Failed | Which |
| ----- | -----: | ----- |
| The call in `validate` removed | 7 | the six new refusal rows and the README pair; the accepted rows and the two migration rows (name checks) stay green |
| The seven names hard-coded in place of the predicate | 2 | the "seven omit" row at each entry point: `__lookupGetter__` under `/reactive`, `__defineGetter__` under `/signals` |

**Extended 2026-10-03, for the same release: the guard checks binding names too.** `acorn-walk`
hands a binding to a visitor as a `VariablePattern`, never as an `Identifier` — `base.Pattern`
re-dispatches a bare name under that type for a parameter, a declarator, a destructured name and
an assignment target — and `guardIdentifiers` registered only `Identifier`. So a name bound and
never read was never seen: measured at f05ced9, before the change, `[1].map(valueOf => 1)`,
`let toString = 1; 2` and `(({ valueOf }) => 1)({})` each registered under `/signals` and bound
under `/reactive`, and each threw `Access to dangerous property` on evaluation. The walk now
registers the same predicate and message under `VariablePattern`, so the bound above — "a name
the expression binds itself is refused" — holds as written, read or not, at both entry points.
An assignment to such a name, `toString = 1`, registered and bound at both and threw
`SignalContextWriteError` (`kind` `'key'`, the read-only-key check) on evaluation; it now throws
the guard's `Error` at registration or bind time instead. *(Corrected 2026-10-03: this sentence
first said the assignment was already refused, from a harness that ran registration and the first
read in one `try`. Measured apart, at 97c986f and at cfe9d42, through both entry points, the
refusal was at evaluation.)* A destructuring *key*,
`({ valueOf: v }) => …`, is still not seen: it is not a binding.

Specs (6 new, and 3 changed): the three expressions above refused, naming the identifier, in
`guard-identifiers.spec.ts` and in `field-schema.spec.ts`. The accepted row `[1].map(valueOf =>
1)` at each of those two is removed, and `readme-examples.spec.ts`'s pair, which asserted that it
registered while `[1].map(valueOf => valueOf)` did not, now asserts that both throw — all three
encoded the gap, and were changed as the fix's brief directed. `eval-forms` 308 → 312. Probes,
each reverted, against the whole `eval-forms` suite:

| Probe | Failed | Which |
| ----- | -----: | ----- |
| The `VariablePattern` visitor dropped | 7 | the six new rows and the README pair, whose second half now asserts the refusal |
| The `VariablePattern` visitor refusing every binding, predicate ignored | 8 | existing rows that bind or assign an ordinary name — seven write-violation rows across both entry points, and `/reactive`'s per-field context row, whose arrow binds `country`; the new rows stay green |

<a id="d3"></a>
## D3 — Per-registration `caseInsensitive` reaches one of three levers

**Package** forms · **Kind** decision · **Status** **Retired — decided and fixed 2026-10-03**;
released 2026-10-04 in `eval-forms` 0.3.1, tagged 3d56994. Was Open, Covered. A registration's `caseInsensitive`
now reaches all three levers

**Decided: key the memo on the key and `caseInsensitive` together**, the second of the two shapes
the entry weighed. The first, moving `caseInsensitive` onto `createExpressionRules`' own signature,
would have removed the per-registration value rather than honoured it, and changed the shape of a
published option type.

*Fixed* 2026-10-03: `createModelSource`'s memo is two maps, one per casing rule.
`createRuleContext` takes the registration's resolved `eval` and builds the context under it, and
the context's lookup reads the memo under the same rule. The registrar passes it. So "registration
wins, per key" is now exact for both keys of `ExpressionRuleOptions`:

| Place | Built from | Reached by a per-registration `eval.caseInsensitive`? |
| ----- | ---------- | ---------------------------------------------------- |
| the walk's options, `evaluateRule`'s third argument | the resolved per-rule options | yes, as before |
| the rule's context, `createFieldContext({}, {}, options)` | the resolved per-rule options | **yes**; was the factory's |
| the factory's memo, `readProperty` | the casing rule the rule's context reads it under | **yes**: one entry per key per casing rule |

There is still one memo per factory, so § 3.6 of the [Phase 6 plan](forms/phase-6-plan.md) stands
with one amendment: its "one `computed` per key per factory" is now one per key **and casing rule**
per factory. That is two at most, and only for a key that registrations read under different
settings. `rules.model-source-count.spec.ts`, which counts the memo, is unchanged and green.

**The Covered spec flipped, as this entry said a fix would make it.** `rules.spec.ts`'
characterisation case now reads `'US/HQ'` where it read `'undefined/HQ'`, under a new title. The
README section that documented the gap is rewritten: "`caseInsensitive` is in practice a *factory*
option" is now "`caseInsensitive` per registration". Its block prints `'USHQ'`, and the case in
`signals/src/lib/readme-examples.spec.ts` that executes the block is renamed and flipped with it.
`ExpressionRuleOptions.eval`'s JSDoc, which ships in the `.d.ts`, is rewritten too. No exported
symbol changes shape: `ModelSource` is module-private.

*Verified*: five new rows, written first and red against the unfixed code alongside the flipped
case. In `rules.spec.ts`, two registrations on one factory read one key spelled `Country`, one of
them case-insensitive and one not. That runs in both read orders, since the memo builds a key's
computed on its first read. A third row has a registration's `eval: {}` turn off a factory's
`caseInsensitive`. In `model-source.spec.ts`, one row builds a context under the options it is
handed, in both directions, and another holds one computed per key per casing rule, checked by
identity and by value. Separately, `rules.invocation-count.spec.ts`' delegating mock of
`createRuleContext` now forwards its argument. It used to drop it, so inside that file every context
was built under the factory's options. `eval-forms` went from 316 to 321.

Probes, each against the whole `eval-forms` suite, then reverted:

| Wrong implementation | Red |
| -------------------- | --- |
| The memo keyed on the key alone, keeping the first reader's casing | 5 of 321: the five divergence rows. The flipped case and the README case stay green, since each has a single registration |
| The memo per casing rule, the context built from the factory's options | 5 of 321: the flipped case, the README case and the three registrar rows. The two source rows stay green, because the source is right |

**The entry as it stood:**

`ExpressionRuleOptions` arrives twice: at `createExpressionRules(model, options)` and at each
`rules.evalVisible(path, expression, options)`. **The rule is registration wins, per key** —
`rule?.eval ?? factory?.eval`, resolved independently.

**That rule is exact for `onError` and partial for `eval.caseInsensitive`, and the gap is a wrong
answer rather than a missing feature.** The memo has one lifetime — per factory — so
`createModelSource(model, options?.eval)` runs once and `readProperty`'s `caseInsensitive` is fixed
there. A registration supplying a different one moves exactly **one of the three** places it has
to reach:

| Place | Built from | Reached by a per-registration `eval.caseInsensitive`? |
| ----- | ---------- | ---------------------------------------------------- |
| the walk's options — `evaluateRule`'s third argument | the resolved per-rule options | **yes** — corrects *property* names |
| the rule's context — `createFieldContext({}, {}, options)` | the **factory's** `eval` | **no** — inert either way, both sources are `{}` |
| the factory's memo — `readProperty` | the same factory parameter | **no** — and this is the resolver that answers every identifier here |

So `rules.evalVisible(p.city, 'Country === "US"', { eval: { caseInsensitive: true } })` against a
factory built without it, and a model holding `country`, resolves `Country` to `undefined` while
correcting every *property* name in the same expression. One expression, two casing rules, no
error.

**Decision taken in Phase 6: no throw, documented, fix deferred.** Rejecting a divergent
registration was the alternative and was rejected on two grounds: it enumerates one key of an open
set (`EvalOptions` is `Record<string, unknown>`, so any later option with factory reach recreates
the gap), and it fires at the wrong time with the wrong blast radius (registration runs inside the
schema body during `form()`, so the throw takes down the entire form over one rule's casing, and
it is unreachable through `onError`).

**The real fix makes the gap unreachable rather than loud.** Two shapes, and the count above
decides which is cheaper: move `caseInsensitive` onto `createExpressionRules`' own signature, where
it already effectively lives — **the cheaper one, since two of the three levers are already
factory-bound** — or key the memo on `(key, caseInsensitive)` and give up "one computed per key per
factory". Both change something § 3.6 or § 5 of the Phase 6 plan states.

**Covered** by a characterisation case in `rules.spec.ts`: this is behaviour that is wrong and
shipping, so the spec records the limitation and goes red if a later change to the memo's lifetime
silently reverses it.

*Recorded*: [`forms/phase-6-plan.md` § 3.5.3](forms/phase-6-plan.md).

<a id="d4"></a>
## D4 — A top-level model key holding a signal is returned un-called

**Package** forms · **Kind** fix or doc · **Status** **Retired — fixed 2026-09-29**;
released 2026-09-30 in `eval-forms` 0.2.4, tagged 587ebf1. Took the fix, not the doc

*Fixed* 2026-09-29: `/signals`' model lookup now ends the way upstream's does, with
`isSignal(value) ? value() : value`, so `{ ready: signal(false) }` resolves `ready` to `false`. The
call runs in the rule's own derivation, so a rule naming `ready` re-derives when that signal
changes, with the model unchanged. The README bullet this entry cited now says the member-visitor
caveat is the *nested* shape, and that a top-level signal resolves as `createSignalContext`
resolves it.

*Verified*: three cases in `model-source.spec.ts`, written first, each comparing `/signals` with
`createSignalContext` over the same source and naming the value. Against the unfixed lookup the
first two were red (`[Function getter]` where `false` was expected). `eval-forms` 265 → 268.
Probes, each against the whole `eval-forms` suite:

| Wrong implementation | Red |
| -------------------- | --- |
| No unwrap (return the value as is) | 2 of 267: the two signal cases, nothing else. Run before the third case was written; that case returns the function uncalled and passes against this break, by design |
| Call every function, not only signals | 3 of 268: the plain-function case, plus two `evaluate-rule.spec.ts` strand cases whose model holds a function. The third D4 case was added for this probe: before it, only those two unrelated cases caught it |
| Unwrap with `untracked(value)` | 1 of 268: the re-derive case only |

The `.d.ts` files are byte-identical to a build before the change; the `/signals` FESM changes.

**The entry as it stood:**

Upstream's lookup is `resolve(...)` then `isSignal(value) ? value() : value`
([`signal-context.ts:200`](../modules/eval-signals/src/lib/signal-context.ts#L200)); this adapter's
is `keySignal(key)()` with no `isSignal` step
([`model-source.ts:131-146`](../modules/eval-forms/signals/src/lib/model-source.ts#L131-L146)). So
`model = signal({ ready: signal(false) })` resolves `ready` to a truthy function here and to
`false` through `/reactive`.

Near-unreachable for Signal Forms, whose models are plain data.

**Partly discharged.** [`README.md` § Two things that are not available
here](../modules/eval-forms/README.md#two-things-that-are-not-available-here) documents the shape,
but attributes it to "the member visitor" — which is the *nested* read mechanism
(`{ user: { name: signal('a') } }`), not this one. For a top-level key no member visitor is
involved: `keySignal('ready')()` returns the inner signal function directly. The README also does
not state the `/reactive` divergence, which is the part a consumer moving between adapters would
hit. Either correct the attribution and add the divergence, or add the `isSignal` step.

*Recorded*: [`forms/phase-6-step-2-summary.md` § 5.2](forms/phase-6-step-2-summary.md).

<a id="d5"></a>
## D5 — Two dead lookups run ahead of ours on every resolution

**Package** forms · **Kind** fix (perf) · **Status** **Retired — fixed 2026-10-03**; released
2026-10-04 in `eval-forms` 0.3.1, tagged 3d56994. Filed against `/signals`, and `/reactive` had the same shape with
one dead lookup

*Fixed* 2026-10-03: a rule context's lookups are exactly the live ones, at both entry points.
`/signals`' `createRuleContext` still builds through `createFieldContext({}, {}, options)`, for the
class whose `set` throws, then empties `lookups` before pushing the memo resolver, so that resolver
is the only lookup. `/reactive`'s `bindFieldProperties` removes the field half's lookup over `{}`
from `createFieldContext(formSource, {})`, so the form resolver is the only one. `createFieldContext`
itself is unchanged, since it is public.

*Measured*: resolver calls per identifier through the walk, the same for a key the source holds and
for one it does not:

| Entry point | Before | After |
| ----------- | -----: | ----: |
| `/signals` | 3 | 1 |
| `/signals`, `caseInsensitive` | 3, two of them allocating an `Object.keys({})` | 1 |
| `/reactive` | 2 | 1 |

No timing assertion was added: [D12](#d12)'s injector-path memory cases were removed for being
timing-dependent, and a count is what a suite can hold steady. `eval-core`'s
`internal/performance.spec.ts`, which this entry named as its gate, runs neither adapter.

*Verified*: five rows, written first and red against the unfixed code. At `/signals`,
`model-source.spec.ts` and `rules.spec.ts`, each with `caseInsensitive` off and on; at `/reactive`,
`field-schema.spec.ts`. Each asks every lookup on the context for a key the source holds and expects
`['US']` (`['CA']` at `/reactive`), so a lookup that cannot answer shows as an `undefined` and a
missing live one as an empty list. The two entry-point rows reach the context through the rule
itself, as `keep(this)`, because `this` evaluates to the walk's context, so they also show that the
registrar uses the context they describe. `/reactive` has no `caseInsensitive` row:
`bindFieldProperties` takes no evaluation options, so its form resolver is always built without the
option, and that leg of the criterion has nothing to run against there.

**One existing spec changed, by decision.** `model-source.spec.ts`' "should build a context carrying
exactly three lookups" was this entry's pin, since the count was the two dead lookups plus ours. It
is now the `/signals` row above. Its neighbour pops the memo lookup and expects nothing to resolve,
and keeps that assertion under a new title: with one lookup, popping it shows that nothing else
carries the model, `original` included. No answer changed: `eval-forms` went from 312 to 316, with
every other case green.

Probes, each against the whole `eval-forms` suite, then reverted:

| Wrong implementation | Red |
| -------------------- | --- |
| Every dead lookup put back | 5 of 316: the five new rows, nothing else |
| `/signals`' two put back, `/reactive` fixed | 4: the four `/signals` rows |
| `/reactive`'s put back, `/signals` fixed | 1: the `/reactive` row |
| `/reactive` drops the form's lookup as well | 18: the `/reactive` row, and 17 existing cases whose answers change |

**The entry as it stood:**

`createFieldContext({}, {}, …)` pushes two resolvers over empty records, and under
`caseInsensitive` each allocates an `Object.keys({})` per key **per node**. Plan-mandated (Phase 6
§ 5 authorises `createFieldContext`, not `createSignalContext`), construction is per rule per
`form()`, and the cost is small.

The only per-node-cost entry in this file, so it is the only one `internal/performance.spec.ts` is
the gate for.

*Recorded*: [`forms/phase-6-step-2-summary.md` § 5.2](forms/phase-6-step-2-summary.md).

<a id="d6"></a>
## D6 — `/signals` diverged from upstream on non-string keys

**Package** forms · **Kind** fix · **Status** **Retired — fixed 2026-09-26**;
released 2026-09-30 in `eval-forms` 0.2.4, tagged 587ebf1

*Filed as* "The `typeof key === 'string'` guard is unfalsifiable by the suite". The guard was
falsifiable; the suite just had no case that reached it.

`/signals`' model lookup (`model-source.ts`, in `createRuleContext`) passed a string key to the memo
and resolved anything else `undefined`. A non-string does reach it: `this` evaluates to the context
itself, and `member-expression.ts` hands the context a computed key raw, so `this[42]` asks the
lookup for the number `42`. Upstream's `resolve` (`eval-signals`' `signal-context.ts:127-144`)
finds it — `hasOwnProperty` coerces the number to `"42"` — and runs its case-variant fallback for
strings only, so it never throws. `/reactive` inherits that lookup. So `this[42]` against a model
holding `"42"` gave the value through `/reactive` and `createSignalContext`, and `undefined` through
`/signals`.

*Fixed* 2026-09-26: a number key resolves through `keySignal(String(key))`, so `this[42]` and
`this["42"]` read one memo entry and agree with upstream; string keys are unchanged; anything else
still resolves `undefined`. `readProperty` keeps `key: string`. **One divergence is kept, not
matched**: upstream would find a *symbol*-keyed own property on its source, and `/signals` resolves
every symbol `undefined`. The comment at the lookup says so. *Covered*: `model-source.spec.ts`,
"non-string keys", four cases, each comparing `/signals`' result with `createSignalContext` walked by
`eval-core` over the same values, and naming the value too. The memo-sharing case counts `model()`
reads through a `Proxy` on the model signal — one per memo entry — with a two-key calibration arm
that reads 2. Probed:

| Implementation | number key held | same, `caseInsensitive` | absent, `caseInsensitive` | one memo entry |
| -------------- | --------------- | ----------------------- | ------------------------- | -------------- |
| the original guard | **red** (`undefined`) | **red** (`undefined`) | green | **red** (value differs from upstream) |
| bare cast, no `String()` | green | green | **red** (`TypeError`) | **red** (2 reads, not 1) |

The rest of the `eval-forms` suite stayed green under both probes. *Changelog*: `[Unreleased]`.

*The premise as filed, **measured false** 2026-09-26*: "Removing it changes no observable:
`readProperty(model, 42, …)` returns `undefined` anyway and a `Map` entry under a non-string key is
unreadable." `readProperty`'s `hasOwnProperty` finds `"42"` from `42`, and its case-variant fallback
calls `key.toLowerCase()` without checking the type. Measured through the walk, with the guard and
with it replaced by a cast:

| `this[42]`, model | with the guard | cast, no guard |
| ----------------- | -------------- | -------------- |
| holds `"42"` | `undefined` | `"forty-two"` |
| lacks `"42"`, `caseInsensitive` | `undefined` | throws `TypeError: key.toLowerCase is not a function` |

The suite of 251 stayed green under the cast, so "unfalsifiable *by the suite*" was true. What made
the guard look like belt and braces was the gap in the suite, not the code.

*Recorded*: [`forms/phase-6-step-2-summary.md` § 5.2](forms/phase-6-step-2-summary.md).

<a id="d9"></a>
## D9 — § 3.4.3's precedence rule is untested end to end

**Package** forms · **Kind** test gap · **Status** **Retired — premise false: covered end to end
since 7fbef49; the `caseInsensitive` pair added 2026-09-27, test only**

**The premise was false when it was filed.** `field-context.spec.ts`'s `precedence` block, added by
`7fbef49` (Phase 4 step 2, 2026-08-17), already walked the rule end to end. It builds
`createFieldContext` with a non-empty field source and evaluates it through `eval-core`'s
`simpleEval`. "Should resolve a colliding key to the field" asserts that the field wins a collision,
and "should resolve a form key through the pushed lookup" asserts a form-only key over a non-empty
field source. "End to end" in the step-4 note meant *through a `/reactive` binding*, which no path
produces, and not *through the evaluator*, which was covered. The probe below shows those older
cases were load-bearing.

**Added 2026-09-27**: the one leg the older cases did not reach, `caseInsensitive` with the key
spelled differently from the expression. `field-context.spec.ts`, "precedence under
`caseInsensitive`", two cases. In the collision the *form* holds the expression's exact spelling
and the field does not, so the field wins by layer and not by exact match. Both cases carry a
calibration arm without the option, which shows the spelling differs enough that only the
correction finds the key. No published artifact changed.

**Two layers of three.** The third, an `Object.prototype` name resolving through the empty
`original` ahead of both sources, is upstream's (`eval-signals`' `createSignalContext` and
`eval-core`'s `EvalContext.get`), as `field-context.ts`'s own comment records. It is named here and
not tested.

*Probed* by installing the form half first (the two `createSignalContext` calls in
`field-context.ts` swapped), against the whole `eval-forms` suite, then reverted:

| Case | Since | form half first |
| ---- | ----- | --------------- |
| should resolve a colliding key to the field | `7fbef49` | **red** (`"form"`) |
| should show the form value once the field key is removed | `7fbef49` | **red** (`"form"`, on the first assertion) |
| should give precedence back to the field when its value appears | `7fbef49` | **red** (`"form"` after the field value appears) |
| should fall through to the form value for a field key holding undefined | `7fbef49` | green: the form wins it under either order |
| key in both sources → field, `caseInsensitive` | 2026-09-27 | **red** (`"form"`, on the main assertion; calibration arm green) |
| key only in the form source → form, `caseInsensitive` | 2026-09-27 | green |

Nothing else in the suite moved: 4 red of 257.

**The entry as it stood:**

**Status** Open, Premise retired

The three-layer precedence rule (field keys win) has no end-to-end coverage.

**Premise retired — the prediction was wrong.** Phase 4 step 4 recorded that this "stays so until a
phase has a consumer for a field-local key — the `/signals` adapter is the likely one, and it is
additive: a second argument that stops being `{}`."

`/signals` shipped and did **not** discharge it. It calls `createFieldContext({}, {}, options)`
([`model-source.ts`](../modules/eval-forms/signals/src/lib/model-source.ts)) — both sources empty,
deliberately, because the class is what it wants and not the sources. So the second argument never
stopped being `{}`, no consumer for a field-local key exists, and the gap is unchanged with no
candidate phase behind it.

Whoever closes this writes the fixture rather than waiting for a consumer to arrive.

*Recorded*: [`forms/step-4-summary.md` § 5.2](forms/step-4-summary.md).

<a id="d10"></a>
## D10 — `applyErrorPolicy` has no runnable README block

**Package** forms · **Kind** docs · **Status** **Retired — fixed**,
[`docs/gates/plan.md`](gates/plan.md) step 5, 2026-09-09

> **What shipped.** A `ts` block in `modules/eval-forms/README.md`'s
> [When a rule fails](../modules/eval-forms/README.md) section showing the default, an explicit
> `'undefined'`, a mapping function, the no-throw path — and the **rethrow**, which is the half
> a reader would not predict: every other failure is policed, a `SignalContextWriteError` is
> not. Two cases in `reactive/src/lib/readme-examples.spec.ts`, the file
> [`plan.md`](gates/plan.md) § 4 step 5 names because `applyErrorPolicy` is the shared core's
> surface and that spec already reaches it through the published specifier.
>
> **It also discharged a deferral that resolved as designed.** The block is the **first** import
> through the bare `@zvenigora/ng-eval-forms` specifier in any README, which is what
> [F3](#f3)'s third `eval-forms` gate had been waiting for: step 2 declined to build it because
> a gate over a specifier no README imports asserts over the empty set, recorded the obligation
> in the `/reactive` gate's docstring rather than leaving it implicit, and step 5 built it once
> the subject existed — `modules/eval-forms/src/public-api.spec.ts`. Probed: renaming
> `applyErrorPolicy` reddens it with `modules/eval-forms/README.md:339 imports
> { applyErrorPolicy } … which it does not export`.
>
> **One thing the block does not print**, and it is [F11](#f11)'s second instance:
> `SignalContextWriteError` belongs to `@zvenigora/ng-eval-signals` and neither `eval-forms`
> entry point re-exports it, so the block names its package in a comment rather than printing an
> import line no gate would scan. The class is still execution-gated — the spec imports and
> constructs it — but not drift-gated, which is exactly the hole F11 describes.

Only a "How it fits together" row — so the one symbol the 0.2.0 release adds to the *released
primary* surface is documented but not example-gated. Consistent with `createFieldContext` and
`ExpressionErrorPolicy`, which are also table-only, so this is the existing convention rather than a
new gap; worth revisiting if the core's surface grows.

*Recorded*: [`forms/phase-6-step-7-summary.md` § 4.4](forms/phase-6-step-7-summary.md).

<a id="d11"></a>
## D11 — `/signals` has no worked example

**Package** forms · **Kind** docs · **Status** **Retired — fixed 2026-10-03**, docs and tests
only; released 2026-10-04 in `eval-forms` 0.3.1, tagged 3d56994: the example ships in no package,
the README's link to it does. [`docs/forms/worked-example-signals.md`](forms/worked-example-signals.md),
linked from the package README's `/signals` section

*Fixed* 2026-10-03: [`docs/forms/worked-example-signals.md`](forms/worked-example-signals.md) is
the `/signals` counterpart of [`docs/forms/worked-example.md`](forms/worked-example.md). It has the
same checkout scenario in the same eight sections, at 243 lines against 230. Where the two entry
points differ, it says so rather than forcing the parallel. The rules arrive as expression
strings, while the fields they drive are typed schema paths. The shipping note is text on
`orderTotal`, because Signal Forms has no field without a model property. § 6 is a key that
arrives later with nothing to call, where `/reactive` needs `invalidate()`. § 8 has nothing to
end. `evalDisabled`, which `/reactive`'s example cannot show, is in it. The package README links it
from its `/signals` section, and its Development paragraph names the spec that runs it.

*Verified*: every one of its ten ` ```ts ` blocks is executed by
`signals/src/lib/readme-examples.spec.ts`, and `WORKED_EXAMPLE_TS_BLOCKS` = 10 gates the count, as
`/reactive`'s spec gates its own. § 1's model is built inside § 3's service, where the document
builds it. § 1's interface and § 2's two blocks are transcribed verbatim. The six blocks of §§ 4–7
run as one program in one case. Two further cases follow `/reactive`'s: one confirms that the rule
§ 7 calls broken really throws, and one turns § 4's closing sentence about re-evaluation into a
count. The spec supplies two things the document does not print, both listed in its docblock: the
`model` and `f` handles, taken from the service as the document's § 4 note says, and the injection
context for §§ 6–7's `form()` calls, which that note states in prose. It also imports through
`../public-api` rather than `@zvenigora/ng-eval-forms/signals`, the substitution the file already
records. `eval-forms` went from 321 to 325.

Probes, each reverted. The first two ran together, in different cases, and failed 2 of 325
between them, nothing else:

| Probe | Red |
| ----- | --- |
| `WORKED_EXAMPLE_TS_BLOCKS` set to 11 | the count case |
| § 4's `'Free shipping'` expected as `'Free shipping!'` | the one-program case |
| Every rule context's lookup also reads the whole model, so each rule re-evaluates on any write | 8 of 325: the § 4 re-evaluation case and seven existing per-key cases |

The spec does not read the document's blocks, so a block edited to print a different value fails
nothing. That is the limit both worked examples share: the spec catches an example that stops
working, not one that stops matching.

**The entry as it stood:**

[`docs/forms/worked-example.md`](forms/worked-example.md) is `/reactive`'s, and the Phase 6 plan
asked for no counterpart. The quick start plus five caveat blocks cover the API; a whole-form
narrative is the thing `/reactive` has and `/signals` does not.

**Deliberately left out of [`docs/gates/plan.md`](gates/plan.md)** (§ 2, out of scope): it is
~200 lines of original narrative authoring rather than a gate, and gating it afterwards would add
a sixth step to a plan whose value is being small. It belongs with whoever next has a reason to
document `/signals` end to end.

*Recorded*: [`forms/phase-6-step-7-summary.md` § 4.4](forms/phase-6-step-7-summary.md).

<a id="d12"></a>
## D12 — ~20 specs discard the binding and never call `destroy()`

**Package** forms · **Kind** test hygiene · **Status** **Retired — fixed 2026-09-28, test only;
`destroy()`'s release path is pinned by `field-schema.memory.spec.ts`, and the `DestroyRef` net's
by `field-schema.spec.ts`'s subscription count.** Corrected 2026-09-29, below

**2026-09-29: cases 2 and 3b removed, not tuned. Their result depended on how fast the collector
ran.** CI's `build (24.x)` job on `01a2c30` failed (its log was not read here). Case 2's failure
reproduces on a 2-core Linux
machine under Node 24, with three `nx run-many -t test --skip-nx-cache` runs in parallel: as
committed (one `setTimeout(0)` and one `gc()`), case 2 was red in 3 of 3 loaded runs and green
when run alone. With `collect()` looping up to ten rounds, case 2 went green and calibration 3b
went red in 2 of 3 loaded runs. The injector was collected with neither release applied, so its
retention on this path is transient and neither case isolates the net. No number of rounds makes
both reliable, so both were deleted, with `injectorUnder`. Cases 1 and 3a were green in every
loaded run under both variants and are unchanged, as is `collect()`. The net stays covered by the
subscription-count case named in the last bullet below, which went red under (b1) and (b2). The
probe table below is kept as the record: its rows 2 and 3b no longer exist. The loaded
reproduction was run on a 2-core machine on purpose. On a 20-core workstation, three parallel
gates start 20+ Node processes each and exhaust memory; do not run it there.

`modules/eval-forms/reactive/src/lib/field-schema.memory.spec.ts`, four cases, using
`eval-signals`' `eval-signal.memory.spec.ts` technique unchanged: `gc` from `--expose-gc` in a new
`vm` context, a `setTimeout` before collecting, and every target built inside a helper that returns
only `WeakRef`s and catches its own errors. No published artifact changed; `dist/` is byte-identical.

1. **`destroy()`, caller's injector alive**: the `FormGroup` and both bound signals are collected.
2. **The `DestroyRef` net, caller's injector destroyed, no `destroy()`**: the test holds the group,
   and the caller's *injector* is collected.
3. **Calibration, neither release**: (a) with the injector alive, the group and both signals are
   retained; (b) with the group held, the injector is retained.

**The targets are not the `FormGroup` throughout, for two measured reasons.**

- *Case 2 cannot use it.* `R3Injector.destroy()` swaps its hook list for an empty one before
  running it, so a destroyed injector drops the registration whatever the callback does, and a
  group nothing else holds is collected either way. A group-target case stayed green with the
  registration removed and with its callback a no-op. The net's real work runs the other way. The
  group's `group.events` subscriber reaches the mirror's `options`, which names the binding's child
  scope, and the scope's `parent` is the caller's injector. The callback destroys the scope and
  cuts that chain, so it is asserted from a group that outlives the injector: the component-injector
  case the net exists for.
- *Case 1 needs the signals too.* With only `destroy()`'s `release?.()` removed, so the
  registration stays on the injector, a group-only case stayed green: once `destroy()` has run, the
  signals and the scope have let go of what reached the group. What that leftover registration
  keeps is the destroyed signals, through `created`, so case 1 asserts them as well.

So calibration 3 is two cases, one per target.

*Probed* against the whole `eval-forms` suite, each probe reverted before the next:

| Case | (a1) `destroy` body no-op | (a2) returned `destroy` no-op | (a3) `release?.()` removed | (b1) registration removed | (b2) callback no-op |
| ---- | ------------------------- | ----------------------------- | -------------------------- | ------------------------- | ------------------- |
| 1. `destroy()`, injector alive | **red** | **red** | **red** (group collected, both signals retained) | green | green |
| 2. net, injector destroyed | **red** | green | green | **red** | **red** |
| 3a. calibration, injector alive | green | green | green | **red** | green |
| 3b. calibration, group held | green | green | green | green | green |
| rest of the suite | 10 red | 7 red | **0 red** | 1 red | 1 red |
| total of 266 | 12 | 8 | 1 | 3 | 2 |

The suite at this commit has 265 `eval-forms` tests. The probes ran with a 266th: the temporary
group-target case that measured the first bullet above, deleted afterwards, and it was green in
every probe.

Read case by case:

- **(a2) and (b2) are the two probes asked for, and each reads as predicted.** (a2) turns case 1
  red and leaves 2 and 3 green. (b2) turns case 2 red and leaves 1 and 3 green.
- **(a1) also turns case 2 red, and cannot do otherwise.** The net's callback *is* `destroy()`, so
  emptying its body disables both paths. The prediction that case 2 stays green was unsatisfiable,
  and (a2) was added to separate the caller's path from the net's.
- **(b1) also turns 3a red, and cannot do otherwise.** What retains the group while the injector
  lives *is* the registration, so removing it makes the calibration's retention disappear with it.
  (b2) keeps the registration and empties the callback, which separates the two.
- **(a3) is the reason this file exists.** A registration left on a live injector after
  `destroy()` is red here and nowhere else in the suite. The teardown cases in
  `field-schema.spec.ts` count subscriptions and `destroy` calls, and a leftover registration
  changes neither of them.
- The one pre-existing case red under (b1) and (b2), "should release the mirror when the injector
  it was given is destroyed", already covered the net's *subscription* release by count. So the
  premise below was partly false: the un-destroyed path's subscriptions were watched. Retention
  was not.

*Flake check*: the file run 5 times in a row, 4 of 4 green each time.

**The ~20 discard-style specs were left as they are.** They were never the gap. The gap was that
the path they rely on had no assertion, and it has one now. Adding `destroy()` to each would move
them off the net's path onto the one every teardown case already covers. It would also stop them
modelling what a consumer who forgets `destroy()` does, which is the case the net exists for.

`/signals` has no counterpart and gets no cases: `createExpressionRules` registers with no
`DestroyRef` and has no `destroy()` (`rules.ts`, its JSDoc).

**The entry as it stood:**

**Status** Open

They get collected at TestBed teardown through the `DestroyRef` net, which is an improvement and
**also means the suite would not notice a leak on the un-destroyed path**. Pre-existing style.

*Recorded*: [`forms/step-5-summary.md` § 5.2](forms/step-5-summary.md).

<a id="d13"></a>
## D13 — A rule whose top-level statement `eval-core` refuses registers, and renders blank

**Package** forms, core · **Kind** decision, then fix · **Status** **Retired — decided 2026-10-30,
fixed 2026-10-31**, as steps 5 and 6 of the [A24 plan](a24/plan.md); released 2026-10-31 in
`eval-core` 0.15.0 and `eval-forms` 0.8.0, tagged 67486ab. Was Open, narrowed. Opened 2026-10-10
by the Phase 9 plan, whose step 6 refused a top-level label, released 2026-10-14 in `eval-forms`
0.5.0, tagged 3466c80

*Fixed* 2026-10-31, in two halves. `eval-core`'s `findUnsupportedStatement`, step 5, reports the
first statement in a tree, in source order, that evaluation would refuse, with the message evaluation
throws, read from the one table `dispatchStatement` and the `var` kind check use
(`statement-support.ts`). `guardIdentifiers`, step 6, calls it before its identifier walk, in place
of its loop over the program's own statements (that plan's § 3.4), so both adapters refuse such a
rule at registration wherever the statement sits, a function body and an untaken branch included,
and still statements first, then identifiers. A label keeps its message, with the
`colonIdentifiers` hint, at any depth. Any other statement gets that plan's § 8 q5 message:

> `Expression '<rule>': it holds a <type>, which eval-core does not evaluate (<message>). A rule is refused for it wherever it sits, in a function or branch that may never run too.`

**This reverses the Phase 9 plan's § 3.8**, which refused a label among the program's own
statements only and left one in a function body alone, since the function may never be called;
that plan stays as written. With `eval-core` reporting from its own table nothing is copied, and code
that can never evaluate is an authoring error. `guardIdentifiers` reads the report's
`statement.type`, the `label.name` that type narrows a `LabeledStatement` to, and `message`, and
`eval-forms` imports nothing from `acorn` for it.

| Rule, through both adapters, the switch on and off | Up to `eval-forms` 0.7.1, measured at `/reactive`; `/signals` calls the same guard | Fixed |
| :--- | :--- | :--- |
| `[1].map(() => { L: 1 })` | registered, `visible` `false` | the label's message, label `L` |
| `{ L: 1 }` | registered, `visible` `false` | the label's message, label `L` |
| `while (false) {}` | registered, `visible` `false` | the message above, `WhileStatement` |
| `if (false) { while (1) {} }` | registered, `visible` `false` | the message above, `WhileStatement` |
| `[1].map(() => { switch (1) {} })` | registered, `visible` `false` | the message above, `SwitchStatement` |

*Verified*: `modules/eval-forms/signals/src/lib/guard-identifiers.spec.ts`, inside its
`describe.each` over the switch on and off, each row through `/reactive`'s `bindFieldProperties` and
`/signals`' `form()`, asserting the message in full. The two rows that pinned the old bound move in
place to the label's message, and three rows are new, the last three above: `eval-forms` 380 → 386,
`eval-core` 3288 and `eval-signals` 444 unchanged. The label-before-identifier row,
`Q1:1 && constructor` with the switch off, is unmodified and green. Wrong implementations, each
applied alone against `eval-forms` and reverted, each red set as measured:
- **today's loop**, the program's own statements, labels only: 10, the five rows in both modes;
- **every type, but only among the program's own statements**: 8, the same less the top-level
  `while`, in both modes;
- **the generic message for a label**: 16, every label row of the file, 15, and `rules.spec.ts`'
  factory-override row;
- **the guard skipped in `/reactive`**: 30, the 19 cases of the file whose `/reactive` half expects a
  refusal, `field-schema.spec.ts`' ten expression-identifier rows, and the `/signals`
  `readme-examples.spec.ts` case that binds the README's "Expressions are validated too" rule
  through `/reactive`.

**The entry as it stood:**

**Status** Open, narrowed — in flight as the [A24 plan](a24/plan.md), steps 5 and 6; **decided
2026-10-30**.

Both adapters accept any rule that parses: `/signals`' `prepare` parses, guards identifiers and
compiles; `/reactive`'s `validate` does the same before `createEvalSignal` compiles. Neither asks
whether `eval-core` will evaluate the statements it parsed, and `dispatchStatement` throws
`Unsupported statement type` for everything outside its six (`dispatch-statement.ts:66`) — a label, a
`while`, a `switch` — on every evaluation. Under the default `onError: 'undefined'` that is a blank
field, with nothing reported.

Measured for a label, which is what a legacy rule starting with a colon name parses as: `/reactive`
bound `visible: 'Q1:1 == 1'` and read `visible()` `false` and `text()` `''`; `/signals` registered
`evalVisible(p.city, 'Q1:1 == 1')` and the field read `hidden()` `true`. The other statement types take
the same path by construction.

**Phase 9 step 6 closed the top-level label case**, released 2026-10-14 in `eval-forms` 0.5.0:
`guardIdentifiers` refuses a `LabeledStatement` among the program's own statements, at both entry
points, since a forgotten `colonIdentifiers` switch is exactly that shape (that plan's § 3.8). A label
nested in a function body is left alone, since the function may never be called.

**What remains.** A label inside a top-level block — `{ L: 1 }`, or `{a:b}` with the switch off —
still registers and renders blank: the block always runs and the label in it throws, but only the
program's own statements are checked. So does every other statement `eval-core` refuses. **The rest
is the decision**: refusing every unsupported top-level statement at registration needs
`eval-core`'s list of supported statements, which it does not publish, and a copy in this package
would drift — the problem the Phase 5 plan's § 3.6 solved for `abortSignalKey` by asking `eval-core`
instead of copying its list.

**Decided 2026-10-30.** `eval-core` 0.15.0 adds an export that reports the first statement anywhere
in a tree that evaluation would refuse, with the message evaluation throws, derived from the same
check `dispatchStatement` and the `var` kind check use, so there is one source. `eval-forms` refuses
such a rule at registration through both adapters, anywhere in the rule, function bodies and untaken
branches included. A label keeps its `colonIdentifiers` hint. This reverses Phase 9 § 3.8's "left
alone in a function body": with `eval-core` reporting its own list nothing needs to be copied, and
code that can never evaluate is an authoring error. `guard-identifiers.spec.ts:308` and `:317` move.
Releases: `eval-core` 0.15.0 with [A24](#a24) and [A25](#a25), then `eval-signals` and `eval-forms`
minors for their peer ranges.

*Measured 2026-10-30* on the published 0.14.1 bundle, in a sandbox: `while`, `var`, `switch`, `return`
and `function` all throw at evaluation, and untaken branches and uncalled bodies pass.

*Recorded*: this entry; [`colon-identifiers/phase-9-plan.md`](colon-identifiers/phase-9-plan.md) § 1.2
finding 10; narrowed by that plan's step 6 (Revision 8).
*Verified*: measured 2026-10-10 at af81e24 for a label, through both adapters, with a throwaway spec
deleted the same day (that plan's § 1.3, F1). The refusal and its bound are pinned by
`modules/eval-forms/signals/src/lib/guard-identifiers.spec.ts`, through both adapters with the switch
on and off: a top-level label refused, a label in a function body and one in a top-level block
`{ L: 1 }` registered, both reading blank.

<a id="d14"></a>
## D14 — A value put back after a silent write is not seen at `/reactive`

**Package** forms · **Kind** fix · **Status** **Retired — fixed 2026-12-30** by md14a2 (9358d06), a
commit of its own after Phase 7's step 2; released in `eval-forms` 0.12.0, published 2026-12-31,
tagged at 33a49ae. Opened by the same commit: found 2026-12-29 while
[Phase 7's step 2](forms/phase-7-plan.md) was written, in the published 0.11.0

A control holds `'CA'` and a rule reads it. `setValue('US', { emitEvent: false })` changes it with
no event, `invalidate()` runs the rule again, and it reads `'US'`, as the README says. Then
`setValue('CA')` fires its events, and the rule stayed at `'US'` over a control that held `'CA'`,
until another `invalidate()` or an event that left a value other than `'CA'`.

The mirror's change signal was a `toSignal` over the control's values, whose equality is
`Object.is`. It had `'CA'` from before the silent write, the event brought `'CA'`, and it did not
change. The rule had read the control itself, which is what lets `invalidate()` recover a silent
write, and so held a value that the signal never had. A rule whose first read came after the silent
write had the same staleness with no `invalidate()`, and so did a `computed` over
`createControlSource`'s record.

**Why it was fixed and not scheduled** ([SR48](standing-rules.md#sr48)): it made a published
sentence false, the README's "A property recomputes when a control it reads emits on
`valueChanges`". The maintainer approved the entry and the fix on 2026-12-30, as recommended; the
wording was Claude's. `/signals` has no `emitEvent` option, and so no such write.

*Fixed* in `control-mirror.ts`: the stream counts events, and a `computed` over the count compares
what the control holds at the first read after an event with what it held at the one before. A read
that answers otherwise than that `computed` is remembered, and the first event after it counts as a
change. Step 2 wrote this for a control's states, where it had the same cause; a value and a state
now share it, as `follow`. Any other event that leaves an equal value runs no rule.

*Verified*: six new cases, five in `field-schema.spec.ts` and one in `control-source.spec.ts`,
`eval-forms` 684 → 690, with every earlier case as it was. Four of them are red over the mirror as
step 2 left it. The one on `NaN` and the one that pins the limit below are green there: the first is
red with `===` in place of `Object.is`, and the second where every event counts as a change. Wrong
implementations, each applied alone and reverted, are the probes of the pack md14a2. The first cut,
md14a, was not committed: its code review measured the README's first sentence on reactivity to be
false still of an object changed in place and set again, after another value too, if the rule was
not read between, as in 0.11.0. That is a limit, kept, which the README now states.

---

<a id="d15"></a>
## D15 — A control added in an effect is not mirrored at `/reactive`

**Package** forms · **Kind** fix · **Status** **Retired — fixed 2027-01-01** by step 2 of the
[Phase 21 plan](forms/phase-21-plan.md), for `eval-forms` 0.14.0. Opened by the same commit: found
2026-12-31 while that plan was measured, in the published 0.13.0

A binding is made over a group, and an `effect` calls `addControl('region', …)` on it. Angular's
error NG0602 was reported out of band, and a rule that names `region` read it as absent, after
`invalidate()` too, until a later event of the form. `createControlSource`'s record lacked the name
the same way. A control that the effect removed, or swapped with `setControl` for another
`FormControl`, was followed.

The mirror compares the group's controls with those it holds in a subscriber of `group.events`,
which runs in the stack of the caller that changed them. In an effect that is a reactive context,
and `toSignal`, which opens a control's mirror, throws in one. The control was not recorded as
refused, so the next event tried again, and outside an effect that worked.

**Why it was fixed and not scheduled** ([SR48](standing-rules.md#sr48)): it made a published
sentence false, the README's "one `invalidate()` per structural change is the whole obligation". The
rows of an array come and go the same way, so Phase 21 would have met it in its own code. The
maintainer chose on 2026-12-31 to fix it in that phase's step 2, the plan's D15, as recommended; the
wording was Claude's. `/signals` has no mirror.

*Fixed* in `control-mirror.ts`: the comparison runs `untracked`. So the effect does not come to
depend on what it reads, either. A binding made in a reactive context is still refused, as the
README's "Constructed, not computed" says.

*Verified*: four cases in `control-source.spec.ts` and one in `field-schema.array.spec.ts`. Three of
them, those that add a control or an array and read it, are red with `untracked` taken out, which is
a probe of the pack m21-2a2.

---

<a id="d16"></a>
## D16 — A text that cannot be made throws past `onError`

**Package** forms · **Kind** fix · **Status** **Retired — fixed 2026-12-31** by md16a, a commit of
its own before [Phase 21](forms/phase-21-plan.md)'s step 2, for `eval-forms` 0.14.0. Opened by the
same commit: found 2026-12-31 by the review of that step's first cut, m21-2a, and then measured in
the published 0.13.0's source

A control, or a key of the `/signals` model, holds `{ "toString": "x" }`, as JSON data may, and a
`text` rule names it. The read of the property, or of the field's `TEXT`, threw
`TypeError: Cannot convert object to primitive value`, under the default `onError`, under
`'undefined'` and under a function, which was not called. In a template that is an error on each
change detection. `Object.create(null)`, and an array that holds either, did the same.

`toText` is `String(value)`, and each adapter ran it on what the policy had answered, so its throw
met no policy. `toVisible`, `toClassList` and `toStyleMap` never throw. A template was not affected:
`eval-template` converts a macro's value inside the macro's own policy.

**Why it was fixed and not scheduled** ([SR48](standing-rules.md#sr48)): it made a published
sentence false, the README's "Two things are **not** routed through `options.onError`, in either
adapter", which names two others. Phase 21's `$form` has no prototype, so `text: '$form'` would have
brought it within reach of a rule's text alone, which is how the review met it. The maintainer chose
on 2026-12-31 a commit of its own before that step, as recommended, via a question card whose
wording was Claude's; the others put were the same fix inside the step's second cut, a string form
for `$form` alone, and a 0.13.1 patch.

*Fixed*: the conversion runs inside the policy, in `coerceText` of `field-schema.ts` and in
`prepare` of `/signals`' `rules.ts`, by way of its new parameter `convert`. At `/reactive` the
signal behind a `text` is created under `'throw'` and the policy is applied in front of it, so that
a function policy is asked once. What the function answers is converted outside the policy, and an
answer that cannot be converted throws, as the function itself may.

*Verified*: twelve cases in each adapter's spec, one list, and three of `toText` alone.

---

<a id="d17"></a>
## D17 — `invalidate()` keeps what a property made of an object changed in place

**Package** forms · **Kind** fix · **Status** **Retired — fixed 2027-01-01** by md17a2, a commit of
its own before [Phase 21](forms/phase-21-plan.md)'s step 2, for `eval-forms` 0.14.0. Opened by the
same commit: found 2026-12-31 by the review of md16a ([D16](#d16)), in the published 0.13.0 too

At `/reactive` a control holds `['a']`, and a field has `text: 'tags'`, which names that control.
The host pushes `'b'` into the array and calls the property's `invalidate()`. The text stayed `'a'`.
`class: 'tags'` stayed `['a']`, and `style: 'look'` over an object whose `color` was changed kept
the old colour. `text: 'tags.join()'` and `template: '{{ tags }}'` showed the change.

`invalidate()` ran the rule again, and the rule gave the same object. The signal behind the property
compares by `Object.is`, so it did not change, and the coercion in front of it did not run. A
`visible` is the same for the same object, changed or not.

**Why it was fixed and not scheduled** ([SR48](standing-rules.md#sr48)): it made a published
sentence false, the README's "Call `invalidate()` after changing one in place". The maintainer chose
on 2027-01-01 a commit of its own, as recommended, via a question card whose wording was Claude's;
the others put were the same fix inside step 2's second cut, and a narrower sentence with the
behaviour kept.

*Fixed*: the signal behind a `text`, a `class` and a `style` is created with an `equal` that is
never true, so the coercion runs after each run of the rule. The change is seen without
`invalidate()` too, once another control that the rule reads changes. While the property gives a
value, an equal one does not run what reads it again, since the coercion's own `computed` compares
the two. Where the read throws, what reads it runs again after each run of the rule, as it does for
a rule that fails under `'throw'`; in 0.13.0 it did not for an unchanged value that cannot become a
string. A function policy is likewise asked again after each run of the rule for such a value. The
coercion of an unchanged object is run again too, at a cost that grows with the object.

*Verified*: eleven cases in `/reactive`'s `field-schema.spec.ts`. The same commit gives each
adapter's spec one case for D16, a refused write raised by the value's own `toString`. The first
cut, md17a, stopped at its review: it said that what reads the property still runs on a change
alone. The same review found the README's sentence on an object set again too narrow ("if the
property was not read in between"), and this commit corrects it.

---

# E. Deferred to phases that are not yet defined

<a id="e1"></a>
## E1 — Form-state keys across both adapters

**Package** forms · **Kind** phase · **Status** **Retired — fixed 2026-12-30** by steps 2 to 4 of
the [Phase 7 plan](forms/phase-7-plan.md); released in `eval-forms` 0.12.0, published 2026-12-31,
tagged at 33a49ae

**The brief.** An expression reads the values of a form's fields and not their state: `touched`,
`dirty`, `valid`. **Settled out of scope twice, on the same ground:** an expression must mean the
same thing at both entry points, and a state name that works at one adapter and silently reads
`undefined` at the other is worse than one unsupported at both.

**Phase 7's [plan](forms/phase-7-plan.md) designs it**, as the flat names `email$touched`,
`email$dirty`, `email$valid`, `email$invalid` and `email$pending`, for `eval-forms` 0.12.0. Its
[§ 1.2](forms/phase-7-plan.md#12-findings-that-shape-the-plan) corrects four things this entry said
until then:

- That a flat record needs nested signals, or one signal for all state. It needs neither: each name
  is read through its own `computed`.
- That `status` and `valid` need `statusChanges` at `/reactive`. `control.events` carries that
  change too.
- That the mechanism exists at `/signals`. A rule there reaches its own field's state only; another
  field's needs the schema's root path, an option.
- It did not say that a `visible` or `disabled` rule at `/signals` can close a cycle through the
  state it reads.

**Recorded three times before it was reserved.** Phase 4 § 3.5.6 and § 8 q2, Phase 6 § 8.2 and its
§ 2 out-of-scope list all defer it and Phase 6 names it "a Phase 7 candidate covering both adapters
together" — while stating that registering Phase 7 in `ROADMAP.md` was "a separate docs change, not
this phase's". No phase made it. `ROADMAP.md` then reserved the number, in its "Phase 7 and Phase 8"
section, and points here.

*Fixed* in 1de3763 at `/reactive`, 2825819 at `/signals` with the option `root`, and d5a9e44, which
refuses a `visible` or a `disabled` rule at `/signals` the state of its own field, of one that holds
it or, for a rule on the whole form, of any. The two entry points can answer differently, for a
hidden field among others: the plan's D8 decided so.

*Verified* by the cases of `field-schema.state.spec.ts` at `/reactive`, and of `rules.state.spec.ts`
and `rules.own-state.spec.ts` at `/signals`.

*Recorded*: [`forms/phase-4-plan.md` § 3.5.6](forms/phase-4-plan.md) and § 8 q2;
[`forms/phase-6-plan.md` § 8.2](forms/phase-6-plan.md).

<a id="e2"></a>
## E2 — Arrays

**Package** forms · **Kind** phase · **Status** **Retired — fixed 2027-01-01** by steps 2 to 5 of
the [Phase 21 plan](forms/phase-21-plan.md), for `eval-forms` 0.14.0

**The brief.** The same problem at both adapters: an expression inside row 3 that says `quantity`
means *this row's* `quantity`. At `/signals` the rows come by Angular's `applyEach`, and Phase 6
§ 8.4 leaves them as the only one of its six open questions still open. At `/reactive` they are a
`FormArray`, which the binding refuses.

**Phase 21's [plan](forms/phase-21-plan.md) designs it** for `eval-forms` 0.14.0: a name reads the
row, then the form; `$index` is the row's position and `$form` the form's own names;
`quantity$touched` is the state of the row's field; and at `/reactive` the schema gives the rows'
rules, `{ name: 'items', rows: [ … ] }`. Its
[§ 1.2](forms/phase-21-plan.md#12-findings-that-shape-the-plan) corrects four things this entry
said, or left out, until then:

- That a per-row rule at `/signals` would read `ctx.index`. Only a rule on the row itself has one; a
  rule on a row's field throws. The rule's place comes from `ctx.pathKeys`.
- That the composition has no third level. Nothing limits it to two.
- That it is additive, not a change to what exists. A rule under `applyEach` already registers, and
  reads the form's names, so a name that the row holds too changes its answer.
- It did not say that a `FormArray`'s `value` leaves its disabled rows out, so that an index into it
  is not the row's.

*Fixed* in 2171c19, arrays as values and `$form` at `/reactive`; c7a602d, its `rows`; 2e7b4c8, the
names of a row at `/signals`; and the commit that retires this entry, the states of a row's fields
there, with the refusal of a state that depends on the rule told by path.

*Verified* by the cases of `field-schema.array.spec.ts`, `field-schema.form-name.spec.ts` and
`field-schema.rows.spec.ts` at `/reactive`, and of `rules.rows.spec.ts`, `rules.rows-count.spec.ts`
and `rules.rows-state.spec.ts` at `/signals`.

*Recorded*: [`forms/phase-6-plan.md` § 8.4](forms/phase-6-plan.md);
[`forms/phase-4-plan.md` § 8 q5](forms/phase-4-plan.md).

<a id="e6"></a>
## E6 — `exit` has no mark to bound its scan

**Package** core · **Kind** fix · **Status** **Retired — fixed** — Phase 2 step 1, 2026-09-12; released
in `eval-core` 0.4.0. The premise that Phase 2 makes it reachable was **wrong**, and is corrected
below

`EvalHooks.exit` could not distinguish "absent from this walk" from "absent from the stack", so a
node open only in an *enclosing* walk fell into case 2 and the flush crossed the walk boundary.

**Unreachable today** — it needs an `afterVisitor` with no matching `beforeVisitor` in the same
frame, which no visitor produces.

> **Premise corrected in execution, and the fix landed anyway.** This entry said "Phase 2 is what
> makes it reachable", on the reasoning that statement support "needs a way to short-circuit — skip
> the rest of the block". **It does not, under the design Phase 2 chose.** Skipping a subtree does
> not produce an unmatched `after`: an untaken `if` branch or a `for` body that never runs is never
> *entered*, so nothing is left open. Only an **abrupt** completion that abandons a
> partially-walked child does, and `break` / `continue` / `return` are out of Phase 2's scope
> ([`statements/phase-2-plan.md`](statements/phase-2-plan.md) § 2). So the phase that makes this
> reachable is the abrupt-completion phase, not Phase 2 — which is also why that phase cannot
> inherit this entry's reasoning as a reason to hurry.
>
> *Measured* before the fix, driving the published `EvalHooks` directly — enter two nodes, take the
> mark `evaluate` takes, enter a third, then close the **first**: the open stack drained from depth
> **3 to 0** past a mark of **2**, synthesising **two** `completed: false` events for frames
> belonging to the enclosing walk, which a consumer reads as ordinary completions; the nested walk's
> own `unwindTo(mark)` then had nothing left to unwind. A control with a node never opened stayed a
> no-op.
>
> **Fixed in Phase 2 step 1** rather than deferred to the phase that needs it, for three reasons in
> order of weight: the failure is silent when it happens; the abrupt-completion phase will be
> written against seven new statement visitors as precedent, and leaving the trap armed under them
> is how a residual becomes a defect; and the mechanism already existed one level up (`depth` and
> `unwindTo`). `evaluate` and `evaluateAsync` now record their mark on
> `EvalHookBookkeeping.walkBases` — where `exit`, called from a visitor, can see it — and **both** of
> `exit`'s routes respect it: the `lastIndexOf` scan and the identity fast path. The fast path needs
> it independently: when a nested walk has opened nothing yet, the top of the stack *is* the
> enclosing walk's node, so a scan-only bound leaves the boundary crossable by the cheap route and
> the measurement above does not see it, because that sequence opens a third node first. A node open
> only in an enclosing walk now falls into case 3 by either route — pop nothing, emit nothing.
>
> *Covered*: `eval-hooks.spec.ts`, "the walk base bound". Reverting the bound turns the scan case
> and the fast-path case red and leaves the never-opened control green; bounding the scan alone
> turns only the fast-path case red.

Note this is orthogonal to per-state isolation and neither subsumes the other: per-state isolation
handles *sharing across evaluations*; marks handle *nested walks within one evaluation* — the
re-entrant `evaluate()` in `arrow-function-expression.ts:17`, which uses the very same state and so
is invisible to per-state isolation by construction.

*Recorded*: [`side-effects/step-3-summary.md` § 5.2](side-effects/step-3-summary.md);
[`side-effects/phase-1-plan.md` § 3.8](side-effects/phase-1-plan.md).

<a id="e5"></a>
## E5 — The options-first style cannot read `hookErrors`

**Package** core · **Kind** decision · **Status** **Retired — decided 2026-09-30: closed with
documentation**; the README note released 2026-10-01 in `eval-core` 0.7.0, tagged 724d831

With errors on the state, the options-first style (`simpleEval(expr, ctx, { hooks })`) has no way
to read them: the consumer holds the `EvalHooks` but never sees the `EvalState` that
`BaseEval.createState` built. The state-first style is unaffected. It argued for an `onHookError`
*callback* form of the option, or for `simpleEval` to surface the state.

**Premise retired.** Phase 1 deferred the design explicitly: "neither is worth designing before
Phase 3 shows which style consumers actually use." Phase 3, Phase 4 and Phase 6 have all shipped,
and **all three consume state-first** — `createEvalSignal` calls the free `call(fn, state)`, and
`eval-forms` routes everything through `evaluateRule`. The blocking condition was discharged and
the evidence it was waiting for existed.

*Recorded*: [`side-effects/phase-1-plan.md` § 3.6](side-effects/phase-1-plan.md), line 476.

*Decided* 2026-09-30: **closed, with documentation, and no API.** Every consumer that exists reads
state-first, and the two routes a consumer needs are already there: `createState` plus `eval` to
read `state.hookErrors`, or `onHookError: 'throw'` on the `EvalHooks` it passes, so a faulty hook
fails the evaluation instead of being collected. Neither a callback form of the option nor a
`simpleEval` that returns its state is built. The `eval-core` README's "Hook errors" section says
so, in the bullet that already sent readers to the state-first style; it now names the limit as
deliberate and gives the `'throw'` route too. What reopens it: a consumer that needs options-first
calls *and* collected hook errors, which neither route serves.

---

# F. Tooling and docs

<a id="f1"></a>
## F1 — No `configurations.ci` on the `test` target

**Package** signals **and** forms · **Kind** fix + decision · **Status** **Retired — fixed and
decided**, [`docs/gates/plan.md`](gates/plan.md) step 1, 2026-09-07

`modules/eval-core/project.json` gave its `test` target a `configurations.ci` block
(`ci: true`, `coverage: true`). Neither `modules/eval-signals/project.json` nor
`modules/eval-forms/project.json` had any `configurations` on `test` at all, so any CI job that
started asking for coverage per project would get it from one and not the others.

> **Premise corrected in execution: the failure was silent, not loud.** This entry said
> "`nx test <project> --configuration=ci` does not exist for two of three libraries", which
> implies the command fails. **It does not.** Measured with the block stashed and
> `--skip-nx-cache`: the command exits **0**, runs the full suite, and quietly emits no
> coverage — Nx ignores an unknown configuration rather than rejecting it. So a CI job asking
> for per-project coverage would have gone **green with no coverage** on two of three projects
> and reported nothing. That is worse than the entry described, and it is why the fix's exit
> criterion is "coverage is emitted" rather than "the command stops erroring".

**The entry this replaces named `eval-signals` only** — it was written in Phase 3 step 6, before
`eval-forms` existed, and nobody widened it when Phase 4 shipped a third project with the same gap.
Corrected here 2026-09-06 by reading all three `project.json` files.

Today's workflow runs `npm test` — plain `nx run-many -t test` — so nothing was red and nothing
was missing coverage that had previously been reported.

**Fixed**: both projects now carry the same block, and
`nx run-many -t test --configuration=ci` writes `coverage/modules/<project>/` for all three.

**Decided: no thresholds, not yet — and the baselines are why.** Measured 2026-09-07:

| Project | Statements | Branches | Functions | Lines |
| ------- | ---------- | -------- | --------- | ----- |
| `eval-core` | 82.44% | **67.95%** | 79.43% | 81.51% |
| `eval-signals` | 100% | 99.13% | 100% | 100% |
| `eval-forms` | 98.66% | 95.72% | 97.61% | 98.53% |

The spread settles it. A single workspace-wide threshold is either trivially met by the two
newer packages or immediately blocking for `eval-core`, whose branch coverage is 31 points below
its siblings'. Per-project thresholds would work, but setting three numbers from today's figures
draws three arbitrary lines that get lowered the first time one blocks somebody — and CI does
not run `--configuration=ci` at all today
([`.github/workflows/node.js.yml`](../.github/workflows/node.js.yml) runs plain `npm test`), so
adopting thresholds also means changing the workflow. That is a second decision with a second
owner.

**What would reopen it**: a decision to gate CI on coverage, which should be taken together with
the workflow change and per-project numbers rather than one workspace figure. `eval-core`'s 68%
branch coverage is the interesting number and is worth its own look — it is the package with the
`ROADMAP`-deferred defects, and low branch coverage is where an unfixed branch hides.

<a id="f2"></a>
## F2 — One `CHANGELOG.md` for three independently-versioned packages — **Retired, decided**

**Package** repo · **Kind** decision · **Status** **Retired — decided 2026-09-28: one changelog per
package**, `modules/<name>/CHANGELOG.md`, written by hand. The full `nx release` flow stays unadopted

There is one `CHANGELOG.md` at the workspace root and three packages that version separately. The
heading convention answers it well enough to read the file unambiguously: a release of a non-core
package is titled with the package name, `## [eval-signals 0.1.0]`. **Corrected 2026-09-28**: this
said `eval-core` keeps the bare `## [0.3.0]` form, which was true only up to 0.3.0. Every
`eval-core` heading from 0.4.0 onward is prefixed, `## [eval-core 0.4.0]`, so the bare form marks
only the pre-0.4.0 history.

Two things make it worth logging:

- **`eval-core`'s entries are the implicit case.** A bare `## [0.3.0]` means "eval-core" only by
  convention, and only because it got there first. Nothing enforces it.
- **It has already drifted from npm.** The changelog carries `## [0.2.3]`, `## [0.2.4]` and
  `## [0.2.5]` entries for `eval-core`; the registry's version list runs
  `0.1.102 … 0.2.1, 0.2.2, 0.3.0`. Those three were changelogged and never published. A reader
  treating the file as a release history is misled today, and the manual procedure has no step that
  would catch it. (Verified still present 2026-09-06.)

The fix is not obviously "split into three files". `nx release changelog` can maintain per-project
changelogs — but adopting it means adopting the full `nx release` flow, which is separately unmade
(see CONTRIBUTING, "Why publishing is still manual"), and it would have to be reconciled with the
existing single file rather than starting clean. Deciding that is the work.

Related: [F8](#f8), which is the same class of drift reaching the git tags.

**Decided 2026-09-28: one changelog per package.** Each package's entries moved to
`modules/<name>/CHANGELOG.md` with their text unchanged. Three things changed in the move: the
package prefix left each heading, relative links were re-based to the new location, and every
version that is not on npm was marked "(not published to npm)". The root `CHANGELOG.md` is now a
pointer to the three, plus a "Workspace (not published)" section for tooling changes that ship
in no package. The split was made **without** adopting `nx release`. Its layout is the one
`nx release changelog` writes, so the split does not stand in the way of adopting it later. The
flow itself is still unmade, for the reason CONTRIBUTING gives: no release has been cut through
it end to end.

A package-level `CHANGELOG.md` is **not** copied into `dist/`, so it does not reach the npm
tarball. ng-packagr's default assets are `LICENSE` and `README.md` only
(`write-package.transform.js`), and no `ng-package.json` here declares `assets`. The changelogs
are read on GitHub, as the root file was. Verified by building all three, 2026-09-28.
*(Superseded 2026-09-29: each `ng-package.json` now declares `"assets": ["CHANGELOG.md"]`, so
every package's changelog is copied into `dist/modules/<name>/` and ships in its tarball, first in
`eval-core` 0.6.1 and `eval-forms` 0.2.4. Its relative links into `docs/` do not resolve on npm;
they do on GitHub.)*

**The npm drift, checked against `npm view <pkg> versions` on 2026-09-28, was wider than recorded
above:**

| Package | Changelogged, not on npm | On npm, no entry |
| ------- | ------------------------ | ---------------- |
| `eval-core` | 0.1.0, 0.2.0, 0.2.3, 0.2.4, 0.2.5 | 0.1.104, 0.1.105, 0.1.106, 0.1.107 |
| `eval-signals` | none | none |
| `eval-forms` | none | none |

The five are marked in `modules/eval-core/CHANGELOG.md`, and its preamble names the four without
writing entries for them. The procedure gap this entry named is closed as a step rather than a
gate: CONTRIBUTING's release procedure now runs `npm view <pkg> versions` after publishing and
before tagging, and does not tag a version the registry does not list. Nothing checks mechanically
that a changelog heading matches a published version.

*Verified*: 21 release headings in the old file, 12 in `eval-core`'s, 4 in `eval-signals`' and 5
in `eval-forms`'. A throwaway script compared each old entry with its new copy, byte for byte
after resolving every relative link to a repository path. All 21 matched. The script failed on
a one-word edit, and on 7 entries when it compared links without resolving them.

<a id="f3"></a>
## F3 — Documented-symbol drift gate

**Package** core, signals **and** forms · **Kind** fix · **Status** **Retired — built, green,
and probed**, [`docs/gates/plan.md`](gates/plan.md) step 2, 2026-09-07

> **What shipped.** Five gate specs — four in step 2 and the fifth in step 5, see limit 2 —
> `modules/eval-core/src/public-api.spec.ts`,
> `modules/eval-signals/src/public-api.spec.ts`, and one per `eval-forms` entry point under
> `reactive/src/` and `signals/src/` — over an export-list reader built with the TypeScript
> compiler API, so type-only exports resolve (§ 1.1's `ExpressionRules` is asserted directly).
> The reader is triplicated, one copy per project, because `allow: []` on
> `@nx/enforce-module-boundaries` permits no cross-project helper import and § 6 gate 1 permits
> no non-spec file; see [`docs/gates/plan.md`](gates/plan.md) § 8.1 for what retires that.
>
> **The published/unpublished check found its five symbols on the first run**, exactly as § 3.2
> predicted: `ParserService`, `DiscoveryService`, `EvalContext`, `EvalScope` and
> `EvalScopeOptions` were exported, documented in the root `README.md`, and absent from
> `modules/eval-core/README.md`. All five are now documented in the package README — no
> exception list exists anywhere in the gate.
>
> **The published/unpublished check was removed on 2026-10-21, by Phase 10 step 5**, with the
> root README's other cases in `modules/eval-core/src/public-api.spec.ts`: the two root rows of
> the floor and resolution cases, and the case for its two-line imports. That step made the root
> `README.md` a landing page with no code (the
> [Phase 10 plan](documentation/phase-10-plan.md)'s D5), so each case would either have gone red
> or asserted over an empty import set. The relation it held, that nothing is documented only in the
> README that ships nowhere, was discharged by Phase 10 step 3, which made the package README
> `eval-core`'s whole documentation. The rename-drift half stays, over the package README. A D5
> case in the same file keeps the root README free of code, and the multi-line reader keeps its
> fixture case in `export-list.spec.ts`.
>
> **Three limits, all deliberate, and the first is the one to read before relying on this
> entry being closed.**
>
> 1. **Only identifiers inside an `import { … } from '@zvenigora/…'` statement are checked** —
>    which does **not** include this entry's own motivating example. `trackTime` is an
>    `EvalOptions` key, not an exported symbol, and appears in no import statement in any
>    README; the gate would have stayed green through the Phase 1 step 6 divergence described
>    below. What it catches is that divergence's *shape* for the subset that is imported by
>    name — which is how it found five real instances on its first run.
>
>    **The exported surface this leaves unwatched is [F10](#f10)**, opened rather than folded in
>    here: three `/reactive` symbols are documented in `modules/eval-forms/README.md` and named
>    in no import, so renaming them keeps every gate green. That is a coverage gap with its own
>    fix, not a caveat on this mechanism. **Fixed 2026-10-04**: every export is now named in a
>    code span of its package's README or allowlisted with a reason, which is F10's gate and not
>    this one.
>
>    **[F11](#f11) is the same shape one axis over**: each gate checks its README against **one**
>    specifier, so an import line naming a *different* `@zvenigora/…` package in a gated file is
>    scanned by nothing. Step 3 hit it for real and left an import out of
>    `modules/eval-signals/README.md` rather than print an unchecked one. F10 bounds which
>    symbols are checked; F11 bounds which specifiers. Both were found from inside the work, and
>    together they are what "the READMEs are gated" is entitled to mean.
> 2. ~~No gate covers the bare `@zvenigora/ng-eval-forms` specifier~~ — **discharged in step 5,
>    2026-09-09.** Step 2 declined that gate because no README imported through the bare
>    specifier, so it would have asserted over the empty set, and recorded the obligation here
>    and in `reactive/src/public-api.spec.ts`'s docstring rather than leaving it implicit.
>    [D10](#d10) created the subject — `modules/eval-forms/README.md:339` is now the first such
>    import — and the gate is `modules/eval-forms/src/public-api.spec.ts`. **All three
>    `eval-forms` entry points are gated**; nothing is owed here.
> 3. Nothing detects a **fifth** README that no gate reads; that is the plan's risk 7, a stated
>    refusal rather than an unfilled slot.

Not a defect in shipped behaviour; a gap in what the suite can catch.

**Assert that every symbol a README imports from `@zvenigora/ng-eval-core` is actually exported from
it.** Scan the fenced code blocks in **both** `README.md` and `modules/eval-core/README.md`, collect
the identifiers named in `import { … } from '@zvenigora/ng-eval-core'`, and assert each resolves
against the public API.

Scanning both is the point. The divergence Phase 1 step 6 had to correct was exactly a
published/unpublished split: `trackTime` was documented only in the root `README.md`, which ships
nowhere, so the one file a consumer installing the package can read was the one file the
documentation was not in. It also catches the higher-frequency case: a public symbol renamed or
removed while a README goes on naming it.

This is an **export-surface** assertion, so a `public-api.spec.ts` beside `src/public-api.ts` is its
natural home. **No such spec exists anywhere in the repo** (verified 2026-09-06), so this creates
one; the published surface has no direct test today, which is a second reason to add it.

> **Two findings from planning**, both in [`docs/gates/plan.md`](gates/plan.md). A runtime export
> list (`Object.keys` over a namespace import) is **blind to interfaces and type aliases**, and the
> READMEs document those today — `modules/eval-forms/README.md:555` names `ExpressionRules`, which
> is an `export interface`. So the obvious implementation false-fails on correct code on day one
> (§ 1.1), and the plan reads the export list with the TypeScript compiler API instead (§ 3.1).
> Separately, this entry is **scoped to `eval-core`** because it was written when that was the only
> package; there are now four READMEs and three packages (§ 1.4, § 3.2) — the same under-scoping
> [F1](#f1) carried.

**Deliberately excluded**: a block-count assertion ("the README contains N snippets"). It fires on
every legitimate addition, so its steady-state behaviour is to train people to bump the number
rather than investigate the failure.

### Considered and rejected: executing transcribed snippets

The larger version — mirroring each documented snippet as a test and asserting the output the README
prints — was written and run during Phase 1 step 6 (eight tests, all green) and then deleted.

A transcription is a **copy, not a reader**. It gates "the API behaves as documented", which the
suite already does; what it cannot gate is what the README actually says. The decisive evidence is
that **neither defect step 5 found would have been caught by it.** Both were missing declarations in
fragments — `### Compilation` passing an `options` it never declared, `### Evaluation with scope`
using an unconstructed `evalContext` — and a transcription is written to work. Anyone turning those
fragments into a runnable test declares the missing bindings without noticing.

That argument was later **reopened for `eval-forms` only** — see [F4](#f4), which is the narrower,
code-running gate and does **not** supersede this one.

<a id="f4"></a>
## F4 — README-execution gate for `eval-core` and `eval-signals`

**Package** core, signals · **Kind** fix (signals) / decide-then-maybe-drop (core) · **Status**
**Retired — three states, no pending work**, [`docs/gates/plan.md`](gates/plan.md) steps 3 and 4,
2026-09-08

> **Where each file landed.** The verdict is per file, not per package, because the two
> `eval-core` READMEs fail differently — the plan's binary was amended to allow it rather than
> the answer fitted to the form.
>
> | File | State |
> | ---- | ----- |
> | `modules/eval-signals/README.md` | **Gated** — step 3, `src/lib/readme-examples.spec.ts`, 7 cases over 9 `ts` blocks |
> | `modules/eval-core/README.md` | **Gated** — step 4, `src/lib/readme-examples.spec.ts`, 9 cases over **12** `javascript` blocks |
> | `README.md` (root) | **Assessed and dropped** — step 4, on the fragments |
>
> **The root README is a decision, not an omission**, and nothing here should be read as work
> still queued on it. Measured with the TypeScript parser: **0 of its 11 `javascript` blocks are
> runnable as printed and 9 do not parse at all** — a bare `...` line and
> `private service: EvalService;` outside a class body.
>
> The ground is **volume and ownership**: gating it means rewriting the opening style of 9 of 11
> blocks, a whole-file documentation rewrite [`plan.md`](gates/plan.md) § 8.3 keeps open as its
> own question; 2 of those 9 additionally carry interior `...` elisions that stand in for prose
> and cannot be completed without deleting what the document prints. Gating it *without*
> rewriting it would put the whole program into the substitution list of every case — F3's
> "considered and rejected" shape, where the transcription declares the missing bindings and
> nobody notices. **Not** because a fragment style makes gating impossible: the spec never
> consumes the README's opening line either way. See
> [`step-4-summary.md`](gates/step-4-summary.md) § 3, which corrects a first draft that gave
> "subtractive" as the reason — true of 2 of the 9 blocks, not of the file.
>
> **The package README was the opposite case**: 8 of 12 blocks parsed and needed only bindings
> the document already implied. The other 4 carried the same `private service:` shape — **three
> of them added by step 2 itself**, which recorded that they changed nothing; see
> [`step-4-summary.md`](gates/step-4-summary.md) § 2 and the correction in
> [`step-2-summary.md`](gates/step-2-summary.md) § 4. All four now open `const service =
> inject(X);`.

> **The `eval-signals` half shipped**, as
> `modules/eval-signals/src/lib/readme-examples.spec.ts`: seven cases over the README's nine `ts`
> blocks, with the two not covered named in the docstring and the reason given for each.
>
> **It found the defect the plan predicted, and a limit of value-transcription the plan did not
> name.** The defect: `Dependency introspection` printed `// 30` against identifiers the document
> never declared — fixed in the README, which now declares its own three signals. The limit,
> which is a property of the gate rather than an error in the document: `## Quick start`'s
> `// 40  — not recomputed` is a **behavioural** claim its printed value cannot discriminate,
> since a signal that *did* recompute produces 40 as well. The case asserts a recompute count
> beside it, listed as a substitution because the README prints no such number — and probed:
> made the resolver subscribe to every key and **only** that case went red, on the count, with
> the printed `40` still `40`.
>
> **The one-program condition was demonstrated, not asserted** — both halves. With the block
> restored to its bare identifiers and bound to the Quick start's fields, a per-block resetting
> fixture reported **green** on the wrong `// 30` while the one-program arrangement reported
> **red** (40 ≠ 30). The green half is the one that reproduces the Phase 4 trap, and it
> materialised.
>
> **The limit this gate keeps**, restated because it is easy to read a green suite as more:
> nothing connects a case to the block it mirrors except a human. Editing a printed value in the
> README alone does not turn anything red; what the gate catches is the *library* drifting from
> what a case transcribed. See [`docs/gates/step-3-summary.md`](gates/step-3-summary.md) § 4.
>
> **[F11](#f11) bounds this gate too**, and step 3 is where it surfaced: an execution spec
> substitutes its import line (§ 1.2), and the drift gate checks only the README's own
> specifier, so a **cross-package** import in a gated README is neither resolved nor run. That
> is why `## Using the adapter directly` names `EvalService`'s package in a comment instead of
> printing an import for it. With [F10](#f10), these are the two coverage limits this track
> found from inside the work rather than from planning.

`readme-examples.spec.ts` exists for `eval-forms/reactive` **and** `eval-forms/signals`, and for
neither other package (verified 2026-09-06). The five defects that justify the gate are in the other
two: two shipped in `eval-core`'s documentation in Phase 1, three in `eval-signals`' in Phase 3. So
the package with no record of a non-running snippet is the one gated, and the two with the record
are still on the review practice that missed them five times — each caught only by a later session
that happened to be reviewing documentation, and nothing makes that session happen.

Two pieces of work, not one.

**The soundness condition carries across unchanged: one case per continuous program, not one per
block.** A document whose sections run in sequence is one program, and its printed values are claims
about the state each block inherits. A per-block harness behind a resetting `beforeEach` executes a
*different* program and reports green for a document that is wrong as written. Phase 4 step 6 hit
this for real: a first draft split the worked example into a case apiece, went green, and hid a
`false` that § 4 had already driven to `true`. Split only where the document itself declares a fresh
start — `modules/eval-core/README.md` does exactly that between its `trackTime` section and its
hooks section, and does **not** between the `trackTime` blocks, whose second reads a `state` the
first declared.

**`eval-signals` is the easier of the two** and should go first. Its README is already written in
whole-unit blocks — a component class, then a sequence of reads and `set` calls against it — which
is the shape the gate wants.

> **Premise retired, 2026-09-07.** This entry also argued that "`eval-forms`' spec already imports
> `SignalContextWriteError` from it, so a consumer-shaped import through the published specifier is
> known to work from a spec folder." **Measured false for the case that matters.** That import
> works because it crosses *projects*; a spec inside `modules/eval-signals/` importing
> `@zvenigora/ng-eval-signals` is an `@nx/enforce-module-boundaries` error — *"Projects should use
> relative imports to import from other files within the same project"* — and the root
> `eslint.config.mjs` sets `allow: []`, so there is no exemption to reach for. The gate must import
> `../public-api`, which is a substitution against what the README prints and must be enumerated in
> the docstring. The conclusion (do `eval-signals` first) stands on its README's shape alone; see
> [`docs/gates/plan.md`](gates/plan.md) § 1.2 and § 1.3.

**Two further findings from planning**, both in [`docs/gates/plan.md`](gates/plan.md): this
README's blocks are one continuous program that reads `this.` outside any class body, so the spec
must supply a component instance (§ 1.3); and F3 and F4 read the same files, so a step that
completes `eval-core`'s fragments moves F3's input (§ 1.5).

**`eval-core` is the harder case, and it may not be gateable as written.** Its snippets are
fragments: `private service: EvalService;` followed by `...`, in both READMEs — and the two Phase 1
defects were *exactly* that shape. Fragments needing invented preamble are the condition under which
this gate stops being sound. Phase 4's answer was to complete the **document** rather than pad the
spec, but there the fragments were a handful of blocks; here it would mean rewriting the prevailing
style of both files, and the injected-service opening is load-bearing documentation in an Angular
library rather than an omission to be tidied away. So `eval-core`'s step decides that first, and the
drop rule applies without apology: **if it fights, it is dropped and the reason reported**, rather
than a harness built to prop it up. Whatever preamble a surviving spec does supply is **enumerated
in its docstring** — a blanket "self-contained" claim is how an unlisted substitution hides.

Both are narrower than [F3](#f3) and neither supersedes it: they run code, they do not read markdown.

<a id="f5"></a>
## F5 — The `js-sha256` peer range is locked to a dead minor

**Package** core · **Kind** decision · **Status** **Retired — decided and fixed 2026-09-29**;
released 2026-09-30 in `eval-core` 0.6.1, tagged 587ebf1. The peer range widened, not the dependency dropped

**Decided: widen.** `eval-core`'s peer range is now `^0.10.1 || ^0.11.0 || ^0.12.0 || ^1.0.0`, and
the workspace's own `js-sha256` moved from `^0.10.1` to an exact `1.0.0`. The in-repo hash was not
taken. The widening needed no source change, and `cache.ts`'s import is unchanged: 1.0.0 still
exports a named `sha256` with the same `(message) => string` shape, now behind an `exports` map with
separate ESM, CommonJS and Node entry points.

*Verified* 2026-09-29, on both ends of the range:

- **1.0.0**: the full gate green, with the counts unchanged (`eval-core` 1076). `lint` includes
  `@nx/dependency-checks`, which accepts the new range against the installed 1.0.0. The built
  bundle still imports `{ sha256 } from 'js-sha256'`, and every `.d.ts` is byte-identical to a
  build before the change. 1.0.0's `sha256(':1 + 2 * a')` equals Node's `crypto` SHA-256 hex, so
  cache keys do not change.
- **0.10.1**, installed with `--no-save`: `nx test eval-core --skip-nx-cache` green, 1076 in 58
  suites. Then restored to 1.0.0.

The two middle minors, 0.11.x and 0.12.x, were not installed. Their changelog entries are bug
and packaging fixes.

`npm audit --package-lock-only` reports the same 10 findings (7 moderate, 3 high, in `js-yaml`,
`undici` and `webpack-dev-middleware`) before and after the bump. None is in `js-sha256`.

**The entry as it stood:**

`modules/eval-core/package.json:20` declares `js-sha256: ^0.10.1` as a peer. Because the package is
still `0.x`, a caret range there is locked to the **minor**, so `^0.10.1` admits `0.10.x` and nothing
else. Upstream has since published `0.11.0`, `0.11.1`, `0.12.0` and `1.0.0`, and `1.0.0` is `latest`
— so every version a consumer would naturally reach for is outside the declared range.

The peer is real, not vestigial. There is exactly one call site —
`modules/eval-core/src/lib/internal/classes/common/cache.ts:53`, which hashes a `namespace:value`
template string into a cache key.

**What a consumer sees.** A clean `npm install` is fine: npm's automatic peer installation picks
`0.10.1`. The failure is the *other* order — a consumer whose tree already contains `js-sha256@1`
gets an `ERESOLVE overriding peer dependency` warning naming `@zvenigora/ng-eval-core`, and npm keeps
their version, so the library runs against a major it never declared. A warning rather than an error.

**The decision.** Widening to `^0.10.1 || ^0.11.0 || ^0.12.0 || ^1.0.0` needs the `sha256` call
signature checked against `1.0.0` first. The alternative is to stop depending on a hash library for
what is a cache key: the value is never persisted, compared across processes, or relied on for
integrity, so a non-cryptographic hash computed in-repo would remove a peer dependency from the
published surface entirely, and the one call site makes that a contained change. Either way it alters
an exported package's `peerDependencies`, so it needs a `CHANGELOG.md` entry and a version bump.

<a id="f6"></a>
## F6 — CONTRIBUTING's "Code style" describes a config that never existed here

**Package** repo · **Kind** decision (editorial) · **Status** **Retired — fixed 2026-09-26**; the
table replaced by a paragraph that points at the configs

*Fixed* 2026-09-26, taking the second option below: the dead link and the thirteen-rule table
are gone, and "Code style" is now one paragraph naming the four `eslint.config.mjs` files, the
`@nx` flat presets each layer spreads, the three rules the configs add themselves (module
boundaries by scope tag, the `zvenigora` selector prefixes, `@nx/dependency-checks`), and
`npm run lint`. Each claim was checked against the four configs, the `tags` in each
`project.json` and the root `package.json`'s `lint` script before it was written. It
deliberately does not enumerate the rule set, for the reason the last paragraph gives. *Verified*:
`CONTRIBUTING.md` no longer mentions `.eslintrc.json`; every file it names exists; lint green.

*As recorded:*

`CONTRIBUTING.md:42` linked to `.eslintrc.json`. That file does not exist —
Phase 1's tooling work replaced it with flat config, and the workspace now has four:
`eslint.config.mjs` at the root and one per module. The link is dead.

The thirteen-rule table beneath it is the larger problem, because it reads as authoritative and is
not. **None of its thirteen rules appear in any of the four configs** — not `semi`, `curly`,
`brace-style`, `spaced-comment`, `no-dupe-keys` or any of the rest. What the configs actually enforce
is a different kind of thing: the `@nx` flat presets, `@nx/enforce-module-boundaries` with the
`scope:core` / `scope:signals` / `scope:forms` tag constraints, the `zvenigora` selector prefixes, and
`@nx/dependency-checks`.

Misleading rather than merely stale, because two rows tell a contributor to write code the repository
does not contain:

- `brace-style: [1, "stroustrup"]` requires `else` on its own line. `eval-core`'s sources have 57
  occurrences of `} else` and none of the Stroustrup form.
- `no-mixed-spaces-and-tabs: [1, "smart-tabs"]` is described as "tabs for indentation". No file under
  `modules/eval-core/src` is tab-indented; 109 are space-indented.

The decision is what should replace it. Enumerating the real rule set reproduces the same drift one
migration later, and most of it is inherited from presets rather than chosen here. Pointing at
`eslint.config.mjs` and saying "run `npm run lint`" is honest and much shorter, but loses the
commentary the section was written to provide. That choice is the work.

<a id="f7"></a>
## F7 — An intermittent Jest worker-teardown warning with no established locus

**Package** — · **Kind** fix · **Status** **Retired — fixed 2026-10-04**; ships in no package.
Was Open, its locus corrected 2026-09-09 from an `eval-core` property to the test runner

*Fixed* 2026-10-04: `jest.preset.js`, the `preset` all three projects' `jest.config.ts` name,
sets `maxWorkers: 1`. No `project.json`, no `ci` configuration of a `test` target and no CI step
sets `maxWorkers` or `runInBand`, so nothing overrides it. `npx jest --showConfig`, run in each
project as the inferred `test` target runs it, reports `maxWorkers` 1 for all three, where the
commit before reports 19 on the 20-core machine it was measured on.

**The mechanism**, read from the installed source. The `test` target runs `jest`, which is the
workspace's `jest` 30.3.0, and its `jest-runner` 30.3.0 loads its own copy of `jest-worker`
30.3.0:

- To end a run, the worker pool sends each worker an end message and starts a 500 ms timer. A
  worker still alive when the timer fires is killed, and `jest-runner` prints `A worker process
  has failed to exit gracefully and has been force exited`. The 500 ms is a module constant,
  `FORCE_EXIT_DELAY`, and `jest-runner` 30.3.0 passes the pool no option that changes it.
- A worker does not exit when it is told to. It stops listening for messages, and Node exits it
  once nothing is left pending. So a worker on a contended machine can miss the 500 ms with no
  handle leaked at all.
- Uncapped, each project starts one worker per core minus one, and `nx run-many` runs the
  projects side by side. The gate therefore ran three pools at once, each sized for the whole
  machine.
- With `maxWorkers` 1, Jest's scheduler runs every test file in band, in Jest's own process, one
  after another (`shouldRunInBand` in `@jest/core`), and builds no pool. No worker exists to be
  killed, so the warning has nothing to report.

**A second copy of Jest is installed, and it makes the delay configurable.** `@nx/jest` 23.2.1
brings `jest-config` and `jest-runner` 30.5.2, with `jest-worker` 30.5.1. In that line the delay
is `workerGracefulExitTimeout`, a config option that defaults to 500 and that `jest-runner` 30.5.2
passes to the pool. The `test` target does not run that copy. Raising the workspace's `jest` to
30.5 and the delay with it would have been the other fix. It keeps the workers, and with them the
contention measured below.

*Measured* in a 2-core sandbox, with all three suites at once. With 6 workers each, the run took
over 10 minutes: workers were killed for lack of memory, and tests timed out. With 1 worker
each, it took 37 s, all green. `eval-core` on its own took 28 s with 1 worker and 21 s with 2.

**What it costs** depends on the machine. A project run on its own gives up its own
parallelism: on two cores, `eval-core` took 28 s in band against 21 s on two workers. Under
`run-many` the three projects still run side by side, one process each, and that can win
outright. On the 20-core Windows machine the fix was made on, the gate took 41.5 s with 19
workers a project, and 19.3 s in band.

**What it does not do** is show that no spec leaks a handle. In band, a leaked handle keeps
Jest's own process alive instead of a worker, and Jest prints `Jest did not exit one second after
the test run has completed`, so a real leak now shows up instead of being killed with its worker.

*Verified*: `npx jest --showConfig` in each project, as above. The last gate before the change
printed the warning once, in `eval-core:test`'s block; the gate at the fixing commit printed it
no times, and no spec failed when run in band.

**The entry as it stood:**

**What it is, as measured today.** `A worker process has failed to exit gracefully` appears
**intermittently under `nx run-many`, and does not reproduce for any project run on its own.**
Measured on this tree, 2026-09-09, every run with `--skip-nx-cache`:

| Command | Warnings |
| ------- | -------- |
| `nx test eval-core` (with and without the new spec) | **0**, twice |
| `nx test eval-signals` (with and without the new spec) | **0**, twice |
| `nx test eval-forms` | **0** |
| `nx run-many -t test --parallel=1` | **0** |
| `nx run-many -t test --output-style=stream` | **0** |
| `nx run-many -t lint test build` | **2** on one run, then **0** on the next three |
| two `nx run-many` invocations racing each other | **0** and **0** |

So it fired twice in roughly a dozen runs, in a multi-target parallel run, and every attempt to
pin it since — including the same command, and including deliberately loading the machine —
came back clean.

**New observation, Phase 2 step 5, 2026-09-14: it fired once under `nx run-many -t lint test`, a
command the table above records as untested rather than as zero.** One firing, on the step's
baseline run; all targets stayed green; two later `nx run-many -t lint test build` runs in the same
session came back clean. It was **not** captured with `--output-style=stream`, so the emitting task
is still unattributed and this adds no locus.

**Recorded rather than folded into the table, because one firing overturns nothing** — the table's
rows are repeated measurements and this is a single observation of a command they do not cover. What
it does establish is that the symptom is not specific to the three-target form: `lint test` is
enough, so the common factor remains *multi-target `run-many`* rather than `build`. The entry's
locus has already been corrected once on the strength of a claim nobody re-ran; a second wrong
claim inherited from a single run is exactly what that correction was about, so this stays a dated
note beside the table and not a row in it.

**Observed 2026-10-03, Windows 11, in the `.claude/worktrees/c1` worktree: two runs of
`$env:NX_WORKSPACE_ROOT_PATH = '<worktree>'; npx nx run-many -t lint test build --skip-nx-cache --output-style=static`**
(PowerShell; the override because the session's environment set `NX_WORKSPACE_ROOT_PATH` to the
main checkout, which nx would otherwise have run). The first, before `f05ced9`, printed the
warning inside `eval-signals:test`'s block of the static output and inside `eval-core:test`'s; the
second, before `cfe9d42`, inside `eval-core:test`'s only. Every target was green both times. The
C1 batch's third gate run printed it for both `eval-signals:test` and `eval-core:test`, as that
batch reported it; not re-measured here.

> **What this replaces.** The entry said: "Confined to `eval-core` — confirmed by running each
> project separately." **That does not hold today**: run separately, `eval-core` is the *quietest*
> of the three, at zero. Either the attribution was made under conditions this tree no longer
> reproduces, or a single clean per-project run was read as confirmation of a locus. The claim
> travelled through twelve summaries without anyone re-running it, which is the same failure the
> entry itself is about.

**Say what it now is, not only what it is not.** These are two different investigations and only
the first is a library defect:

- **"`eval-core` leaks a handle"** — a timer or listener a spec leaves behind. This is what the
  entry used to assert. **The evidence against it is that a leak of that kind is deterministic**:
  it would fire on `nx test eval-core` alone, every time. It does not fire there at all.
- **"Something about parallel execution surfaces a Jest worker that misses its exit window"** —
  which is where the observations actually point, and which **may be no package's defect**. Under
  `run-many` several Jest instances contend for the same cores; a worker that has finished its
  work but does not exit within Jest's grace period is force-exited and reported exactly like a
  leak. That is a **tooling and scheduling question — Nx's task parallelism against Jest's worker
  teardown** — not an expression evaluator's.

**What this means for the timebox.** [`docs/gates/plan.md`](gates/plan.md) § 4 step 5 opens F7
with `nx test eval-core --detectOpenHandles`. **That command is aimed at a run that does not
exhibit the symptom**, so it will report nothing and the box will be spent proving the absence of
a leak nobody has evidence for. Amended there to say so.

**The honest recommendation is that step 5 should not spend its box here.** F7's own drop rule —
"if it is not identified within the step, stop, write what was ruled out, and leave it open" — is
already satisfied by this entry: the measurements above *are* what was ruled out, and they were
cheap because they were run against a symptom rather than a suspect. What would change that is a
**reproduction**, not another hunt: if someone catches it firing, capture the run with
`--output-style=stream` so the emitting task is attributed, and record the command and the
machine. Until then there is no locus to investigate, and an unattributed intermittent warning in
a build tool is not work this repository owes anyone.

**Not closed, and deliberately not.** It is real, it has been seen repeatedly across phases, and
"cannot reproduce today" is not "does not happen". What changed is that the entry no longer names
a package that the evidence does not support.

**Carried in twelve step summaries and never once promoted to an entry**, from
[`signals/step-4-summary.md` § 5.2](signals/step-4-summary.md) through
[`forms/phase-6-step-6-summary.md` § 4.3](forms/phase-6-step-6-summary.md), each time as
"pre-existing; carried unchanged". Twelve sessions noticed it and none owned it, which is [A8](#a8)'s
failure mode in a lower-stakes register: a note that travels forward is not a note that gets acted on.

~~Most likely an open handle — a timer or a listener a spec leaves behind. `--detectOpenHandles` is
the first step.~~ **Superseded by the measurements above**: `--detectOpenHandles` on a run that
does not warn reports nothing, and "most likely an open handle" was a guess that hardened into a
locus over twelve restatements.

<a id="f8"></a>
## F8 — The release tag step has no forcing function, and ships with a silencer

**Package** repo · **Kind** fix · **Status** **Retired — fixed 2026-10-04**; ships in no package.
Was Premise retired 2026-09-16, when the ten missing tags were written, with the mechanism
untouched. Opened 2026-09-06 as "`eval-forms@0.2.0` is untagged, and CLAUDE.md describes a
pre-Phase-6 repo"

*Fixed* 2026-10-04, taking two of the three candidate fixes the entry listed: the silencer is
gone, and a check gates the tags.

- **The silencer.** `fallbackCurrentVersionResolver: "disk"` is removed from all three
  `project.json`s, so `nx release version` resolves each project's current version from its tag,
  and fails without one instead of falling back to the manifest.
- **The forcing function.** `tools/release-tags.mjs` runs in the root project's `test` target,
  after `tools/doc-links.mjs`, so `npm test`, CI and the gate all run it. For every row of
  [`backlog.md`](backlog.md)'s Publication status table, the tag `<project>@<version>` must exist,
  where the project is `eval-core`, `eval-signals` or `eval-forms` by the row's package. Where the
  row's notes name a commit after "Tagged", the tag must point at a commit starting with that SHA,
  and where they name a tag, it must be the row's own. A checkout with no release tags at all fails
  with a hint to run `git fetch --tags`, rather than skipping. CI's `actions/checkout` now has
  `fetch-depth: 0`, without which it would be exactly that checkout.
- **Where it bites.** CONTRIBUTING's Releasing step 6, the post-publish commit, writes the
  Publication status row, so that commit is red until the tag exists. CONTRIBUTING now says so.
  The check keys on the register rather than on the manifests: a version bumped in a
  `package.json` and not yet published has no row, so it needs no tag yet.

*Measured* at the commit that built it: 23 rows, 33 release tags in the repository, and every row
naming the commit its tag points at. The check passed on all 23.

*Verified*, each probe reverted:

| Probe | Output, exit 1 every time |
| ----- | ------------------------- |
| A row for `@zvenigora/ng-eval-forms` 0.9.9, which has no tag | `docs/backlog.md:80: @zvenigora/ng-eval-forms 0.9.9 is published, and there is no tag eval-forms@0.9.9` |
| `eval-forms` 0.3.0's row naming 1234567 instead of 0c3299e | `docs/backlog.md:79: eval-forms@0.3.0 is at 0c3299e, and the row says 1234567` |
| `eval-core` 0.5.0's row naming `1111111` instead of `` `016a313` ``, a backticked SHA | `docs/backlog.md:94: eval-core@0.5.0 is at 016a313, and the row says 1111111` |
| `eval-forms` 0.3.0's notes naming `eval-forms@0.2.9` | `docs/backlog.md:79: the notes name eval-forms@0.2.9, and the row is eval-forms@0.3.0` |
| A clone with `--no-tags --depth 1`, which is CI's checkout without `fetch-depth: 0` | the hint, naming no row, since none is at fault |

The first two ran together and each named its own row; the line numbers are the register's at the
time of the probe.

**What it does not do.** It does not check that a version was published: the row is the claim,
and CONTRIBUTING's step 4, `npm view` before tagging, is still what checks that. Nor does it write
the tag. The third candidate fix, tagging inside whatever runs the publish, was not taken, because
publishing is still manual.

**The entry as it stood:**

Two drifts between what the repository says about itself and what it is, both found 2026-09-06.

**The missing tag.** `CLAUDE.md` states each published package carries a `<name>@<version>` git tag.
`git tag --list` has `eval-core@0.3.0`, `eval-forms@0.1.0` and `eval-signals@0.1.0`. There is **no
`eval-forms@0.2.0`**, although `modules/eval-forms/package.json` says `0.2.0` and `CHANGELOG.md`
carries a dated `## [eval-forms 0.2.0] - 2026-09-06` entry. Either the tag was missed or 0.2.0 has not
actually been published; the release procedure has no step that distinguishes those, which is the same
gap [F2](#f2) describes reaching the changelog.

**`CLAUDE.md` described the repo as it was before Phase 6 — corrected 2026-09-06, this half is
done.** It had said that `docs/forms/phase-6-plan.md` "does not exist yet" and that writing it was
Phase 6's first deliverable (the file exists and runs to 3,420 lines); that `eval-forms` was
"Published at 0.1.0, by Phase 4" with the `/signals` entry point "designed and not built"; and
that Phases 1, 3 and 4 were the complete set. All three are now accurate, the "active plan"
pointer says there is none, and its three pointers into `ROADMAP.md`'s moved sections now cite
backlog IDs.

That half mattered more than an ordinary stale doc: `CLAUDE.md` is loaded into every session's
context, so each new session started from a description of the repository one phase behind, and
the "active plan" pointer aimed at a document the same file said did not exist.

**Open: the tag, and whether 0.2.0 is actually on npm.** — *the tag half is done; see the closing
note. Whether each version is on npm is untouched by tagging and remains unanswered.*

**Widened by Phase 2, 2026-09-16 — it is now three missing tags, not one.** The phase released
`eval-core` **0.4.0** (step 6) and, in step 7, `eval-signals` **0.1.1** and `eval-forms` **0.2.1**.
None of the three is tagged, so `git tag --list` still ends at the same three tags it had before
Phase 2 opened while three `package.json`s have moved past them.

The entry's original question — *was the tag missed, or was the version never published?* — is now
asked of four versions at once, and Phase 2 cannot answer it for its own three: this branch is
unmerged and nothing has been published from it.

**The mechanism, checked rather than guessed — and it is not "nobody wrote the procedure down".**
That was the natural reading and it is wrong:

- **The procedure is specified.** [`CONTRIBUTING.md`](../CONTRIBUTING.md) step 4 says to tag and
  push, gives the `{projectName}@{version}` format, gives the `git tag -a` command, and states the
  constraint that the commit must be the one the artifact was built from.
- **It was followed, once per package.** `eval-core@0.3.0`, `eval-forms@0.1.0` and
  `eval-signals@0.1.0` all exist. This is not a step nobody has ever performed.
- **All three `project.json`s read those tags** — `currentVersionResolver: "git-tag"` — so the
  tags are load-bearing input to the next release's version, exactly as CONTRIBUTING says.
- **And every release since has skipped it**: `eval-forms@0.2.0` from Phase 6, and Phase 2's
  `eval-core@0.4.0`, `eval-signals@0.1.1`, `eval-forms@0.2.1`. Four consecutive releases across
  two phases.

**So what is missing is not a writer but a forcing function — and there is an active silencer.**
`fallbackCurrentVersionResolver: "disk"` means a missing tag never fails anything: the resolver
falls back to the manifest, the next release computes a plausible version, and the configuration
that was supposed to depend on tags keeps working without them. A step that is documented,
manual, unenforced, and whose omission is *masked by design* will be skipped, and was — four times.

That is a sharper finding than "remember to tag", and it points at a different fix. Options, in
rough order of cost: have the release procedure fail loudly when the tag it is about to read does
not exist (drop or condition the disk fallback); or add the tag write to whatever runs the publish,
so the two cannot separate; or gate it, in the shape [F3](#f3) and [F4](#f4) took — a check that
every version in a `modules/*/package.json` has a corresponding tag. The last is the only one that
catches the four already missing.

**The tag backlog is empty as of 2026-09-16, and nothing above it changed.** Ten tags were written
and pushed: seven retroactively — `eval-core@0.1.104`, `@0.1.105`, `@0.1.106`, `@0.1.107`, `@0.2.1`,
`@0.2.2` and `eval-forms@0.2.0` — and three for the versions released this week, `eval-core@0.4.0`,
`eval-signals@0.1.1` and `eval-forms@0.2.1`. All sixteen tags in the repository are on the remote,
and every version in the three `modules/*/package.json` manifests and every released version in
`CHANGELOG.md` now resolves to one.

**That closes the arrears, not the entry.** The three current versions were tagged *because the gap
was noticed during the release*, not because anything required it — the same manual, unenforced step
this entry is about, performed once more by a reader who happened to be looking. The diagnosis above
stands **unchanged**: the procedure is specified in [`CONTRIBUTING.md`](../CONTRIBUTING.md) step 4,
it is understood, and it has no forcing function. `fallbackCurrentVersionResolver: "disk"` is still
set in all three `project.json`s and still means a missing tag fails nothing. **The three candidate
fixes are unchanged and none has been adopted** — with one clause now spent: the gate was the only
option that caught the versions already missing, and those have been caught by hand instead, so it
would now be adopted to stop the *next* omission rather than to clear a backlog. The next release
skips the step exactly as easily as the last four did.

**The three release tags point at `7935a78`, Phase 2's closing commit, and the artifacts were built
from `615cd49`.** Recorded so the deviation is findable rather than read later as a discrepancy:
`615cd49` is the `npm audit fix` that follows it and touches **`package-lock.json` only** (one file,
+73/−103), so the published bundles are byte-identical either way and no consumer is affected.
CONTRIBUTING step 4 nonetheless says the commit must be the one the artifact was built from, and
these three are one commit behind it. The seven retroactive tags are not part of this: each points
at its own historic commit and is correct.

<a id="f9"></a>
## F9 — No gate on document cross-references — **Retired, fixed**

**Package** repo · **Kind** fix · **Status** **Retired — fixed 2026-09-28**: `tools/doc-links.mjs`,
the workspace root's `test` target. Considered and deferred by
[`docs/gates/plan.md`](gates/plan.md) § 8.4, step 2, 2026-09-07

**The gate.** `tools/doc-links.mjs` reads the tracked `*.md` files (`git ls-files`) using only Node
built-ins. It resolves every relative `](path)` and `](path#anchor)` link, and every `#anchor`-only
link. The target file must exist relative to the linking file. The anchor must be a GitHub heading
slug (with `-1`, `-2` for duplicates) or an explicit `<a id>` in the target. A `#L…` anchor on a
`.md` target is an error, because GitHub renders no line anchors in markdown. A `#L…` anchor on any
other file is checked against the end of the file only. Links in fenced blocks and inline code,
links with a scheme and reference-style definitions are skipped. A broken link prints
`file:line: target — reason` and exits 1.

*Widened* 2026-10-23 by [F25](#f25), so the paragraph above describes the gate as built, not as it
runs. It also reads untracked files git does not ignore, naming them; it resolves a link with a
scheme when it is an absolute link into this repository's tree at `master`, and skips and counts
any other URL into the repository; it resolves every link in `tools/published-links.txt`, which
lists what published READMEs print; and it fails on a file under `docs/` that `docs/README.md` does
not link.

**Where it lives, and why § 8.4's objection no longer holds.** It is the `test` target of the
workspace root, `@zvenigora/ng-eval`, declared in the root `package.json`'s `nx.targets` as
`node tools/doc-links.mjs`. So `nx run-many -t test`, `npm test` and CI all run it, with no project
filter to add. § 8.4 deferred it because it had no natural project, and folding it into
`public-api.spec.ts` would have put two unrelated claims behind one name. [§ 8.1](gates/plan.md)
had also measured that a spec outside a project runs under no `nx test` target. All three
assumed the gate had to be a Jest spec in one of the libraries. The root has been an Nx project
all along, with only `nx-release-publish` on it, so a plain Node target there makes its own claim
under its own name. Its scope, every tracked `*.md`, matches the project's scope, the whole
workspace. It needs no Jest config and no helper import across the boundary rule. It is
uncached, so it has no `inputs` to keep right.

**Measured before it was built**, on 2026-09-27: 115 files and 970 links, 5 of them dangling and
all 5 missing anchors. Three were `.md#L…` line anchors whose lines had drifted: 661 → 682 in the
`eval-forms` README, 555 → 576 there, and 102 → 103 in the `eval-signals` README. Two were
heading slugs written by hand that never matched: `step-8--f14s-four-comment-sites` from 03b5923,
and `…030--050…` from 737ebab, where GitHub renders `…030-050…`. All five are fixed by the commit
that added the gate, which pointed the three line anchors at the headings now holding the cited
text. **The slugger was compared against GitHub, not trusted.** Every heading in the 7 files that
anchors point into (265 headings) matched GitHub's rendered `id`s. That comparison caught one bug
before the gate shipped: `_` inside a code span was being stripped as emphasis, which broke the
[R1](#r1) heading. A full scan takes about 80 ms, and about 180 ms through `nx`.

**What it does not see, and why neither is gated.**

- **Line-anchor drift into source files.** A `#L…` anchor into a `.ts` file passes as long as the
  line exists. Blaming each linking line and comparing the cited line then and now found **46 of 88
  drifted** on 2026-09-27. Of those, 38 are in design records (36 in
  [`statements/phase-2-plan.md`](statements/phase-2-plan.md), 2 in [`a20/plan.md`](a20/plan.md)),
  which cite the code as it was when they were written and are left that way by design. The other
  8 are in this register, and were re-pointed 2026-09-28:
  - 4 moved to where the cited code now lives ([A2](#a2)'s two chains, [A4](#a4)'s `getKey`, and
    [A7](#a7)'s prior-scopes loop, whose original range had started three lines early).
  - 3 became SHA-pinned links to `ef5ac2b`, because the code they cite is gone ([A9](#a9)'s two
    unguarded push sites, and [B2](#b2)'s `console.log`).
  - 1 was left alone. [R1](#r1)'s export is still on line 12, and the line only gained
    `EMPTY_COMPLETION`.

  That last one is also a limit of the measurement itself: a changed line can still hold the code
  it cites, so 46 overstates the real drift. The check needs history to run: about 4.7 s, and it needs the full
  history. CI's `actions/checkout@v5` makes a depth-1 clone, where blame cannot attribute a
  line. It also cannot tell drift that is wrong from drift a record is meant to have. So it stays
  a measurement, not a gate. A live document that cites code should use a heading anchor or a
  SHA-pinned link.
- **References that are not links.** The "Track 1 / Track 2" instance below had no link syntax,
  so there was nothing to resolve. A label is not machine-checkable. The guard is the
  convention this entry already recorded, that scope rows cite entry IDs.

*As recorded before the fix:*

Nothing resolves a `](path#anchor)` link in this repository's documents against the filesystem or
against the target's headings. The evidence for wanting one is this register's own history: the
commit that created it shipped **two links to a section it had not written** — in the commit
arguing that dangling cross-references are how [A8](#a8) stayed invisible for five phases
([R4](#r4)). The documents here cite each other heavily and by anchor, so the failure is
available on every edit.

**Why it was deferred rather than folded into step 2**, now that the machinery exists and can be
compared rather than guessed at:

- **It shares almost nothing with the drift gate.** The part that was the unknown — the
  TypeScript export-list reader — is no use to a link checker, which needs `fs` and a
  heading-to-anchor slugifier. What would be shared is the markdown scan, which is nine lines.
  "The same shape of scan over the same files" turned out to be the weakest half of the argument.
- **It is a different claim.** F3 guards the public API surface; this guards document integrity.
  Folding it into `public-api.spec.ts` would put two unrelated claims behind one name, and the
  first person to see that spec red would learn nothing from its name.
- **Its scope is wider than anything in Track 3** (the documentation gates,
  [`docs/gates/plan.md`](gates/plan.md)) — `docs/` is 20+ files against four READMEs —
  and it has no natural project to live in, which is the same constraint that settled § 8.1.

**Not deferred on cost.** One cold export-list read measures 344 ms (`eval-core`) and 210–235 ms
for each other entry, so the gate this would join is well under a second in total.

**First concrete instance, 2026-09-13 — and it is the argument this entry was missing.** Until now
the case rested on [R4](#r4), two links to a section that was never written: a *broken* reference,
which a reader notices. This one is worse, because nothing about it looks broken.

[`statements/phase-2-plan.md`](statements/phase-2-plan.md) § 2 excluded work with the row
*"Everything in `docs/backlog.md` Track 1 / Track 2 — not this phase's subject"*. **This register
has no Track 1 and no Track 2.** All three Tracks were a sequencing suggestion made in
conversation — 1 the error-identity group ([A4](#a4), [A5](#a5), [A6](#a6), [A7](#a7), [C3](#c3)),
2 the write policy ([C1](#c1), [C2](#c2)), 3 the documentation gates — and only the third was ever
written down. The plan then cited all three as though the reader could look them up.

Provenance, and each step of it is ordinary:

1. **It entered through the commit that introduced the plan** — `2177df1`, which `git log -S "Track 1"`
   identifies as the only commit in this repository's history to add the phrase. Not inherited from
   an older layout, not left behind by a rename: written new, in a document being written carefully.
2. **It was repeated as fact.** The reference was read and summarised downstream, including in this
   session's own reporting, as though it named a structure — which is how a phrase gets a second
   citation without ever acquiring a first.
3. **It survived because a phrase that looks like a citation is not one.** "Track 1 / Track 2" has
   the shape of a reference to a document that has sections, in a row whose whole job was to
   exclude work. It is not a `](#anchor)` link, so no link checker of the kind proposed above
   would have resolved it either — see the scope note below.
4. **Half the family resolves, which is what made the other half invisible.** "Track 3" *is*
   recorded here — glossed beside the document list at the top of this file, and the title of every
   [`docs/gates/`](gates/plan.md) document. A reader who spot-checks the label finds it. One member
   of a label family resolving lends the others the appearance of resolving, and the check stops
   there.

**What this instance changes about the gate.** The failure mode is not a dead link but a **live
reference to a structure that does not exist**, and the proposed checker resolves paths and
anchors — it would have caught this only if the plan had written the exclusion as a link, which is
itself the lesson: *a document that excludes work should name the entries, because a named entry is
checkable and a label is not.* So this instance argues for two things rather than one — the link
checker as specified, and a convention that scope rows cite IDs. The second is free and is applied
in the plan, where the row now names A4–A7, C3, C1 and C2 directly.

**Corrected**: the § 2 row names the entries, with the provenance recorded beside it. `CLAUDE.md`
was checked and never carried the phrase.

**What it would take**, for whoever picks it up: resolve every `](relative/path)` against the
filesystem, and every `#anchor` against the headings of the target file, over `docs/**/*.md` plus
the four READMEs. The anchor half is the one with a real decision in it — this repository writes
some anchors as explicit `<a id="…">` tags and relies on generated heading slugs elsewhere, so a
checker must handle both or it will false-fail on correct links, which is the shape
[F3](#f3) § 1.1 rejected.

<a id="f10"></a>
## F10 — The drift gate covers documented-**and-imported** symbols, not documented ones

**Package** core, signals **and** forms · **Kind** fix · **Status** **Retired — fixed
2026-10-04**; ships in no package. Was Open, the coverage gap [F3](#f3) left behind, opened
2026-09-08

*Fixed* 2026-10-04, in the entry's "sound and larger" shape: every export is documented, or listed
with a reason. In each `export-list.spec.ts`, **documented** means the export's name appears in a
code span of that package's README. The span is inline, outside any fenced block, and the name
must not follow a `.`, so `` `service.parse(expr)` `` names `service` and not the exported
function `parse`. An export no code span names must be in a per-package allowlist in the same
spec, with one reason from a fixed set:

| Reason | Meaning |
| ------ | ------- |
| `signature-type` | A type met only through a documented symbol's signature: a parameter, an option, a return value, an event, or an element of one |
| `function-form` | A free function a documented service method wraps, or the default that method uses |
| `example-only` | Named in one of the README's fenced code examples, and in no code span |
| `building-block` | A general-purpose class the evaluator is built from, its type, or a helper over it |
| `unused` | Referenced by nothing in the workspace beyond its own declaration and the barrels |

Every allowlist entry must also still be exported, so the list cannot outlive what it excuses.
`eval-forms`' gate reads its three entry points' exports as one surface, because one README
documents all three.

*Measured*, at the commit that built it:

| Package | Exports | Named in a code span | Allowlisted | `signature-type` | `function-form` | `example-only` | `building-block` | `unused` |
| ------- | ------: | -------------------: | ----------: | ---------------: | --------------: | -------------: | ---------------: | -------: |
| `eval-core` | 76 | 12 | 64 | 26 | 9 | 1 | 11 | 17 |
| `eval-signals` | 7 | 6 | 1 | 1 | 0 | 0 | 0 | 0 |
| `eval-forms`, three entry points | 15 | 15 | 0 | 0 | 0 | 0 | 0 | 0 |
| **Total** | **98** | **33** | **65** | **27** | **9** | **1** | **11** | **17** |

`eval-core`'s package README names twelve of its exports and defers the rest to the repository
README, which ships nowhere. That is why its list is long, and why it is the list F3 found the
first five of. The three `/reactive` symbols this entry measured, `createControlSource`,
`FormBinding` and `FieldSchema`, are each named in a code span and so are gated now.

**The seventeen `unused` are [B5](#b5)**, opened from this step rather than decided in it.

*The bound*, recorded as this entry's fix was asked to: the gate runs from the exports to the
README, not back. A documented export that is **removed** leaves the README naming something that
no longer exists, and this gate cannot see that. What catches it is the release-time comparison of
the built `.d.ts` against the published version, and [F3](#f3)'s gate as well where the README
imports the name. A code span that uses an exported name in another sense also counts as
documenting it.

*Verified*: each copy gains four rows: the README check, the allowlist check, and one fixture row
for each helper. Each copy is registered once by itself and once by every gate that imports it, so
`eval-core` went from 1292 to 1300, `eval-signals` from 164 to 172 and `eval-forms` from 325 to 341.
Probes, each against every project's tests, then reverted:

| Probe | `eval-core` | `eval-signals` | `eval-forms` |
| ----- | ----------- | -------------- | ------------ |
| An undocumented export added to the package's barrel | 2: the README row, twice registered | 2: the same | 4: the same, four times registered |
| An allowlist entry deleted, `Queue` and `SignalContextSource` | 2: the README row | 2: the README row | no entry to delete |
| An allowlist entry for a name not exported | 2: the allowlist row | 2: the allowlist row | 4: the allowlist row |

Nothing else went red under any of them. F3's index summary, "Documented-symbol drift gate", is
renamed to "README-import drift gate", so the two entries no longer both claim this coverage.

**The entry as it stood:**

[F3](#f3) is retired and its gate is green, and it now reads — including in its own title — as
"documented symbols do not drift". **What it actually asserts is that documented *and imported*
symbols do not drift.** The gate scans `import { … } from '@zvenigora/…'` statements, so an
exported symbol a README documents by any other means is outside it entirely.

This is a gap in coverage, not a caveat on the mechanism, which is why it is here rather than in
F3's limits list: F3's three limits describe what its gate deliberately does not attempt; this
describes a class of exported surface that no gate in the repository watches.

**Measured today**, in `modules/eval-forms/README.md`:

| Symbol | Exported from | Documented at | In an `import`? |
| ------ | ------------- | ------------- | --------------- |
| `createControlSource` | `/reactive` | `:159`, the API table | no |
| `FormBinding` | `/reactive` | `:156` and `:497`, prose and table | no |
| `FieldSchema` | `/reactive` | `:157` table, `:177` interface block | no |

All three are real published surface, all three are documented well enough that a consumer will
use them, and renaming any of them leaves every gate green. `bindFieldProperties` sits in the
same table and *is* covered — only because a different section happens to import it.

**Two shapes of fix, and they are not the same size.**

- **Cheap and partial**: scan for the symbols' *names* as they appear in prose or tables, not
  only in import statements. This finds these three, and it false-fails the first time a README
  legitimately names a symbol that was removed on purpose, or names a word that is also a
  symbol. That is close to the shape [F3](#f3) § 1.1 rejected, and it should not be adopted
  without an answer to it.
- **Sound and larger**: assert the other direction — every symbol in a package's export list is
  documented *somewhere* in that package's README. That is a real completeness gate rather than
  a drift gate, and it starts red: `eval-core` exports 74 names and its README names a small
  fraction of them, so adopting it means deciding what "documented" means for an internal type
  alias. That decision is the actual work here, and it is why this is an entry rather than a
  step someone can pick up in an hour.

Whoever takes it should also rename F3's summary line, or leave it retired and let this entry
carry the claim — but the two should not both stand as written.

<a id="f11"></a>
## F11 — A gated README can only import from its own specifier

**Package** core, signals **and** forms · **Kind** fix · **Status** **Retired — fixed 2026-10-03**;
ships in no package. Was Open — the second coverage limit Track 3 found from inside the work,
opened 2026-09-08

Each drift gate built in [F3](#f3) checks one README against **one** specifier's export list:
`modules/eval-signals/README.md` against `@zvenigora/ng-eval-signals`, `eval-forms`' against
`/reactive` and `/signals` separately, and so on. **An import line naming a different
`@zvenigora/…` package in that same file is scanned by nothing** — not by that file's gate, which
filters on its own specifier, and not by the other package's gate, which reads only its own
README.

This is not hypothetical and the track walked into it in step 3. Completing
`## Using the adapter directly` in `modules/eval-signals/README.md` required an `EvalService`,
which is `@zvenigora/ng-eval-core` surface. The block names it in a comment rather than an
`import` line **for this reason**: printing the import would have added the first unscanned
import line to a gated file, buying documentation completeness and zero coverage. That is a
defensible call for one block and a bad general rule — cross-package examples are exactly what a
three-package workspace's documentation should contain.

**It bounds [F4](#f4) as well as F3.** An execution spec substitutes its imports anyway (§ 1.2),
so a cross-package import line is unchecked in both directions: nothing verifies the symbol
exists, and nothing runs the line as printed.

**The fix is small and its cost is a decision, not code.** Each gate takes the set of specifiers
appearing in its README rather than a single constant, and resolves each against that specifier's
own export list — the reader in `export-list.spec.ts` already maps all five specifiers, so the
machinery exists. What has to be decided first is **which gate owns a cross-package line**: the
README's own package, which is where the failure should be reported, or the exporting package,
which is where a rename happens. Owning it in the README's package means a rename in `eval-core`
turns `eval-signals`' suite red, which is the right report and a cross-project coupling this
workspace has so far avoided in its test targets.

Related: [F10](#f10), the other limit of the same shape — the gate covers documented-**and-
imported** symbols, so an exported symbol named only in prose is unwatched. F10 is about which
*symbols* are checked; this is about which *specifiers*. Together they bound what "the READMEs
are gated" is entitled to mean.

**Decided 2026-10-03: the README's own package owns the line.** A rename in another package turns
this package's gate red, which is where the stale line is and where the entry said the failure
should be reported; the cross-project coupling is a *read* of the other package's sources through
the TypeScript compiler, not an import, so the module boundary rule is untouched.

**Fixed.** Each of the three `export-list.spec.ts` copies gains `unresolvedAcrossSpecifiers`, which
resolves every `@zvenigora/…` import a README holds against that specifier's own export list,
through `SPECIFIER_ENTRY` — the mirror of `tsconfig.base.json`'s paths, already checked against
it — and fails a specifier the workspace does not map rather than skipping it. Each copy then
checks its project's READMEs: `eval-core`, the root `README.md` and its own; `eval-signals` and
`eval-forms`, their own. The per-specifier gates stay as they are. The wider gate found **no
mismatch** in any README, so no README needed a rename.

Both instances this entry and [D10](#d10) recorded are now import lines: `eval-signals`'
`## Using the adapter directly` imports `EvalService` from `@zvenigora/ng-eval-core`, and
`eval-forms`' `applyErrorPolicy` block imports `SignalContextWriteError` from
`@zvenigora/ng-eval-signals`. Each README-examples gate accepts it: the block counts are unchanged,
and each case already imported that symbol from that specifier, so the printed line is now what
runs.

*Verified*: in each copy, a fixture row resolves a cross-package import against the other package
and names the misspelled half, and `eval-core`'s fails an unmapped specifier. **Probe**, reverted:
a misspelled cross-package import appended to each README — `createEvalSignalz` from
`@zvenigora/ng-eval-signals` in the root and `eval-core` READMEs, `EvalServicez` from
`@zvenigora/ng-eval-core` in `eval-signals`', `SignalContextWriteErrorz` from
`@zvenigora/ng-eval-signals` in `eval-forms`'. Each failed its own README's new row and nothing
else: `eval-core` 4 (two README rows, each registered twice — `public-api.spec.ts` imports the
copy), `eval-signals` 2, `eval-forms` 4 (one row, registered by the copy and three gates). No
existing per-specifier gate went red on any of them, which is the hole this entry described.

<a id="f12"></a>
## F12 — The downstream peer ranges exclude `eval-core` 0.4.0 — **Retired, fixed**

**Package** signals, forms · **Kind** fix (release coordination) · **Status** **Retired — fixed,
Phase 2 step 7, 2026-09-16.** Created by step 6 the day before

**Fixed.** Both ranges widened to `">=0.3.0 <0.5.0"` — `eval-signals` **0.1.1**, `eval-forms`
**0.2.1**, both patch releases carrying nothing but the manifest field. `>=0.3.0` rather than
`^0.4.0` deliberately: see [`statements/phase-2-plan.md`](statements/phase-2-plan.md) § 7.1. The
short version is that dropping 0.3.0 would have been a breaking release bought for a retirement it
does not deliver — the containments stay either way, on the public `EvalContext.push`/`pop` route,
which no peer range touches.

`eval-forms`' `"@zvenigora/ng-eval-signals": "^0.1.0"` needed no change: it already admits 0.1.1.

**The cache half is fixed too, and was the more general defect** — see the entry's last section.
`nx.json`'s `lint` target gained `"^production"` to its `inputs`.

---

**The entry as it stood, kept because the measurements are the reason the fix took the shape it
did:**

`modules/eval-signals/package.json:19` and `modules/eval-forms/package.json:22` both declare
`"@zvenigora/ng-eval-core": "^0.3.0"` as a peer dependency. `^0.3.0` resolves to `>=0.3.0 <0.4.0`,
so **`eval-core` 0.4.0 is excluded by both**. A consumer who upgrades `eval-core` while holding
`eval-signals` 0.1.0 or `eval-forms` 0.2.0 gets a peer-dependency conflict.

**It also breaks this repository's own lint, which is how it was found.** `@nx/dependency-checks`
fails both downstream `lint` targets the moment `modules/eval-core/package.json` reads `0.4.0`:

```
The version specifier does not contain the installed version of
"@zvenigora/ng-eval-core" package: 0.4.0   @nx/dependency-checks
```

Isolated by measurement, not inference: with `eval-core` at `0.3.0` `nx run-many -t lint` is green
for all three projects; at `0.4.0` `eval-signals:lint` and `eval-forms:lint` fail and nothing else
changes. **So `eval-core` 0.4.0 cannot be committed with a green lint run until the ranges widen**,
which is a `CONTRIBUTING.md` precondition for committing at all — and the fix is in two files that
Phase 2's scope gate ([plan § 6](statements/phase-2-plan.md) gate 1) makes a stop-and-replan.
Phase 2 step 6 therefore ends with this open rather than working around it.

**It was cached out of sight for most of step 6.** `nx run-many -t lint test build` reported green
after the bump because both `lint` results were replayed from cache; only `--skip-nx-cache`
surfaced it. That is worth recording next to [F7](#f7): a cache hit on a target whose input is
another project's `package.json` is a way for a gate to report a pass it did not run. Whether the
inputs for these `lint` targets are configured wrongly is a second question this entry does not
settle.

**It was configured wrongly, and step 7 settled it — one line.** `nx.json`'s `lint` target declared
`inputs: ["default", <the two eslint configs>]`, and `default` is `{projectRoot}/**/*` plus an empty
`sharedGlobals` — so **nothing from any dependency**. `@nx/dependency-checks` reads a *sibling
project's* manifest, so `eval-signals:lint`'s correctness depended on a file its cache key did not
cover. Adding **`"^production"`** to that `inputs` array brings every dependency's non-spec files,
`package.json` included, into the key.

*Measured both ways, because "the cache was stale" is not by itself a diagnosis:*

| | cached `nx run-many -t lint` after setting `eval-core` to an **inadmissible** `0.6.0` |
| --- | --- |
| **without** `^production` | **`Successfully ran target lint for 3 projects`** — green, replayed, wrong |
| **with** `^production` | fails both downstream projects, naming `0.6.0` |

The first row is step 6's incident reproduced exactly, on demand.

**`lint` was the only target with this gap**, checked rather than assumed: `build` and
`@nx/angular:package` already declared `["production", "^production"]`, `@nx/jest:jest` already
declared `["default", "^production", …]`, and no `project.json` in this repository overrides
`inputs` for any target. So there is no residual entry to open — this is the whole of the class.

**The cost, stated rather than discovered later**: `lint` now cache-misses whenever any
*dependency's* non-spec files change, so an `eval-core` source edit invalidates `eval-signals:lint`
and `eval-forms:lint` as well as its own. That is more misses than before and is the correct
trade — the alternative is a gate that reports passes it did not run, which is what this entry is.

**Not an incompatibility.** Both libraries' suites run against this repository's `eval-core` source
on every build and are green at 0.4.0 — including the two behavioural changes that reach them, A9's
scope-pop repair and the § 3.2 write relaxation. What is stale is the declared range, not the code.

**Why it is recorded rather than fixed here.** Widening the range is an edit to
`modules/eval-signals/` and `modules/eval-forms/`, which Phase 2's scope gate makes a
stop-and-replan (plan § 6 gate 1), and a peer-range change is itself a release of those packages —
so it needs a version, a `CHANGELOG.md` heading and a tag each, which is a release decision and not
a step-6 tidy-up. It is noted in the 0.4.0 entry so a consumer meets it in the changelog rather
than in their installer.

**What it would take**: `^0.3.0` → `>=0.3.0 <0.5.0` (or `^0.4.0`, if dropping 0.3.0 support is
intended — it is not obviously wrong, since neither package needs anything 0.4.0 added), a patch
bump of each, and an entry per package. [F2](#f2) — one `CHANGELOG.md` for three packages — is the
thing that makes "an entry per package" awkward, and [F8](#f8) is the missing-tag half.

<a id="f14"></a>
## F14 — Four downstream comments cite a peer range that no longer exists, and one repeats A9's necessary-vs-sufficient error

**Package** signals, forms · **Kind** fix (comments, and **published documentation**) · **Status**
**Retired — fixed, Phase 2 step 8, 2026-09-16.** Created by step 7 the same day

**Fixed, at six sites — and it was filed as four.** Step 8 checked the count rather than trusting
it and found `^0.3.0` asserted in **both published READMEs** as well as the four comments:

| File | Line | What it said | |
| ---- | ---- | ------------ | - |
| `eval-signals/README.md` | 20 | "Peer dependencies: … `@zvenigora/ng-eval-core ^0.3.0`" | fixed |
| `eval-forms/README.md` | 70 | a `peerDependencies` block quoting `"@zvenigora/ng-eval-core": "^0.3.0"` | fixed |

**The two the entry missed were the consumer-facing ones, and this entry had them the wrong way
round.** A comment misleads a maintainer reading the source; a README ships in the npm tarball. Both
asserted a range the manifest did not have, in the direction that says `eval-core` 0.4.0 is
*unsupported* — the exact confusion `eval-signals` 0.1.1 and `eval-forms` 0.2.1 were released to
remove, restated in the document a consumer reads first. **A count written from memory in an entry
that was itself about a stale claim**, which is [F13](#f13)'s subject arriving in the register
rather than in a spec docblock.

Step 8's file list was amended in the plan before either README was touched, rather than absorbed by
analogy — a README is neither a comment nor a manifest. `eval-forms`' block duplicates five other
ranges; all five were checked against the manifest and were already correct.

These are **worse than the four comments they were filed behind**, and the entry had them the wrong
way round. A comment misleads a maintainer reading the source; a README ships in the npm tarball and
is the first thing a consumer reads. Both now state a range the manifest does not have — and state
it in the direction that tells a reader `eval-core` 0.4.0 is *unsupported*, which is precisely the
confusion `eval-signals` 0.1.1 and `eval-forms` 0.2.1 were released to remove. `eval-forms`' block
also reproduces the manifest verbatim, so it reads as authoritative.

**Not fixed by step 8**, whose sanctioned list is the four comment sites and explicitly no other
downstream path ([plan § 8](statements/phase-2-plan.md#step-8--f14s-stale-peer-range-citations)). A README
is neither a comment nor a manifest, so it falls outside that list rather than inside it by
analogy — and a published documentation change is the sort of thing this phase has twice decided is
worth its own sanction. It needs one.

**What it would take**: re-spell both to `>=0.3.0 <0.5.0`. `eval-forms`' block should be checked
against the whole manifest while it is open, since it duplicates five other ranges that can drift
the same way — which is the argument for the block citing the manifest rather than copying it.

---

**The four comment sites, fixed by step 8, 2026-09-16:**

Step 7 widened both peer ranges from `^0.3.0` to `>=0.3.0 <0.5.0` ([F12](#f12)). Four downstream
comments name the old range by its literal spelling:

| File | Line | What it says |
| ---- | ---- | ------------ |
| `eval-signals/src/lib/eval-signal.ts` | 339 | "`package.json` declares `"@zvenigora/ng-eval-core": "^0.3.0"`, and that range admits the *leaking* 0.3.0" |
| `eval-signals/src/lib/eval-signal.memory.spec.ts` | 233 | the same claim, in the docblock of a containment spec |
| `eval-forms/signals/src/lib/evaluate-rule.ts` | 50 | the same claim |
| `eval-forms/signals/src/lib/evaluate-rule.spec.ts` | 44 | "leaking `eval-core` under the `^0.3.0` peer range" |

**Stale in spelling, not in substance — which is why this is low and not urgent.** Every one of
them reasons that the range *admits the leaking 0.3.0*, and `>=0.3.0 <0.5.0` still does. Had step 7
chosen `^0.4.0` these would have become outright false; under the range actually chosen they cite a
string that no longer appears in the manifest while their argument survives intact.

**One of them is more than a spelling**, and it is the same defect this backlog's
[A9](#a9)-adjacent planning note carried: `evaluate-rule.ts:53` says *"Removal is gated on raising
the peer range, which is a breaking release."* That reads as a **sufficient** condition and is only
a **necessary** one — `EvalContext.push` / `pop` are public methods on a published class, so a
scope can be stranded at any `eval-core` version and the containment stays load-bearing however the
range moves. A reader who raises the range and then deletes the guard on the strength of that
sentence removes a live protection. The same sentence in
[`statements/phase-2-plan.md`](statements/phase-2-plan.md) step 0b **was** corrected in place by
step 7; this copy of it was not, because it lives in downstream source.

**Why step 7 did not fix it.** Step 7's sanctioned file list is the two `package.json`s and
nothing else under either package — not a source file, not a spec (plan § 6 gate 1). Reaching into
four source files to edit comments is 0b's exception, not step 7's, and the two were written to be
disjoint on purpose. Fixing this is a comment-only change to four files and wants its own sanction.

**What it would take**: re-spell the range in all four, and rewrite `evaluate-rule.ts:53` to state
both retention reasons — the peer range still admitting 0.3.0, **and** the public `push`/`pop`
route, noting that only the second is durable. Plan § 4 step 0b's reworded containment criterion
has the wording to copy.

<a id="f13"></a>
## F13 — Nothing gates the README block count `readme-examples.spec.ts` claims

**Package** core, signals, forms · **Kind** test gap · **Status** **Retired — fixed 2026-09-27**,
test only; all four specs gated. Recorded Phase 2 step 6, 2026-09-15

*Fixed* 2026-09-27. In all four specs, `eval-core`, `eval-signals`, `eval-forms/signals` and
`eval-forms/reactive`, the docblock's count is now a named constant that the docblock cites rather
than restates. A new case in each reads the document from disk and counts the blocks the docblock
says it counts:

| Spec | Counts | Constant |
| ---- | ------ | -------- |
| `eval-core` | ` ```javascript ` fences, whole file | `README_JAVASCRIPT_BLOCKS` = 16 |
| `eval-signals` | ` ```ts ` and ` ```sh ` fences, whole file | `README_TS_BLOCKS` = 9, `README_SH_BLOCKS` = 2 |
| `eval-forms/signals` | every fence under `## Signal Forms — /signals`, and under `### Expressions are not validated` | `README_SIGNALS_BLOCKS` = 5, `README_ASYMMETRY_BLOCKS` = 1 |
| `eval-forms/reactive` | ` ```ts ` fences from `## Quick start — Reactive Forms (/reactive)` up to, not including, `## Signal Forms — /signals`; and ` ```ts ` fences in `docs/forms/worked-example.md`, whole file | `README_REACTIVE_TS_BLOCKS` = 10, `WORKED_EXAMPLE_TS_BLOCKS` = 11 |

A fence opens on three or more backticks or tildes at **any** indentation, so the fence inside
`eval-core`'s `onHookError` bullet, which a `^```` scan misses, is counted. Headings are read only
outside blocks. The reader is copied into each spec, because no spec may import out of another
project (`export-list.spec.ts`) or across entry points by a relative path. Every docblock said it
"does not read the markdown", and each now says it reads the markdown only to count blocks.
`/signals`' docblock names no fence language, so its count takes every language in its two
sections. Today every block there is `ts`.

**`/reactive`'s scope was decided for this gate.** Its docblock had stated none: it covered "the
`/reactive` `ts` blocks that are runnable, and the shared core's two `Coercion` blocks", which
matches no heading boundary. It is now the heading range above, and it takes in the two shared-core
sections between them, `## Coercion` and `## When a rule fails`. The docblock lists the 10 README
blocks so they add up. 7 are executed there. `### Expressions are not validated` is executed by
the `/signals` spec, as its docblock says. Two are not covered: `interface FieldSchema`, a
declaration, and `## Lifetime`'s block. That block is a fragment with a free `schema` and `form`
and an elided `// …`, and what it claims, that `destroy()` releases and is idempotent, is executed
by the Quick start case and the worked example's § 8. All 11 worked-example blocks are executed.
§ 1's form runs as constructed inside § 3's service, which is where the document says it is built.
Named out of scope: the README's intro block, `## Versions`, the `sh` blocks, and `html` in both
files.

**The gate's first run found `eval-core`'s count wrong a third time.** The docblock claimed 14
blocks and full coverage, and the README held 16: `f660c0d` (A12's documentation, 2026-09-23) added
the two `### Bounding the trace` blocks with no case. This is the failure the entry predicted, a
block added without a case under a green suite. Both blocks are covered now, as two cases
because the second re-declares `state`. So `eval-core` went from 1073 to 1076: those two and the
count case. [F3](#f3) excluded a block-count assertion from the *drift* gate because the fix it
invites is bumping the number. Here the first failure was investigated, and the fix was cases.

**What is gated is the count, not the case-to-block mapping**, which stays prose in each
docblock. A mapping gate is not worth building. Its useful form executes each block as printed,
which is [F3](#f3)'s "considered and rejected" case: a transcription is written to work, so it would
not have caught the fragment defects that motivated the gates. Its cheap form checks that each case
cites a heading that exists, fires on every edit that moves a heading, and gates almost nothing.

*Probed* on working copies of the documents, each probe reverted:

| Probe | `eval-core` | `eval-signals` | `eval-forms/signals` |
| ----- | ----------- | -------------- | -------------------- |
| (a) indented fence added in a list item, counted scope | **red**, 17 ≠ 16 | **red**, `ts` 10 ≠ 9 | **red**, section 6 ≠ 5 |
| (b) one counted block deleted | **red**, 15 ≠ 16 (the indented `EvalHooks` fence) | **red**, `ts` 8 ≠ 9 (`## Options`, counted and uncovered) | **red**, section 4 ≠ 5 (the Reuse block) |
| (b′) the other constant's block deleted | — | **red**, `sh` 1 ≠ 2 | **red**, asymmetry 0 ≠ 1 |
| (c) block added in an uncounted language or section | green (a ` ```ts ` block) | green (a ` ```json ` block) | green (` ```ts ` blocks just before `## Signal Forms — /signals` and under `## What is not here`, the H2 after its section)¹ |

| Probe | `README_REACTIVE_TS_BLOCKS` | `WORKED_EXAMPLE_TS_BLOCKS` |
| ----- | --------------------------- | -------------------------- |
| (a) indented ` ```ts ` fence added in a list item | **red**, 11 ≠ 10 (a bullet under `## When a rule fails`) | **red**, 12 ≠ 11 (a bullet under "What this example deliberately does not show") |
| (b) one counted block deleted | **red**, 9 ≠ 10 (`### The key set is not reactive`, covered) | **red**, 10 ≠ 11 (§ 8) |
| (c) block added outside the count | green (a ` ```ts ` block just before the `/reactive` H2, and an indented ` ```html ` block inside the range) | green (a ` ```json ` block) |

In every red run only the targeted count went red, and the `/signals` counts stayed green in each
`/reactive` probe. Where a case executes the deleted block, as in `eval-core`'s `EvalHooks` case,
`/signals`' two Reuse cases and its asymmetry case, `/reactive`'s key-set case and the worked
example's §§ 4–8 case, that case stayed green. That measures this entry's premise directly.

¹ Run before `/reactive` was gated. The first of those two blocks now sits inside `/reactive`'s
range and would redden `README_REACTIVE_TS_BLOCKS`, which is correct: it is the last section before
`## Signal Forms — /signals`.

---

**The entry as it stood:**

Each `readme-examples.spec.ts` opens with a docblock asserting how many fenced blocks its README
holds and which case covers each. The number is **hand-transcribed**, and nothing compares it to
the file. `eval-core`'s has now been wrong twice — the plan's "8" and step 2's corrected "11", both
short by the indented fence inside the `onHookError` bullet — and corrected three times, step 6's
raise from 12 to 14 being the third.

The failure is quiet in exactly the way the gates track was built to prevent: a block added to a
README without a case still leaves a green suite and a docblock claiming full coverage, which is
[F3](#f3)'s own motivating shape one layer over. `grep -c '```javascript'` is the whole measurement.

**Distinct from [F10](#f10) and [F11](#f11)**, which bound what the *drift* gate sees. This one is
about the *execution* gate ([F4](#f4)) and is not covered by either: F10 is about symbols named but
not imported, F11 about the specifier a gated block may import from, and neither counts blocks.

**What it would take**: scan each gated README for its fence count and assert it against a constant
the spec already states, so the count moves deliberately. The root `README.md` stays out — it was
assessed and dropped by [F4](#f4), and 0 of its 11 blocks are runnable as printed.

**Re-measured 2026-09-16 and both counts are correct** — `eval-core`'s docblock claims 14
`javascript` blocks and the README holds 14 (13 at line start, plus the indented `onHookError`
fence a `^```` scan misses); `eval-signals`' claims 9 `ts` and 2 `sh` and the README holds 9 and 2.
**That is this entry's premise holding, not the gap closing.** Nothing was added that compares
either number to its file: the fence-reading specs in the repository —
`export-list.spec.ts` and `public-api.spec.ts`, in all three packages — read their READMEs for
symbol drift and count no blocks. The counts are correct today because someone re-ran them today,
which is the same standing this entry's numbers had the last two times they were right and then
silently were not. Dated because "correct" with no date reads as "fixed" to the next reader, and
[F7](#f7) is what that costs: a claim nobody re-ran travelled through twelve summaries and had to
have its locus corrected out from under it.

<a id="f15"></a>
## F15 — The downstream peer ranges exclude `eval-core` 0.6.0 — **Retired, fixed**

**Package** signals, forms · **Kind** fix (release coordination) · **Status** **Retired — fixed
by the 0.6.0 release preparation, 2026-09-26**; released the same day in `eval-signals` 0.1.3
and `eval-forms` 0.2.3, tagged f26f987. Recorded
2026-09-23 by the [A12](#a12) replay

**Fixed.** Both ranges widened to `">=0.3.0 <0.7.0"` in the same commit that bumps `eval-core` to
0.6.0, and **both downstream packages bumped**: `eval-signals` **0.1.3**, `eval-forms` **0.2.3**.
That settles the question this entry left open, and 0.5.0's precedent settled it the same way. A
widening without a bump would pass the workspace gate, but it would leave consumers on
`eval-signals` 0.1.2 and `eval-forms` 0.2.2, whose published manifests declare `<0.6.0` and
exclude the new `eval-core`. So publishing `eval-core` 0.6.0 forces both patches. `eval-signals`
0.1.3 also carries two JSDoc corrections that ship in its `.d.ts`. `eval-forms` 0.2.3 carries the
range alone. The lower bound stays `>=0.3.0`, for [F12](#f12)'s reason.

Both packages' READMEs quoted the range too, and both still said `<0.5.0`, because 0.1.2 and
0.2.2 widened the manifests and not the READMEs. That is [F14](#f14)'s class again. The same
commit brings both to `<0.7.0`.

The lint failure this entry predicted was not reproduced: the widening went in with the bump, so
no commit ever held the failing state.

---

**The entry as it stood:**

`modules/eval-signals/package.json` and `modules/eval-forms/package.json` both declare
`"@zvenigora/ng-eval-core": ">=0.3.0 <0.6.0"`. The A12 fix adds four published symbols to
`eval-core` (`CHANGELOG.md`, `[Unreleased]`). The repository has never shipped API in a patch, so
that fix ships in **0.6.0**, and both ranges exclude 0.6.0.

**This is [F12](#f12)'s shape, and the failure will look the same.** `@nx/dependency-checks` is
`'error'` in all three projects' `eslint.config.mjs`. At the moment `modules/eval-core/package.json`
reads `0.6.0`, it fails `eval-signals:lint` and `eval-forms:lint` with *"The version specifier does
not contain the installed version"*. **No green state exists between the bump and the widening**,
and `CONTRIBUTING.md` requires a green lint before any commit. F12 measured this exact case: its
second table sets `eval-core` to an inadmissible `0.6.0` and records both downstream projects
failing, naming `0.6.0`. That table measured the `<0.5.0` ranges of the time. This entry has not
re-measured against `<0.6.0`, because doing so means editing a manifest.

**The fix.** Widen both ranges to `>=0.3.0 <0.7.0`, **in the same commit as the bump or in an
earlier one**. Before the bump the widening is harmless: 0.5.0 falls within both the old range and
the new. After the bump it is required. 0.5.0 followed this pattern: `eval-signals` 0.1.2 and
`eval-forms` 0.2.2 widened in the same change as the bump.

**`nx run-many -t lint` is what catches it.** That gate is reliable now and was not in F12's time.
F12 found the failure only under `--skip-nx-cache`, because `lint`'s cache key did not cover a
sibling project's manifest. F12 then added `"^production"` to `nx.json`'s `lint` inputs, so a
cached run now misses and re-lints when `eval-core`'s `package.json` changes. **CI does not catch
it**, because CI runs no `lint` target ([`CLAUDE.md`](../CLAUDE.md), § Commands). The local
`run-many` gate is the only one.

**Not settled here: whether the widening bumps the two downstream packages.** Both have been done,
and each has its own evidence:

- **Widen without a bump.** Done 2026-09-20: both ranges went to `>=0.3.0 <0.7.0` with
  `eval-core` at 0.6.0, neither downstream version moved, and `nx run-many -t lint test build`
  passed for all three projects without the cache. The argument: a widening forced by another
  package's bump is not worth a release on its own. What it shows is that the workspace gate
  accepts it, not that consumers are served by it.
- **Bump both.** [F12](#f12)'s fix shipped patch releases 0.1.1 and 0.2.1, tagged 2026-09-16.
  That is the only one of the two that has actually been published.

That choice belongs to whoever runs the release.

*Recorded*: this entry; `docs/trace2/step-3.md` § "Left for the release", which is where it was
noted first and where a release would not look.
*Verified*: both manifests read 2026-09-23, `>=0.3.0 <0.6.0`; `@nx/dependency-checks` is
`'error'` in `modules/eval-signals/eslint.config.mjs` and `modules/eval-forms/eslint.config.mjs`;
`nx.json`'s `lint` inputs include `"^production"`. The lint failure itself is inferred from
F12's measurement, not reproduced here.

<a id="f17"></a>
## F17 — An unhandled rejection reaches no channel a spec would normally watch

**Package** repo · **Kind** test gap · **Status** **Retired — fixed 2026-12-27**; ships in no
package. Opened 2026-10-08 by Phase 5 step 2; the backlog batch chosen at the Phase 16 plan's
boundary ([SR48](standing-rules.md#sr48)), with [F33](#f33)

Each library's `test-setup.ts` loads zone.js (`setupZoneTestEnv`), and its `tsconfig.spec.json`
compiles at `target: es2016`, so `async` functions are down-levelled and a promise in a spec is a
`ZoneAwarePromise`. For a plain one rejected with no handler, the window's `unhandledrejection`,
Node's `process` `unhandledRejection` and zone.js's console report all stay silent: the zone.js
handler that would forward to the window is not installed, and `ignoreConsoleErrorUncaughtError` is
`true`. zone.js still collects the rejection, and after the microtask drain calls the function under
`Zone.__symbol__('unhandledPromiseRejectionHandler')` if one is set. (One rejected inside Angular's
`NgZone` goes to `NgZone.onError` instead.)

So a spec that relied on such a rejection failing the run was vacuous: the run did not fail. Phase
3's comment in `eval-signal.spec.ts`, in "should not route a rejection through onError", awaits a
rejection "rather than leaving the runtime to report it", which assumes such a report. Phase 5's
criterion 5 observes through the hook, beside a permanent control, a plain promise rejected with no
handler, recorded by identity, so its cases cannot go silently vacuous
([`signals/phase-5-plan.md`](signals/phase-5-plan.md) § 6.1). `evaluate-rule-async.spec.ts` and
`rule-engine-async.spec.ts` read `eval-rules`' async functions through the hook too, each beside a
control.

**Scheduled** on 2026-12-27, with [F33](#f33), as the backlog batch the maintainer chose
at the [Phase 16 plan](eval-rules/phase-16-plan.md)'s boundary ([SR48](standing-rules.md#sr48)), in
no package. Until then it had no schedule.

**The decision**, the maintainer's on 2026-12-27, as recommended, via the question card: a guard
over every library's specs. The alternatives put were to forward the hook to a native rejection and
turn on Jest's `waitForUnhandledRejections`, to share one helper among the specs that need it, and
to document the gap. The card's wording was Claude's.

**Fixed** by `tools/unhandled-rejections.ts`, which each library's `jest.config.ts` lists in
`setupFilesAfterEnv` after its `test-setup.ts`. zone.js swallows what the hook throws, so the file
keeps each rejection the hook is called with, and throws it from an `afterEach`, or from an
`afterAll` that first waits one macrotask. What follows from that:

- a rejection fails the case whose `afterEach` comes next, which can be a later one than its own;
  one that comes after the last `afterEach` fails the file if it comes before the `afterAll` has
  waited its macrotask, and one that comes after that is not seen;
- a rejection that is handled only in a later macrotask is thrown too;
- one inside `NgZone` is not seen, since the hook is not called for it. No spec of a library uses
  `NgZone`, `fakeAsync` or `waitForAsync` by name;
- one that comes while a spec has set the hook for itself, as the three above do, is that spec's.
  Their hooks stay: each reads the hook's calls, and their controls turn red if zone.js stops
  calling it, which this file alone would not show;
- a spec that ended with Jest's fake timers still on would time out in the `afterAll`. None uses
  them.

With it, the case of `eval-signal.spec.ts` fails if the rejection is not awaited, as its comment
assumes. The demo does not list the file. It runs without zone.js, so its promises are native, and
it is not part of this entry.

*Recorded*: this entry; that plan's § 6.1; the packs `mf17a`, which its review stopped for claiming
that the file sees every unhandled rejection, and `mf17b`.
*Verified*: measured 2026-10-08 in Phase 5 step 2, by throwaway specs in `eval-signals`, since
deleted: a plain `new Promise` rejected with no handler reached none of the three channels;
zone.js's `uncaughtPromiseErrors` queue held it until the macrotask, and a function set under the
hook was called with it. Then by criterion 5's own cases: a wrong implementation that left
superseded runs' rejections unhandled turned both red through the hook, with the control green. The
fix by the packs' probes, under Jest: throwaway cases that leave a rejection unhandled turn red, or
turn the next case or their file red where they have already ended, and none does with the file
taken out of the configuration; and `evaluateAsync` changed to start a second wait it does not await
turns 23 cases of `eval-core` red, and none with the file taken out. By the gate: no library's count
moves. The `NgZone` and fake timer limits by mf17a's review, and the first again by mf17b's probe.

<a id="f18"></a>
## F18 — `eval-signal.ts` line citations in `eval-forms` comments and completed plans are stale

**Package** forms, repo · **Kind** docs · **Status** **Retired — fixed 2026-10-10** in live source;
completed records kept as written, per `CLAUDE.md`. Was Open

*Fixed* 2026-10-10. The three live citations name the construct rather than a line, each read at
the commit that wrote it and checked against `eval-signal.ts` as it is now:

| Site | Cited | At | Now |
| ---- | ----- | -- | --- |
| `reactive/src/lib/field-schema.ts`, `destroy` | `:408-414` | 9fd548d | `createEvalSignal`'s `destroyRef.onDestroy` wrapper, which clears its handle before calling `destroy()` |
| `reactive/src/lib/field-schema.ts`, the injector note | `:215-216` | 9fd548d | the `options.injector` arm of the injector / `inject()` fork that resolves `CompilerService` |
| `src/lib/error-policy.ts`, `applyErrorPolicy` | `:353` | 0a92553 | the `SignalContextWriteError` re-throw in the `catch` of `compute` |

`:215-216` was a line off at its own commit: those were the blank line and the `if` before
`options.injector.get(CompilerService)`. `applyErrorPolicy`'s JSDoc ships in the core entry point's
`.d.ts`, so `eval-forms`' CHANGELOG gains a line under [Unreleased].

The completed documents keep their twenty-one citations. They describe the code at the commits
that wrote them; `forms/phase-4-plan.md`'s table of what it relied on heads its column of them
"Verified at". `CLAUDE.md`'s paragraph on completed plans
now says that their line citations, and their summaries', refer to the code at those commits, and
that `git log` and `git show` reach it.

*Verified*: `git grep -n "eval-signal\.ts:[0-9]" -- modules` finds nothing. Over `docs/` it finds
26 lines, identical in file, line and text to HEAD's: these twenty-one, and the Phase 5 plan's five.
The built `.d.ts` files against HEAD's build: `/reactive`'s and `/signals`' byte-identical, the core
entry point's differing in `applyErrorPolicy`'s comment only.

**The entry as it stood:**

Twenty-four citations of `eval-signal.ts` by line number sit outside the Phase 5 plan: three in
`eval-forms` source comments (`reactive/src/lib/field-schema.ts`, `src/lib/error-policy.ts`) and
twenty-one in completed documents (`a8/step-2-plan.md`, `forms/phase-4-plan.md`,
`forms/phase-6-plan.md`, `gates/step-3-summary.md`, `statements/phase-2-plan.md`). Some were stale
before Phase 5 step 2; that step's move of `respellRoots` and the `eval.hooks` conflict check into
`track-dependencies.ts` shifted the rest. The doc-links gate resolves a link's file and `#anchor`,
never a line number, so none of this turns it red.

The Phase 5 plan's own five citations were remapped by that step (its Revision 3).

*Recorded*: this entry. Opened 2026-10-08 by Phase 5 step 2.
*Verified*: raised 2026-10-08 by Phase 5 step 2's code review; counted the same day with
`git grep -n "eval-signal\.ts:[0-9]"` over `modules/eval-forms` and `docs/`, the Phase 5 plan
excluded. Not checked citation by citation.

<a id="f19"></a>
## F19 — `CLAUDE.md` cites the resolved-key re-check by a line that moved — **Retired, fixed**

**Package** repo · **Kind** docs · **Status** **Retired — fixed 2026-10-21** by Phase 10 step 6.
Was Open — opened 2026-10-10 by the Phase 9 plan

*Fixed* 2026-10-21, by the entry's own recorded fix: `CLAUDE.md`'s "Security-relevant code" now
names "the *resolved-key* re-check, `isDangerousProperty(foundKey)` in `member-expression.ts`", with
no line. The check had moved again while the entry was open, from `:211` to `:244`, so a corrected
line number would already have been the second wrong one. `git grep -n "member-expression.ts:[0-9]"
CLAUDE.md` lists nothing; with `:244` cited, it lists that line. The
[Phase 10 plan](documentation/phase-10-plan.md)'s step 6 gives the probes.

The entry as it stood:

> `CLAUDE.md`'s "Security-relevant code" names "the *resolved-key* re-check at `member-expression.ts:188`
> — `isDangerousProperty(foundKey)`". The line was right when b684317 wrote it, 2026-08-22; the check is
> now at `:211`, and `:188` is inside the lookup block above it. A reader sent to the security check by
> the file that tells them to read it first lands on the wrong line.
>
> **Fix**: cite the symbol rather than the line — `isDangerousProperty(foundKey)` in
> `member-expression.ts` — as [F18](#f18) did for `eval-signal.ts`, so the citation
> does not move again with the next edit above it.
>
> **Why not the Phase 9 plan's commit**, which edits `CLAUDE.md`: it was outside that plan's scope, and the
> request that commissioned it sent such findings here.

*Recorded*: Phase 9 plan, 2026-10-10.
*Verified*: read 2026-10-10 at af81e24 — `grep -n "isDangerousProperty(foundKey)"` gave
`member-expression.ts:211`; `git log -S` gives b684317 as the commit that wrote `:188`. Fixed and
read again 2026-10-21 at b1a9863: the same grep gives `member-expression.ts:244`, and `CLAUDE.md`
cites the symbol.

<a id="f20"></a>
## F20 — `CODE_OF_CONDUCT.md` named the upstream `jse-eval` author as its enforcement contact — **Retired, fixed**

**Package** repo · **Kind** docs · **Status** **Retired — fixed 2026-10-22**, in no package. Was
Open — opened 2026-10-14 by Phase 10 step 2

*Fixed* 2026-10-22, by the maintainer's decision of that day: no email address. Reports go to the
maintainer's GitHub account, or, when they must stay private, through GitHub's own abuse reporting.
`CODE_OF_CONDUCT.md`'s "Enforcement" section was:

> Instances of abusive, harassing, or otherwise unacceptable behavior may be
> reported to the community leaders responsible for enforcement at
> [an address of the `6utt3rfly` account, not repeated here].

and is now:

> Instances of abusive, harassing, or otherwise unacceptable behavior may be
> reported to the project's maintainer, [@Zvenigora](https://github.com/Zvenigora).
> GitHub offers no private messages, so a report that should stay private may be
> made through GitHub's
> [abuse reporting](https://docs.github.com/en/communities/maintaining-your-safety-on-github/reporting-abuse-or-spam)
> instead. Such a report goes to GitHub's Trust & Safety team, not to this
> project.

"All complaints will be reviewed…" and the privacy paragraph are unchanged, and so is the rest of the
file. GitHub's private vulnerability reporting, the other channel the *Verified* line below checked,
is a repository setting and the maintainer's to enable; it is not part of this fix, and `SECURITY.md`
is unchanged.

The entry as it stood:

> `CODE_OF_CONDUCT.md:62-63` sends reports "to the community leaders responsible for enforcement" at an
> address of the `6utt3rfly` account. The root README credits that account for `jse-eval`
> (`README.md:30`, `:418`), the separate project ng-eval was inspired by. It is not this repository's
> maintainer. The file came in with 2c42d3d on 2023-12-21, apparently carried over from `jse-eval`'s
> own. A report sent there reaches someone outside this project.
>
> **Fix**: replace the address with a contact this repository's maintainer chooses. No such contact is
> published today: the only one is the author field of each package's manifest, "Zvenigora
> (https://github.com/zvenigora)", and GitHub's private vulnerability reporting is not enabled.
> Phase 10 step 2 left the file unedited, by instruction, since the replacement is the maintainer's
> choice.
>
> **Why it surfaced here**: Phase 10 step 2 looked for a reporting channel for `SECURITY.md` and found
> that this address was the only one in the repository. `SECURITY.md` does not use it.

*Recorded*: Phase 10 step 2, 2026-10-14.
*Verified*: read 2026-10-14 at 3f00e3c. `CODE_OF_CONDUCT.md:63` holds the address; `git log
--follow` gives 2c42d3d as the file's only commit; `README.md:30` and `:418` link `jse-eval` to
`github.com/6utt3rfly`; and `gh api repos/Zvenigora/ng-eval/private-vulnerability-reporting`
answers `{"enabled":false}`. Fixed and read again 2026-10-22 at d23a7b7, before the edit:
`git grep -n '@gmail\|@outlook\|@hotmail'` gave `CODE_OF_CONDUCT.md:63` alone, and
`git grep -n -i '6utt3rfly'` gave it, this entry, the root README's two `jse-eval` credits, which the
landing-page rewrite had moved to `README.md:63` and `:72`, and a source attribution comment at
`modules/eval-core/src/lib/internal/visitors/pattern.ts:12` linking `jse-eval`'s `index.ts`. After the
edit the first grep gives nothing, and the second gives the credits, the comment and this entry; the
credits and the comment are attributions and stay. The linked GitHub docs page answered 200 with no
redirect, headed "Reporting abuse or spam".

<a id="f21"></a>
## F21 — Build-tooling advisories, none reaching a consumer — **Retired, fixed**

**Package** repo · **Kind** fix · **Status** **Retired — fixed 2026-10-23**, in no package: a
toolchain bump, not `npm audit fix`. Was Open — opened 2026-10-20 by the A35 plan's U3 follow-up,
scheduled after Phase 10

*Fixed* 2026-10-23, in one commit whose only non-documentation changes are `package.json` and `package-lock.json`. At its
parent, 4246308, `npm audit --package-lock-only` reported **11 findings, all high**, from two
advisory carriers; after it, **0 at every severity**.

| Change | Clears |
| ------ | ------ |
| The six framework packages in `dependencies`, `@angular/compiler-cli` and `@angular/language-service` 22.2.1 → 22.2.3; `@angular/cli`, `@angular-devkit/core`, `@angular-devkit/schematics` and `@schematics/angular` 22.2.0 → 22.2.4. Exact pins, as one set ([F16](backlog.md#f16) part 1's rule) | `@modelcontextprotocol/server` 2.0.0 → **2.3.1**, which `@angular/cli` 22.2.4 pins: GHSA-jm63-cq47-j5jp, GHSA-46jr-4wx8-v453 (high), GHSA-rvq5-wwqv-78pq (moderate), all `>=2.0.0 <2.3.0` |
| `nx` and the six `@nx/*` 23.2.1 → 23.3.0, by `nx migrate 23.3.0`, which had no migrations to run | `follow-redirects` 1.16.0 → **1.16.1**: GHSA-q3jh-wrc6-jgq8, GHSA-8r9p-f939-6h3c (high), both `>=1.16.0 <1.16.1`. `nx` 23.3.0 depends on neither `follow-redirects` nor `axios`, so the one copy left is `@nx/angular` → `@nx/web` → `http-server` → `http-proxy`'s, whose `^1.0.0` resolved 1.16.1 with no `npm update` |
| `overrides.nx` replaced: `brace-expansion`, `smol-toml` and `axios` out, `"undici": "^7.29.1"` in. `allowScripts`' `nx@23.2.1` key renamed `nx@23.3.0` | `undici` 7.29.0 → **7.30.1** under `nx`, below |

**`nx` 23.3.0 brought an advisory of its own.** It pins `undici` at exactly `7.29.0`, where 23.2.1
had no `undici` dependency, and 7.29.0 carries ten advisories against `<7.29.1`, two of them high
(GHSA-rfgv-xxqx-mfg5, GHSA-w293-vg96-wgc3). 23.3.0 is the only stable 23.3 release, and `nx` 24.0.0
pins the same `7.29.0`, so no `nx` upgrade fixes it. The override is **nested under `nx`** because the
tree's other `undici` is `jsdom`'s, 8.11.2 under `jest-preset-angular`, which a top-level `^7.29.1`
would force down a major. It holds until a stable `nx` stops pinning `undici` below 7.29.1, and
[F16](backlog.md#f16) part 2 tracks it. `npm ls` prints nx's copy without `overridden`, and
its JSON gives `"overridden": false`. The lockfile is the evidence: `node_modules/nx` declares
`"undici": "7.29.0"`, and `node_modules/nx/node_modules/undici` is 7.30.1.

**`sprintf-js` had already left the report.** At 4246308, before anything changed, audit reported
nothing for it, although GHSA-hp3w-g68c-fv3c (`<=1.1.3`) is still published with no patched version.
This entry's 2026-10-20 snapshot, and [F16](backlog.md#f16) parts 3 and 4, counted 21 to 25
findings from it. The lockfile still holds the copy under the istanbul chain.

**Method.** A plain `npm install` failed `ERESOLVE`: the framework packages peer on each other at
exact versions, and the locked 22.2.1 set could not move. Naming every package in one `npm install`,
or uninstalling and reinstalling them, failed the same way, since they stay in the tree as
`jest-preset-angular`'s peers. Without `--force`, the route was to delete the lockfile entries of the
locked framework packages (`@angular/common`, `compiler`, `compiler-cli`, `core` and
`platform-browser`), then reinstall all eight at exact versions. A clean `npm ci` from the result left
`package-lock.json` unchanged. [F16](backlog.md#f16) records the method for next time.

**Nothing published changed.** Every `.d.ts` the gate built is SHA-256-identical to the build at
4246308, and no peer range moved.

**The entry as it stood**, at its opening snapshot (7741395, 2026-10-20): 32 findings, 11 high and
21 moderate, from `@modelcontextprotocol/server` 2.0.0 via `@angular/cli` 22.2.0, `follow-redirects`
1.16.0 via `nx` 23.2.1 (directly, through `axios` 1.20.0, and through `http-proxy`), and `sprintf-js`
1.0.3 via the jest chain (`babel-plugin-istanbul` → `@istanbuljs/load-nyc-config` → `js-yaml` 3 →
`argparse` 1). It warned against `npm audit fix --force`, which proposed `@angular/cli` 22.2.3 and
`@nx/eslint-plugin` 23.3.0 outside the stated ranges and **`ts-jest` 27.0.3, a major downgrade**,
and prescribed this fix: an Angular CLI patch moved with the rest of the set, and an `nx migrate` to
a release that resolves `follow-redirects` 1.16.1 or later, each gated by a clean `npm ci` and the
full gate at unchanged counts.

*Recorded*: 2026-10-20, by the A35 plan's U3 follow-up.
*Verified*: at opening, 2026-10-20 at 7741395, npm 12.0.1 on Node 26.4.0: `npm audit
--package-lock-only --json`, each finding traced through its `via` chain; the `--force` remedies read
in the plain-text report; the chains with `npm ls @modelcontextprotocol/server follow-redirects
--package-lock-only --all`; the source manifests read for `dependencies`, and the published ones with
`npm view <package>@<version> dependencies`. Fixed 2026-10-23 in the commit that retires this entry,
whose parent is 4246308, npm 12.0.1 on Node 26.4.0:
- `npm audit --package-lock-only --json`: `metadata.vulnerabilities` 11 high at 4246308, the
  advisories on `@modelcontextprotocol/server` and `follow-redirects` alone and none on
  `sprintf-js`; after, 0 at every severity.
- `npm ls @modelcontextprotocol/server follow-redirects smol-toml brace-expansion axios undici
  --package-lock-only --all`: server 2.3.1; `follow-redirects` 1.16.1, one copy, through
  `http-proxy`; `smol-toml` 1.9.0; `brace-expansion` 5.0.12 under `nx` and `@nx/jest`, 2.1.7 and
  1.1.21 elsewhere; no `axios`; `undici` 7.30.1 under `nx` and 8.11.2 under `jsdom`, no other copy.
  `npm view nx@23.3.0 dependencies.undici` and `nx@24.0.0`'s both give `7.29.0`; `nx@23.2.1`'s
  nothing.
- `npm ls --depth=0 --package-lock-only` against 4246308's: only the twelve Angular and seven `nx`
  packages changed version. `package.json` changes only in those, `overrides.nx` and the
  `allowScripts` key.
- `node_modules` deleted, `npm ci`, then `git diff --exit-code package-lock.json` against the staged
  lockfile: clean.
- The gate, `npx nx run-many -t lint test build --skip-nx-cache --output-style=static`, once: green
  at 2880 / 443 / 380, doc-links 0 dangling, release-tags 0 failing.
- The SHA-256 of each of the five `.d.ts` under `dist/modules/`, built at 4246308 and by the gate:
  identical.
- `npm ls @hono/node-server --package-lock-only --all`: empty; its override still matches nothing.

<a id="f22"></a>
## F22 — The F10 allowlist and docblock count in `eval-core`, ungated — **Retired, fixed**

**Package** core · **Kind** fix (test) · **Status** **Retired — fixed 2026-10-21** by Phase 10
step 5. Was Open — opened 2026-10-20 by Phase 10 step 3's review

*Fixed* 2026-10-21, in `modules/eval-core/src/export-list.spec.ts`, as the
[Phase 10 plan](documentation/phase-10-plan.md)'s step 5 and its criterion 6 set out:
- **Part 1**: the eight entries are off the F10 allowlist: `EvalState`, `call`, `callAsync`,
  `compile`, `compileAsync`, `evaluate`, `extract` and `parse`.
- **Part 2**: the docblock states no count. The step's confirmation gate chose that over a case
  pinning the figure, which would turn red on every new export with no defect behind it.
- **The other direction**, which this entry offered as optional, is a case: "allowlists no name the
  package README names", over a new helper, `documentedAllowlistEntries`. With it the allowlist is
  exactly the exports the README does not name, checked from both sides, so an entry cannot again
  outlive its excuse this way. The case runs twice (the plan's finding 3), +2 to `eval-core`, which
  with the step's −5 makes its net −3.

*Verified*: the gate at 2601 / 439 / 376. Two probes, each run against `eval-core`'s whole suite and
reverted:
- the README's free-functions sentence deleted: 2 failures of 2601, F10's documented-or-allowlisted
  case in each of the two files that run it, naming `EvalState`, `callAsync`, `compile`,
  `compileAsync`, `evaluate` and `extract`. `call` and `parse` are named elsewhere in the README, so
  the sentence alone carries six of the eight;
- `parse: 'function-form'` put back on the allowlist: 2 failures of 2601, the new case in each file,
  naming `parse`.

**The entry as it stood:**

Two parts, both in `modules/eval-core/src/export-list.spec.ts`'s F10 block, and one rule: a figure or
an excuse the suite does not check is one it cannot keep true.

**Part 1, the eight entries.**

Phase 10 step 3 made `modules/eval-core/README.md` the package's whole documentation, and it now
names 21 of the 60 exports in code spans, where it named 14. Eight of the 21 are still in the F10
allowlist in `modules/eval-core/src/export-list.spec.ts` (`UNDOCUMENTED`): the seven the step
named — `EvalState` as `signature-type`, and `call`, `callAsync`, `compile`, `compileAsync`,
`evaluate` and `extract` as `function-form` — and `parse`, also `function-form`, which the README
already named in `### Colon-joined names` before the step.

**What that costs.** An entry excuses a name from the "named in a code span, or allowlisted" case.
While these eight stand, the README's free-functions sentence under `## Exported entry points` can
be deleted and F10 stays green, so the allowlist masks the regression F10 exists to catch. Nothing
checks for an allowlisted name the README documents: `staleAllowlistEntries` checks only that each
entry is still exported.

**Part 2, the docblock's count.** The F10 docblock says the package README names "twenty-one of the
sixty". Nothing checks it. It is the sentence that had been wrong since it was written, "twelve of
the fifty-nine" against a measured 14 of 60 (Phase 10 plan, finding 6), and it reads true today only
because step 3 measured it again. The Phase 10 plan's standing rule (§ 6.1) applies, as it did to step
3's `sh` / `json` counts: **the sentence gets a permanent case, or it loses its figure.**

**Why neither was fixed in the step.** Step 3's edit to `export-list.spec.ts` is comments only, by
the plan's file list (§ 4, step 3), and removing an entry is a change to the case's data.

**The fix, in Phase 10 step 5** (plan § 4, step 5, and its criterion 6):
- remove the eight entries. *Wrong*: delete the README's free-functions sentence, and F10 fails,
  naming the functions it held;
- give the count a case, so that editing the figure fails it, or drop the figure from the docblock.
  The step's confirmation gate chooses. A case here runs twice (plan finding 3), +2 to `eval-core`;
- optionally, add the other direction as a case, an allowlisted name the README names, so the list
  cannot go stale this way again.

*Recorded*: this entry, and the F10 docblock's count sentence, which cites it. *Widened* before step
3's commit, at the maintainer's instruction, to the count (part 2), and scheduled into step 5.
*Verified*: 2026-10-20, against the working tree of Phase 10 step 3: `exportedNames` and
`documentedNames` read through a temporary case in `export-list.spec.ts`, since removed, gave 60
exports and 21 named, and the eight above as both named and allowlisted. The review recounted them
against the built `.d.ts`: 47 allowlisted − 8 = 39 = 60 − 21.

<a id="f23"></a>
## F23 — Live documents claim guarantees the library does not give — **Retired, fixed**

**Package** repo, core · **Kind** docs · **Status** **Retired — fixed 2026-10-21** by Phase 10
step 5, both parts; the `eval-core` README line released 2026-10-22 in `eval-core` 0.13.1, tagged
5b9c859, and the root README part ships in no package. Was Open — opened 2026-10-20 by Phase 10
step 4's sweeps

*Fixed* 2026-10-21:
- **The root README.** The landing page Phase 10 step 5 wrote keeps none of the twelve lines. Both
  sweeps, re-run over it, list one line each, the same one: `:7`, the landing page's not-a-sandbox
  note. "Sandbox" is in "ng-eval is not a sandbox", a disclaimer. "Every" is in "every function in
  the context runs with the host's privileges", which says what the host exposes, not what the
  library protects.
- **The `eval-core` README.** `### Evaluation — EvalService` now says that over an empty context an
  expression cannot reach JavaScript's global built-ins, such as `Math`, `parseInt` or `Date`, and
  that the methods of the values it holds stay callable, `'abc'.toUpperCase()` and
  `[3, 1, 2].map(x => x * 2)` among them. The README ships, so `eval-core`'s CHANGELOG has an
  `[Unreleased]` line. This part was added to step 5 at its confirmation gate, so that the entry
  retires whole; the step otherwise ships in no package. A second instruction, before the commit,
  added the case leg that pins the sentence's second half, so the entry retires with no gap
  recorded.

*Verified*: both sweeps, with the commands below, over the finished `README.md`: one hit each, `:7`.
The new `eval-core` sentence, measured against the package built by the step's gate, through
`evaluate` over `EvalState.fromContext({})`: `Math.max(1, 2)`, `parseInt("7")` and `Date.now()`
each throw "Cannot call undefined or null function"; `'abc'.toUpperCase()` gives `"ABC"` and
`[3, 1, 2].map(x => x * 2)` gives `[6, 2, 4]`. The README's built-ins case,
`readme-examples.spec.ts`' "should reach the built-ins the context holds and no others", asserts
both halves: the refusal, since step 3, and the two value-method examples over the empty context,
added in step 5 at a second gate instruction. *Probe*: `callMember` refusing a member call whose
receiver is a string or an array fails 85 of 2601 across 15 files, since much of the suite calls
such methods. In `readme-examples.spec.ts` it fails the built-ins case at its new
`'abc'.toUpperCase()` line, and the hooks case at its own `list.map`. Against the case as it stood
before step 5, the same probe leaves the built-ins case green.

**The entry as it stood:**

`SECURITY.md` says what the protections do and what they leave open, and all three package READMEs
say that ng-eval is not a sandbox. These lines claim more.

**The root README**, in sections Phase 10 § 3.4 already drops (`:1-26`, the tagline and the
"Recent Major Improvements (2025)" banner; the Evaluation section, moved to the package README; and
the Security section's "2025 Update" block):
- `:3`, "A secure and performant expression evaluator";
- `:10`, "Complete prototype pollution prevention with comprehensive protection mechanisms". The
  guard is a blocklist, and B6 (GHSA-jh43-xc7j-93c2) was a bypass of it;
- `:11`, "Enhanced call expression security with function sandboxing and validation";
- `:17`, "Memory leak prevention with comprehensive resource management";
- `:24`, "Comprehensive error boundaries for production stability";
- `:129`, "Since the default context is empty, it prevents using built-in JS functions", which is
  the same overclaim as the package README's line below;
- `:428`, "ng-eval now includes comprehensive security hardening";
- `:431`, "Complete prototype pollution prevention - All prototype modification attempts are
  blocked";
- `:432`, "Function call sandboxing - Dangerous function calls are validated and restricted". The
  call sandbox refuses by name and by value, and `SECURITY.md`'s documented limits say what it
  does not refuse;
- `:433`, "Comprehensive type checking prevents injection attacks";
- `:435`, "Memory safety - Prevents memory-based attacks and resource exhaustion". The iteration
  budget bounds `for` loops only;
- `:447`, "now includes comprehensive security hardening against prototype pollution and injection
  attacks", in the paragraph that goes on to disclaim "complete isolation".

**The `eval-core` package README**, which ships: `modules/eval-core/README.md:81`, under
`### Evaluation — EvalService`, says "Since the default context is empty, an expression cannot use
JavaScript's built-in functions". Over an empty context the global built-ins are out of reach, and
the methods of the values an expression holds are not. Measured against the built package:
`Math.max(1, 2)` and `parseInt('7')` throw "Cannot call undefined or null function", while
`'abc'.toUpperCase()` gives `"ABC"`, `[3, 1, 2].map(x => x * 2)` gives `[6, 2, 4]` and
`'a,b'.split(',')` gives `["a", "b"]`. The sentence came in with Phase 10 step 3, carried from the
root README's `:129`. Its fix names the globals, and says that a value's own methods stay callable
(`SECURITY.md`'s primitive carve-out).

**Why neither was fixed in step 4**: step 4's file list is the `eval-signals` and `eval-forms`
READMEs, their CHANGELOGs and the specs. The root README is step 5's, and `eval-core`'s README was
step 3's.

**The fix.**
- *The root README, in Phase 10 step 5*: none beyond the step's plan, since § 3.4 drops every line
  above. The step re-runs both sweeps over the landing page and lists what they find.
- *The `eval-core` README*: one sentence, with an `[Unreleased]` line in `eval-core`'s CHANGELOG,
  since the README ships. Step 5 ships in no package, so the line needs a step or a commit of its
  own. Placing it is the maintainer's decision.

The entry retires when both are done.

**Kept as written, by convention.** The sweeps also found claims of the same kind in design records,
which `CLAUDE.md` keeps as written:
- `docs/forms/phase-4-plan.md:49`, "the sandbox", which is where the `eval-forms` README's
  "sandboxed evaluator" came from;
- "the evaluator's sandbox" in `docs/a35/plan.md`'s severity reasoning;
- "not a sandbox escape" in the Phase 2 and Phase 3 plans.

They also found one in a published CHANGELOG entry, which § 3.8 of the Phase 10 plan keeps as
written: `modules/eval-core/CHANGELOG.md:1153`, "Comprehensive prototype pollution prevention".

**Read and not claims.**
- **The sandbox sweep:** every other hit names the call sandbox as `SECURITY.md` defines it,
  disclaims a sandbox, or is not about security.
- **The totality sweep:** every other hit uses the word in its ordinary sense ("every case", "the
  plan is complete"), or states a mechanism's scope inside `SECURITY.md`'s documented limits, as
  "every value the walk pushes is checked" does.

*Recorded*: this entry. *Verified*: 2026-10-20 and 2026-10-21, by two sweeps over `*.md` and
`*.txt`, each hit classified:
- **The sandbox sweep**, at 938111c before Phase 10 step 4's edits:
  `git grep -n -i -E "sandbox|safely|\bsecure|protected"`. It gave 104 lines in 20 files, all of
  them read.
- **The totality sweep**, on step 4's working tree:
  `git grep -n -i -E "\b(complete|comprehensive|guarantee[sd]?|fully|every|all attacks|prevents?)\b"`.
  It gave 1545 lines in 76 files: 1128 in 42 design records, 106 in published package CHANGELOGs,
  12 in the root README and 299 elsewhere. Every root README hit was read, and so was every hit
  elsewhere that also names security, protection, safety, a guard, a refusal or an attack.
  Every hit outside the design records for "complete", "comprehensive", "guarantee", "fully" or
  "prevent" was read as well. The remaining "every" hits were classed by that filter, not
  read one by one.

The root README's `:463`, "Comprehensive usage guide", describes a document, not the library, and
§ 3.4 drops it with its table. Step 4 fixed the `eval-forms` README's "a sandboxed evaluator, safe
under a strict CSP".

<a id="f24"></a>
## F24 — The downstream F10 copies had no reverse case — **Retired, fixed**

**Package** signals, forms · **Kind** test gap · **Status** **Retired — fixed 2026-10-22**, in no
package, since specs ship in no tarball. Was Open — opened 2026-10-21 by Phase 10 step 5's review,
queued after Phase 10

*Fixed* 2026-10-22, by the entry's own recorded fix, in `modules/eval-signals/src/export-list.spec.ts`
and `modules/eval-forms/src/export-list.spec.ts`, each following `eval-core`'s copy as
[F22](#f22) left it: the helper `documentedAllowlistEntries`, the case "allowlists no name the
package README names", a fixture line in "names the export it cannot account for", and
`staleAllowlistEntries`' docblock pointed at the new case. No helper is shared across projects; the
copies stay per-project, as [F10](#f10) has them. Three comment corrections went with it:
- the downstream `staleAllowlistEntries` docblocks were one line, "Each allowlist entry the package
  no longer exports", and called the other direction nothing. The entry's "its docblock still calls
  the other direction harmless" described `eval-core`'s before F22, so there was no claim to remove;
- `eval-core`'s header said its copy "alone has `documentedAllowlistEntries`", which this fix made
  false; it now says the helper was added there for F22 and to the other two for F24;
- `eval-forms`' allowlist docblock said "The two checks below still run over it"; it says three.

*Verified*: the gate at 2880 / 443 / 380, from 2880 / 441 / 376. The latent state first: on the real
allowlists both new cases pass. `git grep -n SignalContextSource modules/eval-signals/README.md`
finds nothing, and `eval-forms`' allowlist is `{}`. Two probes, each applied alone, all three
projects run, and reverted:
- `createEvalSignal: 'function-form'` added to `eval-signals`' allowlist, a name its README
  documents in a code span (`README.md:117`): 2 failures of 443, the new case in
  `src/export-list.spec.ts` and `src/public-api.spec.ts`, naming `createEvalSignal`. `eval-core`
  2880 and `eval-forms` 380 green;
- `bindFieldProperties: 'function-form'` as `eval-forms`' one allowlist entry, a name its README
  documents in a code span (`README.md:228`): 4 failures of 380, the new case in
  `src/export-list.spec.ts` and the three entry points' `public-api.spec.ts`, naming
  `bindFieldProperties`. `eval-core` 2880 and `eval-signals` 443 green.

**The counts, against the entry's prediction.** `eval-signals` rose by 2, as predicted: its
`public-api.spec.ts` imports the copy, so the case runs twice. `eval-forms` rose by 4, where the entry
predicted 2: three `public-api.spec.ts` files import its copy, one per entry point (`src/`,
`reactive/src/`, `signals/src/`), so it runs four times. The entry counted one importer per project.

**The entry as it stood:**

> [F22](#f22) gave `eval-core`'s copy of `export-list.spec.ts` a reverse case, "allowlists
> no name the package README names", over a helper, `documentedAllowlistEntries`. An allowlist entry
> whose name the README documents excuses nothing, and while it stands the README's mention can be
> deleted with F10 green: the allowlist masks the regression F10 exists to catch. The other two copies,
> `modules/eval-signals/src/export-list.spec.ts` and `modules/eval-forms/src/export-list.spec.ts`,
> have neither the helper nor the case. Their `staleAllowlistEntries` checks only that each entry is
> still exported, and its docblock still calls the other direction harmless.
>
> **Latent, not live.** Nothing is masked today:
> - `eval-signals`' allowlist has one entry, `SignalContextSource` (`signature-type`), and its README
>   does not name it anywhere, in a code span or otherwise;
> - `eval-forms`' allowlist is empty.
>
> The gap opens the first time either README documents a name its allowlist still holds. Phase 10's
> § 6.1 places it on the latent side of its rule: a register entry and a schedule, not a fix in the
> step that found it.
>
> **The fix.** In each copy: the helper and its case, and a fixture line in "names the export it cannot
> account for", as in `eval-core`'s; and `staleAllowlistEntries`' docblock pointed at it. *Wrong*, per
> copy: an allowlist entry for a name the README documents, and the new case fails in that project.
> Each project's case count rises by 1, or by 2 where a `public-api.spec.ts` imports the copy.

*Recorded*: Phase 10 step 5's review, 2026-10-21.
*Verified*: 2026-10-21. The two allowlists read from the copies; `grep -n SignalContextSource
modules/eval-signals/README.md` finds nothing. Step 5's review measured the same against each
README's code spans. Fixed and measured again 2026-10-22, as above.

<a id="f25"></a>
## F25 — Four documentation checks Phase 10 left undecided — **Retired, decided and fixed**

**Package** repo · **Kind** decision · **Status** **Retired — decided and fixed 2026-10-23**, in no
package: all four parts are checks in `tools/doc-links.mjs`, which ships in no tarball. Was Open —
opened 2026-10-21 by Phase 10 step 6, from its plan's § 8 q4 and the step's own run, and widened
2026-10-21 by step 8 with its § 8 q3, Part 4; queued after Phase 10, with [F21](#f21) and
[F24](#f24)

**Decided** 2026-10-23:
- **Part 4: a published absolute link binds.** Package READMEs keep linking `master`. A move of a
  bound file leaves a stub at the old path that links the new one. The retirement of an entry whose
  anchor is bound gives its index row in `docs/backlog.md` that anchor, `<a id="…"></a>`, in the
  first cell. This is the Phase 10 plan's § 8 q3, which the phase left undecided.
- **Part 2: resolved by Part 4's check.** The package READMEs keep absolute links, and the check
  resolves the two CHANGELOG anchors against the tree like any other bound link.
- **Part 1: in `tools/doc-links.mjs`**, not a check beside it.
- **Part 3: an untracked file git does not ignore is checked and named, not failed.**

*Fixed* 2026-10-23, in `tools/doc-links.mjs` and a new list, `tools/published-links.txt`:
- **The files** are `git ls-files '*.md' '*.ts'` and `git ls-files --others --exclude-standard
  '*.md' '*.ts'`. The summary line names each untracked file, as `(1 untracked: docs/x.md)`. An
  ignored file is not scanned.
- **Absolute links.** A link to `https://github.com/zvenigora/ng-eval`, the owner in any case since
  the repository writes both `Zvenigora` and `zvenigora`, followed by `/blob/master/<path>`,
  `/tree/master/<path>`, or nothing, with or without `#readme`, is resolved as the root-relative path
  it names, through the code that resolves a relative link. Any other URL into the repository —
  issues, advisories, another ref — is skipped and counted in the summary line. Any other scheme is
  skipped as before. One check became stricter with it, for relative links too: `#readme` on a
  directory now requires the directory to hold a `README.md`, where it passed unconditionally.
- **The published list** has one URL per line, `#` comments allowed, under a header stating what it
  is and the rule. It was built from `package/README.md` of every version npm lists of the three
  packages, 54 tarballs, each `npm pack`ed into a scratch directory outside the repository, taking
  the links of the absolute form above outside fenced blocks and inline code. It has **18 distinct
  URLs, the 18 the review measured at 5b5a937**: the repository root with and without `#readme`;
  `ROADMAP.md`; `SECURITY.md` and its `#documented-limits` and `#reviewed-external-advisories`;
  `docs/backlog.md#a24`; four documents under `docs/forms/` and `docs/signals/phase-5-plan.md`;
  `eval-core`'s CHANGELOG at `#040---2026-09-15` and `#050---2026-09-17`; and the three package
  folders at `#readme`, with `eval-signals`' `#async-expressions`. The tarballs print one more URL
  into the repository, the advisory GHSA-qrqj-3445-3rjx, which is not of that form. doc-links
  resolves each line and reports a failure as `tools/published-links.txt:<line>`, saying what to do:
  a stub at the old path for a missing file, the anchor on the index row for a lost backlog anchor.
  It fails, with "not recorded in tools/published-links.txt", on a link of the absolute form in a
  `modules/*/README.md` that the list lacks, comparing owners case-insensitively.
- **The index.** The files are the list above under `docs/`, minus `docs/README.md`; a link is a
  relative markdown link in `docs/README.md` outside fenced blocks and inline code, resolved against
  `docs/` with its anchor dropped. Each file no link resolves to fails, as
  `docs/README.md: <file> — not linked from the index`.

With it, `.claude/skills/step/SKILL.md` drops its intent-to-add rule, `git add -N` before the gate:
it was the guard for Part 3 only, and nothing else reads `git ls-files`. The retirement convention
gains the bound-anchor rule, in `docs/backlog.md`'s "Using this file", `docs/README.md` and
`CLAUDE.md`; the move rule, the stub, is in `docs/README.md` beside "Nothing under `docs/` moves".

*Verified* 2026-10-23. On the final tree, `node tools/doc-links.mjs` reports `352 files (0 untracked),
1755 links (22 in .ts comments, 30 absolute into the tree), 27 other repository URLs skipped, 18
published links, 50 docs/ files checked against the index, 0 dangling`; the script of 5b5a937, run on
the same tree, reports 352 files and 1725 links, the 30 absolute links being the difference. The
live count goes 23 → 22. The gate at 2880 / 443 / 380, unchanged. Each wrong case below was made, run, and reverted, with `git diff`
clean of it after:
- a. the `trace2/` row removed from `docs/README.md`: exit 1, exactly three failures,
  `docs/README.md: docs/trace2/step-1.md — not linked from the index`, and the same for `step-2.md`
  and `step-3.md`;
- b. `a8/plan.md` linked as `./a8/plan.md#a8`: `a8/plan.md` not listed as unlinked. The run fails once,
  `docs/README.md:52: ./a8/plan.md#a8 — no such anchor in the target`, the ordinary link check;
- c. a new untracked `docs/x.md`, linked from the index, with one dangling link: exit 1,
  `docs/x.md:3: no-such-file.md — no such file (docs/no-such-file.md)`, and the summary
  `353 files (1 untracked: docs/x.md)`. The same file gitignored: exit 0, 352 files, not scanned;
- d. `eval-core`'s CHANGELOG heading `## [0.5.0] - 2026-09-17` reworded with an em dash: exit 1,
  at `tools/published-links.txt:33` and at `modules/eval-core/README.md:291`, both `#050---2026-09-17
  — no such anchor in the target`;
- e. `<a id="a24"></a>` removed from A24's entry, as its retirement would: exit 1, at
  `tools/published-links.txt:26`, with the anchor hint, and at the 13 in-repository links to `#a24`,
  `eval-signals`' README among them. The same id then put on A24's index row,
  `| <a id="a24"></a>[A24](#a24) |`: exit 0;
- f. a new `/blob/master/ROADMAP.md#x` link in `modules/eval-forms/README.md`: exit 1, `not recorded
  in tools/published-links.txt` and `no such anchor in the target`, both at `:44`. Recorded in the
  list but `#x` absent: exit 1, `tools/published-links.txt:23: … — no such anchor in the target` and
  the README's own failure;
- g. the owner spelled `Zvenigora` in `eval-forms`' `SECURITY.md` link: exit 0, with 30 absolute and
  27 skipped, the clean tree's counts, so it was resolved rather than skipped. Pointed at
  `SECURITY.mdx`, the same spelling fails `no such file (SECURITY.mdx)` and "not recorded".

**The entry as it stood:**

> The [Phase 10 plan](documentation/phase-10-plan.md)'s § 8 q4 recorded two things its decisions did
> not cover, Parts 1 and 2. Step 6 found a third, Part 3. The phase closed with its § 8 q3 still
> undecided, and step 8 recorded it as Part 4. None misleads a reader today, so all four are on the
> latent side of the plan's § 6.1 rule: a register entry, not a fix in a step.
>
> **Part 1 — the index's completeness.** [`docs/README.md`](README.md) is the maintainers' index, and
> it links every tracked file under `docs/` except itself. Nothing keeps it that way: a document added
> later and never linked from the index leaves every gate green. Step 6 checked it once, with a script
> outside the repository that applies these rules:
> - the files are `git ls-files docs`, minus `docs/README.md`;
> - a link is any relative markdown link in `docs/README.md` outside fenced blocks and inline code,
>   resolved against `docs/`, with its `#anchor` dropped, so `./a8/plan.md` and `a8/plan.md#x` count;
> - the check lists every file no link resolves to, and fails if it lists any.
>
> *To decide*: whether `tools/doc-links.mjs`, or a check beside it in the root `test` target, applies
> those rules on every run. *Wrong*, for whoever builds it: the `trace2/` row dropped from the index,
> and it lists the three `trace2/` files; and a file linked as `./a8/plan.md#…`, and it does not list
> `a8/plan.md`.
>
> **Part 2 — two CHANGELOG anchors outside the gate.** Phase 10 step 3 moved two links into
> `eval-core`'s CHANGELOG headings, `#050---2026-09-17` and `#040---2026-09-15`, from the root README
> into `modules/eval-core/README.md`. The package README links other files by absolute URL only, so
> both became absolute, and `tools/doc-links.mjs` skips a link with a scheme. One relative link to
> `#040---2026-09-15` was left, in `ROADMAP.md`'s Phase 2 section, and step 6's condensing removed it.
> Since then no relative link names either anchor, so renaming either heading breaks a link on the
> package's npm page with every gate green.
>
> *To decide*: accept that, or allow a relative link in the package README, which resolves on GitHub
> but not necessarily on npm. A third option is a check that reads the absolute links into this
> repository's own files and resolves them against the tree.
>
> **Part 3 — a new document is not checked until git knows it.** `tools/doc-links.mjs` takes its
> files from `git ls-files '*.md' '*.ts'`, which lists no untracked file. A document added in the
> working tree is therefore skipped silently, with every gate green: its links go unchecked, and the
> file count does not move. Step 6 met this with `docs/README.md` itself. Its first doc-links run
> reported 346 files, the count before the index existed, and checked none of its links. After
> `git add -N docs/README.md` it reported 347 and resolved them all. An intent-to-add file is listed,
> and so checked, and nothing is staged. `.claude/skills/step/SKILL.md` now requires that mark before
> the gate, as the guard until this is fixed.
>
> *The fix*: doc-links reports an untracked `.md`, from `git ls-files --others --exclude-standard`,
> rather than skipping it, either by failing or by checking it and naming it as untracked. *Wrong*,
> for whoever builds it: a new linked `.md`, left unmarked, with one dangling link, and the gate stays
> green today, where it must not.
>
> **Part 4 — whether a published absolute link binds its target for good.** This is the plan's § 8
> q3, which the phase did not decide. A README in a tarball on npm links this repository by absolute
> URL at `master`, so each link resolves against whatever `master` holds, not against the version
> that printed it. The READMEs of `eval-core` 0.13.1, `eval-signals` 0.6.1 and `eval-forms` 0.6.1
> print 26 such links into the repository's files:
> - 7 into `docs/`;
> - the rest to `SECURITY.md` and two of its anchors, to the package folders' READMEs and one of their
>   anchors, and to the two CHANGELOG headings of Part 2.
>
> Earlier versions print more, among them the repository's `#readme`. Phase 10 kept every one working
> (the plan's § 3.5 and § 3.10), and nothing keeps them working after it, since doc-links skips a link
> with a scheme. *The case that forces it*: `eval-signals`' README links `docs/backlog.md#a24`, and
> every version from 0.5.0 to 0.6.1 prints it. Retiring [A24](backlog.md#a24) moves its entry to
> `backlog-retired.md`, which is this register's own convention, and the anchor then stops existing on
> `master` while those versions still print it.
>
> *To decide*: either a published link binds, so a retirement or a move leaves its target and anchor
> resolving; or it does not, so a README links a tagged commit rather than `master`. Part 2's third
> option, a check that resolves these links against the tree, would enforce the first answer.
> *Wrong*, for whoever builds that check: A24 moved to `backlog-retired.md`, and the check lists
> `eval-signals`' `#a24` link.

*Recorded*: the entry; Part 4 by Phase 10 step 8. *Verified*, Parts 1–3: 2026-10-21 at b1a9863, with
step 6's edits in the working tree. The index check listed none of the 49 tracked files; with the
`trace2/` row removed it listed exactly those three, and with `a8/plan.md` linked as
`./a8/plan.md#a8` it still listed none. `grep -n -E "^## \[0\.(5|4)\.0\]"
modules/eval-core/CHANGELOG.md` gave `:839` and `:907`, whose slugs are the two anchors, and both
links were at `modules/eval-core/README.md:289` and `:306`. `git show b1a9863:ROADMAP.md` had the
relative `#040` link at `:94`; `git grep` found no relative link to either anchor after step 6.
*Verified*, Part 4: 2026-10-21, from the three tarballs as published, each extracted and its
README's `https://github.com/zvenigora/ng-eval` links listed. Decided and fixed 2026-10-23, as above.

<a id="f26"></a>
## F26 — The release tag check does not test that a tag is annotated — **Retired, fixed**

**Package** repo · **Kind** fix · **Status** **Retired — fixed 2026-10-26**, in no package, since
`tools/release-tags.mjs` ships in no tarball. Was Open — opened 2026-10-26 by the
[A45 plan](a45/plan.md)'s step 7, next after that step

*Fixed* 2026-10-26, in `tools/release-tags.mjs`:
- **The tags** come from one `git for-each-ref refs/tags --format='%(refname:short) %(objecttype)'`
  call, in place of `git tag --list`, which gives the tag set and each tag's object type together.
- **Every release tag must be annotated**: any tag starting `eval-core@`, `eval-signals@` or
  `eval-forms@`, whether a Publication status row names it or not, must have object type `tag`. One
  that does not fails, once per tag and not per row: `<tag> is a lightweight tag; release tags are
  annotated (git tag -a <tag> <commit> -m ...)`. The three `v*` tags, lightweight and from before the
  `<project>@<version>` names, are outside the prefixes and are not checked.
- **The commit check is unchanged**: `git rev-list -n 1` still resolves a row's tag, which it peels
  alike whether the tag is annotated or not, and so still cannot tell the two apart by itself.
- **The summary line** names the result, `46 rows, 56 release tags, all annotated, 0 failing`, or
  `<n> lightweight` in place of `all annotated`.

CONTRIBUTING's Releasing step 5 already wrote `git tag -a`, and is unchanged.

*Verified* 2026-10-26, on the fixed script: the gate at 3134 / 444 / 380, unchanged, and
release-tags at `46 rows, 56 release tags, all annotated, 0 failing`. Three probes, each applied alone
at 0d305a3 and undone, with `git tag --list` at 59 tags before and after each, and no real release
tag deleted or recreated:
- a. a lightweight `eval-core@9.9.9`, named by no row (`git cat-file -t` gives `commit`): exit 1, one
  failure, `eval-core@9.9.9 is a lightweight tag; release tags are annotated (git tag -a
  eval-core@9.9.9 <commit> -m ...)`, and `46 rows, 57 release tags, 1 lightweight, 1 failing`;
- b. the same name annotated, `git tag -a … -m x` (`tag`): exit 0, `57 release tags, all annotated`;
- c. a lightweight `v9.9.9`, outside the prefixes (`commit`): exit 0, `56 release tags, all
  annotated`.

After them, `git ls-remote --tags origin` lists the 56 local release tags one for one, each at the
same tag object, and no `9.9.9`.

**The entry as it stood:**

> `tools/release-tags.mjs` fails on a Publication status row whose `<project>@<version>` tag is
> missing, or points at a commit other than the one the row names. It resolves the tag with
> `git rev-list -n 1`, which peels an annotated tag and accepts a lightweight one alike, so a
> lightweight tag at the right commit passes. CONTRIBUTING's Releasing step 5 writes `git tag -a`, and
> this register's tag paragraph under Publication status says every release tag is annotated: nothing
> checks either.
>
> It has happened once. The [A35 plan](a35/plan.md)'s step 11 found `eval-core@0.13.0`,
> `eval-signals@0.6.0` and `eval-forms@0.6.0` pushed lightweight, where the gate would have passed on
> them, and they were recreated annotated at the same commit. Phase 10's step 8 and this plan's step 7
> each checked their tags by hand with `git cat-file -t`, which is what the gate does not do.
>
> **The gap only**: this entry records it, and does not choose the fix. A check would read each row's
> tag's object type (`git cat-file -t <tag>` gives `tag` for an annotated tag and `commit` for a
> lightweight one) and fail on `commit`. Its probe is a lightweight scratch tag named by a row, as
> Phase 10's P8b made one.

*Recorded*: the entry; the A45 plan's step 7 outcome.
*Verified*, as opened: read from `tools/release-tags.mjs` at 0d305a3, which calls `git rev-list -n 1`
and reads no object type; the 56 release tags, each `tag` under `git cat-file -t`, read 2026-10-26,
before 0.14.0's post-publish commit. Not probed then: no lightweight tag was made. Fixed and probed
2026-10-26, as above.

<a id="f27"></a>
## F27 — The standing rules were copied, and the copies had drifted — **Retired, fixed**

**Package** repo, core · **Kind** docs · **Status** **Retired — fixed 2026-10-27**, in no package but
for one `eval-core` docblock, released 2026-10-30 in `eval-core` 0.14.1, tagged 95932e6,
documentation only.
Opened and fixed in
the same commit, from an inventory made first

*Found* 2026-10-27, by an inventory at 54f1d6d of every process and verification rule in `CLAUDE.md`'s
"Working from a plan", "Testing", "Public API discipline", "Conventions" and "Git"; the `step` skill;
the `code-reviewer`'s general rules; `CONTRIBUTING.md`; the [A45 plan](a45/plan.md)'s § 0 and the
sections it cites as origins (Phase 2 § 0.1, Phase 6 § 0.2–§ 0.2.3, the A35 plan's second § 1.2,
Phase 10 § 6.1); `docs/README.md`'s Conventions; and the register's preamble. It found about forty
distinct rules and twenty divergences between copies, among them:
- **three gate commands**: `CLAUDE.md`'s full one, its own Git section's "green lint + test run",
  and `CONTRIBUTING.md`'s cached `npm run lint`, `npm test`, `npm run build`;
- **removing a test**: `CLAUDE.md` said flag it and ask, the skill allowed a removal the plan lists,
  and Phase 10 § 6.1 required a vacuous case's removal;
- **rules the A45 plan's § 0 said it collected and did not**: Phase 6's probe decay and its kill-list
  procedure, and three of Phase 10 § 6.1's seven bullets;
- **stale facts in the reviewer's general rules**: `eval-forms` "published at `0.1.0`", two scope
  pushers where there are four, and a placeholder citing a section "once that document exists".

*Fixed* 2026-10-27: [`docs/standing-rules.md`](standing-rules.md) holds SR1–SR38, each with its
statement, its origin and what goes red, and a table resolving the older plans' rule numbers.
`CLAUDE.md` imports it with an `@docs/standing-rules.md` line. `CLAUDE.md`, the `step` skill, the
`code-reviewer`, `CONTRIBUTING.md`, `docs/README.md` and [A53](#a53) cite an SR link in place
of their copies; the design records keep their own numbering. The maintainer decided each divergence:
the gate is the full command and the `npm run` scripts are its targets cached (SR8); a vacuous case
is removed with its reason and count, approved at a gate or in a prompt (SR14); the reviewer runs
before every commit touching `modules/` or `tools/`, and anything else where the plan or the prompt
says, so a plan step outside them no longer runs it by default (SR33); and the rest as the rules
state. Found
false while measuring, and fixed: `CLAUDE.md`'s scope-stack paragraph said every push site writes
`st.context?.push(...)`, where all four call `contextPush(st.context, …)` since A42.

*Widened* at the maintainer's decision, by SR31, since a claim false now is fixed in the open commit:
`contextPush`'s docblock in `modules/eval-core/src/lib/internal/visitors/context-method.ts` said the
same, and now says that every push calls `contextPush(st.context, …)`, its `contextPop` runs in a
`finally`, and both no-op on an absent context. Comment only. Measured on a production build of
`eval-core`: neither the old text nor the new is in the package's one `.d.ts`, and both reach
`fesm2022/zvenigora-ng-eval-core.mjs` and its map, which keep the source's comments. So it ships in
`eval-core`'s next release, with an `[Unreleased]` line marked documentation only, as
[F18](#f18)'s comment fix did in `eval-forms`; Phase 10 step 6's comment-only files were specs, which
ship in no package, and are not the precedent. No release is cut for it. `CLAUDE.md`'s line citation
of `nested-signal-check.ts` became its symbol, `warnOnNestedSignals` (SR6).

*The sweep* (SR25): each removed copy's distinctive words, grepped across the repository, untracked
files included, and every hit decided.

| Grep | Hits outside the new file | Decision |
| :--- | :--- | :--- |
| "spent five phases invisible", "the index stays whole", "never carries it forward", "one numbered step per session", "improvising a replacement design", "corrected, not amended", "Run every wrong implementation", "worse than no test", "7 failures", "2026-09-26, no package prefix", "Nothing parses the type", "one commit = one PR", "green lint + test run", "name the document when citing", "a mention the doc-links gate cannot see", "Ending the session is the correct outcome", "A removal the plan lists", "matched by the message that names its layer", "used to cover on its own", "may skip it only where the plan says so", "published at 0.1.0", "Cite the deciding", "floor, not the ceiling", "leave only with the step that owns them", "headed by the bare version", "drive-by edits defeat", "bare § 9.1", "precisely the way CLAUDE.md describes", "break the implementation", "Grep for the claim" | none | — |
| "silently dropped" | Phase 6 plan; `eval-core` CHANGELOG; `evaluate-rule.ts:65` | other subjects; kept |
| "more permissive than", "after every step", "Check the setup separately", "nine carried forward", "mirrors its block by hand", "own commit" | Phase 6, Phase 1, Phase 10, A35 and A45 plans | design records, kept as written (SR6) |
| "pattern.ts:110-113" | Phase 2, 3 and 6 plans; this file's [A9](#a9) | history, kept |
| "st.context?.push(...)" | Phase 2 plan; A9; `CLAUDE.md`, naming the form `contextPush` replaced; **`contextPush`'s docblock in `context-method.ts`** | history kept. **The docblock was false now, and is fixed here**: see the widening below |
| "gets a leg", "stop-and-replan" | `eval.service.context-write.spec.ts:91`; three `export-list.spec.ts` docblocks; `code-reviewer.md` | a spec stating its own matrix or its plan's gate; kept |
| "npm run lint" | `CONTRIBUTING.md`'s Code style: run it "before committing" | **rewritten**: the gate before committing (SR8) |
| "thirteen rules", "§ 0 rule" | `CLAUDE.md`, `docs/README.md`, A53 | each now points at the [old numberings](standing-rules.md#old-numberings) |
| "two probe rules" (the skill "repeats" them) | `CLAUDE.md`, `docs/README.md` | **rewritten**: now SR18 and SR19. Missed by the first sweep and found by the code review |

*Verified* 2026-10-27, before the commit: the gate, run once and alone, green at 3134 / 444 / 380,
unchanged; doc-links at 355 files and 1994 links, 0 dangling; release-tags at 46 rows and 56 release
tags, all annotated. Two probes, each applied alone with the Edit tool and reverted:
- a. a link to `docs/standing-rules.md#sr99` added to `CLAUDE.md`: doc-links exit 1, naming
  `CLAUDE.md:11: docs/standing-rules.md#sr99 — no such anchor in the target`;
- b. `docs/README.md`'s links to the file removed. Its section link alone left the index check green,
  since four more links into the file remained; with all five removed, doc-links exit 1, naming
  `docs/README.md: docs/standing-rules.md — not linked from the index`.

The code review found no Critical. Its findings on this change were folded in: the "two probe
rules" row above; the `code-reviewer`'s own `st.context.push` and `arrow-function-expression.ts:17`
mentions, now `contextPush` and the symbol; the skill and SR33 agreeing on "the plan or the prompt";
SR6's origin moved to Phase 10 § 3.8; and wording SR4, SR5, SR17 and SR36 had dropped, restored.

*Witnessed* 2026-10-27 by the maintainer in a fresh session, on the commit as first made: the main
session loads the import, and the `code-reviewer` does not. The first review had suggested as much,
since the `CLAUDE.md` it was given was HEAD's. So `code-reviewer.md`'s body opens by sending it to
`docs/standing-rules.md`, and the three sentences that said it loaded the file through `CLAUDE.md` —
its own, `docs/README.md`'s and the standing rules' preamble — now say it does not.

Context loaded per session: `CLAUDE.md` 469 → 428 lines and 31,389 → 28,237 bytes, and with its
import 648 lines and 46,428 bytes, so a session loads 15,039 bytes more than before. The `step`
skill 188 → 149 lines, 9,833 → 7,233 bytes; the `code-reviewer` 503 → 505 lines, 33,594 → 34,235
bytes, since its description and its scope-pusher paragraph grew, and it now reads the 18,191-byte
standing rules as a file.

<a id="f28"></a>
## F28 — The consumer documents Phase 10 left out — **Retired, decided**

**Package** repo, core, signals, forms · **Kind** decision · **Status** **Retired — decided
2026-10-27, released 2026-10-29**: one README per package and no guide files; `eval-forms`' README
ordered by entry point, with a contents list, shipped as `eval-forms` 0.7.1, a docs-only patch. Was
Open — opened 2026-10-27 by [F27](#f27), in flight as Phase 11 from its step 1, 2026-10-28

*Decided* 2026-10-27, by the request that fixed the [Phase 11 plan](documentation/phase-11-plan.md)'s
D1–D6, on a read-only inventory of the three package READMEs taken that day at 8e6a617. **D1**: no
split — each package keeps one README and there are no guide files, since a README in a secondary
entry point's folder does not ship, and a guide under `docs/` that a published README links binds its
path for as long as that version stays on npm, resolved against `master` rather than the version
installed. **D2**: `eval-forms`' README reorders by entry point — the package's sections, then the
three both adapters share, then `/reactive`, then `/signals` — every heading keeping its exact text
and level, so that every anchor any document links still resolves, with the `/reactive`-only passages
moved out of the shared sections and each fact stated once within it. **D3**: a contents list, in
that README only. **D4**: repetition across the three READMEs stays, so that each stands alone on
npm. **D5**: released as `eval-forms` 0.7.1, docs-only, with `eval-core` and `eval-signals`
unchanged. **D6**: the plan is `docs/documentation/phase-11-plan.md`, beside Phase 10's, which had
deferred the question.

*Released* 2026-10-29 as `eval-forms` 0.7.1, tagged annotated `eval-forms@0.7.1` at 69c3e0e and
published 00:50 UTC. Its three `.d.ts` are SHA-256-identical to 0.7.0's, its manifest differs in
`version` only, and the packed README is byte-identical to the repository's. The `/reactive` count
case reads from `## How it fits together` to `## Signal Forms`, at the same 11 fences, and every
step held the gate at 3134 / 444 / 380. Step 2's code review opened [F29](#f29), a latent
test gap in the parse-error sentence the step made adapter-neutral. The retrospect is the plan's
§ 10.

**The entry as it stood:**

> [Phase 10](documentation/phase-10-plan.md) restructured the maintainer documents and gave the three
> package READMEs one opening, and left the consumer documents' shape out of scope: its D6 ruled out
> separate guide files, and its § 8 q2 left `eval-forms`' README, then 864 lines, as it was. That
> README is 893 lines now, `eval-core`'s 671 and `eval-signals`' 627. Undecided: whether a package
> README splits into guides, where a guide lives, and whether it ships.
>
> **Constraints, whatever the answer:**
> - **The `readme-examples.spec.ts` count cases find their blocks by heading**
>   ([F13](#f13)): `eval-forms/reactive`'s counts the range from the heading
>   "How it fits together" up to "Signal Forms" — from "Quick start — Reactive Forms", its entry point
>   in a code span, until Phase 11 step 2 — so a heading moved or renamed moves a count; the case
>   matches the heading as the README writes it.
> - **`tools/published-links.txt` binds `#readme`** — the repository's and each package folder's, which
>   binds each README file — and `modules/eval-signals#async-expressions`, a heading `eval-forms`'
>   published README links ([F25](#f25) Part 4): the files and that heading stay, or a stub keeps the
>   path and the anchor.
> - **A guide file needs a home and a ship decision.** One under `modules/<name>/` ships only if the
>   package's build copies it; one under `docs/` is linked by absolute URL from a published README,
>   which then binds its path.
> - **A moved shipped section needs a CHANGELOG line and a docs-only patch release**, as Phase 10's
>   `eval-core` 0.13.1, `eval-signals` 0.6.1 and `eval-forms` 0.6.1 were.
> - **The first cut is `eval-forms` by entry point**: the shared core, `/reactive` and `/signals`.

*Recorded*: the entry; the Phase 11 plan. *Verified*, as opened: read 2026-10-27 at 54f1d6d — the
Phase 10 plan's D6 and § 8 q2, `tools/published-links.txt`, the count case's docblock in
`modules/eval-forms/reactive/src/lib/readme-examples.spec.ts`, and `wc -l` of the three READMEs.
*Verified*, retired: 2026-10-29, `npm pack @zvenigora/ng-eval-forms@0.7.1`, its README `cmp` silent
against the repository's, and `git cat-file -t eval-forms@0.7.1` giving `tag` (the plan's step 4
criteria 2 and 3).

<a id="f29"></a>
## F29 — A parse error's policy claim is witnessed under the default policy only — **Retired, fixed**

**Package** forms · **Kind** test gap · **Status** **Retired — fixed 2026-11-07**; tests only, ships in
no package. Was Open. Opened 2026-10-28 by Phase 11 step 2's code review

*Fixed* 2026-11-07, as step 6 of the [A48 plan](a48/plan.md), as this entry's *Fix* says: two cases,
one per adapter, each registering a rule that does not parse under a function policy,
`onError: () => 'handled'`, and asserting the parse error's message ([SR18](standing-rules.md#sr18)).
At `/reactive`, `readme-examples.spec.ts`' "should throw from the bind for an expression that does
not parse under a function policy too", `'country ==='`, `Unexpected token (1:11)`; at `/signals`,
`rules.spec.ts`' "should throw a parse error at registration under a function policy too",
`'city ==='` through `evalText`, `Unexpected token (1:8)` from `form()`. Each is probed by moving
that adapter's parse inside its policy: P6-1 moves `/signals`' parse, guard and compile into the
closure `applyErrorPolicy` wraps, as the M4 probe did, and its case goes red with 43 others, the
guard's, the compile-once counts' and the colon-joined names'; P6-2 hands `/reactive`'s compile
error to a function policy and binds the result, and its case alone goes red (the plan's
supplement 16). The README's sentence is unchanged: it was true, and is now witnessed under both
policies that swallow an error.

`eval-forms`' README, `## When a rule fails`, says that **a rule that does not parse throws at
registration, whatever the policy**, at both adapters: from `bindFieldProperties` at `/reactive`, and
from `form()` at `/signals`. Phase 11 step 2 made the sentence adapter-neutral; until then it named
`bindFieldProperties` only, with the same "whatever the policy".

**Witnessed under the default policy only.** `reactive/src/lib/readme-examples.spec.ts:377` and
`signals/src/lib/rules.spec.ts:710-718` each register a rule that does not parse with no `onError`, so
under `'undefined'`, and expect the throw. **Unwitnessed: a function policy**, such as
`onError: () => 'handled'`, the other policy that swallows an error. `'throw'` would pass under any
implementation, so it is no witness: an adapter that parsed inside its policy would rethrow there too.

**Measured, not tested.** `/signals` parses, guards and compiles in `prepare`
(`modules/eval-forms/signals/src/lib/rules.ts:221-230`), when the registrar is called, outside the
closure `applyErrorPolicy` wraps (`:233-234`). `/reactive`'s `validate` skips a rule that does not
parse (`modules/eval-forms/reactive/src/lib/field-schema.ts:241-245`), and the compile throws from
`createEvalSignal` inside the bind loop (`:536-556`), which takes `onError` for evaluation, not for
the compile: `modules/eval-signals/src/lib/eval-signal.ts` compiles at `:258`, outside the `catch` at
`:369` that applies the policy. The loop's `catch` releases the binding and rethrows (`:561-567`). The M4 probe
([`phase-11-plan.md`](documentation/phase-11-plan.md) § 8 q1) moved `/signals`' parse, guard and
compile inside the returned closure: 2 of 31 `rules.spec.ts` cases went red, both under the default
policy.

**Fix**: two cases, one per adapter, each registering a rule that does not parse under a function
policy and asserting the parse error's message, never a bare `toThrow()`
([SR18](standing-rules.md#sr18)), each probed by moving that adapter's parse inside its policy.
Scheduled with the next phase that moves `eval-forms`' rows; Phase 11 holds them 0 / 0 / 0. (Done by
the A48 plan's step 6, above.)

*Recorded*: this entry; the Phase 11 plan's step 2 Outcome. *Verified*: read 2026-10-28 — the two
witnesses, `rules.ts` and `field-schema.ts` at the lines cited, and the M4 probe's record.

<a id="f30"></a>
## F30 — `eval-signals` 0.8.0's `await` claims were measured through it, not tested — **Retired, fixed**

**Package** signals · **Kind** test gap · **Status** **Retired — fixed 2026-10-31**, in no package:
five rows, committed after the release commit 67486ab and before the publish, so the tarballs and
the tags stay at 67486ab. Was Open — opened 2026-10-31 by the code review of the
[A24 plan](a24/plan.md)'s step 7a

*Fixed* 2026-10-31, as a commit of its own between the A24 plan's steps 7a and 7b. `eval-signals`
444 → 449. Each row asserts the full value or message ([SR18](standing-rules.md#sr18)):
- `eval-signal.spec.ts`, "should throw the refusal on read for an await whose value is an operand":
  `createEvalSignal` over `(async () => (await p) * 10)()` throws the refusal in full on read, under
  the default `onError`;
- `eval-signal.spec.ts`, "should read an accepted await's operand itself on the sync path":
  `(async () => await p)()` reads `p` by `toBe`, and `(async () => await 1)()` reads `1`;
- `eval-signal-async.spec.ts`, "should resolve an accepted await to the loader's value, arming no
  timer": the async signal over `(async () => await loadUser(id))()` resolves to the loader's own
  object, by `toBe`, and no `setTimeout` of 30 000 ms is armed. The value alone resolved under
  0.14.1's race as well, so the timer is what the row tells apart; it witnesses the CHANGELOG's
  "No `await` arms a timer it never clears" too;
- `eval-signal-async.spec.ts`, "should deliver an Error rejection behind an accepted await by
  identity, its message unchanged", and, for the CHANGELOG's "`onError` sees the same", a function
  `onError` called once with the caller's own `Error`, its result what the read returns;
- `eval-signal-async.spec.ts`, "should deliver a rejection that is not an Error behind an accepted
  await as Error(it)": `'x'` arrives as `Error('x')`.

*Probes*, each applied alone against every project's `test`, reverted by hand, `git grep PROBE --
modules` empty after each. P1 and P2 were run first, as the request named them, and again after the
code review strengthened the resolve and rejection rows; P3–P5 were added at that review
([SR15](standing-rules.md#sr15)):

| Probe | Predicted in `eval-signals` | Red: `eval-signals` / `eval-forms` / `eval-core` |
| :--- | :--- | :--- |
| P1, `await-expression.ts`: the operand re-wrapped, `Promise.race([value])` | the sync identity row; no async row, since none asserts identity | 1, that row / 0 / 14, `await-position.spec.ts`' identity rows P1, P2, P3 and P5 in both modes, R1, R2, Q1–Q3 and A2 sync; the same both runs |
| P2, the same file: ` at position <start>-<end>` appended to an `Error` rejection's message, the operand pushed unchanged | the `Error` rejection row | 1, that row / 0 / 3, S1, S2 and `eval.service.await.spec.ts`' "should reject with the caller's own Error, its message unchanged"; the same both runs |
| P3, the same file: no `await` refused | the refusal row, and the moved row "should read a member off the promise in operand position, and refuse an await there" | 2, those / 0 / 36, all in `await-position.spec.ts` |
| P4, the same file: a 30 000 ms `setTimeout` armed per accepted `await` | the resolve row | 1, that row / 0 / 6, T1–T3 and K1–K3 |
| P5, `evaluate.ts`' `ensureError`: a string rejection wrapped as `Promise rejected: <it>` | the `'x'` row | 2 / 0 / 1, C1. The `'x'` row, and "should hand the mapper a non-Error rejection wrapped, as evaluateAsync rejects with it", which the prediction missed: it reads the same conversion with no `await` |

**The entry as it stood:**

> `eval-signals` 0.8.0's README, "An `async` arrow's `await` is evaluated only where its value is the
> result", and its CHANGELOG say what a signal sees from `eval-core` 0.15.0. One of those claims has
> a row in this package: the async signal's refusal, `eval-signal-async.spec.ts`' "should read a
> member off the promise in operand position, and refuse an await there", `status()` `'error'` and
> the message in full. **Four have none**, and `eval-core`'s `await-position.spec.ts` witnesses each
> only below the signal: a `createEvalSignal` over a refused `await` throws the refusal on read under
> the default `onError`; on the sync signal an accepted `await` reads its operand, `p` by identity
> and `1`, where `eval-signal.spec.ts`' "should evaluate an async arrow" reads a type, which passes
> against 0.14.1's raced promise too; the async signal over `(async () => await loadUser(id))()`
> resolves to the loader's value; and a rejection behind an accepted `await` reaches the async
> signal as raised, an `Error` by identity with its message unchanged, and `'x'` as `Error('x')`.
> Each was run once through `eval-signals` on the working tree of step 7a, in a throwaway spec run
> alone and deleted, 5 of 5 green.

The Register history counts the release at 67486ab, where this entry was open, and its closure in the
*Unreleased* row after it.

*Recorded*: the entry; the A24 plan's step 7a Outcome, its claim → witness table, and the record of
this commit there.

<a id="f31"></a>
## F31 — A55 at `eval-forms`' `/signals` was witnessed by no row

**Package** forms · **Kind** test gap · **Status** **Retired — fixed 2026-12-09** by f31a, the third
and last commit of the backlog batch F34, F35 and F31, which the maintainer chose 2026-12-07, at
Phase 17's boundary, as an exception to [SR48](standing-rules.md#sr48): a second batch between two
feature releases, which releases nothing; it runs without a plan, and ships in no package. Opened
2026-11-08 by the [A48 plan](a48/plan.md)'s step 9, from step 8's code review (its M3)

As opened: `eval-core` 0.16.0's [A55](#a55) fix lets a member read's getter throw reach the caller.
At `/reactive` three rows in `field-schema.spec.ts` witness it through a rule: over a control whose
value has an inherited getter `t` that throws, a `text` rule `user.t` renders `''` under the default
policy, throws under `'throw'` and hands a function policy its error. At `/signals` no row runs a
rule over a getter that throws. `/signals` evaluates a rule with `eval-core` over a context from
`createSignalContext`, and `applyErrorPolicy` is its only `catch`, so the behaviour should be the
same, but that is read from the code, not measured. `eval-forms` 0.9.0's CHANGELOG states the change
at `/reactive` only.

**The fix**: a row at `/signals`, a rule over a getter that throws under each policy, red on
0.15.1's `eval-core` code, and a clause in the next `eval-forms` CHANGELOG if it ships with a
release.

**Fixed** (f31a): `eval-forms`' `signals/src/lib/rules.spec.ts` holds the three rows `/reactive`'s
`field-schema.spec.ts` holds, under the same title: over a model whose `user` holds an object with
an inherited getter `t` that throws, a rule `user.t` registered by `evalText` renders `''` under the
default policy, throws an error with the getter's message, `boom`, from the metadata read under
`'throw'`, and hands a function policy an error with that message; no row asserts that it is the
getter's own error object, here or at `/reactive`. f31a's probes, pinned in its pack `mf31a`: with
`safeGetProperty`'s `catch` from `eval-core` 0.15.1 restored, the `'throw'` and function-policy rows
went red at both entry points and the default rows stayed green; with `applyErrorPolicy`'s default
set to `'throw'`, the default row at `/signals` alone went red. `eval-forms` 394 → 397. Nothing
ships, so `eval-forms`' CHANGELOG gains no clause: the entry asked for one only with a release.

<a id="f32"></a>
## F32 — `eval-core`'s barrels do not compile under `isolatedModules`

**Package** core · **Kind** fix · **Status** **Retired — fixed 2026-12-23** by mf32b (1b15a00),
mf32a amended, the third fix commit of `eval-core`'s backlog batch; in no package, since
`eval-core`'s built package is the same bytes with it and without. Opened 2026-11-15 by the
[Phase 19 plan](demo/plan.md)'s step 1, from its M2; the backlog batch chosen at the Phase 14 plan's
boundary ([SR48](standing-rules.md#sr48)), with [A54](#a54) and [A68](#a68)

As opened: `eval-core`'s barrels re-export 26 types with `export { … }`, not `export type { … }`.
Under `isolatedModules: true` TypeScript refuses each of them: `TS1205`, "Re-exporting a type when
'isolatedModules' is enabled requires using 'export type'". `eval-core` does not set the option, so
its own build, lint and tests never meet the error. `eval-signals` and `eval-forms` set it and do
not meet it either, because their builds read `eval-core`'s built declarations, not its source. What
meets it is a project that compiles `eval-core`'s source under the option. The demo application of
Phase 19 is designed to compile the source, as its prototype does, and a new Angular application
sets the option by default.

Verified by step 1's M2 run, on Windows and Node 26.4.0, over the prototype the plan's
[§ 1.3](demo/plan.md#13-mechanism-questions-measured) pins by its hash: with the option on and
`.angular` deleted, the application build fails with 26 errors, all `TS1205`, all in four of
`eval-core`'s barrels under `src/lib/internal/`:

| Barrel | Errors |
| :--- | ---: |
| `classes/eval/public-api.ts` | 18 |
| `interfaces/public-api.ts` | 4 |
| `classes/common/public-api.ts` | 2 |
| `functions/public-api.ts` | 2 |

**Fixed** (mf32b): each of the 26 is re-exported with `export type`, or with `type` before its name
where the line exports a value too. The demo's `tsconfig.json` sets `isolatedModules: true`, by the
maintainer's decision of 2026-12-22, as recommended, via the question card, whose wording was
Claude's; the alternative put was the barrels alone. Its `tsconfig.spec.json` sets it off, so that
ts-jest still type-checks the demo's specs.

**Measured** (the reviewing chat's sandbox): the built package of `eval-core`, every file, is
byte-equal to the one built from the parent commit. The demo's production build, `.angular` deleted
before each: green with the option on; one type exported without the keyword, red with one `TS1205`;
the same with the option off, green; the four barrels as they were, red with 26. The option changes
the demo's own output: 717,502 bytes of JavaScript in all its files against 718,092, and in the
chunks compared by eye a component class loses the function it was wrapped in. Each of its 28 pages,
opened once in Chrome from each build, shows the same text, its timing figures aside, and logs no
page error; nothing on them was clicked.

What holds it is the gate's `demo:build`, which refuses the next type an `eval-core` barrel
re-exports without the keyword; as opened, the entry had no check. The probes, in pack `mf32a`, are
that build with one type exported so, with the option on and off, and a type error in a demo spec,
with the spec configuration's line and without.

mf32a's code review found nothing Critical, and that § 9 of the Phase 19 plan, which the `step`
skill, `ROADMAP.md` and `docs/README.md` cite for how a library joins the demo, still gave the
option as off: the amended commit adds a note there, and one where the section says this entry stays
open. Its search for the sentence that the demo sets `isolatedModules: false` found no other live
one: the rest are in the Phase 12, 17 and 19 plans' and the demo design session's records, left as
written ([SR6](standing-rules.md#sr6)). Recorded and not changed: `modules/eval-core/jest.config.ts`
says the packages that set `isolatedModules` never print TS151001 because they set it, where ts-jest
29.4.9's source looks at `module` and `esModuleInterop`.

*Recorded*: this entry. *Verified*: by the measurements above.

<a id="f33"></a>
## F33 — Two collector cases have failed in a full gate, and each passed on the next

**Package** core · **Kind** test gap · **Status** **Retired — fixed 2026-12-27**; ships in no
package. Opened 2026-11-18 by the [Phase 19 plan](demo/plan.md)'s step 8, from the reviewing chat's
gates; the backlog batch chosen at the Phase 16 plan's boundary ([SR48](standing-rules.md#sr48)),
with [F17](#f17)

`eval.service.memory-leaks.spec.ts` asks the collector whether a context is still reachable: its
`collect` runs `gc()` in up to five macrotasks and reads a `WeakRef`. One of its cases failed once
in a full gate ([SR8](standing-rules.md#sr8)) and another three times, and each passed on the next,
with no edit. The first three runs were in the reviewing chat's Linux sandbox, and the fourth on the
maintainer's machine, each on a tree that changed no source file of `eval-core`:

| Case | When | Next gate |
| :--- | :--- | :--- |
| `should not retain a state whose simpleEvalAsync promise rejected (1.5)` | The measurements for the Phase 19 plan's step 2 | Green |
| `should still see a context whose state the caller holds (2.3)`, the positive control | The first gate of the fix-up 72585db, 2026-11-18 | Green |
| The same | The full gate's first run on the Phase 12 plan's step 4 pin 12.4n, 2026-11-22, Node 26.4.0, run alone with nothing else running | Green, run alone on the same tree |
| The same | The first gate of mf17b, 2026-12-27, [F17](#f17)'s fix | Green, on the same tree |

The messages of the first two were not kept. The last two were a timeout, "Exceeded timeout of 5000
ms for a test". On 2026-11-21 an earlier sandbox gate, on pin 12.4f, timed out "an eval-core
memory-retention case" while a probe sweep ran beside it; the case was not recorded by name, so it
is not a row.

**Scheduled** on 2026-12-27, with [F17](#f17), as the backlog batch the maintainer chose at the
[Phase 16 plan](eval-rules/phase-16-plan.md)'s boundary ([SR48](standing-rules.md#sr48)), in no
package. Until then it was not scheduled, by SR48: it is a test's reliability, and no consumer meets
it.

**The cause** of (2.3)'s timeouts is the price of a collection, not a reference kept. The control
holds its context, so `collect` runs all five rounds for it, where a case whose context is collected
in the first round stops there. On the maintainer's machine the control took about 250 ms, and the
whole file under 1 s, in a run of 14 files; the file took 8.9 s in mf17b's second gate, and 23.7 s
in its first, where the control timed out. A collection that takes more than 1.25 s puts the fifth
round past Jest's 5 s. A `gc()` takes longer the more the heap holds, which is taken to be why a
gate's are slow; a worker's heap in a gate was not measured. What failed (1.5) is not known, since
its message was not kept.

**The decision**, the maintainer's on 2026-12-27, as recommended, via the question card: a longer
timeout. The alternatives put were one round for the control alone, both, and to leave the entry
open with its cause recorded. The card's wording was Claude's.

**Fixed** by `COLLECT_TIMEOUT`, 30 s, on each case of the file that calls `collect`. `collect` and
its five rounds are as they were, and no case's subject changes. The timeout is on the retention
cases too, because one that finds a leak also runs every round: at 5 s it could time out, and not
say what was kept. With one round for the control, those cases would have kept that defect. The
specs of `eval-signals` and `eval-forms` that ask the collector run one round a call, and are not
changed.

*Recorded*: this entry; the packs `m4n` (12.4n), `mf17b` and `mf33a`. *Verified*: the messages in
`m4n/gate-first-crlf-timeout.log` and `mf17b/gate.log`; the control's time in `mf17a/probe-P5.json`
and `probe-P6.json`; and by the probes of `mf33a`, under Jest: with each collection made to take 1.5
s more, the control alone is red without the fix, by the timeout, and green with it; a service made
to keep every state then turns seven cases red with the fix, each by its assertion, where without it
those seven and the control are timeouts; and a `collect` that always answers "collected" turns the
control alone red. `gc.txt` there times a `gc()` on heaps of three sizes.

<a id="f34"></a>
## F34 — doc-links exited with `ENOENT` on a tracked file deleted and not staged

**Package** repo · **Kind** fix · **Status** **Retired — fixed 2026-12-08** by f34a, the first
commit of the backlog batch F34, F35 and F31, which the maintainer chose 2026-12-07, at Phase 17's
boundary, as an exception to [SR48](standing-rules.md#sr48): a second batch between two feature
releases, which releases nothing; it runs without a plan, and ships in no package. Opened 2026-11-18
by the [Phase 19 plan](demo/plan.md)'s step 8; noticed at its step 3

As opened: `tools/doc-links.mjs` lists the files it reads with git, and reads each with
`readFileSync`. A file git still tracks but that is gone from the working tree, deleted without
`git rm`, makes that read throw, and the script exits 1 with Node's stack trace:
`Error: ENOENT: no such file or directory`, at `tools/doc-links.mjs` line 219. It names the file,
and no link. Once the deletion is staged, the same tree gives the gate's ordinary report: each link
to the file dangles, named by file and line.

**Verified** at 72585db by the reviewing chat, on Linux and Node 22.23.5: with
`docs/demo/design-session.md` deleted by `rm`, the script printed the trace and exited 1; after
`git rm` of the same file it reported `docs/demo/plan.md:4` and `:140` among 4 dangling links.

**Not scheduled**, by SR48: the gate still fails, so nothing false passes, and the message names the
file. A step that deletes a file does so with `git rm`, and the prompts say so.

**What reopens it**: a deletion the trace hides, or a change to `tools/doc-links.mjs` for another
reason, which takes this with it ([SR33](standing-rules.md#sr33) runs the reviewer there).

**The fix**: skip a listed file that does not exist, or report it as deleted and not staged, and
then check the links to it as the staged case does.

**Fixed** (f34a): the script lists a tracked file deleted and not staged with
`git ls-files --deleted` and does not read it, as it does not once the deletion is staged, so each
link to it dangles, named by file and line; the summary line names the file after the untracked
ones. Measured on f34a's tree by the reviewing chat, on Linux and Node 22.23.5, and by f34a's
probes, on Windows and Node 26.4.0: with `docs/demo/design-session.md` deleted by `rm`, the script
reported the same four dangling links and the same counts as after `git rm`, and exited 1; with a
`.ts` file that no link reaches deleted by `rm`, it exited 0. At eeb1956, before the change, the
first still printed the trace (f34a's probe P0). The two files it reads by name,
`tools/published-links.txt` and `docs/README.md`, are not skipped: without either, staged or not, it
exits with Node's `ENOENT`, as before, and its header comment says so.

<a id="f35"></a>
## F35 — Two `test-setup.ts` files did not type-check under their spec configs

**Package** rules, signals · **Kind** fix · **Status** **Retired — fixed 2026-12-08** by f35a, the
second commit of the backlog batch F34, F35 and F31, which the maintainer chose 2026-12-07, at Phase
17's boundary, as an exception to [SR48](standing-rules.md#sr48): a second batch between two feature
releases, which releases nothing; it runs without a plan, and ships in no package. Opened 2026-11-20
by the [Phase 12 plan](eval-rules/plan.md)'s step 4; noticed at its step 3

As opened: `modules/eval-rules/src/test-setup.ts` and `modules/eval-signals/src/test-setup.ts` pass
`errorOnUnknownElements` and `errorOnUnknownProperties` to `jest-preset-angular` 17.0.1's
`setupZoneTestEnv`, and `tsc -p <project>/tsconfig.spec.json --noEmit` reports `TS2353` at line 4 of
each: `'errorOnUnknownElements' does not exist in type 'SetupOptions'`. `SetupOptions` extends
`@angular/core/testing`'s `TestEnvironmentOptions`, which declares both, so the type is not resolved
there under those configs. `eval-forms`' identical file reports nothing, under a spec config whose
`moduleResolution` is `bundler`, and neither does the demo's. The gate does not see it: ts-jest does
not type-check, and lint runs no `tsc`. Whether the two options take effect under Jest is not
measured.

**Verified** on step 4's fifth pin by the reviewing chat: `tsc` on the four spec configs
(`tsc-spec.log` in step 4's fifth pack). The runs print other errors too, which this entry does not
examine. On 2026-11-28, `tsc -p modules/eval-rules/tsconfig.spec.json --noEmit` printed this entry's
line 4, [F32](#f32)'s 26 `TS1205`, and one more, `evaluate-rule.spec.ts` line 166
(`TS2322`: a getter typed `unknown` among the functions), which 12.7t typed as the function its
first read gives.

**Not scheduled**, by SR48: nothing ships from a test setup, no sentence states it, it is no route
past a guard, and it blocks no plan. **What reopens it**: a step that type-checks the specs, or a
test that relies on the two options. **The fix**: the two spec configs' module resolution, as
`eval-forms`' is, measured then.

**Fixed** (f35a): both spec configs resolve modules as `bundler`, as `eval-forms`' and `eval-core`'s
do and as the [Phase 17 plan](eval-template/plan.md)'s step 2 gave `eval-template`'s, where they had
`node10`. Measured by f35a's `tsc` runs, on Windows, Node 26.4.0 and TypeScript 6.0.3, pinned in its
pack `mf35a` (`tsc-0-*.log` on bfb317e's tree, `tsc-1-*.log` on f35a's), with the counts the
reviewing chat's runs on Linux gave: `tsc -p <project>/tsconfig.spec.json --noEmit` no longer
reports `TS2353` at line 4 of either `test-setup.ts`; for `eval-signals` it no longer reports the
eight `TS2307`s, "Cannot find module '@angular/core/testing'", that it reported under `node10`; and
it reports no new error. Left, and not this entry's: [F32](#f32)'s 26 `TS1205`s in each,
and `eval-signals`' 12 `TS2304`s, "Cannot find name 'WeakRef'", under the `lib` that
`tsconfig.base.json` gives, `es2020` and `dom`. The gate's counts did not move. Whether the two
options take effect under Jest is still not measured.

<a id="f36"></a>
## F36 — The demo's `dependencies.example.spec.ts` times out under a full gate's load

**Package** demo · **Kind** test gap · **Status** **Retired — fixed 2026-12-01**; ships in no
package. Opened 2026-11-22 by 0.16.1's post-publish commit, from two Phase 12 step 4 reports of 2026-11-21

A case of `apps/demo`'s `dependencies.example.spec.ts` reached Jest's 5 s timeout in a full gate on
the maintainer's machine twice: once while the code-reviewer ran scripts beside the gate, and once
under the gate's own load. Each time it passed on the next run, with no edit. The prompts since
have the gate re-run once when that case alone fails, and the reviewer runs after the gate.

On 2026-11-22 it timed out a third time on the maintainer's machine (Windows, Node 26.4.0, npm
12.0.1), in the full gate's first run for the commit that recorded F33's failure message, run alone:
`● the dependencies page, zoneless › dependencies: shows the value and the keys read, and new ones
after the expression changes`, with `thrown: "Exceeded timeout of 5000 ms for a test.`. The re-run,
alone, on the same tree, was green. It meets what reopens the entry, below, on both counts: a gate
run with nothing else running, and a third timeout.

**Not measured** by the reviewing chat: its gates, run alone, have not timed it out.

**Not scheduled**, by SR48: the timeout fails the gate, so nothing false passes, and the re-run
tells it from a failure.

**What reopens it**: a timeout in a gate run with nothing else running, or a third one.

**The fix** (2026-12-01): timed alone on the maintainer's machine (Windows, Node 26.4.0), three runs
one after another with nothing else running: 1,859 ms with Jest's cache off (`--no-cache`), then
1,161 ms and 177 ms. In a full gate, the three timeouts above are the measurement. The case's
timeout was made 20 s, with that reason beside it in the spec; a hang still fails. The case is not
lightened: what it checks, the page's value and keys before and after an edit, is the page's claim.
Since 2026-12-19 its 20 s is the demo's default ([F37](#f37)), set in `apps/demo/jest.config.ts`,
and the case carries none of its own.

*Recorded*: the entry; the probe logs of the pack `mdocs`.

<a id="f37"></a>
## F37 — Demo cases have each timed out once in a full gate, and passed on the next run

**Package** demo · **Kind** test gap · **Status** **Retired — fixed 2026-12-19**; ships in no
package. Opened 2026-12-12 by its own docs commit,
from the first gates of f31a (2026-12-09) and of the [Phase 18 plan](forms/phase-18-plan.md)'s
step 6 (m18-6a, 2026-12-12); the backlog batch chosen at the Phase 13 plan's boundary
([SR48](standing-rules.md#sr48)), with [F38](#f38)

Cases of `apps/demo`'s specs have reached Jest's 5 s timeout in a full gate
([SR8](standing-rules.md#sr8)) on the maintainer's machine, and each passed on the next run, alone,
on the same tree, with no edit. None of those commits changed a file under `apps/demo`:

| Case | When | Next gate |
| :--- | :--- | :--- |
| `the template problems page, zoneless › problems: lists the three problems, and none after the expression box holds one #else` (`apps/demo/src/app/features/template/problems.example.spec.ts`) | f31a's first gate, 2026-12-09, on the tree of 2b4560e | Green |
| `the signals error-policy page, zoneless › error-policy: shows each policy's line, and the value three times once the customer has a name` (`apps/demo/src/app/features/forms-signals/error-policy.example.spec.ts:20`) | The Phase 18 plan's step 6, m18-6a's first gate, 2026-12-12, on the tree of 490df4d | Green |
| `` the survey-rule page, zoneless › survey-rule: shows the run's values, and the new ones after `Q1:1` changes to 2 in the data box `` (`apps/demo/src/app/use-cases/survey-rule.example.spec.ts:20`) | The Phase 13 plan's step 7, m13-7b's first gate, 2026-12-16, on the tree of 98d6fe9 | Green |

The 2026-12-12 run's message was kept, in `m18-6a/gate.log`, outside the repository:
`● the signals error-policy page, zoneless › error-policy: …`, with
`thrown: "Exceeded timeout of 5000 ms for a test.`, and the 2026-12-16 run's in `m13-7b/gate.log`.
The first was recorded in [backlog-in-flight.md](backlog-in-flight.md) as one timeout, not an
entry; the second opened this one, as [F36](#f36), the same symptom on the
dependencies page, was opened at its second; the third is a row here, added by the Phase 13 plan's
step 8.

**Not measured** by the reviewing chat: it runs no Jest. The timings below are the maintainer's
machine's, from the pack `mf37b`.

**Scheduled** on 2026-12-18, with [F38](#f38), as the backlog batch the maintainer chose
at the
[Phase 13 plan](eval-rules/phase-13-plan.md)'s boundary ([SR48](standing-rules.md#sr48)). Until then
it was not scheduled, by SR48: the timeout fails the gate, so nothing false passes, and the re-run
tells it from a failure. Meanwhile a prompt that runs the gate re-runs it once, alone, when one demo
case alone times out, and red twice is a stop.

**What reopens it**: a case timing out twice on one tree, or a timeout in CI. A third demo case
timing out was also named here, and on 2026-12-16 one did, the third row: the entry stays not
scheduled while the Phase 13 plan is active ([SR48](standing-rules.md#sr48)), and whether to
schedule it is the maintainer's at that plan's boundary.

**The fix** (2026-12-19): each case timed alone on the maintainer's machine (Windows, Node 26.4.0,
Jest 30.2.0), three runs one after another with nothing else running, the first with Jest's cache
off (`--no-cache`): the template problems case 1,150 ms, then 1,029 ms and 181 ms; the signals
error-policy case 1,363 ms, then 683 ms and 252 ms; the survey-rule case 1,155 ms, then 369 ms and
194 ms. In a full gate, the three timeouts above are the measurement, and [F36](#f36)'s on a fourth
page. The demo's default timeout is 20 s, set in `apps/demo/jest.config.ts` with that reason beside
it, and F36's case, which carried its own 20 s, now takes the default; a hang still fails. No case
is lightened, and none changes its subject.

*Recorded*: the entry; the run logs of the pack `mf37b`.

<a id="f38"></a>
## F38 — The demo's footer can show a new commit beside a previous deploy's versions

**Package** demo · **Kind** fix · **Status** **Retired — fixed 2026-12-19**; ships in no package.
Opened 2026-12-13 by its own docs commit, from
the [Phase 18 plan](forms/phase-18-plan.md)'s step 10; the backlog batch chosen at the Phase 13
plan's boundary ([SR48](standing-rules.md#sr48)), with [F37](#f37)

The footer (`apps/demo/src/app/footer.ts`) shows the commit the site is built from, which the Pages
workflow writes into the bundle, and each package's name and version, which it reads at run time
from `packages/<folder>/package.json`, the manifests the build copies. It reads them through
`SOURCE_FETCH`, whose default was `fetch(url)` with no options (`apps/demo/src/app/source-view.ts`),
so the browser could answer from its HTTP cache. The bundle's file name changes with each build and
a manifest's address does not, so the two can come from different deploys, and the page says nothing
of it.

On 2026-12-13, after the `Pages` deploy from 8e91465 (the Phase 18 plan's step 10), the maintainer's
browser showed "Built from commit 8e91465" with `@zvenigora/ng-eval-forms 0.9.0` and
`@zvenigora/ng-eval-rules 0.1.0`, where that commit's manifests read 0.10.0 and 0.1.1. The deployed
files read 0.10.0 and 0.1.1 when fetched apart from the page, and after a reload that bypassed the
cache (Ctrl+Shift+R) the footer listed 0.10.0 and 0.1.1.

The source view reads an example's file from `source/` through the same function, so it could show a
previous deploy's source beside a new page in the same way; not observed.

**Not measured** by the reviewing chat: the cache headers the site's responses carry, and how long a
stale copy would have lasted without the reload. Which cache answered, the browser's or one between
it and the site, is not known either.

**Scheduled** on 2026-12-18, with [F37](#f37), as the backlog batch the maintainer
chose at the
[Phase 13 plan](eval-rules/phase-13-plan.md)'s boundary ([SR48](standing-rules.md#sr48)). Until then
it was not scheduled, by SR48: the demo ships in no package, the commit line is right, and a reload
shows the versions the commit holds. Meanwhile a release's footer read is made after a reload that
bypasses the cache.

**What reopens it**: a footer or source view that stays stale after such a reload, or a release
record that cites a stale footer.

**The fix** (2026-12-19), in the demo only: `SOURCE_FETCH`'s default is
`fetch(url, { cache: 'no-cache' })`, in `apps/demo/src/app/source-view.ts` with that reason beside
it, so the browser revalidates a copy it holds before using it, for the footer's manifests and the
source view's examples alike. A case in `source-view.spec.ts` replaces the global `fetch` for itself
alone and checks that the default calls it with the address and that option, and returns its
response. The probes of the pack `mf38b` turned that case red with the option removed, with
`cache: 'reload'`, and with another response returned. No package changes.

*Recorded*: the entry; the probe logs of the pack `mf38b`.

---

# Retired

Kept with their reasons. A retired entry tells the next reader the question was asked and answered.

<a id="r1"></a>
## R1 — `ASYNC_HOOK_MESSAGE`'s dangling `{@link}` — **Retired, fixed**

`eval-hooks.ts:37` carries an `{@link ASYNC_HOOK_MESSAGE}` that did not resolve for consumers because
the symbol was not exported. Carried as open through three side-effects step summaries, assigned to
Phase 1 step 6.

**Fixed.** `ASYNC_HOOK_MESSAGE` is exported from
[`eval/public-api.ts:12`](../modules/eval-core/src/lib/internal/classes/eval/public-api.ts#L12) and
reaches `src/public-api.ts` through the barrel. Verified 2026-09-06.

<a id="r2"></a>
## R2 — `model-source.spec.ts`'s "registrars are stubs" comment — **Retired, fixed**

A comment at `model-source.spec.ts:76-77` said "this step's registrars are stubs" in the present
tense — false from Phase 6 step 4 onward, and false for all three registrars after step 5. Deferred by
step 5 **into step 6's file list** rather than fixed in place, on the disposition that the next step to
work in the area owes the comment.

**Fixed.** Step 6 did it; no occurrence of `stub` remains in that file. Verified 2026-09-06.

Worth keeping as a record because it is the deferral pattern that *worked*: handed to a named step
whose file list already included the file, rather than to a phase.

<a id="r3"></a>
## R3 — `eval-core` missing its `release.version` blocks — **Retired, superseded**

Phase 3 step 6 decided deliberately that `eval-signals` would keep its `release.version` and
`nx-release-publish` config while `eval-core` was left alone. **The circumstance that decision rested
on is gone**, and it was not overturned on review.

Leaving `eval-core` without a `release.version` block was sound while the workspace versioned
**fixed**: a fixed group resolves one current version for every project and overrides each project's
own resolution, so `eval-core`'s resolver was never consulted for anything that survived.

Independent versioning removed the mask, and the divergence became three live behaviours:
`eval-core` read its version from `modules/eval-core/package.json` instead of its `eval-core@0.3.0`
tag; it wrote bumps into that **tracked source** manifest while its siblings wrote into gitignored
`dist/` ones; and `nx-release-publish` fell back to the project root, so publishing would have handed
npm `modules/eval-core` — source, with no build output in it.

**All three projects now carry the same blocks** (`currentVersionResolver: "git-tag"`,
`fallbackCurrentVersionResolver: "disk"`, `manifestRootsToUpdate: ["dist/{projectRoot}"]`, and
`nx-release-publish` with `packageRoot: "dist/{projectRoot}"`). Verified 2026-09-06.

The **CI test configuration** half of that step-6 divergence is untouched by this and is [F1](#f1).

<a id="r4"></a>
## R4 — Two false cross-references asserting [A8](#a8) was tracked — **Retired, corrected**

Two places stated that `EvalService._activeStates` was already recorded in `ROADMAP.md`'s deferred
defects. It never was, in any revision.

- [`signals/step-4-summary.md` § 5.2](signals/step-4-summary.md) — "Pre-existing `eval-core`, already
  in `ROADMAP.md`'s deferred defects."
- `eval-signal.memory.spec.ts:99` — a comment citing `(ROADMAP.md, "Deferred defects")` beside
  the assertion that pins the behaviour. *(No longer linked. The line had already drifted, and
  [A8](#a8)'s step 2 replaced that case, comment and all, on 2026-09-25.)*

Six further documents — every `docs/forms/step-*-summary.md` § 5.3 tail — carried the item forward
without repeating the claim, which is why the item stayed visible while remaining untracked.

**Corrected 2026-09-06**: both sites now point at `docs/backlog.md`, [A8](#a8). Retired here rather
than deleted because the failure mode is the reason this file exists, and the next person tempted to
write "already tracked in X" without opening X should be able to read what it cost.
