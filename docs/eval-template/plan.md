# Phase 17 Plan — `@zvenigora/ng-eval-template` 0.1.0, text with expression macros (new module)

**Status: Revision 9, complete: steps 1 to 10 done and A74 fixed (17-6e); `eval-template` 0.1.0
is published 2026-12-06, and [§ 10](#10-retrospect) is the retrospect.** The design is
[`design-session.md`](design-session.md), two sessions and questions Q1 to Q45, with ten readings
the maintainer confirmed. This plan does not restate it: it cites a decision by its Q number, and
adds what a plan needs: measurements, scope, steps, exit criteria, and what goes red.

A statement here about how `eval-core` behaves is a row of
[§ 1.3](#13-mechanism-questions-measured), run from scripts pinned outside the repository
([SR32](../standing-rules.md#sr32), [SR47](../standing-rules.md#sr47)), or it says it is a
prediction. Revision 1 ran them on the built 0.16.0 bundle, and step 1 ran them again on the 0.16.2
bundle its own gate built; § 1.3 names both.

**No question is open.** [§ 8](#8-questions) held seven readings Revision 1 made by its rule P-1,
on points the measurements raised after session 2 had ended. The maintainer decided all seven on
2026-11-14, and [§ 2](#2-decisions--recorded-not-reopened) holds the decisions. Three stand as
Revision 1 read them: q4, q6 and q7. Four were decided otherwise:

- **q1.** Writes are refused behind an option, `contextReadOnly`, on by default.
- **q2.** The rule for `end`'s first character holds for `start` too.
- **q3.** A block comment is permitted in a macro, and a line comment is a problem.
- **q5.** Two of the three bounds are options, `stopOnErrorCount` and `maxNestedLevel`.

§ 3, § 4 and § 5 are written to the decisions. The order among Phases 12, 17 and 18 was the
maintainer's: Phase 12 ran first and is complete, and Phase 17 runs before 18
([§ 3.6](#36-the-package)).

**Revision 2** wrote the decisions in, and measured what q3 newly rests on (T5; findings 19 and
20): the parser tells a block comment from a line comment, and the search crosses a block comment
only if it looks past the comment for the token the parse stopped on.

**Revision 3** is step 1's: the measurements run again on `eval-core` 0.16.2 (§ 1.3, "Step 1's
run"), § 2's seven decisions confirmed by the maintainer, the demo step written as step 7, with
the README and the release commit split into steps 6 and 8, the register entries § 3.7 names
opened, § 3.5's write contract scoped to where the render's context is asked
([A64](../backlog.md#a64)), and the corrections step 1's Outcome lists
([SR4](../standing-rules.md#sr4)).

**Revision 4** is step 2's ([SR4](../standing-rules.md#sr4)): `docs/standing-rules.md` joins the
file lists of steps 2 and 8, since its opening line counted "all four libraries" and SR12's "All
four packages are published" goes false at the release; and [§ 3.6](#36-the-package) names the
`CONTRIBUTING.md` paragraph the `eval-rules` plan's step 2 changed, the lint paragraph under Code
style, where it said a row in Releasing.

**Revision 5** is step 3's ([SR4](../standing-rules.md#sr4)): step 3's file list gains the lines
that say which step is next, in `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`,
`docs/backlog-in-flight.md` and `docs/release-history.md`, as step 2's did; and its criterion on a
`RangeError` from the parse named T2's 4,000-term chain as the instance, whose parse raises none on
this host, so the instance is a parse that throws one (step 3's Outcome).

**Revision 6** is step 3's review's ([SR4](../standing-rules.md#sr4)). Its Critical, C1: an `end`
that the guided parse reads as the start of a comment, `-->` at a line's start or an `end` that
begins with `//`, `/*` or `<!`, was no candidate, and the search missed the rule's end, the plan's
own `<!--` / `-->` pair among them. [§ 3.3](#33-where-a-macro-ends) gains a source of candidates,
each comment that starts at the wrapper's depth with `end`, and its argument the case. Step 3's
last criterion is reworded: the chain row under the `end` `+` stopped at the 100 confirmations and
never parsed the chain (I2), so the chain is a row that returns, and the `RangeError` is the
mocked parse's (step 3's Outcome).

**Revision 7** is step 4's ([SR4](../standing-rules.md#sr4)). [§ 5](#5-public-api-surface-added)'s
"Left to step 4" is answered: the two forms of a `CompileTemplateResult` are told apart by `ok`,
and the codes are 21, which the package README lists under Problem codes. Two P-1 throws
([SR51](../standing-rules.md#sr51)) join [§ 3.4](#34-what-compiletemplate-reports-and-what-it-throws-for)'s
list: an option of the wrong type, options that are not a plain object among them, and a text that
is not a string; after the review, only `undefined` is an absent option, so `null` is of the wrong
type for each of the ten. § 3.4's "it is not one
expression" and "it nests too deeply" are under `parse-error`, since under § 3.3's wrapper a text
that is not one expression does not parse. Step 4's file list widens: the lines that say which step
is next, in `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and
`docs/release-history.md`, as steps 2 and 3 had them; `CLAUDE.md`'s line on what the package
exports; and the package README's export section and `## Problem codes`, beside `## Install`.
`modules/eval-core/src/public-api.spec.ts` is no longer a prediction: step 4 changes two of its
comments and no assertion (step 4's Outcome), and `.claude/skills/step/SKILL.md`'s line on it says
so. [§ 3.2](#32-the-scan)'s step 5 is corrected: it named one resume point, after the tag's
`start`, and a whole expression whose content holds a problem resumes after the tag's `end`, as
`scan.spec.ts`' row "gives a comma as a problem outside #case, and goes on" shows, where a line
comment resumes after `start`, as its row "resumes after a line comment" shows.

**Revision 8** is step 5's ([SR4](../standing-rules.md#sr4)). [§ 3.5](#35-the-render-in-order)'s
step 1 gains what `renderTemplate` throws for first, a first argument `compileTemplate` did not
return (P-1), and how its options are read: as `compileTemplate`'s are, so that only `undefined` is
absent and `null` is of the wrong type for each key (P-1), and each of `compileTemplate`'s ten keys
throws with a message that names it a `compileTemplate` option. § 3.5's step 2 gains the shapes a
context may have, by a rule Revision 1 did not state (P-1), and the mode its case check reads: the
mode `eval-core` itself reads of a store. Step 1's measurement of the rule's first form stopped the
step twice, and the rule and the reading here are the second form's. `eval-core` reads an array's
and a function's own keys and `length`, and a `Map`'s `size` in the case-sensitive mode
(`shapes.log` in the pack `m17-5a`), and it reads no key from a plain object of another realm
(`realm.log`; its `getContextValue`, in `modules/eval-core/src/lib/internal/classes/common/context.ts`,
reads an object only when it is an instance of this realm's `Object`). So the refusal of an array,
a function and a `Map` is P-1, and the refusal of a null-prototype object and of an object of
another realm refuses what `eval-core` does not read. Step 5's file list widens: `template.ts`'
JSDoc for three options, the README's line 8 and its `## Rendering a template`, the lines that say
which step is next, and `CLAUDE.md`'s line on what the package exports. Its `Map#getOrInsert`
criterion says how the row runs on a Node that has no such method. No error class is exported
([§ 5](#5-public-api-surface-added)).

**Revision 9** is step 5's second commit, 17-5b, a one-commit item with its exit criteria in its
prompt. [§ 3.5](#35-the-render-in-order)'s step 2 case check reads an `EvalContext` twice: its
store, as Revision 8 read it, and its own `options.caseInsensitive`, which its lookups receive, each
of which must give the template's mode (P-1, [SR51](../standing-rules.md#sr51)); an own
`caseInsensitive` that is set and is not a boolean is refused in either mode (P-1, 17-5b's review,
I-1). Revision 8 read the store alone, so a case-sensitive template accepted
`new EvalContext({}, { caseInsensitive: true })`, whose lookup can read `COUNT` as `count`: the
mixed mode § 8 q6 refused (step 5's review, I-2). A lookup, a prior scope and a scope pushed before
the render each decide their own case, and the check reads none of them. The messages, the `caseInsensitive` JSDoc, the README and the CHANGELOG say what the check reads, not
"built in the other mode", which the review's I-4 measured false where a `Registry`'s `options`
change after it is built. [§ 3.8](#38-what-phase-18-needs-from-010s-shapes)'s first row is
rewritten from 17-5b's measurement of `createSignalContext`.

This phase ships **one release, 0.1.0**: `compileTemplate` and `renderTemplate`, plain functions.
`eval-forms`' template, `class` and `style` properties are Phase 18, with a plan of its own. What
Phase 18 needs from the shapes this phase publishes is
[§ 3.8](#38-what-phase-18-needs-from-010s-shapes).

## 0. Rules the plan adds

- **P-1** is [SR51](../standing-rules.md#sr51), not restated here. It keeps its label: each use is
  marked **P-1** where it is made, so that the retrospect can count the uses and which were later
  lifted. Revision 1 made seven, all in [§ 8](#8-questions), and the maintainer's decisions kept
  three as read and changed four.

## 1. Current state

### 1.1 What exists today

- Four published libraries, `eval-core` 0.16.2, `eval-signals` 0.9.0, `eval-forms` 0.9.0 and
  `eval-rules` 0.1.0. No
  `modules/eval-template`, no `scope:template` tag, no path in `tsconfig.base.json`.
- `eval-core` exports what a walk outside Angular DI needs: `parse`, `extractExpression`,
  `compile`, `call`, `findUnsupportedStatement`, `fromContext`, `EvalState`, `EvalContext`,
  `Registry`. Its `ParserOptions` type is acorn's options and three keys of its own, so `onToken`,
  `onComment` and `allowAwaitOutsideFunction` are typed through it, with no import of `acorn`.
- `eval-forms`' `evaluateRule` is the pattern for a reused context: one `EvalState` per walk
  around one `EvalContext`, with a depth-mark unwind of the scope stack in a `finally`.
- The `eval-rules` plan, [`docs/eval-rules/plan.md`](../eval-rules/plan.md), is complete, at
  Revision 7, and `eval-rules` 0.1.0 is published. Its findings were measured on `eval-core`
  0.16.0. This plan cites them by number as "R-finding n" where it relies on one, with the row of
  this plan that re-measures it; those rows of § 1.3 ran again on 0.16.2 at step 1, and no finding
  changed. Three of T1's offsets moved, which § 1.3's "Step 1's run" gives.

### 1.2 Findings that shape the plan

Each names the row of [§ 1.3](#13-mechanism-questions-measured) it is read from.

1. **Session 1's rule for where a macro ends fails for an operator-led `end`** (T1). With acorn's
   `parseExpressionAt` and `end` required after the expression, 26 of 61 texts gave an expression;
   the first-`end` rule of Q34 gave one for 51, those 26 among them. It failed on every text under
   `%>`, `?>`, `-->`, `>>`, `=]` and `|`. That arm ran on acorn's own parser, since the bundle exports none, so
   it has no colon-joined names: it is the reason Q34 was asked, and nothing ships from it.
2. **One whole expression needs no new `eval-core` export** (T1b). The exported `parse` reads
   `(` + text + a newline + `)`, so the text is in expression position: `{a: 1}.a` is a
   `MemberExpression`, where the same text parsed alone is a block and fails. The tokens `onToken`
   delivers say whether the wrapper's parenthesis closes at the last token: `a) + (b` parses
   wrapped, and is refused because it closes early. The newline keeps a line comment from
   swallowing the closing parenthesis. A problem's offset is the wrapped offset less one, read
   from the `pos` of acorn's `SyntaxError`. It works under `colonIdentifiers`: `Q1:1` is one
   `Identifier` there and a syntax problem without it. Design Q28's possible `eval-core` minor is
   therefore not needed, and no downstream package releases with this one
   ([SR42](../standing-rules.md#sr42)).
3. **The same tokens give the top-level commas** (T1b): `f(a, b), 'c'` has one, at offset 7, and
   `('a', 'b')` has none. That is Q35's whole mechanism. `'a',` and `,a` are syntax problems.
4. **The first-`end` rule, implemented as written, is not safe against its author** (T2). Taking
   each `end` in the text in turn ("N") made 31,999 parse attempts over a 32,004-character
   template that is one tag with an open string, and took 5,325 ms. A 3,006-character tag of 1,000
   nested calls under the `end` `)` took 3,211 ms. The author is the least trusted the READMEs name
   (design Q2), so 0.1.0 cannot ship N.
5. **A guided search gives N's answer in a bounded number of parses** (T1, T2). "G" tries the
   first `end` in the text, which is N's answer by definition when the text before it is whole,
   and costs an ordinary macro one parse. Otherwise it parses `(` + a window of the text once and
   lets the parse fail where the text stops continuing an expression. The candidates are the
   positions where the text starts with `end` among: the tokens delivered at the wrapper's own
   depth, and the first text after the last token delivered, which is the token the parse had
   read and not consumed, or could not read. Each is confirmed by the whole-expression parse, in
   order, and the window doubles while none is. The prototype also takes the failure's own
   position. No T1 row inside Revision 1's rule needs it; a text whose first `end` sits in a block
   comment does, and finding 20 says what replaces it.
   N and G gave the same result on 115 of 122 rows, 61 texts in each parser mode, and G made 1
   attempt where N made 31,999, in 3.4 ms, and 2 where N made 1,001, in 24.3 ms.
6. **The seven rows where G differs are two kinds, and each is refused by a rule of § 8** (T1).
   In five, `end` starts with a character that can sit inside a name or a number, `x}`, `.}` and
   `:1}`: N ends the macro inside `max`, `1.` or `Q1:1`, and G, which looks only where a token
   starts, finds nothing. In two, an `end` sits in a line comment: N ends the macro there, and G
   at the next one. [§ 8](#8-questions) q2 and q3 refuse both forms, and with them refused G
   is N's answer: [§ 3.3](#33-where-a-macro-ends) has the argument. A block comment, which q3
   permits, is not among the seven: `{{ a /* }} */ }}` ends after the comment by N and by G, in
   both parser modes.
7. **A candidate `end` can be tried without end** (T2, H5). With the `end` `+`, every `+` of
   `x ? 1 + 1 + … : 0 +` is a candidate at the wrapper's depth, and the text before each is not
   whole. N made 1,001 attempts in 1,204 ms at 4,014 characters. G stops at 100 attempts in one
   tag, with a problem (§ 8 q5).
8. **A deep expression overflows a stack, in three places** (T1, T2). acorn refuses 5,000 nested
   parentheses with its own message, `Not enough stack space to parse input`, a `SyntaxError`. A
   chain of 4,000 `+` raised a `RangeError` inside the parse, and in an earlier unpinned run one
   left `compileTemplate` uncaught, from the tree walk or `compile`. `compileTemplate` does not
   throw for a text (Q19), so it turns a `RangeError` from the parse, the checks and `compile`
   into a problem.
9. **An `await` gets a message of its own only if the parser is told to read it** (T1b,
   R-finding 10). Under the
   default options `await a` is a syntax error with the message any malformed text gets. With
   `allowAwaitOutsideFunction` it is an `AwaitExpression`, which a walk of the tree refuses with a
   message of its own ([SR18](../standing-rules.md#sr18)). `async () => 1`, `import('x')` and a
   block-bodied arrow function each parse as one expression, and the walk names each (T3). What
   the option costs: a context key named `await` no longer parses.
10. **A macro can write the host's context** (T4c). Over a plain object with no write policy, 9 of
    17 write forms changed the caller's object in the case-sensitive mode: `x = 5`, `o.k = 9`,
    `o.k++`, `arr.push(4)`, `arr.sort()`, `Object.assign(o, …)`, `fresh = 1`, `o["k"] = 3` and
    `X = 6`. Under `caseInsensitive`, the three identifier writes landed on the `Registry` copy,
    and seven member writes on the caller's nested objects. With the two overrides `eval-signals`'
    signal context writes, `set` and `checkMemberWrite`, 11 of the 17 were refused in each mode
    and the caller's object was unchanged after all 17. `bump()`, a function the host supplied,
    still ran, and counted. `delete o.k` is not refused and deletes nothing, in both arms
    (R-finding 8). `arr.slice().sort()` is refused and `[...arr].reverse()` and `arr.toSorted()`
    are not (R-finding 16). The design did not ask about writes: § 8 q1.
11. **What a value prints** (T4a). `null`, `undefined` and an unknown name print `''`; `0`,
    `false`, `NaN` and a `BigInt` print as JavaScript writes them; an object prints
    `[object Object]`, an array `1,2,3`, a `Date` its local-time text. Three values do not print:
    a null-prototype object and an object whose `toString` throws make `String` throw, and a
    `Promise` is a failure by reading 6. A thenable that is not a `Promise` prints
    `[object Object]` (R-finding 27). **A function prints its source text**,
    `function host(a) { return a; }`: § 8 q4. A member of an unknown name does not throw:
    `{{missing.x.y}}` prints `''` (T4f).
12. **A value is inserted once** (T4a). A value holding `{{ secret }}` printed those characters,
    escaped or raw, with `secret` in the context. That is design Q14, witnessed.
13. **The failure rule of Q43 to Q45, run** (T4b). Over 14 templates and four policies: a failed
    value macro, a failed `#if` or `#elseif` condition, a failed `#switch` subject and a failed
    `#case` value each printed `onErrorPrint` once and nothing else of the block; a failure after
    a branch had matched was never reached; a failed macro inside a taken branch replaced that
    macro only. A function policy saw each error once, and what it returned was not printed. A
    function policy that throws stopped the render with its own throw. A `Promise` as a condition
    is truthy to JavaScript; the prototype treats it as a failure, which is § 8 q7.
14. **`caseInsensitive` works over a plain object, and half-works over a store built without
    it** (T4d). A template compiled with the option read `COUNT`, `USER.NAME` and `user.NAME` over
    a plain object and a class instance. Over a case-sensitive `Registry`, and over an
    `EvalContext` built without the option, it read `user.NAME` and neither of the others: the
    walk's option corrects a member name, and the store's own option decides an identifier. The
    reverse holds too: a template compiled without the option read `COUNT` over a store built with
    it. A null-prototype object read nothing in either mode, with no error
    ([A58](../backlog.md#a58)). § 8 q6.
15. **The unwind is for the host** (T4e, R-finding 22). After two throws inside arrow functions,
    the scope stack was at its starting depth with no unwind by the caller. A host function that
    called `this.push({ a: 'stranded' })` left it one deeper: without the unwind the next macro
    read `stranded`, and a second render over the same context began at depth 1 and ended at 2.
    With a depth-mark unwind after each macro both renders read the context's own value and ended
    at depth 0.
16. **A caller's `EvalContext` is read through, not copied** (T4g). Over a context whose only
    source is a lookup, `{{#if a == 1}}{{b}} {{user.name}}{{#else}}{{c}}{{/if}}` asked the lookup
    for `a`, `b` and `user`, and never for `c`; after the source changed, the next render printed
    the new value. That is what Phase 18 builds on (§ 3.8).
17. **Escaping** (T4f). The five characters are escaped in a value, which is then inert inside a
    quoted attribute. `href="{{url}}"` with a `javascript:` URL is printed as written: nothing in
    it needs escaping, and design Q27 leaves it to Angular's sanitizer at the binding.
18. **Two messages are shared with another layer** (T3). `{{ Q1:1 + 1 }}` with `colonIdentifiers`
    off is `Unexpected token` at the colon, the message any malformed text gets, so a host that
    forgot the option is not told ([SR18](../standing-rules.md#sr18): a gap). And a failed block
    opener cascades in the prototype: `{{#if}}x{{/if}}` reports the empty expression and then a
    stray `/if`. Both are step 4's to close: a hint on the first, and a block that opens even when
    its expression is a problem.
19. **The parser says which kind a comment is** (T5a). `onComment`'s first argument is true for a
    block comment and false for a line comment, through the bundle's `parse`, in both parser
    modes, with each comment's start and end: `a /* c\n d */ + b // e` gives a block at 2 to 12
    and a line at 17 to 21. `a <!-- c` gives a line comment: acorn reads `<!--` as JavaScript's
    HTML-like comment. That is § 8 q3's whole mechanism.
20. **The search crosses a block comment only if it looks past it** (T5b). Over 11 texts whose
    first `end` sits in or after a block comment, in each parser mode, with no comment refused:
    the prototype's search gave N's answer on all 11. Without the failure's own position it
    differed on 5, `{{ a /* }} */ }}` among them: the first text after the last token delivered
    is then the comment, and the token the parse stopped on lies past it. Taking the first text
    after the last token *past whitespace and comments*, and no failure position, gave N's answer
    on all 11. § 3.3 specifies that form. The eleventh text, an unclosed `/*`, is a problem by
    each, at the same offset.

### 1.3 Mechanism questions, measured

Each row is answered by a script under `D:\repo.2026\ng-eval-base\eval-template-prototype\`.
Revision 1 ran it against the `eval-core` 0.16.0 bundle in the repository's `dist/`, built
2026-11-08, SHA-256 `71936AEB…7F051264`, on Node 26.4.0: the bundle the `eval-rules` prototype ran
on. Which tree built it was not checked, which is why step 1 ran the scripts again, on the 0.16.2
bundle its gate built ("Step 1's run", below). The bundle is partially
compiled, so a script loads `@angular/compiler` before it, by a path into the repository's
`node_modules`. The folder's `SHA256SUMS.txt` has 12 lines: Revision 1's ten, and T5's two, added
on 2026-11-14 and run on the same bundle. `README.txt` describes Revision 1's files and was not
changed, so that its hash stands; T5 is described here and in its script's header.

| Script | SHA-256 | Result | SHA-256 |
| :--- | :--- | :--- | :--- |
| `README.txt` | `F39A4213…E047C267` | — | — |
| `scripts/lib.mjs` | `E9CB3496…C12E879C` | — | — |
| `scripts/t1-macro-end.mjs` | `5DDD1567…3F70BB14` | `results/t1-macro-end.txt` | `F5FFDE9E…8491B98D` |
| `scripts/t2-cost.mjs` | `BFD693A9…296AACBF` | `results/t2-cost.txt` | `6FDBEA42…C5689B60` |
| `scripts/t3-compile.mjs` | `37B90608…DECD4212` | `results/t3-compile.txt` | `B862DE5E…98BA8E8C` |
| `scripts/t4-render.mjs` | `9A2E35B2…6E23281B` | `results/t4-render.txt` | `5393DBCB…3D7C2312` |
| `scripts/t5-comments.mjs` | `47C17062…4FD6F785` | `results/t5-comments.txt` | `130BA18D…19CF4BFF` |

`lib.mjs` is a prototype of [§ 3](#3-design-of-010): the whole-expression parse, the three ways to
find a macro's end, and a `compileTemplate` and `renderTemplate` small enough to read beside each
row. It is not the implementation, and no step copies it: a step is written test-first
([SR13](../standing-rules.md#sr13)).

**`lib.mjs` is Revision 1's prototype, and four decisions of § 8 are not in it.** It refuses every
comment, where q3 permits a block comment; it checks `end`'s first character and not `start`'s
(q2); its guard is a switch of its render, where q1 makes it a compile option, and it throws for
no context shape; and it stops at 100 problems by a setting of its own and has no bound on
nesting (q5). T1 to T4 are therefore read as what Revision 1 measured. Where a decision changes a row, the step
that owns the row names the change in its exit criteria, as step 4 already did for finding 18's
two.

T2's milliseconds are single runs in one process. They answer a design question; they are not
timings under [SR28](../standing-rules.md#sr28), none is published, and they moved between runs.
What does not move is the count of parse attempts beside each, and § 4's criteria are written to
the counts.

| # | Question | Answer | Script |
| :--- | :--- | :--- | :--- |
| T1 | Where does a macro end, by each of three mechanisms, in each parser mode? | Findings 1, 5 and 6. 61 texts under 19 `end` delimiters. Plain parser: A gave an expression for 26, N for 51. Colon parser: N for 52, since `Q1:1 + Q2:12` and `flag ? (Q1:1) : Q2:12` parse there, and `{Q1:1}` is refused there with `eval-core`'s own message. N and G differ on 7 of the 122 rows, all outside G's rule | `t1-macro-end` |
| T1b | Is a text one whole expression? | Findings 2, 3 and 9. 28 texts in each parser mode: `a) + (b`, `a; b`, `let x = 1`, `x: 1`, `...a`, an empty text and an open block comment are problems; `a // c` and `a /* c */` are whole, each with its comment reported at offset 2 | `t1-macro-end` |
| T2 | What does a hostile or a large template cost each mechanism? | Findings 4, 5, 7 and 8. Seven shapes, n from 250 to 64,000. On 64,000 valid value macros, 832,000 characters, N and G each made one attempt per macro. On 100 or more unclosed tags both stop at 100 problems with no parse at all | `t2-cost` |
| T3 | Which problems does a prototype of `compileTemplate` report? | 65 templates: 42 gave problems, 21 rendered and 2 compiled and threw at render, an unknown function and an object literal `eval-core` refuses. The design's five examples render as its § 2.2 says, under `{{ }}`, `[= ]` and `<% %>`. Q38's four backslash rows, Q35's commas, Q39, each row of Q40, the nesting options and readings 7 to 9 each give the problem the design names. Finding 18's two gaps | `t3-compile` |
| T4 | What does a prototype of `renderTemplate` print, refuse and leave behind? | Findings 10 to 17, in seven groups, T4a to T4g. T4c and T4d run both case modes, and T4d's "by variant" column is the mode check: a key read by a case variant ([SR19](../standing-rules.md#sr19)) | `t4-render` |
| T5 | Which kind is a comment, and does the search cross a block comment? | Findings 19 and 20. T5a: six texts in each parser mode, each comment with its kind and span. T5b: 11 texts in each mode, N against the search with three sources of candidates; the form without the failure position and not past comments differs from N on 5 of 11, and the other two on none | `t5-comments` |

**Step 1's run**, 2026-12-01, on the maintainer's machine: Windows, Node 26.4.0, the tree at
441c13b. `sha256sum -c SHA256SUMS.txt` printed `OK` for all 12 lines before the runs and again
after them. The gate's build wrote `dist/modules/eval-core/fesm2022/zvenigora-ng-eval-core.mjs`,
`eval-core` 0.16.2, with SHA-256
`e37e53f3bd3ec7156e84830fc3558d52d4da0a124d7b200cfe61657dee76b252`. Each of the five scripts ran
once on it, in sequence, from the prototype folder, and each exited 0; their output went to the
pack `m17-1a`, and nothing was written in the prototype folder. T3, T4 and T5 are identical to the
pinned results but for line 2, which names the bundle. In T1 three offsets of acorn's
`Not enough stack space to parse input` moved, for the text of 5,000 nested parentheses: in the
plain parser, A from @917 to @944 and N and G from @954 to @953; in the colon parser, N and G from
@772 to @771. The message is the same, and N=G holds on every row. In T2 the attempt and window
counts are unchanged on every row both runs have, and the 4,000 ms cap moved two rows: H1's N row at
n = 64,000 is now present, and H2's G row at n = 64,000 is now absent. T2's times are single runs,
and none is published. No row of the table above changes, and no finding of § 1.2. The five result
files, the comparison and A64's run (§ 3.5) are pinned in `ng-eval-m17-1a.zip`, and each file's
SHA-256 is in step 1's commit body ([SR47](../standing-rules.md#sr47)), since the pack holds that
commit's patch and cannot be hashed in it.

No script measures `release-tags.mjs`, which is step 2's; the `@angular/core` peer was measured by
the `eval-rules` plan's step 2 (3a5e544), and § 3.6 has the result. No script measures a bound on
nesting either: § 8 q5's `maxNestedLevel` is step 4's, with a row at the bound and one past it.

## 2. Decisions — recorded, not reopened

From the design sessions, by question.

| Decision | Q |
| :--- | :--- |
| A stand-alone package, `modules/eval-template`, depending on `eval-core` only; plain functions, no Angular DI, no signal | Q6, Q12, Q25, Q26 |
| `compileTemplate` returns the compiled template or every problem at once, and does not throw for a text; rendering never parses | Q19, reading 10 |
| Delimiters from the options, non-empty and different, with no whitespace and no backslash; `#` and `/` fixed | Q16, reading 5 |
| Backslashes before `start`: each pair prints one, an odd one left escapes the delimiter | Q38 |
| A macro ends at the first `end` before which the text is one whole expression | Q34, revising Q22 |
| Blocks are `#if`, `#elseif`, `#else`, `/if` and `#switch`, `#case`, `#default`, `/switch`, matched by a stack; tag names lowercase under every option | Q9, Q29, Q39 |
| Truthiness for `#if`; `===`, first match and no fall-through for `#case`; no match prints `''`; an untaken branch is not evaluated | Q13, Q18 |
| A top-level comma separates `#case` values and is a problem anywhere else | Q35 |
| The block-shape problems | Q40 |
| A macro is one expression: no statement anywhere, no `await`, no `async` function, no `import()` | Q20, reading 7 |
| An identifier naming a member of `Object.prototype` is a problem | Reading 8 |
| A tag starting with `/` is a close tag | Reading 9 |
| `null` and `undefined` print `''`; any other value prints as `String(value)`; a `Promise` is a failure | Q11, readings 3 and 6 |
| Values are escaped under `output: 'html'`, the five characters; `#raw` and `output: 'text'` escape nothing | Q10, Q23, Q27, reading 2 |
| Nesting by structure only, behind `nestedBlocks`, off, and `nestedValues`, on | Q14, Q24, Q30 |
| `onError` is `'throw'`, `'undefined'` or a function that observes; `'undefined'` is the default | Q36, Q45 |
| A contained failure prints `onErrorPrint`, `''` by default, as written: in place of a value macro, or once in place of a whole block | Q37, Q43, Q44 |
| The compile options belong to `compileTemplate`, and the compiled template carries them; `renderTemplate` takes the two error options; an unknown option throws. The design's § 2.4 had six rows and seven keys, and § 8 adds three keys | Reading 5 |
| 0.1.0 requires an Angular build and promises nothing about plain Node | Reading 4 |
| Named macros, loops, pipes, whitespace trimming, template comments and an `if … then` grammar are left out | Q15, Q20 |

From this plan's § 8, decided by the maintainer on 2026-11-14. q4, q6 and q7 are as Revision 1
read them. q1, q2, q3 and q5 are not, and each says what changed. Where a decision narrows a row
above, it names the row.

| Decision | § 8 |
| :--- | :--- |
| A compile option, `contextReadOnly`, default `true`. With it on, a write is refused over a plain object or a `Registry`, and `renderTemplate` throws for a caller's own `EvalContext`, with a message that says to compile with `contextReadOnly: false`. With it off, a plain context is writable, as `eval-core` leaves it, and a caller's `EvalContext` keeps its own policy. Revision 1 read: always refused, no option | q1 |
| Neither `start` nor `end` may start with a letter, a digit, `_`, `$`, `.`, `:` or a character outside ASCII; such an option throws. So `${` is refused as a `start`. Revision 1 read: `end` only. Narrows Q16 and reading 5 | q2 |
| A block comment, `/* */`, is permitted in a macro and prints nothing. A line comment, `//`, is a compile problem. A macro that holds a comment and nothing else is still empty (Q32). Revision 1 read: every comment a problem | q3 |
| A macro whose value is a function is a failure, checked on the value at render, with a message that names the macro. A function inside an expression works, and as a condition a function is truthy. Narrows reading 6 | q4 |
| Problems reported by one compile: an option, `stopOnErrorCount`, default 100. Candidate ends tried in one tag: fixed at 100, not an option. Nesting: an option, `maxNestedLevel`, default 2, beside `nestedBlocks`, which stays the switch; a top-level block is level 1. Each option is a positive integer, `maxNestedLevel` at most 100, and any other value throws. Revision 1 read: three fixed bounds of 100. Qualifies Q19 | q5 |
| `renderTemplate` throws for a `Registry` or an `EvalContext` whose `caseInsensitive` is not the template's, and for an object `eval-core` does not read | q6 |
| A `Promise` as an `#if` condition, a `#switch` subject or a `#case` value is a failure. `await` arrives with a later async render, and is not in 0.1.0. An exception to Q18's truthiness | q7 |

q1's refusal is the render context's: its `set` for a name, and `eval-core`'s write policy for a
member and the table's built-ins, each asked where [§ 3.5](#35-the-render-in-order) says
([A64](../backlog.md#a64)); measured at step 1.

## 3. Design of 0.1.0

A paragraph that cites a question of § 8 is written to the maintainer's decision of it, as § 2
records it.

### 3.1 In scope

- `compileTemplate(text, options?)`: the scan, one parse per expression, the checks, and a tree of
  compiled nodes. It returns the compiled template or the problems.
- `renderTemplate(compiled, context?, options?)`: one string.
- The types of both, and `TemplateErrorPolicy`.

### 3.2 The scan

One pass over the text, left to right, with a stack of open blocks.

1. Find the next `start`. The text before it is template text, printed as written.
2. Count the backslashes directly before it (Q38). Each pair is one backslash of text. If one is
   left over, the delimiter is text and the scan goes on after it.
3. Otherwise a tag begins. After any whitespace: `#` and a name, `/` and a name, or neither. A name
   is the letters that follow the mark, and the mark and the name are compared as written against
   the nine tags, `#raw` among them (Q39). `#else`, `#default`, `/if` and `/switch` take no
   expression: after whitespace, `end` is required (Q40).
4. Every other tag holds an expression, from the first character after the name to where
   [§ 3.3](#33-where-a-macro-ends) ends it.
5. After a problem in a tag, the scan resumes directly after that tag's `start`, so a later tag is
   still read: an unknown tag, text after a name that takes none, and an expression that is empty,
   does not parse, nests too deeply, has no `end` or too many, or holds a line comment. After a
   whole expression whose content holds a problem (a top-level comma, a statement, an async form, a
   name of `Object.prototype`), it resumes after the tag's `end` (Revision 7). The text it reads
   after a problem, to the next tag and past an escaped `start`, is no second problem. A block
   opener whose expression is a problem still opens its block, so its close is not a second problem
   (finding 18).
6. An `end` outside a tag is text (Q31).

Between `#switch` and its first `#case` or `#default`, whitespace is dropped and anything else is
a problem (Q40).

### 3.3 Where a macro ends

**The rule** is Q34's: the macro's expression ends at the first `end` before which the text is one
whole expression.

**One whole expression** is finding 2's parse: `eval-core`'s exported `parse` over `(` + text + a
newline + `)`, with the template's `colonIdentifiers`, with `allowAwaitOutsideFunction`
(finding 9), and with `onToken` and `onComment`. The text is whole when that parses, the wrapper's
parenthesis closes at the last token, and the program is one expression statement. The same call
gives the top-level commas (finding 3) and the comments, each with its kind (finding 19). A text
that is whole and holds a line comment is a problem (§ 8 q3); a block comment changes nothing.

**The search** is finding 5's:

1. The first `end` after the expression's start. With none, the tag is never closed. If the text
   before it is whole, that is the end.
2. Otherwise one parse of `(` + a window of the text, 256 characters and doubling, gives the
   candidates, and each is confirmed by the whole-expression parse, in order. The first confirmed
   is the end. The candidates are finding 5's, with one change from the prototype (finding 20):
   the first text after the last token delivered is taken past whitespace *and comments*, and the
   failure's own position is not a source. Revision 6 adds a source (step 3's review, C1): each
   comment that starts at the wrapper's depth with `end`, since `end` itself can read as a comment.
3. At most 100 confirmations in one tag (§ 8 q5). With nothing confirmed and the window at the end
   of the text, the tag's problem is the first failed attempt's.

**Why the search gives the rule's answer.** A confirmed candidate is an `end` with a whole text
before it, so the search accepts nothing the rule would not. It could only be late: an earlier
`end` with a whole text before it that is not a candidate. Take such an `end` at position q. The
text before q is whole, so its brackets are balanced and no string, template or regular expression
is open at q. The guided parse reads the same tokens up to q, and then either consumes the token
at q, which is then a delivered token at the wrapper's depth, or fails on it or fails to read it,
and q is then the first text after the last token delivered, past any comments. Each is a
candidate. Or the guided parse reads q as the start of a comment, which it does when `end` begins
with `//`, `/*` or `<!`, or is `-->` at a line's start: no token starts at q, and stepping past
comments would step past q too. Such a q is a comment's start at the wrapper's depth, and that is
a candidate (Revision 6).
What is left is a q where neither a token nor a comment starts. Inside a name or a number, § 8 q2 excludes
it by `end`'s first character. Inside a line comment, § 8 q3 makes the tag a problem either way.
Inside a block comment there is no such q: the text before it holds an unclosed `/*`, which is not
whole, so the rule does not end the macro there either (finding 20's eleventh text).
A multi-character operator cannot be split so that the text before the split is whole: a whole
expression ends in a name, a literal, a closing bracket, `++` or `--`, and no operator has one of
those as a proper prefix. The argument is this plan's, and step 3 does not rest on it: the rule,
implemented as written, is the oracle of a differential spec
([§ 4](#step-3--one-expression-and-where-a-macro-ends)).

### 3.4 What `compileTemplate` reports, and what it throws for

Each problem is `{ code, offset, message }` (reading 10): a `code` from a list documented as open,
the offset in the template text, and a message. All are returned together.

**What it throws for** is the host's own code, not the text: an option it does not define; a
`start` or `end` that is empty, equal to the other, or holds whitespace or a backslash
(reading 5); a `start` or an `end` whose first character § 8 q2 refuses; a `stopOnErrorCount` that
is not a positive integer, or a `maxNestedLevel` that is not a positive integer of at most 100
(§ 8 q5); and, added by Revision 7 under P-1, options that are not a plain object or an option of
the wrong type, `null` among them, and a text that is not a string. The message names the option,
or the argument.

The problems, by what the author did:

- **The expression**: it does not parse; it is empty; it is not one expression; it nests too
  deeply for the parser, the checks or `compile` (finding 8). The first, third and fourth are one
  code, `parse-error`, each with its own message (Revision 7).
- **The tag**: a `start` with no `end` that closes it; more than 100 candidate ends, a figure that
  is not an option (§ 8 q5); an unknown tag name, an uppercase one among them; text after the name
  of a tag that takes none.
- **What a macro may not hold**: a top-level comma outside `#case` (Q35); a line comment, while
  a block comment is permitted (§ 8 q3); a
  statement anywhere, an `await`, an `async` function, an `import()` (reading 7), each with a
  message of its own; a statement `eval-core` does not evaluate, with `eval-core`'s message from
  `findUnsupportedStatement`; an identifier that names a member of `Object.prototype` (reading 8).
- **The blocks**: a close with no open; an open with no close; an `#elseif` or `#else` outside
  `#if`, a `#case` or `#default` outside `#switch`; the order problems and the empty `#switch` of
  Q40; text or a macro before the first `#case`; a block in a branch with `nestedBlocks` off, or a
  value macro in one with `nestedValues` off; with `nestedBlocks` on, a block at a level above
  `maxNestedLevel`, where a top-level block is level 1 and a value macro is no level (§ 8 q5).
- **The list itself**: after `stopOnErrorCount` problems, one more that says the rest was not
  checked, and the scan stops (§ 8 q5).

Every rejection here runs before any evaluation, so none stands in a write's path
([SR46](../standing-rules.md#sr46)). The run-time refusals are § 3.5's.

### 3.5 The render, in order

For one `renderTemplate(compiled, context?, { onError?, onErrorPrint? })`:

1. The first argument and the options are checked, in that order, and a failure throws a
   `TypeError` whatever `onError` says (Revision 8). (a) A first argument that is not a template
   `compileTemplate` returned (P-1). (b) The options, read as `template-options.ts` reads
   `compileTemplate`'s: a plain object or one with no prototype, or they throw; a key other than
   the two throws, a symbol or a non-enumerable one included, and each of `compileTemplate`'s ten
   keys with a message that names it a `compileTemplate` option; only `undefined` is absent, so
   `null` is of the wrong type for each (P-1); an `onError` that is not one of the three forms; an
   `onErrorPrint` that is not a string.
2. The context is settled once (§ 8 q1, q6), by three checks in this order, each a `TypeError`
   with a message of its own ([SR18](../standing-rules.md#sr18)), thrown whatever `onError` says.
   First, the shape (Revision 8, P-1): no context, `undefined`, is an empty one, and `null`
   throws. A `Registry`, an `EvalContext`, and an object `o` with `o instanceof Object` and
   `Object.prototype.toString.call(o) === '[object Object]'`, which is a plain object, a frozen
   one and a class instance, are accepted. Everything else throws, each shape named: a
   primitive, a function, an array, a null-prototype object, an object of another realm, the
   last two with a message each, and an object whose tag is not `[object Object]`, a `Map`, a
   `Set`, a `Date` and a class with its own `Symbol.toStringTag` among them. Second,
   `contextReadOnly`: with it on, a caller's own `EvalContext` throws, since this library reads
   such a context through and cannot guard it without copying it. Third, the case mode: a
   `Registry` whose mode is not the template's throws, and an `EvalContext` throws unless it
   agrees twice, (a) by its store, its `original`, read as a `Registry` is, a store that is not a
   `Registry` being case-sensitive, and (b) by its own `options.caseInsensitive === true`, which
   its lookups receive (Revision 9, P-1). The store is read first, and each read has a message of
   its own. An own `caseInsensitive` that is set and is not a boolean throws in either mode, with
   a message of its own, since a lookup may read it either way (P-1); only `undefined` is absent,
   and options that are `undefined` are read as case-sensitive. A lookup the caller added, a prior
   scope and a scope pushed before the render each decide their own case, and none is read.
   A store's mode is `eval-core`'s own reading, `isCaseInsensitiveStore`
   (`modules/eval-core/src/lib/internal/classes/common/context.ts`), which the package does not
   export, reproduced: a `Registry` whose `options.caseInsensitive` is `true`. Where the walk asks
   a store's mode, it asks the same test, so the check and the walk read one mode for one store.
   A `Registry`'s `options` is public and can disagree with how it resolves, which is
   `eval-core`'s limit and step 5's Outcome records. A plain object has nothing to check: the
   render builds its context in the template's mode (Revision 8).
   A throw from the caller's own code as step 1 or this step reads the options or the context, the
   `caseInsensitive` copy among those reads, such as a getter or a proxy's trap, is no check's
   failure: it leaves the render as it was thrown, whatever `onError` says and before any macro
   runs (17-6d, after 17-6c's review, R2).
   Then:
   - With `contextReadOnly` on, the default, a plain object or a `Registry` is put behind this
     library's own `EvalContext` subclass, whose `set` and `checkMemberWrite` refuse
     (finding 10).
   - With it off, a plain object or a `Registry` gets an ordinary `EvalContext`, writable as
     `eval-core` leaves it, and a caller's `EvalContext` is used as the caller built it, read
     through and never copied (finding 16).
3. The nodes are rendered in order. Template text is appended as written.
4. Each expression is one walk on a state of its own, built with the template's
   `caseInsensitive`, and followed by an unwind of the context's scope stack to the depth before
   the walk, in a `finally` (finding 15).
5. A value macro: `null` and `undefined` print `''`; a `Promise` and a function are failures
   (reading 6, § 8 q4); anything else prints as `String(value)`, and a throw from that is a
   failure (finding 11). Under `output: 'html'` the five characters are escaped, unless the macro
   is `#raw`.
6. `#if`: the conditions in order, and the first truthy one renders its branch. No later
   condition is evaluated.
7. `#switch`: the subject once, then each `#case`'s values in order until one is `===` to it;
   `#default` matches whatever is left.
8. A failure, which is a throw from a walk or one of steps 5 to 7's refusals: under `'throw'` the
   error leaves `renderTemplate`. Under a function, the function is called with it, and a throw
   from the function leaves `renderTemplate` (finding 13). Then `onErrorPrint` is appended, in
   place of the value macro, or in place of the whole block when the failure is a condition's, a
   subject's or a `#case` value's.

**What the render keeps on every path** ([SR44](../standing-rules.md#sr44)): it never parses; an
untaken branch is not evaluated; a value is inserted once and is never read as template text.
Under `contextReadOnly`, the default, a write by an expression of the template to the caller's
object, or to an object reachable from it, is refused where the render's context is asked: an
assignment or update to a name, which its `set` refuses (T4c's `x = 5`, `fresh = 1` and `X = 6`;
an update takes the same path, `assignToBinding`); and, where `eval-core` asks its write policy, an
assignment or update to a member and a call the expression makes of a built-in in `eval-core`'s
table of writers, as [A64](../backlog.md#a64) says (finding 10). A write by any other route is not
asked about: a function the host supplied (R-finding 17 for a `Reflect` among the context), and a
built-in outside the table that changes what it is handed. Step 1 measured four on the 0.16.2
bundle (`results/a64-template.txt` in the pack `ng-eval-m17-1a.zip`): `Map#getOrInsert`, a global
regex's `lastIndex` through `test`, a `DataView`'s `setUint8`, and an array iterator's `next`.
**What it does not promise**: that a route A64 lists is refused; that a
write is refused, since `delete` is not; that a refused write's right side did not run
(the `eval-rules` plan's M2); or anything about writes with `contextReadOnly` off. There a plain
context is written as `eval-core` writes it, which under `caseInsensitive` means an identifier
write lands on the copy and a member write on the caller's own nested object (finding 10); a
write through `this` goes to that object, never to an arrow function's parameter, and
`eval-core` may refuse it, as it does where the object's value for the name is `undefined`
([A74](../backlog-retired.md#a74)); and a
caller's own `EvalContext` keeps the policy the caller gave it
([SR40](../standing-rules.md#sr40)).

### 3.6 The package

`modules/eval-template`, tag `scope:template`, depending on `scope:core` only. Its peers are
`@zvenigora/ng-eval-core`, in the bounded range the siblings declare for the workspace version
when the release step runs, `>=0.16.2 <0.17.0` today, as `modules/eval-rules/package.json`
declares it; and `acorn-walk ^8.3.0`, as `eval-forms` declares it, for § 3.4's walk of a tree.
There is no `@angular/core` peer: lint refuses a peer the source does not import, which the
`eval-rules` plan's step 2 measured (3a5e544, its finding 3), and that package declares none. It
imports nothing from `acorn`: a tree
is typed as `ReturnType<typeof parse>`, as in `eval-forms`, and a token through `ParserOptions`.
Its `tsconfig.json` is `eval-signals`' own, so its `lib` is `es2020`. One barrel,
`src/public-api.ts`, is the whole surface, pinned by `export-list.spec.ts` and
`public-api.spec.ts` as in the others.

**Phase 12 ran first.** Its step 2 (3a5e544) added its project, its entry in
`tools/release-tags.mjs`, its clause in `CONTRIBUTING.md`'s lint paragraph, under Code style
(Revision 4), and its section of
`.claude/agents/code-reviewer.md`, and the other libraries' `src/export-list.spec.ts` each gained
its path. Step 2 here does the same for a fifth library, and the gate then runs one more project
than step 1's baseline, which step 1 read from its gate.

The package is built as the others are, a partially compiled bundle for an Angular build, and its
README says so (reading 4, R-finding 25).

### 3.7 Out of scope, and where it goes

| Not in 0.1.0 | Goes to |
| :--- | :--- |
| A template property at both `eval-forms` adapters, and the `class` and `style` properties | Phase 18 |
| Named macros and `#include`; loops; statements in a macro; pipes; whitespace trimming; template comments; an `if … then` expression grammar (design § 2.5) | The register ([SR5](../standing-rules.md#sr5)), [E11](../backlog.md#e11), opened by step 1 |
| An async render, and `await` in a macro | The register, [E11](../backlog.md#e11) |
| What § 8 refuses, as decided: a line comment in a macro, a `start` or an `end` led by a name or number character, a function printed as text, a `Promise` as a condition, a `contextReadOnly` template over a caller's own `EvalContext`, a store in the other case mode, the bound on candidate ends as an option | The register, one entry, [E12](../backlog.md#e12) |
| A bound on evaluation time and memory (R-finding 9); running outside an Angular build | The register, opened by the `eval-rules` plan's step 1 as [A62](../backlog.md#a62) and [A63](../backlog.md#a63) |

### 3.8 What Phase 18 needs from 0.1.0's shapes

A later phase adds; it cannot change what this one published. Each row is checked at step 1's
gate, and again in step 6 before the version is set.

| Later need | What 0.1.0 must already be | Where |
| :--- | :--- | :--- |
| Phase 18: one `EvalSignal<string>` per template, recomputed when a value a macro read changes (Q13, Q26) | A synchronous render that reads a caller's `EvalContext` through, so a signal context's reads are the render's reads and an untaken branch reads nothing. Since § 8 q1 that is a template compiled with `contextReadOnly: false`, which Phase 18 does: its signal context refuses writes itself. The case check reads an `EvalContext`'s store and its own options (Revision 9), measured on the built bundles in 17-5b (the pack `m17-5b`'s `signals-measure.log`): `createSignalContext({ count: signal(2) })` is over `{}` with options `{}`, and a case-sensitive template accepts it and prints `2/` for `{{ count }}/{{ COUNT }}`; with `{ caseInsensitive: true }` it is over `{}` with its own options case-insensitive, and a case-sensitive template refuses it by its options, a case-insensitive one by its store; with `{ caseInsensitive: 'yes' }`, which its lookup reads truthy, it is refused under both. So a case-sensitive signal context is accepted, and Phase 18 over a case-insensitive form needs an `eval-template` minor that lifts that refusal first ([SR51](../standing-rules.md#sr51)) | Finding 16, § 3.5 step 2 |
| Phase 18: the template is parsed once | A compiled template that holds what `compile` returned, and a render that never calls `parse` | Step 5's parse-count row |
| Phase 18: `eval-forms`' policy passed through | A type of the same shape (Q36) | § 5 |
| Phase 18: a write to a signal context is never contained by a policy, as in `eval-forms` | A function policy whose throw leaves `renderTemplate`: Phase 18's function rethrows a `SignalContextWriteError` | Finding 13, § 3.5 step 8 |
| Phase 18: one context for many renders | The unwind after each macro | Finding 15 |
| A later minor: an async render | A `Promise` refused today as a value macro's value and as a condition, so no value macro's whole value prints as `[object Promise]`; one inside a value, `{{ [p] }}` or `{{ '' + p }}`, still prints it (step 5's review, M-3, measured) | Reading 6, § 8 q7 |
| A later minor: a new tag, such as a loop or an include | An unknown tag refused today | § 3.4 |
| A later minor: a new kind of problem | A `code` list documented as open | Reading 10 |
| A later minor: a new option | An unknown option refused today, at both functions | Reading 5 |
| A later minor: lifting a refusal of § 8 | Each is a refusal today, so lifting it is additive | § 8 |

## 4. Work breakdown

One step per session and per commit ([SR2](../standing-rules.md#sr2),
[SR34](../standing-rules.md#sr34)); the gate after each ([SR8](../standing-rules.md#sr8)); the
`code-reviewer` before each commit from step 2 on ([SR33](../standing-rules.md#sr33)), but for
the files under `apps/demo` in step 7, which run the demo's process,
[SR49](../standing-rules.md#sr49). Behaviour is written test-first
([SR13](../standing-rules.md#sr13)), and every new check gets a probe, applied alone and read case
by case ([SR15](../standing-rules.md#sr15), [SR16](../standing-rules.md#sr16)). The four
libraries' test counts do not move in any step, and `demo`'s moves in step 7 only
([SR10](../standing-rules.md#sr10)); step 1 read the baseline from the gate.

No step times anything. No `eval-core` source changes, so its performance gate is not this
plan's; its specs change in step 2, `src/export-list.spec.ts`, and in step 4, two comments of
`src/public-api.spec.ts`. What a template costs to compile is asserted as a count of parses, which
does not move between runs (§ 1.3).

The `step` skill reads a plan's state from this table and from the last step with a recorded
**Outcome**: each step's section ends with that bullet, written in the step's own commit. Every
step's list also holds this document and the skill, whose recorded counts move with the gate's.
`eval-template`'s count starts at step 2 and is recorded in each Outcome.

| Step | Subject | Files | Ships in |
| :--- | :--- | :--- | :--- |
| 1 | This plan, its records, and the measurements | `docs/eval-template/plan.md`, `docs/eval-template/design-session.md`, `docs/README.md`, `ROADMAP.md`, `CLAUDE.md`, the skill, `docs/backlog.md`, `docs/backlog-history.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | No package |
| 2 | The project, empty and green | `modules/eval-template/` (new), `tsconfig.base.json`, `eslint.config.mjs`, `tools/release-tags.mjs`, `.claude/agents/code-reviewer.md`, `CLAUDE.md`, the root `README.md` and `CHANGELOG.md`, `tools/published-links.txt`; added by Revision 3: the four libraries' `src/export-list.spec.ts`, `CONTRIBUTING.md`, `docs/README.md`, `ROADMAP.md`, `docs/backlog-in-flight.md`, `docs/release-history.md`; added by Revision 4: `docs/standing-rules.md` | No package: `eval-template` is at 0.0.0 and unpublished until step 8 |
| 3 | One expression, and where a macro ends | `whole-expression.ts`, `macro-end.ts`, their specs, `macro-end.cost.spec.ts`, `package.json` and the README's `## Install` if a peer is first imported; added by Revision 5: `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | `eval-template` 0.1.0, as internals |
| 4 | `compileTemplate` | `template-options.ts`, `scan.ts`, `compile-template.ts`, `template.ts` (the types), their specs, the barrel and its two specs, `package.json`, `README.md`, `CHANGELOG.md`; `modules/eval-core/src/public-api.spec.ts`; added by Revision 7: `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`, `docs/release-history.md`, the skill's line on the `eval-core` spec, and the README's export section and `## Problem codes` | `eval-template` 0.1.0 |
| 5 | `renderTemplate` | `render-template.ts`, `template-context.ts`, `escape.ts`, their specs, `render-template.parse-count.spec.ts`, the barrel and its specs, `CHANGELOG.md` | `eval-template` 0.1.0 |
| 6 | The README | `modules/eval-template/README.md`, `readme-examples.spec.ts`, `CHANGELOG.md`, `tools/published-links.txt`; 17-6d's progress sweep: `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | `eval-template` 0.1.0 |
| — | [A74](../backlog-retired.md#a74) fix — 17-6e | `modules/eval-template/README.md`'s `## Limits`, `readme-examples.spec.ts`, this plan, `docs/backlog.md`, `docs/backlog-retired.md`, `docs/backlog-history.md`, `docs/backlog-in-flight.md` | `eval-template` 0.1.0 |
| 7 | The demo pages | Under `apps/demo/src/app/`: `features/template/` (new, three examples and their specs), `use-cases/` (one example and its spec), `registry.ts`, `app.ts`, `app.spec.ts`, `footer.ts`, `footer.spec.ts`; `apps/demo/project.json`; the root `eslint.config.mjs`; 17-7b's Outcome and progress sweep: this plan, `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` | No package: the demo ships in none |
| 8 | The release commit | `modules/eval-template/package.json`, `CHANGELOG.md` and `README.md` (the demo link in place of the "not published" paragraph, and `## Install`'s first sentence), `SECURITY.md`, `CONTRIBUTING.md`, `tools/published-links.txt` (checked, no line), the root `README.md` and `CHANGELOG.md`, `docs/release-history.md`, `CLAUDE.md`; `docs/backlog.md` (read, no line), `docs/backlog-history.md` (the *Unreleased* row), this plan, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md`; added by Revision 4: `docs/standing-rules.md` | The release, `eval-template` 0.1.0 |
| 9 | The post-publish record | `docs/backlog.md` (the Publication status row and its preamble), `docs/backlog-history.md`, `docs/release-history.md`, `ROADMAP.md`, `CLAUDE.md`, `docs/README.md`, `CONTRIBUTING.md`; this plan and `docs/backlog-in-flight.md` | No package |
| 10 | The retrospect | This document's § 9 and § 10, `docs/standing-rules.md` if a rule is promoted, `CLAUDE.md`, the skill, `ROADMAP.md`, `docs/README.md`, `docs/release-history.md`, `docs/backlog-in-flight.md`; 17-10a: this document's status line, and `docs/backlog.md`, the statuses of the backlog batch chosen at the phase boundary | No package |

File names under `src/lib/` are proposals until the step that writes them.

### Step 1 — This plan, its records, and the measurements

**Files**: `docs/eval-template/plan.md`, `docs/eval-template/design-session.md`, `docs/README.md`,
`ROADMAP.md`, `CLAUDE.md`, `.claude/skills/step/SKILL.md`, `docs/backlog.md`,
`docs/backlog-history.md`, `docs/backlog-in-flight.md`, `docs/release-history.md`. The last
three were added by this step ([SR4](../standing-rules.md#sr4)): an entry opened moves the first's
*Unreleased* row, the second says which plan is active, and the third lists this plan as not
started.

- § 8 is decided, and Revision 2 wrote the decisions into § 2 to § 5. Read them back to the
  maintainer at the confirmation gate, and correct here any that Revision 2 wrote wrongly
  ([SR4](../standing-rules.md#sr4)).
- Check the prototype's hashes, run its scripts on the bundle the gate builds, T5 among them, and
  write any row that differs into § 1.3.
- Read § 2's decisions once more against the rows: a decision a row now contradicts goes back to
  the maintainer, and is not adjusted in place.
- Record, in `design-session.md`, that the plan's seven questions are answered, if Revision 2's
  record of it needs correcting.
- Open the register entries § 3.7 names.
- Write the demo step, step 7, by
  [`demo/plan.md` § 9](../demo/plan.md#9-contract-after-this-lands) (added by this step). § 9 asks
  for the library's source to be measured compiling in the demo at the phase's step 1; there is no
  source yet, so step 2 measures it.
- Point `CLAUDE.md` and the `step` skill at this plan as the active one.
- Record the gate's baseline counts.

**Exit criteria**: § 2's seven decisions are read back and stand, or are corrected in the
maintainer's words; `sha256sum -c` is clean over the 12 lines, and every row of § 1.3 has been run
on the gate's bundle; doc-links is green; the gate is green with the existing projects' counts
unchanged.

**The wrong implementation** ([SR20](../standing-rules.md#sr20)): a decision taken as read
because Revision 2 wrote it down, when its wording is this plan's and not the maintainer's; and a
row copied from this revision without running its script on the gate's bundle. Each result file's
second line names the bundle it ran on.

- **Outcome** (2026-12-01, Revision 3). The prototype's 12 hashes are clean before and after the
  runs, and every row of § 1.3 ran again on the gate's bundle, `eval-core` 0.16.2,
  `e37e53f3…dee76b252`, built at 441c13b (§ 1.3, "Step 1's run"): T3, T4 and T5 unchanged, three
  T1 offsets of acorn's stack message moved, and two T2 rows moved by the time cap. No row
  contradicts a decision of § 2, and no finding changed. The maintainer confirmed q1 to q7 as § 2
  words them. A64's routes ran through the prototype's render (`results/a64-template.txt`): the
  table's built-in was refused, directly and handed to `forEach` or `filter`, and four built-ins
  outside the table wrote the caller's object, so § 3.5 and a line under § 2 now say where the
  policy is asked, step 5 gains four contrast rows, and A64 records the run. The register gains [E11](../backlog.md#e11), the parts of the template design that no
  phase has, and [E12](../backlog.md#e12), what 0.1.0 refuses and a later minor can admit; each is
  not scheduled ([SR48](../standing-rules.md#sr48)), and the live entries go from 33 to 35. At this
  phase boundary the backlog batch is [A70](../backlog-retired.md#a70), chosen at Phase 12's
  boundary for
  `eval-rules`' next release. The demo step is step 7, and the README and the release commit are
  steps 6 and 8. `design-session.md`'s § 6 rows 8 and 9 and its last sentence say where the order
  and the register entries went; its record of the seven answers needed no correction.
  `CLAUDE.md`, the skill, `docs/README.md`, `ROADMAP.md` and `docs/release-history.md` name this
  plan active, step 1 done and step 2 next. The plan corrections are Revision 3's. The gate on the
  final tree: `eval-core` 3566, `eval-signals` 478, `eval-forms` 394, `eval-rules` 618 and `demo`
  27, unchanged; doc-links 457 files, 3553 links, 0 dangling; release-tags 58 rows, 68
  tags, all annotated, 0 failing. Ships in no package.

### Step 2 — The project, empty and green

**Files**: `modules/eval-template/` (`package.json`, `project.json`, `ng-package.json`,
`eslint.config.mjs`, `jest.config.ts`, the four `tsconfig` files, `README.md`, `CHANGELOG.md`,
`LICENSE`, `src/index.ts`, `src/public-api.ts`, `src/test-setup.ts`, `src/export-list.spec.ts`,
`src/public-api.spec.ts`), `tsconfig.base.json`, `eslint.config.mjs`, `tools/release-tags.mjs`,
`.claude/agents/code-reviewer.md`, `CLAUDE.md`, the root `README.md` and `CHANGELOG.md`, and
`tools/published-links.txt` if the README prints a link into the repository. Added by Revision 3,
from what the `eval-rules` plan's step 2 changed (3a5e544): the four libraries'
`src/export-list.spec.ts`, each of which gains the new path, `CONTRIBUTING.md`, `docs/README.md`,
`ROADMAP.md`, `docs/backlog-in-flight.md`, `docs/release-history.md` and the skill. Added by
Revision 4: `docs/standing-rules.md`, its opening line alone, which counted "all four libraries";
no rule's text changes.

The package is at version `0.0.0` and exports one constant, so the barrel specs have something to
pin. Nothing is published. The README is a stub that passes the two README gates the barrel specs
bring: `## Install` quotes each peer with the manifest's range, and the one export is named in a
code span.

**Exit criteria**
- The gate runs one more library project than step 1's baseline, and `eval-template`'s build
  emits a `.d.ts`.
- An import of `@zvenigora/ng-eval-signals` in `modules/eval-template/src` fails lint. *Probe*:
  add one, see `@nx/enforce-module-boundaries` go red, remove it.
- `export-list.spec.ts` fails on an export it does not list. *Probe*: add an unlisted export.
- `release-tags.mjs` knows the package. *Probe*: a scratch Publication row for `eval-template`
  with no tag fails it with the missing-tag message, not with "is not a package this workspace
  publishes", which the same row gives before the map changes
  ([SR18](../standing-rules.md#sr18)). The row is not committed.
- The manifest declares no `@angular/core` peer, as § 3.6 says: the `eval-rules` plan's step 2
  measured that lint refuses one the source does not import (3a5e544). The `acorn-walk` peer is
  declared in the step that first imports it.
- The demo builds the barrel through the alias: an import of the placeholder in the demo, built
  from a deleted `.angular` ([SR50](../standing-rules.md#sr50)), is green, and the same import
  misspelled is red, as 3a5e544 did. The import is not committed; step 7 imports the library.

**The wrong implementation**: a project the gate does not run. `nx run-many` skips a project with
no matching target silently, so the criterion counts projects in the gate's output, not its
colour.

- **Outcome** (2026-12-01, Revision 4). `modules/eval-template` is project `eval-template`, tag
  `scope:template`, which the root lint lets depend on `scope:core` alone, with the path
  `@zvenigora/ng-eval-template` in `tsconfig.base.json`. The package is at 0.0.0 with the
  `eval-core` peer alone, `>=0.16.2 <0.17.0`, and exports `TEMPLATE_PLACEHOLDER`, typed through a
  type-only import of `ParserOptions` as the `eval-rules` plan's step 2 typed its own, so that the
  source reads the peer it declares; step 4's first export replaces it. Its `tsconfig.json` is
  `eval-signals`' committed file, identical; its other configuration files are `eval-rules`' with
  the name changed, but for `tsconfig.spec.json`'s `moduleResolution`, `bundler` as in
  `eval-forms`': under `eval-rules`' `node10`,
  `tsc -p modules/eval-template/tsconfig.spec.json --noEmit` reported
  [F35](../backlog-retired.md#f35)'s
  `TS2353` at `src/test-setup.ts`, and under `bundler` it reports nothing. The build emits
  `types/zvenigora-ng-eval-template.d.ts`, which exports the
  placeholder alone. The probes, each alone and reverted (the pack `m17-2a`): P1, a scratch
  Publication status row for `eval-template` with no tag, gave "is not a package this workspace
  publishes" before the map changed and "is published, and there is no tag eval-template@0.1.0"
  after; P2, an import of `@zvenigora/ng-eval-signals` in `src/public-api.ts`, failed lint with
  `@nx/enforce-module-boundaries`, and with `@nx/dependency-checks`, which read the same import
  against the manifest; P3, an unlisted export, turned 4 of 35 cases red, the reader's value-export
  case and F10's documented-or-allowlisted case, each in both spec files; P4, `eval-rules`'
  export-list spec run with the path in `tsconfig.base.json` and not yet in its list, turned its
  tsconfig-agreement case red, 1 of 16; P5, the demo built from a deleted `.angular`
  ([SR50](../standing-rules.md#sr50)) with an import of the placeholder through the alias, was
  green, and red with the name misspelled (`TS2724`), the import not committed. Fifteen case
  mutations, P6a to P6o, turned each of the 19 distinct new cases red at least once. One prediction
  missed: P6a, a reader that keeps value exports only, also turned the F11 cross-package case red,
  since `eval-core`'s barrel re-exports `EvalService` by name, an alias symbol with no `Value` flag.
  The step opened and fixed no register entry. The `code-reviewer`'s Critical was this Outcome, not
  yet written; its W3, N1 and N2, on the new section of `.claude/agents/code-reviewer.md`, are
  folded in; its W1, `CONTRIBUTING.md`'s "the demo may depend on the first three", false since
  `eval-rules`' demo step, now reads "the first four", and its W4, F35's `TS2353` in the new
  `src/test-setup.ts`, is the spec configuration above. Minors, recorded and not fixed:
  `docs/README.md`'s "all three libraries" for the standing rules, kept by the prompt as the
  maintainer's call; `CLAUDE.md`'s "The two downstream libraries", false since `eval-rules`;
  `modules/eval-core/src/public-api.spec.ts`' "the five entry points", false since `eval-rules`'
  step 2 and on step 4's list; and the count sites at "four" that go false at step 8. The gate on
  the final tree runs seven projects: `eval-core` 3566, `eval-signals` 478, `eval-forms` 394,
  `eval-rules` 618 and `demo` 27, unchanged, and `eval-template` 35; doc-links 465 files, 3572
  links, 0 dangling; release-tags 58 rows, 68 tags, all annotated, 0 failing. Ships in no package.

### Step 3 — One expression, and where a macro ends

**Files**: `src/lib/whole-expression.ts`, `src/lib/macro-end.ts`, their specs,
`src/lib/macro-end.cost.spec.ts`. Nothing is exported. Added by Revision 5: the lines of
`CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and
`docs/release-history.md` that say which step is next. No peer is first imported, so
`package.json` and the README's `## Install` are not on the list.

Finding 2's parse and § 3.3's search, as two internal functions, with the rule implemented as
written kept in the spec file as the oracle.

**Exit criteria**
- T1b's 28 texts, in both parser modes, each give the result its row has: the node type, the
  commas' offsets and the comments' offsets, or the problem with its offset. T5a's six texts each
  give their comments' kinds and spans.
  *Probe*: drop the "closes at the last token" check, and `a) + (b` goes green as an expression;
  drop the newline, and `a // c` is a problem; parse the text bare, and `{a: 1}.a` is a problem.
- **The differential rows**: for T1's 53 texts inside the rule, which are Revision 1's 52 and
  `{{ a /* }} */ }}`, now inside it by § 8 q3, and for T5b's 11, in both parser modes, the search
  and the oracle give the same end and the same node type, or both a problem. *Probe*: each
  source of candidates is removed alone, and the step records which rows went red; a source whose
  removal turns nothing red gets a row or goes ([SR21](../standing-rules.md#sr21)). Seen in the
  prototype, and so predicted: without the first text after the last delivered token,
  `<!-- a-- -->` and `[= a == b =]` differ from the oracle; with that text taken past whitespace
  and not past comments, five of T5b's texts differ (T5b's second arm); without the first-`end`
  attempt these rows stay green and the cost rows below go red, which is what that attempt is
  for.
- T1's seven rows outside the rule are contrast rows: the oracle gives an end and the search does
  not, or a later one ([SR44](../standing-rules.md#sr44)). They are what § 8 q2 and q3 refuse, and
  step 4's rows are the refusals. T1 has their values from the prototype's search, which differs
  from § 3.3's in one source of candidates, so each value is a prediction until its row runs
  ([SR22](../standing-rules.md#sr22)).
- **The cost rows**, by count of calls of `eval-core`'s `parse`, counted with the delegating
  barrel mock of `eval-forms`' `rules.invocation-count.spec.ts`, in a spec file of its own
  (R-finding 24): one parse for `{{ a }}`; at most 100 confirmations and one guided parse per
  window for T2's H1, H4 and H5 at n = 1,000; H5 gives the too-many-ends problem. *Probe*: replace
  the search with the oracle, and H1's count is 1,999.
- A `RangeError` from the parse is a problem, not a throw: a parse mocked to throw one. T2's
  4,000-term chain returns, problem or whole, whatever the host's stack. Revisions 5 and 6: this
  line named the chain as the `RangeError`'s instance, and then as a problem under its own `end`
  `+`.

**The wrong implementation**: a search tested only on texts whose first `end` is the right one,
which the oracle and a first-occurrence scan both pass. The differential rows therefore include
every T1 text whose first `end` sits in a string, a template, a regular expression or a nested
bracket, and the probe that removes the guided parse must turn them red.

- **Outcome** (2026-12-02, Revisions 5 and 6). Two internal modules, which no barrel exports:
  `src/lib/whole-expression.ts`, finding 2's parse, as `wholeExpression` and `parseInParens`, the
  one call of `eval-core`'s `parse` that both modules make; and `src/lib/macro-end.ts`, § 3.3's
  search, as `findMacroEnd`, with `MAX_CANDIDATE_ENDS` at 100. The source imports `parse` and
  `extractExpression` from `eval-core`, the peer it declares, and nothing from `acorn` or
  `acorn-walk`: a token is typed by the `onToken` callback's own parameter, so `package.json` and
  the README's `## Install` do not change. Four readings the plan left to the code: every offset
  `findMacroEnd` returns is the template's, its commas and comments included; a text is empty when
  the parse stops at the wrapper's `)` and no token it delivered starts inside the text, since acorn
  reads `(\n)` as `()` and consumes the `)`, so a comment and nothing else is empty (Q32); each end
  is confirmed once across windows, and the first `end` is one of the 100; and the first text after
  the last token is read inside the window, since where the window cuts the text the parse ran out
  of it rather than stopped (H4 at n = 100, where reading past the edge made a third
  confirmation). A `SyntaxError`, acorn's stack message among them, and a `RangeError` are a
  problem, and any other throw leaves `wholeExpression` as it was thrown.

  Measured against predicted, on the workspace `eval-core` under Jest: T1b's 28 texts and T5a's
  six, in both parser modes, give the prototype's rows. The differential rows, T1's 53 texts inside
  the rule and T5b's 11, in both modes, give the oracle's end and node type, or its problem, and the
  prototype's N value. T1's seven contrast rows give what the prototype's search predicted: the
  oracle ends `{{ 'x}' + max}` at 12 and `{{ '.}' + 1.}` at 11, in both modes, and
  `{{ ':1}' + Q1:1}` at 13 in the colon parser, where the search gives the first `end`'s syntax
  problem at 3; and the oracle ends `{{ '}}' // c }} \n }}` at 13 and the
  search at 18, in both modes. The cost rows, by calls of `parse`: one for `{{ a }}`; for H1, one
  confirmation and four windows; for H5, 100 confirmations, two windows and the too-many-ends
  problem, as the prototype's search made; for H4 at n = 1,000, five windows and one confirmation.
  Three predictions missed. H4 at n = 1,000 was predicted to compile in two confirmations: under
  Jest, which transforms `acorn.mjs`, acorn's stack message stops the first `end`'s parse, at offset
  1261, and the last window's, so the row asserts the five windows and at most two confirmations,
  and H4 at n = 100, a row added, compiles in two. T2's 4,000-term chain was to raise a
  `RangeError` from the parse (finding 8): on this host its parse raises none, as probe 51 shows,
  the conversion removed and the chain's rows green. T2's N row printed `too-deep`, which the
  prototype gives for a `RangeError` from the parse, the tree walk or `compile` alike, so the
  pinned result cannot say which; the criterion is corrected (Revisions 5 and 6). And without the first text after the last token,
  `<!-- a-- -->` and `[= a == b =]` were predicted to differ from the oracle: they do not, since in
  each the first `end` closes a whole expression and no window is parsed.

  Probes, each alone on the whole `eval-template` suite and reverted by `git checkout -- <file>`,
  36 in all (the pack `m17-3a`). The named ones: without the check that the wrapper closes at the
  last token, `a) + (b` is an expression (4 cases red); without the newline, `a // c` is a problem
  (26); parsed bare, `{a: 1}.a` is a problem (122); the oracle as the search makes H1's count 1,999
  (15). The sources of candidates, each removed alone: the tokens at the wrapper's depth turned 5
  texts red in both modes, `$( (a) )`, `$( f(x) )`, `(( f(g(x)) ))`, `<% a /* %> */ %>` and
  `{{ x ? 1 + 2 : 3 +`, and 4 cost rows; the first text after the last token, 17 texts in both
  modes and the two line-comment contrast rows; that text taken past whitespace and not past
  comments, T5b's five texts in both modes, as predicted, and the same two contrast rows; the
  first-`end` attempt, no differential row and three cost rows, as predicted; and the guided parse
  altogether, 22 texts in both modes: every text whose first `end` is not its end, which sits in a
  string, a template, a regular expression, a bracket or a block comment in each but
  `{{ x ? 1 + 2 : 3 +`. A text in both T1 and T5b, `{{ a /* }} */ }}`, counts once here and is
  two rows in each mode. Each of the 224 new cases of that round is red under at least
  one probe: the four 5,000-parenthesis rows were red under none of the first 35, and probe 36,
  acorn's stack message let through as a throw, is theirs.

  Step 3's review (Revision 6): the `code-reviewer` ran once ([SR33](../standing-rules.md#sr33)),
  and found one Critical, two Important and two Minors, all fixed in this commit, with no second
  review. C1: an `end` that the guided parse reads as a comment's start was no candidate. Run
  through the module in both modes (probe 37), the review's five texts gave a problem, or a later
  end, where the oracle gives the rule's end. The fix reads the parse's tokens and comments as one
  stream in position order. A comment that starts at the wrapper's depth with `end` is a candidate,
  and the walk past the comments after the last token tests `end` at each comment's start before it
  steps over the comment. An unclosed `/*` is no reported comment, since acorn raises first, so its
  q stays the first text after the last token. I1: that walk found each comment by a search of the
  whole list, quadratic in their number; it now holds a cursor, since acorn reports comments in
  order. I2: the chain row under the `end` `+` stopped at the 100 confirmations within two windows,
  so it was a second too-many-ends row. It is gone, and `wholeExpression` over the 4,000-term chain
  is a row that asserts only that it returns. M1: the four 5,000-parenthesis rows assert the code,
  `syntax` for acorn's stack message or `too-deep` for a `RangeError`. M2: this Outcome no longer
  names a message for the contrast rows, which assert none.

  The new rows, in both modes: the review's five texts, each against the oracle and the rule's end
  from probe 37; and a table of 100 texts: ten `end`s (`//`, `/*`, `<!--`, `<!`, `-->`, `--`, `-`,
  `/`, `<` and `*/`), each after five bodies, after a space and after a newline, each followed by
  ` + b ` and the `end` again. None is left out, since the options refuse none of the ten beside
  `{{`. Each row gives the oracle's end and node type, or a problem where the oracle gives one.

  Probes 38 to 51, each alone, as before:
  - P38, the rows before the fix: 20 red, the five texts and 5 of the table's 100 in each mode
    (`//` and `<!--` after a space and after a newline, and `-->` after a newline).
  - P39, the comment source removed from the fixed code: the same 20. P41, its part in the token
    stream alone: the review's fifth text, in both modes, the one with tokens after its comment.
    P42, its part in the walk alone: the other 18.
  - P40, the walk's cursor replaced by a search per step: no row red. The review's I1 text,
    `"{{ '}}' " + '/**/ '.repeat(n) + '@ }}'` at 400 KB, took 23,070 ms with the search and 133 ms
    with the cursor: one run each under Jest, not [SR28](../standing-rules.md#sr28) timings, and
    not published.
  - P43, the guided parse removed: 108 red. P44, the first-`end` path returning the end of `end`:
    218.
  - P45, acorn's stack message given the code `empty`: the four 5,000-parenthesis rows.
  - P46, a parse that throws a `RangeError` past 15,000 characters, as a smaller stack would: none
    red. P47, that with the `RangeError` let through: the chain's two rows and the mocked row. P51,
    the `RangeError` let through alone: the mocked row only.
  - The walk was rewritten, so probes 19, 20 and 35 ran again on it
    ([SR26](../standing-rules.md#sr26)) as P48 to P50. Each red set is the old one's, plus new
    rows.

  Each of the 434 new cases in `src/lib` is red under at least one probe.

  Three predictions missed in this round:
  - P43 was predicted to turn 20 table rows red in each mode, every text whose first `end` sits in
    the string. It turned 22: the two `*/` texts after `a /* c */`, whose first `*/` closes the
    body's comment, also need the guided parse.
  - P48 and P50 were predicted at 42 and 58, and turned 44 and 60. The extra rows are
    `{{ '--' + a\n-- + b --` in both modes: after a newline `--` cannot be postfix, the parse fails
    on it without delivering it, and only the first text after the last token finds it.

  `tsc --noEmit` over the package's lib and spec configurations prints
  [F32](../backlog-retired.md#f32)'s
  26 `TS1205`, in `eval-core`'s barrels, and nothing in this package, and over the spec
  configuration on the final tree the same. It is met now that the source imports values from
  `eval-core`, the gate does not see it ([SR9](../standing-rules.md#sr9)), and F32 records the
  class. The step opened and fixed no register entry. The built
  `types/zvenigora-ng-eval-template.d.ts` still exports `TEMPLATE_PLACEHOLDER` alone. The
  review's findings and what was done with each are the Revision 6 paragraphs above; none is left
  open. The gate on the final tree runs seven projects: `eval-core` 3566, `eval-signals` 478,
  `eval-forms` 394, `eval-rules` 618 and `demo` 27, unchanged, and `eval-template` 469, up 434 from
  35; doc-links 470 files, 3580 links, 0 dangling; release-tags 58 rows, 68 tags, all
  annotated, 0 failing. Ships in no package: nothing reaches the barrel, and `eval-template` is
  unpublished.

### Step 4 — `compileTemplate`

**Files**: `src/lib/template-options.ts`, `src/lib/scan.ts`, `src/lib/compile-template.ts`,
`src/lib/template.ts`, their specs, `src/public-api.ts`, the two barrel specs, `package.json` and
the README's `## Install` (the `acorn-walk` peer), `CHANGELOG.md` (an `[Unreleased]` line,
[SR11](../standing-rules.md#sr11)). Added by Revision 3:
`modules/eval-core/src/public-api.spec.ts`, which the `eval-rules` plan's step 3 changed (d42d2cf)
when a new package's type met `SECURITY.md`'s member reader. Added by Revision 7: the lines that
say which step is next, in `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`,
`docs/backlog-in-flight.md` and `docs/release-history.md`; `CLAUDE.md`'s line on what the package
exports; `.claude/skills/step/SKILL.md`'s line on `modules/eval-core/src/public-api.spec.ts`; and the
README's export section and `## Problem codes`.

§ 3.2's scan and § 3.4's problems, and the compiled tree: text, value macros, `#if` with its
branches, `#switch` with its cases. Each expression is compiled once, with `eval-core`'s
`compile`.

**Exit criteria**
- T3's 65 templates each compile or give the problems their rows have, by `code` and `offset`,
  with three changes from the prototype. Two are finding 18's: `{{#if}}x{{/if}}` gives one
  problem, and `{{ Q1:1 + 1 }}` with the option off gives a message that names `colonIdentifiers`.
  The third is § 8 q3's: `{{ a /* note */ }}` compiles and prints `a`'s value, while
  `{{ a // note\n }}` keeps its problem, whose message now says a line comment.
- Every problem row asserts its `code`, its `offset` and its message
  ([SR18](../standing-rules.md#sr18)), and beside each is the nearest valid template, which
  compiles.
- Each refusal of § 3.4 has a row, and each option a leg: both delimiters set, `colonIdentifiers`
  on and off, each nesting option on and off ([SR19](../standing-rules.md#sr19)).
  `caseInsensitive` and `contextReadOnly` change nothing at compile time, and a row says so for
  each: `{{#IF a}}` is an unknown tag under the first (Q39), and `{{ x = 5 }}` compiles under
  either value of the second, since a write is refused at render (§ 3.5).
- What `compileTemplate` throws for: an unknown option, `onError` among them, since that is
  `renderTemplate`'s; each refused delimiter, as `start` and as `end`, with the message naming
  the option, `${` among the rows (§ 8 q2); and for each of `stopOnErrorCount` and
  `maxNestedLevel`, `0`, a negative number, `1.5` and a string, with `101` for `maxNestedLevel`.
- § 8 q5's three bounds each have a row at the bound and one past it: `stopOnErrorCount` at its
  default and at a value the row sets, each with the one further problem that says the rest was
  not checked; candidate ends at 100; `maxNestedLevel` at its default of 2 and at a value the row
  sets, with `nestedBlocks` on. A row with `nestedBlocks` off shows the nested block is the
  `nestedBlocks` problem there, whatever `maxNestedLevel` says.
- The public types compile through the barrel: `public-api.spec.ts` imports each
  ([SR9](../standing-rules.md#sr9)).

**The wrong implementation**: a scan that stops at the first problem, which passes every
one-problem row. The row `{{ a + }} {{#IF}} {{/if}} {{ b` has four, and asserts all four in
order. And a scan that reads a tag name before skipping whitespace, which passes every row
written without spaces: `{{ #if a }}yes{{ /if }}` is a row. And a line-comment check that looks
for `//` in the text instead of asking the parser, which passes both comment rows above:
`{{ 'http://x' }}` and `{{ a /* // */ }}` are rows, and both compile.

- **Outcome** (2026-12-02, Revision 7). The barrel exports `compileTemplate` and four types,
  `CompileTemplateOptions`, `CompileTemplateResult`, `CompiledTemplate` and `TemplateProblem`, and
  no longer `TEMPLATE_PLACEHOLDER`. `src/lib/template.ts` holds the types and the 21 codes, as
  `TEMPLATE_PROBLEM_CODES`, which the barrel does not export, nor their type,
  `TemplateProblemCode`; a `TemplateProblem`'s `code` is typed `string`, since the list is open.
  `template-options.ts` reads the options as `compileRule` reads its own, and throws for each
  refusal of § 3.4. `scan.ts` is § 3.2's scan, which gives the text, each tag with its expressions
  compiled once, a `#case`'s values apart at its top-level commas, and each problem a tag holds,
  with `acorn-walk`'s `fullAncestor` for what a macro may not hold. `compile-template.ts` builds
  the blocks and their problems, and returns a frozen handle whose tree a `WeakMap` holds, read
  through an accessor the barrel does not export. The package gains the peer
  `"acorn-walk": "^8.3.0"`, which `## Install` quotes.

  Measured against predicted. T3's 65 templates are rows, each with its codes and offsets: 63 give
  what the prototype gave, under the mapping below, and two are the predicted changes:
  `{{#if}}x{{/if}}` gives one problem, `empty-expression` at 5, where the prototype also gave its
  close as stray (finding 18), and `{{ a /* note */ }}` compiles (§ 8 q3). The third change is in
  messages: `{{ Q1:1 + 1 }}` with the option off names `colonIdentifiers`, and
  `{{ a // note\n }}` says a line comment. Two messages differ from the prototype's and were not
  predicted. `{{ (() => { let y = 1; return y })() }}` gives `unsupported-statement`, naming
  `ReturnStatement` with `eval-core`'s message, where the prototype named the
  `VariableDeclaration`; and `{{ list.map(i => { i }) }}` names the `BlockStatement`, the first
  statement by position, where the prototype named the `ExpressionStatement`. The mapping,
  prototype to published, once: `syntax` and `too-deep` to `parse-error`; `empty` to
  `empty-expression`; `unclosed` to `unclosed-tag`; `comment` to `line-comment`; `not-allowed` to
  `statement-not-allowed`, `unsupported-statement` or `async-expression`; `stray` to `stray-tag`;
  `order` to `branch-order`; the other nine unchanged. `nested-level` and `too-many-problems` are
  § 8 q5's, and the prototype had neither. Step 3's internal codes map the same way.

  The gate's readings, each recorded: (1) a macro has one statement problem, `unsupported-statement`
  when `findUnsupportedStatement` finds one and `statement-not-allowed` otherwise, with a row for
  each arm and P15 for the order; (2) the cascades are T3's; (3) the offsets are T3's, and the
  README's clauses are written from the rows. Reading 3's list put `comma` and `line-comment` at
  the expression's start; the rows put them where the comma or the comment starts, and the README
  says so. (4) The colon hint says what to do if the name is a colon-joined one; (5) `ROADMAP.md`'s
  Phase 17 row; (6) the skill was left, and the review's M3 changed its line (below). Readings of
  this step's own: a tag never
  closed is no tag, so an opener without its `end` does not open; an expression starts after the
  whitespace that follows `start` or the tag's name; a macro whose first character after `start`
  and whitespace is `/` is a close tag, so `{{ /* c */ a }}` is the unknown tag `/` (reading 9, a
  row); text before a `#switch`'s first case is reported once between two tags; and a block there
  is `switch-text` alone.

  The rows: `eval-template` 469 to 789, up 320, of which the review round added 32.
  `compile-template.spec.ts` 216, `compile-template.stack.spec.ts` 7, `scan.spec.ts` 11 and
  `template-options.spec.ts` 84, all new;
  `public-api.spec.ts` 19 to 21, the barrel's types and the Problem codes case, with its floor
  case reading `compileTemplate`; `export-list.spec.ts` edited as d42d2cf's, 16 cases as before.
  `modules/eval-core/src/public-api.spec.ts` changes two comments, and its 27 cases are green
  unchanged, so no member was renamed.

  The probes, P1 to P120, each applied alone on the whole `eval-template` suite, its patch and
  Jest report in the step's pack; P1 to P109 reverted by `git checkout`, P110 to P120 by
  `git apply -R` of their own patches, each file's hash then equal to its staged blob
  ([SR32](../standing-rules.md#sr32)). The three wrong implementations,
  P1 to P3: 21, 5 and 1 red. Each refusal of § 3.4 removed, P4 to P19 and P22 to P33: each turns
  its own rows red. A `RangeError` let through from the mocked walk and from the mocked `compile`,
  P20 and P21, and any `Error` taken as one, P90 and P91, red at the row's walk arm and its
  `compile` arm apart. The bounds, past and short: `stopOnErrorCount` P36 and P37, candidate ends
  P38 and P86, `maxNestedLevel` P34 and P35. Each option throw, P39 to P56 and P92 to P100, the
  accepting rows among them. Finding 18, the colon hint both ways, the unclosed opener, the text
  after a problem, the gap reported once, the `#case` split, the backslashes, the frozen handle and
  the copied options, P57 to P66. The accepting rows, each by a check that refuses too much, P67
  to P85, P101 to P104, P107 and P108. A code the list holds and no row gives, P87. The documents,
  P88, P89, P106 and P109, the last on the F10 case the README's type names rely on
  ([SR15](../standing-rules.md#sr15)); and the count row, P105. Each of the 288 new cases is red under at least one probe. P92 first turned no row
  red: the row on a key set to `undefined` set two keys, so it now sets all ten
  ([SR19](../standing-rules.md#sr19)), and P92, run again, turns it red. P71 changes two
  mechanisms, an `end` and a backslash in text, and P75 refuses `{` too, so every row with the
  default delimiters is in its red set; each is read for the rows it targets. From P20 on, no
  prediction was written before a run ([SR16](../standing-rules.md#sr16)), and the red sets were
  read case by case. P110 to P120 are the review round's, each predicted in writing before its run,
  and 10 of the 11 red sets were as predicted. P110 restores `??` for the five keys (5 red), P111
  reads a flag set to `null` as absent (5), P112 restores M1's old reset (1), P113 makes a tag that
  takes no expression and has no `end` an `unclosed-tag` (4), P114 lets `#default` read to the next
  `end` (1), P115 and P116 skip a shorthand key and a name in brackets (2 and 1), P117 checks a name
  after a `.` and a key with a colon too (6), P118 makes `/if` a close only before whitespace or an
  `end` (2), and P119 moves `unclosed-tag`'s offset (7). P120 makes a template with no problem a
  problem: 133 red, every one of the 78 nearest valid templates and none of the 78 problem rows. Its
  prediction left `public-api.spec.ts` green, and its case that compiles a template through the
  barrel went red. Each of the round's 32 new cases, and each of its new assertions in older cases,
  is red under at least one of them.

  During P27, the editor showed `TS18048` at `compile-template.ts`' text item, where `top.into`
  could be `undefined`; `tsc` over the lib configuration confirmed it, and Jest had passed
  ([SR9](../standing-rules.md#sr9)). The fix reads `into` once and narrows on it. It changes no
  behaviour, since only a `#switch` before its first case has no `into`, and the suite ran green
  on it before the probes went on. `tsc --noEmit` over the package's spec and lib configurations
  prints [F32](../backlog-retired.md#f32)'s 26 `TS1205` each, 18 in `eval-core`'s `classes/eval`
  barrel, 4 in `interfaces`, 2 in `classes/common` and 2 in `functions`, and nothing in this
  package. The built `types/zvenigora-ng-eval-template.d.ts` exports `compileTemplate` and the four
  types, and neither `TEMPLATE_PLACEHOLDER` nor `TemplateProblemCode`. The step opened and fixed
  no register entry.

  The review ran once, on the tree with this Outcome written, and found no Critical; there is no
  second review (agreement 1). Every counterexample it gave was measured, and each held. I1:
  `start`, `end`, `output`, `stopOnErrorCount` and `maxNestedLevel` read `null` as absent through
  `??`, so the README's and the CHANGELOG's throw sentences were false for `null`. Each now reads
  `value === undefined ? default : value` (P-1), and a `null` row for each of the ten keys, the
  five flags among them, asserts its `TypeError` and message. I2: four README sentences claimed
  more than the code does. `{{#else` and `{{/if` gave `tag-text` and `{{#each` `unknown-tag`,
  against `unclosed-tag`'s "a tag's `start`"; `{{ /if/.test(s) }}` gave `tag-text` at 6, against
  "a macro that starts with `/` is an unknown tag"; `{{ ({ toString }) }}` and `{{ a[toString] }}`
  gave `prototype-name` at 3, against "not a member read or an object key"; and `new Date(0)` and
  `[]` throw, against "options that are not an object". Each sentence is reworded from rows, and
  the rows missing are added: each tag that takes no expression, with text after its name and with
  no `end`; both close tags at the start of a value macro; `{{#raw a` and `{{#case 1` with no `end`;
  the shorthand key and the name in brackets, beside `{{ ({ toString: 1 }) }}` and
  `{{ a.toString }}`. `tag-text`'s offset gains "or the end of the text". The `prototype-name` row
  says what is refused and what is not, rather than "other than": a method key,
  `({ toString() { return 1 } })`, gives `unsupported-statement` and no `prototype-name`, measured,
  and `a["valueOf"]`, a computed member, compiles, a row. M1: the text after a tag with a problem
  was read again past an escaped `start`. `afterProblem` is now reset only when a real tag starts,
  and `{{#switch a}}{{#case 1,}}x \{{ y {{/switch}}` gives `parse-error` at 23 and `empty-switch`
  at 0, with no `switch-text`; the 757 earlier cases pass unchanged under the fix. M2: § 3.2's
  step 5, corrected under Revision 7. M3: reading (6)'s pointer, and the skill's line. M4: an edit
  left unstaged, staged. M5: five problem rows had no compiling neighbour. The close tag led by a
  comment gains `{{ a /* c */ }}`, and the UTF-16 row `😀{{ a + b }}`. Each of the three mocked
  `RangeError` rows now asserts that, with the mock removed, the same text gives the second macro's
  problem alone and `{{ deep }}` compiles: the text holds `{{ b + }}`, so it does not compile whole.

  Recorded and not fixed. M6, the process: from P20 to P109 no prediction was written before a run
  ([SR16](../standing-rules.md#sr16)); P71 and P75 each change two mechanisms; and P1 to P109 were
  reverted by `git checkout`, not by `git apply -R`. The review's note: read from the code and not
  measured, a tag with a problem costs O(n), since its search may run to the text's end, so a
  compile costs about O(problems × n); the default `stopOnErrorCount` bounds it, and a host that
  sets 1,000,000 makes a text of repeated `{{` quadratic. The README says nothing of cost, and
  gains nothing.

  The gate on the final tree runs seven projects: `eval-core` 3566, `eval-signals` 478,
  `eval-forms` 394, `eval-rules` 618 and `demo` 27, unchanged, and `eval-template` 789, up 320 from
  469; doc-links 478 files, 3592 links, 0 dangling; release-tags 58 rows, 68 tags, all annotated,
  0 failing. `tsc` and the built `.d.ts` were read again on it, and say what they said above.

  Ships in `eval-template` 0.1.0, under the CHANGELOG's `[Unreleased]`.

### Step 5 — `renderTemplate`

**Files**: `src/lib/render-template.ts`, `src/lib/template-context.ts`, `src/lib/escape.ts`, their
specs, `src/lib/render-template.parse-count.spec.ts`, `src/public-api.ts` and its specs,
`CHANGELOG.md`. Added by Revision 8: `src/lib/template.ts`, the JSDoc of `output`,
`caseInsensitive` and `contextReadOnly`; the README's line 8 and its `## Rendering a template`;
the lines that say which step is next, in `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`,
`docs/backlog-in-flight.md` and `docs/release-history.md`; and `CLAUDE.md`'s line on what the
package exports.

§ 3.5, in its order.

**Exit criteria**
- T4a's values each print what their row has, under `html`, `text` and `#raw`, but for the
  function, which T4a printed as its source text and which is a failure (§ 8 q4), with a message
  that names the macro. The check is on the value: `{{ fn }}`, `{{ o.method }}`,
  `{{ flag ? fn : 0 }}` and `{{ () => 1 }}` are rows, and each fails. `{{ fn(1) }}` prints, and
  `{{#if fn}}yes{{/if}}` takes its branch.
- T4b's 14 templates give their rows under each of the four policies. The `'throw'` row asserts
  the error by identity, with `toBe` against the object the host function threw
  ([SR41](../standing-rules.md#sr41)); that the walk passes it through unchanged is a prediction
  until that row runs. The function-policy rows assert the errors seen, in order, and that the
  returned value appears nowhere in the output.
- An untaken branch is not evaluated: a call counter stays at 0. *Probe*: evaluate every branch
  and print the taken one.
- A value is inserted once: T4a's `{{ secret }}` row, with `secret` in the context.
- **Writes** (§ 8 q1), under each value of `contextReadOnly`: T4c's 17 forms in both case modes,
  over a plain object and over a `Registry`, each asserting the caller's own object beside the
  result ([SR19](../standing-rules.md#sr19)). With the option on, the rows are T4c's guard arm,
  and with it off its plain arm, the `caseInsensitive` rows among them, where `x = 5` prints `5`
  and leaves the caller's `x` as it was. A refused write is a failure like any other: it prints
  `onErrorPrint` under a containing policy and leaves `renderTemplate` under `'throw'`, and a row
  whose right side is a call shows the call ran ([SR46](../standing-rules.md#sr46)).
- **Routes the policy is not asked about** (§ 3.5, [A64](../backlog.md#a64)): one contrast row per
  route step 1 measured, four in all: `Map#getOrInsert`, a global regex's `lastIndex` through
  `test`, a `DataView`'s `setUint8`, and an array iterator's `next`. Each shows that the render
  completes and that the caller's object changed, under `contextReadOnly`, in both case modes,
  modelled on the `eval-rules` `evaluate-rule.spec.ts` rows for these built-ins
  ([SR44](../standing-rules.md#sr44)). *Probe*, one per row ([SR15](../standing-rules.md#sr15)):
  its own wrong implementation, a render that also refuses that one built-in, turns its row red and
  no other. CI runs Node 24 beside 26 (`.github/workflows/node.js.yml`), and Node 24 has no
  `Map#getOrInsert`; the `eval-rules` spec leaves that route out for that reason, so this step
  decides how its row runs there. Revision 8: one row, whose title names the condition and whose
  body branches on `typeof (Map.prototype as any).getOrInsert === 'function'`. Where the method is
  present, the render completes and the caller's map gained the key; where it is absent, as on
  CI's Node 24, the row asserts that it is absent. No `it.skip`. Its probe turns it red on the
  maintainer's machine, which shows the present branch ran.
- **A caller's own `EvalContext`** (§ 8 q1): with `contextReadOnly` on, `renderTemplate` throws
  before any macro runs, whatever `onError` says, with a message that names the option; a call
  counter in the template stays at 0. With it off, a contrast row pins `x = 5` landing in a
  context built with no policy ([SR40](../standing-rules.md#sr40),
  [SR44](../standing-rules.md#sr44)). *Probe*: with the throw removed and the option on, the write
  row lands, which is the looser reading the decision refused.
- **Context shapes** (§ 8 q6): T4d's eight shapes under a template compiled in each mode, with the
  mode check, and with `contextReadOnly` off for the two `EvalContext` shapes, which the option
  refuses first. The mismatched stores and the null-prototype object throw, each with the message
  of its own check, and a row with both faults, a mismatched `EvalContext` under
  `contextReadOnly`, asserts which message it gets: § 3.5 step 2's order
  ([SR18](../standing-rules.md#sr18)).
- **The unwind**: T4e's stranded scope, over one context rendered twice. *Probe*: remove the
  unwind, and the first render prints `stranded`.
- **A caller's context is read through**: T4g's lookup rows.
- **Rendering never parses**: a count of `parse` and `compile` calls across two renders of one
  compiled template is 0, in a spec file of its own.
- Escaping: T4f's rows, and a row for each of the five characters alone.
- What `renderTemplate` throws for: each bad option of § 3.5 step 1.

**The wrong implementation**: `onErrorPrint` appended where the failure happened, with the block
then rendered on. It passes every row whose failed block has no later branch. The rows
`A{{#if a == 2}}yes{{#elseif boom()}}mid{{#else}}no{{/if}}B` and
`A{{#switch a}}{{#case 2, boom()}}x{{#default}}d{{/switch}}B` each have one, and each asserts the
whole output. And an unwind once per render instead of once per macro, which passes a row that
renders twice: T4e's template reads the stranded name in the same render.

- **Outcome** (2026-12-03, Revision 8). The barrel exports `renderTemplate` and two types,
  `RenderTemplateOptions` and `TemplateErrorPolicy`, and nothing else new; no error class is
  exported. `render-template.ts` reads the first argument, the options and the context in that
  order, each refusal a `TypeError` with its own message whatever `onError` says, then renders the
  nodes, one walk per expression on a state of its own, each followed by an unwind of the context's
  scope stack. `template-context.ts` settles the context: the shape, then `contextReadOnly` against
  a caller's `EvalContext`, then the case mode, read by `eval-core`'s `isCaseInsensitiveStore`,
  reproduced. With `contextReadOnly` on, a plain object or a `Registry` goes behind an unexported
  `EvalContext` subclass whose `set` and `checkMemberWrite` refuse, `createdByEvaluation` exempt.
  `escape.ts` replaces the five characters with T4f's entities. The README's line 8 says the
  package compiles and renders a template, and `## Rendering a template` follows `## Problem codes`.
  `template.ts`' JSDoc of `output`, `caseInsensitive` and `contextReadOnly` is rewritten, the last
  as narrow as [A64](../backlog.md#a64); the CHANGELOG's `[Unreleased]` gains `renderTemplate`.

  Measured against predicted, and the readings this step took. T4a's rows print what T4a printed
  but for the function, which fails (§ 8 q4); T4b's 14 templates give their rows under the four
  policies, the `'throw'` rows by identity; T4c's 19 forms, the 17 and two whose right side is a
  call ([SR46](../standing-rules.md#sr46)), give the predicted text and caller's object in all 152
  cases; the A67 row gives `eval-core`'s message under both values of the option. Two corrections
  were the spec's, not the code's: two Promise offsets were miscounted (7 and 26), and SR46's name
  row became `x = bump() + 10`, since `x = bump()` prints the same under either reading. T4d changes where Revision 8 decided it: the null-prototype object throws,
  and so do a `Registry`, or an `EvalContext` whose store is one, built in the other mode, and an
  `EvalContext` over a store that is no `Registry` under `caseInsensitive`. T4g's case-insensitive
  row now runs over `new EvalContext(Registry.fromObject({}, { caseInsensitive: true }), …)`,
  since T4g's `new EvalContext({}, { caseInsensitive: true })` is refused by the case check; a
  row pins that refusal, and a contrast row a case-insensitive `Registry` under a case-sensitive
  template. The messages were written for this step, and where one differs from the prototype's
  it is recorded here, not a stop. Decisions of this step: the walk's state is built with `maxTraceItems: 0`, since nothing
  reads the trace; a known option that is not enumerable is read, as `compileTemplate` reads its
  own; and the shape check accepts a `Registry` and an `EvalContext` by the test that accepts a
  class instance. The `caseInsensitive` JSDoc and the README name the `EvalContext` over a store
  that is no `Registry` beside the store built in the other mode. The three ways a `Registry`'s
  `options` can disagree with how it resolves (options reassigned, its caller's options object
  mutated, `caseInsensitive: 'yes'`) are rows of what the render does: the check reads the
  `options`, as `eval-core` does. The shipped wording, "built in the other mode", is Claude's,
  from the step's prompt, and on these paths it does not hold (review I-4, below).

  The rows: `eval-template` 789 to 1097, up 308. `render-template.spec.ts` 255,
  `template-context.spec.ts` 44, `escape.spec.ts` 7 and `render-template.parse-count.spec.ts` 1,
  all new; `public-api.spec.ts` 21 to 22, the case that renders through the barrel.

  The probes, 79, each predicted in writing before its run, applied alone on the whole
  `eval-template` suite, reverted by `git apply -R` of its own patch and each file's hash then
  equal to its staged blob ([SR32](../standing-rules.md#sr32)); patches, Jest reports and the
  predictions are in the pack `m17-5a`. 74 red sets were as predicted and 5 were not, each miss
  recorded: P30 also read the options twice, a second mechanism, and was run again alone as P30b;
  P63 missed that the walk's `caseInsensitive` corrects a name write's key as well as a member's
  (3 more); P69 missed the rows that print a name the context lacks (8 more); P71 missed that
  `arr.sort()` prints an array (4 more); P75 missed the order row's last render (1 more). The two
  wrong implementations: `onErrorPrint` where a condition or `#case` value failed with the block
  rendered on, 5 red, the plan's two rows among them; one unwind per render, 2 red, T4e's. Without
  the unwind the first render prints `stranded`. Each refusal removed, each check's order swapped,
  each guard method not refusing, the exemption removed, the A57 copy cached, each A64 route
  refused alone (`Map#getOrInsert` red on this machine, whose Node has it), a parse or a compile
  during the render, and the escaping broken five ways each turn their own rows red. Each of the
  308 new cases is red under at least one probe; three were red under none after the first pass,
  and P77 to P79 were written for them.

  `tsc --noEmit` over the package's lib and spec configurations prints
  [F32](../backlog-retired.md#f32)'s 26 `TS1205` each, all in `eval-core`'s barrels, and nothing in
  this
  package. The built `types/zvenigora-ng-eval-template.d.ts` exports `compileTemplate`,
  `renderTemplate` and six types, the four of step 4 and the two above, and nothing internal.

  Found outside this package, reported and not fixed. `eval-rules`' `checkFacts` JSDoc
  (`modules/eval-rules/src/lib/rule-context.ts`, line 134) and its plan's finding 26 say
  `eval-core` reads nothing from an array, a `Map` or a function; the pack's `shapes.log` measures
  it reading an array's and a function's own keys and `length`, and a `Map`'s `size` in the
  case-sensitive mode. And `eval-core`'s mode readings can disagree: a `Registry`'s `options` can
  change after it is built (the three rows above), and an `EvalContext`'s own `options`, which its
  lookups receive, can disagree with its store's mode. The step opened and fixed no register entry.

  The review ran once, on the tree with this Outcome written, and found no Critical; each
  counterexample it gave was measured on the gate's bundles (the pack's `review-measure.mjs` and
  its log), and each held. I-1: the `contextReadOnly` JSDoc said a name write is refused, and an
  arrow function's parameter, `{{ ((y) => y = 5)(1) }}`, prints `5`; and "unless the expression
  created the object written", where `arr.slice().sort()` is refused. It now names the parameter
  and `eval-core`'s list of what an expression makes, and says a call's result is not among them.
  I-3: the README said `compileTemplate` parsed each expression once, and
  `{{ {a: {b: 1}} }}` costs three parses; it now says compiled. Its sentence on what a value
  prints now says what `output: 'html'` escapes. I-2: under a `caseInsensitive` template the case
  check refuses `createSignalContext(…, { caseInsensitive: true })`, whose store is `{}`, and a
  case-sensitive template over it is accepted and reads `COUNT` as `count`; that is Revision 8's
  check as decided, and § 3.8's first row now records what it costs Phase 18. I-4: the messages and
  the README's "a `Registry` … built in the other mode" read the `Registry`'s `options`, so one
  built case-sensitive with its `options` reassigned throws that message (the row above pins it),
  and one built case-insensitive with `options` set to `{}` renders under a case-sensitive
  template, `{{ count }}/{{ COUNT }}` printing `2/2`. The wording is Claude's, from the step's
  prompt, decided with these rows; it is reported, not changed. M-3: § 3.8 said no output holds
  `[object Promise]`, and
  `{{ [p] }}` does; the row is narrowed. Recorded and not fixed: M-1, under `caseInsensitive` a
  class instance is copied by its own enumerable keys (A57), so a getter on its class prints
  nothing, measured, which step 6's README can say; M-2, the two findings outside this package have
  no register entry yet, which the commit after this step opens.

  The gate on the final tree runs seven projects: `eval-core` 3566, `eval-signals` 478,
  `eval-forms` 394, `eval-rules` 618 and `demo` 27, unchanged, and `eval-template` 1097, up 308
  from 789; doc-links 485 files, 3605 links, 0 dangling, read after the last prose edit;
  release-tags 58 rows, 68 tags, all annotated, 0 failing.

  Ships in `eval-template` 0.1.0, under the CHANGELOG's `[Unreleased]`.

- **Outcome of 17-5b** (2026-12-03, Revision 9), step 5's second commit. `template-context.ts`'
  case check reads an `EvalContext` twice, its store first and then its own
  `options.caseInsensitive === true`, a `TypeError` with a message of its own for each, whatever
  `onError` says; a `Registry` is read as before. Every message, the `caseInsensitive` JSDoc, the
  README's list and the CHANGELOG say what the check reads, and none says "built in the other
  mode". Decisions of this commit, each with a row. An `EvalContext` whose own `caseInsensitive` is
  set and is not a boolean, `'yes'`, `1` or `null`, throws in either mode, with a message of its
  own, after its store is read: a lookup may read such a value either way, and `eval-signals`'
  signal context reads it truthy, so neither mode is accepted (P-1,
  [SR51](../standing-rules.md#sr51); the review's I-1, below). Only `undefined` is absent, as in
  `compileTemplate`'s options. An `EvalContext` whose options are `undefined`, which TypeScript
  does not allow and a caller outside it can pass, is read as case-sensitive, as `eval-core`'s own
  `EvalContext.fromContext` reads absent options, where without the guard the check's own read of
  `undefined` would throw a `TypeError` that is none of its messages. That acceptance is not P-1's
  question: an absent option is the case-sensitive default everywhere it is read, so accepting it
  admits no mode a lookup could read the other way.

  The rows: `eval-template` 1097 to 1109, up 12, all in `template-context.spec.ts`: the SR44 row
  (a `Registry` built case-insensitive whose `options` are then `{}` prints `2/2` under a
  case-sensitive template, and throws under a case-insensitive one);
  `new EvalContext({}, { caseInsensitive: true })` with a lookup that reads `COUNT` as `count`,
  refused by its options under a case-sensitive template and by its store under a
  case-insensitive one, the lookup never asked; a case-insensitive `Registry` under
  `new EvalContext(…, {})`, refused by its store and by its options; the refusal under each
  `onError`, no function called; two contrasts that agree twice; a lookup, which decides its own
  case and is not read, in each mode; a prior scope and a pushed scope, likewise, in each mode;
  `'yes'`, `1` and `null` as an `EvalContext`'s own option, three rows; and `undefined` as its
  options. The existing rows that name a case message assert the new wording; none changed
  otherwise. The type of the SR44 row's fixture was corrected after the first probes, for `tsc`,
  with no change at run time.

  The probes, each predicted in writing before its run, applied alone on the whole suite and
  reverted by `git apply -R`, each file's hash then equal to its staged blob; the pack `m17-5b`
  holds them. The first 9, on the tree the review read: (b) dropped, 5 red; (a) dropped for an
  `EvalContext`, 7; the two messages swapped, 8; the order swapped, 5; a `Registry`'s mode read
  from how it resolves, 3; (b) inverted, 18; (b) read as truthy, 1; (b) without its guard, 1; the
  check reading lookups, 4; all as predicted. The fix round changed (b), so the 9 were made again
  on its tree and re-run ([SR26](../standing-rules.md#sr26)), with four more: 7, 7, 7, 5, 3, 18,
  0, 1 and 4 red, and the non-boolean refusal dropped, 3; it reading `null` as absent, 1; the
  check reading prior scopes, 1, and pushed scopes, 1, each at its own arm. All 13 were as
  predicted. (b) read as truthy turns nothing red now: a value that is truthy and not `true` is no
  boolean, and is refused before (b) compares, so that probe is an equivalent mutant and the
  refusal's own probes pin what it pinned. Each of the 12 new cases is red under at least one
  probe of the second round.

  `createSignalContext({ count: signal(2) }, …)` on the built bundles (the pack's
  `signals-measure.mjs` and its log), as predicted: with `caseInsensitive`, refused under both
  templates, by its options under the case-sensitive one and by its store under the other; without
  it, `2/` under the case-sensitive template and refused under the case-insensitive one; with
  `caseInsensitive: 'yes'`, added in the fix round, refused under both, by the non-boolean refusal
  under the case-sensitive template and by its store under the other. § 3.8's first row says so.
  `tsc --noEmit` over the lib and spec configurations prints F32's 26 `TS1205` each, all in
  `eval-core`, nothing in this package; the built `.d.ts` is unchanged in what it exports, and
  differs from step 5's only in the `caseInsensitive` JSDoc.

  The review ran once, on the tree with this Outcome's first form written, and found no Critical;
  its counterexamples were measured on the gate's bundles. I-1: (b) read as `=== true` let
  `createSignalContext(…, { caseInsensitive: 'yes' })` render `2/2` under a case-sensitive
  template, the mixed mode this commit refuses, since its lookup reads the option truthy; the
  non-boolean refusal above is the fix. I-2: the sentences named a lookup as what the check does
  not read, and a prior scope and a scope pushed before the render decide their own case as well
  (a case-sensitive template over either printed `2/2`); the README, the JSDoc, § 3.5 step 2 and
  the code's comment now name all three, and a row pins each mode. M-1: this Outcome said the
  unguarded read of `undefined` would throw `eval-core`'s `TypeError`; it is this package's own
  read, and the sentence is corrected. M-2: a line of step 5's Outcome, lengthened by this
  commit's attribution edit, is rewrapped.

  The gate on the final tree runs seven projects: `eval-core` 3566, `eval-signals` 478,
  `eval-forms` 394, `eval-rules` 618 and `demo` 27, unchanged, and `eval-template` 1109, up 12 from
  1097; doc-links 485 files, 3610 links, 0 dangling, read after the last prose edit; release-tags
  58 rows, 68 tags, all annotated, 0 failing.

  Ships in `eval-template` 0.1.0, under the CHANGELOG's `[Unreleased]`.

### Step 6 — The README

**Files**: `modules/eval-template/README.md`, `src/lib/readme-examples.spec.ts`, `CHANGELOG.md`,
`tools/published-links.txt` if the README links into the repository; 17-6d adds the progress
sweep's `CLAUDE.md`, `ROADMAP.md`, `docs/README.md`, `docs/backlog-in-flight.md` and
`docs/release-history.md`.

Revision 2 had this step and the release commit as one. Revision 3 split them, as the `eval-rules`
plan's Revision 5 did, so that step 7's demo pages can name the README's headings before the
version is set.

**Commits** (decided 2026-12-04, under the 2026-11-25 working rules: one review and one fix round
at most for each). Step 6 is four commits, each with its gate:

- **17-6a**, the opening and the sections: `## Install` gains a line on `@angular/core`,
  `## Sibling packages` is new, `## Security` moves after it and gains two statements, and the two
  function sections take the headings below, their paragraphs moved verbatim. `## Install` and
  `## Problem codes` keep their headings: `public-api.spec.ts` reads each by its heading; the
  `eval-rules` link joins `tools/published-links.txt`. No spec changes. Written Claude-side as an
  exact patch, as the `eval-rules` plan's 12.7a was, with no `code-reviewer`; 17-6b's review reads
  its sentences.
- **17-6b**, `## Quick start` and `## The template format`, with `readme-examples.spec.ts`: a case
  for each block, and the block counts. Claude Code, with the `code-reviewer`, which reads 17-6a's
  sentences too.
- **17-6c**, `## Limits`: the list below, each limit with its witness, and step 5's review's M-1
  among them: under `caseInsensitive` a class instance is copied by its own enumerable keys, so a
  getter on its class prints nothing.
- **17-6d**, the CHANGELOG entry read against the README, § 3.8 read again against the built
  `.d.ts`, the claim → witness table completed for the CHANGELOG entry, this step's Outcome, and
  the progress sweep. Added after 17-6c: the list under Rendering, the CHANGELOG and § 3.5 name a
  throw from the caller's own code as the render reads the options or the context (17-6c's
  review, R2); the escaping limit names an `<iframe>`'s `srcdoc`; three short lines are
  rewrapped; and § 3.2's count of tags is corrected to nine (17-6b's review).

**The headings**, in order, fixed here so that step 7's pages can name one a later commit adds:
Install; Sibling packages; Security; Quick start; The template format; Compilation —
`compileTemplate`; Problem codes; Rendering — `renderTemplate`; Limits. 17-6a writes Install,
Sibling packages, Security, the two function sections and Problem codes.

The README by the order the other packages use. Its limits, each stated as what every path keeps
([SR44](../standing-rules.md#sr44)) and scoped to the fixture its witnesses run
([SR45](../standing-rules.md#sr45)):

- An Angular build is required (reading 4).
- Escaping guards against data, not against the author; the result is for `[innerHTML]`, where
  Angular sanitizes it; sanitized HTML still carries a value to another server in a URL; escaping
  does not make `href="{{url}}"` safe (design § 2.6, finding 17).
- What a template can and cannot write, by `contextReadOnly` and by context shape (§ 3.5): what
  the default refuses and what it does not, that turning it off for a template an end user wrote
  lets that template change the host's object, and what a write does under `caseInsensitive`.
  The routes the policy is not asked about are named as not refused: a function the host
  supplied, and a built-in outside `eval-core`'s table that changes what it is handed, by the
  contract of § 3.5, with no claim to a complete list ([A64](../backlog.md#a64)).
- Evaluation time and memory are not bounded, and compile work is: by `stopOnErrorCount`, by
  `maxNestedLevel`, and by 100 candidate ends in one tag, which is not an option (§ 8 q5).
- A context key named `await` cannot be read: a macro is parsed so that `await` gets a message of
  its own (finding 9).
- A block comment in a macro prints nothing, and a line comment is a problem (§ 8 q3).
- `${` cannot be a `start`, with the rest of § 8 q2's rule for both delimiters.
- Under `caseInsensitive` a plain context is copied on each render, and the copy holds own
  enumerable properties only ([A57](../backlog.md#a57)).
- A `Date` prints in the local time zone; an unknown name prints `''`.

**Exit criteria**: every fenced example runs in `readme-examples.spec.ts`, strong enough that the
wrong implementation of its claim fails it ([SR30](../standing-rules.md#sr30)); a claim → witness
table for every sentence of the README and the CHANGELOG entry ([SR21](../standing-rules.md#sr21)),
which step 8's `SECURITY.md` change and demo link join; § 3.8's rows are read against the built
`.d.ts`.

**The wrong implementation**: a README sentence true of a plain object and false of a caller's
`EvalContext`, on writes or on case. Both paths are documented entry paths
([SR40](../standing-rules.md#sr40)), and each sentence names the one it is about.

**Claim → witness, 17-6a** ([SR21](../standing-rules.md#sr21)). The paragraphs moved verbatim keep
the rows of the commits that wrote them (steps 2 to 5 and 17-5b), and
[SR39](../standing-rules.md#sr39)'s re-read of each where it lands found no word whose antecedent
the move changed: "the list under Problem codes, below" still points down, to `## Problem codes`.

| README sentence | Witness |
| :--- | :--- |
| `@angular/core` is not one: this package imports nothing from it | `git grep -n "@angular" -- 'modules/eval-template/src/**' ':!*.spec.ts'`: no hits (exit 1) |
| … and it is `eval-core`'s peer | `modules/eval-core/package.json`'s `peerDependencies` |
| The four sibling descriptions | For `eval-core`, its README's `## Supported syntax`; `eval-signals`' and `eval-forms`' are `eval-core`'s README's `## Sibling packages` lines, witnessed there; `eval-rules`' is its own README's opening sentence |
| The sources for each are in the repository | The `project.json` of each package under `modules/` |
| A template's macros are `eval-core` expressions, and `SECURITY.md` applies to them | Held by review: a pointer |
| What a render is given reaches them as the context | `render-template.spec.ts`: every row renders over the context it passes |
| Each function the context holds is the host's own code | `render-template.spec.ts`, "a function inside an expression works, and as a condition a function is truthy", and T4c's `bump()` rows. Cut by 17-6b (its review's S-1): the sentence also said "which a macro can call", and a function `eval-core`'s call sandbox refuses cannot be called, `{{ fetch() }}` over `{ fetch: () => 'ok' }` throwing "Function call blocked for security reasons: fetch" under `onError: 'throw'`, over a plain object, a `Registry` and an `EvalContext` alike |
| … whose own writes the render does not refuse | `render-template.spec.ts`, T4c's `bump()` rows with `contextReadOnly` true: the host's counter is 1 in both modes, over a plain object and a `Registry` |
| Give a template only the context you would let its author use | Advice: it claims nothing a row could fail |
| (Not a README sentence) the `eval-rules` link is recorded in `tools/published-links.txt` | `doc-links.mjs` resolves it against the tree; this README is not published yet, and the link binds from 0.1.0 |

**Claim → witness, 17-6b** ([SR21](../standing-rules.md#sr21)). `## Quick start` and
`## The template format`, every sentence, each written from a row run on the built bundles before
it was written (the pack `m17-6b`'s `edges.mjs` and its log). A title in quotes is a case of
`src/lib/readme-examples.spec.ts` unless another file is named. No text moved in this commit.
The review, which read 17-6a's sentences too, stopped one of them by a measured counterexample
(S-1), and this commit cuts it to the contract: `## Security`'s "which a macro can call" is
removed, since `eval-core`'s call sandbox refuses some functions a context holds; 17-6a's row
above says so.

| README sentence | Witness |
| :--- | :--- |
| Quick start: compile a template's text, then render the compiled template over a context, here a plain object | "prints Ann's unread count from the #if branch, and Bob's #else branch" |
| Quick start's block, its two comments | The same case, each comment by `toBe` |
| A template is text with macros, each written between `start` and `end`, which are `{{` and `}}` unless `compileTemplate`'s options set them | The Quick start case, for the defaults; "uses the delimiters the options set, and reads a backslash before their start the same way" |
| Outside the macros the text is printed as written, under either `output`, an `end` among it: `a }} <b>` prints `a }} <b>` | "prints the text outside the macros as written under either output, an end among it" |
| The one exception is a run of backslashes directly before a `start`, read in pairs: each pair prints one backslash, and one left over makes the `start` text, printed without that backslash | "reads the backslashes before a start in pairs, and one left over makes the start text"; the delimiters case's second arm, for a `start` an option sets; the text case's last arm, `a\b`, for a backslash elsewhere |
| So `\{{ x }}` prints `{{ x }}`, `\\{{ x }}` prints a backslash and then the value of `x`, and `\\\{{ x }}` prints `\{{ x }}` | "reads the backslashes before a start in pairs, and one left over makes the start text", over `{ x: 1 }` |
| A value macro prints its expression's value, and `#raw` is a value macro whose value `output: 'html'` does not escape: `{{#raw s }}\|{{ s }}` prints `<i>\|&lt;i&gt;` | "prints #raw's value unescaped under output: 'html', and a value macro's escaped"; the Quick start case for a value macro |
| A tag is written after `start` and any whitespace as `#` or `/` and then its name, in lowercase and directly after the mark: `{{ #if x }}` is `#if`, and `{{# if x }}` is `unknown-tag` | "reads a tag after whitespace, and its name only directly after the mark, in lowercase" |
| `#raw` is one; the others make the blocks: `#if`, `#elseif`, `#else`, `/if`, `#switch`, `#case`, `#default`, `/switch` | The `#raw` case, "prints the first truthy condition's branch, and evaluates no later condition" and "evaluates the subject once and the #case values in order, and prints the first #case with a value === to the subject" each run every tag the list names; that the list is complete is held by review, against `scan.ts`' `TAGS`, as the sentence carries no count |
| `#else`, `#default`, `/if` and `/switch` take no expression, and only whitespace stands between the name and `end`; every other tag takes one, after its name | "refuses an expression after #else, #default, /if and /switch, and reads whitespace before their end"; "refuses an empty expression in each tag that takes one" |
| An `#if` block is `#if`, any `#elseif` tags, at most one `#else`, and `/if`; each tag's branch is the template from it to the block's next tag | "prints the first truthy condition's branch, and evaluates no later condition" (two `#elseif`, one branch printed); "prints #else's branch when no condition is truthy, and nothing without an #else" (one `#elseif`, no `#else`); "refuses a branch after #else" |
| The conditions are evaluated in order, the first that is truthy has its branch printed, and no later condition is evaluated | "prints the first truthy condition's branch, and evaluates no later condition" |
| With none truthy, `#else`'s branch is printed, and with no `#else`, nothing is | "prints #else's branch when no condition is truthy, and nothing without an #else" |
| A `#switch` block is `#switch`, any `#case` tags, at most one `#default`, and `/switch`, with at least one `#case` or `#default` | "evaluates the subject once and the #case values in order, and prints the first #case with a value === to the subject"; "refuses a #switch with no #case and no #default, and a branch after #default" |
| A `#case` holds one value, or several separated by commas at its top level: `{{#case 1, 2 }}` | The `#switch` case above, its rows over `{ s: 1 }` and `{ s: 2 }` |
| The subject is evaluated once, then the `#case` values in order, and the first `#case` with a value `===` to the subject has its branch printed | The `#switch` case above: the subject called once and the values asked `[1, 2, 3]`; `'2'` against `2`; `NaN` against `NaN` read from the context. That the subject runs before the values is held by review, against `render-template.ts`' `node()`: the case records the two apart (the review's M-5, recorded) |
| With none, `#default`'s branch is printed, and with no `#default`, nothing is | "prints #default's branch when no #case matches, and nothing without a #default" |
| Between `#switch` and the first `#case` or `#default` only whitespace may stand, and it is not printed | "drops the whitespace between #switch and its first branch, and refuses text, a macro or a block there" |
| A macro's expression starts after `start`, or after its tag's name, past any whitespace | `scan.spec.ts`, "gives text and value macros, each macro with its offset and text" and "skips whitespace before a mark and after a name" |
| It ends at the first `end` before which its text is one whole expression, or the tag is a problem (the review's M-2 cut "JavaScript": under `colonIdentifiers`, `{{ a:b }}` is whole) | "ends an expression at the first end before which its text is one whole expression, or the tag is a problem"; `macro-end.spec.ts`, "the differential rows, in the $mode parser" › "T1 and T5b: %s", where the search equals the rule's oracle |
| So an `end` inside a string, a template literal or brackets does not end it: `{{ '}}' }}` prints `}}`, and `{{ {a: {b: 1}}.a.b }}` prints `1` | The same case, its first three arms |
| An `end` after a whole expression ends it, though more could follow: over `{ a: 1 }`, `{{ a }}b }}` prints `1b }}` | The same case, its fourth arm |
| By default a branch holds text and value macros, and a block in a branch is a `nested-block` problem | "refuses a block in a branch by default, in an #if and in a #switch"; the Quick start case, a value macro in a branch |
| With `nestedBlocks: true` a branch may hold blocks, to `maxNestedLevel` levels, a top-level block being level 1, and a block past that is a `nested-level` problem | "allows a block in a branch with nestedBlocks, to maxNestedLevel levels" |
| With `nestedValues: false` a value macro in a branch, `#raw` among them, is a `nested-value` problem, and a value macro outside every block is not | "refuses a value macro in a branch with nestedValues off, #raw among them, and not one outside every block" |
| (Not a README sentence) the two import-only blocks run | "runs its import block: compileTemplate is the function the package exports"; "runs its import block: compileTemplate and renderTemplate are the functions the package exports" |
| (Not a README sentence) the README's fences are counted | "should hold README_TS_BLOCKS ts blocks"; "should hold no fenced block in another language" |

**Claim → witness, 17-6c** ([SR21](../standing-rules.md#sr21)). `## Limits`, every sentence, each
written from a row run on the built bundles before it was written (the pack `m17-6c`'s `limits.mjs`
and `limits.log`, its predictions and results in `rows.md`). A title in quotes is a case of
`src/lib/readme-examples.spec.ts` unless another file is named; "limits.log, group X" is a script
row. The rows narrowed the list above in five places, and each sentence says the narrower contract.
A key named `await` cannot be read by its bare name only: `{{ this.await }}` reads it over each
shape in both case modes, and a member named `await` is read (group E). § 8 q3's `{{ /* note */ }}`
is no empty macro: a value macro that starts with `/` is a close tag, so it is `unknown-tag`, and
the limit says a block comment may stand after an expression's start; the line comment is said to
be a problem wherever it stands, `<!--` and `-->` among the forms, and nothing is said of an `end`
after it (group F). The `caseInsensitive` copy is made once per render, not per read, so a getter
is read once per render; what a class instance inherits is not copied (step 5's M-1; group G).
Compile work is not bounded either: the three bounds count problems, nesting and candidate ends,
and a longer text costs more under all three (group D, untimed). And a name `eval-core` refuses,
`prototype`, is a failure, not `''` (group H). The sanitizer sentence of the list is written as
advice, with no claim about what a sanitizer keeps. One link joins `tools/published-links.txt`,
A57's; A62, A63 and A64 were listed. `README_TS_BLOCKS` stays 3: `## Limits` has no fenced block.
The 16 new cases are each red under at least one of 33 probes, each predicted in writing before its
run (the pack's `probes.md` and `probes-2.md`), with no miss.

The review (the pack's `review.md`) stopped the commit on two findings, each measured on the built
bundles (`review-measure.mjs` and its log), and the one fix round took three sentences to the
contract. The escaping limit named only text and a quoted attribute, and a value in an event
handler, a style or a `<script>` element prints `alert(1)` as written (R1): it now names where a
value is inert and those three where it is not. A getter that throws as the `caseInsensitive` copy
reads it makes `renderTemplate` throw under every `onError` policy and before any macro runs, read
or not, while case-sensitively a read of it is a handled failure (R2): the copy's limit now says so.
The list under Rendering, and the CHANGELOG's, name what the render throws for and do not name this
path. Neither says it names every one, and neither is edited here (step 2's scope): the gap is
17-6d's to weigh with the CHANGELOG. "A mistyped name is silent" held for a read and not for a
call, which fails (R3): the sentence now says a read, and a call is a failure `onError` handles.
Three Minors rode the round, each measured: the `await` limit names `{{ await a }}` as the
`async-expression` form (R6), the copy limit's lead names a class instance, and the spec header
names the refusal of `prototype` as a failure. Three are recorded and not fixed.
`{{ this.x = 5 }}`, with the option off, under `caseInsensitive`, lands on the copy and not the
caller's `x` (R4); the sentence on a member write speaks of a nested object, which `this` is not.
`{{ run(arr.push) }}` over a host `run` is refused under the option (R5), so the list of refusals
is not every refusal, which its sentence does not claim. The parameter case's title names three
shapes for rows that do not depend on the shape; the rows run over all three, so the title is true,
and it stays.

| README sentence | Witness |
| :--- | :--- |
| An Angular build is required: `eval-core`, which a render evaluates on, is an Angular library, and this release promises nothing about plain Node, with A63's link | limits.log, group A: A1, a process with no `@angular/compiler` loaded, throws `The injectable 'ParserService' needs to be compiled using the JIT compiler` on import; A2, with it loaded, renders `2`, which the README does not publish as a way to run it. The link is in `tools/published-links.txt` |
| Escaping guards against data, not against the author; under `output: 'html'` what is escaped is the value a value macro prints | `render-template.spec.ts`, "escapes the five characters in a value, which is then inert in a quoted attribute" and "escapes nothing under #raw, nor under output text" |
| The template's own text, `<script>` included, a `#raw` macro's value and `onErrorPrint` are printed as written | "escapes a value only: the template's own <script> prints as written, a value in an event handler, a style or a <script> prints alert(1) as written, and in an unquoted attribute a value with a space adds an attribute", its first arm; `render-template.spec.ts`, "prints the template text as written, and escapes a value only", "escapes nothing under #raw, nor under output text" and "prints onErrorPrint as written, not escaped, under html, text and #raw (§ 2, Q37)" |
| An escaped value is inert only where those five characters are what matters: in element text other than a `<script>` or `<style>` element's, and inside a quoted attribute that is not a URL, an event handler or a style | `render-template.spec.ts`, "escapes the five characters in a value, which is then inert in a quoted attribute"; the arms below, which name where it is not (P1, P29) |
| `href="{{ url }}"` is not made safe, since a `javascript:` URL holds none of them | `render-template.spec.ts`, "prints a javascript: URL as written: nothing in it needs escaping" |
| … and neither are `onclick="{{ v }}"`, `style="{{ v }}"` and `<script>{{ v }}</script>`, where `alert(1)` prints as written | The escaping case above, its event handler, style and `<script>` arms, in both case modes (P29, red at the first); the pack's `review-measure.log`, R1a–R1c |
| In an unquoted attribute, `title={{ v }}`, a value with a space in it adds an attribute | The escaping case above, its last arm (P1); limits.log, group B (B2) |
| Where the result goes decides what it can do: in an Angular page, bind it to `[innerHTML]`, where Angular's sanitizer reads it, rather than writing it into the page by another route | Advice on where the result goes: it claims nothing about this package that a row could fail |
| Do not count on sanitizing to keep a value private: a value a template puts in a URL, such as an image's `src`, goes to the server that URL names when the page loads it | Advice; what a page does with a URL it loads is the browser's, held by review |
| With `contextReadOnly` on, the context the render builds refuses an assignment or update to a name, other than a parameter of an arrow function the expression made: `{{ x = 5 }}` fails | `render-template.spec.ts`, T4c's rows "$row.form, $mode, over a $store, contextReadOnly $readOnly" for `x = 5`, `fresh = 1` and `X = 6`, over a plain object and a `Registry` in both modes; "under contextReadOnly refuses a write to a name or a member, and a call of a built-in in the table, over a class instance in both modes, and the instance is unchanged", its `x = 5` and `x++` arms (P3, P23) |
| … and `{{ ((y) => y = 5)(1) }}` prints `5` | "under contextReadOnly prints a write to an arrow function's parameter, and sorts an array literal, over a plain object, a class instance and a Registry in both modes", its first arm (P5) |
| `eval-core`'s write policy, which that context answers, refuses an assignment or update to a member, and a call the expression makes of a built-in in `eval-core`'s table of writers, unless the object written is one the expression made: `{{ o.k = 1 }}`, `{{ arr.push(1) }}` and `{{ arr.slice().sort() }}` fail | T4c's rows for `o.k = 9`, `o.k++`, `o["k"] = 3`, `arr.push(4)`, `arr.sort()`, `Object.assign(o, {k: 7})` and `arr.slice().sort().join()`; the class instance case above, its `o.k = 1`, `o.k++`, `arr.push(1)` and `arr.slice().sort()` arms (P24, P28); limits.log, group C, over a plain object, a class instance and a `Registry` in both modes |
| … and `{{ [3, 1, 2].sort() }}` prints `1,2,3` | The parameter case above, its second arm (P4); T4c's row for `({a: 1}).a = 2` |
| Each refusal is a failure, which `onError` handles, over a plain object, a class instance and a `Registry` alike, in either case mode | `render-template.spec.ts`, "a refused write is a failure like any other: onErrorPrint under a containing policy, the error under a function"; T4c's rows and the class instance case, under `'throw'`; limits.log, group C, where each refused form prints `''` under the default policy over each of the three shapes in both modes |
| A caller's `EvalContext` is not rendered at all: `renderTemplate` throws for it | `template-context.spec.ts`, "throws before any macro runs, whatever onError says, with a message that names the option" |
| A write by any other route is not asked about, and no list of those routes is complete, with A64's link | The contract of § 3.5's paragraph on what the render keeps on every path, as the `contextReadOnly` JSDoc states it; held by review. The link is in `tools/published-links.txt` |
| A function the host supplied, when `eval-core` calls it, runs as the host wrote it, its writes included: `{{ setK(o) }}` sets the caller's `o.k`, and with `Reflect` given as `R`, so does `{{ R.set(o, 'k', 9) }}` | "under contextReadOnly a host function that writes what it is handed, and Reflect.set given as R, change the caller's object, in both modes" (P6, P7, P19); T4c's `bump()` rows |
| A built-in outside `eval-core`'s table changes what it is handed: a global regex's `test` moves its `lastIndex`, a `DataView`'s `setUint8` writes its buffer, and an iterator's `next` advances it | `render-template.spec.ts`, "a global regex's lastIndex, moved by test", "a DataView's setUint8" and "an array iterator's next", over a plain object in both modes; limits.log, group C, over a class instance, a `Registry` and an `EvalContext` |
| And `delete` is not refused | T4c's rows for `delete o.k`: no throw under `'throw'`, under either value of the option |
| A refused assignment may have run its right side: `{{ o.k = bump() }}` fails after `bump` has run once, and `o.k` is unchanged | T4c's rows for `o.k = bump() + 10` and `x = bump() + 10` with the option on, the counter 1 and the caller's object unchanged; limits.log, group C, `o.k = bump()` over each shape |
| With `contextReadOnly` off, a plain object, a class instance or a `Registry` is written as `eval-core` writes it, and a caller's `EvalContext` keeps the write policy it was built with | T4c's rows with the option off; "with contextReadOnly off, a name write lands on a class instance case-sensitively and on the copy under caseInsensitive, and a member write on its nested object in both" (P8, P19); `template-context.spec.ts`, "with contextReadOnly off, a write lands in a context built with no policy (contrast, SR40)" |
| A name write lands on the object, or in the `Registry` and not in the object it was built from | T4c's `x = 5` and `fresh = 1` rows over a plain object, case-sensitive, and over a `Registry`, which holds the write; limits.log, group C, where the object a `Registry` was built from keeps `x` 1 in both modes |
| Under `caseInsensitive` a plain object or a class instance is copied, so a name write lands on the copy and not on the caller's object | T4c's `x = 5` row over a plain object, case-insensitive, the caller's `x` unchanged; the class instance case with the option off, its case-insensitive arm |
| A member write lands on the caller's own nested object, in either case mode | T4c's `o.k = 9` rows with the option off; the class instance case with the option off, its member arm (P19) |
| Turn the option off only for a template whose author may change what the context holds | Advice |
| Evaluation time and memory are not bounded, and neither is compile work: `stopOnErrorCount` counts the problems one compile lists, `maxNestedLevel` how deep blocks nest with `nestedBlocks` on, and a fixed 100, which is not an option, the possible ends tried in one tag | `compile-template.spec.ts`, "stopOnErrorCount at its default: 100 problems are listed, and nothing more", "stopOnErrorCount set: at it, and past it", "maxNestedLevel set: at it, and past it", "maxNestedLevel counts a #switch as a level, and a value macro as none" and "candidate ends past 100: the too-many-ends problem, at the expression's start"; `template-options.spec.ts`, "names the key, and lists the ten", where no option sets the candidate count |
| Whatever they say, a text with more tags, or a longer expression, takes more work to compile | `macro-end.cost.spec.ts`, "parses an ordinary macro once", so each tag costs its own parse, and "H1, one tag of 1,000 ends in an open string: one confirmation and one parse per window", where the windows grow with the text; untimed (the pack's `rows.md`, group D) |
| Nothing bounds a regular expression's backtracking or an allocation: `(/^(a+)+$/).test(text)` can take time exponential in the length of `text`, with A62's link | A62; "can", as `eval-rules`' README has it, held by review. The link is in `tools/published-links.txt` |
| `${` cannot be a `start`, by the rule the list under Compilation gives for both delimiters | `template-options.spec.ts`, "compileTemplate throws for a refused delimiter", its row "starts with $, as ${ does" under "throws when it %s" |
| A context key named `await` cannot be read by its name: a macro is parsed so that an `await` expression, `{{ await a }}`, is an `async-expression` problem, and a bare `{{ await }}` is a `parse-error` | "gives async-expression for an await expression and a parse-error for a key named await read by its name, and reads it by this.await and as a member, in both parser modes and over each shape in both case modes", its first arm (P32) and its second (P9); `compile-template.spec.ts`, T3's `{{ await a }}` row; limits.log, group E; `review-measure.log`, R6 |
| `{{ this.await }}` reads the key, and a member named `await` is read as any other: `{{ o.await }}` | The same case, over a plain object, a class instance, a `Registry` and an `EvalContext` in both case modes (P10); limits.log, group E (E6) |
| A block comment in a macro prints nothing: after an expression's start a block comment may stand, an `end` inside it included, and `{{ a /* }} */ }}` prints the value of `a` | "prints nothing for a block comment after an expression's start, an end inside it included, in both parser modes" (P11) |
| A value macro cannot start with one: `{{ /* note */ a }}` starts with `/`, so it is read as a close tag, an `unknown-tag` problem | `compile-template.spec.ts`, "reads a value macro that starts with a comment as a close tag (reading 9)"; limits.log, group F (F2) |
| A line comment is a `line-comment` problem wherever it stands in a macro, in a template literal's substitution or a `#case` list among them, and JavaScript's `<!--`, and its `-->` at the start of a line, are line comments | "gives line-comment for a line comment in a template literal's substitution and in a #case list, and for <!-- and a --> at a line's start, in both parser modes" (P12, P13, P25); `compile-template.spec.ts`, T3's line-comment row and "asks the parser for a line comment, not the text for //" |
| Under `caseInsensitive` a plain object or a class instance as the context is copied into a case-insensitive store when a render starts, by its own enumerable string keys, with A57's link | `template-context.spec.ts`, "copies a plain object on each render under caseInsensitive, so a key added between renders is read (A57)"; the cases below. The link is new in `tools/published-links.txt` |
| A getter among them is read once per render, and every macro reads the value it gave | "under caseInsensitive reads an own enumerable getter once per render, the value every macro reads, and case-sensitively at each read" (P14, P26) |
| One that throws makes `renderTemplate` throw, whatever `onError` says and before any macro runs, whether a macro reads it or not | "under caseInsensitive throws for a getter that throws as it is copied, whatever onError says and before any macro runs, whether a macro reads it or not, over a plain object and a class instance; case-sensitively a read of it is a failure onError handles", under the four policies, with the option on and off, a host function in the first macro never called (P30, red at the first arm); `review-measure.log`, R2 |
| A non-enumerable or symbol-keyed property, and a getter or a method a class instance inherits, are not copied: over such an instance `{{ g }}` prints `''` and `{{ m() }}` is a failure | "under caseInsensitive does not copy a non-enumerable or a symbol-keyed property, which a case-sensitive render reads" (P15, P16); "under caseInsensitive does not copy what a class instance inherits: its getter prints nothing and a call of its method fails, which a case-sensitive render reads (M-1)" (P18, P27) |
| Of two keys that differ only in case, the one listed last is read | "under caseInsensitive reads the key listed last of two that differ only in case, and case-sensitively the one named" (P17) |
| The copy is shallow, so a nested object is the caller's own | "copies shallowly under caseInsensitive: a nested object's getter is read at each read" (P19) |
| A `Registry` and an `EvalContext` are not copied | T4c's `X = 6` row over a `Registry`, case-insensitive, where the write lands in the caller's `Registry`; `render-template.spec.ts`, T4g's "asks the lookup for a, b and user, never for c, and reads a changed source on the next render" |
| A `Date` prints in the local time zone, as `String(date)` gives it | `render-template.spec.ts`, T4a's row for `d` under "%s prints %s under html, and %s under text and #raw", against `String(new Date(0))`; limits.log, group H (H1: equal to `String(d)`, not to `toISOString()`) |
| A name the context lacks prints `''`, and so does a member of `undefined` or `null`, while `{{ missing + 1 }}` prints `NaN`: a mistyped name read as a value is silent | "prints '' for a name the context lacks and for a member of undefined or null, and NaN for missing + 1, and fails for a call of a missing name, which onError handles, over a plain object, a class instance, a Registry and an EvalContext in both modes", its first arm (P20); T4a's row for `missing`; `render-template.spec.ts`, "a member of an unknown name does not throw" |
| A call of one, `{{ fomrat(1) }}`, is a failure, which `onError` handles | The same case, its `'throw'` arm (P31) and its `onErrorPrint: '?'` arm (P33); `review-measure.log`, R3 |
| A name `eval-core` refuses as it renders, such as `prototype`, is a failure, whether the context holds it or not, and one `compileTemplate` refuses, such as `toString`, is a `prototype-name` problem | "fails for a name eval-core refuses as it renders, prototype, whether the context holds it or not, in both modes; and compileTemplate refuses toString" (P21, P22) |
| (Not a README sentence) `## Limits`' cases are listed in the spec's header | The header's Coverage paragraph; held by review |

**Claim → witness, 17-6d** ([SR21](../standing-rules.md#sr21)). The README sentences this commit
adds or changes, then every clause of the CHANGELOG's `[Unreleased]` entry. A title in quotes is a
case of `src/lib/readme-examples.spec.ts` unless another file is named, and every quoted title was
checked by script against the literals of every spec of this package (the pack `m17-6d`'s
`titles.py` and `titles.log`). Two cases are new. Case A is "throws a throw from the caller's own
code as the options or the context are read, as it was thrown, whatever onError says and before any
macro runs: a Symbol.toStringTag getter, a proxy's getPrototypeOf or get trap, a Registry's options,
an EvalContext's original, onError and onErrorPrint; a proxy's ownKeys trap under caseInsensitive
only", and Case B is "escapes a value in an <iframe>'s srcdoc, whose page is read with its entities
decoded, so an escaped <script> is a <script> again, in both modes". Each row was re-measured
before it was written (the prompt's R-1 to R-5 and S-1), and P1 to P12 and PB1 are the pack's
probes (`probes.md`), each predicted in writing, with no miss. 17-6c's case for R-1, "under
caseInsensitive throws for a getter that throws as it is copied, whatever onError says and before
any macro runs, whether a macro reads it or not, over a plain object and a class instance;
case-sensitively a read of it is a failure onError handles", is called the copy case below.

| README sentence | Witness |
| :--- | :--- |
| The list under Rendering, its last item: it throws, whatever `onError` says and before any macro runs, for a throw from the caller's own code, such as a getter or a proxy's trap, as the render reads the options or the context | Case A, each arm under `{}`, `'throw'` and a function policy: a class and a plain object with a throwing `Symbol.toStringTag` getter, a proxy whose `getPrototypeOf` or `get` trap throws, a `Registry` whose `options` getter throws, an `EvalContext` subclass whose `original` getter throws, a proxy whose `ownKeys` trap throws under `caseInsensitive`, and an `onError` or an `onErrorPrint` getter (P3 to P6, P8 to P10); the policy function never called (P2, red at the first arm under `{}`, and P12, at `seen`); no host function called (P11, at `calls.host`, where the options are read after the macros). The words "such as" name examples and claim no full list |
| … under `caseInsensitive` a getter the copy reads, as the limit on `caseInsensitive` below says | The copy case (17-6c's P30; P2, P10 and P12 red it too); Case A's `ownKeys` arm, a trap the copy runs (P10), and its contrast, where case-sensitively nothing is copied and the same proxy prints `11` (P7) |
| … and in either mode a `Symbol.toStringTag` getter, which the shape check reads | Case A's first arm, a class, in both modes, and its second, a plain object's own getter (P3, red at the first) |
| The error leaves `renderTemplate` as it was thrown | Case A, each arm by `toBe` against the error the caller's code threw ([SR41](../standing-rules.md#sr41)): P1 rethrows it as a new `Error` with the same message, and only the `toBe` line goes red |
| An escaped value is inert only … inside a quoted attribute that is not a URL, an event handler, a style or an `<iframe>`'s `srcdoc` | 17-6c's rows for the rest of the sentence; for `srcdoc`, Case B (PB1) |
| A `srcdoc` attribute's value is the frame's page, read with its entities decoded, so in `<iframe srcdoc="{{ v }}">` an escaped `<script>` is a `<script>` again | Case B: `<iframe srcdoc="&lt;script&gt;alert(1)&lt;/script&gt;"></iframe>` by `toBe` in both modes, and `DOMParser` decoding the attribute to `<script>alert(1)</script>` under the jsdom Jest loads, 26.1.0; the pack's `srcdoc-30.log`, the same under the root jsdom, 30.0.1. That the attribute is the frame's page is HTML's, held by review: jsdom decodes it and loads no frame |
| One that throws makes `renderTemplate` throw, …, whether a macro reads it or not, as the list under Rendering says | 17-6c's row for the sentence; the pointer names the list's last item, the first row above |
| (Not a README sentence) The plan's status line says steps 1 to 6 done, and the in-flight sentence names [A71](../backlog-retired.md#a71) beside A72 and A73: the review's I-1 and I-2 | `git grep -n "steps 1 to 5 done, step 6 next"` over the plan, which matched its line 3 only before the fix; 1f70581's body, "Found by Phase 17 step 4's review (I1, out of scope)" |
| Rewrapped with no word changed: `## Security`'s last sentence, the escaping limit's sentences from `href` to `title`, and the `caseInsensitive` limit's from "A non-enumerable" on | `git diff --word-diff=porcelain` over the README and the CHANGELOG (the pack's `worddiff.txt`): on those lines no word is added or removed. Its only other change outside the rows above is the case-mode item's last word, `them.` to `them;`, before the new item |

| CHANGELOG clause | README sentence it restates | Witness |
| :--- | :--- | :--- |
| `compileTemplate(text, options?)` reads a template's text and returns either the compiled template or every problem it found, each with a `code`, an `offset` into the text and a `message` | Compilation's paragraph on `compileTemplate(text, options?)` and the result's two forms, and its `TemplateProblem` sentence (moved by 17-6a; step 4's rows) | `compile-template.spec.ts`, "gives its problems, by code, offset and message, in order, and no template" over T3's templates; `public-api.spec.ts`, "compiles a template, each value typed by a type the barrel exports" |
| … up to `stopOnErrorCount` and one more saying the rest was not checked | Problem codes' first sentence | `compile-template.spec.ts`, "stopOnErrorCount at its default: 100 problems are listed, and nothing more" and "stopOnErrorCount set: at it, and past it" |
| … the README lists the codes | Problem codes' table | `public-api.spec.ts`, "lists every code the source can give, and no other, once each" |
| It does not throw for a problem in the text | "For a problem in the text, `compileTemplate` does not throw" | `template-options.spec.ts`, "returns problems for a text full of them" |
| It throws for its argument and its options: a text that is not a string | Compilation's list, its first item | `template-options.spec.ts`, "throws for a text that is not a string, naming the argument" |
| … options that are not a plain object (an array or a class instance throws) | Its second item | `template-options.spec.ts`, "throws for %s", its array and class-instance rows, and "accepts an object with no prototype" |
| … an option it does not define, `onError` among them | Its third item | `template-options.spec.ts`, "names the key, and lists the ten" and "says %s is renderTemplate's" |
| … an option of the wrong type | Its fourth item | `template-options.spec.ts`, "%s is a boolean", "output is html or text, not %p" and "%s is a string" |
| … a refused delimiter | Its fifth item | `template-options.spec.ts`, "throws when it %s" and "throws when start and end are equal, naming both" |
| … a bound that is not a positive integer in range | Its sixth item | `template-options.spec.ts`, "stopOnErrorCount: %s", "stopOnErrorCount: a string", "maxNestedLevel: %s" and "maxNestedLevel: a string" |
| The package peers `acorn-walk ^8.3.0` | Install's peers sentence (17-6a) | `public-api.spec.ts`, "quotes every peer in ## Install, and every quoted range as the manifest declares it" |
| Phase 17 step 4 | None: an attribution | `git log --diff-filter=A` on `compile-template.ts`: 9f66d9a, "(Phase 17 step 4)" |
| `renderTemplate(template, context?, options?)` renders a template `compileTemplate` returned over a plain object, a class instance, a `Registry` or an `EvalContext`, to one string | Rendering's first paragraph (moved by 17-6a; step 5's rows) | `template-context.spec.ts`, "reads %s, under contextReadOnly", "reads a Registry built in the template's mode, under contextReadOnly" and "reads an EvalContext, with contextReadOnly off" |
| … and parses nothing | "It parses nothing: `compileTemplate` compiled each expression once" | `render-template.parse-count.spec.ts`, "compiles each expression of a template once, and two renders of it parse and compile none" |
| `onError`, `'undefined'` by default, `'throw'` or a function, says what a failure does, and `onErrorPrint`, `''` by default, is what it prints, as written | `RenderTemplateOptions`' sentence, and the list under each policy | `render-template.spec.ts`, T4b's rows, "%s" under "renderTemplate: a failure under each policy (T4b, finding 13)"; "prints onErrorPrint as written, not escaped, under html, text and #raw (§ 2, Q37)"; "accepts each of onError's three forms and a string onErrorPrint" |
| Under `output: 'html'` a value macro's `&`, `<`, `>`, `"` and `'` are escaped, unless the macro is `#raw` | Rendering's first paragraph, its last sentence | `render-template.spec.ts`, "escapes the five characters in a value, which is then inert in a quoted attribute" and "escapes nothing under #raw, nor under output text"; `escape.spec.ts`, "escapes each of the five where it stands, and nothing else" |
| With `contextReadOnly` on, the default, a write by an expression is refused where the render's context is asked, as the option's documentation says | The `contextReadOnly` limit (17-6c) | 17-6c's rows for that limit: T4c's rows, and "under contextReadOnly refuses a write to a name or a member, and a call of a built-in in the table, over a class instance in both modes, and the instance is unchanged" |
| … and an `EvalContext` as the context throws | The list under Rendering, its `contextReadOnly` item | `template-context.spec.ts`, "throws before any macro runs, whatever onError says, with a message that names the option" |
| It throws, whatever `onError` says, for a first argument `compileTemplate` did not return | The list's first item | `render-template.spec.ts`, "throws for a first argument compileTemplate did not return: %s" and "checks the first argument, then the options, then the context, each whatever onError says and before any macro runs" |
| … for options that are not a plain object, an option it does not define, and an option of the wrong type | The list's second to fourth items | `render-template.spec.ts`, "throws for options that are not a plain object: %s", "throws for an unknown key, a symbol or a non-enumerable one included", "throws for the compile option %s, and says it is compileTemplate's", "throws for an onError that is none of the three forms: %s" and "throws for an onErrorPrint that is not a string: %s" |
| … for a context of another shape | The list's fifth item | `template-context.spec.ts`, "throws for %s, in each case mode" and "throws for a refused shape whatever onError says, and before any macro runs" |
| … and for a `Registry` or an `EvalContext` whose case mode, read as the README says, is not the template's: a `Registry` by its `options.caseInsensitive`, and an `EvalContext` by its store, read the same way, and by its own `options.caseInsensitive` | The list's case-mode item (17-5b) | `template-context.spec.ts`, T4d's "%s: as written %s, by variant %s"; "reads a Registry built case-insensitive whose options were then set to {} as case-sensitive: compiled cs, COUNT prints 2 (SR44)"; "throws for an EvalContext over {} built with caseInsensitive and a lookup that answers in any case: compiled cs by its options, compiled ci by its store"; "throws for an EvalContext over a case-insensitive Registry built with no option: compiled cs by its store, compiled ci by its options" |
| … which throws in either mode when it is set and is not a boolean | The same item: "One whose own `options.caseInsensitive` is set and is not a boolean throws whatever the template's mode" | `template-context.spec.ts`, "throws for an EvalContext whose own caseInsensitive is %s, not a boolean, in either mode (P-1)" |
| A throw from the caller's own code as the render reads the options or the context before any macro runs, such as a getter the `caseInsensitive` copy reads, leaves `renderTemplate` as it was thrown, whatever `onError` says | The list's last item, this commit's | Case A and the copy case, the rows above |
| Phase 17 step 5 | None: an attribution | `git log --diff-filter=A` on `render-template.ts`: 9a30133, "(Phase 17 step 5)" |

- **Outcome** (2026-12-05, Revision 9). Step 6 is four commits, each with its gate: 17-6a, d1aa39f,
  the opening and the sections; 17-6b, df7d170, `## Quick start` and `## The template format`;
  17-6c, 4b67235, `## Limits`; and 17-6d, this commit, the CHANGELOG entry read against the README,
  § 3.8 read against the built `.d.ts`, this Outcome and the progress sweep. The README's headings
  are fixed, in order: Install; Sibling packages; Security; Quick start; The template format;
  Compilation — `compileTemplate`; Problem codes; Rendering — `renderTemplate`; Limits.

  What 17-6d closes. 17-6c's review (R2) measured a getter that throws as the `caseInsensitive` copy
  reads it leaving the render whatever `onError` says, and left "the gap is 17-6d's to weigh with
  the CHANGELOG", since neither list of what the render throws for named it. It is closed in three
  places: the list under Rendering gains a last item, the CHANGELOG's `renderTemplate` entry a
  sentence, and § 3.5 step 2 a sentence, each saying that a throw from the caller's own code as the
  render reads the options or the context, such as a getter or a proxy's trap, leaves
  `renderTemplate` as it was thrown, before any macro runs. The escaping limit names an `<iframe>`'s
  `srcdoc`, whose value is decoded back. § 3.2's count of tags, which 17-6b's review found
  disagreeing with `scan.ts`' `TAGS`, is corrected to nine, `#raw` among them. Step 5's M-2, two
  findings outside this package with no register entry, is closed by 86c2177, which opened
  [A72](../backlog-retired.md#a72) and [A73](../backlog-retired.md#a73). The README, CHANGELOG and plan text
  of the
  patch was written Claude-side as an exact patch (the pack `m17-6d`'s `17-6d-prose.patch`), applied
  through the index before any other edit, its tree ab2fa9e8 as predicted.

  The rows. `readme-examples.spec.ts` gains Case A and Case B, eval-template 1148 to 1150, and its
  Coverage header names both; `README_TS_BLOCKS` stays 3. The prompt's rows R-1 to R-5 and S-1,
  measured Claude-side on bundles built from 4b67235, gave the same results here. The first run of
  Case A was red, and the miss was the spec's: an options row written as a spread with a getter
  beside it is compiled by the spec's transform to `Object.assign`, which calls the getter while the
  row is built; the getter is now defined with `Object.defineProperty` (the pack's `probes.md`, runs
  0 and 0b). Jest loads its own jsdom, 26.1.0, not the root's 30.0.1, which S-1 named; the pack's
  `srcdoc-30.log` reads S-1's attribute under 30.0.1, with the same value. 13 probes, each predicted
  in writing before its run, applied alone, reverted by `git apply -R`, each target's hash equal
  before and after: Case A red under 12, Case B under 1, each at the arm predicted, no miss.

  § 3.8 read against the built `types/zvenigora-ng-eval-template.d.ts`, SHA-256
  4c345c22a32cc9ac6a2c91ea5d4d2a37ac20727bc3048416b8514daf5e734edd. It carries four rows. Row 1:
  `renderTemplate` is typed
  `(template: CompiledTemplate, context?: object, options?: RenderTemplateOptions) => string`,
  synchronous, its context an optional `object`. The policy row: `TemplateErrorPolicy` is
  `'throw' | 'undefined' | ((error: unknown) => unknown)`, member for member `eval-forms`'
  `ExpressionErrorPolicy` in `error-policy.ts`. The code row: `TemplateProblem`'s `code` is a
  `string`. The option row: each of the ten keys of `CompileTemplateOptions` and the two of
  `RenderTemplateOptions` is optional. The other rows are behaviour, which a type does not carry,
  held by their own witnesses: that the render reads a caller's `EvalContext` through (T4g) and
  parses nothing (step 5's parse-count row); "a function policy that throws stops the render with
  its own throw"; the unwind after each macro (T4e); a `Promise` refused as a value and as a
  condition (step 5's rows, and its review's M-3); an unknown tag, an unknown option and each
  refusal of § 8, refused today; and the list of codes, documented as open under Problem codes. The
  `.d.ts` contradicts none.

  Recorded and not fixed: 17-6b's review's M-7, that `SECURITY.md` does not name `eval-template`,
  which step 8's `SECURITY.md` change adds; and 17-6c's R4, a name write through `this` with the
  option off under `caseInsensitive`, which lands on the copy, while the limit's member-write
  sentence speaks of a nested object; and its R5, a refusal through a host function's argument, so
  the list of refusals is not every refusal, which it does not claim. This commit opened and fixed
  no register entry.

  The review (the pack's `review.md`) ran once, alone, after the green gate, on the tree with this
  Outcome's first form written, and found no Critical and no shipped sentence false. Its one fix
  round folded in two measured one-line findings, each in no package. I-1: the plan's status line
  still said step 6 was next, the only such line `git grep` found; it now says steps 1 to 6 done,
  step 7 next. I-2: the in-flight sentence named A72 and A73 and not
  [A71](../backlog-retired.md#a71),
  which 1f70581 opened from step 4's review; it now names all three. Recorded and not fixed, each
  read or reasoned, not measured: M-1, no row runs a proxy's trap as the options, which the new
  item's "such as" covers and the code's path, with no `catch`, keeps; M-2, § 3.5's new sentence
  names the `caseInsensitive` copy, which § 3.5 does not introduce, and its "such as" follows the
  reads rather than the caller's code; M-3, "the list under Rendering" may read as the policy list,
  and the two pointers name each other, while each place states the behaviour; M-4, an SVG
  `<animate>` whose `values` animate an `href` may hold a URL the escaping limit does not name,
  untested, since jsdom runs no SMIL; and M-5, 17-6c's R4, above, has no register entry.

  The gate on the final tree runs seven projects: `eval-core` 3566, `eval-signals` 478, `eval-forms`
  394, `eval-rules` 618 and `demo` 27, unchanged, and `eval-template` 1150, up 2 from 1148;
  doc-links 486 files, 3646 links, 0 dangling, read after the last prose edit; release-tags 58
  rows, 68 tags, all annotated, 0 failing.

  Ships in `eval-template` 0.1.0, under the CHANGELOG's `[Unreleased]`.

**Claim → witness, 17-6e** ([SR21](../standing-rules.md#sr21)). The sentences
[A74](../backlog-retired.md#a74)'s fix adds to `## Limits`, as the third re-cut has them: one in
the `contextReadOnly` limit and three in the limit for the option off, where the first patch had
two. Each was written from rows measured before it was written (the pack `ma74b`'s
`claude-rows.log`, for the arrow function's parameter `arrow.log`, and for the refusals the
object's value does not decide `claude-rows-3.log`). A title in quotes is a case of
`src/lib/readme-examples.spec.ts` unless another file is named, each checked by script against the
literals of that spec. "The new case" is "a write through this: refused as a member write under
contextReadOnly; with it off written to the object, never to an arrow function's parameter, or
refused where the object's value is undefined, over a plain object, a class instance and a
Registry in both modes"; its arms (a) to (d) are its four assertions, each over rows measured on a
context of their own before any is asserted, and P1 to P11 are the pack's probes (`probes.md`).

| README sentence | Witness |
| :--- | :--- |
| A write through `this` is a write to a member: `{{ this.x = 5 }}` fails too | The new case, arm (a): under `'throw'` `{{ this.x = 5 }}` gives `Cannot assign to member 'x': …` over a plain object, a class instance and a `Registry` in both modes, the caller's `x` 1, a `Registry`'s read by `get`, and so does `{{ ((x) => this.x = 5)(1) }}`, inside an arrow function whose parameter is `x` (P1). Its contrast, `{{ this.y = 1 }}` under `caseInsensitive`, names `'undefined'` and is not asserted: that is [A75](../backlog-retired.md#a75)'s defect, not a contract |
| Over a plain object, a class instance or a `Registry`, a write through `this` goes to that object, never to an arrow function's parameter: to the object, to the copy under `caseInsensitive`, or into the `Registry` | "To the object, to the copy, or into the `Registry`": the new case, arm (b), `{{ this.x = 5 }}\|{{ x }}` over each shape in both modes, the caller's `x` 5 case-sensitively over all three, and under `caseInsensitive` 1 over a plain object and a class instance, whose copy is written, and 5 by the `Registry`'s `get`; under `caseInsensitive` `{{ this.X = 7 }}\|{{ x }}` over a plain object prints `7\|7` (P2a, P2b, P6). "Never to an arrow function's parameter": arm (d), the option off over each shape in both modes, `{{ ((x) => this.x = 5)(1) }}\|{{ x }}` and `{{ ((x) => this.x = 5)(undefined) }}\|{{ x }}` landing as in arm (b) (P8, which answers a pushed scope first) |
| `{{ this.x = 5 }}\|{{ x }}` over `{ x: 1 }` prints `5\|5`, and so does `{{ ((x) => this.x = 5)(1) }}\|{{ x }}`, where `{{ ((x) => x = 5)(1) }}\|{{ x }}` prints `5\|1` | Arm (b)'s `5\|5` over each shape in both modes (P2a, P2b, P6 move its state slots); arm (d)'s `5\|5` for the arrow function (P8) and `5\|1` for the name write in it, the caller keeping `x` 1 (P9, which sends a name write past the scope) |
| `eval-core` may refuse such a write, and it does, in either case mode, where the object's value for the name is `undefined`, such as for a name the object does not hold: a refusal is a failure, and `{{ this.y = 1 }}` fails where `{{ y = 1 }}` writes `y` | The `undefined` rows, the new case, arm (c): `{{ this.y = 1 }}` under `'throw'` gives `Write to the evaluation context is blocked for security reasons` over each shape in both modes, and the caller's store holds no `y` and keeps `x` 1 (P3, P5b); case-sensitively `{{ this.X = 7 }}` over a plain object, the same (P3, P5b); `{{ this.u = 3 }}` over `{ x: 1, u: undefined }`, the same in both modes, a name the object holds whose value is `undefined` (P5a, the value rule's own probe; P3, P5b); and the value is the object's, not the name's in the expression: arm (d)'s `{{ ((y) => this.y = 1)(0) }}`, refused the same way though `y` is `0` where it is written, and its `((x) => this.x = 5)(undefined)` row, written though `x` is `undefined` there (P8). "May refuse": arm (c)'s contrast rows, case-sensitive, refusals the object's value does not decide: `{{ this.toString = 5 }}` over `{ x: 1 }` and over a class instance, `Access to dangerous property "toString" is blocked for security reasons`, `x` 1, though the object's value there is a function (P10, the blocklist); `{{ this.g = 5 }}` over a class instance whose getter `g` has no setter, `Failed to set property "g": …`, `g` 1 (P11). "A refusal is a failure": `[{{ this.y = 1 }}]` with `{ onErrorPrint: '?' }` and no `onError` prints `[?]` over each shape in both modes (P3, P4, P5b). The contrast, `{{ y = 1 }}\|{{ y }}`, prints `1\|1` over each shape in both modes (P7); T4c's rows for `fresh = 1` with the option off, a name write of a name the context lacks |

**17-6e, A74's fix** (its own commit after the step, before step 7; `ng-eval-ma74b.zip`, the pack
`ma74b`). The README's two write limits name a write through `this`: with `contextReadOnly` on it
is a write to a member, `{{ this.x = 5 }}` failing too; with it off it goes to the object, never to
an arrow function's parameter, and `eval-core` may refuse it, as it does where the object's value is
`undefined`, a refusal being a failure. The README, the register, the history, the in-flight paragraph and this plan's status
line, § 4 row and § 3.5 sentence were written Claude-side as an exact patch, `ma74b-prose.patch`,
applied through the index before any other edit, its tree a59adc33 as predicted, and not reworded.
Its sentences were written from rows Claude measured on bundles built from 9144739,
`eval-template` `01132b53…` and `eval-core` `e37e53f3…`, Node 22 (`claude-rows.log`, from
`rows.mjs` and `rows2.mjs`); the new case, run from source under Jest, gave the same results here,
green on its first run.

The review stopped that first patch on a Critical, C1 (below): its limit for the option off put a
write through `this` where a name write goes, which is false inside an arrow function whose
parameter shares the name. Claude re-cut its own text, `ma74b-recut.patch`, for a miss in its own
pre-flight, which had measured no arrow function; the re-cut is not a fix round. It changes the
README's limit for the option off, § 3.5's sentence and the retired A74 entry, and nothing else.
It was applied through the index over the first patch, after this record was saved as a patch
against the index and before it was staged again; the tree was 20c6b4f5, as predicted, and the text
was not reworded. The re-cut keeps the opening entry's body and its Verified paragraph in the retired
entry, as history, which answers the review's M2. One clause of the same claim was left in the
register's A74 index row ("written where a name write is, and for a name whose value is `undefined`
`eval-core` refuses it"), which the re-cut did not reach; reported before the gate, it was re-cut
the same way by a second patch, `ma74b-recut2.patch`, applied through the index: `docs/backlog.md`'s
blob 49fca664 as predicted, and Claude's text alone, 20c6b4f5 with that patch, the tree e89017a7,
rebuilt here in an index of its own.

The second review stopped the commit again, on a Critical against Claude's text (below): the
sentence that a write through `this` lands on the object wherever the object's value for the name
is not `undefined` was false for a name `eval-core` blocks. Under the 2026-11-25 agreements, 1 and
4, a second review that still stops the commit means the text is cut to the contract, the finding
recorded, and the commit made, with no third review. Claude's third re-cut, `ma74b-recut3.patch`,
does that in the README, § 3.5, the A74 index row and the retired entry: `eval-core` may refuse such
a write, and the `undefined` rule is one of its refusals. It was applied through the index as the
second was, after this record was saved as a patch against Claude's tree e89017a7
(`record-wip-3.patch`): `docs/backlog.md`'s blob afd07220 as predicted, and Claude's text alone,
e89017a7 with that patch, the tree ee3daf45, rebuilt in an index of its own; the real index
differs from it only in this plan and the spec. Nothing was reworded.

"Where the object's value is `undefined`" is `EvalContext.getThis`'s rule. A write through `this`
takes its receiver from `getThis`, which answers the context's original for a key only when the
original's value for it is not `undefined`; with no receiver, `resolveMemberTarget` gives the
context itself, and `safeSetProperty`'s `refuseContextWrite` refuses it. So `{{ this.u = 3 }}` over
`{ x: 1, u: undefined }` is refused as `{{ this.y = 1 }}` is, which a rule by presence would not
refuse: the README's "such as for a name the object does not hold" gives an example, not the rule.
`getThis` reads the original and the prior scopes, never a pushed scope, which is why the write goes
to the object inside an arrow function whose parameter shares the name, and why the value tested is
the object's: `((y) => this.y = 1)(0)` is refused and `((x) => this.x = 5)(undefined)` writes. A name
write is scope-first (`assignToBinding`), so `((x) => x = 5)(1)` writes the parameter; `eval-core`
records the difference at its own layer as [A56](../backlog.md#a56). Under `caseInsensitive` the key
is first resolved by `getKey`, which gives `undefined` for a key bound to `undefined`, so the same
test is asked with no key, A75's path; P5a, which answers by presence instead of value, therefore
turns the case-sensitive row red and leaves the case-insensitive one refused. With the option on,
the policy is asked before the write, so the refusal is the template's own, `Cannot assign to
member …`, inside an arrow function as well. The `undefined` rule is not `eval-core`'s only refusal
of such a write: `resolveMemberTarget` refuses a blocked name before `getThis` is asked, and
`safeSetProperty` asks again before it assigns, so `{{ this.toString = 5 }}` is refused though a
plain object's or a class instance's value there is the inherited function; and an object may
refuse the assignment itself, as a getter with no setter does, which `safeSetProperty` reports as
`Failed to set property …`. Hence "may refuse".

`readme-examples.spec.ts` gains the new case, after the name-write case, and its Coverage header's
`## Limits` paragraph names it; `README_TS_BLOCKS` stays 3: eval-template 1150 → 1151, the other
projects unchanged. After the re-cut the case is renamed to the title above. Arm (a) gains
`{{ ((x) => this.x = 5)(1) }}` over each shape in both modes, and arm (d) is new, the option off,
four rows over each shape in both modes: `{{ ((x) => this.x = 5)(1) }}|{{ x }}` and
`{{ ((x) => this.x = 5)(undefined) }}|{{ x }}` print `5|5` and land as in arm (b);
`{{ ((x) => x = 5)(1) }}|{{ x }}` prints `5|1`, the caller unchanged; and
`{{ ((y) => this.y = 1)(0) }}` is refused, the caller keeping `x` 1 and holding no `y`. Each was
predicted from `arrow.log` and was green on its first run. After the third re-cut arm (c) gains its
contrast rows, case-sensitive, the option off, under `'throw'`, each on a context of its own:
`{{ this.toString = 5 }}` over `{ x: 1 }` and over a class instance, refused as a dangerous
property, `x` 1; and `{{ this.g = 5 }}` over a class instance whose getter `g` has no setter, whose
outcome starts `THREW Failed to set property "g"`, `x` and `g` 1. They were predicted from
`claude-rows-3.log` and were green on their first run; the title is unchanged, and eval-template
stays at 1151.

Probes. The first patch's nine, P1 to P7 with P2 and P5 each in two forms (the pack's `P1.patch` to
`P7.patch`, their SHA-256 in `probes.md`), each predicted in writing before any ran, applied alone,
reverted by `git apply -R`, each target's SHA-256 equal before and after: each turned red what its
prediction names, with no miss, and every arm is red under at least one; P2a and P2b also turn red
the seven existing cases that pin the `caseInsensitive` copy, as predicted. One reading note: P2b's
red in Case A is reported at line 282, the `thrower` that raised it, since the contrast's
`renderTemplate` call is not inside an `expect`. After the re-cut all nine were run again, since
each prediction names the line of its red and every line of the case moved, and two were added for
arm (d), each predicted in writing before it ran (`probes.md`'s second part, `probe2-*.json`): P8,
`EvalContext.getThis` answering a pushed scope that holds the key before the original, turns red
arm (d)'s eighteen write-through-`this` rows, the two `this.x` rows printing `5|1` and the
`this.y` row printing `1`; P9, `assignToBinding` never writing a pushed scope, turns red its six
`((x) => x = 5)(1)` rows, `5|5`, and the arrow-parameter case at line 463, as predicted. P1's
re-run adds the six arrow rows of arm (a); the other eight re-runs gave the same failing titles and
rows as their first runs, by script, at the moved lines. No miss in the eleven runs. For the
contrast rows, two more, predicted in writing before they ran (`probes.md`'s third part,
`probe3-*.json`): P10, `isDangerousProperty` answering false for `"toString"`, turns red the two
`this.toString = 5` rows, which print `5`; and P11, `safeSetProperty` swallowing a write the object
refuses, turns red the getter row, which prints `5`. P10 changes the blocklist rather than its read
in `resolveMemberTarget` alone, since `safeSetProperty` reads it again before it assigns, and a
probe of one read would leave the refusal in place. No earlier probe was re-run: the contrast rows
give under each of them what they give without it, or sit in an arm the probe leaves unobserved,
so only their lines moved, by 20. No miss in the three runs. A74 is retired to
[`backlog-retired.md`](../backlog-retired.md#a74), its index row repointed and A75's two links with
it; `backlog-history.md`'s *Unreleased* row closes it, live 40 → 39, closed 109 in all; and
`backlog-in-flight.md`'s Phase 17 paragraph names A75 and A74.

The gate on the final tree runs seven projects: `eval-core` 3566, `eval-signals` 478, `eval-forms`
394, `eval-rules` 618 and `demo` 27, unchanged, and `eval-template` 1151, up 1 from 1150;
doc-links 486 files, 3669 links, 0 dangling, read after the last prose edit; release-tags 58 rows,
68 tags, all annotated, 0 failing (`gate-3.log`, after `gate.log` and `gate-2.log` on the earlier
trees). Ships in `eval-template` 0.1.0, under the CHANGELOG's
`[Unreleased]`, whose entry is unchanged: its clause that with `contextReadOnly` on a write is
refused where the render's context is asked holds for a write through `this`, arm (a).

**17-6e's review.** The `code-reviewer` ran once, alone, after the first patch's green gate, on the
full diff against 9144739 (`review.md`). It found one Critical, C1, against the text of Claude's
patch: the limit for the option off put a write through `this` where a name write goes, and said
that `eval-core` refuses it for a name whose value is `undefined`, and inside an arrow function
whose parameter shares the name both were false. It was measured on the gate's dist
bundles, `eval-template` `01132b53…` and `eval-core` `e37e53f3…`, Node v26.4.0, under
`onError: 'throw'`, the option off and on, over each shape in both modes (`arrow.mjs`, with
`arrow-hooks.mjs`, into `arrow.log`): `{{ ((x) => this.x = 5)(1) }}|{{ x }}` prints `5|5` and
writes the object where `{{ ((x) => x = 5)(1) }}|{{ x }}` prints `5|1`;
`((x) => this.x = 5)(undefined)` writes; and `((y) => this.y = 1)(0)` is refused, while
`((y) => y = 1)(0)` writes the parameter. With the option on every such row is refused as a member
write, so the `contextReadOnly` sentence held. The same claim stood in § 3.5, in the retired A74
entry, and in this record's first text, rows 2 and 3 and its summary. As the prompt said for a
finding against Claude's text, the commit stopped, unreworded, and no fix round was run. The re-cut
above answers it: the sentences now say the write goes to the object, never to an arrow function's
parameter, and is refused where the object's value is `undefined`, and arm (d) witnesses them, with
P8 and P9 as its probes. Two Minors: M1, `probes.md`'s target hashes were of the CRLF working-tree
files and did not say so ([SR47](../standing-rules.md#sr47)), now said below its first table; M2,
the retired A74 entry dropped the opening entry's Verified paragraph, which the re-cut restores.

The second review ran once, alone, after the re-cuts' green gate (`gate-2.log`), on the full diff
against 9144739 (`review-2.md`). It found the arrow-parameter claim true on every path it measured
(a nested arrow, an arrow called after its parameter's call returned, a parameter spelled in
another case, `+=` and `++`), recounted every `probe2-*.json` against `probes.md`, and checked the
register and this record's quotations. It found one Critical, C1, again against Claude's text: "Where
the object's value for the name is not `undefined`, it lands on the object" was false for a name
`eval-core` blocks. Measured on the same bundles (`review2-paths-b.mjs` into `review2-paths-b.log`),
case-sensitively over `{ x: 1 }` and over a class instance, `{{ this.toString = 5 }}` and
`{{ this.constructor = 5 }}` are refused as dangerous properties, though the object's value there
is a function. Its answer is the cut to the contract under agreements 1 and 4, above
(`ma74b-recut3.patch`, Claude's text tree ee3daf45): `eval-core` "may refuse" such a write, and the
`undefined` rule is one refusal. No third review runs. Its Minors: M1, a getter with no setter
refuses `{{ this.g = 5 }}` over a class instance though its value is 1; the new text's "may refuse"
covers it. The README's earlier "A name write lands on the object" has the same gap, since
`{{ g = 5 }}` throws the same way; it is recorded here and not fixed. M2, the same claim stood
unqualified in § 3.5, the retired entry's "The fix", and the A74 index row; the third re-cut answers
it in all four places, the README included. M3, the claim → witness row for the refusal needed a
contrast: arm (c)'s `this.toString` and getter rows, with P10 and P11 as their probes.

Before the commit, each sentence the third re-cut adds was checked mechanically against
`claude-rows-3.log`, `arrow.log`, `claude-rows.log` and the case, not reviewed: none is shown false.
One reading is recorded. The retired entry's "over a class instance a getter with no setter refuses
`this.g = 5`" holds case-sensitively, the getter's refusal. Under `caseInsensitive` the copy holds
no getter, and the write is refused by the `undefined` rule instead (`claude-rows-3.log`'s
`ci true getter` row): refused in both modes, by the getter in one.

### Step 7 — The demo pages

**Files**: under `apps/demo/src/app/`, `features/template/` (new: three `*.example.ts` and their
`*.example.spec.ts`), one `*.example.ts` and its spec under `use-cases/`, `registry.ts`, `app.ts`,
`app.spec.ts`, `footer.ts` and `footer.spec.ts`; `apps/demo/project.json`; the root
`eslint.config.mjs`; 17-7b's Outcome and progress sweep: this plan, `CLAUDE.md`, `ROADMAP.md`,
`docs/README.md`, `docs/backlog-in-flight.md` and `docs/release-history.md`.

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
  with LF endings; its entry's `readme` names a heading of `modules/eval-template/README.md`, which
  step 6 wrote; its summary states what the example does and nothing more. Which three features
  and which use case are chosen at this step's gate, from step 6's README.
- **The lint boundary**: the `scope:demo` constraint in the root `eslint.config.mjs` gains
  `scope:template`. It is a root configuration, so the full gate reads it, not lint alone.
- **The footer**: `project.json`'s build `assets` copy `modules/eval-template/package.json` to
  `packages/eval-template/`; `footer.ts`'s `FOLDERS` and `footer.spec.ts`'s list gain the folder.
  The manifest is copied, not aliased (§ 9).
- **The navigation**: `app.ts`'s `FEATURE_GROUPS` gains `features/template` with its title, and
  `app.spec.ts`'s list of group titles gains it.
- **The source**: the demo compiles `eval-template` through its `tsconfig.base.json` alias, with
  `isolatedModules: false`, as step 2 measures.
- **The README link** is step 8's: the README links the site from its first release, 0.1.0.

**Exit criteria**: the gate green, with `demo`'s count up by the four smoke cases and by any row
the footer's and the navigation's specs gain, each counted in the Outcome, and the four
libraries' counts and `eval-template`'s unchanged; `git status --porcelain modules/ tools/` empty;
a cited build of `demo` from a deleted `.angular`; the maintainer's reading of the four pages under
`npx nx serve demo`. The site does not change until the workflow is next started, which is
step 9's.

**The wrong implementation**: a page whose example is not its README section's code, which the
registry's cases do not catch; so the review reads each example beside the section its entry
names.

- **Outcome** (2026-12-05, Revision 9). The demo pages, in two commits: 17-7a (da42b1c) and 17-7b.
  Chosen at the gate, which 17-7a's prompt answered: three feature pages under
  `features/template/`, for the README's Quick start (`quick-start`), its section's template in
  code, rendered over the data box's context; Problem codes (`problem-codes`), which compiles the
  expression box's text with the data box as `compileTemplate`'s options and lists each problem's
  `code`, `offset` and `message`; and Rendering — `renderTemplate` (`rendering--rendertemplate`),
  which renders the expression box's text over the data with an `onError` function and
  `onErrorPrint` set to `?`. The use case, `use-cases/survey-message`, compiles the data's
  `template` under `colonIdentifiers`, renders it over the data's `answers`, keyed `name` and
  `Q1:1`, binds the result to an element's `innerHTML`, and links Compilation — `compileTemplate`
  (`compilation--compiletemplate`). The lint boundary, the footer and the navigation are as § 9
  says; every place § 9 names was there, and § 9 needed no correction. `demo` 27 → 31, one smoke
  case per page; the footer's and the navigation's specs each gained a list element and no row.
  The gate on 17-7a ran seven projects: `eval-core` 3566, `eval-signals` 478, `eval-forms` 394,
  `eval-rules` 618 and `eval-template` 1151, unchanged, and `demo` 31; doc-links 494 files, 3669
  links, 0 dangling, read again on the committed tree; release-tags 58 rows, 68 tags, 0 failing.
  `git status --porcelain modules/ tools/` was empty, and the gate's build of `demo`, from a
  deleted `.angular`, was green. The `code-reviewer` read the root `eslint.config.mjs`'s diff
  alone and found nothing. The maintainer read the four pages under `npx nx serve demo` before
  the commit. The step fixed no register entry and opened none. The root `README.md`'s "the four
  packages' examples" and "fifteen feature pages and four use cases" describe the site, which does
  not change until step 9's deploy; step 8 takes them up, as its bullet says. This bullet and the
  progress sweep are 17-7b's.

### Step 8 — The release commit

**Files**: `modules/eval-template/package.json`, `CHANGELOG.md` and `README.md` (the demo link
in place of the "not published" paragraph, and `## Install`'s first sentence), `SECURITY.md`,
`CONTRIBUTING.md`, `tools/published-links.txt` (checked, no line), the root `README.md` and
`CHANGELOG.md`, `docs/release-history.md`, `CLAUDE.md`; `docs/backlog.md` (read, no line: its
Publication status is step 9's), `docs/backlog-history.md` (the *Unreleased* row), this plan, and
the progress sweep's `ROADMAP.md`, `docs/README.md` and `docs/backlog-in-flight.md`: the
`eval-rules` release commit's list (8b8f577), adapted. Added by Revision 4:
`docs/standing-rules.md`, whose SR12 says "All four packages are published", false once a fifth is.

- The version becomes 0.1.0 and the CHANGELOG heading is dated by
  [CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing), whose table and publish commands
  gain the fifth package; Releasing is followed for a first release.
- The README links the demo site, as Releasing's step 1 says, in place of its "not published"
  paragraph, and `## Install`'s "The package is not on npm yet" gives way to the install command,
  in a code span, since the README's fences are `ts` only; each sentence has a row in this step's
  claim → witness table, below, which joins step 6's.
- `SECURITY.md` names the package, and its change gains rows in that table. The root `README.md`
  and `CHANGELOG.md` list the package, and the root README's demo paragraph no longer counts the
  packages or the pages, a count that a page added would make false again.
- `docs/release-history.md` gains the release's line, and `CLAUDE.md` says 0.1.0 is released,
  pending publish; its "Published at" version is step 9's, and so are the sentences that count
  the packages published: `CLAUDE.md`'s "What this is" and "Published is a constraint",
  `docs/backlog.md`'s Publication status preamble, and `CONTRIBUTING.md`'s
  `npm access get status` sentence.

**Exit criteria**: the gate green on the committed tree; the README counts still pinned; each line
under the dated heading checked again under [SR45](../standing-rules.md#sr45); the review finds no
shipped sentence wider than its witnesses.

**Claim → witness, 17-8a** ([SR21](../standing-rules.md#sr21)). The sentences the release adds to
the README, the CHANGELOG and `SECURITY.md`. A `SECURITY.md` sentence taken from the README's
`## Limits` keeps that sentence's witness in step 6's tables (17-6c, 17-6d, 17-6e), and a title in
quotes is a case of `src/lib/readme-examples.spec.ts` unless another file is named.

| Sentence | Witness |
| :--- | :--- |
| README: the demo site runs examples of this package in the browser, each page with a link to the README section that documents it | `apps/demo/src/app/registry.ts`' four entries whose `readme` is this README, at `quick-start`, `problem-codes`, `rendering--rendertemplate` and `compilation--compiletemplate` (step 7); `registry.spec.ts`, "links each entry to a heading of its README". The site serves them from step 9's `Pages` run |
| README `## Install`: `npm install @zvenigora/ng-eval-template @zvenigora/ng-eval-core` installs it with the package it is built on | The manifest's `name` and its `@zvenigora/ng-eval-core` peer; the registry holds the package from step 9's publish, read with `npm view` |
| CHANGELOG `[0.1.0]`: the first release, text with macros, each macro an `eval-core` expression, compiled once and rendered to a string | The Quick start case, "prints Ann's unread count from the #if branch, and Bob's #else branch"; `render-template.parse-count.spec.ts`, "compiles each expression of a template once, and two renders of it parse and compile none" |
| `SECURITY.md`: the package evaluates through `eval-core` | `render-template.ts` imports `EvalState` and `call` from `@zvenigora/ng-eval-core`; the manifest's peer |
| `SECURITY.md`: `eval-template` adds a write policy described below | The new bullet under Write policies |
| `SECURITY.md`, Write policies: with `contextReadOnly` on, the default, the render's context refuses a name write other than an arrow function's parameter; where `eval-core` asks it, a member write, `this` among them, and a call of a built-in in `eval-core`'s table of writers, unless the object is one the expression made; each refusal a failure `onError` handles; a caller's `EvalContext` not rendered under the option; other routes not asked, with A64's link | The README's `contextReadOnly` limit and its limit on other routes: 17-6c's rows for each clause, and 17-6e's arm (a) for `this`; `template-options.ts`' default `contextReadOnly: true` |
| `SECURITY.md`, Write policies: implemented in `template-context.ts`, pinned by `render-template.spec.ts`, `template-context.spec.ts` and `readme-examples.spec.ts` | `template-context.ts`' `checkMemberWrite` override and its name refusal; the three specs hold the cases 17-6c's and 17-6e's rows cite |
| `SECURITY.md`, Documented limits: escaping guards against data, not the author; five characters escaped in a value macro's value under `output: 'html'`, other than a #raw macro's, the template's own text and `onErrorPrint` printed as written; an escaped value inert only in element text other than a script or style element's, and in a quoted attribute that is not a URL, an event handler, a style or an iframe's srcdoc | The README's escaping limit: 17-6c's rows and 17-6d's Case B for `srcdoc` |
| (Not a sentence) `tools/published-links.txt` | Checked, no line: the README's new link is not a link into the repository, and `SECURITY.md` is not a package README |

- **Outcome (2026-12-06).** Done with one commit, 17-8a: Claude's exact patch, applied, gated and
  committed by Claude Code (Opus), which ran the `code-reviewer` once; no code changes. The version
  is 0.1.0, and `[Unreleased]` moves under `[0.1.0] - 2026-12-06`, npm's UTC date for a publish
  before 2026-12-07 00:00 UTC; the post-publish commit corrects it if npm's differs. The README
  links the demo site in place of its "not published" paragraph, and `## Install` gives the install
  command in place of "The package is not on npm yet", a sentence this step's bullet did not name
  and Claude's pre-flight found; each has a row in the table above. `SECURITY.md` names the package
  in its opening, and gives it a bullet under Write policies and one under Documented limits, each
  sentence taken from the README's `## Limits`: 17-6b's review's M-7. `CONTRIBUTING.md`'s Releasing
  lists and publishes the fifth package, its two counts of the packages are count-free, and its
  `npm access get status` sentence names the four it was read for. The root `README.md` lists and
  installs the package and says "the libraries below" for "four", and its demo paragraph counts
  neither packages nor pages, which describes the site after step 9's deploy; the root
  `CHANGELOG.md` lists it, and `CLAUDE.md`'s rule on the root changelog is count-free. SR12 no
  longer counts the packages published: a published package's exported symbols are its contract,
  Claude's wording, which the maintainer approved in the reviewing chat. `tools/published-links.txt`
  gains no line. `CLAUDE.md` says 0.1.0 is released, pending publish; its "Published at", its "What
  this is" and its "Published is a constraint", with `docs/backlog.md`'s Publication status
  preamble and `CONTRIBUTING.md`'s `npm access get status` sentence, are step 9's. The gate on
  17-8a: `eval-core` 3566, `eval-signals` 478, `eval-forms` 394, `eval-rules` 618, `demo` 31 and
  `eval-template` 1151, 7 projects; doc-links 494 files,
  3680 links (3668 at 1a08f86), 27 published, 0 dangling; release-tags 58 rows, 68 tags, 0 failing.
  The step fixed no register entry and opened none.
  The review (the pack's `review.md`) ran once, alone, after the green gate, and found no Critical
  and no shipped sentence false. M1, `CONTRIBUTING.md`'s "the demo may depend on the first four",
  false since step 7 (`eslint.config.mjs` gives `scope:demo` all five libraries' tags), is folded
  into this commit under SR31 as the one fix round: "on each library",
  gated in the pack `m17-8a2`. The other Minors are recorded and not fixed: M2,
  `SECURITY.md`'s write-policy bullet drops the README's store shapes, measured and not false; M3,
  its escaping bullet does not name the five characters; M4, the two READMEs' demo sentences
  describe the site after step 9's deploy; M5, this Outcome's "once" holds only without a second
  review; M6, `CLAUDE.md`'s list of depth-mark unwinds lacks `eval-template`'s `render-template.ts`;
  M7, A64's Package line lacks the template.

### Step 9 — The post-publish record

The Publication status row with its annotated tag, the roadmap's Phase 17 row, `CLAUDE.md`'s
package list and "Published at" version, the register history's *Unreleased* row made the
release's, and the phase's row in [`docs/release-history.md`](../release-history.md), which holds
what `CLAUDE.md` held of the release history until 2026-11-14. Then the maintainer starts the
`Pages` workflow from `master` and reads the footer
([CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing), step 7). `CLAUDE.md`'s "What this
is" and "Published is a constraint" say five packages are published, `docs/backlog.md`'s
Publication status preamble counts the fifth, and `CONTRIBUTING.md`'s `npm access get status`
sentence names it once it reads `public` (step 8's Outcome).
**Exit criterion**: `release-tags.mjs` green with the row present.

- **Outcome (2026-12-06).** Done with one commit, 17-9a: Claude's exact patch, applied and gated by
  Antigravity; no file under `modules/` or `tools/` changes, so no code review
  ([SR33](../standing-rules.md#sr33)). `eval-template` 0.1.0 is on npm, published
  2026-12-06T15:10:47.012Z, so the CHANGELOG heading's 2026-12-06 stands and nothing under
  `modules/` changes; `latest` is 0.1.0, and `npm access get status` reads `public`. Claude built
  `eval-template` from 384c9ca's tree and compared it with the published tarball: its seven files
  are equal file for file, the README, the CHANGELOG and the source map's embedded sources after
  the CRLF line ends of the maintainer's autocrlf checkout. npm also lists `0.0.0-stage`, created
  at 15:09:31Z and described as a placeholder for staged publishing: npm's, not a release of this
  repository, recorded in the row's notes with no tag. The maintainer tagged 384c9ca, annotated,
  `eval-template@0.1.0`. Publication status gains 0.1.0's row, first, its preamble no longer counts
  the packages, and its tag paragraph reads fifty-nine and sixty-nine. The register history's
  *Unreleased* row becomes 0.1.0's (384c9ca, 33 → 39), and a new *Unreleased* row opens empty
  (39 → 39). `CLAUDE.md`'s "What this is" and "Published is a constraint" no longer count the
  packages published, and `eval-template` gains its "Published at"; `CONTRIBUTING.md`'s
  `npm access get status` sentence reads "each package". 17-8a's review's M6 and M7 ride here:
  `CLAUDE.md`'s depth-mark unwinds name `eval-template`'s `render-template.ts`, which unwinds after
  each expression it evaluates, and A64's Package line, in its entry and its index row, adds
  `template`. The "pending publish" statuses read published 2026-12-06, step 10 next. The `Pages`
  deploy and the footer read follow the push; step 10 records them. The gate on 17-9a:
  `eval-core` 3566, `eval-signals` 478, `eval-forms` 394, `eval-rules` 618, `demo` 31 and
  `eval-template` 1151, 7 projects; doc-links 494 files, 3682 links
  (3680 at 384c9ca), 27 published, 0 dangling; release-tags 59 rows, 69 tags, all
  annotated, 0 failing. The step fixed no register entry and opened none.

### Step 10 — The retrospect

§ 9 and § 10: the contract after it landed, each P-1 use and whether it stood, each prediction
that missed, and the rules that stand ([SR7](../standing-rules.md#sr7)).

- **Outcome (2026-12-06).** Done with one commit, 17-10a: Claude's exact patch, applied and gated by
  Antigravity; no file under `modules/` or `tools/` changes, so no code review
  ([SR33](../standing-rules.md#sr33)). After 17-9a's push the maintainer started the `Pages`
  workflow from `master`, and the reviewing chat read the site in his browser on 2026-12-06. The
  footer says "Built from commit 71ca2de." and lists `@zvenigora/ng-eval-template` 0.1.0 among the
  packages, and the navigation holds the four template pages, each of which renders: the quick start
  prints "Hello, Ann! 3 new."; the problems page lists `branch-order` at 21, `prototype-name` at 42
  and `comma` at 58; the error policy prints "ANN has 3 items."; and the survey message shows the
  data's `name`, `<b>Ann</b>`, escaped before `[innerHTML]`, as designed. The site's routes are hash
  routes, `#/features/template/quick-start`. § 9 is the contract after this lands, and § 10 the
  retrospect: P-1 was used 15 times (§ 10.2), and [SR51](../standing-rules.md#sr51) already holds
  it. One rule is promoted, [SR52](../standing-rules.md#sr52), prose that does not count what a
  release changes, its text approved by the maintainer in the reviewing chat; the working agreements
  of 2026-11-25 stay agreements (§ 10.5). Two count words false now, in files this step changes, are
  corrected ([SR31](../standing-rules.md#sr31)): `docs/README.md`'s "all three libraries", for the
  standing rules, and `CLAUDE.md`'s "The two downstream libraries". At this phase boundary the
  maintainer chose the backlog batch ([SR48](../standing-rules.md#sr48)):
  [A70](../backlog-retired.md#a70),
  [A71](../backlog-retired.md#a71) and [A72](../backlog-retired.md#a72), for `eval-rules`' next
  release, so A72's
  status is no longer "not scheduled". No plan is active: `CLAUDE.md`, the skill and
  `docs/README.md` name none, and `ROADMAP.md`, `docs/README.md` and `docs/release-history.md` list
  Phase 17 as complete. The step fixed no register entry and opened none. The gate: `eval-core`
  3566, `eval-signals` 478, `eval-forms` 394, `eval-rules` 618, `demo` 31 and `eval-template` 1151,
  7 projects; doc-links 494 files, 3761 links, 27 published, 0 dangling; release-tags 59 rows, 69
  tags, all annotated, 0 failing.

## 5. Public API surface added

All from `@zvenigora/ng-eval-template`. Names are proposals until step 4 writes them; from 0.1.0
their shapes are bound ([SR12](../standing-rules.md#sr12)). A result and a problem are objects a
consumer reads and does not build, and the README says so.

| Symbol | Kind | Step |
| :--- | :--- | :--- |
| `compileTemplate`, `CompileTemplateOptions`, `CompileTemplateResult`, `CompiledTemplate`, `TemplateProblem` | Function and types | 4 |
| `renderTemplate`, `RenderTemplateOptions`, `TemplateErrorPolicy` | Function and types | 5 |

Shapes § 2 has fixed:

- `CompileTemplateOptions` holds ten keys: `start`, `end`, `output`, `nestedBlocks`,
  `nestedValues`, `colonIdentifiers` and `caseInsensitive`, the design's seven, and
  `contextReadOnly`, `stopOnErrorCount` and `maxNestedLevel`, from § 8 q1 and q5. Any other key
  throws.
- `compileTemplate` returns a `CompileTemplateResult`: the compiled template and no problem, or no
  template and at least one problem.
- A `TemplateProblem` is `{ code, offset, message }`, its `code` from a list documented as open.
- A `CompiledTemplate` is a handle with no public field.
- `RenderTemplateOptions` holds `onError` and `onErrorPrint`. Any other key throws.
- `TemplateErrorPolicy` is `'throw' | 'undefined' | ((error: unknown) => unknown)`.
- No error class is exported (Revision 8). A refused write throws a plain `Error`, and each of
  `renderTemplate`'s own refusals a `TypeError`, each told apart by its message.

Left to step 4, which writes the types: the field that tells the two forms of a
`CompileTemplateResult` apart, and the spelling of each `code`. The step's gate shows both before
they are exported. `eval-rules`' `CompileRuleResult` is written, and published in 0.1.0: its two
forms are told apart by `ok` (`modules/eval-rules/src/lib/compile-rule.ts`, `CompileRuleResult`).
Step 4 answered both (Revision 7): `ok`, and 21 codes, which the package README lists.

## 6. Verification gates

The gate of [SR8](../standing-rules.md#sr8), unfiltered, after every step. A green `test` is not a
type-check ([SR9](../standing-rules.md#sr9)): the specs' use of the public types is compiled by
`build` only through the barrel.

## 7. Risks

| Risk | What goes red |
| :--- | :--- |
| The search ends a macro somewhere the rule does not | Step 3's differential rows, against the oracle |
| The argument of § 3.3 misses a case no T1 text has | Nothing. The differential rows are the texts someone thought of; a text found later is a row added, and a patch if the search is late on it. The search cannot accept a text the rule refuses, since every end is confirmed |
| A hostile template makes compile slow | Step 3's cost rows, by parse count; step 4's rows at each bound |
| An engine error leaves `compileTemplate` as a throw | Step 3's and step 4's `RangeError` rows. An error of a kind no row has would leave it: `compileTemplate` converts the kinds it names, not every throw |
| A write reaches the host's object through a path T4c did not list | Step 5's 17 forms, and its four rows for the routes the policy is not asked about (`Map#getOrInsert`, a global regex's `lastIndex`, a `DataView`'s `setUint8`, an array iterator's `next`; [A64](../backlog.md#a64)); a path with no row is a gap, recorded |
| A caller takes the write refusal to cover their own `EvalContext` | Step 5's throw row: with `contextReadOnly` on, such a context is refused, with a message. With it off, the contrast row and the README sentence scoped to it |
| A host turns `contextReadOnly` off for a template an end user wrote | Nothing in the gate. The README states what that permits, and the default is on |
| A host sets `stopOnErrorCount` so high that a hostile template's problem list is the cost | Nothing in the gate: the option is the host's, and the README says what it bounds |
| A host forgets `colonIdentifiers` | Step 4's hint row |
| A host passes a `Registry` or an `EvalContext` in the other case mode, an `EvalContext`'s own options among them | Step 5's throw rows, and 17-5b's |
| A host expects `{{numberName}}` to print something | Step 5's function row: a failure, with a message that says a call was probably meant |
| A value is read again as template text | Step 5's `{{ secret }}` row |
| A shape published in 0.1.0 cannot carry what Phase 18 needs | Nothing in the gate. Held by § 3.8, read at step 1's gate and in step 6 |
| `eval-core`'s wrapped parse changes what it accepts in a later minor | Step 3's T1b rows, which run on the workspace `eval-core`; the peer range is bounded above |
| A consumer imports the package in plain Node | Nothing in the gate. The import throws `eval-core`'s JIT message, and the README states the requirement |
| A shipped sentence wider than its witnesses | Held by review, [SR45](../standing-rules.md#sr45) |

## 8. Questions

Seven readings, each made by P-1 in Revision 1 on a point the sessions did not ask and a
measurement raised. **All are decided**, by the maintainer on 2026-11-14: they stay here with
their reasons, each followed by its decision, and [§ 2](#2-decisions--recorded-not-reopened) holds
the decisions. None is open. Each says what the looser reading would be, since lifting one later
is additive and adding one later is not. The answers were given in conversation, after a sample
of each question the maintainer asked for, and the wording of each decision is this plan's:
step 1's gate read them back, and the maintainer confirmed them as § 2 words them on 2026-12-01.

1. **Writes.** Over a plain object or a `Registry`, `renderTemplate` builds a context that refuses
   an identifier write and a member write, by the two overrides `eval-signals` uses (finding 10).
   A caller's own `EvalContext` keeps the policy the caller gave it. The looser reading leaves a
   plain context writable, as `eval-core` does by default: then `{{ user.role = 'admin' }}` in a
   template from an end user changes the host's object. *Reading*: refuse (P-1).
   *Decided, otherwise*: an option. The maintainer asked for a `contextReadOnly` option that is
   off by default, and on being told that a default cannot be flipped later without a breaking
   release, and that design Q2 names the least trusted author, set it on by default. It is
   `compileTemplate`'s, so the trust is fixed with the text and reading 5 stands. With it on, a
   caller's own `EvalContext` is not rendered: `renderTemplate` throws. The alternative offered,
   that the option silently does nothing over such a context, was declined. What the decision
   costs: the plainest call over an `EvalContext` throws until the host compiles with
   `contextReadOnly: false`, and Phase 18 does that (§ 3.8).
2. **`end`'s first character.** `end` may not start with a letter, a digit, `_`, `$`, `.`, `:` or
   a character outside ASCII (finding 6). With such an `end` the rule ends a macro inside a name
   or a number, `{{ max}` under `x}`, and the search of § 3.3 is not the rule's answer. The looser
   reading admits any `end` and pays for it with a fallback to the rule as written, bounded by
   § 8 q5. *Reading*: refuse, by a throw, since the option is the host's (P-1).
   *Decided, and widened*: the rule holds for `start` too. No measurement asks for that: `start`
   is looked for in template text and never inside an expression, so finding 6 does not reach it.
   It is the maintainer's choice of one rule for both delimiters, and it is the stricter one. What
   it costs: `${` cannot be a `start`, which the maintainer was told and confirmed.
3. **A comment in a macro.** `{{ a /* note */ }}` and `{{ a // note }}` are compile problems
   (finding 6). Under the rule, `{{ a // note }} more }}` ends at the first `}}`, inside the
   comment, which no author means. Design § 2.5 leaves template comments out; this is JavaScript's
   own comment inside an expression. *Reading*: a problem (P-1).
   *Decided, otherwise*: a block comment is permitted, and a line comment is a problem. The case
   this question argued from is a line comment's, and it stays refused. A block comment has no
   such case: an `end` inside one has an unclosed comment before it, so the rule does not end the
   macro there (findings 19 and 20). A permitted comment prints nothing, and `{{ /* note */ }}`
   is an empty macro, a problem by Q32, so this is not the template comment design § 2.5 left
   out.
4. **A function as a value.** `{{numberName}}`, with the call forgotten, prints the host
   function's source text under reading 6's `String(value)` (finding 11). *Reading*: a function is
   a failure, like a `Promise`, with a message that names the macro (P-1). As a condition a
   function stays what JavaScript makes it, truthy.
   *Decided, as read*: a function as the macro's value is not supported, and in the maintainer's
   words "function as part of expression should be supported". Confirmed with it: the check is on
   the value at
   render, not on the macro's text, so `{{ user.getName }}` and `{{ flag ? f : g }}` fail as
   `{{ numberName }}` does.
5. **Three bounds, each 100**: problems reported by one compile, candidate ends tried in one tag,
   and blocks nested inside one another (findings 7 and 8). Past each, a problem. None is an
   option in 0.1.0. The first qualifies Q19's "every problem at once" for a text with more than
   100. *Reading*: fixed bounds (P-1); a figure the maintainer prefers replaces 100.
   *Decided, otherwise for two of the three*:
   - Problems: an option, `stopOnErrorCount`, default 100.
   - Candidate ends in one tag: fixed at 100, and not an option. The count belongs to how the
     search works, and an option would bind a later search to it.
   - Nesting: an option, `maxNestedLevel`, default 2. `nestedBlocks` stays the switch that Q24
     and Q30 decided, and this is the depth once it is on: a top-level block is level 1, so the
     default allows one block inside another and nothing deeper. The alternative offered, that
     the new option replaces `nestedBlocks`, was declined.
   - Each option is a positive integer, `maxNestedLevel` at most 100, and any other value throws.
     These three details were this plan's reading, and the maintainer confirmed them.
6. **A context the template cannot be read against.** `renderTemplate` throws for a `Registry` or
   an `EvalContext` whose `caseInsensitive` is not the template's, and for an object `eval-core`
   does not read, a null-prototype one among them (finding 14). The looser reading renders them:
   the first prints `''` for some names and a value for others, and the second prints `''` for
   every name. *Reading*: throw (P-1). *Decided, as read.* Since q1, a caller's `EvalContext`
   under `contextReadOnly` is refused before its case mode is looked at (§ 3.5 step 2).
7. **A `Promise` as a condition.** Reading 6 makes a `Promise` value a failure. A `Promise` as an
   `#if` condition, a `#switch` subject or a `#case` value is a failure too, and its block prints
   `onErrorPrint` (finding 13). The looser reading is JavaScript's: truthy, and never `===` to a
   case. *Reading*: a failure (P-1), so an async render can await it later. *Decided, as read.*
   The maintainer asked why an `await` of the promise could not be a condition. It can, in a
   later minor: `renderTemplate` returns a string synchronously, and Phase 18's signal is built
   on that, so an `await` needs a second, async render. Q20 and reading 7 keep it out of 0.1.0,
   and the maintainer kept them. Even then `eval-core` accepts an `await` only where its value is
   the result, so `{{#if await p}}` could work and `{{#if (await p).ok}}` could not.

Not a reading, and not this plan's: **the order among Phases 12, 17 and 18.** It was the
maintainer's: Phase 12 ran first and is complete, and Phase 17 runs before 18.

## 9. Contract after this lands

Written by step 10, from the code at `384c9ca`, which the tag `eval-template@0.1.0` names. It is
what Phase 18's plan starts from, and what a release of `eval-template` before Phase 18 keeps.

**What there is.** `@zvenigora/ng-eval-template` 0.1.0 on npm, published 2026-12-06, whose peers are
`@zvenigora/ng-eval-core` `>=0.16.2 <0.17.0` and `acorn-walk` `^8.3.0`; the names of
[§ 5](#5-public-api-surface-added), `compileTemplate` and `renderTemplate` with their six types,
whose shapes are bound from 0.1.0 ([SR12](../standing-rules.md#sr12)); its README, whose sentences
have their claim → witness rows in the plan's steps 6 and 8 and in 17-6e's commit; and four pages of
the demo, three under `features/template/` and one at `use-cases/survey-message` (step 7), on the
site since its deploy from `71ca2de`.

**What a later phase adds to, and cannot change**, is
[§ 3.8](#38-what-phase-18-needs-from-010s-shapes)'s ten rows: 17-6d read the four a type carries
against the built `.d.ts`, which contradicts none, and the others are held by their own witnesses. A
problem's `code` is documented as open, so a new code is additive; an unknown tag, and an unknown
option at either function, is refused, so a new tag or option is additive; a `CompiledTemplate` is a
handle with no public field. A refusal of 0.1.0 can be lifted by a later minor, and an acceptance
cannot be withdrawn: [§ 10.2](#102-p-1-counted) lists the refusals P-1 made, and which of them a
later need already asks to lift.

**What Phase 18 inherits** (§ 3.8's first row). A template compiled with `contextReadOnly` on
refuses a caller's own `EvalContext`, so Phase 18 compiles with it off, and its signal context
refuses writes itself. A case-sensitive signal context is accepted, and a case-insensitive one is
refused by either template: a case-sensitive one by its options, a case-insensitive one by its
store. So Phase 18 over a case-insensitive form needs an `eval-template` minor that lifts that
refusal first ([SR51](../standing-rules.md#sr51)).

**A release of `eval-template`** follows
[CONTRIBUTING's Releasing](../../CONTRIBUTING.md#releasing), as the other packages' do. Its
`eval-core` peer stops below 0.17.0, as `eval-rules`' does, so an `eval-core` 0.17.0 releases both
in the same commit, with each range raised ([SR42](../standing-rules.md#sr42)).

**Left open.** The entries this phase opened and did not fix, each in the register:
[E11](../backlog.md#e11) and [E12](../backlog.md#e12), from step 1, not scheduled;
[A71](../backlog-retired.md#a71), from step 4's review, and [A72](../backlog-retired.md#a72) and
[A73](../backlog-retired.md#a73), from step 5, each outside this package, the first two in the backlog batch
of `eval-rules`' next release (step 10's Outcome) and A73 not scheduled; and
[A75](../backlog-retired.md#a75), `eval-core`'s, from step 6, not scheduled.
[A74](../backlog-retired.md#a74), from step 6, was fixed for 0.1.0 by 17-6e. The reviews' Minors
recorded and not fixed are in the Outcomes: 17-6c's R5, 17-6d's M-1 to M-5, the second review's M1
in 17-6e's commit, and 17-8a's M2 to M5.

## 10. Retrospect

Written in step 10, 2026-12-06 ([SR7](../standing-rules.md#sr7)). Like the Phase 12 plan's, it keeps
what a later plan can reuse; each step's Outcome in § 4 says what that step did.

### 10.1 What landed

`@zvenigora/ng-eval-template` 0.1.0, a new package, published 2026-12-06 and tagged at `384c9ca`, in
nine steps and 15 commits from 2026-12-01 to 2026-12-06, and this record. Beside the plan ran five
commits of their own: [F36](../backlog-retired.md#f36)'s fix, `441c13b`, before step 1;
[F16](../backlog.md#f16)'s re-audit, `ff6d3dd`; and three that opened register entries from this
plan's reviews and measurements, `1f70581`, `86c2177` and `9144739`.

| Step | Commits | Trailer | `eval-template` cases |
| :--- | :--- | :--- | ---: |
| 1 | `d3935ca` | Claude Opus 5.5 | — |
| 2 | `a9ef025` | Claude Opus 5.5 and Gemini 4 Neon | 35 |
| 3 | `c1bc954` | Claude Opus 5.5 | 469 |
| 4 | `9f66d9a` | Claude Opus 5.5 | 789 |
| 5 | `9a30133`, and 17-5b, `819b5c1` | Claude Opus 5.5 | 1097 → 1109 |
| 6 | Four, 17-6a to 17-6d, `d1aa39f` to `b352dc4`, and 17-6e, `9398169`, A74's fix | Claude Opus 5.5, with Gemini 4 Neon for 17-6a | 1109 → 1151 |
| 7 | 17-7a, `da42b1c`, and 17-7b, `1a08f86` | Claude Opus 5.5, with Gemini 4 Neon for 17-7b | 1151; `demo` 27 → 31 |
| 8 | 17-8a, `384c9ca` | Claude Opus 5.5 | 1151 |
| 9 | 17-9a, `71ca2de` | Claude Opus 5.5 and Gemini 4 Neon | 1151 |
| 10 | This commit | This commit's | 1151 |

The other libraries' counts moved in no step ([SR10](../standing-rules.md#sr10)): `eval-core` 3566,
`eval-signals` 478, `eval-forms` 394 and `eval-rules` 618 from step 1 to this commit, and `demo`'s
moved in step 7 alone. The register's live entries went from 33 to 39: the plan opened seven,
[E11](../backlog.md#e11) and [E12](../backlog.md#e12) in step 1 and, by commits of their own,
[A71](../backlog-retired.md#a71) to [A75](../backlog-retired.md#a75), and fixed one,
[A74](../backlog-retired.md#a74), before the release.

### 10.2 P-1, counted

[§ 0](#0-rules-the-plan-adds)'s rule, which is [SR51](../standing-rules.md#sr51), was used 15 times,
each marked where it was made. A use is a refusal that a later minor can lift without a breaking
release. Seven are § 8's readings of Revision 1, of which the maintainer's decisions of 2026-11-14
kept three as read and changed four; the steps made eight, each in a revision or a review.

| # | What 0.1.0 refuses | Where | Decided | Asked to lift by |
| ---: | :--- | :--- | :--- | :--- |
| 1 | A write in a macro, to a name or a member, while `contextReadOnly` is on, its default; and with it on, a caller's own `EvalContext`, which throws | § 8 q1 | Otherwise: an option, on by default | — |
| 2 | A `start` or an `end` led by a letter, a digit, `_`, `$`, `.`, `:` or a character outside ASCII, which throws | § 8 q2 | As read, widened to `start` | — |
| 3 | A line comment in a macro | § 8 q3 | Otherwise: a block comment is permitted | — |
| 4 | A function as a value macro's value, a failure | § 8 q4 | As read | — |
| 5 | Past a fixed bound of 100: problems in one compile, candidate ends in one tag, levels of nesting | § 8 q5 | Otherwise: two are options, `stopOnErrorCount`, default 100, and `maxNestedLevel`, default 2; the candidate ends stay fixed at 100 | — |
| 6 | A `Registry` or an `EvalContext` in the other case mode, and an object `eval-core` does not read, which throw | § 8 q6 | As read | Phase 18, over a case-insensitive form (§ 9) |
| 7 | A `Promise` as an `#if` condition, a `#switch` subject or a `#case` value, a failure | § 8 q7 | As read | A later minor's async render (§ 3.8, [E11](../backlog.md#e11)) |
| 8 | `compileTemplate`'s options that are not a plain object, or an option of the wrong type, which throw | Revision 7 | — | — |
| 9 | A template text that is not a string, which throws | Revision 7 | — | — |
| 10 | `null` for a `compileTemplate` option, of the wrong type and not absent | Step 4's review, I1 | — | — |
| 11 | A first argument to `renderTemplate` that `compileTemplate` did not return, which throws | Revision 8 | — | — |
| 12 | `null` for `onError` or `onErrorPrint`, of the wrong type and not absent | Revision 8 | — | — |
| 13 | A context that is `null`, a function, an array, or an object whose tag is not `[object Object]`, a `Map` among them, which throws | Revision 8 | — | — |
| 14 | An `EvalContext` whose own `options.caseInsensitive` does not give the template's mode, whatever its store | Revision 9, 17-5b | — | Phase 18, over a case-insensitive form (§ 9) |
| 15 | An `EvalContext` whose own `caseInsensitive` is set and is not a boolean, in either mode | 17-5b's review, I-1 | — | — |

Three are already asked to lift by a later need: rows 6 and 14, for their case check, by Phase 18,
whose form in the case-insensitive mode either template refuses today (§ 9), and row 7 by an async
render, which [E11](../backlog.md#e11) holds. [E12](../backlog.md#e12) records § 8's refusals for a
later minor, each waiting for a host that needs it. None is lifted yet: 0.1.0 is the package's first
release, so this table is what the next retrospect counts from.

Once the rule was weighed and not applied. 17-5b accepts an `EvalContext` whose options are
`undefined`, read as case-sensitive, as `eval-core` reads absent options: an absent option admits no
mode a lookup could read the other way (17-5b's Outcome).

### 10.3 How the commits ran

**Every commit but one had at most one review and one fix round**, under the agreements of
2026-11-25 (§ 10.5). Step 3's review found a Critical, C1, folded with I1 and I2 in the same commit
as Revision 6. Step 4's and step 5's found none, and each fix round folded what the review measured.
Step 5's I-2 showed a design wrong, the case check reading an `EvalContext`'s store alone, so it
became the step's second commit, 17-5b, with its own review. In step 6, 17-6b's review stopped one
sentence and 17-6c's two, each by a measured counterexample, and each was fixed in one round. The
exception is 17-6e, A74's fix: its review stopped Claude's dictated sentence by a measured
counterexample, an arrow function whose parameter shares the name, and a second review stopped the
re-cut one, for a name `eval-core` blocks. The text was then cut to the contract, "may refuse", with
no third review (agreements 1 and 4).

**The commits were split by what they needed.** Of the 20 commits from `441c13b` to `71ca2de`, nine
name Antigravity's Gemini 4 Neon in their message. Claude's exact patches, written and measured in
the reviewing chat's sandbox and applied through the index with the tree compared, carried 17-6a,
17-6d's prose, 17-6e's text, 17-7b, 17-8a, 17-9a and this commit. Claude Code on Opus ran the
commits that needed a new spec case, a probe sweep on the maintainer's tree or the `code-reviewer`,
steps 3 to 5 and 17-6b to 17-6e among them; 17-7a, whose pages the maintainer read before the commit
([SR49](../standing-rules.md#sr49)); and 17-8a's application and review, whose M1 an amend folded in
Antigravity.

### 10.4 Predictions that missed, and process traps

- **Probe predictions** ([SR16](../standing-rules.md#sr16)). Step 2's probes missed once: P6a also
  turned the F11 cross-package case red. Step 3's missed three times in its first round and three in
  the review's, among them T2's 4,000-term chain, which raises no `RangeError` from the parse on
  this host (Revision 5). In step 4 no prediction was written before a run from P20 on; the review
  round's eleven were, and ten were as predicted. Step 5's 79 missed five, and 17-5b's 13 none. From
  17-6c on every probe was predicted in writing, with no miss: 33 in 17-6c, 13 in 17-6d and 22 runs
  in 17-6e.
- **The plan's argument missed a case the tokenizer creates.** An `end` that the guided parse reads
  as a comment's start was no candidate, the plan's own `<!--` / `-->` pair among them (step 3's
  review, C1; Revision 6). It is § 7's second risk.
- **A check written for one place missed a second.** Revision 8 read an `EvalContext`'s store alone,
  so a case-sensitive template accepted `new EvalContext({}, { caseInsensitive: true })`, whose
  lookups read the other way: the mixed mode § 8 q6 refused (step 5's review, I-2; 17-5b).
- **A throw sentence is a claim over every key.** The README and the CHANGELOG said an option of the
  wrong type throws, and five keys read `null` as absent through `??` (step 4's review, I1).
- **Claude's dictated wording is under the review's bar.** 17-6e's sentence on where a write through
  `this` lands was stopped twice by measured counterexamples, then cut to "may refuse" (§ 10.3).
- **A package README's publication sentences can sit outside the paragraph the plan names.** Step
  8's bullet named the README's "not published" paragraph and missed `## Install`'s "The package is
  not on npm yet", which 17-8a's pre-flight grep found.
- **A count outlives a release sweep, again.** 17-8a and 17-9a replaced the package and page counts
  in the root README, `CONTRIBUTING.md`, `CLAUDE.md` and [SR12](../standing-rules.md#sr12) with
  words that do not count, and 17-8a's review found one they had missed, `CONTRIBUTING.md`'s "the
  demo may depend on the first four", false since step 7 (M1). Step 10 found five more: two that
  step 2's review had recorded, `docs/README.md`'s "all three libraries" and `CLAUDE.md`'s "The two
  downstream libraries", which this commit corrects ([SR31](../standing-rules.md#sr31)); and the
  "other two packages" on line 3 of `eval-core`'s, `eval-signals`' and `eval-forms`' CHANGELOGs,
  which ship in their packages and wait for each one's next release. Hence
  [SR52](../standing-rules.md#sr52).
- **A spec row built with an object spread runs its getters.** 17-6d's Case A was red on its first
  run: the spec's transform compiles a spread beside a getter to `Object.assign`, which calls the
  getter as the row is built. And Jest loads its own jsdom, 26.1.0, not the root's 30.0.1.
- **A git option after `--` is read as a path.** A prompt's `git diff -- <path> --output=…` printed
  the diff and wrote no file; the option goes before `--`.
- **What npm holds is the maintainer's checkout**, as in Phase 12: the tarball's seven files equal
  the build of `384c9ca` after the CRLF line ends of `core.autocrlf`, and npm lists its
  `0.0.0-stage` placeholder, which is no release of this repository and has no tag (step 9).

What held: step 1's run of § 1.3 on `eval-core` 0.16.2 changed no finding; the built `.d.ts`
contradicted none of § 3.8's rows when 17-6d read it; and 17-7a's prediction that the survey message
shows its data's markup escaped before `[innerHTML]` is what the live page shows.

### 10.5 Rules weighed

Each rule of § 0, and the agreements of § 10.3, were weighed against the steps they governed. The
rule texts are in `docs/standing-rules.md`, each with its *Origin* and *Red*.

| Candidate | Decision | Reason | *Origin* in this plan |
| :--- | :--- | :--- | :--- |
| P-1, where the design leaves a reading open, 0.1.0 ships the stricter one | **Stands as [SR51](../standing-rules.md#sr51)**, unchanged | Used 15 times, each found by its mark, three already asked to lift by a later need (§ 10.2). The rule as Phase 12 promoted it needed no change here | § 0; § 10.2 |
| Prose that does not count what a release changes | **Promote, [SR52](../standing-rules.md#sr52)** | A count outlived a release sweep in Phase 12 ([its § 10.4](../eval-rules/plan.md#104-process-traps)) and again here: 17-8a and 17-9a replaced the package and page counts with words that do not count, and step 10 found five more (§ 10.4). The maintainer's decision at this step, its text approved in the reviewing chat | § 10.4 |
| The working agreements of 2026-11-25 | **Kept as agreements**, as Phase 12's [§ 10.5](../eval-rules/plan.md#105-rules-weighed) decided | They held through this plan's commits but 17-6e, which had a second review and was then cut to the contract with no third (§ 10.3). They govern how the reviewing chat and the local agents divide a commit, outside this repository | § 10.3 |
| A release commit greps its package's README for every publication sentence | **Declined**, recorded here | Agreement 2's pre-flight holds it, and [SR3](../standing-rules.md#sr3) and [SR4](../standing-rules.md#sr4) widen a Files line in the step that finds it, as 17-8a did | § 10.4 |

At this phase boundary the maintainer chose the backlog batch ([SR48](../standing-rules.md#sr48)):
[A70](../backlog-retired.md#a70), [A71](../backlog-retired.md#a71) and
[A72](../backlog-retired.md#a72), each `eval-rules`',
for its next release. A70 was the batch chosen at Phase 12's boundary, which had not run; A71, a
published sentence false now, was already for that release. The next phase is the maintainer's
choice; Phase 18 waits on § 9's refusal if its form needs the case-insensitive mode.
