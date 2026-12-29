import { type parse, findUnsupportedStatement } from '@zvenigora/ng-eval-core';
import { simple } from 'acorn-walk';

/**
 * Throws if the expression holds a statement `eval-core` does not evaluate,
 * anywhere in it (`docs/backlog-retired.md` D13), or names an identifier
 * that is an own property of `Object.prototype` (`docs/forms/phase-6-plan.md`
 * S 3.8). Both adapters call it, before compiling: the
 * `/signals` registrars between `parse` and `compile`, and `/reactive`'s
 * `bindFieldProperties` in the validation pass that checks field and control
 * names. Shared here, beside `applyErrorPolicy`, so the two cannot drift into
 * disagreeing about one authored string - which until 0.3.0 they did, since
 * the guard was `/signals`' alone (`docs/backlog-retired.md` D2).
 *
 * **What it changes is when such a rule fails.** Since `eval-core` 0.11.0,
 * the floor of this package's peer range, the evaluator refuses every one of
 * these names as an identifier, before any lookup, and throws `Access to
 * dangerous property` on every evaluation, where `onError` decides what a
 * refused read becomes - under the default, a blank. This guard refuses the rule
 * once, at registration, naming the expression and the identifier. Up to
 * `eval-core` 0.10.x the failure was silent and truthy: `createSignalContext`
 * builds its context on an empty `original` object, which `EvalContext.get`
 * consults before `lookups`, so `constructor` resolved off the prototype to a
 * function, and `evalVisible(p.city, 'constructor')` rendered the field with
 * no data, no error and nothing logged (Q10, Q11). It is not
 * GHSA-pj3p-xpg7-h7gw's case-variant bypass: this guard matches the name as
 * written, with and without `caseInsensitive`, and `CONSTRUCTOR` resolves
 * `undefined` in both.
 *
 * **The subject is the expression.** `/reactive` also checks *names* - its
 * schema's fields and its group's controls (`field-schema.ts`), which arrive
 * in the library's own hands. `/signals` never sees a name it could validate:
 * its paths are compile-time `p.city` tokens. What both see is the
 * expression. A key nobody names harms nobody, so the expression is the
 * complete subject and this check inherits none of the growing-key-set problem
 * a scan of the model would have.
 *
 * **The predicate is normative and any list of names is illustrative**
 * (S 3.8.1, revision 18 item 2). `Object.getOwnPropertyNames(Object.prototype)`
 * is twelve names: the seven a form author might plausibly type -
 * `constructor`, `toString`, `valueOf`, `hasOwnProperty`, `isPrototypeOf`,
 * `propertyIsEnumerable`, `toLocaleString` - plus `__proto__` and the four
 * `__define*` / `__lookup*` accessors. Hard-coding the seven would satisfy
 * every other criterion of this step, which is why one of the other five is
 * asserted.
 *
 * **A name the expression binds itself is refused, read or not, and that
 * refuses nothing that worked.** `'[1].map(valueOf => valueOf)'` and
 * `'[1].map(valueOf => 1)'` both throw here. S 3.8.1 called this a deliberate
 * over-rejection, on the ground that the arrow's own frame shadows the
 * prototype and would resolve correctly; it would not. `eval-core` refuses to
 * bind any of these names - an arrow parameter, a `let` or a destructured
 * name - and throws `Access to dangerous property` on every evaluation
 * (measured 2026-10-03, `docs/backlog-retired.md` D2), so the expression never
 * produced a value. What this guard changes is *when* it fails: at
 * registration, naming the identifier, rather than at every evaluation, where
 * a default policy renders a blank.
 *
 * **`acorn-walk`'s `simple`, borrowed rather than hand-rolled** (S 0.1) - the
 * same package `eval-core` walks with. Two of its properties are load-bearing
 * rather than incidental, and both are pinned by specs:
 *
 * - its base walker descends into `node.property` only when `node.computed`,
 *   so `user.constructor` is **not** seen as an `Identifier`. That is
 *   `eval-core`'s prototype-pollution guard's business and the stated upper
 *   bound of this one;
 * - a **binding** reaches a visitor as a `VariablePattern`, never as an
 *   `Identifier`: `base.Pattern` re-dispatches a bare name under that type,
 *   for a parameter, a declarator, a destructured name and an assignment
 *   target alike. So the predicate is registered under both. With the
 *   `Identifier` visitor alone, as until 0.3.0, `'[1].map(valueOf => 1)'`
 *   registered - and then failed at every evaluation.
 *
 * A hand-rolled scan over every node would reject `user.constructor` too,
 * which is the difference the borrow is checked at.
 *
 * **A statement `eval-core` does not evaluate is refused first, wherever it
 * sits** (`docs/backlog-retired.md` D13). `eval-core` throws for one - a
 * label, a `while`, a `switch` - each time its walk reaches it, and
 * under the default `onError` the field renders a blank; one in a function
 * never called, or a branch never taken, throws nothing and is still code that
 * can never evaluate. `eval-core`'s `findUnsupportedStatement` reads the whole
 * tree against the table its evaluator uses, so this package keeps no copy of
 * that table, and the message quotes `eval-core`'s own. That reverses
 * `docs/colon-identifiers/phase-9-plan.md` S 3.8, which refused a label at the
 * top level only and left one in a function body alone.
 *
 * A label keeps its own message, at any depth. It is the shape a colon-joined
 * name takes when `eval-core`'s `colonIdentifiers` is off - `Q1:1 == 1` is the
 * label `Q1` over `1 == 1` - so the message names the label and the switch for
 * each adapter. Statements are checked before the identifiers: with the switch
 * off, the label is the first thing wrong.
 *
 * @param expression the source, named in the message so an author can tell
 * which of a schema's rules to fix
 * @param node the AST the caller has just parsed. Typed
 * `ReturnType<typeof parse>` rather than `AnyNode`: `eval-core` publishes
 * `AnyNodeTypes` and not `AnyNode`, so spelling it out would force
 * `import type { AnyNode } from 'acorn'` - an undeclared dependency whose
 * shortest fix is the `acorn` peer S 3.8 rejects.
 */
