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
 * Which row holds a name, and under which spelling. Of this only `absent` changes
 * with the name's value, and nothing with the row's position, so a rule that
 * reads the state of a row's field does not run again as its row moves.
 */
export interface RowKey {

  /** How many of the place's keys lead to the row from the form's root. */
  readonly depth: number;

  /** The row's own spelling of the name. */
  readonly name: string;

  /** Whether the value is `undefined`, for which Angular has no field. */
  readonly absent: boolean;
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

  /** `value`'s row, by its depth, or `undefined` where no row holds the name. */
  readonly holder: (
    place: Place,
    key: string,
    caseInsensitive: boolean
  ) => RowKey | undefined;
}

/** An item of an array that is at a place or around it. */
interface Item {
  readonly value: unknown;
  readonly index: number;

  /** How many keys lead to it from the form's root. */
  readonly depth: number;
}

/** An item that has names. */
interface Row extends Item {
  readonly value: Record<string, unknown>;
}

const hasNames = (item: Item): item is Row =>
  typeof item.value === 'object' && item.value !== null && !Array.isArray(item.value);

/** One `computed` for each name, per casing rule. */
interface Cells<T> {
  readonly exact: Map<string, Signal<T | undefined>>;
  readonly folded: Map<string, Signal<T | undefined>>;
}

/** What is kept for a place. */
interface Memo {
  readonly rows: Signal<readonly Row[]>;
  readonly index: Signal<number | undefined>;
  readonly inRow: Signal<boolean>;
  readonly values: Cells<RowValue>;
  readonly holders: Cells<RowKey>;
}

const sameValue = (a: RowValue | undefined, b: RowValue | undefined): boolean =>
  a === b || (a !== undefined && b !== undefined && Object.is(a.value, b.value));

const sameKey = (a: RowKey | undefined, b: RowKey | undefined): boolean =>
  a === b || (
    a !== undefined && b !== undefined &&
    a.depth === b.depth && a.name === b.name && a.absent === b.absent
  );

/**
 * The keys of a place, or `undefined` once its field has left the form: Angular
 * throws NG01904 for the place of a row that was taken out of its array. A rule
 * there reads the form's names, as one in no row does.
 */
export const keysOf = (place: Place): readonly string[] | undefined => {
  try {
    return place();
  } catch {
    return undefined;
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

    for (const [at, key] of (keysOf(place) ?? []).entries()) {

      if (typeof held !== 'object' || held === null) {
        break;
      }

      const isItem = Array.isArray(held);
      held = (held as Record<string, unknown>)[key];

      if (isItem) {
        items.unshift({ value: held, index: Number(key), depth: at + 1 });
      }
    }

    return items;
  };

  const memoOf = (place: Place): Memo => {

    let memo = memos.get(place);

    if (memo === undefined) {
      const items = computed(() => walk(place));

      memo = {
        rows: computed(() => items().filter(hasNames)),
        index: computed(() => items()[0]?.index),
        // Not the walk for a field of the form itself, and a `computed`, so that
        // a rule does not run again for its keys, which an insert above changes.
        inRow: computed(() => {
          const { length } = keysOf(place) ?? [];

          return length > 1 ? items().length > 0 : length === 1 && isArrayModel();
        }),
        values: { exact: new Map(), folded: new Map() },
        holders: { exact: new Map(), folded: new Map() },
      };
      memos.set(place, memo);
    }

    return memo;
  };

  /** What `answer` makes of the innermost row that holds the name, kept in `cells`. */
  const find = <T>(
    { rows }: Memo,
    { exact, folded }: Cells<T>,
    key: string,
    caseInsensitive: boolean,
    answer: (row: Row, name: string) => T,
    equal: (a: T | undefined, b: T | undefined) => boolean
  ): T | undefined => {

    const cells = caseInsensitive ? folded : exact;
    let cell = cells.get(key);

    if (cell === undefined) {
      cell = computed(
        () => {
          for (const row of rows()) {
            const name = findKey(row.value, key, caseInsensitive);

            if (name !== undefined) {
              return answer(row, name);
            }
          }

          return undefined;
        },
        { equal }
      );
      cells.set(key, cell);
    }

    return cell();
  };

  return {
    inRow: (place) => memoOf(place).inRow(),
    index: (place) => memoOf(place).index(),
    value: (place, key, caseInsensitive) => {
      const memo = memoOf(place);

      return find<RowValue>(memo, memo.values, key, caseInsensitive,
        ({ value }, name) => ({ value: value[name] }), sameValue);
    },
    holder: (place, key, caseInsensitive) => {
      const memo = memoOf(place);

      return find<RowKey>(memo, memo.holders, key, caseInsensitive,
        ({ value, depth }, name) => ({ depth, name, absent: value[name] === undefined }), sameKey);
    },
  };
};
