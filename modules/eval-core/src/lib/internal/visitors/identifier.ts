import { Identifier } from 'acorn';
import { beforeVisitor } from './before-visitor';
import { pushVisitorResult } from './visitor-result';
import { EvalState } from '../classes/eval';
import { readWithKey } from '../classes/eval/eval-context';
import { afterVisitor } from './after-visitor';
import { equalIgnoreCase } from './utils';
import { dangerousPropertyError, isDangerousProperty, mayMatchDangerousProperty } from './prototype-pollution-guard';
import { refuseThisValue } from './this-position';
import { literals } from './literal-names';

/**
 * Reports a resolved identifier read to the hook layer.
 *
 * The key is the one the context actually matched, so a case-insensitive
 * lookup reports the corrected spelling; for a name the context does not hold -
 * a literal-registry resolution, or a miss - it is the source name, which
 * {@link readName} passes. The path is always the source spelling, since it
 * is reconstructed statically.
 *
 * `scoped` marks a read of a name bound by any scope on the context's scope
 * stack when the name is read, whoever pushed it: an arrow-function
 * parameter, a declaration in the lexical scope `program.ts`,
 * `block-statement.ts` or `for-statement.ts` pushes, or a binding the caller
 * pushed with `EvalContext.push` before the walk - which is how `eval-signals`
 * binds a run's `AbortSignal` under `abortSignalKey`, and why that key never
 * reaches its `dependencies`. It is asked of `EvalContext.hasInScopes`, which
 * tests for the binding rather than for its value: a parameter bound to
 * `undefined` is still a parameter, and reading the flag off the resolved value
 * would make it vary with the data rather than with the expression.
 *
 * It is deliberately *not* set for `priorScopes`: those hold caller-registered,
 * long-lived objects and are real dependencies, so the discriminator is
 * lifetime rather than `instanceof EvalScope`. The property is omitted rather
 * than set to false, so absent reads as "not scoped" the same way it does at
 * the member emission sites.
 *
 * The scope stack is empty only for a walk that does not start at a `Program`
 * and has nothing pushed by its caller: `program.ts` pushes a scope at the root
 * of every walk through `EvalService`. `Stack.asArray` allocates, so that empty
 * case is short-circuited on length.
 */
const emitRead = (
  node: Identifier,
  st: EvalState,
  value: unknown,
  key: string | number | symbol
) => {
  const scoped = !!st.context
    && st.context.scopes.length > 0
    && st.context.hasInScopes(node.name);

  st.hooks.dispatchRead({
    kind: 'identifier',
    node,
    state: st,
    key,
    target: st.context,
    path: node.name,
    value,
    ...(scoped ? { scoped: true } : {})
  });
}

/**
 * Refuses an identifier whose name is on the prototype-pollution blocklist,
 * before any lookup, with the member visitor's error.
 *
 * An identifier is resolved against the context, and `EvalContext.get` reads a
 * plain object there - the original, or a scope - with a bare property access.
 * So up to 0.10.x a name on the blocklist resolved to what the context inherits
 * from `Object.prototype` (`docs/backlog-retired.md` B6): the blocklist guarded
 * member access to the objects an expression holds, and the context is not one
 * of them. Every kind of context is refused alike, including those - a
 * `Registry`, a signal context's source - that hold such a name only as a key
 * of their own.
 *
 * `target` says the identifier is an assignment's or an update's target, whose
 * refusal is a `BlockedWriteError`, here and in {@link refuseDangerousMatch}.
 */
const refuseDangerousName = (node: Identifier, target = false) => {
  if (isDangerousProperty(node.name)) {
    throw dangerousPropertyError(node.name, target);
  }
}

/**
 * Under `caseInsensitive`, refuses an identifier whose lookup matched a key on
 * the blocklist - `CONSTRUCTOR` over a context holding `constructor` - as the
 * member visitor re-checks `foundKey` for another object.
 *
 * The matched key is asked of `getKey`, which answers the key `get` resolves,
 * and only for a name `mayMatchDangerousProperty` lets through. Any other name
 * cannot match a blocklisted key, and an identifier must not pay a second
 * resolution for nothing: the performance spec's read-emission guard asserts
 * that, with no read hook, the context's keys are not searched for its spelling.
 */
const refuseDangerousMatch = (node: Identifier, st: EvalState, target = false) => {
  if (!st.context || !mayMatchDangerousProperty(node.name)) {
    return;
  }
  const matched = st.context.getKey(node.name);
  if (isDangerousProperty(matched)) {
    throw dangerousPropertyError(matched, target);
  }
}

