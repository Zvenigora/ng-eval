import { type EffectKey, checkBatch } from './engine-batch';
import type { RuleEffect } from './rule-result';

/**
 * `checkBatch`: the Phase 13 plan's § 3.7, D8, D14, D16 and R9, on a batch
 * built here. The engine's own rows are `rule-engine.spec.ts`'.
 */

const effect = (name: string, ...args: unknown[]): RuleEffect => Object.freeze({ name, args: Object.freeze(args) });

/** Each effect's rule: `r0`, `r1`, … by its index. */
const owners = (effects: readonly RuleEffect[]): string[] => effects.map((_, index) => `r${index}`);

/** A key on the first argument, and the calls it gets. */
const first = () => {
  const calls: (readonly unknown[])[] = [];
  const key: EffectKey = (args) => {
    calls.push(args);
    return args[0];
  };
  return { key, calls };
};

const check = (effects: readonly RuleEffect[], keys: Record<string, EffectKey>) =>
  checkBatch(effects, owners(effects), new Map(Object.entries(keys)));

describe('checkBatch (§ 3.7, D8, D14, D16, R9)', () => {
  it('finds no conflict when the effects of one name and key have equal arguments, NaN equal to NaN', () => {
    const { key } = first();
    const result = check([effect('set', 'f', 1, NaN), effect('set', 'f', 1, NaN)], { set: key });
    expect(result.conflicts).toEqual([]);
    expect(result.thrown).toEqual([]);
  });

  it('lists a conflict for arguments that differ in an element, its name, its key and every effect of that key', () => {
    const { key } = first();
    const batch = [effect('set', 'f', 1), effect('set', 'g', 9), effect('set', 'f', 2)];
    expect(check(batch, { set: key }).conflicts).toEqual([
      { name: 'set', key: 'f', effects: [{ index: 0, rule: 'r0' }, { index: 2, rule: 'r2' }] },
    ]);
  });

  it('compares every argument, not the first alone, and the count', () => {
    const { key } = first();
    expect(check([effect('set', 'f', 1, 'a'), effect('set', 'f', 1, 'b')], { set: key }).conflicts).toHaveLength(1);
    expect(check([effect('set', 'f', 1), effect('set', 'f', 1, undefined)], { set: key }).conflicts).toHaveLength(1);
  });

  it('flags equal-looking objects, and not the same object (D8)', () => {
    const { key } = first();
    const value = { n: 1 };
    expect(check([effect('set', 'f', { n: 1 }), effect('set', 'f', { n: 1 })], { set: key }).conflicts).toHaveLength(1);
    expect(check([effect('set', 'f', value), effect('set', 'f', value)], { set: key }).conflicts).toEqual([]);
  });

  it('tells 0 from -0 in the arguments, as Object.is does', () => {
    const { key } = first();
    expect(check([effect('set', 'f', 0), effect('set', 'f', -0)], { set: key }).conflicts).toHaveLength(1);
  });

  it('groups by key with Object.is: NaN keys are one key, and two objects that look alike are two', () => {
    const nan: EffectKey = () => NaN;
    expect(check([effect('set', 1), effect('set', 2)], { set: nan }).conflicts).toEqual([
      { name: 'set', key: NaN, effects: [{ index: 0, rule: 'r0' }, { index: 1, rule: 'r1' }] },
    ]);
    const fresh: EffectKey = () => ({});
    expect(check([effect('set', 1), effect('set', 2)], { set: fresh }).conflicts).toEqual([]);
  });

  it('never compares effects of two names, even with one key', () => {
    const { key } = first();
    expect(check([effect('set', 'f', 1), effect('put', 'f', 2)], { set: key, put: key }).conflicts).toEqual([]);
  });

  it('never checks a name with no key', () => {
    expect(check([effect('notify', 'a', 1), effect('notify', 'a', 2)], {}).conflicts).toEqual([]);
  });

  it("lists one conflict per name and key, in the order of each one's first effect, with every effect of it (D14)", () => {
    const { key } = first();
    const batch = [
      effect('put', 'p', 1),
      effect('set', 'f', 1),
      effect('set', 'f', 1),
      effect('put', 'p', 2),
      effect('set', 'f', 3),
    ];
    const { conflicts } = check(batch, { set: key, put: key });
    expect(conflicts).toEqual([
      { name: 'put', key: 'p', effects: [{ index: 0, rule: 'r0' }, { index: 3, rule: 'r3' }] },
      {
        name: 'set',
        key: 'f',
        effects: [{ index: 1, rule: 'r1' }, { index: 2, rule: 'r2' }, { index: 4, rule: 'r4' }],
      },
    ]);
    expect(Object.isFrozen(conflicts)).toBe(true);
    expect(Object.isFrozen(conflicts[0])).toBe(true);
    expect(Object.isFrozen(conflicts[0].effects)).toBe(true);
    expect(Object.isFrozen(conflicts[0].effects[0])).toBe(true);
  });

  it("calls each effect's key once, in the batch's order, with its arguments, an effect alone of its name included (D16)", () => {
    const set = first();
    const put = first();
    const batch = [effect('set', 'f', 1), effect('notify', 'x'), effect('put', 'p'), effect('set', 'g', 2)];
    check(batch, { set: set.key, put: put.key });
    expect(set.calls).toHaveLength(2);
    expect(set.calls[0]).toBe(batch[0].args);
    expect(set.calls[1]).toBe(batch[3].args);
    expect(put.calls).toHaveLength(1);
    expect(put.calls[0]).toBe(batch[2].args);
  });

  it('stops at the first key that throws: no later key is called, no conflict is listed, and a thrown undefined is kept (R9)', () => {
    const later = first();
    const fail: EffectKey = () => {
      throw undefined;
    };
    const { key } = first();
    const batch = [effect('set', 'f', 1), effect('set', 'f', 2), effect('bad'), effect('put', 'p')];
    const result = check(batch, { set: key, bad: fail, put: later.key });
    expect(result.thrown).toHaveLength(1);
    expect(result.thrown[0]).toBeUndefined();
    expect(result.conflicts).toEqual([]);
    expect(later.calls).toEqual([]);
  });
});
