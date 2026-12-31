import { AnyNode } from 'acorn';
import { Registry } from '../classes/common';
import { EvalContext, EvalScope, EvalState } from '../classes/eval';
import { evaluate, parse } from '../functions';
import { safeSetProperty } from './prototype-pollution-guard';

/**
 * A member write assigns - `docs/backlog-retired.md` A23.
 *
 * `safeSetProperty` is the write half of the prototype-pollution guard, and its
 * refusals are pinned by `eval.service.prototype-pollution.spec.ts`. This file
 * covers what happens *after* them. Up to 0.9.x the write was
 * `Object.defineProperty` with a writable, enumerable, configurable
 * descriptor, which differs from an assignment in every row below: it
 * replaced an own accessor and hid an inherited one without running either
 * setter, made a non-enumerable property enumerable, refused every
 * non-configurable property, and silently replaced an accessor that has no
 * setter.
 *
 * The frozen-object row is the one that does not discriminate: a frozen
 * object refuses a definition as it refuses an assignment. It pins the message.
 */
describe('safeSetProperty - a member write assigns', () => {

  const run = (source: string, context: Record<string, unknown> = {}): unknown =>
    evaluate(parse(source, { ecmaVersion: 2020 }) as AnyNode, EvalState.fromContext(context));

  it('should write a regex literal\'s lastIndex', () => {
    expect(run('let r = /a/g; r.lastIndex = 3; r.lastIndex')).toBe(3);
  });

  it('should truncate an array through its length', () => {
    expect(run('let a = [1, 2]; a.length = 0; a')).toEqual([]);
  });

  it('should run an own setter on the caller\'s object, and leave it an accessor', () => {
    const calls: unknown[] = [];
    let store: unknown = 1;
    const o = {};
    Object.defineProperty(o, 'v', {
      get: () => store,
      set: (x: unknown) => { calls.push(x); store = x; },
      enumerable: true,
      configurable: true,
    });

    expect(run('o.v = 5', { o })).toBe(5);

    expect(calls).toEqual([5]);
    expect(store).toBe(5);
    const after = Object.getOwnPropertyDescriptor(o, 'v');
    expect(typeof after?.set).toBe('function');
    expect(after && 'value' in after).toBe(false);
  });

  it('should run an inherited setter, through an assignment and an update', () => {
    class Box {
      readonly calls: number[] = [];
      private stored = 1;
      get v(): number { return this.stored; }
      set v(x: number) { this.calls.push(x); this.stored = x; }
    }
    const b = new Box();

    run('b.v = 5', { b });
    run('b.v++', { b });

    expect(b.calls).toEqual([5, 6]);
    expect(b.v).toBe(6);
    expect(Object.getOwnPropertyDescriptor(b, 'v')).toBeUndefined();
  });

  it('should keep a non-enumerable property non-enumerable', () => {
    const o: Record<string, unknown> = {};
    Object.defineProperty(o, 'h', { value: 1, writable: true, enumerable: false, configurable: true });

    run('o.h = 2', { o });

    expect(o['h']).toBe(2);
    expect(Object.getOwnPropertyDescriptor(o, 'h')?.enumerable).toBe(false);
    expect(Object.keys(o)).toEqual([]);
  });

  it('should write a writable, non-configurable own property', () => {
    const o: Record<string, unknown> = {};
    Object.defineProperty(o, 'f', { value: 1, writable: true, enumerable: true, configurable: false });

    run('o.f = 2', { o });

    expect(o['f']).toBe(2);
    expect(Object.getOwnPropertyDescriptor(o, 'f')?.configurable).toBe(false);
  });

  it('should throw with the prefix for a frozen object, and write nothing', () => {
    const o = Object.freeze({ a: 1 });

    expect(() => run('o.a = 2', { o })).toThrow(/^Failed to set property "a": /);

    expect(o.a).toBe(1);
  });

  it('should throw with the prefix for an accessor that has no setter', () => {
    const o = {};
    Object.defineProperty(o, 'g', { get: () => 1, enumerable: true, configurable: true });

    expect(() => run('o.g = 2', { o })).toThrow(/^Failed to set property "g": /);

    expect(typeof Object.getOwnPropertyDescriptor(o, 'g')?.get).toBe('function');
  });
});

/**
 * A write to an `EvalScope` is refused - `docs/backlog-retired.md` A51.
 *
 * The scope is read through its `get`, so a property set on the instance was
 * never read back, and the instance's own fields could be replaced. The
 * refusal is by class, after `refuseContextWrite` and before the blocklist,
 * so it names its own layer whatever the key. Through an expression it runs
 * after the right side and after a write policy; `assignment-target.spec.ts`
 * group J pins that.
 */