/**
 * Under `caseInsensitive`, the literals registry for a name `get` finds
 * nothing for. Only `undefined` falls through, so a key holding `null` reads as
 * `null`. Up to 0.13.3 the fallback was `??`, which turned that `null` into
 * `undefined` (`docs/backlog-retired.md` A52).
 */
const orLiteral = (node: Identifier, st: EvalState, found: unknown): unknown =>
  found === undefined && st.options?.caseInsensitive ? literals.get(node.name) : found;

/**
 * Reads a name from the context, and reports the read when a read hook is
 * registered. The value and the key reported come from one resolution, so a
 * hook adds no second one ({@link readWithKey} names the exception). Up to
 * 0.16.3 it did, and a getter on the context could run twice for one read
 * (`docs/backlog-retired.md` A68).
 */
const readName = (node: Identifier, st: EvalState): unknown => {
  const context = st.context;

  if (!(st.hasHooks && st.hooks.hasReadHooks)) {
    return orLiteral(node, st, context?.get(node.name));
  }

  const read = context ? readWithKey(context, node.name) : undefined;
  const value = orLiteral(node, st, read?.value);
  emitRead(node, st, value, read?.key ?? node.name);
  return value;
}

/**
 * An identifier target's checks, which the visitor makes before any lookup: a
 * name on the blocklist, `this` written as a name - a host-built one, or under
 * `caseInsensitive` any spelling of it - and under `caseInsensitive` a name
 * whose lookup matched a blocklisted key. A target is never a member's object,
 * so `refuseThisValue` refuses every `this` that reaches it - unless a
 * host-built AST reused one `this` node as a member's object, visited first,
 * the mark-reuse limit `this-position.ts` describes. No target path evaluates
 * `this` to the context, so that node is written as a key named `this`.
 *
 * Every identifier target is checked here and by nothing else: `=`'s, which
 * reads nothing, and through {@link readIdentifierTarget} a compound or logical
 * operator's and an update's (`docs/a45/plan.md` D8, D11). Without it,
 * `constructor = 1` would write an own `constructor` onto the context, as
 * `constructor++` did up to 0.13.3.
 *
 * Each refusal here is a `BlockedWriteError`, which the visitors' own checks of
 * a name that is read are not.
 */
export const refuseIdentifierTarget = (node: Identifier, st: EvalState): void => {
  refuseDangerousName(node, true);

  const caseInsensitive = !!st.options?.caseInsensitive;

  if (caseInsensitive ? !!equalIgnoreCase(node.name, 'this') : node.name === 'this') {
    refuseThisValue(node, true);
  }

  if (caseInsensitive) {
    refuseDangerousMatch(node, st, true);
  }
}

/**
 * An assignment or update target's read, for a compound or logical operator
 * and for `++` and `--`: the visitor's own checks and read, with no push and
 * no node hooks, since the target is read and not walked (`docs/backlog.md`
 * A45, part 2). The checks are {@link refuseIdentifierTarget}'s, so a refused
 * target reads nothing. Then it reads the name as the visitor does, and
 * reports the read: up to 0.13.3 an identifier update reported none.
 */
export const readIdentifierTarget = (node: Identifier, st: EvalState): unknown => {
  refuseIdentifierTarget(node, st);

  return readName(node, st);
}

export const identifierVisitor = (node: Identifier, st: EvalState) => {

  if (st.options?.caseInsensitive) {
    return identifierVisitorCaseInsensitive(node, st);
  }

  beforeVisitor(node, st);

  refuseDangerousName(node);

  const isThis = node.name === 'this';

  // `this` written as a name, which only a host-built AST holds here, is
  // refused outside a member's object, as the `this` visitor refuses it
  // (`this-position.ts`).
  if (isThis) {
    refuseThisValue(node);
  }

  // `this` resolves to the context object itself rather than to a key within
  // it, so it is not a read: reporting it would have a dependency tracker
  // record the whole context and re-fire on every change to it.
  const value = isThis
    ? st.context
    : readName(node, st);

  pushVisitorResult(node, st, value);

  afterVisitor(node, st);
}

const identifierVisitorCaseInsensitive = (node: Identifier, st: EvalState) => {

  beforeVisitor(node, st);

  refuseDangerousName(node);

  const isThis = !!equalIgnoreCase(node.name, 'this');

  // `This` is refused outside a member's object, as `this` is
  // (`this-position.ts`).
  if (isThis) {
    refuseThisValue(node);
  } else {
    refuseDangerousMatch(node, st);
  }

  const value = isThis
    ? st.context
    : readName(node, st);

  pushVisitorResult(node, st, value);

  afterVisitor(node, st);
}
