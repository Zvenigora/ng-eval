import { Signal, computed } from '@angular/core';
import { createManagedMetadataKey } from '@angular/forms/signals';

// `docs/forms/phase-18-plan.md` § 3.7 (reading 17, finding 6, M8): a plain
// metadata key builds each field's value as a `computed` with Angular's default
// equality, so a fresh list or map equal to the last one notifies every reader.
// A managed key hands its `create` the field's data and keeps what `create`
// returns, so each field node - each item of an array field among them - holds
// one `computed` with the equality below. The two functions are `/reactive`'s
// `field-schema.ts`'s, written again here (P17): an entry point reaches
// another only through a published specifier.

/** Two class lists are equal when they hold the same names in the same order. */
const sameClassList = (
  previous: readonly string[] | undefined,
  next: readonly string[] | undefined
): boolean =>
  previous === next ||
  (previous !== undefined &&
    next !== undefined &&
    previous.length === next.length &&
    previous.every((name, index) => Object.is(name, next[index])));

/**
 * Two style maps are equal when they hold the same keys with the same values,
 * in any order. A key `next` lacks reads `undefined` there, or a member it
 * inherits, and neither is a string, which every value of `previous` is:
 * `toStyleMap` keeps strings only.
 */
const sameStyleMap = (
  previous: Readonly<Record<string, string>> | undefined,
  next: Readonly<Record<string, string>> | undefined
): boolean => {
  if (previous === next) {
    return true;
  }

  if (previous === undefined || next === undefined) {
    return false;
  }

  const keys = Object.keys(previous);

  return (
    keys.length === Object.keys(next).length &&
    keys.every((key) => Object.is(previous[key], next[key]))
  );
};

/**
 * The metadata key `evalClass` writes through, created once, at module scope,
 * as `TEXT` is. A field's `metadata(CLASS)` is a signal of its class list,
 * which does not notify when the new list equals the last one: the same names
 * in the same order, each compared by `Object.is`.
 */
export const CLASS = createManagedMetadataKey<
  Signal<readonly string[] | undefined>,
  readonly string[]
>((_state, data) => computed(() => data(), { equal: sameClassList }));

/**
 * The metadata key `evalStyle` writes through, created once, at module scope,
 * as `TEXT` is. A field's `metadata(STYLE)` is a signal of its style map, which
 * does not notify when the new map equals the last one: the same keys, in any
 * order, each value compared by `Object.is`.
 */
export const STYLE = createManagedMetadataKey<
  Signal<Readonly<Record<string, string>> | undefined>,
  Readonly<Record<string, string>>
>((_state, data) => computed(() => data(), { equal: sameStyleMap }));
