import type { ExpressionErrorPolicy } from '@zvenigora/ng-eval-forms';

// The reader of a state's name is `/reactive`'s `field-state.ts`'s, written
// again here (the Phase 7 plan's R8), since an entry point reaches another only
// through a published specifier. One difference: this one takes a casing rule,
// which `/reactive`'s binding has none of.

/** The states of a field that an expression can name (the Phase 7 plan's D5). */
const STATES = ['touched', 'dirty', 'valid', 'invalid', 'pending'] as const;

/** One of the states of a field that an expression can name. */
export type FieldState = (typeof STATES)[number];

/** A state's name taken apart: whose state, and which. */
export interface StateKey {
  readonly field: string;
  readonly state: FieldState;
}

/**
 * Reads a key such as `email$touched` as a state's name, or answers
 * `undefined` where it is not one (the Phase 7 plan's R1).
 *
 * The key is split at its **last** `$`, so `a$b$touched` is the field `a$b`.
 * What follows is one of the five states, and what precedes is not empty:
 * `email$tuched` and `$touched` are ordinary names. Under `caseInsensitive` the
 * state's name is matched without case (R7); the field's is the caller's to
 * match, against the model.
 */
export const readStateKey = (
  key: string,
  caseInsensitive: boolean
): StateKey | undefined => {

  const at = key.lastIndexOf('$');

  if (at <= 0) {
    return undefined;
  }

  const spelled = key.slice(at + 1);
  const name = caseInsensitive ? spelled.toLowerCase() : spelled;
  const state = STATES.find((candidate) => candidate === name);

  return state === undefined ? undefined : { field: key.slice(0, at), state };
};

/**
 * What a rule or a template throws for a state's name it may not read (the
 * Phase 7 plan's § 3.5). Private to this entry point: a consumer sees an
 * `Error` (D10). It is a class only so that `stateErrorPolicy` can tell it.
 */
export class FieldStateError extends Error {

  constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, FieldStateError.prototype);
  }
}

/**
 * The policy a registrar hands `applyErrorPolicy`: `policy`, but a
 * `FieldStateError` leaves the read whatever it says. Such an error is a
 * mistake in how the rule is registered, which no data mends, and the default
 * policy would render it as a blank.
 *
 * `applyErrorPolicy` calls a function for any error but a refused write's, so
 * the bypass is a function around the policy, and the root's helper, which is
 * published, does not change. `'throw'` rethrows it already.
 */
export const stateErrorPolicy = (
  policy: ExpressionErrorPolicy = 'undefined'
): ExpressionErrorPolicy => {

  if (policy !== 'undefined' && typeof policy !== 'function') {
    return policy;
  }

  return (error: unknown): unknown => {
    if (error instanceof FieldStateError) {
      throw error;
    }

    return policy === 'undefined' ? undefined : policy(error);
  };
};
