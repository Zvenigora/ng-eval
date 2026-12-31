# Changelog — `@zvenigora/ng-eval-signals`

All notable changes to `@zvenigora/ng-eval-signals` are documented in this file. The other packages in this repository keep their own, listed in the [root changelog](../../CHANGELOG.md).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [Unreleased]

---

## [0.11.0] - 2026-12-31

**A `caseInsensitive` that is not a boolean is refused, and the `eval-core` range is
`>=0.17.0 <0.18.0`.** A minor that changes behaviour ([A73](../../docs/backlog-retired.md#a73)). No
declaration or member in 0.10.0's `.d.ts` changes.

### Changed
- **A `caseInsensitive` that is not a boolean, nor `undefined`, throws a `TypeError`**
  ([A73](../../docs/backlog-retired.md#a73)), from `createSignalContext`, and from
  `createEvalSignal` and `createEvalSignalAsync` for their `eval`, whatever `onError` is. Up to
  0.10.0 a value that is truthy and not `true` turned the option on in some places and not in
  others: over `{ count: signal(1) }`, `eval: { caseInsensitive: 'false' }` read `COUNT` as `1`, and
  `let item = 7; ITEM` as `undefined`. One that is falsy, `null` and `0` among them, left it off.
- **The `eval-core` range is `>=0.17.0 <0.18.0`**, where it was `>=0.16.6 <0.17.0`: over 0.16.6
  `createSignalContext` would take a `caseInsensitive` that is not a boolean.

---

## [0.10.0] - 2026-12-29

**An assignment refused because its target's name is on `eval-core`'s blocklist throws under every
`onError`, and the `eval-core` floor is 0.16.6.** A minor that changes behaviour
([A67](../../docs/backlog-retired.md#a67)): the read throws that refusal, where `onError` handled
it. No declaration or member in 0.9.0's `.d.ts` changes but for documentation comments. `eval-forms`
0.11.0 releases with it, since `eval-forms` 0.10.0's range stops below this version.

### Changed
- **An assignment refused by its target's name throws under every `onError`.** Where `eval-core`
  refuses an assignment or an update because its target's name is on its blocklist of dangerous
  names, as for `constructor = 1` or `user.constructor = 1`, `createEvalSignal` and
  `createEvalSignalAsync` now throw its `BlockedWriteError` from the read whatever `onError` is, as
  they do a `SignalContextWriteError`: it is a bug in the expression, on every recompute with every
  dataset. Up to 0.9.0 `onError` routed it, so `'undefined'` read `undefined` and a function was
  called with it. The error is `eval-core`'s, as thrown: its `key` is the name, and it does not
  carry the expression. Under `caseInsensitive` a bare spelling of `this`, `THIS = 1`, throws the
  same way, and over an `EvalContext` you built `user.constructor = 1` does too. A refused read,
  `user.constructor`, still goes through `onError`. [A67](../../docs/backlog-retired.md#a67).
- **The `eval-core` floor is 0.16.6**, the first release that exports `BlockedWriteError`:
  `>=0.16.6 <0.17.0`, where it was `>=0.16.0 <0.17.0`.

### Fixed
- **Documentation: what the write refusal covers.** The README's "Two things this does not
  catch" listed two of the routes by which an expression still writes what it was given: it now
  says the context is asked only at the expression's own writes and calls, and lists a built-in
  outside `eval-core`'s table, such as `getOrInsert` on a `Map` or a `WeakMap`, among the
  known routes, none of them asked about. The context's JSDoc says the same.
  [A64](../../docs/backlog.md#a64).
- **Documentation: not every refused write is a `SignalContextWriteError`.** The README and the
  JSDoc of `SignalContextWriteError`, `createSignalContext` and `createEvalSignal` said an
  assignment throws it. `eval-core` may refuse a write itself first, with its own error; each now
  says so, and the README and `createEvalSignal`'s JSDoc say which of them bypass `onError`.
  [A67](../../docs/backlog-retired.md#a67).
- **Documentation: a call's result.** The README said a call's result counts as given even when
  it is new, and `SignalContextWriteError.kind`'s JSDoc said `'member'` covers anything got back
  from a call. What the expression made itself stays its own when a call hands it back:
  `(() => ({}))().x = 1` writes, as it has since 0.3.0. Both now say so.
  [A64](../../docs/backlog.md#a64).

### Documentation
- **The README links the [guide](../../guide/README.md), and no longer links the backlog or a
  plan.** The guide starts from a task and states no contract: the README stays the reference.
- **The README links the [demo site](https://zvenigora.github.io/ng-eval/)**, which runs examples of
  this package in the browser.

---

## [0.9.0] - 2026-11-08

**A member read lets a getter's throw reach the signal, and the `eval-core` range moves to 0.16.** A
breaking minor: no symbol of this package changes shape, and **no shipped code of it changes**, so
the `.d.ts` is byte-identical to 0.8.0's. What changes is the behaviour it forwards from
`@zvenigora/ng-eval-core` 0.16.0 ([A55](../../docs/backlog-retired.md#a55),
[A48](../../docs/backlog-retired.md#a48); the [A48 plan](../../docs/a48/plan.md)). That release's
other changes to a member read reach an expression's reads as well; its CHANGELOG lists them.
Whether its changes to a member write reach a signal depends on the context. Over a record, or a
context `createSignalContext` built, the signal context's write guard refuses a member write to any
object the evaluation did not create first, as before, so `this.k = 5`,
[A50](../../docs/backlog-retired.md#a50)'s path, and `ns.k = 5` over an `EvalScope` the context
holds as a value, [A51](../../docs/backlog-retired.md#a51)'s, each throw a `SignalContextWriteError`
of kind `member` and key `k`. Over an `EvalContext` the caller built, which reaches `eval-core`
unchanged, both reach the signal as they reach `eval-core`: `this.k = 5` over a host's `Registry`
that holds `k` now writes its map, where it set an own property on the instance, and `ns.k = 5` is
now refused with `Write to an evaluation scope is blocked`, an error the signal's `onError` handles,
where it set an own property on the scope.

### Breaking
- **The `eval-core` range is `>=0.16.0 <0.17.0`**, where it was `>=0.15.0 <0.16.0`: the behaviour
  below exists only in 0.16.0.
- **A member read lets a getter's throw reach the signal, in both case modes.** Over a context holding
  an object whose inherited getter `t` throws, a `createEvalSignal` over `x.t` read `undefined` under
  every `onError`, so a function policy never saw the error. Under the default `onError` it now throws
  the getter's error on read, and a function policy receives it; `onError: 'undefined'` still reads
  `undefined`. Under `caseInsensitive` `x.t` over an own getter already threw, as `eval-core`'s
  CHANGELOG says.

### Fixed
- **Under `caseInsensitive`, `c.g` calls an inherited getter `g` once.** Over an instance whose class
  declares a getter `g`, a signal over `c.g + 1` called it twice per evaluation, and now calls it
  once; case-sensitively it was called once before too.

---

## [0.8.0] - 2026-10-31

**An `await` is evaluated only where its value is the result, and the `eval-core` range moves to
0.15.** A breaking minor: no symbol of this package changes shape, and **no shipped code of it
changes**, so the `.d.ts` is byte-identical to 0.7.0's. What changes is the behaviour it forwards
from `@zvenigora/ng-eval-core` 0.15.0 ([A24](../../docs/backlog-retired.md#a24),
[A25](../../docs/backlog-retired.md#a25); the [A24 plan](../../docs/a24/plan.md)). That release
also carries [A27](../../docs/backlog-retired.md#a27) and [A38](../../docs/backlog-retired.md#a38),
measured through this package: `[1, 2].map(x => x * k)` recomputes to `[3, 6]`, and
`` String.raw`a\nb` `` gives `"a\\nb"`, while `` Object.assign`x` `` is still refused by the write
guard.

### Breaking
- **The `eval-core` range is `>=0.15.0 <0.16.0`**, where it was `>=0.14.0 <0.15.0`: the behaviour
  below exists only in 0.15.0.
- **An `await` anywhere but the result is refused.** Up to 0.7.0 an `await` handed the walk a
  promise wherever it sat, so as an operand it gave a wrong value:
  `(async () => (await loadUser(id)).name)()` was `undefined`, and `(async () => (await p) * 10)()`
  `NaN`. Each now throws `Unsupported await position: an await is evaluated only as the result of
  the expression - …`. The async signal's run rejects with it, and `status()` reads `'error'`; a
  `createEvalSignal` over it throws on read under the default `onError`. So do forms that resolved
  before, since in none is the `await`'s value the result, such as `(async () => [await p])()` and
  `(async () => f(await p))()`; `eval-core` 0.15.0's CHANGELOG lists them.
- **An accepted `await` gives its operand itself on the sync path.** `createEvalSignal` over
  `(async () => await p)()` reads `p`, the caller's promise, where it read a new promise racing it,
  and over `(async () => await 1)()` reads `1`, where it read a promise resolving to `1`. The async
  signal's resolved value is unchanged.
- **No `await` is bounded in time.** Each raced its operand against a 30-second timer, which
  rejected the run if the operand had not settled within it. Nothing arms a timer now; a host that
  wants a bound wraps its own promise.

### Fixed
- **A rejection behind an accepted `await` reaches the async signal as it was raised.** An `Error`
  arrives by identity with its message unchanged, where ` at position <start>-<end>` was appended
  to it once per evaluation that saw it; one that is not an `Error` arrives wrapped as it does with
  no `await`, `'x'` as an `Error` `"x"`, where it was `Await expression failed: x at position …`.
  `onError` sees the same.
- **No `await` arms a timer it never clears.** Each armed a 30 000 ms `setTimeout`, cleared by
  nothing, so under Angular's zone an application waiting for stability, server rendering
  included, waited out 30 s per `await` evaluated, beside the run's own pending task
  ([Stability](README.md#stability)).

### Changed
- The README's "An `async` arrow's `await` is a pass-through" is rewritten for the behaviour above:
  where an `await` is accepted, the refusal's message, and the two-signal form for a value used as
  an operand. Its link to `eval-core`'s A24 follows the entry to `docs/backlog-retired.md`.
- The comment on the recompute's scope-depth unwind in `eval-signal.ts` says every scope push site
  in `eval-core` pops in a `finally`, and the arrow site, the one the unwind was written against,
  since Phase 2 step 0 ([A9](../../docs/backlog-retired.md#a9)). It said "both visitor push sites",
  a count from that step, when the second was `pattern.ts`, which no longer pushes a scope.
  Documentation only: the comment reaches the bundle, not the `.d.ts`.

---

## [0.7.0] - 2026-10-26

**An assignment records only the reads JavaScript makes for it, and the `eval-core` range moves to
0.14.** A breaking minor: no symbol of this package changes shape, and **no shipped code of it
changes**, so the `.d.ts` is byte-identical to 0.6.1's. What changes is the behaviour it forwards
from `@zvenigora/ng-eval-core` 0.14.0, which evaluates an assignment's target as JavaScript does
([A45](../../docs/backlog-retired.md#a45) part 2, [A44](../../docs/backlog-retired.md#a44),
[A52](../../docs/backlog-retired.md#a52)).

### Breaking
- **An assignment's `dependencies` follow its reads.** With `trackDependencies: true`:
  - `count = 5` records nothing, where up to 0.6.1 it recorded `count`. Case-sensitive, it is no
    longer recomputed when `count` changes either. Under `caseInsensitive` it still is, since
    resolving the write's key reads `count` ([A49](../../docs/backlog-retired.md#a49)), so the recompute
    change is case-sensitive only.
  - `user.name = "Bob"` records `user`, where it recorded `user` and `user.name`, and
    `user.a.b = 1` records `user` and `user.a`, where it also recorded `user.a.b`. Each is still
    recomputed when `user` changes.
  - `x++` and `++x` record `x`, where they recorded nothing. They were recomputed when `x` changed
    and still are.

  Every one of these throws `SignalContextWriteError` on every recompute, in both modes. Where the
  expression spells its key as the data does, the error is unchanged: its class, `kind`, `key`,
  `expression` and message; a case-variant member key under `caseInsensitive` is the second entry
  under Fixed. A compound assignment, `count += 5` or `user.name += "Bob"`, records what it recorded
  before, and an expression that writes only into an object it created,
  `let o = { a: count }; o.a = 1`, is unchanged. No case in this package's suite changed for it; one
  is added, for the second Fixed entry, so the suite is at 444.

### Fixed
- **Under `caseInsensitive`, a source holding `null` reads as `null`**, where it read as
  `undefined`: over `{ nul: signal(null) }`, `nul === null` gives `true` where it gave `false`, and
  `nul + 1` gives `1` where it gave `NaN`. This change is `caseInsensitive` only; a case-sensitive
  read already gave `null`.
- **Under `caseInsensitive`, a member write spelled differently from its target names the key the
  target holds**: over `{ user: signal({ name: 'a' }) }`, `user.NAME = "Bob"`, `user.NAME += "x"`
  and `user.NAME++` throw `SignalContextWriteError` with `key` `name` and a message naming `'name'`,
  where up to 0.6.1 both named `NAME`, the key as the expression spelled it. `eval-core` 0.14.0 asks
  the write policy about the key its lookup matched (A44), as `EvalMemberWrite.key` and
  `SignalContextWriteError.key` already documented. Case-sensitive, the key is as written.

### Changed
- **The `eval-core` floor raised**: `>=0.13.0 <0.14.0` → `>=0.14.0 <0.15.0`. **The floor rises
  rather than only the ceiling** because the entries above describe behaviour that exists only with
  `eval-core` 0.14.0: under a range admitting 0.13.x, what `dependencies` reports for an assignment
  would depend on which evaluator the install resolved. The README's peer line gives the floor's
  reason.
- **The README's "Only your own record's keys are respelled" names the exception**: under
  `caseInsensitive` a member write's `SignalContextWriteError.key` is the key its target object
  holds. No code change.

---

## [0.6.1] - 2026-10-22

### Changed
- **The README opens with Install, Sibling packages and Security**, as `eval-core`'s does, and
  quotes each peer range verbatim, where it abbreviated `@angular/core`'s. A case checks every
  quoted range against the manifest. Expression syntax and the evaluator's options are documented
  in `eval-core`'s README, which this one now points to in place of the repository README. No code
  change.

---

## [0.6.0] - 2026-10-20

**A source function's `this` is now a guarded view of the `EvalContext`, `this` evaluates only as
the object of a member access, and the `eval-core` range moves to 0.13.** A breaking minor: no
symbol of this package changes shape, and **no shipped code of it changes** — only the specs named
below — so the `.d.ts` is byte-identical to 0.5.1's. What changes is the behaviour it forwards from
`@zvenigora/ng-eval-core` 0.13.0, which closes a route that reached a dangerous function through
the context ([A39](../../docs/backlog-retired.md#a39),
[A42](../../docs/backlog-retired.md#a42)). That release does not close every route; `SECURITY.md`'s
[documented limits](../../SECURITY.md#documented-limits) state the ones that stay open in every
version.

### Breaking
- **`this` evaluates only as the object of a member access.** `this.k`, `this["k"]` and
  `this.fn()` resolve against the context as before. Anywhere else — as a value, an argument or an
  operand, `typeof this` included — `eval-core` 0.13.0 throws
  `Access to "this" outside a member access is blocked for security reasons`, where up to 0.12.1
  it evaluated to the `EvalContext` the walk ran against. Raising this release's floor to 0.13.0 is
  what hands that refusal to every consumer, so it is stated here as well as in `eval-core`'s own
  changelog. No expression shape this package documents uses `this` that way.
- **A function your source holds is called with a guarded view of the `EvalContext`, not the
  context itself.** `push` and `pop` on that view still act on the real context, so a function
  that pushes or pops a scope is unaffected and `createEvalSignal`'s depth unwind is unchanged.
  **Every other read of the view throws**
  `Access to "<key>" on the evaluation context is blocked for security reasons`, and a write
  throws a `TypeError` in strict mode. Up to 0.5.1 such a function received the context, could
  read every key it resolved and could write onto it.
  - **What this breaks**: a function held in your source and called bare — `fn()` — or as
    `this.fn()` can no longer reach the context's other keys through its own `this`. Give it the
    values it needs as arguments, or a scope of its own with an explicit `thisArg`, which
    `eval-core` 0.13.0 does not change.
  - **The view's identity is not stable**: every call receives a new one, even two calls in one
    recompute. Do not key a `WeakMap`, a `Set` or an identity comparison on a function's `this`.
  - **The assertions it changes**: the two `signal-context` pins that asserted the receiver's
    identity. Each is rewritten to assert the guard's contract — that `push` and `pop` reach the
    real context and nothing else does — and neither is dropped. No other assertion of this
    package changes; its suite stays at 438 cases, with one comment in
    `eval-signal-async.spec.ts` corrected to describe the view.
  - A signal context's own write policy is unaffected: `eval-core` still hands
    `checkMemberWrite` the real context as its write target, so `SignalContextWriteError` is
    raised exactly where it was.

### Changed
- **Peer range moved to 0.13.** `@zvenigora/ng-eval-core`: `>=0.11.0 <0.13.0` →
  `>=0.13.0 <0.14.0`. **The floor rises rather than only the ceiling**: the entry above describes
  behaviour that exists only with `eval-core` 0.13.0, and an install that resolved an earlier
  `eval-core` would take this release's documented contract against an evaluator that does not
  implement it — and that evaluator is one the advisory for A39 lists as affected.

---

## [0.5.1] - 2026-10-14

**`abortSignalKey`'s refusal reworded, and the `eval-core` peer range widened to admit 0.12.0.** A
patch, released with `eval-core` 0.12.0's colon-joined names
([Phase 9](../../docs/colon-identifiers/phase-9-plan.md)). No exported symbol changes shape: the
`.d.ts` differs from 0.5.0 in the `abortSignalKey` documentation comment only.

### Changed
- **Peer range widened.** `@zvenigora/ng-eval-core`: `>=0.11.0 <0.12.0` → `>=0.11.0 <0.13.0`.
  The floor is unchanged, since nothing here needs 0.12. Under `eval-core`'s
  `provideColonIdentifiers()` a signal reads a colon-joined key with nothing of this package's,
  and `dependencies` reports it as one segment of a path, as the README now says.
- **`createEvalSignalAsync`'s `abortSignalKey` refusal says the key must be a plain identifier**,
  and that a colon-joined name is refused even under `eval-core`'s `colonIdentifiers`. It said
  "it is not an identifier, so no expression could name it", which that option makes false: under
  it, an expression can name `run:abort`. The key is still parsed without the option, so what is
  refused is unchanged; the `abortSignalKey` documentation says the same
  ([Phase 9](../../docs/colon-identifiers/phase-9-plan.md) § 3.8).

---

## [0.5.0] - 2026-10-10

**An async signal, `createEvalSignalAsync` — Phase 5
([plan](../../docs/signals/phase-5-plan.md)).** A minor, additions only: four exports and one
service method. Nothing that shipped changes shape or behaviour — `createEvalSignal` still
carries a promise as its value — and both peer ranges are unchanged. The `.d.ts` differs from
0.4.0 by those additions and documentation comments.

### Added
- **`createEvalSignalAsync(expression, source, options?)`**, returning an `EvalSignalAsync`: a
  `Signal` whose value is the latest run's result, resolved as `eval-core`'s `evaluateAsync`
  resolves it — the value if it is a promise, and promises nested in arrays and plain objects.
  The walk runs inside a `computed()` and ends before the promise exists, so its reads are
  tracked per key as `createEvalSignal`'s are. A run starts at the first read after a change,
  and until it settles the value reads `undefined`, even for an expression with no promise in
  it. A superseded run's late settlement is discarded, and no rejection goes unhandled.
- **`EvalSignalAsync<T>`**: `EvalSignal<T>` plus `status`, a `Signal<EvalSignalStatus>`.
- **`EvalSignalStatus`**: `'idle' | 'loading' | 'resolved' | 'error'`, the words Angular's
  `ResourceStatus` uses for those states, declared here because at Angular 19 that type is an
  `enum`. There is no `'reloading'`: a new run, `invalidate()` included, discards the previous
  value.
- **`EvalSignalAsyncOptions`**: `EvalSignalOptions` plus `abortSignalKey`, the name under which
  each run's own `AbortSignal` is visible to its walk, aborted when a newer run supersedes it and
  on `destroy()`. A key no expression could read, or one a record source already has, is
  refused at construction.
- **`EvalSignalService.createAsync(expression, source, options?)`**, for callers outside an
  injection context. Like `create`, it never tears a signal down.
- **A rejection goes through `onError`**, with the contract it has on the sync path: rethrown on
  every read, read as `undefined`, or mapped once per rejected run. `SignalContextWriteError`
  bypasses it in every mode.
- **Each run holds the application unstable through `PendingTasks`** until it settles, is
  superseded or the signal is destroyed, so `ApplicationRef.whenStable()` and server rendering
  wait for the value.
- **Tested at Angular 19.2, 20.3, 21.2 and 22.2**, with the library unmodified (the plan's
  § 8 q1).

### Changed
- **The README's "Async expressions" section is rewritten** for the new primitive. It no longer
  offers an `async` arrow as the way to use `await`: the `await` there is a pass-through, right
  only as the arrow's result ([A24](../../docs/backlog.md#a24)), and a second signal is the
  tracked way to use a resolved value.

### Fixed
- **The README's `resource` composition is given for Angular 19 too** — `request` there,
  `params` from 20. It named `params` only, which does not compile at 19, inside the `>=19`
  peer range ([C6](../../docs/backlog-retired.md#c6)).

---

## [0.4.0] - 2026-10-07

**A built-in method that would write into what the expression was given is refused —
[C4](../../docs/backlog-retired.md#c4).** A breaking minor: such a call throws where it used to
mutate the caller's data, and `SignalContextWriteError.kind` widens to `'method'`. The `eval-core`
floor rises to 0.11.0, which asks about the call. The `.d.ts` differs from 0.3.0 in `kind`'s type
and the constructor's `kind` parameter, both widened, and in documentation comments.

### Breaking
- **A built-in method that would write into anything the expression did not create throws
  `SignalContextWriteError` — [C4](../../docs/backlog-retired.md#c4).** `user.tags.push("x")`,
  `user.tags.sort()`, `splice`, `reverse`, `fill` and the rest of `Array`'s mutators, the typed
  arrays' own, `Map#set`, `Set#add` and their removers, a `Date`'s setters, and, when the context
  supplies `Object`, `Object.assign` and `Object`'s other mutators each mutated `user()` from
  inside a `computed()`, and now throw, in every `onError` mode. So does each one reached through
  `call`, `apply` or `bind`, `[].push.call(user.tags, "x")`
  ([C5](../../docs/backlog-retired.md#c5)). What the expression created is still writable, as for
  a member write: `[...user.tags].sort()` and `let t = [...user.tags]; t.push("x"); t` work. Needs
  `eval-core` 0.11.0, which asks about the call.
- **`SignalContextWriteError.kind` is `'key' | 'member' | 'method'`**, so a `switch` over it that
  was exhaustive is not any more.

### Added
- **`kind` `'method'`**, with `key` naming the method as `eval-core` does,
  `'Array.prototype.push'`, and a message that names it and what to use instead: `toSorted`,
  `toReversed`, `toSpliced`, `with`, or a spread into a literal. `Cannot call
  Array.prototype.sort in expression 'user.tags.sort()': a signal expression may write only into
  objects it created. Use toSorted instead, which returns a sorted copy.`
- **Still not caught**, and documented in the README under "Writes are not supported": `test` and
  `exec` on a regex you supplied, which advance its `lastIndex`; and a method you wrote.

### Changed
- **Peer range `@zvenigora/ng-eval-core` `>=0.11.0 <0.12.0`**, from `>=0.10.0 <0.11.0`: 0.10.x
  never asks about a method call, so under it the guard above would not run.

### Security
- **The `eval-core` floor, 0.11.0, brings its fix for [B6](../../docs/backlog-retired.md#b6)**: an
  expression over a signal context no longer resolves a name on `eval-core`'s prototype-pollution
  blocklist, which it used to read off the context's empty `original`.

---

## [0.3.0] - 2026-10-04

**A signal expression may write into what it created, and not into anything it was given —
[C1](../../docs/backlog-retired.md#c1).** A breaking minor: an expression that wrote a member of a
signal value now throws, and the `eval-core` floor rises to 0.10.0, which the guard needs.

### Breaking
- **A member write into anything the expression did not create throws
  `SignalContextWriteError`.** `user.name = "Bob"`, `user.n++`, `let u = user; u.name = "Bob"`
  and `[user].map(u => (u.name = "Bob"))` each wrote into the object `user()` holds, from inside a
  `computed()`. Each now throws and writes nothing, with `kind` `'member'`, `key` the property
  name, and the message `Cannot assign to member 'name' in expression '…': a signal expression
  may write only into objects it created.` It bypasses `onError` in every mode, as a key write
  does. What the expression created stays writable — object, array and regex literals, rest
  values, arrow functions — so `let o = {}; o.a = 1` works, and so does writing into
  `{ ...user }`. A call's result counts as given even when it is new: spread it into a literal
  first. The guard is the context's, so it holds for `createSignalContext` used standalone too.
- **Peer range: `@zvenigora/ng-eval-core` `>=0.3.0 <0.10.0` → `>=0.10.0 <0.11.0`.** The guard
  needs `EvalContext.checkMemberWrite`; on an older `eval-core` nothing would ask the context, and
  member writes would land silently. The README's peer-dependency line states the new range.

### Added
- **`SignalContextWriteError.kind`**, `'key'` or `'member'`: which rule refused the write. It is
  an optional fourth constructor parameter defaulting to `'key'`, so every existing construction
  is unchanged.

### Known limitation
- **A mutating method is not caught** — [C4](../../docs/backlog-retired.md#c4). `user.tags.push("x")`,
  `splice`, `sort`, `Map#set` and their kin write from native code, so no member write is made
  and the guard is never asked: the call mutates `user()`. Documented in the README, under
  "Writes are not supported".

---

## [0.2.1] - 2026-10-03

Released because `eval-core` 0.9.0 falls outside 0.2.0's declared peer range. No code in this
package changes.

### Changed
- **Peer range widened** to admit `@zvenigora/ng-eval-core` 0.9.0:
  `>=0.3.0 <0.9.0` → `>=0.3.0 <0.10.0`. The lower bound is unchanged. The README's
  peer-dependency line states the new range.
- **With `eval-core` 0.9.0, an expression that reads `constructor`, `__proto__`, `prototype` or
  one of the four accessor definers off a string, number or boolean is refused** — over a
  signal holding `'abc'`, `name.constructor` now throws where it returned `String`. Nothing in
  this package reads one of those names off a primitive, so its own behaviour is unchanged.

---

## [0.2.0] - 2026-10-02

**Under `caseInsensitive`, a source key is named as the source spells it —
[C3](../../docs/backlog-retired.md#c3).** A breaking minor: no exported symbol changes shape, but
`EvalSignal.dependencies` and `SignalContextWriteError.key` report different strings. The peer
range widens to admit `eval-core` 0.8.0.

### Breaking
- **`dependencies` spells a path's first segment as the source does.**
  `createEvalSignal('COUNT + 1', { count }, { eval: { caseInsensitive: true }, trackDependencies: true })`
  reports `count`, where it reported `COUNT`. Only the first segment — the key of the context —
  is respelled; later segments are property names inside a value and stay as written, so
  `'user.NAME'` reports `user.NAME`. Without `caseInsensitive` nothing changes.
- **A write error names the source's key.** Under `caseInsensitive`, `COUNT = 5` over
  `{ count }` throws `SignalContextWriteError` with `key` `'count'` and a message naming
  `'count'`. 0.1.x named `'undefined'`; `eval-core` 0.8.0 under 0.1.x would name `'COUNT'`.
- **`getKey` on a `createSignalContext` context answers a source key with the source's
  spelling**, under `caseInsensitive`. A pushed scope still shadows the source, and a prior scope
  or a lookup you add keeps `eval-core`'s answer — which on `eval-core` 0.7.x and older is still
  that version's.

### Changed
- **Peer range widened** to admit `@zvenigora/ng-eval-core` 0.8.0:
  `>=0.3.0 <0.8.0` → `>=0.3.0 <0.9.0`. The lower bound is unchanged, so 0.3.0 to 0.7.0 remain
  supported, and the three changes above do not depend on 0.8.0: they rest on `get`'s resolution
  order and the dependency tracker's `reads`, both unchanged since 0.3.0. The README's
  peer-dependency line states the new range.
- `EvalSignal.dependencies` and `SignalContextWriteError.key` document the above, and the
  README's `trackDependencies` section says what is reported under `caseInsensitive`.

---

## [0.1.4] - 2026-10-01

Released because `eval-core` 0.7.0 falls outside 0.1.3's declared peer range. No exported
symbol's shape changes, and no code in this package behaves differently; what `eval-core` 0.7.0
changes reaches through it as described below.

### Changed

- **Peer range widened** to admit `@zvenigora/ng-eval-core` 0.7.0:
  `>=0.3.0 <0.7.0` → `>=0.3.0 <0.8.0`. The lower bound is unchanged, so 0.3.0 to 0.6.1 remain
  supported — which is also why `createEvalSignal` still calls the free `call` and still unwinds
  a stranded scope itself. The README's peer-dependency line now states the new range.
- **With `eval-core` 0.7.0, `this.fn()` over a `createSignalContext` context receives the
  context.** Every source key is resolved by the context's lookup, and `EvalContext.getThis` used
  to report that lookup function as the receiver; it now answers `undefined` for a lookup-resolved
  key, so the call falls back to the context, as a bare `fn()` already did.
  [A7](../../docs/backlog-retired.md#a7).
- **With `eval-core` 0.7.0, a write nested inside a call bypasses `onError`.**
  `[1].map(x => (country = 'CA'))` reaches `createEvalSignal` as `SignalContextWriteError` and is
  rethrown in every mode, like a direct assignment. It used to arrive as a plain `Error` and be
  routed by `onError`. [A6](../../docs/backlog-retired.md#a6).
- **Built with Angular 22.1 or later.** The `.d.ts` declares `EvalSignalService.ɵprov` as
  `ɵɵInjectableDeclaration<any>`, where 0.1.3, built with Angular 22.0, declared it with the
  service's own type. This is Angular's generated injection metadata, not this package's API, and
  that one line is the whole `.d.ts` difference from 0.1.3.
- **`LICENSE` and `CHANGELOG.md` ship in the package** for the first time.

---

## [0.1.3] - 2026-09-26

Released because `eval-core` 0.6.0 falls outside 0.1.2's declared peer range, so installing it
beside 0.1.2 raises a peer-dependency conflict. Two JSDoc corrections that ship in the `.d.ts`
ride with the range. No exported symbol's shape and no behaviour of this package changes.

### Changed

- **Peer range widened** to admit `@zvenigora/ng-eval-core` 0.6.0:
  `>=0.3.0 <0.6.0` → `>=0.3.0 <0.7.0`. The lower bound is unchanged, so 0.3.0 to 0.5.0 remain
  supported. The README's peer-dependency line now states the new range. It had said
  `>=0.3.0 <0.5.0` since 0.1.1, because 0.1.2 widened the manifest and not the README.
- **The JSDoc on `createEvalSignal` and on `EvalSignalService` now describes `eval-core` 0.6.0.**
  Both ship in this package's `.d.ts`. Documentation only.
  - `createEvalSignal` said `EvalResult.trace` "is drained by nothing". `eval-core` 0.6.0 adds
    `EvalResult.clearTrace()`, so it now says the trace is drained by nothing *this library
    calls*, and that `clearTrace()` is opt-in and uncalled here. A fresh `EvalState` per
    recompute is still what bounds the trace, and the factory is unchanged.
  - `EvalSignalService` said `EvalService` "tracks every state it builds in a strong `Set`
    drained only on destroy". `eval-core` 0.6.0 removes that set
    ([A8](../../docs/backlog-retired.md#a8)). It now says `EvalService` kept its states until destroy up to
    0.5.0 and keeps none from 0.6.0, and that what the factory needs is compile-once, which is
    `CompilerService`.

---

## [0.1.2] - 2026-09-17

### Changed

- **Peer range widened** to admit `@zvenigora/ng-eval-core` 0.5.0:
  `>=0.3.0 <0.5.0` → `>=0.3.0 <0.6.0`. Manifest only — no code, no exported symbol and no
  behaviour of this package changes. The lower bound is unchanged, so 0.3.0 and 0.4.0 remain
  supported.

---

## [0.1.1] - 2026-09-16

### Changed

- **Peer range widened** to admit `@zvenigora/ng-eval-core` 0.4.0:
  `"@zvenigora/ng-eval-core": "^0.3.0"` → `">=0.3.0 <0.5.0"`. `^0.3.0` resolves to
  `>=0.3.0 <0.4.0`, so installing `eval-core` 0.4.0 beside `eval-signals` 0.1.0 raised a
  peer-dependency conflict. **0.3.0 remains supported** — the range widens rather than moves, so no
  working installation stops working.

Nothing else changed: no source file, no export, no behaviour. This library works against both
`eval-core` 0.3.0 and 0.4.0, and its suite runs against both. The two `eval-core` 0.4.0 changes that
reach it are described under that release — A9's scope-pop repair, and the write relaxation, which
makes `(x => (x = 5))(1)` return `5` instead of throwing `SignalContextWriteError`. **Both are
`eval-core` behaviour, visible through this library rather than changed by it**, which is why this
is a patch.

The depth-mark unwind at this library's recompute boundary is **retained**, for two reasons the
release does not retire: the widened range still admits the leaking `eval-core` 0.3.0, and
`EvalContext.push` / `pop` are public methods on a published class, so a scope can be stranded with
no visitor involved at all. The second reason holds at any peer range.

---

## [0.1.0] - 2026-08-15

Phase 3 of the [roadmap](../../ROADMAP.md): the first release of `@zvenigora/ng-eval-signals`, which turns an expression plus a context of signals into an Angular `Signal`. Design and rationale in `docs/signals/phase-3-plan.md`; consumer documentation in the [package README](README.md). Requires `@angular/core >=19` and `@zvenigora/ng-eval-core ^0.3.0`.

### Added
- **`createEvalSignal(expression, source, options?)`**: The primary API. Compiles the expression once and returns an `EvalSignal` that recomputes when a signal-backed key the expression **read** changes — `shipping.set(0)` does not recompute `'price * quantity'`. The tracking is Angular's own rather than this library's: the walk is synchronous and a context read ends in a signal call, so running it inside a `computed()` records the dependency natively, per key. Each recompute gets a fresh `EvalState` while the `EvalContext` is built once and reused, which is what makes per-key tracking possible.
- **`createSignalContext(source, options?)`**: The context adapter on its own, for callers driving `EvalService` directly. Builds an `EvalContext` whose reads resolve through signals via a `lookups` resolver. Warns in dev mode about one-level nested signals (`{ user: { name: signal('a') } }`), a shape that tracks nothing.
- **`EvalSignalService`**: The DI-first entry point, for callers outside an injection context where the free function would throw `NG0203`. It supplies an injector and forwards everything else unchanged.
- **`EvalSignal.dependencies`**: Behind `trackDependencies`, the dotted paths the last recompute read, built on `eval-core` 0.3.0's `createDependencyTracker()`. A plain getter rather than a signal, so reading it neither triggers a recompute nor subscribes to one. Off by default because a registered read hook costs key resolution at every read site. Combining it with your own `eval.hooks` registry throws at construction rather than installing a hook into a registry the library does not own.
- **`EvalSignal.invalidate()`**: The escape hatch for a source with no reactive surface. Coarse by design and collapsing — three calls between two reads produce one recompute.
- **`EvalSignal.destroy()`**: Drops the compiled callback, the context and the recorded dependencies, and releases the `DestroyRef` registration. Idempotent; a destroyed signal reads `undefined` from that moment rather than from the next dependency change, and `invalidate()` afterwards is a no-op. Auto-teardown comes from the **ambient** injection context only: `options.injector` — which `EvalSignalService.create` always supplies — resolves services and does not scope lifetime, so those signals must be destroyed by hand.
- **`EvalSignalOptions`**: `eval` (forwarded to both the context and the walk, so `caseInsensitive` is set once), `equal`, `onError` (`'throw'` | `'undefined'` | mapper), `trackDependencies`, `injector`.
- **`SignalContextWriteError`**: The keys of a signal context are read-only; an assignment throws this, naming the key and the expression. It bypasses `onError` in every mode — an illegal assignment is a static property of the expression, not a runtime failure to render around.

### Notes
- **No async primitive.** An expression that calls an async function yields a signal carrying the **promise**, which composes with `resource({ params: () => sig(), loader: ({ params }) => params })` — the read must go in `params`, since a loader body runs untracked. `createEvalSignalAsync` is deferred to Phase 5; see the roadmap and the README's limitations.
- **Known limits**, all documented in the README: closures that escape an evaluation are not tracked, a member write (`user.name = 'x'`) bypasses the read-only policy, `SignalContextWriteError.key` is `undefined` under `caseInsensitive`, and nested signals are tracked only at the level that holds the signal.
- Nothing was added to `@zvenigora/ng-eval-core`, which is consumed at its published 0.3.0 surface.
