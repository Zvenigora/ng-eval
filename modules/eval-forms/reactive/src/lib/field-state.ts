import type { AbstractControl } from '@angular/forms';

/** The states of a control that an expression can name (the Phase 7 plan's D5). */
const STATES = ['touched', 'dirty', 'valid', 'invalid', 'pending'] as const;

/** One of the states of a control that an expression can name. */
export type ControlState = (typeof STATES)[number];

/** A state's name taken apart: whose state, and which. */
export interface StateKey {
  readonly field: string;
  readonly state: ControlState;
}

/**
 * Reads a key such as `email$touched` as a state's name, or answers
 * `undefined` where it is not one (the Phase 7 plan's R1).
 *
 * The key is split at its **last** `$`, so `a$b$touched` is the field `a$b`.
 * What follows is one of the five states, spelled exactly, and what precedes is
 * not empty: `email$tuched` and `$touched` are ordinary names.
 */
export const readStateKey = (key: string): StateKey | undefined => {

  const at = key.lastIndexOf('$');

  if (at <= 0) {
    return undefined;
  }

  const name = key.slice(at + 1);
  const state = STATES.find((candidate) => candidate === name);

  return state === undefined ? undefined : { field: key.slice(0, at), state };
};

/**
 * A control's state, a disabled control's as Signal Forms answers a disabled
 * field's: not touched, not dirty, and valid (the Phase 7 plan's D3). Angular's
 * own flags differ there: a control keeps `touched` and `dirty` while it is
 * disabled, and is neither `valid` nor `invalid`.
 */
export const controlState = (
  control: AbstractControl,
  state: ControlState
): boolean => {
  switch (state) {
    case 'touched':
      return control.touched && control.enabled;
    case 'dirty':
      return control.dirty && control.enabled;
    case 'valid':
      return control.valid || control.disabled;
    case 'invalid':
      return control.invalid;
    case 'pending':
      return control.pending;
  }
};
