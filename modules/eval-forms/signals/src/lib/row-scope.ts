import { Signal, computed } from '@angular/core';

/**
 * Where a rule runs: the keys from the form's root to its field, as the context
 * Angular hands the rule has them. Below the root it is the field's own signal,
 * one for as long as the field lives, and its keys follow a row that moves. The
 * root's has no keys, and Angular has one for every form.
 */
export type Place = Signal<readonly string[]>;

/** A name that a row holds, with the value it holds, which can be `undefined`. */
export interface RowValue {
  readonly value: unknown;
}

/**
 * The rows that a place is in, asked by name (the Phase 21 plan's § 3.3). Each
 * answer is tracked.
 */
export interface RowScope {

  /** Whether an item of an array is at the place, or around it. */
  readonly inRow: (place: Place) => boolean;

  /** The position of the innermost such item in its array, from 0. */
  readonly index: (place: Place) => number | undefined;

  /**
   * The name's value in the innermost row that holds it, or `undefined` where no
   * row does. A row holds a name by its key being there, whatever its value (R2).
   */
  readonly value: (
    place: Place,
    key: string,
    caseInsensitive: boolean
  ) => RowValue | undefined;
}

/** An item of an array that is at a place or around it. */
interface Item {
  readonly value: unknown;
  readonly index: number;
}

/** What is kept for a place. */
interface Memo {
  readonly rows: Signal<readonly Record<string, unknown>[]>;
  readonly index: Signal<number | undefined>;
  readonly inRow: Signal<boolean>;

  /** One `computed` for each name, per casing rule. */
  readonly exact: Map<string, Signal<RowValue | undefined>>;
  readonly folded: Map<string, Signal<RowValue | undefined>>;
}

const sameValue = (a: RowValue | undefined, b: RowValue | undefined): boolean =>
  a === b || (a !== undefined && b !== undefined && Object.is(a.value, b.value));

/**
 * The keys of a place, or none once its field has left the form: Angular throws
 * NG01904 for the place of a row that was taken out of its array, and a rule
 * there reads the form's names, as one in no row does.
 */
const keysOf = (place: Place): readonly string[] => {
  try {
    return place();
  } catch {
    return [];
  }
};

/**
 * Builds the rows of each place a factory's rules run at, over the factory's
 * model.
 *
 * **A row is an item of an array met on a walk of the model along the place**,
 * and not what `fieldTreeOf` or a `valueOf` would find: Angular has no field for
 * a value that is `undefined`, and a row holds such a name all the same. An item
 * that is a string or an array is a position with no names (R1). An entry of an
 * object is no item, `applyEach` over it included (D14).
 *
 * **One `computed` for each name a place is asked for**, as the source has for
 * the form's: a rule in a row runs again for the cells it names, and not for
 * the others of its row.
 *
 * What is kept for a place is held by the place, weakly, so it goes with the
 * field.
 *
 * @param findKey - answers with an object's own spelling of a key, under a
 *                  casing rule: the source's.
 */
export const createRowScope = (
  model: Signal<unknown>,
  findKey: (
    held: Record<string, unknown>,
    key: string,
    caseInsensitive: boolean
  ) => string | undefined
): RowScope => {

  const memos = new WeakMap<Place, Memo>();

  // A field of the form itself is in a row only where the model is an array, so
  // a rule on one asks this, once for all of them, and walks nothing.
  const isArrayModel = computed(() => Array.isArray(model()));

  /** The items at the place and around it, the innermost first. */
  const walk = (place: Place): readonly Item[] => {

    const items: Item[] = [];
    let held: unknown = model();

    for (const key of keysOf(place)) {

      if (typeof held !== 'object' || held === null) {
        break;
      }

      const isItem = Array.isArray(held);
      held = (held as Record<string, unknown>)[key];

      if (isItem) {
        items.unshift({ value: held, index: Number(key) });
      }
    }

    return items;
  };

  const memoOf = (place: Place): Memo => {

    let memo = memos.get(place);

    if (memo === undefined) {
      const items = computed(() => walk(place));

      memo = {
        rows: computed(() =>
          items()
            .map(({ value }) => value)
            .filter((value): value is Record<string, unknown> =>
              typeof value === 'object' && value !== null && !Array.isArray(value))
        ),
        index: computed(() => items()[0]?.index),
        // Not the walk for a field of the form itself, and a `computed`, so that
        // a rule does not run again for its keys, which an insert above changes.
        inRow: computed(() => {
          const { length } = keysOf(place);

          return length > 1 ? items().length > 0 : length === 1 && isArrayModel();
        }),
        exact: new Map(),
        folded: new Map(),
      };
      memos.set(place, memo);
    }

    return memo;
  };

  const value = (
    place: Place,
    key: string,
    caseInsensitive: boolean
  ): RowValue | undefined => {

    const memo = memoOf(place);
    const cells = caseInsensitive ? memo.folded : memo.exact;
    let cell = cells.get(key);

    if (cell === undefined) {
      cell = computed(
        () => {
          for (const row of memo.rows()) {
            const name = findKey(row, key, caseInsensitive);

            if (name !== undefined) {
              return { value: row[name] };
            }
          }

          return undefined;
        },
        { equal: sameValue }
      );
      cells.set(key, cell);
    }

    return cell();
  };

  return {
    inRow: (place) => memoOf(place).inRow(),
    index: (place) => memoOf(place).index(),
    value,
  };
};
