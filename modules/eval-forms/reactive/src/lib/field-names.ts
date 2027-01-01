import { Signal, isSignal } from '@angular/core';
import type { EvalContext } from '@zvenigora/ng-eval-core';
import { createFieldContext } from '@zvenigora/ng-eval-forms';
import type { ControlMirror } from './control-mirror';
import { readStateKey } from './field-state';

/** The value of a control that `mirror` holds; one that is a signal is called. */
const readValue = (mirror: ControlMirror, name: string): unknown => {

  const value = mirror.source[name];

  return isSignal(value) ? value() : value;
};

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

  const read = (name: string): unknown =>
    form.holds(name) ? readValue(form, name) : form.readState(name);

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

/** Where the names of a field's rules are looked for. */
export interface Names {

  /**
   * The mirrors, from the field's own outward: its row's, those of the rows
   * around it, and the form's. The form's alone, for a field in no row.
   */
  readonly levels: readonly [ControlMirror, ...ControlMirror[]];

  /** What `$form` reads: one object for a binding. */
  readonly form: object;

  /** What `$index` reads, absent for a field in no row. */
  readonly index?: Signal<number>;
}

/**
 * The context of one field (the Phase 21 plan's R3): a name's value, at the
 * innermost level that holds a control of that name; where no level does, and it
 * is a state's name such as `price$touched`, the state of `price` at the innermost
 * level that holds `price`; and then `$index` and `$form`.
 *
 * **A level holds a name by its control being there**, whatever its value
 * (R2): a row's empty `quantity` is not the form's. So the first lookup stops
 * there with `undefined`, and the second, which `get` then asks, says nothing of
 * a name that is held. One that is refused is there too: a nested group of a row
 * was reported, and the form's control of that name is not what the rule meant.
 */
export const createNamesContext = ({ levels, form, index }: Names): EvalContext => {

  // Its two lookups go: the field half's runs over the `{}` and can never answer
  // (`docs/backlog-retired.md` D5), and the form half's knows one level. Removed
  // here rather than never built, because `createFieldContext` is public and
  // stays as it is.
  const context = createFieldContext(levels[0].source, {});
  context.lookups.splice(0);

  const holderOf = (name: string): ControlMirror | undefined =>
    levels.find((level) => level.holds(name) || level.refuses(name));

  context.lookups.push(
    (key) => {
      const name = String(key);
      const holder = holderOf(name);

      // `holds` again, since one that refused the name has no value for it.
      return holder?.holds(name) ? readValue(holder, name) : undefined;
    },
    (key) => {
      const name = String(key);

      if (holderOf(name) !== undefined) {
        return undefined;
      }

      const named = readStateKey(name);

      if (named !== undefined) {
        return holderOf(named.field)?.readState(name);
      }

      switch (name) {
        case '$form':
          return form;
        case '$index':
          return index?.();
        default:
          return undefined;
      }
    }
  );

  return context;
};
