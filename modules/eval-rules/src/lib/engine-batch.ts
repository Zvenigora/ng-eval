import type { RuleEngineConflict } from './engine-report';
import type { RuleEffect } from './rule-result';

/**
 * A batch's conflicts: the Phase 13 plan's § 3.7, D8, D14, D16 and R9, each
 * of which is a row of `engine-batch.spec.ts` or `rule-engine.spec.ts`.
 * Internal: the engine calls it before its sink.
 */

/** An effect's `key`, as the engine read it from its declaration. */
export type EffectKey = (args: readonly unknown[]) => unknown;

/**
 * What `checkBatch` found: each conflict, or, when a `key` threw, what it
 * threw, as the one element of `thrown`, so that a thrown `undefined` is
 * still present, and no conflict.
 */
export interface BatchCheck {
  readonly conflicts: readonly RuleEngineConflict[];
  readonly thrown: readonly unknown[];
}

/** Whether two argument lists are equal: the same count, each element `Object.is` to its partner (D8). */
const sameArgs = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]));

/** The effects of one name whose keys are one value, by their index in the batch. */
interface Group {
  readonly name: string;
  readonly key: unknown;
  readonly indexes: number[];
}

/**
 * Calls the `key` of each effect whose name has one, once, with the effect's
 * arguments, in the batch's order (D16), and groups the effects by name and
 * key (`Object.is`). A group whose effects do not all have equal arguments is
 * a conflict (D14), listed in the order of its first effect. The first `key`
 * that throws ends the check: no later `key` is called, and no conflict is
 * listed (R9).
 *
 * @param effects the batch
 * @param rules the `id` of the rule each effect of the batch came from
 * @param keys each effect name's `key`, for the names whose declaration has one
 */
export const checkBatch = (
  effects: readonly RuleEffect[],
  rules: readonly string[],
  keys: ReadonlyMap<string, EffectKey>
): BatchCheck => {
  const groups: Group[] = [];
  for (let index = 0; index < effects.length; index++) {
    const { name, args } = effects[index];
    const key = keys.get(name);
    if (key === undefined) {
      continue;
    }
    let value: unknown;
    try {
      value = key(args);
    } catch (thrown) {
      return Object.freeze({ conflicts: Object.freeze([]), thrown: Object.freeze([thrown]) });
    }
    const group = groups.find((one) => one.name === name && Object.is(one.key, value));
    if (group === undefined) {
      groups.push({ name, key: value, indexes: [index] });
    } else {
      group.indexes.push(index);
    }
  }
  const conflicts = groups
    .filter(({ indexes }) => indexes.some((index) => !sameArgs(effects[index].args, effects[indexes[0]].args)))
    .map(({ name, key, indexes }) =>
      Object.freeze({
        name,
        key,
        effects: Object.freeze(indexes.map((index) => Object.freeze({ index, rule: rules[index] }))),
      })
    );
  return Object.freeze({ conflicts: Object.freeze(conflicts), thrown: Object.freeze([]) });
};