describe('safeSetProperty - an evaluation scope is not written', () => {

  const scopeWrite = 'Write to an evaluation scope is blocked';

  const run = (source: string, context: Record<string, unknown> = {}): unknown =>
    evaluate(parse(source, { ecmaVersion: 2020 }) as AnyNode, EvalState.fromContext(context));

  it('should refuse an EvalScope, and leave its fields and its context', () => {
    const inner = { k: 1 };
    const ns = new EvalScope(inner, { global: true });
    const options = ns.options;

    expect(() => safeSetProperty(ns, 'k', 5)).toThrow(scopeWrite);
    expect(() => safeSetProperty(ns, '_context', 9)).toThrow(scopeWrite);

    expect(Object.prototype.hasOwnProperty.call(ns, 'k')).toBe(false);
    expect(ns.context).toBe(inner);
    expect(ns.options).toBe(options);
    expect(inner).toEqual({ k: 1 });
  });

  it('should refuse a subclass of EvalScope', () => {
    class Sub extends EvalScope {}
    const ns = new Sub({ k: 1 }, { global: true });

    expect(() => safeSetProperty(ns, 'k', 5)).toThrow(scopeWrite);

    expect(Object.prototype.hasOwnProperty.call(ns, 'k')).toBe(false);
  });

  it('should refuse an EvalScope before the blocklist, under its own message', () => {
    const ns = new EvalScope({ k: 1 }, { global: true });

    expect(() => safeSetProperty(ns, 'constructor', 5)).toThrow(scopeWrite);
  });

  it('should write the object a namespaced scope holds, which is not a scope', () => {
    const inner = { k: 1 };
    const ns = new EvalScope(inner, { namespace: 'n' });

    expect(run('ns.n.k = 7', { ns })).toBe(7);

    expect(inner).toEqual({ k: 7 });
  });
});

/**
 * A write to a `Registry`'s own member is refused - `docs/backlog-retired.md`
 * A60.
 *
 * The evaluator reads a `Registry` that is a context by calling its methods,
 * and they read its fields. A host that also holds it in its own data, `self`
 * here, let an expression replace either, and a later read of a name could
 * throw, or answer what the expression chose. The refusal is by class, on the
 * converted key, after the right side and after a write policy. `self.k = 5`
 * is still an own property on the instance (`assignment-target.spec.ts`
 * group H).
 */
