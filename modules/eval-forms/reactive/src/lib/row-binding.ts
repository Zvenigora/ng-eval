import { Signal, signal } from '@angular/core';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import { isRefusedControl, notARowMessage, notRowsMessage } from './control-refusals';
import type { RowBinding } from './field-schema';

/**
 * Calls each of `ends`, whether or not one before it threw, and then throws the
 * first error there was. A teardown that stopped at a throw would leave what
 * comes after it alive with nobody holding it: a row's injector is not destroyed
 * with the one it was created under.
 */
export const endAll = (ends: readonly (() => void)[]): void => {

  const errors: unknown[] = [];

  for (const end of ends) {
    try {
      end();
    } catch (error) {
      errors.push(error);
    }
  }

  if (errors.length > 0) {
    throw errors[0];
  }
};

/** The group's control of that name, or `undefined`: never a member it inherits. */
export const ownControl = (
  group: FormGroup,
  name: string
): AbstractControl | undefined =>
  Object.prototype.hasOwnProperty.call(group.controls, name)
    ? (group.controls as Record<string, AbstractControl>)[name]
    : undefined;

/** One row, bound. */
export interface BoundRow {
  readonly binding: RowBinding;

  /** Sets what `$index` reads in the row. */
  readonly moveTo: (index: number) => void;

  /** Destroys the row's signals and ends its mirror. Called once. */
  readonly end: () => void;
}

/** The rows of one name, bound. */
export interface BoundRows {

  /** The bindings, in the array's order. */
  readonly rows: Signal<readonly RowBinding[]>;

  /**
   * Compares the array's controls with the rows bound: ends those that left,
   * binds those that came, and answers with what it refused.
   */
  readonly sync: () => readonly string[];

  /** Ends every row, after which `rows()` is empty. */
  readonly end: () => void;
}

/**
 * Keeps one binding for each row of the `FormArray` that `group` holds under
 * `name` (the Phase 21 plan's R8 and R10). It makes none until `sync` is called.
 *
 * **Rows are made and ended by `sync`, and never by a read of `rows()`**: a
 * mirror cannot be opened inside a `computed`, where a read usually is.
 *
 * **A row's binding is its control's.** It is kept while that `FormGroup` is in
 * the array at each call, at whatever place, and its `$index` follows. A control
 * that is taken out and put back has a new one.
 *
 * A control under `name` that is not a `FormArray` gives no rows, and a row that
 * is not a `FormGroup` is passed over: it counts in the `$index` of those after
 * it. Each is reported once, and again after it has left.
 *
 * @param bindRow - binds one row at a place, adding to the list what of the row
 *                  it refused.
 */
export const bindRows = (
  group: FormGroup,
  name: string,
  bindRow: (row: FormGroup, index: number, refused: string[]) => BoundRow
): BoundRows => {

  const rows = signal<readonly RowBinding[]>([]);

  const bound = new Map<AbstractControl, BoundRow>();

  // What the last call found under `name`: the rows of an array, or else the one
  // control that is no array and that the mirror does not refuse itself.
  let last: readonly AbstractControl[] = [];
  let wasArray = true;

  // Those of them that are refused, each reported when it was first found.
  let reported: ReadonlySet<AbstractControl> = new Set<AbstractControl>();

  const sync = (): readonly string[] => {

    const control = ownControl(group, name);
    const isArray = control instanceof FormArray;

    const found: readonly AbstractControl[] = isArray
      ? control.controls
      : control === undefined || isRefusedControl(control)
        ? []
        : [control];

    // This runs on every event of the group, most of which move no row.
    if (
      isArray === wasArray &&
      found.length === last.length &&
      found.every((row, index) => row === last[index])
    ) {
      return [];
    }

    const before = isArray === wasArray ? reported : new Set<AbstractControl>();
    const now = new Set<AbstractControl>();
    const refused: string[] = [];

    reported = now;
    wasArray = isArray;
    last = [...found];

    const report = (one: AbstractControl, message: string): void => {
      if (!before.has(one)) {
        refused.push(message);
      }
      now.add(one);
    };

    if (!isArray) {
      found.forEach((one) => report(one, notRowsMessage(name)));
    }

    const live: readonly AbstractControl[] = isArray ? last : [];
    const present = new Set<AbstractControl>(live);
    const ended: BoundRow[] = [];

    for (const [row, one] of bound) {
      if (!present.has(row)) {
        bound.delete(row);
        ended.push(one);
      }
    }

    endAll(ended.map(({ end }) => end));

    const next: RowBinding[] = [];

    live.forEach((row, index) => {

      if (!(row instanceof FormGroup)) {
        report(row, notARowMessage(name, index));
        return;
      }

      let one = bound.get(row);

      if (one === undefined) {
        one = bindRow(row, index, refused);
        bound.set(row, one);
      } else {
        one.moveTo(index);
      }

      next.push(one.binding);
    });

    rows.set(next);

    return refused;
  };

  const end = (): void => {
    const ends = [...bound.values()].map((one) => one.end);
    bound.clear();
    endAll([...ends, () => rows.set([])]);
  };

  return { rows: rows.asReadonly(), sync, end };
};
