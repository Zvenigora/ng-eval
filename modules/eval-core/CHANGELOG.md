# Changelog — `@zvenigora/ng-eval-core`

All notable changes to `@zvenigora/ng-eval-core` are documented in this file. The other packages in this repository keep their own, listed in the [root changelog](../../CHANGELOG.md).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this package adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

A heading marked "(not published to npm)" is a version that was recorded here and never published.

Versions 0.1.104–0.1.107 are on npm without entries here.

---

## [Unreleased]

---

## [0.17.0] - 2026-12-31

**A `caseInsensitive` that is not a boolean is refused, and a `Registry`'s `options` are fixed when
it is built.** A minor that changes behaviour ([A73](../../docs/backlog-retired.md#a73)). With
documentation comments removed, one public declaration of 0.16.6's `.d.ts` changes: `Registry`'s
`options`, a property there, is a getter. `eval-signals` 0.11.0, `eval-forms` 0.13.0, `eval-rules`
0.6.0 and `eval-template` 0.2.0 release with it, since the range of each one's last release stops
below this version.

### Changed
- **The option `caseInsensitive` is a boolean, and any other value but `undefined` is refused with a
  `TypeError`** ([A73](../../docs/backlog-retired.md#a73)). `null`, `0` and the string `'false'` are
  among those refused. An evaluation refuses one when its state is created; `Registry`,
  `EvalContext`, `EvalScope` and `fromContext` refuse one in the options they are given. Up to
  0.16.6 a value that is truthy and not `true` turned the option on in some places and not in
  others: under `caseInsensitive: 'false'`, `o.COUNT` over `{ o: { count: 1 } }` read `1`, and
  `COUNT` over `{ count: 1 }` read `undefined`.
- **A `Registry`'s `options` are fixed when it is built.** They are a frozen copy of the options
  given, with `caseInsensitive` always a boolean, behind a getter with no setter. Code typed with
  `Registry` that assigns to `options`, and a subclass that declares a field of that name, no longer
  compile; in strict code the assignment throws. A spread copy of a registry no longer has
  `options`. Up to 0.16.6 `options` was the object given, and could be replaced, while the registry
  went on matching keys in the mode it was built in. A write followed `options`: on a
  case-insensitive registry that held `count`, with `options` set to `{}`, `COUNT = 5` under
  `caseInsensitive` left the key spelled `COUNT`.

---

## [0.16.6] - 2026-12-29

**A patch that gives a refused write a class of its own**, `BlockedWriteError`, the first of the
changes for [A67](../../docs/backlog.md#a67). What is refused, and when, is 0.16.5's. The class is
one new export, and no exported symbol changes shape. `eval-signals`, `eval-forms`, `eval-rules` and
`eval-template` take it through their `eval-core` ranges and do not release with it.

### Added
- **`BlockedWriteError`, for a write refused by its name.** When evaluation refuses the target of an
  assignment or an update because its name is on the prototype-pollution blocklist, as for
  `o.constructor = 1` or `constructor++`, the error is now a `BlockedWriteError`, whose `key` is the
  refused name. Under `caseInsensitive` so is the refusal of a bare spelling of `this`, `THIS = 1`.
  Up to 0.16.5 each was a plain `Error`. The class extends `Error` and the message is the same; its
  `name` is `BlockedWriteError`, so code that prints or compares `name` sees the new one. A refused
  read of such a name, `o.constructor`, is still a plain `Error`. `eval-signals` 0.9.0 and
  `eval-forms` 0.10.0 do not match the class, and route it as they did the plain `Error`.

### Changed
- **Documentation: the README links the [guide](../../guide/README.md).** The guide starts from a
  task and states no contract: the README stays the reference.

---

## [0.16.5] - 2026-12-25

**A patch that refuses two kinds of write that 0.16.4 let through**: a member write over a
`Registry`'s own members, [A60](../../docs/backlog-retired.md#a60), and a native writer called on an
`EvalScope`, [A61](../../docs/backlog-retired.md#a61). Each needs a host that places a `Registry`,
or an `EvalScope`, within an expression's reach. No exported symbol changes shape: the types are
0.16.4's. `eval-signals`, `eval-forms`, `eval-rules` and `eval-template` take it through their
`eval-core` ranges and do not release.

### Fixed
- **An expression could replace the members of a `Registry` the evaluator reads.** Over a context
  that is a `Registry`, which the host also holds in its own data as `self`, `self.get = 1` made a
  later read of `k`, a name it holds, throw `context.get is not a function`; `self.get = x => 99`
  made it answer `99`; and `self._registry = 1` broke reads and writes of it alike. Where `ns` is
  the namespace of a global prior scope over a `Registry`, `ns.get = 1` broke a read of a name that
  scope holds. A member write over one of `Registry`'s own methods or accessors, or over a field of
  its instances, is now refused, `Write to a registry's own member "get" is blocked`, on any
  `Registry` an expression holds, the evaluator's or not. Under `caseInsensitive` so is a case
  variant that reaches one, `self.GET = 1`. `self.k = 5` still sets a property on it. What is
  refused is the expression's own member write: a native function the host places in the context,
  such as `Object.assign`, can still write them, and so can a write one object further in,
  `self._registry.get = 1`. [A60](../../docs/backlog-retired.md#a60).
- **A native function could write an `EvalScope` held as a value.** Where a host places an
  `EvalScope` in the evaluation data, `ns` here, and beside it a native writer such as `Object` or
  `Reflect`, `Object.assign(ns, { _context: 9 })` and `Reflect.set(ns, "_context", 9)` replaced the
  scope's context, where the member write `ns._context = 9` is refused. Both are refused now,
  `Write to an evaluation scope is blocked`, and so are `Object.freeze(ns)` and
  `Reflect.set({}, "_context", 9, ns)`, which writes its fourth argument. This checks the calls an
  expression makes of the writers `eval-core` lists; it does not promise that no native function can
  write a scope. `[ns].map(Object.freeze)`, `Object.assign.bind(null)(ns, { _context: 9 })`,
  `Error.captureStackTrace(ns)` and a function of the host's own are among those that still can.
  [A61](../../docs/backlog-retired.md#a61).

---

## [0.16.4] - 2026-12-23

**A patch that fixes [A54](../../docs/backlog-retired.md#a54)**, a refusal of a blocked own name
that a remembered key could skip under `caseInsensitive`, and
[A68](../../docs/backlog-retired.md#a68), a getter or a lookup that a registered read hook could run
twice for one read of a name. No exported symbol changes shape: the types differ from 0.16.3's only
in `EvalHooks.hasReadHooks`' JSDoc. `eval-signals`, `eval-forms`, `eval-rules` and `eval-template`
take it through their `eval-core` ranges and do not release.

### Fixed
- **Under `caseInsensitive`, a member access could skip the refusal of a blocked own name.** The
  lookup cache could reuse a key it had found without looking at the object's other names. So over
  `y = { Prototype: 1 }`, once `y.PROTOTYPE` had been read, a host that added an own `prototype`,
  then deleted `Prototype` and added it back, left `prototype` first in the object's own order, and
  `y.PROTOTYPE` could still read `Prototype` and `y.PROTOTYPE = 2` still write it, where on an
  object of that order with no earlier lookup both are refused. The same held for other spellings
  the lookup matches to a blocked name, such as `y.prötotype`, which differs by an accent. The
  blocked property's value was neither returned nor written. A key found for a name that matches a
  blocked one is no longer remembered, and each of these is refused,
  `Access to dangerous property "prototype" is blocked for security reasons`. For two names that
  differ only in case and match no blocked one, the key found can still be remembered, a limit the
  README now states: checking the names on every access would cost each one the length of the
  object. [A54](../../docs/backlog-retired.md#a54).
- **A registered read hook could make the read of a name run a getter twice.** With one, as
  `createDependencyTracker`'s, an identifier read asked the context for the value and then, by a
  second resolution, for the key to report. So a getter on the context, or a lookup, could run twice
  for one read, and the second run could change the result: case-sensitively, over a plain object
  whose getter `fact` counts its calls from 1, `fact + fact` was 4 with a hook and 3 without. On a
  context that overrides neither `EvalContext.get` nor `getKey`, both answers now come from one
  resolution, and that sum is 3 with a hook too. A context that overrides either, as `eval-signals`'
  signal context does, is still asked both. How many times an expression runs a getter or a lookup
  is still not part of the contract. [A68](../../docs/backlog-retired.md#a68).

---

## [0.16.3] - 2026-12-14

**A patch that fixes [A75](../../docs/backlog-retired.md#a75)**, the key a write through `this` uses
under `caseInsensitive` for a name the context holds under no spelling, and documents
[A66](../../docs/backlog-retired.md#a66), two consequences of 0.16.1's key conversion. No exported
symbol changes shape: the types differ from 0.16.2's only in `EvalMemberWrite.key`'s JSDoc.
`eval-signals`, `eval-forms`, `eval-rules` and `eval-template` take it through their `eval-core`
ranges and do not release.

### Fixed
- **Under `caseInsensitive`, a write through `this` to a name the context holds under no spelling
  used the key `undefined`.** In 0.16.2, over a context that does not hold `y`, `this.y = 1`,
  `this["y"] = 1`, `this.y += 1` and `this.y++` asked `EvalContext.checkMemberWrite` with
  `EvalMemberWrite.key` undefined, where case-sensitively it is `"y"`, and the walk read and wrote
  under that key too. Over an `EvalContext` a host built on a plain object whose property named
  `undefined` is not `undefined`, those writes wrote that property, with or without a policy, and
  `this.y` read it; over a context with a lookup, `this.y` read what the lookup returned for
  `undefined`. The key is now the one written, in both modes: a policy is asked about `"y"`,
  `this.y` reads `undefined`, and once any policy allows the write the walk refuses it,
  `Write to the evaluation context is blocked for security reasons`, as case-sensitively. A name the
  context holds is still corrected to the spelling it holds. A policy that names the key in its
  refusal now names it: `eval-template` 0.1.0's, for a template compiled with `contextReadOnly` and
  `caseInsensitive`, says `Cannot assign to member 'y'`, where it said `'undefined'`.
  `EvalMemberWrite.key`'s JSDoc, which ships in the types, says so.
  [A75](../../docs/backlog-retired.md#a75).
- **Documentation: two consequences of 0.16.1's key conversion, which its section left out.** An
  object literal's computed key whose value is not a string, a number or a symbol creates the
  property it converts to, as in JavaScript: `({ [null]: 1 })` is `{ null: 1 }`, `({ [1n]: 1 })` is
  `{ "1": 1 }`, `({ [true]: 1 })` is `{ true: 1 }`, and `({ [k]: 1 })`, with `k` the array `["a"]`,
  is `{ a: 1 }`, where 0.16.0 dropped the property and gave `{}`. And a read hook and a write policy
  receive the converted key: for `o[["a"]]` a read hook's `EvalReadEvent.key` is `"a"`, and for
  `o[["a"]] = 1` a write policy's `EvalMemberWrite.key` is `"a"`, where 0.16.0 gave each the array.
  Both since 0.16.1. [A66](../../docs/backlog-retired.md#a66). No code changes.

---

## [0.16.2] - 2026-11-26

### Security
- **A built-in of the table of writers, handed as an argument to a function the walk did not
  create, wrote past a write policy.**
  `[1].forEach(t.push, t)` calls `forEach`, which is not in the table, and `forEach` then called
  `push` on a given array with nothing asked. A policy is now also asked before a call the
  expression makes to a function the walk did not create, about each argument that is a built-in
  of the table, with `EvalMemberWrite.target` undefined, since the object it writes is not known;
  refusing it means the call is not made. A function the walk made is not asked about for its
  arguments: its own calls are asked. A context without `checkMemberWrite` is unchanged. A table
  built-in that reaches native code by another route, such as an element of an array that
  `reduce` walks, is still not asked about. No version before 0.16.2 asks about a table built-in
  handed as an argument. [A64](../../docs/backlog.md#a64).

### Fixed
- **Documentation: where a write policy is asked.** The JSDoc of `EvalContext.checkMemberWrite`
  and `EvalMemberWrite`, which ships in the types, said a policy is asked before a built-in
  writes into what it is handed. It is asked before a call the expression itself makes of a
  built-in in the table of writers, directly or through `call`, `apply` or `bind`, and, as the
  Security entry above says, about one handed as an argument to a function the walk did not
  create; a write by any other route is not asked about. `SECURITY.md`'s Write policies say the
  same.
  [A64](../../docs/backlog.md#a64).
- **Documentation: a call's result can be created.** `EvalMemberWrite.createdByEvaluation`'s
  JSDoc said a call's result and a `new` result are never created. A call does not make its result
  created, even when the result is new (`[1].map(f)`'s array is not), but what the expression
  made itself (a literal, a rest value, an arrow) stays created when a call hands it back: in
  `(() => ({}))().x = 1` the flag is `true`, and the policy still decides. True since 0.10.0; the
  JSDoc now says so.
  [A64](../../docs/backlog.md#a64). No code changes.

---

## [0.16.1] - 2026-11-22

**A security patch: a computed member key is checked as the property key it converts to.** No
exported symbol changes shape. Every earlier release is affected: up to 0.12.0 an expression could
run code in the host, and from 0.12.1 to 0.16.0 it could write into `Object.prototype`.

### Security

- **A computed key that is an expression, and evaluates to anything other than a string, number
  or symbol, such as an array, is converted to its property key before the dangerous-name check,
  and the access uses that converted key.** Before this release the check saw only a string key,
  so from expression text alone `o[["constructor"]]` read `Object` and `o[["__proto__"]]` read
  `Object.prototype`. What that reached, measured in every release published to npm:
  - **0.2.1 up to 0.12.0: code execution.** `o[["constructor"]][["constructor"]]` read the
    `Function` constructor, and calling it through `.call`, `.apply` or `.bind` ran a function
    body written in the expression, with the host's globals in scope. A direct call was refused.
  - **0.12.1 up to 0.16.0: writes into `Object.prototype`.** From 0.12.1 the `Function`
    constructor is refused by its value, but `o[["constructor"]].assign(o[["__proto__"]], { pwn: 1 })`
    gave every object in the host a `pwn` property.
  - The 0.1 releases refused no names, so the same expressions with string keys reached code
    execution there.
- Covered: a key on a plain object, through `this`, on a primitive receiver and on an `EvalScope`
  held as a value; a member read, an optional read, a call, a write (into a created object too),
  an update and a compound assignment, under `caseInsensitive` too; and an object literal's
  computed key. A key object is converted once, so the check and the access see the same name.
  The key is converted where it is evaluated, so for a write it is converted before the right side
  runs, where JavaScript converts it after. A key that converts to a name that is not dangerous
  reads, writes and creates as in JavaScript: `a[[0]]` is `a[0]`, `o[["b"]] = 1` sets `o.b`, and
  `{ [["a"]]: 1 }` is `{ a: 1 }`. A literal key, such as `o[null]`, is checked as before: no literal
  converts to a dangerous name unless it is that string. A destructuring pattern's computed key
  still accepts only a string or a number, as before.
- `eval-signals` 0.9.0 and `eval-forms` 0.9.0 take it through their `eval-core` range,
  `>=0.16.0 <0.17.0`, and do not release. Under `eval-signals` a member write through an array key
  now fails as the same write through a string key does: `o[["__proto__"]] = 1` raises the
  dangerous-name `Error`, which `onError` handles, where it raised `SignalContextWriteError`, which
  bypasses `onError`; and the `SignalContextWriteError` for `o[["a"]] = 1` names the key `"a"`,
  where it named `["a"]`.

---

## [0.16.0] - 2026-11-08

**A member read lets a getter's throw reach the caller, and member reads and writes change under
`caseInsensitive`, through `this` to a `Registry`, and to an `EvalScope`.** A minor carrying
breaking changes ([A55](../../docs/backlog-retired.md#a55),
[A48](../../docs/backlog-retired.md#a48), [A51](../../docs/backlog-retired.md#a51); the
[A48 plan](../../docs/a48/plan.md)), with [A50](../../docs/backlog-retired.md#a50)'s fix and
[A49](../../docs/backlog-retired.md#a49) decided a documented limit. No exported symbol changes
shape: the `.d.ts` differs from 0.15.1's in two JSDoc blocks only, `EvalContext`'s `lookups` and
`getThis`, A49's. What changes is behaviour: what a member read does with a getter or a proxy trap
that throws, how a `caseInsensitive` member read tests and searches a key, what a write through
`this` does to a `Registry` that is the context's original, and that a member write to an
`EvalScope` is refused; each bullet below names the paths it covers. Timed against 0.15.1 on seven
paths, with no regression on any. `eval-signals` 0.9.0 and `eval-forms` 0.9.0 raise their floors to
it.

### Breaking
- **A member read lets a getter's or a proxy `get` trap's throw reach the caller, in both case
  modes.** It caught a throw from the read and gave `undefined`. Case-sensitively, over an object
  whose getter `t` throws, own or inherited, `x.t` was `undefined`, `x.t || 1` was `1` and
  `let {t} = x` bound `undefined`, and `x.t += 1` and `x.t++` threw at the write where `t` has no
  setter and wrote `NaN` through the setter where it has one. Under `caseInsensitive` some of these
  reads already threw, `x.t` over an own getter among them, and some did not, `x.t` over an inherited
  one and `let {t} = x` over either. Each of these forms now throws the getter's own value, an `Error`
  or not, as JavaScript does ([A55](../../docs/backlog-retired.md#a55)). A null or undefined object
  still reads `undefined`.
- **Under `caseInsensitive`, a member read calls a proxy's `has` trap** for a key no own property
  matches, as a member write already did; JavaScript's read calls none. A throw from that `has`
  trap, or from the `ownKeys` trap of a prototype searched for a case variant, is caught, and the
  key is then read as written ([A48](../../docs/backlog-retired.md#a48)).
- **Under `caseInsensitive`, a key a proxy answers by its `get` trap alone is searched for a case
  variant.** For a proxy with no `has` trap, `in` does not find a key its target does not hold, so
  the read searches the target's prototype for a case variant, as `=` already did: over a target
  whose prototype has a method `getX`, `px.getx` reads `getX`, and `px.getx += 1` reads and writes
  it; a variant that is a blocked name is refused, so over `{}` `px.tostring` throws
  `Access to dangerous property "toString" is blocked for security reasons`. Up to 0.15.1 the read
  tested the key by reading it, and read it as spelled. A key with no such variant, `px.q`, is read
  as spelled, as before, and a case-sensitive read is unchanged
  ([A48](../../docs/backlog-retired.md#a48), [A59](../../docs/backlog.md#a59)).
- **A member write to an `EvalScope` is refused.** It throws
  `Write to an evaluation scope is blocked`, where up to 0.15.1 it set an own property on the
  instance. A host that places an `EvalScope` in the context as a value reads it through the scope's
  `get`, so `ns.k = 5`, `ns.k += 5` and `ns.k++` left the scope's context unchanged and a later `ns.k`
  read the old value, and `ns._context = 9`, `ns._options = 9` or `ns.type = 9` replaced the scope's
  own fields. The write is refused, in both case modes, for every form a member write takes and every
  key the blocklist does not already refuse, for a subclass too, and for an `EvalScope` that is a
  prior scope's `thisArg`, reached through `this`. It is refused after the right side has run and
  after a write policy, `EvalContext.checkMemberWrite`, has been asked, so a policy that refuses first
  still gives its own error. A namespaced scope's object, `ns.n`, is not a scope, and `ns.n.k = 7`
  still writes into it; a logical assignment that writes nothing, `ns.k ||= 5` with `k` set, is not
  refused ([A51](../../docs/backlog-retired.md#a51)).

### Changed
- The README's `### Scopes` corrects two sentences. It said that a prior scope's `thisArg` changes
  only the call's receiver; it now says so of a namespace, since through `this` a write can go to
  `thisArg` ([A56](../../docs/backlog.md#a56)). And it said that `EvalContext.fromContext` copies a
  plain object into a case-insensitive store; it now says that an object that is not an instance of
  this realm's `Object`, one with a null prototype or one made in another realm, is not copied, and
  is not yet read as the context in either mode ([A58](../../docs/backlog.md#a58)).
  No behaviour changes. Documentation only: the README reaches the tarball.
- The README's `AssignmentExpression` entry states a limit as the contract: how many times an
  expression calls a getter on the context or on a scope's object, or a lookup, is not part of it;
  one can run where JavaScript reads nothing, or more than once for one read, and a registered read
  hook can add a call. It said "two kinds of read remain beyond JavaScript's", with counts for each:
  a getter on the context reached through `this` case-sensitively, `this.g = 1` once and
  `this.g += 1` twice, and a lookup under `caseInsensitive`, `x = 1` once and `x += 1` twice. Of
  those, the lookup's `x += 1` holds without a read hook only: with one, as `eval-signals`'
  dependency tracking registers, it calls the lookup three times, and case-sensitively a plain `g`
  calls a getter on the context twice, where JavaScript calls it once. A getter on a global
  prior scope's object is called more than once for one read as well, `this.g` three times under
  `caseInsensitive`. The entry keeps one example, `this.g = 1`, which holds with or without a hook.
  `EvalContext`'s `lookups` JSDoc states the limit for a lookup and its `getThis` JSDoc for the
  getter it reads, both in the published `.d.ts`. No behaviour changes
  ([A49](../../docs/backlog-retired.md#a49)).

### Fixed
- **Under `caseInsensitive`, `c.g` calls a getter on `c`'s prototype chain once.** The lookup tested
  the key by reading it, then read it again: `c.g`, `c.g += 1`, `c.g++`, `c.g ||= 5` and
  `` `${c.g}` `` called an inherited getter twice, and a proxy's `get` trap ran twice for a key no own
  property matches. The key is now tested with `in`, as a member write tests it, and each of these
  forms calls the getter once, and the trap runs once ([A48](../../docs/backlog-retired.md#a48)). The
  read and the write now agree on the key: over an inherited `foo` whose value is `undefined`, behind
  an accessor `Foo` on a nearer prototype, `p.foo` read `Foo`'s value and `p.foo += 1` wrote through
  `Foo`'s setter, where `p.foo = 1` wrote `foo`; each now reads or writes `foo`.
- **A write through `this` to a `Registry` that is the context's original reaches its map, for a key
  it holds.** Where the original holds `k`, `this.k = v`, `this.k += v`, `this.k ||= v` and `this.k++`
  set an own property on the `Registry` instance and left its map, so a later `k` or `this.k` read the
  old value: under `caseInsensitive` on the copy `EvalContext.fromContext` makes of a plain context,
  and in both modes on a host's `Registry` passed as the context. The write now goes through the
  `Registry`'s map, as `k = v` does, and a later read sees it
  ([A50](../../docs/backlog-retired.md#a50)). Under `caseInsensitive` it stays in the copy, as an
  identifier write does, and does not reach the caller's object. The same holds where the original is
  a global prior scope's `thisArg` and that scope holds the key: `this.k = v` writes the original's
  map, and a later `k` or `this.k` reads `v`, where up to 0.15.1 the instance took an own property and
  they read the scope's value. A `Registry` reached as a value is written as any object is, as before:
  `r.k = v`, and the context's own `Registry` when the host holds it in its data, `self.k = v`.

---

## [0.15.1] - 2026-11-02

**A patch that fixes [A33](../../docs/backlog-retired.md#a33)**, the case-insensitive lookup
cache's miss across a same-count key swap, and documents [A34](../../docs/backlog-retired.md#a34),
an options object remembered by identity. The `.d.ts` differs from 0.15.0's only in JSDoc.
`eval-signals` 0.8.0 and `eval-forms` 0.8.0 take it through their peer range; for `eval-signals` a
row witnesses it. A33's lower bound is not measured.

### Changed
- `ParserService.parserOptions`' and `parse`'s JSDoc, a new JSDoc on `defaultParserOptions`, and
  the README's colon-identifier section say that a value written into an options object is not
  reliably seen: the parse cache and `CompilerService`'s remember options objects by identity, so a
  later parse or compile may keep a text's reading from before the write, or cache one made after it
  as if nothing had changed; replace the object instead ([A34](../../docs/backlog-retired.md#a34)). No
  behaviour changes. Documentation only: the JSDoc reaches the `.d.ts` and the bundle, the README
  the tarball.

### Fixed
- **Under `caseInsensitive`, a property added in the same interval as another is deleted is
  found by a case variant of its name.** The lookup cache kept an earlier miss while the object's
  own-key count was unchanged: after `delete x.a; x.c = 3`, `x.C` read `undefined`, and `x.C = 9`
  or `x.C += 1` made a second own key `C` beside `c`. The same miss skipped a refusal: a case
  variant of a blocked own name that is not an own property of the object's immediate prototype —
  `prototype` on a plain object, every blocked name but `constructor` on an instance of a class that
  declares none of them, any on an object made by `Object.create(null)` or `Object.create({})` —
  read `undefined` and wrote a sibling key, where it is refused when no miss was cached. The blocked
  property's value was neither returned nor written. Both are now refused, and a cached miss stands
  only while the object's own names are those it was made from
  ([A33](../../docs/backlog-retired.md#a33)). The cache now keeps each object's own names for as long
  as the object lives, for every object a `caseInsensitive` member access with a string key reaches:
  about 8 to 9 bytes per own name, and about 32 per index name of an array of a million elements.

---

## [0.15.0] - 2026-10-31

**An `await` gives JavaScript's answer or throws.** A minor carrying breaking changes
([A25](../../docs/backlog-retired.md#a25), [A24](../../docs/backlog-retired.md#a24); the
[A24 plan](../../docs/a24/plan.md)), with [A27](../../docs/backlog-retired.md#a27)'s and
[A38](../../docs/backlog-retired.md#a38)'s fixes and one export, `findUnsupportedStatement`
([D13](../../docs/backlog-retired.md#d13), the first half). No exported symbol changes shape: the
`.d.ts` differs from 0.14.1's by that function and its `acorn` types, and otherwise in JSDoc only,
A27's. What changes is behaviour — an `await` passes its operand through, with no timer, and is
refused where its value is not the result; `state.result` describes the walk the entry point ran;
and a tag receives JavaScript's frozen template object. `eval-signals` 0.8.0 and `eval-forms` 0.8.0
raise their floors to it.

### Breaking
- **An `await` gives its operand itself** ([A25](../../docs/backlog-retired.md#a25)). It gave a
  new promise racing the operand, even for one that is not thenable. So on the sync path — `eval`,
  `simpleEval`, `CompilerService`'s `call` and `simpleCall`, and the exported `evaluate` and `call` —
  `(async () => await p)()` is `p`, and `(async () => await 1)()` is `1`, where it was a promise
  resolving to `1`. `evalAsync` resolves a promise that reaches the result, as before.
- **An `await` is evaluated only where its value is the result** ([A24](../../docs/backlog-retired.md#a24)):
  as the whole expression, as an arrow function's expression body, or as the last statement of a
  program or of an arrow function's block body. Anywhere else it throws `Unsupported await position:
  an await is evaluated only as the result of the expression - …` when the walk reaches it, on
  every entry point, and fires no hook. Up to 0.14.1 every `await` handed the walk a promise as its
  value. As an operand that gave a wrong answer: `(async () => (await p) * 10)()` was `NaN`,
  `(async () => (await u).name)()` was `undefined`, and `(async () => (await 1) + 1)()` was
  `"[object Promise]1"`. Elsewhere `evalAsync` resolved the promise once it reached the result, so
  these forms resolved, and are refused too, since in none of them is the `await`'s value the
  result: `(async () => [await p])()`, `(async () => f(await p))()`,
  `(async () => c ? await p : 0)()`, `(async () => await await p)()`, `await p; 1` and
  `(async () => { let x = await p; x })()`. An accepted `await` keeps its hook and trace events.
  `async` stays ignored: an `async` arrow returns no promise of its own. No exported shape or
  `.d.ts` change.
- **No `await` is bounded in time.** Up to 0.14.1 each `await` raced its operand against a 30-second
  timer that rejected with `Await expression timed out after <ms>ms`, and a `__awaitTimeout` number
  on the context set the delay. Both are gone: nothing arms a timer and nothing reads the key. A host
  that wants a bound wraps its own promise.

### Added
- **`findUnsupportedStatement(node)`**, which reports the first statement in a tree that evaluation
  would refuse, in source order, as `{ statement, message }`, where `message` is what evaluation
  throws for it, or `undefined` when there is none (D13, the first half). Evaluation
  refuses a statement only when the walk reaches it, so one in an arrow function's body never
  called, or in a branch not taken, throws nothing; this reads the whole tree, function bodies and
  untaken branches included. It and the evaluator read one table of the statement types and
  declaration kinds evaluation supports, so the two cannot disagree, and each refusal's message is
  unchanged. The `.d.ts` gains the function.

### Fixed
- **An `await` arms no timer and leaves the caller's error as it was raised**
  ([A25](../../docs/backlog-retired.md#a25)). Each evaluation of an `await` armed a `setTimeout`
  of 30 000 ms and never cleared it, so under Angular's zone an application waiting for stability,
  server rendering included, waited out 30 s per `await` evaluated. The delay was read from
  `__awaitTimeout` on the context's `original`, documented nowhere, and missed under
  `caseInsensitive`. A rejection that is an `Error` reaches the caller by identity with its message
  unchanged, where ` at position <start>-<end>` was appended to it once per evaluation that saw it.
  One that is not an `Error` is converted by `evalAsync` as it is with no `await`: `'x'` rejects
  with an `Error` `"x"`, where the `await` made it `Await expression failed: x at position 0-17`.
  0.7.0's line on the position, below, stays as history. No exported shape or `.d.ts` change.
- **A hook firing during an `evalAsync` failure's cleanup reads `duration` as `undefined`**, as one
  under `eval` has since A27: the walk has not ended. `evalAsync` stopped the clock before closing
  the nodes the failure left open, so such a hook read a number.
- **`state.result` describes the walk the entry point ran, and nothing else**
  ([A27](../../docs/backlog-retired.md#a27)). An arrow function's body runs a nested walk on the
  same state, and up to 0.14.1 that walk recorded its own outcome over the enclosing one's: every
  call of an arrow wrote `value`, `error`, the flags and the start time, mid-walk, and a closure
  called after the walk wrote over the finished walk's result. The nested walk now records
  nothing. So under `evalAsync`, `load(safe(() => fail()))`, where `safe` catches what its
  argument throws, no longer reads `isError` `true` and `error` the caught throw at return, nor
  `error` the caught throw once it has resolved to `0`; `safe(() => fail())` under `eval` reads no
  `error`; `call(() => 1) + boom()` reads no `value` `1` after it throws; `duration` covers the
  whole walk, where it ran from the last arrow call; and `fn = eval('x => x + 1', state)` leaves
  `state.result.value` `fn` when `fn(41)` is called later, where it became `42`.
- **`EvalResult.start()` resets the outcome**: `value`, `error`, `errorMessage`, `isSuccess`,
  `isError`, `isUndefined` and `duration` read `undefined` until the walk ends. It reset nothing,
  so on a state reused across runs an `evalAsync` after a rejected run read `isError` `true` and the
  rejected run's error at return, and kept that error after resolving; and `duration` read the
  previous run's end less the new start, a negative number, while a walk was pending. The trace,
  `tracePushCount` and `traceTruncated` are left alone, as before
  ([A15](../../docs/backlog.md#a15)).
- **`setSuccess` and `setFailure` each write every outcome field.** `setSuccess` clears `error` and
  `errorMessage`, and `setFailure` clears `value`, and its `errorMessage` is `undefined` for a
  thrown value that is not an `Error`, where it kept the previous one. **`isUndefined` is
  `value === undefined`**: it was `false` after every walk, so `eval('undefined')` now reads
  `true`, and a failed walk, whose `value` is cleared, reads `true` as well.

  No exported shape changes. The `.d.ts` differs in JSDoc only: `EvalResult`'s, which says what
  the outcome describes; `evaluate`'s; and, where they said an arrow's body re-enters `evaluate`,
  `EvalState.walkDepth`'s, `EvalHookBookkeeping.walkBases`', `EvalHooks`' `exit`, `depth`,
  `pushWalkBase`, `popWalkBase` and `unwindTo`, and `EvalOptions`' `maxIterations` and
  `maxTraceItems`, which now say a walk where they said `evaluate`. Neither downstream
  package reads `state.result`'s outcome.
- **A tag receives JavaScript's template object** ([A38](../../docs/backlog-retired.md#a38)). It
  was a plain array of the cooked strings, built again on every evaluation, with no `raw`. It is
  now frozen, with a frozen, non-enumerable `raw` of the uncooked strings, and one object per
  parsed template - the same each time a parsed or compiled expression runs, over any context;
  two evaluations of one string share it only while the parse cache returns the same AST. So
  `` String.raw`a\nb` `` gives `"a\\nb"` where it threw `TypeError: Cannot convert undefined or
  null to object`, and `` let g = () => f`x`; g() === g() `` is `true`, while two templates with
  the same text in one expression stay two objects. An invalid escape's cooked string is
  `undefined`, where it was `null`. A tag that writes into the array now fails, as in strict-mode
  JavaScript: `` (s => s.y = 1)`a` `` throws the engine's message wrapped with the key - in V8,
  `Failed to set property "y": Cannot add property y, object is not extensible` - where it gave
  `1`. The object is not recorded as created by the walk, as before, so a write policy is asked
  about it with `createdByEvaluation` `false`. No exported shape or `.d.ts` change.

---

## [0.14.1] - 2026-10-30

**A patch that fixes [A47](../../docs/backlog-retired.md#a47)**, an arrow's parameter scope under
`caseInsensitive`, with three changes that are documentation only; the `.d.ts` differs from
0.14.0's only in the JSDoc of `ParserService.parserOptions`
([A30](../../docs/backlog-retired.md#a30)).

### Changed
- The internal `contextPush`'s JSDoc says what every scope push site does since
  [A42](../../docs/backlog-retired.md#a42): it calls `contextPush(st.context, …)`, its pop runs in
  a `finally`, and both no-op on an absent context. It said each site wrote `st.context?.push(...)`
  ([F27](../../docs/backlog-retired.md#f27)). Documentation only: the comment reaches the bundle,
  not the `.d.ts`.
- The disabled visitor result cache is deleted ([A32](../../docs/backlog-retired.md#a32)). Nothing
  called it or exported it. Documentation only: the bundle loses the commented-out import and call
  sites in the binary and member visitors, and no code; the `.d.ts` is unchanged.
- `ParserService.parserOptions`' JSDoc says what the setter configures
  ([A30](../../docs/backlog-retired.md#a30)): direct `ParserService.parse` calls, whose own options'
  keys win, but for `cacheSize`. `EvalService`, `CompilerService` and `DiscoveryService` pass their
  own options on every parse, which carry every key of `defaultParserOptions`, so only `cacheSize`
  and a key it does not carry, such as `colonIdentifiers`, reach them through the setter.
  `cacheSize` is read from the setter's value alone: it sizes the parse cache once, at
  construction, and a later falsy one stops every parse using the cache, the services' included,
  while a call's or a service's own `cacheSize` changes nothing. No behaviour changes.
  Documentation only: the JSDoc reaches the `.d.ts` and the bundle.

### Fixed
- **Under `caseInsensitive`, an arrow's parameters are matched case-insensitively**, as a `let`
  or `const` already was: `(x => X)(1)` gives `1` and `(({ a }) => A)({ a: 4 })` gives `4`, where
  each gave `undefined`, or the context's own value when the context held the name in any
  spelling: over `{ x: 10 }`, `(x => X)(1)` gave `10`. Such a read is now a scope read, so a
  dependency tracker no longer records it as a dependency, where it recorded `X`. A case-variant
  write reaches the parameter, not the caller's context:
  `(x => (X = 5, x))(1)` over `{}` gives `5` and leaves the context empty, where it gave `1` and
  wrote a key `X` there. A case-variant write to a parameter named like a literal,
  `(TRUE => (True = 2))(1)`, writes the parameter, where since 0.13.2 it threw
  `Assignment to read-only name` ([A47](../../docs/backlog-retired.md#a47)).

---

## [0.14.0] - 2026-10-26

**An assignment evaluates its target as JavaScript does.** A minor carrying breaking changes
([A45](../../docs/backlog-retired.md#a45) part 2, [A44](../../docs/backlog-retired.md#a44),
[A52](../../docs/backlog-retired.md#a52); the [A45 plan](../../docs/a45/plan.md)). No exported
symbol changes shape: the `.d.ts` is byte-identical to 0.13.3's. What changes is behaviour —
which reads an assignment makes and reports, which key a `caseInsensitive` write reaches, and what
an identifier holding `null` reads as under `caseInsensitive`. `eval-signals` 0.7.0 and `eval-forms` 0.7.0 raise
their floors to it.

### Breaking
- **A compound or logical assignment reads its target once, and does not walk it.** A
  member target's object and key are evaluated once, before the right side, and the write reuses
  them: `getObj()[k()] += f()` runs `getObj`, `k`, the read, `f`, then the write, where up to 0.13.3
  it evaluated the object, the key and the read a second time after `f`. A getter on the target is
  called once where it was called twice. Two are read twice where they were read four times: a
  prototype accessor under `caseInsensitive` ([A48](../../docs/backlog-retired.md#a48)), and an accessor
  on the context reached through `this` ([A49](../../docs/backlog-retired.md#a49)). The read events are those of that one read, `a`, then `a.b`, where each was reported
  twice; node hooks and the trace see the target's object and a computed key, and no longer the
  target node, and an identifier target not at all. The value read still passes the checks every
  read value passes, so a listed function as the target, `fetch += 1` or `obj.fetch ||= 1`, is
  still refused ([A45](../../docs/backlog-retired.md#a45), part 2).
- **`=` does not read its target, and walks it no further than its object and a computed
  key.** As in JavaScript, `getObj()[k()] = f()` runs `getObj`, `k`, `f`, then the write, where up
  to 0.13.3 it read the target, and after `f` evaluated the object and the key and read the target a
  second time. A getter on the target is not called, except an accessor on the context reached
  through `this`, which is called once where it was called four times
  ([A49](../../docs/backlog-retired.md#a49)); under `caseInsensitive` a lookup answering an identifier
  target's name is called once, where it was called twice (A49). A listed function as the target is overwritten
  as `obj.fetch++` overwrites one, so `fetch = 1` and `obj.fetch = 1` write `1` where they were
  refused; `fetch += 1` and `fetch ||= 1` read it, and are still refused. The read events are the
  object's own reads: `a.b = 1` reports `a`, where it reported `a` and `a.b` twice each, and
  `x = 1` and `this.x = 1` report nothing. Node hooks and the trace see the object and a computed
  key, and no longer the target node, and an identifier target not at all. The blocklist checks a
  target was given by being read stay, before the right side: `constructor = 1` and
  `o.__proto__ = f()` are refused with `f` not called. Case-sensitive, a `null` or `undefined`
  object with a blocklisted key, `n.constructor = 1`, is now refused as a dangerous property, as it
  already was under `caseInsensitive`, where it was refused as `Cannot set property on non-object`
  ([A45](../../docs/backlog-retired.md#a45), part 2).
- **An identifier update reports the read of its operand**: `x++` and `++x` report one
  read of `x`, as `a.b++` reports one of `a.b`, where they reported none. So a dependency tracker
  records `x`, and a `for` loop's `i++` adds its reads, each flagged `scoped`.

### Changed
- **The README states what an assignment target reads and reports**, in the `AssignmentExpression`
  row and beside `onRead`, with the reads that remain beyond JavaScript's, and that under
  `caseInsensitive` a member write or update reaches the key the read would match. No code change.

### Fixed
- **Under `caseInsensitive`, a member write reaches the key the read would match**: `OBJ.X = 2`,
  `obj["X"] = 2`, `OBJ.X += 1` and `OBJ.X++` on `{ obj: { x: 1 } }` write `x`, where they created a new key `X`
  beside it, and `c.G = 1` calls the setter `g` an instance inherits. A key the lookup matches on
  nothing is written as spelled ([A44](../../docs/backlog-retired.md#a44)).
- **Under `caseInsensitive`, an identifier holding `null` reads as `null`**, where it read as
  `undefined`: `x === null` is `true`, and `x += 1` gives `1`, where it gave `NaN`. The literals
  registry now answers only a name the context finds nothing for
  ([A52](../../docs/backlog-retired.md#a52)).

### Security
- **An identifier update of a blocklisted name is refused**, as its assignment is: `constructor++`,
  `toString++` and `__proto__++` throw `Access to dangerous property … is blocked for security
  reasons`, where up to 0.13.3 the first two wrote an own key onto the caller's context, and under
  `caseInsensitive` all three wrote into its copy.
- **An identifier update of `this` written as a name is refused**, as every other use of it outside
  a member's object is: `This++` under `caseInsensitive`, and a host-built `this++`, throw `Access
  to "this" outside a member access is blocked for security reasons`, where up to 0.13.3 they wrote
  `NaN` under that key.

---

## [0.13.3] - 2026-10-23

### Fixed
- **A logical assignment that short-circuits no longer evaluates its right side or writes**:
  `a ||= f()` with `a` truthy does not call `f`, and a write policy is not asked about a write that
  does not happen. A refusal on the write path, such as a `const` binding or a read-only name, no
  longer fires when the assignment short-circuits and writes nothing, as in JavaScript. Logical
  assignment is ES2021, and the default parser options, at `ecmaVersion: 2020`, refuse it at the
  parse, so this reaches only a caller whose own parser options set `ecmaVersion` to 2021 or later
  ([A45](../../docs/backlog-retired.md#a45), part 1).

---

## [0.13.2] - 2026-10-22

### Changed
- **The README states a limit of `caseInsensitive` on a context built with `new EvalContext`**: a
  plain object handed to the constructor matches no case variant, even with the option passed to
  the walk too, and `EvalContext.fromContext` is the way to build one that does. No code change
  ([A44](../../docs/backlog-retired.md#a44), where it was measured).

### Fixed
- **An update converts its operand to a number once, as JavaScript does**, and uses that one
  conversion for the value it writes and for its result. `x++` on `"5"` gives `5` and writes `6`,
  where it gave `"5"` and wrote `"51"`; an object that does not convert to a number, or a
  non-numeric string, gives `NaN` and writes `NaN`, where `++` concatenated and a postfix update
  gave the operand as read; and an update of a BigInt updates it, where it threw. An operand that
  cannot convert, a Symbol or a throwing `valueOf`, throws before anything is written
  ([A41](../../docs/backlog-retired.md#a41)).
- **A postfix update of a listed function no longer throws after writing**: `tools.eval++` gives
  `NaN` and writes `NaN`, as JavaScript does, where the write landed and the funnel then refused the
  old value. The result is a number, so the funnel has nothing to refuse
  ([A40](../../docs/backlog-retired.md#a40)).
- **Under `caseInsensitive`, an identifier assignment or update to a name the context resolves to
  nothing writes that name**, where it wrote the key `undefined`: the string `"undefined"` on a
  plain object, the value `undefined` in a `Registry`. That covers a name absent from the context
  and one bound to `undefined`, as `x = 1` on `{ x: undefined }`. A context that refuses writes, as
  `eval-signals`' signal context does, is now asked about the name as written, so its refusal names
  it ([A43](../../docs/backlog-retired.md#a43)). The name `undefined` itself, and under
  `caseInsensitive` a spelling of a literal, is refused instead: see the next entry.
- **A write that would rebind `undefined` on the context throws
  `Assignment to read-only name "<name>".`**, as do, under `caseInsensitive`, a write to any
  spelling of `undefined`, `null`, `true` or `false`, such as `TRUE = 0` or `Undefined++`. Up to
  0.13.1, `undefined = 1` landed on the context, and every later evaluation on it read the written
  value; under `caseInsensitive` these writes went to the stray key the entry above describes. A
  case variant of `undefined` is refused under a case-sensitive walk too, when the context's store
  compares keys case-insensitively, as one built with `caseInsensitive` on the context alone does:
  up to 0.13.1 such a write, `UNDEFINED = 1`, rebound `undefined` there. It is refused only when
  nothing else binds the name: a parameter may still shadow it, and a key the context resolves to a
  value other than `undefined` stays writable. A context class that overrides `set` decides these
  writes itself, so a signal context still throws its own `SignalContextWriteError`
  ([A46](../../docs/backlog-retired.md#a46)).

---

## [0.13.1] - 2026-10-22

### Changed
- **The package README is the package's whole documentation**, and every `javascript` block in it
  is executed by a case. It gains the sections the repository README held — evaluation,
  compilation, async evaluation and compilation, the supported syntax, case-insensitive evaluation
  and evaluation with state — and opens with Install, Sibling packages and Security, quoting each
  peer range verbatim. The repository README no longer has to be read for the API. No code
  change.
- **The evaluation section brought in from the repository README states the built-ins
  precisely**: over the default, empty context the global built-ins are out of an expression's
  reach, but the methods of the values it holds stay callable, as `'abc'.toUpperCase()` does. No
  code change and no behaviour change ([F23](../../docs/backlog-retired.md#f23)).

---

## [0.13.0] - 2026-10-20

**The route through `this` is closed, in both halves — the value and the receiver — and the
evaluation context is no longer writable by an expression, nor obtainable as a value the walk
produces.** A minor carrying breaking changes
([A39](../../docs/backlog-retired.md#a39), [A42](../../docs/backlog-retired.md#a42); the
[A35 plan](../../docs/a35/plan.md)). Every change is internal: the `.d.ts` is byte-identical to
0.12.1's.

**It does not close every route.** A container the host itself provides, a context the host nests
in the evaluation data or hands back behind a promise, the context `EvalResult.trace` holds after
an expression evaluated `this.k`, and a host-built AST that uses one `this` node in two places all
remain documented limits in every version, 0.13.0 included —
`SECURITY.md`'s [documented limits](../../SECURITY.md#documented-limits) state each one. So
0.12.1's [mitigations](../../SECURITY.md#mitigations) still apply unchanged: place no listed
function in the context, and in a browser serve a Content Security Policy without `'unsafe-eval'`.

**`eval-signals` 0.6.0 and `eval-forms` 0.6.0 are the releases that admit it.** Every earlier one
excludes it by its own peer range — `eval-signals` 0.5.1 declares `>=0.11.0 <0.13.0` and
`eval-forms` 0.5.0 `>=0.12.0 <0.13.0` — so all three move together, and bumping `eval-core` alone
leaves a peer graph nothing can satisfy.

### Breaking
- **`this` evaluates only as the object of a member access** — `this.k`, `this["k"]`, `this.fn()`,
  and any spelling of `this` in that place under `caseInsensitive` — which resolves against the
  context as before. Anywhere else it now throws
  `Access to "this" outside a member access is blocked for security reasons`: as a value, an
  argument or an operand, `typeof this` included. Up to 0.12.1 it evaluated to the `EvalContext`
  the walk ran against. Together with the receiver entry below, this **closes the route through
  `this`** that 0.12.1's Security entry states as open ([A39](../../docs/backlog-retired.md#a39)).
  Keep 0.12.1's mitigations in place regardless — place no listed function in the context, and
  serve a Content Security Policy without `'unsafe-eval'` — since a container the host itself
  provides remains a documented limit, which this release does not close.
- **The assertions it changes**: three, all in `eval-forms`' suite, none in `eval-core`'s or
  `eval-signals`'. Each evaluated `this` outside a member access to reach a rule's context and read
  its lookups ([D5](../../docs/backlog-retired.md#d5)). They now take the context where it is built.
- **A function the context holds is called with a guarded view of the `EvalContext`**, not the
  context and not the object behind it. **The rule**: every receiver the evaluator resolved out of
  the context's own chain is now that view. In practice that is a bare call, `fn()`; a bare tagged
  template, `` fn`x` ``; and `this.fn()` for any key the context resolves — one held directly on
  it, one a lookup answers, one a prior scope answers without declaring a `thisArg`, and one bound
  by a scope the expression or a source function pushed.
  **What is unchanged**: `obj.fn()` and `ns.fn()`, a prior scope's **declared** `thisArg`, and a
  call on an object the context merely holds — including one that refers back to the context
  itself. Those receivers are the host's own, not the evaluator's choice.
  On the view, `push` and `pop` still act on the real context, so a function that pushes or pops a
  scope is unaffected. **Every other read throws**
  `Access to "<key>" on the evaluation context is blocked for security reasons`, and **a write
  throws** a `TypeError` in strict mode, which compiled module code is, or is silently dropped in
  sloppy mode; up to 0.12.1 a read answered from the context and a write landed on it.
  - **What this breaks**: a method held directly on the context and called as `this.fn()` can no
    longer reach its sibling keys through its own `this`.
  - **The migration**: give that object its own named scope with an explicit `thisArg`, which this
    release does not change. `ns.fn()` and `obj.fn()` are unchanged too — only a receiver the
    evaluator resolved out of the context's own chain is narrowed.
  - **The view's identity is not stable**: every call receives a new one, even two calls in one
    evaluation on one context. Do not key anything on a function's `this` — not a `WeakMap`, not a
    `Set`, not an identity comparison. Nothing retains a view, which is what keeps the guard's cost
    off the ordinary one-shot evaluation.
  - **`push` and `pop` are the ones the context's class defines**, found on its prototype chain, so
    a subclass override is used and a property set on the instance is not. A context whose class
    defines neither has them refused like any other key.
  - Together with the entry above this closes [A39](../../docs/backlog-retired.md#a39), the
    receiver half of it. The member-write policy still receives the real context as its write
    target, so a context implementing `checkMemberWrite` sees what it always did.
- **The assertions it changes**: six — two in `eval-core`'s suite pinning a receiver's identity,
  two pinning a context method's reach into its siblings, and two in `eval-signals`'. Each is
  rewritten to assert the new contract, none is dropped. Together with the three in `eval-forms`
  named above, nine in all across the three suites.
- **A write whose target is the evaluation context now throws**
  `Write to the evaluation context is blocked for security reasons`, where up to 0.12.1 it
  succeeded ([A42](../../docs/backlog-retired.md#a42)).
  - **What this is.** `this.k = v` is a member write, and for a key the context does **not**
    resolve the target is the `EvalContext` itself — so the write added an own property to the
    evaluator's own object. It applies to every form the evaluator offers: dotted and computed
    member writes, compound writes and the update expressions. It is matched **by class**, so it
    also covers a signal context and a context reached under some other name.
  - **What is unchanged**: a write to a key the context **does** resolve. `this.n = 7`, `n = 7`
    and `this.n++`, for a key the caller's object holds, land on that object exactly as before,
    through `EvalContext.set` and the write policy a subclass may override. That is the write path
    consumers use, and it is untouched.
  - **What this breaks**: an expression that wrote to the context under a key nothing resolves now
    throws where it used to succeed. Nothing could read the result back — `EvalContext.get`
    resolves through the scopes, the original, the prior scopes and the lookups, and never off the
    instance — so an expression that depended on reading it back cannot exist; one that made the
    write and ignored it will now fail.
  - **Native writers are refused the same way**: `Object.assign`, `Object.defineProperty`,
    `Object.defineProperties`, `Object.setPrototypeOf`, `Object.freeze`, `Object.seal`,
    `Object.preventExtensions`, `Reflect.set`, `Reflect.defineProperty`, `Reflect.deleteProperty`,
    `Reflect.setPrototypeOf` and `Reflect.preventExtensions`, including when reached through
    `call`, `apply` or `bind`. A context that implements `checkMemberWrite` is still asked first,
    so its own refusal is still the error a consumer sees.
  - **The context is also not a value an expression can hold.** Every value the walk pushes is
    refused if it is an `EvalContext`, so a bare identifier naming one, a member read of one, an
    object spread or destructuring of one, and `Object.values` or `JSON.stringify` of one all throw
    `Access to the evaluation context is blocked for security reasons`. The one exemption is the
    walk's **own** context as a member's object, matched by identity as well as position, so
    `this.k` is unaffected — it resolves through the context's chain and reads nothing off the
    instance. **Two routes are outside this by construction**: the check reads the value pushed and
    does not look inside it, and it does not run on `evaluateAsync`'s promise unwrap, which happens
    after the walk — so a host that places its own context inside a value an expression can read,
    nested in an object or an array or behind a promise, still gets it back as a result. Reading it
    back one hop later is refused.
  - **A `checkMemberWrite` held as an instance property now throws.** The policy and the opt-in
    that turns object recording on are both resolved from the context's **prototype chain**, so a
    policy on the instance would be inert. Rather than fail open in silence, building an
    `EvalState` around such a context throws, naming the condition and the remedy.
    **Declare it as a *method*** — `class C extends EvalContext { override checkMemberWrite(write) { … } }`,
    which is what `@zvenigora/ng-eval-signals` does. **A class field will not do**:
    `class C extends EvalContext { checkMemberWrite = (write) => … }` is an instance property, as
    is an assignment in a constructor or `context.checkMemberWrite = fn` after the fact, and all
    three now throw. This is the same rule as for `push` and `pop` above, and for the same reason:
    an expression must not be able to supply one — and the only party who can still hold one on an
    instance is a host that meant it, which deserves to be told exactly what to change.
  - **A context whose class defines `push` but no `pop` is refused at the first scope push**,
    with the same named refusal. The pop runs in a `finally`, where a throw would replace the
    error the body was propagating, so it is tolerant; refusing the pair at the push is what
    keeps them symmetric. No context `EvalContext.fromContext` produces has this shape.
  - **Why it is in this release rather than later.** The own property shadowed a method of the
    class, and the evaluator calls `push` on the context at four sites, so a planted function was
    invoked with the real context as its `this` — the capture that made a cross-context disclosure
    possible. It is also an **availability** defect: a plant over `push` that evaluates anything
    recurses until the stack is gone and persists on the context, so every later evaluation on a
    reused context throws. `@zvenigora/ng-eval-signals` and `@zvenigora/ng-eval-forms` both reuse
    one context by design; neither is exposed, because a signal context refuses the planting write
    through `checkMemberWrite`, and `eval-forms` evaluates through `eval-signals`.
  - **Methods the evaluator calls on a context are taken from its class**, not from the instance,
    at the scope pushes and pops, the write path and the policy — so an own property arriving by
    any other route is not what the evaluator invokes.

### Performance
- **These checks cost about 10% on the member-write path, and less elsewhere.** Measured against
  0.12.1's evaluator in plain Node, production bundles, twelve paired rotations per path, medians:
  a member write **+10.0%**, a bare call **+7.6%**, a member read **+1.85%**. The member write is
  positive in all twelve rotations, so it is a consistent cost rather than one that disappears
  into run-to-run variation, and it is stated here as such: an expression that assigns to object
  properties in a loop is the shape that pays most. The member read is indistinguishable from the
  baseline. No evaluation result changes.

---

## [0.12.1] - 2026-10-17

**Partial hardening of the call sandbox, which does not close every route, so keep
[`SECURITY.md`'s mitigations](../../SECURITY.md#mitigations) in place whatever the version.** A
tagged template's tag goes through the call sandbox ([A36](../../docs/backlog-retired.md#a36)), and
a dangerous function value is refused at the call, `new` and tag sites and at every other read the
walk makes but `typeof`'s operand ([A35](../../docs/backlog-retired.md#a35)). A sequence leaves one value on
the stack ([A37](../../docs/backlog-retired.md#a37)). Two routes past the walk's own values stay
open: a container the host provides, which stays a limit, and a route through `this`, which 0.13.0
closes. The Security entry below states both, and `SECURITY.md`'s
[documented limits](../../SECURITY.md#documented-limits) give the rest. It is a patch although an
expression that reads a dangerous function now throws where it used to give a value: none of the
three packages' existing cases reads one, and the defect is a security one. No exported symbol
changes shape: the `.d.ts` is byte-identical to 0.12.0's. `eval-signals` 0.5.1 and `eval-forms` 0.5.0 admit it: their peer
ranges are `>=0.11.0 <0.13.0` and `>=0.12.0 <0.13.0`.

### Fixed
- **A sequence leaves exactly one value on the stack, and shows one node to hooks —
  [A37](../../docs/backlog-retired.md#a37).** No visitor was registered for `SequenceExpression`, so
  the walk left every value but the last on the stack: `(0, 1)` left one entry and `((1, 2), 3)` two.
  Within one walk, a `for` loop whose update is a sequence (`i++, j--`) left one entry per iteration,
  and an arrow body `x => (a, b)` one per call, and a reused state accumulated them all. No hook saw
  the node. Every published version up to 0.12.0 is affected.
  - **No residual stack values**: each sequence leaves only its own value, so a reused state no
    longer accumulates anything.
  - **One `before` and one `after` node-hook event per sequence**, the `after` carrying the last
    value, where there were none. So under `trackTime`, `nodeTimings` gains a `SequenceExpression`
    entry.
  - **One trace entry per sequence**, carrying the last value, where there was none. So
    `tracePushCount` counts one more per sequence, and `traceTruncated` can be set on a walk that
    used to fit under `maxTraceItems`.
  - **Evaluated values are unchanged.** A sequence's value was already its last expression's, since
    each consumer reads only the top of the stack.

### Security
- **A tagged template's tag goes through the call sandbox and the write policy —
  [A36](../../docs/backlog-retired.md#a36).** The visitor applied the tag with no check at all, so
  with `Function` in the context `` Function`return 7`() `` gave 7. Every published version up to
  0.12.0 is affected.
  - **Now refused**, with the call's message `Function call blocked for security reasons: <name>`:
    a tag the call sandbox refuses, by its written name, by `Function`'s identity, or by the
    source-pattern test. A member tag is checked under its property name, a computed key included,
    as a member call is, so `` obj["fetch"]`x` `` is refused as `obj["fetch"]()` is.
  - **Now asked**: a context's `checkMemberWrite`, before a tag that is a built-in writing into its
    receiver or its first argument, as before such a call.
  - **A member tag's `this` is now its object**, or a prior scope's `thisArg`, as a member call's
    is. It was the evaluation context. So a mutating built-in used as a member tag writes into its
    object: `` a.push`x` `` now appends to `a`, where it wrote into the context. Any other tag's
    `this` is still the context, as a bare call's is.
  - **A member tag raises no `before` or `after` node-hook events, and leaves no trace entry, for
    its own `MemberExpression` node**, as a member call's callee already does. Its read event is
    unchanged.
  - **A tag that is not a function** throws the call's error, `Cannot call undefined or null
    function` or `Value is not a function: <type>`. It threw a `TypeError` from `apply`.
- **A call, `new` or tagged template whose callee is a dangerous function is refused by its value,
  under any name — [A35](../../docs/backlog-retired.md#a35).** The sandboxes read the callee's written name,
  so with `eval` in the context as `run`, `run("1+1")` gave 2. `new`'s list of names never held the
  timers either. In a browser application with zone.js, `new setTimeout("<code>", 0)` constructed
  under the timer's own name, and zone.js handed the string to the browser's timer, which runs it
  unless a CSP forbids `unsafe-eval`. Every published version up to 0.12.0 is affected.
  - **A listed value** is one of the realm's dangerous functions, matched by identity: the global
    value of each name the call sandbox refuses, where the realm has it, and zone.js's saved
    original of each; and `GeneratorFunction`, `AsyncFunction` and `AsyncGeneratorFunction`, read
    from function literals, where they are not `Function` itself. A bound function is a listed value
    too when its name, stripped of every `bound ` prefix, is one of those names.
  - **Now refused**, with the site's existing message, `Function call blocked for security
    reasons: <name>` or `Constructor blocked for security reasons: <name>`: a callee whose value is
    a listed value, under any name. That covers an alias, a member, a call result, `this.k`, a scope
    namespace, a destructured name, an optional call, a case variant under `caseInsensitive`, and
    `new setTimeout(…)` or `new setInterval(…)` under the timer's own name. The name is the written
    name, the property name, or `anonymous`. A callee under which the listed value is read takes
    the read's message instead, from the entry below, since the value is refused where it is read,
    before the call. Such a callee is a sequence, a conditional, a logical, an assignment, or a
    parenthesised or optional-chain expression.
- **Every read of a dangerous function the walk makes is refused, except as a callee, a tag or
  `typeof`'s operand — [A35](../../docs/backlog-retired.md#a35).** The call sandbox checked only the
  callee, so a listed value handed on as anything else reached the native code that calls it. With
  `eval` in the context, `["1+1"].map(eval)` gave `[2]` and `eval.call(null, "1+1")` gave 2. With
  `Function`, `Function.call(null, "return 7")()` gave 7. Every published version up to 0.12.0 is
  affected.
  - **The rule.** Whenever the walk reads a listed value, as defined above, it throws
    `Access to dangerous function "<name>" is blocked for security reasons`. The name is the
    identifier, the member's property name, or the function's own `name`. Among the reads that
    hand it on:
    - an argument;
    - the receiver of `call`, `apply` or `bind`;
    - an element of an array or a property of an object the expression builds;
    - a branch of a conditional or a logical;
    - the last expression of a sequence used as a callee, a constructor or a tag;
    - a parenthesised callee under `preserveParens`;
    - the expression's own result.
  - **Reads that only inspect the value throw too**, since the rule has no exception for them:
    - assigning over a listed function, `fetch = 1` or `obj.fetch = 1`, since an assignment reads
      its target before writing it;
    - updating one, `obj.fetch++`, which writes first and then throws, so the failed evaluation
      leaves its write behind ([A40](../../docs/backlog-retired.md#a40));
    - an operator's operand, `x instanceof Function` or `obj.fetch != null`;
    - a conditional's test, `obj.fetch ? 1 : 0`;
    - a template interpolation, `` `${eval}` ``, and a declaration's initializer;
    - `typeof (eval)` under `preserveParens`, whose operand is the parenthesis, not the identifier.
  - **Not refused.** A callee or a tag itself is refused by the entry above, with its site's
    message. `typeof`'s operand is exempt, so `typeof eval` is still `"function"`. Only that node
    itself is exempt, never what is under it: in `(0, eval)("1+1")` the callee is the sequence, so
    the read of `eval` inside it is refused.
  - **Not covered: two routes by which a listed value reaches native code without passing through
    the walk's own values.** So this release is partial hardening.
    - **A container the host provides**, whose elements are spread into a native call.
    - **A route through `this`**, which 0.13.0 closes.

    `SECURITY.md` states both as limits. It gives the mitigations that hold whatever the route:
    a host places no listed function in the context, and in a browser, a Content Security Policy
    without `'unsafe-eval'` stops `eval`, `Function` and a string timer.

---

## [0.12.0] - 2026-10-14

**Colon-joined names, opt-in — Phase 9 ([plan](../../docs/colon-identifiers/phase-9-plan.md)) — and
a parse cache that honours the options it is asked with.** A minor: two additions, the
compiled-string key that goes with them, and the [A26](../../docs/backlog-retired.md#a26) fix. No
exported symbol changes shape: the `.d.ts` differs from 0.11.1 by `ParserOptions.colonIdentifiers`,
`provideColonIdentifiers` and documentation comments, beside a private member each on
`ParserService` and `CompilerService`. The peer ranges are unchanged, `acorn ^8.11.2` included: the
grammar's spec and corpus pass at 8.11.2 (the plan's § 8 q3). `eval-signals` 0.5.1 and `eval-forms` 0.5.0 admit it;
`eval-signals` 0.4.0–0.5.0 and `eval-forms` 0.4.x declare `>=0.11.0 <0.12.0` and do not.

### Added
- **`ParserOptions.colonIdentifiers`.** With it on, a colon-joined name such as `Q1:1` or `VP14:0`
  parses as one `Identifier` whose `name` is the whole key, so it reads `context['Q1:1']`. It is
  off by default, and with it off a parse is acorn's own, as before. Where JavaScript already gives
  the colon a meaning, the name gives way or is refused and is never read as something else: in a
  conditional's consequent it is written in parentheses, `c ? (Q1:1) : 0`, and as an object key it
  is a `SyntaxError` — quote it. So under the option a compact object literal, `({a:1})`, needs a
  space after the key's colon. Hooks, dependency tracking and every prototype-pollution refusal see
  an ordinary identifier. The README's "Colon-joined names" gives the rule.
- **`provideColonIdentifiers()`**, which turns `colonIdentifiers` on for an application.
  `ParserService` reads it when it is constructed, so every parse through `EvalService`,
  `CompilerService` and `DiscoveryService` follows it, and a per-call `colonIdentifiers` overrides
  it. It belongs in the root providers: in a child environment injector, such as a lazy route's, it
  throws when that injector is created. `new ParserService()` outside an injection context keeps
  the option off.
- **`CompilerService` keys a compiled string on the options its parse uses**, as `ParserService`
  keys an AST, so a text compiled before `ParserService.parserOptions` was replaced through its
  setter — with `colonIdentifiers` turned on, for one — is compiled again rather than served the
  old function. A write in place into that object is not seen, as it is not for an AST
  ([A34](../../docs/backlog-retired.md#a34)). Two narrower
  changes: a subclass that sets `CompilerService`'s protected per-call options is served a function
  for its current ones, compiled on every call when they carry an acorn callback or `program`, and
  a value JSON cannot hold, set in `ParserService.parserOptions` under a key `defaultParserOptions`
  does not carry, now compiles uncached.

### Fixed
- **`ParserService` serves a cached AST only to a parse with the options that produced it —
  [A26](../../docs/backlog-retired.md#a26).** The parse cache was keyed on the expression alone, so
  the first parse of a text decided what every later caller got for it, whatever options they
  passed: after one `ParserService.parse('await p', { ecmaVersion: 2022, allowAwaitOutsideFunction:
  true })`, `EvalService.simpleEval('await p')` returned a promise instead of throwing its
  `SyntaxError`, and a direct `ParserService.parse` caller and the services, which ask for
  differently shaped results, were each served the other's. The key now holds every option that
  changes the parse, which is all but `cacheSize`, acorn's four callbacks and `program`. A parse
  carrying a callback or a `program` neither reads nor writes the cache, so the callback runs on
  every parse. A change made through the `parserOptions` setter is honoured for text already
  cached; a write in place into an options object, the service's or one passed again, is not
  ([A34](../../docs/backlog-retired.md#a34)). Every published version to 0.11.1 is affected.

---

## [0.11.1] - 2026-10-10

**Two cache fixes: `CompilerService` no longer returns one AST's compiled function for another, and
under `caseInsensitive` a member read no longer resolves another object's spelling.** A patch. Both
caches came in with 0.2.1, so every version since is affected. No exported symbol changes shape: the
`.d.ts` differs from 0.11.0 in documentation comments only — `compile`'s and `compileAsync`'s, which
now say an AST is compiled on every call, and the four [A28](../../docs/backlog-retired.md#a28)
corrected. `eval-signals` 0.4.0–0.5.0 and `eval-forms` 0.4.x admit it: their peer range is
`>=0.11.0 <0.12.0`.

### Changed
- `EvalReadEvent.scoped`'s JSDoc no longer says the flag marks a scope pushed during the
  evaluation: it is set when any scope on the context's scope stack binds the name, one the caller
  pushed with `EvalContext.push` before the walk included, and `hasInScopes`', `getFromScopes`'
  and `createDependencyTracker`'s say the same ([A28](../../docs/backlog-retired.md#a28)). So does
  the README's `onRead` example, whose comment said `event.scoped` was true for arrow-function
  parameters. The flag's behaviour is unchanged.

### Fixed
- **`CompilerService` no longer returns one AST's compiled function for another —
  [A29](../../docs/backlog-retired.md#a29).** `compile` and `compileAsync` cached an AST under its
  type, start and end and `toString()`, which is `[object Object]` for every node, so two different
  expressions of one shape and span shared a function: `compile(ast('a * b'))` then
  `compile(ast('c * d'))` returned `a * b`'s, which over `{ a: 1, b: 3, c: 3, d: 4 }` answered `3`,
  not `12`, for as long as the cache kept it. An AST is now compiled on every call and never cached.
  Affected 0.2.1–0.11.0, 0.10.1 included. A string input was never affected, and is cached as before.
- **Under `caseInsensitive`, a member read no longer resolves another object's spelling —
  [A31](../../docs/backlog-retired.md#a31).** The cache of which own key a case variant names was
  keyed by the object's own-key count and its first five key names, once for the whole process, so
  objects that shared their first five key names could resolve each other's spelling: a read could
  return the wrong property or `undefined`, and a case-variant read of a blocked name, such as
  `x.CONSTRUCTOR`, could return `undefined` instead of throwing. No blocked property was ever read.
  The cache is now keyed by the object itself, and a cached key is used only while it is still the
  object's own. Affected 0.2.1–0.11.0, 0.10.1 included, from the same commit as A29; a read without
  `caseInsensitive` never was.

---

## [0.11.0] - 2026-10-07

**A security fix: an expression no longer resolves a name on the prototype-pollution blocklist
against its context. Also, the member-write policy is asked about built-in methods that write,
and seventeen unused exports are removed.** A breaking minor, in three ways. An expression that
names such a key of its context now throws ([B6](../../docs/backlog-retired.md#b6)). An import of
a removed symbol breaks ([B5](../../docs/backlog-retired.md#b5)). And a context that implements
`checkMemberWrite` is asked about calls it was not asked about before
([C4](../../docs/backlog-retired.md#c4)). The one other change to an exported symbol is an
addition, `EvalMemberWrite.method`. The `.d.ts` loses the seventeen, gains `method`, and changes
documentation comments: `checkMemberWrite` loses the paragraph that said a method call was outside
what it sees. `eval-signals` 0.4.0 builds on the change and requires this version.

### Security
- **An expression no longer resolves a name on the prototype-pollution blocklist against its
  context — [B6](../../docs/backlog-retired.md#b6).** An identifier is resolved against the
  context, and for a context built from a plain object or a class instance the lookup was a bare
  property access, so an identifier resolved the members the context inherits from
  `Object.prototype`; so did `this.k` and `this["k"]`. The blocklist guarded member access to the
  objects an expression holds, not resolution against the context, and through `Object`'s own
  static functions an expression could then modify shared prototypes. Every published version
  up to 0.10.0 is affected.
  - **Now refused before any lookup**, with the error the member visitor throws for any other
    object, `Access to dangerous property "constructor" is blocked for security reasons`:
    `__proto__`, `constructor`, `prototype`, the four `__define…` and `__lookup…` accessors,
    `hasOwnProperty`, `isPrototypeOf`, `propertyIsEnumerable`, `toString`, `valueOf` and
    `toLocaleString`, as an identifier, as `this.k` or `this["k"]`, or as a member of an
    `EvalScope` held in the context. This applies over every kind of context: a plain object, a
    `Registry`, a class instance, an `EvalContext`, a prior scope or a signal context. Under
    `caseInsensitive` the key the lookup matched is checked too, so `CONSTRUCTOR` over a context
    that holds `constructor` is refused.
  - **A context key with one of those names can no longer be read by an expression**, even where
    the context holds it as a key of its own, as a `Registry` or a signal context's source can.
    Rename the key. An arrow parameter or a `let` with one of these names was already refused.

### Added
- **`EvalMemberWrite.method`**, optional: the built-in method about to make a write, named as
  the specification names it, `'Array.prototype.push'` or `'Object.assign'`. Undefined for an
  assignment or an update. [C4](../../docs/backlog-retired.md#c4).

### Changed
- **A context that implements `checkMemberWrite` is also asked before a built-in method writes
  into an object it is handed — [C4](../../docs/backlog-retired.md#c4).** The call visitor asks
  before calling `Array`'s `copyWithin`, `fill`, `pop`, `push`, `reverse`, `shift`, `sort`,
  `splice` or `unshift`, the typed arrays' `copyWithin`, `fill`, `reverse`, `set` or `sort`,
  `Map`'s and `WeakMap`'s `set` and `delete`, `Map`'s and `Set`'s `clear`, `Set`'s and
  `WeakSet`'s `add` and `delete`, a `Date` setter, or, when a context supplies `Object`, its
  `assign`, `defineProperty`, `defineProperties`, `setPrototypeOf`, `freeze`, `seal` or
  `preventExtensions`. Each is matched by identity, so a method of your own named `push` is not
  asked about, and `Array.prototype.push` reached under another name is. The target is the object
  the method writes into: its receiver, which is the context itself for a bare call, or, for
  `Object`'s, its first argument. Reached through `Function.prototype.call`, `apply` or `bind`, a
  method is asked about as a direct call of it, with the `this` they pass as its receiver
  ([C5](../../docs/backlog-retired.md#c5)); `bind` is asked when it binds, so `[].push.bind(a)`
  is refused before the bound function exists. `createdByEvaluation` comes from the same record
  as for a member write, so `[...a].sort()` on a copy the walk made is allowed; `key` is
  undefined. Throwing refuses the call, and it is not made. A context that does not implement the
  method pays one field read per call, and nothing else changes for it.
  - **Not asked about:** `test` and `exec` on a regex, which advance a global or sticky one's
    `lastIndex`; and a method you wrote.
- `checkMemberWrite`'s JSDoc no longer says a method call is outside what it sees, and
  `EvalMemberWrite`'s says what `target` and `key` are for a method call.

### Removed
- **Seventeen exports nothing in the library used — [B5](../../docs/backlog-retired.md#b5).**
  No non-spec source in the three packages referenced any of them beyond its own declaration and
  the barrels. Removing an export breaks a consumer that imports it, so this is a breaking minor;
  nothing else about the library changes.
  - **`RecursiveVisitorState`** and **`RecursiveVisitorResult`**, `@deprecated` since 0.3.0. Use
    `EvalHooks` to observe a walk, and `EvalState` and `EvalResult` for its state and result.
  - **`ScopeOptions`**. Use `EvalScopeOptions`, which is what `EvalScope` takes.
  - **`ScopeType`** and **`RegistryOptionType`**, which nothing implemented. No replacement.
  - **`RecursiveVisitorOptions`**, **`RecursiveVisitorContext`**,
    **`RecursiveVisitorResultType`**, **`RecursiveVisitorStackResult`**,
    **`RecursiveVisitorRegistryResult`**, **`RecursiveVisitor`**, **`RecursiveAggregateVisitor`**
    and **`AggregateType`**, the rest of the visitor vocabulary those two belonged to. No
    replacement: the visitors are not public.
  - **`Queue`** and **`QueueType`**. No replacement; an array's `push` and `shift` do the same.
  - **`getContextKey`**. No replacement. `EvalContext.getKey` answers the question for a whole
    context, and unlike this function it answers `undefined` for a key nothing holds.
  - **`isRegistryContext`**. No replacement; `context instanceof Registry` is the test the
    library itself uses.

---

## [0.10.1] - 2026-10-07

**A security fix: an expression no longer resolves a name on the prototype-pollution blocklist
against its context.** A patch for every version up to 0.10.0, with no exported symbol changed.
It is a patch although an expression that names such a key of its context now throws where it
used to read a value: the names are `Object.prototype`'s own, a context key with one of them is
rare, and the defect is a security one. `eval-signals` 0.3.0 and `eval-forms` 0.3.x admit it in
their peer ranges.

### Security
- **An expression no longer resolves a name on the prototype-pollution blocklist against its
  context** (B6 in the repository's backlog). An identifier is resolved against the context, and
  for a context built from a plain object or a class instance the lookup was a bare property
  access, so an identifier resolved the members the context inherits from `Object.prototype`; so
  did `this.k` and `this["k"]`. The blocklist guarded member access to the objects an expression
  holds, not resolution against the context, and through `Object`'s own static functions an
  expression could then modify shared prototypes. Every published version up to 0.10.0 is
  affected.
  - **Now refused before any lookup**, with the error the member visitor throws for any other
    object, `Access to dangerous property "constructor" is blocked for security reasons`:
    `__proto__`, `constructor`, `prototype`, the four `__define…` and `__lookup…` accessors,
    `hasOwnProperty`, `isPrototypeOf`, `propertyIsEnumerable`, `toString`, `valueOf` and
    `toLocaleString`, as an identifier, as `this.k` or `this["k"]`, or as a member of an
    `EvalScope` held in the context. This applies over every kind of context: a plain object, a
    `Registry`, a class instance, an `EvalContext`, a prior scope or a signal context. Under
    `caseInsensitive` the key the lookup matched is checked too, so `CONSTRUCTOR` over a context
    that holds `constructor` is refused.
  - **A context key with one of those names can no longer be read by an expression**, even where
    the context holds it as a key of its own, as a `Registry` or a signal context's source can.
    Rename the key. An arrow parameter or a `let` with one of these names was already refused.

---

## [0.10.0] - 2026-10-04

**An opt-in member-write policy on `EvalContext`, and three fixes.** Nothing changes for a context
that does not opt in, and every change to an exported symbol is an addition: `EvalContext` gains
an optional method and `EvalMemberWrite` is new. The three fixes change what an expression
evaluates to, where it was wrong, and one of them adds a behaviour: a member write now runs the
caller's setter. `eval-signals` 0.3.0 builds on the policy and requires this version.

### Added
- **`EvalContext.checkMemberWrite?(write: EvalMemberWrite)`**, an optional method, and the
  **`EvalMemberWrite`** interface, `{ target, key, createdByEvaluation }`. A subclass that
  implements the method is asked before every member write — `o.k = v`, `o.k += v`, `o.k++` —
  none of which reach `set`. To refuse one it throws, and nothing is written. `createdByEvaluation`
  says whether the walk created the target: an object, array or regex literal, a rest value, or an
  arrow function. A call's result and a `new` result never count, even when new, because either
  can return an existing object — `[o].find(x => true)` returns `o`. Implementing the method is the
  opt-in: the walk then records, per `EvalState`, the objects it creates. A context that does not
  implement it pays one field read at each recording site and each member write, and nothing else.

### Fixed
- **A regex literal is a new `RegExp` on each evaluation.** Acorn builds a regex literal's
  `RegExp` once, at parse time, and every evaluation of one parsed expression shared it — a
  string `EvalService` has cached, and each call of a compiled expression — so a global regex
  carried `lastIndex` from one evaluation into the next: `let r = /a/g; r.test("a")` answered
  `true`, then `false`. Each evaluation now pushes a copy with the same source and flags, at
  `lastIndex` 0, and `let f = () => /a/; f() === f()` is `false`, as in JavaScript.
- **A hole in an array pattern keeps its position.** Holes were dropped before binding by index,
  so every element after one read its neighbour's value: `let [, b] = [1, 2]` bound `b` to `1`,
  `(([, y]) => y)([1, 2])` returned `1`, and `let [, ...r] = [1, 2, 3]` bound `r` to
  `[1, 2, 3]`. They now bind as JavaScript does: `2`, `2` and `[2, 3]`.
- **A member write assigns, as JavaScript does — [A23](../../docs/backlog-retired.md#a23).**
  `o.k = v`, `o.k += v` and `o.k++` defined the property with `Object.defineProperty` instead, after
  the same prototype-pollution refusals, which are unchanged. So `r.lastIndex = 0` on a regex and
  `a.length = 0` on an array threw `Failed to set property … Cannot redefine property`, as did any
  non-configurable property; a non-enumerable property became enumerable; and a setter on the
  object you passed in was replaced, or an inherited one hidden, without ever running. Now each
  is an assignment. **Setters now run, and that is the only new behaviour**: reads already ran
  your getters, and a write already ran the getter, reading its target first. A write the object
  refuses — frozen, non-writable, an accessor with no setter — throws, prefixed
  `Failed to set property`, where an accessor with no setter used to be silently replaced.

---

## [0.9.0] - 2026-10-03

**A primitive receiver no longer skips the prototype-pollution guard —
[B1](../../docs/backlog-retired.md#b1).** A breaking minor. No exported symbol changes shape, but an
expression that read one of seven names off a string, number or boolean now throws.
`eval-signals` 0.2.1 and `eval-forms` 0.2.7 widen their peer ranges to admit it.

### Breaking
- **A string, number or boolean receiver is refused `constructor`, `__proto__`, `prototype`,
  `__defineGetter__`, `__defineSetter__`, `__lookupGetter__` and `__lookupSetter__`**, by dot or
  computed access, with or without `caseInsensitive`, with the error any other blocked name
  throws: `Access to dangerous property "constructor" is blocked for security reasons`. Why: the
  member visitor skipped the guard entirely for a primitive receiver, so `s.constructor` handed
  back the global `String` function — callable, `s.constructor("x")` — and `s.__proto__` handed
  back `String.prototype`, with `n.__proto__.toFixed.call(1.5, 0)` running off it. No escalation
  past that was found (every second hop to a dangerous name was already refused, and so was every
  write to a built-in prototype), but nothing an expression needs from a primitive goes through
  its constructor or its prototype.
- **Kept readable on a primitive:** `toString`, `valueOf`, `toLocaleString`, `hasOwnProperty`,
  `isPrototypeOf` and `propertyIsEnumerable`. They are on the blocklist for objects, but on a
  primitive they are ordinary reads — `s.toString()`, `n.toLocaleString()`,
  `s.hasOwnProperty("length")` work as before, as do `s.length` and `s.toUpperCase()`.
- **A case variant is not refused.** The names are matched exactly, and a primitive receiver is
  never case-corrected, so under `caseInsensitive` `s.CONSTRUCTOR` is a missing property and
  evaluates to `undefined`, as it did in 0.8.0.

---

## [0.8.0] - 2026-10-02

**`EvalContext.getKey` resolves through `get`'s own chain —
[A4](../../docs/backlog-retired.md#a4) and [A10](../../docs/backlog-retired.md#a10).** A breaking
minor. No exported symbol changes shape — the `.d.ts` differs from 0.7.0 in documentation comments
only — but `getKey`'s answers change, and with them the `key` of identifier and member read events
and the key the write visitors assign to under `caseInsensitive`. `eval-signals` 0.2.0 and
`eval-forms` 0.2.6 widen their peer ranges to admit it.

### Breaking
- **`getKey` answers what `get` resolved, and nothing when `get` finds nothing.** It used to walk
  its own copy of the resolution order, which disagreed with `get` in four ways; each is now
  `get`'s answer:
  - **A namespace is reported as the scope declares it.** With a prior scope namespaced `dog`,
    `Dog.Says()` under `caseInsensitive` reports read keys `['dog', 'says']`, where it reported
    `['Dog', 'says']`.
  - **An unbound name gets no key.** With a plain-object scope pushed, `getKey` answered every
    key as present, so a name nothing holds came back as itself; and a key held only in a source
    `get` does not read — a wrong-case key in a case-sensitive `Registry`, a key inside a
    non-global prior scope — came back spelled as that source holds it. All of these are now
    `undefined`. An identifier read still reports the name as written when `getKey` answers
    nothing.
  - **A key only a lookup resolves is reported as written**, where `getKey` returned `undefined`
    because it never consulted lookups. Under `caseInsensitive` the write visitors resolve their
    target through `getKey`, so an assignment to such a key now writes, or is refused, under its
    name: a `@zvenigora/ng-eval-signals` context's write error names `'COUNT'` rather than
    `'undefined'`.
  - **A spelling comes from the source that supplied the value.** Under `caseInsensitive` with a
    case-sensitive `Registry` holding `a`, `getKey('A')` returned `'a'` while `get('A')` found
    nothing there and went on to later sources.
- **A member of the context itself resolves through `getKey`'s answer.** Under `caseInsensitive`,
  `This.COUNT` for a key only a lookup resolves, and `This.Dog` for a namespace `dog`, evaluated
  to `undefined`: the member visitor read `get(getKey(key))`, and `getKey` answered nothing. Both
  now resolve.

### Changed
- `getKey`'s JSDoc states its answers, and two sentences in `getFromScopes` / `scopeHolding` that
  described `getKey`'s drift are corrected. Those are the whole `.d.ts` difference from 0.7.0.

---

## [0.7.0] - 2026-10-01

**Errors keep their identity, `thisArg` is applied, and three silent outcomes now throw —
[A1](../../docs/backlog-retired.md#a1), [A2](../../docs/backlog-retired.md#a2),
[A5](../../docs/backlog-retired.md#a5), [A6](../../docs/backlog-retired.md#a6) and
[A7](../../docs/backlog-retired.md#a7).** A breaking minor. No exported symbol changes shape — the
`.d.ts` differs from 0.6.1 in documentation comments only — but what several methods throw, and
the `this` some calls receive, change. `eval-signals` 0.1.4 and `eval-forms` 0.2.5 widen their
peer ranges to admit it.

### Breaking
- **Errors are no longer rewrapped.** The twelve service entry points — `EvalService`,
  `CompilerService`, `DiscoveryService` and `ParserService` — and the evaluator's call and `new`
  wrappers rethrow what they caught, where each raised a new `Error` carrying only the message. A
  custom error keeps its class, `stack`, `cause` and properties, so `instanceof` works; a syntax
  error is acorn's `SyntaxError`, with `pos` and `loc`. Messages lose the prefixes a throw used to
  get: `Function call error: ` from inside a called function, and `Constructor error: ` from
  inside a constructor. A thrown non-`Error` value propagates as thrown, where `CompilerService`
  replaced it with a fixed message (`'call'`, `'error in compile'`, `'error in callAsync'`). Code
  that matched a prefix or the message should select on the error itself.
  [A5](../../docs/backlog-retired.md#a5), [A6](../../docs/backlog-retired.md#a6).
- **A synchronous throw under `await` throws synchronously.** `await obj.__proto__` became a
  rejected promise: `simpleEval` and `eval` returned it instead of throwing, and the walk went on
  with the operand still open. It now throws from the sync entry points, and `evalAsync` rejects
  with the original error. An asynchronous rejection still carries ` at position <start>-<end>`.
  Hooks see a failed walk: the operand and the `await` close with `completed: false` and an
  `error`, where the operand used to close with no `error`.
  [A1](../../docs/backlog-retired.md#a1).
- **Destructuring assignment throws instead of silently doing nothing.** `[a, b] = arr` and
  `({ m } = o)` returned `undefined` and left the context unchanged. They now throw
  `Unsupported assignment target: ArrayPattern` / `ObjectPattern`, before either side is
  evaluated. [A2](../../docs/backlog-retired.md#a2).
- **`(a)++` works under `preserveParens`**, and so do `(a) = 1` and `(o.x)++`: a parenthesised
  write target is unwrapped. Each used to push no value, so the nodes around it read the wrong
  operands. Any other unsupported update target throws `Unsupported update target: <type>`.
  [A2](../../docs/backlog-retired.md#a2).
- **`EvalScopeOptions.thisArg` is applied.** A method called on a scope's own object —
  `cat.action()` through the namespace `cat` — receives the scope's `thisArg` as `this`, and
  `this.fn()` receives the `thisArg` of the prior scope that supplies `fn`. With no `thisArg`,
  `cat.action()` still receives the scope's object. `cat` itself still evaluates to the scope's
  object, and `cat.x` reads and writes it, not `thisArg`. `EvalContext.getThis` answers with
  that `thisArg`, and answers `undefined` for a key only a lookup resolves, where it returned the
  lookup function: `this.fn()` for such a key now receives the context. The README's Scopes
  example now uses a `thisArg` other than the scope's object.
  [A7](../../docs/backlog-retired.md#a7).

### Changed
- **The README says options-first calls cannot read collected hook errors, by design.**
  `simpleEval(expr, context, { hooks })` never hands back its state: read `state.hookErrors`
  after `createState` and `eval`, or set `onHookError: 'throw'` on the `EvalHooks` you pass.
  Decided rather than built: [E5](../../docs/backlog-retired.md#e5).
- **`LICENSE` ships in the package**, which declared `"license": "MIT"` and shipped no file.

---

## [0.6.1] - 2026-09-30

**A patch: two manifest-and-hygiene fixes, [F5](../../docs/backlog-retired.md#f5) and
[B3](../../docs/backlog-retired.md#b3), a dead line removed, and a README correction.** No
published symbol is added and none changes shape. `eval-signals` 0.1.3 and `eval-forms` admit it
unchanged: both declare `>=0.3.0 <0.7.0`.

### Changed
- **The `js-sha256` peer range is widened** from `^0.10.1` to
  `^0.10.1 || ^0.11.0 || ^0.12.0 || ^1.0.0`. On `0.x` a caret range admits only its own minor, so
  a project already on `js-sha256` 1.0.0, the current `latest`, got an npm peer warning naming this
  package. No code changed; tested against 0.10.1 and 1.0.0. [F5](../../docs/backlog-retired.md#f5).
- **`ParserService` no longer logs when its periodic cleanup clears the parse cache.** The
  `console.debug('Parser cache cleared to prevent memory leaks')` is gone; the cache is still
  cleared on the same condition. The published bundle now makes no `console.*` call.
  [B3](../../docs/backlog-retired.md#b3).
- **Built with Angular 22.1.** The published `.d.ts` declares each service's `ɵprov` as
  `ɵɵInjectableDeclaration<any>`, where 0.6.0, built with Angular 22.0, declared it with the
  service's own type (`ɵɵInjectableDeclaration<ParserService>`, and so on for `EvalService`,
  `CompilerService` and `DiscoveryService`). This is Angular's generated injection metadata, not
  this package's API, and those four lines are the whole `.d.ts` difference from 0.6.0.
- **`CHANGELOG.md` now ships in the package**, beside `README.md`. Its links into the repository's
  `docs/` resolve on GitHub, not on npm.

### Fixed
- **The `import()` visitor's dead `afterVisitor` call is removed.** It followed an unconditional
  throw, so it never ran. Behaviour is unchanged; the bundle loses that one line.
  [A3](../../docs/backlog-retired.md#a3).
- **The README no longer presents `EvalScopeOptions.thisArg` as applied.** `thisArg` is accepted
  and is not currently applied: a method reached through a scope's namespace, such as
  `cat.action()`, is called with the scope's own object as `this`, whatever `thisArg` holds.
  Nothing changes at runtime; the README's Scopes section now says this. What `thisArg` should
  mean is open, as [A7](../../docs/backlog-retired.md#a7), and answering it changes a call's receiver.

---

## [0.6.0] - 2026-09-26

**The trace bound, [A12](../../docs/backlog-retired.md#a12), and `EvalService`'s lifecycle,
[A8](../../docs/backlog-retired.md#a8) with [A20](../../docs/backlog-retired.md#a20), [A21](../../docs/backlog-retired.md#a21) and
[B3](../../docs/backlog-retired.md#b3).** A **minor** rather than a patch: it adds four published symbols and
changes the shape of none, and this repository has never shipped API in a patch. It does withdraw
one documented behaviour, `EvalService.ngOnDestroy` clearing your hook registries, and
*Upgrading* says what to do instead. `eval-signals 0.1.3` and `eval-forms 0.2.3` below widen
their peer ranges to admit it.

### Added

- **`maxTraceItems`**, an evaluation option bounding how many entries `EvalResult.trace` keeps.
  Defaults to **10,000** — roughly 0.5 MB. The **head** is kept in order, so `trace[0]` is still
  the first value the walk pushed.
- **`EvalResult.traceTruncated`** — `true` once a push has actually been **dropped**, and it
  stays true until `clearTrace()`. A walk of exactly `maxTraceItems` pushes leaves it `false`,
  because nothing was lost. No entry is appended to the trace to mark truncation: every row in it
  describes a real node. Under `maxTraceItems: 0` it also stays `false` — that is tracing turned
  off, not a trace that lost something.
- **`EvalResult.tracePushCount`** — every push the state made since it was built or last
  cleared, which is the number the trace no longer tells you once it is truncated. Accurate even
  when tracing is off.
- **`EvalResult.clearTrace()`** — the only reset for the trace and both counters. It empties the
  array **in place**, so a consumer holding `state.result.trace` keeps a live reference rather
  than a stale snapshot.
- `EvalResult.addTraceBounded` and `EvalState.maxTraceItems`. These are `@internal`-tagged:
  supported for this library's own use, not part of the contract, and not counted in the four
  above. They are nonetheless reachable on published classes, so they are listed rather than
  hidden.

### Changed

- **`EvalResult.trace` stops growing past 10,000 entries by default**. It gained an
  entry per pushed value and was reset by nothing, so a loop's trace grew as iterations × nodes:
  700,007 entries and ~34 MB for a 100,000-iteration loop — which the default `maxIterations`
  does not stop, since it charges exactly its budget and completes. Where the budget *does* stop
  a loop, the whole allocation was paid *before* the throw. The budget bounded time; nothing
  bounded the memory.
- **`EvalTraceItem.start` and `end` are documented as reserved**
  ([A16](../../docs/backlog-retired.md#a16)). Nothing has ever set either field. Their JSDoc now says so, and
  points at `expression` and `EvalState.nodeTimings` for the source text and timing they appear
  to offer. Documentation only — both fields keep their optional `number` type — but the JSDoc
  ships in the `.d.ts`.
- **⚠️ `EvalService.ngOnDestroy` no longer clears any hook registry, and drains nothing**
  ([A8](../../docs/backlog-retired.md#a8)). **This withdraws documented behaviour.** From 0.3.0
  to 0.5.0, destroy cleared the value stack, the hook registrations and the hook bookkeeping of
  every state the service had built, and that included an `EvalHooks` registry you passed through
  `options.hooks`. It follows from the fix below: the service now keeps no state, so at destroy
  there is none for it to reach. It marks the service destroyed, so later calls throw, and does
  nothing else. This is a trade. Keeping the clear would mean the service keeping those states,
  or their registries, until destroy, and that is the leak being fixed. The cost falls only on
  what you keep past the root injector. That means a registry with a hook on it that keeps a
  state, or a `createState` state whose hook bookkeeping you relied on destroy to reset.
  *Upgrading* says what to do instead. The `hooks` JSDoc, which ships in the `.d.ts`, and the
  README no longer make the promise.
- **`EvalService.ngOnDestroy` no longer logs to `console.warn`**
  ([B3](../../docs/backlog-retired.md#b3)). The warn reported a drain that threw, and there is no drain.

### Upgrading

**No expression result changes.** `eval`, `simpleEval` and their async forms return
byte-identical values. What changes is two surfaces around the result:

- **Diagnostics.** `EvalResult.trace` is bounded where it was not ([A12](../../docs/backlog-retired.md#a12)).
- **`EvalService`'s lifecycle: what it keeps, and what `ngOnDestroy` touches.** The service no
  longer keeps anything you pass it or anything it hands back. That means no state, whether from
  `simpleEval`, `simpleEvalAsync` or `createState`, and no context ([A8](../../docs/backlog-retired.md#a8),
  [A20](../../docs/backlog-retired.md#a20)). Each is collectable once you drop it. `ngOnDestroy` marks the
  service destroyed and does nothing else. It drains no state, empties none of your registries
  or contexts ([A21](../../docs/backlog-retired.md#a21)), and no longer logs ([B3](../../docs/backlog-retired.md#b3)).

The first is covered by the trace paragraphs below. For the second, two changes can ask
something of you, and the next two paragraphs say what: the hook registries destroy no longer
clears, and the hook bookkeeping it no longer resets.

**If you relied on `EvalService.ngOnDestroy()` to clear an `EvalHooks` registry you passed
through `options.hooks`**, it no longer does, whichever method you passed it to
([A8](../../docs/backlog-retired.md#a8)). From 0.3.0 to 0.5.0, the `hooks` JSDoc said:

> `EvalService.ngOnDestroy` empties the registries of the states it created, this one included,
> so that a registry outliving the service cannot keep those states and their AST nodes
> reachable.

The README said the same. You are affected only if the registry outlives the root injector
**and** a hook on it keeps a state. That covers a hook that captures one
(`hooks.on('after', '*', () => state)`), one that stores the events it receives or
`event.state`, and a `createDependencyTracker` installed on it, which stores them in `reads`. In
that case, those states and their contexts now live as long as the registry does. **Release it
yourself** when you are done with it, in the teardown that owns the registry, such as your
component's `ngOnDestroy` or a `DestroyRef.onDestroy` callback. Call the unsubscribe that `on` /
`onRead` returned, or `hooks.clear()`.

**If you keep a state from `createState` past the root injector**, destroy no longer resets its
hook bookkeeping: the errors in `hookErrors`, and any frame a walk left open. 0.5.0 reset both,
and cleared the state's value stack. If you relied on that, call `state.resetHookBookkeeping()`
yourself. The trace was never part of it. 0.5.0's destroy did not clear the trace, and
`clearTrace()` is new in this release.

**If you read `EvalResult.trace` programmatically**, two things to check. Above 10,000 pushes on
one state it now stops, and `traceTruncated` is how you detect that — a truncated trace is
otherwise indistinguishable from a complete one. And the trace spans every evaluation run on a
state, so the bound is on their **total**; `clearTrace()` is how the `createState` + repeated
`eval` style gets a trace describing one walk.

**Two values are honoured rather than treated as falsy**: `maxTraceItems: 0` disables tracing
while keeping `tracePushCount` accurate, and `Infinity` restores the previous behaviour exactly.

### Fixed

- **`EvalService.ngOnDestroy` no longer empties your registries**
  ([A21](../../docs/backlog-retired.md#a21)). It called `clear()` on every context with a `type` passed to
  `createState`, `simpleEval` or `simpleEvalAsync`, including one nested under a `context`
  key. So when the root injector was destroyed, in a test, per SSR request or at a
  micro-frontend's teardown, every `Registry` the application had evaluated against was emptied,
  even though the application still held it. It also called a `clear` method on any other object
  passed in that had a `type` key and declared one, a caller's `EvalContext` subclass included. It
  now changes nothing inside them, and since the two entries below it holds no reference to them
  either. No exported symbol changes.
- **Under `caseInsensitive`, a context object with a `type` field is no longer kept alive by
  `EvalService`** ([A20](../../docs/backlog-retired.md#a20)). `createState`, `simpleEval` and
  `simpleEvalAsync` added every context with a `type`, including every `Registry` and
  `EvalContext`, to a set that nothing read and that emptied only when the service was destroyed.
  The set is gone. On its own that changed only one case. Under `caseInsensitive`, a plain object
  or class instance is copied into a new `Registry` rather than adopted, so the set was the only
  thing holding the original. It can now be garbage-collected once you drop it. Every other
  context is released by the next entry, which removes the evaluation states that held them.
  No exported symbol changes.
- **`EvalService` no longer keeps any evaluation state until the application ends**
  ([A8](../../docs/backlog-retired.md#a8)). It added every state it built, through `simpleEval`,
  `simpleEvalAsync` or `createState`, to a set that emptied only in `ngOnDestroy`. So each
  state was kept for the life of the root injector, including one you had finished with and
  dropped. That meant the parsed expression, the trace (up to `maxTraceItems`), and the context
  you passed, with everything reachable from it. The pattern `eval-signals` documents,
  `simpleEval(expr, createSignalContext(...))`, kept each signal context and the signal sources it
  reads. The set is gone. A state from `simpleEval` or `simpleEvalAsync` is collectable when the
  call returns, including a call that throws or a promise that rejects. One from `createState` is
  collectable once you drop it. Either way your context goes with it, once nothing else holds it.
  No exported symbol changes. The one documented behaviour this withdraws, destroy clearing your
  hook registries, is under *Changed* and *Upgrading*.

---

## [0.5.0] - 2026-09-17

### Fixed

- **Object destructuring now binds the names JavaScript binds.** `evaluateObjectPattern` took
  the binding name from the pattern's **key** and then resolved the pattern's **value** as an
  *expression* against the source object. For `{ a: b }` that resolved the identifier `b`
  against the source and bound the name `a` to whatever came back — both halves wrong at once,
  where JavaScript binds `b` to `src.a`. Shorthand `{ a }` hid it, because `key` and `value`
  both name `a`, so resolving the wrong one landed on the right answer.

  Affected, through **both** arrow parameters and `let`/`const` declarations:

  | Pattern | before | now |
  | ------- | ------ | --- |
  | `{ a: b }` — read `b` | `undefined` | the source's `a` |
  | `{ a: b }` — read `a` | the source's `b`, when it had one | not bound |
  | `{ a: x, b: y }` | neither bound | both bound |
  | `{ a: { b } }` | nothing bound | the inner `b` |
  | `{ a: { b: z } }` | nothing bound | the inner `b` |
  | `{ "a": q }` | `undefined` | the source's `a` |
  | `{ ["a"]: q }` | `undefined` | the source's `a` |

  **Most consumers saw `undefined` rather than a wrong value.** The wrong-value case needs the
  renamed-*to* name to exist on the source as well — `{ a: b }` over a source carrying both
  `a` and `b` — and otherwise the value name resolves to nothing. If you inverted a rename to
  work around this, remove the inversion.

  Shorthand `{ a }` and array patterns were correct and are unchanged. Defaults (`{ a = 1 }`)
  continue to throw `AssignmentPattern is not supported as a binding target.`

- **A computed key is now evaluated.** `{ [keyName]: q }` parses with `key` an `Identifier`,
  and the branch order tested `Identifier` before `computed` — so the key was taken to be the
  *name it is spelled with* and the source was read at `src.keyName` instead of at
  `src[keyName]`. The literal form `{ ["a"]: q }` hid it, a `Literal`'s value being its own
  key. Computed keys are evaluated in the enclosing scope, as in JavaScript.

- **An object rest element now binds the remainder.** `{ a, ...r }` bound the **whole** source
  to `r`, leaving a key a sibling property had already taken: `(({a, ...r}) => r.a)(src)` was
  the source's `a` and is now `undefined`. Keys are excluded by their **source** name, so
  `{ a: x, ...r }` removes `a`. Array rest was already correct. This is the one item here
  whose old answer was a real value rather than `undefined`, so it is the one a consumer may
  have been reading without knowing.

### Changed

- **`evaluateObjectPattern` no longer pushes a scope.** It pushed the source so the value
  could be resolved against it, which was the defect above; the value is now bound as a
  pattern and nothing reads a scope. No consumer-visible behaviour depends on this, but it
  means `pattern.ts` is no longer one of the visitors the `BL-A9` push/pop idiom applies to.

- **The prototype-pollution blocklist now applies to the source key on the way in.**
  `{ __proto__: p }` and `{ constructor: { x } }` are rejected before the source property is
  read, rather than at the binding write — which is what keeps the guard in front of a nested
  pattern, where a plain read would have handed `Function` to the recursion. The rejection and
  its message are unchanged for every form that already threw.

### Upgrading

`0.5.0` is a minor rather than a patch because expression **results change** on the paths
above: a consumer on `^0.4.0` does not receive it unattended, and should re-run their own
expression tests when they take it. The two downstream packages widen their peer range to
admit it in the same change — `eval-signals 0.1.2` and `eval-forms 0.2.2` below — which is
what `@nx/dependency-checks` requires of a workspace release, and neither carries any other
change.

---

## [0.4.0] - 2026-09-15

Phase 2 of the [roadmap](../../ROADMAP.md): **statement support**. `let` and `const` declarations,
blocks, `if`/`else` and the classic three-part `for` now evaluate as statements, with JavaScript's
completion-value semantics. Design, measurements and the questions it settles are in
`docs/statements/phase-2-plan.md`; the retrospect is in `docs/statements/summary.md`.

**Read the Changed section before upgrading.** Statements were never *unsupported* — they were
walked as expressions and silently mis-evaluated, so this release changes what a dozen already-working
expressions return, and rejects a dozen more that used to return a value. If your expressions are
single expressions (`a + b * c`, `user.name`, `items.filter(…)`), nothing here reaches you.

### Added

- **Seven statement node types**: `Program`, `ExpressionStatement`, `EmptyStatement`,
  `BlockStatement`, `VariableDeclaration` (`let` / `const`), `IfStatement` and `ForStatement`.
  Blocks introduce a scope; declarations bind into it and do not write the caller's context object.
- **`EMPTY_COMPLETION`**, exported. A statement that produces no value — a declaration, an `if`
  that takes no branch, a `for` that runs zero iterations — pushes this sentinel rather than
  `undefined`, because JavaScript's completion-value semantics keep the last *non-empty* value and
  empty is not `undefined`. It never leaves an evaluation's return value, but an `after` hook on a
  statement node fires before the conversion and **will** see it, so it is exported for identity
  comparison on the precedent of `ASYNC_HOOK_MESSAGE`. See the
  [package README](README.md#statements-and-the-empty-completion-sentinel).
- **`maxIterations`** on `EvalOptions`, defaulting to **100,000** iterations per evaluation.
  Exceeding it raises `Iteration budget exhausted after <n> iterations`. The budget is per
  outermost `eval` call and shared by every loop in the expression. It bounds **time, not memory**:
  `result.trace` grows per pushed value and that allocation is paid before the throw.
- **`EvalContext.setInScope`**, and `EvalContext.scopeHolding` promoted from private — a write
  needs the scope, not a yes/no, because `const` kinds are keyed by scope.
- `EvalHooks.pushWalkBase` / `popWalkBase` / `walkBase`, and `EvalState.walkDepth` / `enterWalk` /
  `exitWalk` / `iterationsRemaining` / `chargeIteration` / `declareConst` / `isConstBinding`. These
  are `@internal`-tagged: supported for this library's own use, not part of the contract. They are
  nonetheless reachable on published classes, so they are listed rather than hidden.

### Changed

**Every row below was transcribed from `statement-semantics.spec.ts` and the step-6 audit, both
run against 0.3.0 and 0.4.0 — not from the design document.**

Expressions that returned a value and now return a **different** value:

| Expression | 0.3.0 | 0.4.0 |
| ---------- | ----- | ----- |
| `let x = 1` | `1` | `undefined` |
| `let x = 1; x + 1` | `NaN` | `2` |
| `const y = 2; y` | `undefined` | `2` |
| `if (a) { 1 } else { 2 }`, `a` truthy | `2` | `1` |
| `if (a) { 1 }`, `a` falsy | `1` | `undefined` |
| `for (let i = 0; i < 3; i++) { i }` | `NaN` | `2` |
| `let [p, q] = arr` | the array | `undefined`, and `p` / `q` are now bound |

Expressions that returned a value and now **throw**:

| Expression | 0.3.0 | 0.4.0 |
| ---------- | ----- | ----- |
| `while (false) { 1 }` | `1` | `Unsupported statement type: WhileStatement` |
| `do { 1 } while (false)` | `1` | `Unsupported statement type: DoWhileStatement` |
| `for (const k in o) { k }` | `undefined` | `Unsupported statement type: ForInStatement` |
| `for (const v of arr) { v }` | `undefined` | `Unsupported statement type: ForOfStatement` |
| `switch (1) { case 1: 2 }` | `2` | `Unsupported statement type: SwitchStatement` |
| `try { 1 } catch (e) { 2 }` | `2` | `Unsupported statement type: TryStatement` |
| `throw 1` | `1`, throwing nothing | `Unsupported statement type: ThrowStatement` |
| `x: 1` | `1` | `Unsupported statement type: LabeledStatement` |
| `break` / `continue` in a loop body | `undefined` | `Unsupported statement type: …` |
| `function f() { return 1 }` | `1` | `Unsupported statement type: FunctionDeclaration` |
| `class C {}` | `undefined` | `Unsupported statement type: ClassDeclaration` |
| `var x = 1` | `1` | `Unsupported variable declaration kind: var` |
| `const y = 1; y = 2; y` | `2` | `Assignment to constant variable "y".` |
| `let { a = 1 } = o; a` | `undefined` | `AssignmentPattern is not supported as a binding target.` |
| `(toString => toString)(1)` | `1` | `Access to dangerous property "toString" is blocked…` |

**The messages above are the ones raised at the top level.** A throw from inside a called arrow
function is re-wrapped, so `(toString => toString)(1)` is caught as
`Function call error: Access to dangerous property "toString" is blocked for security reasons`, and
an unsupported statement inside a block-bodied arrow as
`Function call error: Unsupported statement type: …`. Match on a substring rather than on the start
of the message.

The last row is the widest of them: binding writes now share the prototype-pollution blocklist with
every other write site, so all thirteen blocked names are rejected as **arrow function parameters**
too — a form that has nothing to do with declarations. Only `__proto__` is an actual write vector;
the rest is kept wide so that "is this name blocked?" does not depend on which visitor reached it.

**This is a change of kind, not only of coverage.** Before 0.4.0 an unsupported statement was handed
to `acorn-walk`'s base walker, which walked the subtree as an expression and left whatever it pushed
on the value stack — which is why `throw 1` evaluated to `1` and threw nothing. There is now an
explicit dispatcher whose `default` raises.

Expressions whose **value is unchanged** and whose stranded-value count is not — listed because the
values above make it reasonable to assume otherwise:

| Expression | 0.3.0 | 0.4.0 |
| ---------- | ----- | ----- |
| `1 + 2` | `3`, 0 stranded | unchanged |
| `1; 2; 3` | `3`, **2 stranded** | `3`, 0 stranded |
| `a; b` | `'B'`, **1 stranded** | `'B'`, 0 stranded |
| `{ 1; 2 }` | `2`, **1 stranded** | `2`, 0 stranded |
| `(x => { 1 })(0)`, `(x => { 1; 2 })(0)`, `(x => { })(0)` | `1` / `2` / `undefined` | unchanged |
| `(x => { if (true) { 1 } })(0)` | `1` | `1` |

A "stranded" value is one the walk pushed that nothing popped, visible as `result.stack.length` after
an evaluation returns. It was never read, so the value was right by accident; it is now right by rule.

Other behavioural changes on already-shipped paths:

- **A write to a bare identifier consults the scope stack before the caller's context object.**
  `(x => (x = 99))(1)` used to write `99` into the caller's own context and leave the arrow's
  parameter untouched; it now writes the parameter. This is what makes `for`'s `i++` work.
- **A block-bodied arrow's body goes through the statement dispatcher.** Completion values are
  unchanged for every supported form (the table above), but an unsupported statement inside a block
  body now throws where the base walker previously evaluated it:
  `(x => { while (false) { 1 } })(0)` was `1`. In the other direction,
  `(x => { let y = 1; y })(0)` was `undefined` and is now `1`.
- **`EvalHooks.exit` bounds its scan to the current walk**, so a nested walk can no longer flush
  frames belonging to the walk that contains it.
- **A throwing arrow body no longer strands a scope on a reused `EvalContext`.** Both scope-push
  sites now pop in a `finally`. Before this, one throwing evaluation left a scope that shadowed a
  source key for the life of the context — and a context is reused by design in
  `@zvenigora/ng-eval-signals`. `docs/backlog.md` A9.
- **`result.trace` and the `after`-hook stream gain `Program` and `ExpressionStatement` entries on
  every evaluation**, including single-expression ones. Code that counts hook events or trace
  entries sees two more per walk.
- The visitor table is built once and frozen at first use rather than merged per `evaluate` call.
  Every evaluation is faster; the table is process-wide shared state.

### Fixed

- `pattern.ts` no longer writes the whole `EvalState` to the console on a destructuring path
  (`docs/backlog.md` B2). Three `console.*` calls remain in the published bundle, tracked as B3.

### Upgrading alongside `eval-signals` and `eval-forms`

**Upgrade both downstream packages with it**: `eval-signals` **0.1.1** and `eval-forms` **0.2.1**,
released alongside this one and documented above. `eval-signals` 0.1.0 and `eval-forms` 0.2.0
declare `"@zvenigora/ng-eval-core": "^0.3.0"`, which resolves to `>=0.3.0 <0.4.0` and therefore
**excludes** this release; installing 0.4.0 beside either of them raises a peer-dependency
conflict. The two patch releases widen the range and change nothing else.

Neither package was ever *incompatible* with 0.4.0 — both suites run against this evaluator on
every build and are green — so what the conflict reported was a declared range that had not caught
up. Both continue to support `eval-core` 0.3.0.

### `@zvenigora/ng-eval-signals` — one relaxation, no release

`eval-signals` is **not** re-released and its version is unchanged at 0.1.0; this is what its
existing code does once it resolves `eval-core` 0.4.0.

A signal context rejects writes to its keys with `SignalContextWriteError`. Because writes now
consult the scope stack first, **a write to a binding the expression itself created no longer
throws** — it mutates nothing the consumer owns. Measured, with `count` a signal in the source:

| Expression | with `eval-core` 0.3.0 | with `eval-core` 0.4.0 |
| ---------- | ---------------------- | ---------------------- |
| `count = 5` | throws `SignalContextWriteError` | **unchanged** — still throws |
| `(x => (x = 5))(1)` | throws `SignalContextWriteError` | `5` |
| `let count = 5; count` | n/a — statements did not evaluate | `5`, and the source's `count` is still `1` |

The read-only guarantee is intact: it covers the keys of the signal context, and an expression's own
bindings were never among them. This is a prerequisite for `for`'s `i++` to work inside a signal.

---

## [0.3.0] - 2026-08-10

Phase 1 of the [roadmap](../../ROADMAP.md): a generic evaluation hook API, the prerequisite for the planned `eval-signals` and `eval-forms` libraries. Design and rationale in `docs/side-effects/phase-1-plan.md`; consumer documentation in the [package README](README.md#evaluation-hooks).

### Added
- **Evaluation Hooks (`EvalHooks`)**: A node-type-keyed hook registry with wildcard (`'*'`) support, reached through `EvalState.hooks`. `on('before' | 'after', type, hook)` fires around each visitor body and returns an unsubscribe; every one of the 19 visitors dispatches through it. Registration is per-`EvalState`, so hooks never leak between evaluations even though `EvalService` is `providedIn: 'root'`.
- **Read Hooks (`onRead`)**: Fire once per resolved context read, reporting the key **as the context resolved it** — case-corrected under `caseInsensitive`, and exact for computed members — which the AST node alone cannot provide. Events carry `kind`, `key`, `target`, `value`, a best-effort dotted `path`, and `scoped`, which flags a read that resolved to a scope pushed *during* the evaluation (an arrow-function parameter) rather than a real dependency.
- **Built-in hooks**: `createDependencyTracker()` yields a resettable dependency set per evaluation, filtering scoped reads and any path rooted at one; `createTimingHook()` accumulates per-node-type timings.
- **`trackTime` option**: Accumulates per-node-type timings on the state, read back as `EvalState.nodeTimings`. Note this registers a hook, so it makes the walk dispatch per node; `EvalResult.duration` remains the free walk-level total.
- **Hook error policy**: `onHookError` selects `'collect'` (default — a faulty hook cannot break the evaluation it observes), `'throw'`, or `'ignore'`. Collected errors are read from `EvalState.hookErrors`. `ASYNC_HOOK_MESSAGE` is exported so a hook that returned an un-awaited promise can be told apart from an error the hook itself threw.
- **`EvalState` members**: `hooks`, `hasHooks`, `hookErrors`, `nodeTimings`, and `resetHookBookkeeping()`.
- **`EvalContext` queries**: `getFromScopes()` and `hasInScopes()`.

### Changed
- **⚠️ `EvalHookError.phase` widened to `EvalHookPhase | 'read'`**: **The one non-additive change in this release.** Read hooks report errors through the same channel as node hooks, so the phase is no longer just `'before' | 'after'`. Nothing shipped before this version, so no released shape is broken — but a `switch (e.phase)` written against the two-value type will not be exhaustive, and this note is here so that is discovered by reading rather than at runtime. Everything else in this release is purely additive.
- **Hook dispatch is balanced across throws**: `before`/`after` stay paired on every exit path, including the ones an exception takes. A synthesised `after` carries `completed: false` and no `value`, from two distinct sources — the unwinder, which supplies the `error`, and an enclosing visitor closing without its child, which supplies **no** error on an evaluation that may still succeed. **Presence of `error` is the discriminator**, not `completed === false`.
- **`ngOnDestroy` releases hook state**: `EvalService` now clears each tracked state's hook registrations and resets its hook bookkeeping, so a long-lived caller-owned registry cannot pin destroyed states or their AST nodes. This covers the states `EvalService.createState` produced — the ones the service tracks. States built elsewhere (`CompilerService.createState`, or `EvalState.fromContext` directly) are not tracked and are not cleared, so this is not a general guarantee about every state in an application.

### Deprecated
- **`RecursiveVisitorState` and `RecursiveVisitorResult`**: Superseded by `EvalHooks` / `EvalState` / `EvalResult`. Nothing in the library implements them, and shipping them beside the new API would publish two contradictory hook vocabularies: their `beforeVisitors` / `afterVisitors` entries are typed to return `number | undefined` — the last trace of a timing stub the library no longer has — while `EvalNodeHook` mandates `void`. Both remain exported so this release stays additive; removal is a follow-up for the next breaking version.

---

## [0.2.5] - 2026-08-03 (not published to npm)

### Changed
- **Nx Monorepo Upgrade**: Migrated Nx tooling from **v22.1.3** to **v23.1.1**, bringing Angular to **v22.0.8**, TypeScript to **v6.0.3**, and Jest to **v30.3.0**. Ran the full `nx migrate` flow (47 automatic codemods) plus the migrations Nx deferred to manual review.
- **ESLint v9 Flat Config**: Converted `.eslintrc.json`/`.eslintignore` to `eslint.config.mjs` at the root and in `eval-core`, replacing the generator's `FlatCompat` shims with flat-native config (the Angular inline-template shim was fully redundant with `@nx/eslint-plugin`'s `flat/angular` preset).
- **Inferred Nx Targets**: Converted the `eval-core` project's `lint` and `test` targets from the deprecated `@nx/eslint:lint` / `@nx/jest:jest` executors to Nx's inferred targets (`@nx/eslint/plugin`, `@nx/jest/plugin` registered in `nx.json`), removing the executor deprecation warnings scheduled for Nx v24.
- **Angular Change Detection**: Applied Angular v22's `change-detection-eager` migration, adding an explicit `ChangeDetectionStrategy.Eager` to `EvalCoreComponent` to preserve its pre-v22 default behavior.

### Fixed
- **Jest `isolatedModules`**: Removed from `eval-core`'s `tsconfig.spec.json` after confirming it broke typecheck (TS1205 on re-exported types) and isn't needed for this single-project workspace.

---

## [0.2.4] - 2026-08-02 (not published to npm)

### Note
- Version bump with no recorded changelog entry at the time; folded into the [0.2.5] migration work above.

---

## [0.2.3] - 2026-08-01 (not published to npm)

### Added
- **Repository Audit & Remediation Plan**: Comprehensive documentation detailing codebase audit (`docs/repository-audit.md`) and remediation execution steps (`docs/remediation-plan.md`).
- **Archive Script**: Command script (`ng-eval-archive.cmd`) for project archiving (`2026-01-02`).

### Fixed
- **Dependency Security**: Added package overrides for `qs` dependency resolving security vulnerabilities in `package-lock.json` (`2026-01-02`).
- **Angular Peer Dependencies**: Cleaned up `peerDependencies` in `@zvenigora/ng-eval-core` by removing unused `@angular/common` dependency (`2026-08-01`).
- **Angular Dependency Injection**: Refactored `CompilerService`, `DiscoveryService`, and `EvalService` to use Angular's modern `inject()` functional dependency injection paradigm (`@angular-eslint/prefer-inject`).
- **Repository Hygiene**: Removed loose root debug scripts (`debug-ast.js`, `debug-proto.js`, `debug-prototype.js`) and cleaned up stale notes.

---

## [0.2.2] - 2025-11-30

### Changed
- **Angular Framework Upgrade**: Upgraded Angular framework and dependencies to **v20.x** (v20.1.2 / Angular 20).
- **Nx Monorepo Upgrade**: Updated Nx tooling to **v22.x** (`22.0.0-beta.6`).
- **ESLint & Guidelines**: Updated ESLint rules and guidelines for Nx workspace compatibility (`AGENTS.md`).

### Fixed
- **Repository URL**: Standardized repository URL format across `package.json`.

---

## [0.2.1] - 2025-11-30

### Added
- **Angular 19 Support**: Updated peer dependencies across packages to officially support Angular 19+ (`>=19.0.0`).
- **Nx Tooling**: Upgraded build tooling to **Nx 21.4.0** and **Angular 19.2.14** (`2025-08-20`).

### Fixed
- **ESLint Compliance**: Resolved ESLint errors following the Angular 19 migration.
- **Documentation**: Enhanced README descriptions and added automated attribution notes.

---

## [0.2.0] - 2025-08-20 (not published to npm)

### Added
- **LRU Property Lookup Caching**: Implemented LRU cache for property lookups, optimizing lookup performance from $O(n)$ to $O(1)$.
- **Enhanced Visitors**: Refactored `MemberExpressionVisitor` with cached property lookups and case-insensitive resolution.
- **Security Hardening**:
  - Comprehensive prototype pollution prevention (`__proto__`, `constructor`, `prototype` protections).
  - Call expression execution security and strict scope boundary enforcement.
  - Enhanced binary expression type safety and arithmetic error handling.
  - Safe, guarded asynchronous expression evaluation and stack error tracking.
- **Memory Management**: Cross-platform memory manager compatibility and leak fixes.
- **Performance Test Suite**: Added benchmark validation test suite ensuring 100% regression-free performance across all 511 unit tests.

---

## [0.1.102] - 2024-01-03

### Added
- **Expression Support**: Added support for arrow function expressions, update expressions, assignment expressions, object expressions, template literals, tagged templates, `new` expressions, `this` binding, logic expressions, arrays, and unary operations (`2023-12`).
- **AST Parsing & Caching**: Added caching mechanisms to `ParserService` utilizing `js-sha256` hashing and Acorn parser integration (`2023-12-02`).
- **Evaluation State & Trace**: Introduced `EvalState`, `EvalContext`, `EvalOptions`, `EvalResult`, and evaluation trace logging.
- **Case-Insensitive Evaluation**: Added optional case-insensitive property lookup support across scope registries.
- **Documentation**: Documented visitor pattern, evaluation functions, core services, and common AST model classes (`docs/`).

---

## [0.1.0] - 2023-11-26 (not published to npm)

### Added
- **Initial Commit**: Core `@zvenigora/ng-eval-core` library initialization and basic AST evaluation engine (`2023-11-26`).
- **Angular Integration**: Basic Angular services and Angular plugin integration setup.
- **Public API**: Initial release of scope, parser, and visitor architecture.