export const guardIdentifiers = (expression: string, node: ReturnType<typeof parse>): void => {

  // `parse`'s declared return is `Program | AnyNode | undefined` and `simple`
  // takes a `Node`, so the narrowing is forced by the signature. Both callers
  // pass `defaultParserOptions` or a copy adding `colonIdentifiers`, which set
  // `extractExpressions: false`, so a rule that parses is a `Program` - with
  // one exception. `/signals`' `prepare` parses with the free `parse`, which
  // returns a `Program` for any text, the empty rule included; `/reactive`'s
  // `validate` parses with `ParserService.parse`, where per-call options win,
  // and which answers `undefined` for the empty rule without parsing it.
  // `undefined` is also `extractExpression`'s answer when a program's body is
  // not exactly one `ExpressionStatement` - `'a; b'` as much as the empty
  // program - so a caller passing different options could produce it.
  //
  // **Skipping the walk is right**: nothing to walk is nothing to reject, and
  // an empty rule compiles to nothing that evaluates - `/reactive` binds it,
  // reading blank, as it did when the free `parse` gave an empty `Program`,
  // and `field-schema.spec.ts` covers it. The guard changes no contract by
  // declining.
  if (node === undefined) {
    return;
  }

  // The whole tree, function bodies and untaken branches included, against
  // `eval-core`'s own table: the first statement in source order that its
  // evaluator would refuse, or `undefined`. Nothing is read off it but its
  // type, the label a `LabeledStatement`'s type narrows to, and `eval-core`'s
  // message, so this package needs no `acorn` import for it.
  const unsupported = findUnsupportedStatement(node);

  if (unsupported !== undefined) {
    const { statement, message } = unsupported;

    if (statement.type === 'LabeledStatement') {
      throw new Error(
        `Expression '${expression}': it parses as a statement labeled ` +
        `'${statement.label.name}', which never evaluates. A colon-joined key needs ` +
        `colonIdentifiers on and no space around the colon - provideColonIdentifiers() ` +
        `in the application's root providers for /reactive, or the colonIdentifiers ` +
        `rule option for /signals.`
      );
    }

    throw new Error(
      `Expression '${expression}': it holds a ${statement.type}, which eval-core does not ` +
      `evaluate (${message}). A rule is refused for it wherever it sits, in a function or ` +
      `branch that may never run too.`
    );
  }

  const check = (identifier: { name: string }): void => {
    if (Object.prototype.hasOwnProperty.call(Object.prototype, identifier.name)) {
      throw new Error(
        `Expression '${expression}': identifier '${identifier.name}' is a member of ` +
        `Object.prototype and cannot be resolved reliably: it reads the prototype's ` +
        `value whenever the model holds no such key, so the rule sees a function - ` +
        `which is truthy - rather than the absence it was written for. Rename the ` +
        `model key, or the parameter that binds it.`
      );
    }
  };

  // A reference reaches `simple` as an `Identifier` and a binding as a
  // `VariablePattern`, so the one predicate is registered under both.
  //
  // Built apart from the call, not inline: `acorn-walk` dispatches
  // `VariablePattern` to a visitor of that name, but its `SimpleVisitors` type
  // omits the key, and the excess-property check rejects it in a literal.
  const visitors = { Identifier: check, VariablePattern: check };

  simple(node, visitors);
};
