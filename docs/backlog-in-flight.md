# Work in flight

Which plans have run against [the register](backlog.md), and what each fixed, opened, decided and
released.

This was the "Work in flight" section of `backlog.md` until 2026-11-15. It moved here as written, so
that the register's preamble and its entries are read without it. Only its links to the live
entries changed, from `#a56` to `backlog.md#a56`.

**The [Phase 21 plan](forms/phase-21-plan.md) is active**, at Revision 1: arrays in `eval-forms`, at
both adapters, for 0.14.0. Steps 1 to 5 are done and step 6 is next. [E2](backlog-retired.md#e2),
the one entry that sent work to this phase, is fixed by steps 2 to 5 and retired by step 5. Step 2
opened [D15](backlog-retired.md#d15) and fixed it: the plan's measurements had found it in the
published 0.13.0, where it made a sentence of the README false. No other step opened an entry.
[D16](backlog-retired.md#d16), which the review of step 2's first cut found, and
[D17](backlog-retired.md#d17), which D16's review found, were opened and fixed by a commit each
between the two steps. One Minor of D16's review is kept, with no entry: at `/reactive` an `onError`
outside its type, such as `'Throw'`, makes a failing `text` rule throw "policy is not a function"
and not the rule's own error.

**The backlog batch [A73](backlog-retired.md#a73)**, chosen at the Phase 7 plan's boundary
([SR48](standing-rules.md#sr48)), ran without a plan and is complete. The maintainer chose its fix
on 2026-12-31, both halves as recommended: a `caseInsensitive` that is not a boolean is refused
where it is given, and a `Registry`'s `options` are fixed when it is built. ma73a2 (f39b0dc), its
one fix commit, opened no entry and fixed A73. It changes `eval-core`, `eval-signals` and the
documents of `eval-forms` and `eval-template`. Its first cut was not committed: its code review
measured a sentence of two CHANGELOGs, that a value which is truthy turned the option on, to be
false of a name the expression binds. One Minor of that review is kept: a host whose data holds
`Object` lets an expression replace the field behind `options` with `Object.assign`, as 0.16.6 let
it replace `options`. mr073a2 (289f62a), the release commit, released it as `eval-core` 0.17.0,
`eval-signals` 0.11.0, `eval-forms` 0.13.0, `eval-rules` 0.6.0 and `eval-template` 0.2.0, each a
minor, published 2026-12-31 and tagged at 289f62a: `eval-core` 0.17.0 leaves the range of each of
the four other packages, so all five release in one commit ([SR42](standing-rules.md#sr42)). It also
takes the version out of two error messages, one of `eval-forms` and one of `eval-template`, that
named `eval-template` 0.1.0 as the current one. Its first cut was not committed either: its code
review measured a sentence of `eval-forms`' CHANGELOG, that over `eval-core` 0.16.6 a rule would not
be refused, to be false of a template rule. One Minor is kept there too, older than the commit:
`evalTemplate`'s error prints the value by `String()`, so for the string `'false'` it says "must be
absent or false, and is false". Each published tarball holds the files npm packs of the gate's build
of 289f62a's tree, byte for byte. The phase chosen at the same boundary,
[Phase 21](../ROADMAP.md#phase-21--arrays-in-eval-forms), followed it.

**The [Phase 7 plan](forms/phase-7-plan.md) is complete**, at Revision 1, steps 1 to 9: a field's
state in an expression, at both `eval-forms` adapters, shipped as `eval-forms` 0.12.0, published
2026-12-31 and tagged `eval-forms@0.12.0`. [E1](backlog-retired.md#e1), the one entry that sent work
to this phase, is fixed by steps 2 to 4 and retired by step 4. No step opened an entry. Between
steps 2 and 3, md14a2 (9358d06), a commit outside the plan, opened [D14](backlog-retired.md#d14) and
fixed it: step 2's writing had found it in the published 0.11.0, where it made a sentence of the
README false. Between steps 8 and 9, mdeps6 (67450f1) lifted four Dependabot alerts and recorded two
in [F16](backlog.md#f16). At the plan's boundary, step 9 records the batch the maintainer chose
([SR48](standing-rules.md#sr48)): [A73](backlog-retired.md#a73), alone; and the phase after it,
arrays in `eval-forms`, [E2](backlog-retired.md#e2).

**The backlog batch [A67](backlog-retired.md#a67)**, chosen at the Phase 20 plan's boundary
([SR48](standing-rules.md#sr48)), ran without a plan and is complete. The maintainer chose its fix
on 2026-12-28, as recommended: a class from `eval-core` that the adapters' write bypass matches.
ma67a (471601f), its first commit, opened no entry and closed none: it adds `BlockedWriteError` to
`eval-core`. Its first cut was not committed: its code review measured a sentence of the README to
be false. mc166a (bb71d8a), the release commit, released it as `eval-core` 0.16.6, a patch,
published 2026-12-29 and tagged `eval-core@0.16.6`. The published tarball holds the files of the
gate's build of bb71d8a's tree, byte for byte, and its `.d.ts` adds the class and its export to
0.16.5's and loses nothing. mc166a's code review found nothing that stopped the commit and two
Minors, both kept: 0.16.6 is the first 0.16.x patch whose CHANGELOG has an "Added" section, by the
maintainer's choice of the version; and SECURITY.md's paragraph on the class does not name the
refusal of a bare spelling of `this` under `caseInsensitive`, which has it too, as the CHANGELOG and
the README say. ma67b (e57ccc7), its second and last fix commit, opened no entry and fixed A67:
`eval-signals` and `eval-forms` match that class where they match `SignalContextWriteError`, so an
assignment refused by its target's name throws under every error policy. Its first cut was not
committed: its code review measured a sentence of both READMEs to be false of a destructuring
assignment, which is refused for its shape and still goes through the policy. mr067a2 (67b4ad5), the
release commit, released them as `eval-signals` 0.10.0 and `eval-forms` 0.11.0, each a minor,
published 2026-12-29 and tagged `eval-signals@0.10.0` and `eval-forms@0.11.0`. Each published
tarball holds the files npm packs of the gate's build of 67b4ad5's tree, byte for byte, and no
declaration in either package's `.d.ts` files changes but for comments. The release commit's first
cut was not committed: its code review measured a sentence of the README of `eval-forms`, on the
floors before 0.6.0 and there since 0.6.0, to be true of 0.5.0 only; of the review's other three
Minors two were taken, and one, on the words "the read throws", was kept, since it names no false
sentence. The phase chosen at the same boundary,
[Phase 7](../ROADMAP.md#phase-7-and-phase-8), followed it.

**The [Phase 20 plan](documentation/phase-20-plan.md) is complete**, at Revision 1, steps 1 to 9:
documentation in two sets, for customers and for maintainers, with no release. No step fixed an
entry or opened one, and no entry in the register sent work to this phase. Its D1 amends what
[F28](backlog-retired.md#f28), retired, decided; that entry stays as written. At the plan's
boundary, step 9 records the batch the maintainer chose ([SR48](standing-rules.md#sr48)):
[A67](backlog-retired.md#a67), fixed by a minor of `eval-signals` and one of `eval-forms`, with a patch of
`eval-core` before them by one of the entry's two ways.

**The backlog batch [F17](backlog-retired.md#f17) and [F33](backlog-retired.md#f33)**, each a test
gap, chosen at the Phase 16 plan's boundary ([SR48](standing-rules.md#sr48)), ran without a plan,
shipped in no package, and is complete. mf17b (5cb4cd6), its first commit, opened no entry and fixed
F17: `tools/unhandled-rejections.ts`, which each library's `jest.config.ts` lists, throws from
Jest's hooks the promise rejections zone.js reports as unhandled. Its first cut, mf17a, was not
committed: its code review measured sentences of its text to be false. mf33a, its second and last,
opened no entry and fixed F33: the cases of `eval.service.memory-leaks.spec.ts` that ask the
collector have 30 s, where Jest's 5 s could end before the control's five collections did.

**The [Phase 16 plan](eval-rules/phase-16-plan.md) is complete**, at Revision 1, steps 1 to 9:
`@zvenigora/ng-eval-rules` 0.5.0, the async engine, published 2026-12-27. No step fixed an entry or
opened one, and no entry in the register sent work to this phase. At the plan's boundary, step 9
records the batch the maintainer chose ([SR48](standing-rules.md#sr48)):
[F17](backlog-retired.md#f17) and [F33](backlog-retired.md#f33), each a test gap, in no package.

**The backlog batch for `eval-core` 0.16.5**, chosen at the Phase 15 plan's boundary
([SR48](standing-rules.md#sr48)), ran without a plan and is complete. ma60b (b1555ad), its first fix
commit, opened no entry and fixed [A60](backlog-retired.md#a60): a member write to one of
`Registry`'s own members, its methods and its instances' fields, is refused on any `Registry`, where
on one the evaluator reads as a context it could break a later read of a name, or choose its answer.
A native writer the host places in the context can still write them, by the maintainer's decision.
Its first cut, ma60a, was not committed: its code review measured a CHANGELOG sentence to be false.
ma61b (0491fc2), its second and last, opened no entry and fixed [A61](backlog-retired.md#a61): a
built-in writer, `Object.assign` or `Reflect.set`, which the expression calls on an `EvalScope` the
host placed in the context, is refused as one called on a context is, and `Reflect.set` is asked
about its fourth argument too. Its first cut, ma61a, was not committed: its code review measured
that call to write a scope past the check. mc165a (f7532bf), the release commit, released both fixes
as `eval-core` 0.16.5, a patch, published 2026-12-25 and tagged `eval-core@0.16.5`. The published
tarball holds the files of the gate's build of f7532bf's tree, byte for byte, and its `.d.ts` is
0.16.4's. mc165a's code review found nothing that stopped the commit, two Minors and a note, all on
the CHANGELOG and kept: "can still write them" is loose for `self._registry.get = 1`, which writes
the store the field holds and not a member of the `Registry`; the opening's "that 0.16.4 let
through" is wider than `size`, `keys`, `values` and `entries`, a write to which threw before too,
with another message; and `Reflect.set(ns, "type", 9, o)`, refused now though it writes `o`, is in
A61's entry and not in the CHANGELOG.

**The [Phase 15 plan](eval-rules/phase-15-plan.md) is complete**, at Revision 1, steps 1 to 8:
`@zvenigora/ng-eval-rules` 0.4.0, the `/signals` entry point, published 2026-12-25. No step fixed an
entry or opened one, and no entry in the register sent work to this phase. At the plan's boundary,
step 8 records the batch the maintainer chose ([SR48](standing-rules.md#sr48)):
[A60](backlog-retired.md#a60) and [A61](backlog-retired.md#a61), each `eval-core`'s, for one patch of it.

**The backlog batch for `eval-core` 0.16.4**, chosen at the Phase 14 plan's boundary
([SR48](standing-rules.md#sr48)), ran without a plan and is complete. ma54c (dba7303), its first fix
commit, opened no entry and fixed [A54](backlog-retired.md#a54): under `caseInsensitive`, a key
found for a name that matches a blocked one is not remembered, so a blocked own name that has come
to stand before it is refused, as on a fresh object. Checking every hit, the fix as opened, was
measured first and costs a hit the length of the object, so for an ordinary pair of names that
differ only in case the old answer can still be given, a documented limit, by the maintainer's
decision. Its first two cuts, ma54a and ma54b, were not committed: each had a README sentence
measured to be false, the first by its agent and the second by the code review. ma68c (44b3ba1), its
second, opened no entry and fixed [A68](backlog-retired.md#a68): with a read hook registered, a name
was resolved once for its value and again for the key reported, so a getter on the context, or a
lookup, could run twice for one read. Both answers come from one resolution now, on a context that
overrides neither `get` nor `getKey`. mf32b (1b15a00), its third and last, opened no entry and fixed
[F32](backlog-retired.md#f32): the 26 types `eval-core`'s barrels re-exported without the `type`
keyword have it, with no change to the built package, and the demo's build sets `isolatedModules`,
so it refuses the next one. mc164a (7ebcd4c), the release commit, released A54's fix and A68's as
`eval-core` 0.16.4, a patch, published 2026-12-23 and tagged `eval-core@0.16.4`. The published
tarball equals a build of 7ebcd4c's tree file for file, after line ends, and its `.d.ts` differs
from 0.16.3's only in `EvalHooks.hasReadHooks`' JSDoc. mc164a's code review found nothing Critical
or Important, and four Minors. Two are on the CHANGELOG, kept: A68's bullet leaves out the getter
that registers the first read hook, which A68's entry records, and the exception for a signal
context is in the bullet and not in the section's opening. One is the register history's interim
wording, replaced by this record; one, `python` missing from a path on the maintainer's machine, is
no finding on the commit. The review also could not reproduce an example in A68's entry, of a lookup
that stores its answer: it holds over a case-insensitive `Registry`, which the entry now names.

A note, not an entry: `eval-rules`' `workflow.spec.ts` row "loads a sequence of 10000 rules in less
than three times an array of them takes" failed once, in the first gate of m14-10a, 1787 ms against
a bound of 1540, and passed in the next gate over the same tree. A second failure opens an entry, as
for [F36](backlog-retired.md#f36) and [F37](backlog-retired.md#f37).

**The [Phase 14 plan](eval-rules/phase-14-plan.md) is complete**, at Revision 1, steps 1 to 10:
`@zvenigora/ng-eval-rules` 0.3.0, workflows, published 2026-12-22. No step fixed an entry or opened
one, and no entry in the register sent work to this phase. At the plan's boundary, step 10 records
the batch the maintainer chose ([SR48](standing-rules.md#sr48)): [A68](backlog-retired.md#a68),
[F32](backlog-retired.md#f32) and [A54](backlog-retired.md#a54), each `eval-core`'s, for one patch
of it.

**The backlog batch [F37](backlog-retired.md#f37) and [F38](backlog-retired.md#f38)**, each the
demo's, chosen at the Phase 13 plan's boundary ([SR48](standing-rules.md#sr48)), ran without a plan,
shipped in no package, and is complete. mf37c, its first commit, opened no entry and fixed F37:
timed alone on the maintainer's machine, three runs each, none of its three cases took more than
1,363 ms, so the demo's default timeout is 20 s, the one [F36](backlog-retired.md#f36)'s case
carried, with that reason beside it. mf38b, its second, opened no entry and fixed F38:
`SOURCE_FETCH`'s default asks with `cache: 'no-cache'`, so the browser revalidates the footer's
manifests and the source view's examples before using a copy it holds.

**The [Phase 13 plan](eval-rules/phase-13-plan.md) is complete**, at Revision 1, steps 1 to 11:
`@zvenigora/ng-eval-rules` 0.2.0, the engine, published 2026-12-19. Step 6 fixed
the entries scheduled for it: [A76](backlog-retired.md#a76), opened 2026-12-14 by its own docs
commit, from the reviewing chat's sandbox work for step 3, whose `invalid-declaration` messages for
an effect's declaration now read "An effect"; and [A77](backlog-retired.md#a77), opened 2026-12-15
by step 4, from the reviewing chat's sandbox work for it, whose fix has `evaluateRule`'s and
`evaluateInit`'s `@throws` name what the facts throw as their prototype is read, and step 7 wrote
the README's sentence. Step 8, the demo page, fixed no entry and opened none; its second commit
added the survey-rule page's timeout, in step 7's first gate, to [F37](backlog-retired.md#f37)'s
cases, and
the Dependabot alerts open after [F16](backlog.md#f16)'s fix of 2026-12-16 to that entry. Step 9,
the release commit, opened and fixed no entry, and released A76's and A77's fixes in `eval-rules`
0.2.0, published 2026-12-19; step 10, the record, and step 11, the retrospect, opened and fixed
none. At the plan's boundary, step 11 records the batch the maintainer chose
([SR48](standing-rules.md#sr48)): [F37](backlog-retired.md#f37) and [F38](backlog-retired.md#f38),
each the
demo's,
which ships in no package.

**The backlog batch for `eval-core` 0.16.3**, chosen at Phase 18's boundary
([SR48](standing-rules.md#sr48)), ran without a plan and is complete. ma75b (a6db56a), its fix
commit, a re-cut of ma75a, opened no entry and fixed these: [A75](backlog-retired.md#a75), under
`caseInsensitive` a write through `this` to a name no source holds uses the key as written, where it
used `undefined`, which the write policy was handed and, over a host's plain object whose property
named `undefined` is not `undefined`, the walk read and wrote; and [A66](backlog-retired.md#a66),
`eval-core`'s CHANGELOG names the two consequences of 0.16.1's key conversion that its section left
out, and a row witnesses each. mc163a (0962d26), the release commit, released them as `eval-core`
0.16.3, a patch, published 2026-12-14 and tagged `eval-core@0.16.3`. The published tarball equals a
build of 0962d26's tree file for file, after line ends, and its `.d.ts` differs from 0.16.2's only
in `EvalMemberWrite.key`'s JSDoc. ma75a's code review stopped on a CHANGELOG sentence that a
plain-object store showed false, corrected by the re-cut, and recorded three Minors: M1, the shipped
JSDoc named a version not yet assigned, and M2, a re-pointed line split twice, both fixed in ma75b;
M3, the CHANGELOG lists `??=` and not `||=`, kept.

**The [Phase 18 plan](forms/phase-18-plan.md) is complete**, at Revision 4, steps 1 to 11:
`@zvenigora/ng-eval-forms` 0.10.0, the template, `class` and `style` properties, published
2026-12-13.
Step 1 fixed no entry and opened [E13](backlog.md#e13), not scheduled
([SR48](standing-rules.md#sr48)): a template rule at `/signals` under a case-insensitive `eval`,
refused until an `eval-template` minor renders over a case-insensitive signal context. Steps 2 to 11
opened and fixed no entry. Step 6's first gate timed out one demo case, the signals error-policy
page's, and its re-run, alone, on the same tree, was green: the second demo timeout, after f31a's,
below, so [F37](backlog-retired.md#f37) was opened by its own docs commit, on 2026-12-12, not
scheduled
([SR48](standing-rules.md#sr48)). After step 10's `Pages` deploy the footer showed the new commit
beside two older versions until a reload that bypassed the cache, so [F38](backlog-retired.md#f38)
was
opened by its own docs commit, on 2026-12-13, not scheduled. At the boundary after it, step 11,
the retrospect, records the batch the maintainer chose ([SR48](standing-rules.md#sr48)):
[A66](backlog-retired.md#a66) and [A75](backlog-retired.md#a75), each `eval-core`'s, for its next
release.

**The backlog batch [F34](backlog-retired.md#f34), [F35](backlog-retired.md#f35) and
[F31](backlog-retired.md#f31)**, which the maintainer chose 2026-12-07, at Phase 17's boundary, ran
without a plan, released nothing and is complete. It is a second batch between two feature releases,
after `eval-rules` 0.1.1's, and so an exception to [SR48](standing-rules.md#sr48), which allows one;
he chose it as an exception. f34a, its first commit, opened no entry and fixed F34: doc-links does
not read a tracked file deleted and not staged, as it does not once the deletion is staged, so each
link to it dangles, where it exited with Node's `ENOENT`. f34a's code review recorded one Minor, not
fixed: M-3, the re-pointed links left one- or two-word lines in the Phase 19 plan, which render the
same; its other findings were folded into the commit before the push. f35a, its second commit,
opened no entry and fixed F35: `eval-rules`' and `eval-signals`' spec configs resolve modules as
`bundler`, so `tsc` no longer reports `TS2353` in their `test-setup.ts`. f35a's code review recorded
one Minor, not fixed: M-5, the re-pointed links left short lines in the Phase 12 and Phase 17 plans,
which render the same; its other findings were folded into the commit before the push. f31a, its
third and last commit, opened no entry and fixed F31: `rules.spec.ts` at `/signals` holds
`/reactive`'s three rows for a getter that throws under each policy; its `'throw'` and
function-policy rows go red with `eval-core` 0.15.1's `catch` restored in `safeGetProperty`. f31a's
code review recorded one Minor, not fixed: M8, the re-pointed links left short lines in the A48 plan
and here, which render the same; its other findings were folded into the commit before the push.
f31a's first gate timed out one demo case, the template problems page's zoneless "problems: lists
the three problems, and none after the expression box holds one #else", at Jest's 5 s timeout
(`apps/demo/src/app/features/template/problems.example.spec.ts`), and its re-run, alone on the same
tree, was green: the first recorded timeout of that case, kept here and not as an entry, as
[F36](backlog-retired.md#f36) was opened at its second; a second demo timeout, in the Phase 18
plan's step 6, opened [F37](backlog-retired.md#f37), which holds both. The register's history keeps
its
Unreleased row for the next release.

**The backlog batch for `eval-rules` 0.1.1**, chosen at Phase 17's boundary
([SR48](standing-rules.md#sr48)), ran without a plan and is complete. r011a (6c54a6e), its fix
commit, opened no entry and
fixed these: [A70](backlog-retired.md#a70), the README says what the `{}` in an effect's
declaration is; [A71](backlog-retired.md#a71), `compileRule` throws for a `null` `functions` or
`effects` option, and `RuleRegistry` for one among its `compile` options; and
[A72](backlog-retired.md#a72), `checkFacts`' comment gives the measured reason for its refusals,
and the [Phase 12 plan](eval-rules/plan.md)'s finding 26 gains a note. r011b (a65a5ef), the
release commit, released them as `eval-rules` 0.1.1, a patch, published 2026-12-07 and tagged
`eval-rules@0.1.1`. The published tarball equals a build of a65a5ef's tree file for file, after
line ends, and its `.d.ts` is 0.1.0's. r011a's code review recorded three Minors, not fixed: M1,
the note in finding 26 is an edit to a completed plan beyond the kinds
[SR6](standing-rules.md#sr6) allows, as A72's entry chose; M2, the re-pointed links left one- or
two-word lines in plan and register files, which render the same; M3, the A71 case's
`statements` and `colonIdentifiers` arms pin behaviour that already held, and no probe has shown
them able to fail.

**The [Phase 17 plan](eval-template/plan.md) is complete**, at Revision 9, steps 1 to 10:
`@zvenigora/ng-eval-template` 0.1.0, a new package, published 2026-12-06. Steps 2 to 10 fixed no
entry and opened none in their own commits; four findings outside this package
were opened by docs commits of their own: [A71](backlog-retired.md#a71), from step 4's review,
[A72](backlog-retired.md#a72) and [A73](backlog-retired.md#a73), from step 5, and
[A75](backlog-retired.md#a75),
from
step 6. The commit that opened A75 opened [A74](backlog-retired.md#a74) too, from step 6: the
README's write limits did not name a write through `this`. 17-6e, its own commit after step 6,
fixed it for `eval-template` 0.1.0.
Step 1 fixed no entry and opened two, each not scheduled ([SR48](standing-rules.md#sr48)):
[E11](backlog.md#e11), the parts of the template design that no phase has; and
[E12](backlog.md#e12), what 0.1.0 refuses and a later minor can admit. At the phase boundary before
it, the backlog batch was [A70](backlog-retired.md#a70), chosen at Phase 12's boundary for
`eval-rules`'
next release. At the boundary after it, step 10, the retrospect, records the batch the
maintainer chose ([SR48](standing-rules.md#sr48)): A70, [A71](backlog-retired.md#a71) and
[A72](backlog-retired.md#a72), each `eval-rules`', for its next release.

**The [Phase 12 plan](eval-rules/plan.md) is complete**, at Revision 7, steps 1 to 11:
`@zvenigora/ng-eval-rules` 0.1.0, a new package, published 2026-11-30. A64's track is done, and
`eval-core` 0.16.2 is published 2026-11-26; steps 2 and 3 fixed no entry, and step 3's third
follow-up opened [E9](backlog.md#e9),
`compileRule` superlinear in long names, not scheduled. Step 4 fixed no entry and opened three:
[A64](backlog.md#a64), a write policy asked only at an expression's own writes and its own calls of
the table's built-ins, so other routes write what it was given, at the fix bar and scheduled before
step 5, on its own track, its first commit correcting the published packages' sentences false now;
[E10](backlog.md#e10), a field's function running after the run against the facts; and
[F35](backlog-retired.md#f35), two `test-setup.ts` files that do not type-check; the last two not
scheduled. A64's first commit, 2026-11-25, corrected the published packages' sentences false on
`eval-core` 0.16.1 about where a write policy is asked and which error a refused write throws,
fixed no entry, and opened one: [A67](backlog-retired.md#a67), a write of a name on `eval-core`'s blocklist
routed through `onError` like a runtime failure, so `'undefined'` renders a blank, not scheduled.
Step 5's third commit opened [A68](backlog-retired.md#a68), from its second commit's review: a
fact's getter read by bare name runs twice under a read hook, not scheduled.
Step 6's second commit, 12.6b, opened [A69](backlog-retired.md#a69), from its review:
`runRuleTest`'s comparison recursed once per level of nesting, so a deep or cyclic pair threw a
`RangeError`. 12.6e, its own commit after step 6, fixed it for `eval-rules` 0.1.0: the comparison
reads to a depth of 100, and throws its own `RangeError` where it reaches a value both sides hold
deeper. Step 7, the README, fixed no entry and opened none, and step 8, the demo pages, the
same, as did steps 9 and 10, the release and its record. Step 11, the retrospect, opened
[A70](backlog-retired.md#a70), the README's `{}` in an effect's declaration: at the phase boundary,
the
backlog batch the maintainer chose, alone, for `eval-rules`' next release.
Step 1 fixed no entry and opened four,
each not scheduled ([SR48](standing-rules.md#sr48)): [A62](backlog.md#a62), evaluation time and
memory not bounded; [A63](backlog.md#a63), no package loading in plain Node as installed;
[E7](backlog.md#e7), the parts of the rule design that no phase has; and [E8](backlog.md#e8), what
0.1.0 refuses and a later minor can admit. At the phase boundary before it, no backlog batch was
chosen.

**The [Phase 19 plan](demo/plan.md) is complete**, at Revision 2, steps 1 to 8: the demo
application at `apps/demo`, which ships in no package, and its site at
`https://zvenigora.github.io/ng-eval/`, first deployed 2026-11-18. It fixed no entry. Step 1 opened
[F32](backlog-retired.md#f32), `eval-core`'s barrels under `isolatedModules`, and step 8 opened
[F33](backlog-retired.md#f33), two collector cases that each failed once, and [F34](backlog-retired.md#f34),
doc-links' `ENOENT` on an unstaged deletion; all three are not scheduled
([SR48](standing-rules.md#sr48)). Its retrospect, § 10, promotes § 0's D-1 and D-2 as
[SR49](standing-rules.md#sr49) and [SR50](standing-rules.md#sr50), and amends
[SR47](standing-rules.md#sr47).

**The [A48 plan](a48/plan.md) is complete**, at Revision 10, steps 1 to 10:
[A55](backlog-retired.md#a55), [A48](backlog-retired.md#a48), [A50](backlog-retired.md#a50) and
[A51](backlog-retired.md#a51) fixed in its steps 2 to 4, [A49](backlog-retired.md#a49) decided a
documented limit in step 5, the downstream rows and [F29](backlog-retired.md#f29) in step 6, the
timing in step 7, and the release in step 8: `eval-core` 0.16.0, a minor by behaviour, with
`eval-signals` 0.9.0 and `eval-forms` 0.9.0, released together, tagged annotated at 7d9d488 and
published 2026-11-08. Step 1 opened A55, [A56](backlog.md#a56), [A57](backlog.md#a57) and [A58](backlog.md#a58); step 3 opened
[A59](backlog.md#a59), step 4 [A60](backlog-retired.md#a60) and step 5 [A61](backlog-retired.md#a61). Step 8's review stopped its commit four
times, each on a shipped sentence false on a path it names, and the fifth placement landed. Step 9
recorded the publish and opened [F31](backlog-retired.md#f31), from step 8's last review: no row
witnesses A55 at
`eval-forms`' `/signals`. Its retrospect, § 10, finds one cause behind the twelve stops, a shipped
sentence stated more widely than its witnesses run: SR45 is new, § 0's three rules are SR46 and
SR47, and SR19 and SR40 are amended.

**The [A33 plan](a33/plan.md) is complete**, at Revision 6, steps 1 to 6: [A33](backlog-retired.md#a33),
the case-insensitive lookup cache's miss re-validated by name, fixed, and [A34](backlog-retired.md#a34),
the options a parse remembers by identity, decided a documented limit, released as `eval-core` 0.15.1,
a patch, tagged annotated at 9e88d18 and published 2026-11-02. `eval-signals` and `eval-forms` do not
release: their peer range, `>=0.15.0 <0.16.0`, takes it. Its `.d.ts` differs from 0.15.0's only in
JSDoc. The plan's § 8 q1 is decided by one `eval-signals` row, a `createEvalSignal` over a plain object
in its source under `caseInsensitive`, which A33's fix turns from `undefined` to the added property; it
ships in no package. Its retrospect, § 10, weighs the rules it earned: SR43 and SR44 are new, and SR15,
SR16, SR19, SR28 and SR32 are amended.

**The A35 plan is complete**: [`docs/a35/plan.md`](a35/plan.md), at Revision 16, steps 1 to 11 and
U3. `eval-core` 0.12.1 and 0.13.0 are published, with `eval-signals` 0.6.0 and `eval-forms` 0.6.0;
[A35](backlog-retired.md#a35), [A39](backlog-retired.md#a39) and [A42](backlog-retired.md#a42) are
fixed, retired and released. U3, the one advisory, is published as
[GHSA-qrqj-3445-3rjx](https://github.com/Zvenigora/ng-eval/security/advisories/GHSA-qrqj-3445-3rjx),
a repository advisory, and listed in `SECURITY.md`. It is not yet in GitHub's global Advisory
Database, pending GitHub's review, so no Dependabot alert fires from it yet; a CVE is requested, and
its ID lands in `SECURITY.md`'s CVE column when assigned.
- Step 1 fixed [A36](backlog-retired.md#a36), released in 0.12.1, and its review opened [A38](backlog-retired.md#a38).
- Step 2 refuses a dangerous function by its value at the call, `new` and tag sites, released in
  0.12.1. That is [A35](backlog-retired.md#a35) at the callee.
- Step 3 fixed [A37](backlog-retired.md#a37), released in 0.12.1: a sequence leaves one value on the
  stack.
- Step 4, the funnel, refuses a dangerous function at every read the walk makes, released in 0.12.1.
  Its review found a route the funnel cannot see, through `this`, opened as
  [A39](backlog-retired.md#a39). It also opened [A40](backlog-retired.md#a40).
- Step 5 rewrote `SECURITY.md` for 0.12.1. It leads with the mitigations, Node's flag among them as
  measured. The refusals are protections, stated as defense in depth, and the route through `this`
  and a host container are limits beside them. A35 stays open. The step opened
  [A41](backlog-retired.md#a41).
- Step 6 released `eval-core` 0.12.1, tagged at 7cc8d30 and published 2026-10-17. No advisory is
  published for it.
- **Shape (i) is chosen.** 0.12.1 shipped steps 1–4 as partial hardening, with A39 as a stated limit
  (steps 5 and 6). One advisory follows 0.13.0.
- Step 7 closed the value route: `this` only as the object of a member access.
- Step 8 closed the receiver: every receiver the evaluator resolves from the context is a guarded
  view, never the context. Its first run stopped at R4, a receiver the design could not see
  (Revision 13), and it completed under the plan's § 8 q7 option (a).
- Step 9 made both routes protections in `SECURITY.md` and retired A35 and A39. A host container
  stays a limit. Its timing gate found the cached view regressed bare calls ~45% on a fresh context,
  and the view is now built per call and retained by nothing. Its code review found that the view
  took its two methods off the context instance, where an expression can shadow them — and then
  that the view was never the only caller: the evaluator invoked a plant itself, which reversed a
  closure claim already given. Under the plan's Revision 16 the step grew a third fix, the root
  cause: a write whose target is an `EvalContext` is refused by class
  ([A42](backlog-retired.md#a42)), the methods the evaluator calls are taken from the class, and a
  context reached as data is refused.
- Step 10 released `eval-core` 0.13.0, `eval-signals` 0.6.0 and `eval-forms` 0.6.0 in one commit,
  every downstream floor raised to the 0.13 line. Tagged at f7f27f7 and published 2026-10-20.
- Step 11 recorded the release. The three tags were first pushed lightweight and were recreated
  annotated at the same commit, as CONTRIBUTING's step 5 has them.
- U3 published the advisory, 2026-10-21 (UTC), covering `eval-core` `<= 0.12.1` and both downstream
  packages `< 0.6.0`. Its follow-up commit recorded it here, on the retired entries and in
  `SECURITY.md`, and opened [F21](backlog-retired.md#f21).

**Phase 10, the documentation restructure, is complete**: its [plan](documentation/phase-10-plan.md),
at Revision 8, and its retrospect,
[`documentation/phase-10-summary.md`](documentation/phase-10-summary.md), are design records, and it
shipped as `eval-core` 0.13.1, `eval-signals` 0.6.1 and `eval-forms` 0.6.1, docs-only patches tagged
at 5b9c859 and published 2026-10-22. It was paused after its step 2 while the A35 plan ran to its
end, so that 0.13.0, which closes the route through `this`, shipped first.
- Step 1 is done: the ten stale documents are deleted, and the `qs` override's reason is in F16.
- Step 2 is done: `SECURITY.md` is rewritten to what the code does, and a case in `eval-core`'s
  `public-api.spec.ts` resolves every identifier it names. That step opened A35, from its review,
  and F20.
- Step 3 is done: `eval-core`'s README is the package's whole documentation, with the root
  README's API sections moved into it and every `javascript` block executed. The root README keeps
  its copy until step 5. It shipped in `eval-core` 0.13.1. Its review opened
  [F22](backlog-retired.md#f22), scheduled into step 5.
- Step 4 is done: the `eval-signals` and `eval-forms` READMEs open as `eval-core`'s does, with
  Install, Sibling packages and Security, and a case in each project's `public-api.spec.ts` checks
  every peer range its README quotes against its manifest. It shipped in `eval-signals` 0.6.1 and
  `eval-forms` 0.6.1. Its sweeps for language that claims a guarantee opened
  [F23](backlog-retired.md#f23): the root README's lines were scheduled into step 5, and one line
  of `eval-core`'s README was not scheduled.
- Step 5 is done: the root README is a landing page, with no code and no quoted peer range, and a
  case in `eval-core`'s `public-api.spec.ts` keeps it that way. The root-README cases that a README
  with no code makes vacuous or red are removed. It retired F22 and F23, and opened [F24](backlog-retired.md#f24),
  queued after the phase. F23's `eval-core` README line was
  added to the step at its gate, so the step shipped that one correction in `eval-core` 0.13.1, and
  nothing else.
- Step 6 is done: [`docs/README.md`](README.md) is the maintainers' index, reached from
  `CONTRIBUTING.md`, and `ROADMAP.md` is condensed to one table of the phases. It retired
  [F19](backlog-retired.md#f19), and opened [F25](backlog-retired.md#f25) from the plan's § 8 q4, queued after the
  phase with F21 and F24.
- Step 7 is done: the release commit for `eval-core` 0.13.1, `eval-signals` 0.6.1 and `eval-forms`
  0.6.1, docs-only patches with no peer range moved. Every built `.d.ts` is byte-identical to the
  published 0.13.0 / 0.6.0 / 0.6.0 tarball's, and every built README is the repository's.
- Step 8 is done: the three are published, in the order `eval-core` → `eval-signals` → `eval-forms`,
  and tagged annotated at 5b9c859. Each published README is the repository's, and none sends its
  reader to the repository README. The step recorded the release, wrote the retrospect, and widened
  [F25](backlog-retired.md#f25) with the plan's § 8 q3, which the phase left undecided.

**The [A45 plan](a45/plan.md) is complete**: [A45](backlog-retired.md#a45) part 2 and
[A44](backlog-retired.md#a44), assignment targets as JavaScript evaluates them, at Revision 5, steps
1 to 7. It shipped as `eval-core` 0.14.0, `eval-signals` 0.7.0 and `eval-forms` 0.7.0, tagged
annotated at 0d305a3 and published 2026-10-26, every `@zvenigora` floor raised. A44, A45 and
[A52](backlog-retired.md#a52) are fixed, retired and released. Its retrospect is the plan's § 10.
- Step 1 wrote the characterisation spec, its marks measured against the pinned prototype.
- Steps 2 and 3 read compound and logical targets once, and gave `=` its own resolver, with A44 in
  both visitors.
- Step 4 timed the result: no regression on any path.
- Step 5 wrote `SECURITY.md`, the README and the CHANGELOG, retired A44, A45 and A52, and opened
  [A53](backlog-retired.md#a53), step 4's unexplained `caseInsensitive` slowdown.
- Step 6 decided § 8 q7, the downstream versions, by measurement, and wrote the release commit.
- Step 7 recorded the release and opened [F26](backlog-retired.md#f26): `tools/release-tags.mjs` did
  not check that a tag is annotated. F26 is fixed since, in no package.

Revision 2 decided three of its open questions as D7–D9 and opened [A48](backlog-retired.md#a48)–A52 for the defects
it found. Revision 3 brought A52 into the plan's step 2 (D10), and Revision 4 kept the `this`
refusal on every identifier target (D11). A48–A51 are not scheduled; [A53](backlog-retired.md#a53) is decided.
[F20](backlog-retired.md#f20), [F21](backlog-retired.md#f21),
[F24](backlog-retired.md#f24), [F25](backlog-retired.md#f25) and F26 are fixed, and ship in no package; F21's toolchain bump left one
`overrides.nx` entry, `undici`, which [F16](backlog.md#f16) part 2 holds.

[F27](backlog-retired.md#f27) is fixed: the process and verification rules are in
[`standing-rules.md`](standing-rules.md), imported by `CLAUDE.md`, and the copies cite it. It ships
in no package but for one corrected `eval-core` docblock, released 2026-10-30 in `eval-core` 0.14.1,
tagged 95932e6, documentation only. It opened
[F28](backlog-retired.md#f28), the consumer documents.

**Phase 11 is complete**: its [plan](documentation/phase-11-plan.md), at Revision 1, steps 1 to 4,
F28's answer. `eval-forms`' README is ordered by entry point, with a contents list, and no README
splits. It shipped as `eval-forms` 0.7.1, a docs-only patch tagged annotated at 69c3e0e and published
2026-10-29, its three `.d.ts` byte-identical to 0.7.0's and no peer range moved. F28 is decided and
retired. Its retrospect is the plan's § 10, which added [SR39](standing-rules.md#sr39) and corrected
[SR3](standing-rules.md#sr3)'s check. [F29](backlog-retired.md#f29), opened by step 2's code review,
was fixed by the [A48 plan](a48/plan.md)'s step 6, the next plan to move `eval-forms`' rows.

**The [A24 plan](a24/plan.md) is complete**: the await track, [A25](backlog-retired.md#a25),
[A24](backlog-retired.md#a24) and [D13](backlog-retired.md#d13), shipped as `eval-core` 0.15.0,
`eval-signals` 0.8.0 and `eval-forms` 0.8.0, each a minor breaking by behaviour, tagged annotated at
67486ab and published 2026-10-31, every `@zvenigora` floor raised. With them shipped
[A27](backlog-retired.md#a27) and [A38](backlog-retired.md#a38), fixed before the plan. It is at
Revision 10. Steps 1 to 7b and 10 are done: the plan and its records, the characterisation spec, A25, A24,
D13 in `eval-core` and then in `eval-forms`, all three retired as fixed, the release commit of all
three packages, its post-publish record, and the retrospect. Step 7a merged the plan's three release steps into one, since the
workspace lint reads each downstream peer range against the workspace `eval-core`, so a split
release would leave `master` red between them. Its code review opened
[F30](backlog-retired.md#f30), which a commit of its own after the release commit fixed, in no
package: five `eval-signals` rows witnessing 0.8.0's `await` claims, 444 → 449. The Register
history counts the release at 67486ab, where F30 was open, and F30's closure in the *Unreleased* row
after it. Step 1 corrected A25's decided text: only an `Error`
rejection reaches an `evalAsync` caller by identity. Its retrospect is the plan's § 10, which
promoted § 0's two rules as [SR40](standing-rules.md#sr40) and [SR41](standing-rules.md#sr41), added
[SR42](standing-rules.md#sr42), a downstream release in the `eval-core` release's commit, and amended
[SR8](standing-rules.md#sr8): the gate covers the committed tree.

`eval-core` 0.13.3 is released alone, a patch, tagged at 021d5e4 and published 2026-10-23. It
carries A45 part 1 only. Its `.d.ts` is SHA-256-identical to 0.13.2's, and it is inside
`eval-signals`' and `eval-forms`' `>=0.13.0 <0.14.0`, so neither downstream package released.

The A40/A41 batch is released as `eval-core` 0.13.2, alone, a patch, tagged at dc4302d and
published 2026-10-22. It carries [A40](backlog-retired.md#a40), [A41](backlog-retired.md#a41),
[A43](backlog-retired.md#a43) and [A46](backlog-retired.md#a46), and opened [A44](backlog-retired.md#a44), A45 and
[A47](backlog-retired.md#a47). Its `.d.ts` is byte-identical to 0.13.1's, and no peer range moved, so neither
downstream package released.

Phase 9, colon-joined identifiers, is complete: its
[plan](colon-identifiers/phase-9-plan.md), at Revision 9, and its retrospect,
[`colon-identifiers/phase-9-summary.md`](colon-identifiers/phase-9-summary.md), are design records,
and it shipped as `eval-core` 0.12.0, `eval-signals` 0.5.1 and `eval-forms` 0.5.0, tagged at
3466c80. It fixed [A26](backlog-retired.md#a26), opened [A34](backlog-retired.md#a34) and narrowed [D13](backlog-retired.md#d13). The
corpus stays synthetic until real expressions arrive as data; the plan's § 8 q1, q2 and q4 wait on
them. `eval-core` 0.11.1, with the [A29](backlog-retired.md#a29) and
[A31](backlog-retired.md#a31) fixes, is published and tagged at 7ee65fc. Phase 5 is complete: its
[plan](signals/phase-5-plan.md), at Revision 5, and its retrospect,
[`signals/phase-5-summary.md`](signals/phase-5-summary.md), are design records, and it shipped as
`eval-signals` 0.5.0 and `eval-forms` 0.4.1, tagged at 577c4f0. The track before it,
"Track 3" ([`docs/gates/plan.md`](gates/plan.md)), is closed; its retrospect is
[`docs/gates/summary.md`](gates/summary.md).