describe('safeSetProperty - a registry\'s own members are not written', () => {

  const refusal = (key: PropertyKey): string => `Write to a registry's own member "${String(key)}" is blocked`;

  const ownMembers = [...Reflect.ownKeys(Registry.prototype), ...Reflect.ownKeys(new Registry())]
    .filter((key) => key !== 'constructor');

  it('should refuse each member of the class and each field of an instance', () => {
    for (const key of ['get', 'set', 'has', 'size', Symbol.iterator, '_registry', 'type', 'options', '_options']) {
      expect(ownMembers).toContain(key);
    }

    for (const key of ownMembers) {
      const registry = new Registry<unknown, unknown>([['k', 1]]);
      const before = Object.getOwnPropertyDescriptors(registry);

      expect(() => safeSetProperty(registry, key, 1)).toThrow(refusal(key));

      expect(Object.getOwnPropertyDescriptors(registry)).toEqual(before);
      expect(registry.get('k')).toBe(1);
    }
  });

  it('should refuse them on a subclass of Registry', () => {
    class Sub extends Registry<unknown, unknown> {}
    const registry = new Sub([['k', 1]]);

    expect(() => safeSetProperty(registry, 'get', 1)).toThrow(refusal('get'));

    expect(registry.get('k')).toBe(1);
  });

  it('should refuse a key that converts to a member\'s name', () => {
    const registry = new Registry<unknown, unknown>([['k', 1]]);

    expect(() => safeSetProperty(registry, ['_registry'], 1)).toThrow(refusal('_registry'));

    expect(registry.get('k')).toBe(1);
  });

  it('should refuse constructor under the blocklist\'s message', () => {
    expect(() => safeSetProperty(new Registry(), 'constructor', 1))
      .toThrow('Access to dangerous property "constructor" is blocked for security reasons');
  });

  it('should write the same names on an object that is not a Registry', () => {
    const o: Record<string, unknown> = {};

    safeSetProperty(o, 'get', 1);
    safeSetProperty(o, 'type', 2);

    expect(o).toEqual({ get: 1, type: 2 });
  });

  describe.each([
    ['case-sensitive', false],
    ['caseInsensitive', true],
  ])('%s', (_mode, caseInsensitive) => {

    const options = { caseInsensitive };

    const on = (context: EvalContext) => (source: string): unknown =>
      evaluate(parse(source, { ecmaVersion: 2020 }) as AnyNode, EvalState.fromContext(context, options));

    const holdingItself = (): Registry<unknown, unknown> => {
      const registry = new Registry<unknown, unknown>([['k', 1]], options);
      registry.set('self', registry);
      return registry;
    };

    it.each([
      ['self.get = 1', 'get'],
      ['this.self.get = 1', 'get'],
      ['self["get"] = 1', 'get'],
      ['self[["get"]] = 1', 'get'],
      ['self.get = x => 99', 'get'],
      ['self.get += 1', 'get'],
      ['self.get++', 'get'],
      ['self.set = 1', 'set'],
      ['self._registry = 1', '_registry'],
      ['self._registry = ({ get: x => 99 })', '_registry'],
      ['self.options = 1', 'options'],
      ['self._options = 1', '_options'],
      ['self._options = ({ caseInsensitive: true })', '_options'],
    ])('should refuse `%s` on the context\'s own Registry, and leave its names readable and writable', (source, key) => {
      const run = on(EvalContext.fromContext(holdingItself(), options));

      expect(() => run(source)).toThrow(refusal(key));

      expect(run('k')).toBe(1);
      expect(run('this.k')).toBe(1);
      expect(run('k = 5')).toBe(5);
      expect(run('k')).toBe(5);
    });

    it('should refuse the member a namespace reaches on a prior scope\'s Registry', () => {
      const context = EvalContext.fromContext({}, options);
      context.priorScopes.push(new EvalScope(new Registry<unknown, unknown>([['k', 1]], options),
        { global: true, namespace: 'ns', caseInsensitive }));
      const run = on(context);

      expect(() => run('ns.get = 1')).toThrow(refusal('get'));

      expect(run('k')).toBe(1);
    });

    it('should refuse it on a Registry the evaluator does not read, and write any other key there', () => {
      const r = new Registry<unknown, unknown>([['k', 1]], options);
      const run = on(EvalContext.fromContext({ r }, options));

      expect(() => run('r.get = 1')).toThrow(refusal('get'));
      expect(run('r.mine = 5')).toBe(5);

      expect(Object.getOwnPropertyDescriptor(r, 'mine')?.value).toBe(5);
      expect(r.has('mine')).toBe(false);
    });

    it.each([
      ['allows', true, ['f', 'policy:get'], refusal('get')],
      ['refuses', false, ['f', 'policy:get'], 'the policy refuses'],
    ])('should refuse after the right side and a write policy that %s it', (_name, allows, order, message) => {
      const log: string[] = [];
      class Policed extends EvalContext {
        override checkMemberWrite(write: { key: unknown }): void {
          log.push(`policy:${String(write.key)}`);
          if (!allows) {
            throw new Error('the policy refuses');
          }
        }
      }
      const registry = holdingItself();
      registry.set('f', () => { log.push('f'); return 7; });
      const run = on(new Policed(registry, options));

      expect(() => run('self.get = f()')).toThrow(message);

      expect(log).toEqual(order);
      expect(run('k')).toBe(1);
    });
  });

  it('should refuse a case variant that reaches a member, under caseInsensitive', () => {
    const options = { caseInsensitive: true };
    const registry = new Registry<unknown, unknown>([['k', 1]], options);
    registry.set('self', registry);
    const run = (source: string): unknown =>
      evaluate(parse(source, { ecmaVersion: 2020 }) as AnyNode, EvalState.fromContext(registry, options));

    expect(() => run('self.GET = 1')).toThrow(refusal('get'));
    expect(() => run('self._REGISTRY = 1')).toThrow(refusal('_registry'));

    expect(run('k')).toBe(1);
  });

  it('should write a case variant as any key case-sensitively, where it shadows nothing', () => {
    const registry = new Registry<unknown, unknown>([['k', 1]]);
    registry.set('self', registry);
    const run = (source: string): unknown =>
      evaluate(parse(source, { ecmaVersion: 2020 }) as AnyNode, EvalState.fromContext(registry));

    expect(run('self.GET = 1')).toBe(1);

    expect(run('k')).toBe(1);
  });
});
