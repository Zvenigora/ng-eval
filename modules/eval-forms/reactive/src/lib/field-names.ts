import { isSignal } from '@angular/core';
import type { ControlMirror } from './control-mirror';

/** A `Proxy` trap that refuses, so that what a strict-mode caller tried throws. */
const refuse = (): boolean => false;

/**
 * What `$form` reads in a rule or a template (the Phase 21 plan's D2 and R4):
 * the form's names by a spelling of their own, `$form.country`, and the states of
 * its controls, `$form.country$touched`.
 *
 * It answers as the same name does with no `$form` before it, over the same
 * mirror, so a rule depends on what it reads through it. `Object.keys` and a
 * spread read every control's value. A name the form does not hold is
 * `undefined`, and so is every symbol.
 *
 * **It has no prototype**, so an expression finds nothing on it that the form
 * does not hold, and turning it into a string throws a `TypeError`, which
 * `onError` handles for a `text: '$form'` too.
 *
 * It is read-only: `eval-core` refuses a rule's write into it, as into anything a
 * rule was given, and the traps refuse one by a function of the host's that a
 * rule hands it to.
 *
 * `in` and an enumeration answer for the controls' names. A state is read by its
 * name and is in neither.
 */
export const createFormObject = (form: ControlMirror): object => {

  const read = (name: string): unknown => {

    if (!form.holds(name)) {
      return form.readState(name);
    }

    const value = form.source[name];

    return isSignal(value) ? value() : value;
  };

  return new Proxy(Object.create(null) as object, {
    get: (_target, key) => (typeof key === 'string' ? read(key) : undefined),
    has: (_target, key) => typeof key === 'string' && form.holds(key),
    ownKeys: () => Object.keys(form.source),
    // `configurable`, or the engine refuses a description of a property that the
    // target, which stays empty, does not have.
    getOwnPropertyDescriptor: (_target, key) =>
      typeof key === 'string' && form.holds(key)
        ? { value: read(key), enumerable: true, configurable: true, writable: false }
        : undefined,
    set: refuse,
    defineProperty: refuse,
    deleteProperty: refuse,
    preventExtensions: refuse,
    setPrototypeOf: refuse,
  });
};
