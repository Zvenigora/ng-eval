import { Injector, WritableSignal, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BlockedWriteError, CompilerService, EvalContext, EvalHooks, EvalScope, EvalState } from '@zvenigora/ng-eval-core';
import { EvalSignal, EvalSignalOptions, createEvalSignal } from './eval-signal';
import { SignalContextSource, SignalContextWriteError, createSignalContext } from './signal-context';

describe('createEvalSignal', () => {

  let compiler: CompilerService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    compiler = TestBed.inject(CompilerService);
  });

  /**
   * Every case here goes through the factory rather than through the adapter
   * (plan S 6.1): the seam this library is built on is how the *evaluator*
   * consumes what the adapter produced, and an assertion that never leaves
   * the adapter cannot see a defect living there.
   *
   * `createState` is spied on as the recompute counter. It is called exactly
   * once per recompute by design (S 3.3.1), so its call count is the walk
   * count, and its return values are the states themselves.
   */
  const create = (
    expression: string,
    source: SignalContextSource | EvalContext,
    options?: EvalSignalOptions
  ): EvalSignal<unknown> =>
    TestBed.runInInjectionContext(() => createEvalSignal(expression, source, options));

  const statesBuilt = (spy: jest.SpyInstance): EvalState[] =>
    spy.mock.results.map((result) => result.value as EvalState);

  describe('reactivity', () => {

    it('should resolve a value and recompute when a signal it read changes', () => {
      const c = signal(1);
      const value = create('c + 1', { c });

      expect(value()).toEqual(2);

      c.set(10);

      expect(value()).toEqual(11);
    });

    it('should recompute for the one key the expression names and no other', () => {
      const a = signal(1);
      const b = signal(2);
      const c = signal(3);
      const states = jest.spyOn(compiler, 'createState');

      const value = create('a + 1', { a, b, c });

      expect(value()).toEqual(2);
      expect(states).toHaveBeenCalledTimes(1);

      b.set(20);
      c.set(30);

      expect(value()).toEqual(2);
      expect(states).toHaveBeenCalledTimes(1);

      // Without this half the negative assertions above would pass equally
      // against a signal that never recomputes at all.
      a.set(10);

      expect(value()).toEqual(11);
      expect(states).toHaveBeenCalledTimes(2);
    });

    it('should not recompute on a second read with nothing changed', () => {
      const states = jest.spyOn(compiler, 'createState');
      const value = create('c + 1', { c: signal(1) });

      expect(value()).toEqual(2);
      expect(value()).toEqual(2);
      expect(value()).toEqual(2);

      expect(states).toHaveBeenCalledTimes(1);
    });

  });

  describe('compilation and state', () => {

    it('should compile once across many recomputes', () => {
      const c = signal(1);
      const compile = jest.spyOn(compiler, 'compile');
      const states = jest.spyOn(compiler, 'createState');

      const value = create('c + 1', { c });

      for (let i = 1; i <= 5; i++) {
        c.set(i);
        expect(value()).toEqual(i + 1);
      }

      expect(states).toHaveBeenCalledTimes(5);
      expect(compile).toHaveBeenCalledTimes(1);
    });

    it('should build a distinct EvalState for each recompute', () => {
      const c = signal(1);
      const states = jest.spyOn(compiler, 'createState');

      const value = create('c + 1', { c });

      expect(value()).toEqual(2);
      c.set(2);
      expect(value()).toEqual(3);
      c.set(3);
      expect(value()).toEqual(4);

      const built = statesBuilt(states);

      // Asserted directly here rather than through its consequence, which is
      // what step 4 covers. `EvalResult.trace` is drained by nothing on this
      // path - `eval-core` 0.6.0's `clearTrace()` is opt-in and uncalled here,
      // and no service drains these states at destroy - and `setSuccess` does
      // not clear a previous run's error fields, so a reused state would grow
      // and would report a stale failure (S 3.3.1).
      expect(built).toHaveLength(3);
      expect(new Set(built).size).toEqual(3);

      // The other half of the same decision: the identity-bearing part is
      // deliberately *not* rebuilt. One adapter, with its lookup and its
      // priorScopes, survives every recompute.
      expect(new Set(built.map((state) => state.context)).size).toEqual(1);
    });

  });

  describe('equal', () => {

    const structural = (a: unknown, b: unknown): boolean =>
      JSON.stringify(a) === JSON.stringify(b);

    it('should stop a structurally equal recompute reaching a consumer', () => {
      const c = signal(1);
      const value = create('[c > 0]', { c }, { equal: structural });

      let downstream = 0;
      const view = computed(() => {
        downstream++;
        return value();
      });

      expect(view()).toEqual([true]);
      expect(downstream).toEqual(1);

      c.set(2);

      expect(view()).toEqual([true]);
      expect(downstream).toEqual(1);
    });

    it('should re-notify without it, which is what makes the case above load-bearing', () => {
      const c = signal(1);
      const value = create('[c > 0]', { c });

      let downstream = 0;
      const view = computed(() => {
        downstream++;
        return value();
      });

      expect(view()).toEqual([true]);

      c.set(2);

      // A fresh array per recompute, so `Object.is` never dedupes and every
      // downstream consumer re-runs - the reason `equal` is on the options
      // at all.
      expect(view()).toEqual([true]);
      expect(downstream).toEqual(2);
    });

  });

  describe('onError', () => {

    const throwing = () => ({ explode: () => { throw new Error('boom'); } });

    it('should throw by default', () => {
      const value = create('explode()', throwing());

      expect(() => value()).toThrow('boom');
    });

    it('should yield undefined in undefined mode', () => {
      const value = create('explode()', throwing(), { onError: 'undefined' });

      expect(value()).toBeUndefined();
    });

    it('should pass the error to a mapper and use its result', () => {
      const seen: unknown[] = [];
      const value = create('explode()', throwing(), {
        onError: (error) => { seen.push(error); return 'fallback'; },
      });

      expect(value()).toEqual('fallback');
      expect(seen).toHaveLength(1);
      expect((seen[0] as Error).message).toContain('boom');
    });

  });

  /**
   * `eval-core` 0.16.0's reads and writes, through a signal (SR24;
   * `docs/a48/plan.md` § 3.6, step 6), in both modes. Up to `eval-core`
   * 0.15.1 an inherited getter's throw read `undefined` under every policy, in
   * both modes (`docs/backlog-retired.md` A55; under `caseInsensitive` an own
   * getter's already threw), and under `caseInsensitive` a prototype accessor
   * was called twice for one read (A48). The signal context's own
   * write policy is asked before eval-core refuses a write to the context or
   * to an `EvalScope` (P-1, A50, A51), so a refusal stays its own error.
   */
  describe('eval-core 0.16.0 through a signal (docs/a48/plan.md, step 6)', () => {

    class ThrowingGetter {
      get t(): unknown {
        throw new Error('boom');
      }
    }
    const holdingThrowingGetter = () => ({ x: new ThrowingGetter() });

    describe.each([
      ['case-sensitive', false],
      ['caseInsensitive', true],
    ])('%s', (_mode, caseInsensitive) => {

      const eval_ = { caseInsensitive };

      it('should throw a getter\'s error under the default policy (A55)', () => {
        const value = create('x.t', holdingThrowingGetter(), { eval: eval_ });

        expect(() => value()).toThrow('boom');
      });

      it('should read a getter\'s error as undefined under onError undefined (A55)', () => {
        const value = create('x.t', holdingThrowingGetter(), { eval: eval_, onError: 'undefined' });

        expect(value()).toBeUndefined();
      });

      it('should pass a getter\'s error to a function policy (A55)', () => {
        const seen: unknown[] = [];
        const value = create('x.t', holdingThrowingGetter(), {
          eval: eval_,
          onError: (error) => { seen.push(error); return 'handled'; },
        });

        expect(value()).toEqual('handled');
        expect((seen[0] as Error).message).toEqual('boom');
      });

      it('should call a prototype accessor once for one read (A48)', () => {
        let calls = 0;
        class Holder {
          get g(): number {
            calls += 1;
            return 1;
          }
        }
        const value = create('c.g + 1', { c: new Holder() }, { eval: eval_ });

        expect(value()).toEqual(2);
        expect(calls).toEqual(1);
      });

      it('should refuse this.k = 5 as the signal context\'s own error, before eval-core (P-1, A50)', () => {
        const value = create('this.k = 5', { k: signal(1) }, { eval: eval_, onError: 'undefined' });

        let caught: unknown;
        try {
          value();
        } catch (error) {
          caught = error;
        }

        expect(caught).toBeInstanceOf(SignalContextWriteError);
        expect((caught as SignalContextWriteError).kind).toEqual('member');
        expect((caught as SignalContextWriteError).key).toEqual('k');
      });

      it('should refuse a write to an EvalScope as the signal context\'s own error, before eval-core (P-1, A51)', () => {
        const ns = new EvalScope({ k: 1 }, { global: true });
        const value = create('ns.k = 5', { ns }, { eval: eval_, onError: 'undefined' });

        let caught: unknown;
        try {
          value();
        } catch (error) {
          caught = error;
        }

        expect(caught).toBeInstanceOf(SignalContextWriteError);
        expect((caught as SignalContextWriteError).kind).toEqual('member');
        expect((caught as SignalContextWriteError).key).toEqual('k');
        expect(ns.context).toEqual({ k: 1 });
      });
    });
  });

  describe('forwarding options.eval to both halves', () => {

    it('should correct a property name from a single caseInsensitive', () => {
      const value = create(
        'user.NAME',
        { user: signal({ name: 'Ada' }) },
        { eval: { caseInsensitive: true } }
      );

      // The half that fails without forwarding. Property names are corrected
      // by the member visitor off `state.options`, so this passes only when
      // the factory also handed the option to `createState`. An identifier
      // case would pass with no forwarding at all - step 1's four
      // case-sensitivity specs did.
      expect(value()).toEqual('Ada');
    });

    it('should correct an identifier from the same single option', () => {
      const value = create('PRICE * 2', { price: signal(10) }, { eval: { caseInsensitive: true } });

      expect(value()).toEqual(20);
    });

    it('should correct neither without the option', () => {
      expect(create('user.NAME', { user: signal({ name: 'Ada' }) })()).toBeUndefined();
      expect(create('PRICE', { price: signal(10) })()).toBeUndefined();
    });

    it('should find a property added in the same interval as another is deleted, under a single caseInsensitive (eval-core A33)', () => {
      // `x` is a plain value in the source, so the write in place below is
      // not seen by the signal graph; `n` is what recomputes. The first walk
      // caches a miss for `C` on `x`, and the swap keeps the own-key count.
      const x: Record<string, unknown> = { a: 1, b: 2 };
      const n = signal(1);
      const value = create('[x.C, n]', { x, n }, { eval: { caseInsensitive: true } });

      expect(value()).toEqual([undefined, 1]);

      delete x['a'];
      x['c'] = 3;
      n.set(2);

      expect(value()).toEqual([3, 2]);
    });

  });

  describe('a pre-built EvalContext', () => {

    it('should be handed to the walk unchanged', () => {
      const context = createSignalContext({ c: signal(1) });
      const states = jest.spyOn(compiler, 'createState');

      const value = create('c + 1', context);

      expect(value()).toEqual(2);
      expect(statesBuilt(states)[0].context).toBe(context);
    });

    it('should keep its own options when the factory forwards different ones', () => {
      // Built case-sensitively by the caller, who owns the context half.
      const context = createSignalContext({ price: signal(10) });

      const value = create('PRICE', context, { eval: { caseInsensitive: true } });

      // The forwarding reaches the evaluation only, so the *resolver* - which
      // is what corrects identifiers - still matches case-sensitively and
      // `PRICE` misses. Contrast the factory-built case above, where the same
      // single option resolves. That asymmetry is inherent to accepting a
      // pre-built context (S 3.3).
      expect(value()).toBeUndefined();

      // ...and the factory did not retroactively rewrite what the caller set.
      expect(context.options).toEqual({});
    });

  });

  describe('the read-only write policy', () => {

    it('should raise an error naming both the key and the expression', () => {
      const value = create('count = 5', { count: signal(1) });

      let caught: unknown;
      try {
        value();
      } catch (error) {
        caught = error;
      }

      // The type survives to here only because the factory calls the free
      // `call` rather than `CompilerService.call`, which rethrows
      // `new Error(error.message)` and would leave nothing but a message to
      // match on (S 3.6.3). This assertion is what pins that choice.
      expect(caught).toBeInstanceOf(SignalContextWriteError);
      expect((caught as SignalContextWriteError).key).toEqual('count');
      expect((caught as SignalContextWriteError).expression).toEqual('count = 5');
      expect((caught as SignalContextWriteError).message).toEqual(
        "Cannot assign to 'count' in expression 'count = 5': "
        + 'the keys of a signal context are read-only.'
      );

      // The adapter's own key-only error, preserved rather than discarded.
      expect((caught as SignalContextWriteError).cause).toBeInstanceOf(SignalContextWriteError);
      expect(((caught as SignalContextWriteError).cause as SignalContextWriteError).expression)
        .toBeUndefined();
    });

    it('should not let onError undefined swallow it', () => {
      const value = create('count = 5', { count: signal(1) }, { onError: 'undefined' });

      // A write violation is a static property of the expression - illegal on
      // every recompute with every dataset - while `onError: 'undefined'`
      // exists so a *runtime* failure renders a blank. Routing this through
      // it would hand a consumer who set it for the ordinary reason a silent
      // blank for a bug in their own code (S 3.6.3).
      expect(() => value()).toThrow(SignalContextWriteError);
    });

    it('should not let an onError mapper swallow it', () => {
      const mapper = jest.fn(() => 'fallback');
      const value = create('count = 5', { count: signal(1) }, { onError: mapper });

      expect(() => value()).toThrow(SignalContextWriteError);
      expect(mapper).not.toHaveBeenCalled();
    });

    it('should leave the shared context uncorrupted for other signals on it', () => {
      const context = createSignalContext({ count: signal(1) });
      const writer = create('count = 5', context);
      const reader = create('count', context);

      expect(() => writer()).toThrow(SignalContextWriteError);

      // One `EvalContext` per signal is the design, and a landed write would
      // sit in `original` - ahead of the resolver in `get`'s order - and
      // shadow the source for the life of the context (S 3.2.2).
      expect(reader()).toEqual(1);
    });

    /**
     * A member write, through the factory. Measured on 0.2.x, every refused
     * row below reached `user()` and mutated it (`docs/backlog-retired.md`
     * C1); `signal-context.spec.ts` holds the same rows driven through
     * `EvalService` with no factory in between.
     */
    describe('a member write', () => {

      const userOf = () => signal({ name: 'Ada', n: 1, tags: ['a'] });

      it.each([
        ['an assignment', 'user.name = "Bob"'],
        ['an update', 'user.n++'],
        ['a write through a binding the expression declared', 'let u = user; u.name = "Bob"; u.name'],
        ['a write inside an arrow body', '[user].map(u => (u.name = "Bob"))[0]'],
      ])('should refuse %s into a signal value, and write nothing', (_label, source) => {
        const user = userOf();
        const value = create(source, { user });

        expect(() => value()).toThrow(SignalContextWriteError);

        expect(user()).toEqual({ name: 'Ada', n: 1, tags: ['a'] });
      });

      // A call does not make its result created, even when the call made it
      // new: it may be the caller's own object (`docs/backlog.md` A64).
      it('should refuse a write into a signal value a call hands back, and write nothing', () => {
        const user = userOf();
        const value = create('[user].find(u => true).name = "Bob"', { user });

        let caught: unknown;
        try {
          value();
        } catch (error) {
          caught = error;
        }

        expect(caught).toBeInstanceOf(SignalContextWriteError);
        expect((caught as SignalContextWriteError).kind).toEqual('member');
        expect((caught as SignalContextWriteError).key).toEqual('name');
        expect(user()).toEqual({ name: 'Ada', n: 1, tags: ['a'] });
      });

      it('should refuse a write into a new array a call made, though nothing given is at stake', () => {
        // `slice` copies, so there is nothing of the signal's to protect here:
        // the row pins only that a call's new result counts as given.
        const value = create('user.tags.slice()[0] = "x"', { user: userOf() });

        let caught: unknown;
        try {
          value();
        } catch (error) {
          caught = error;
        }

        expect(caught).toBeInstanceOf(SignalContextWriteError);
        expect((caught as SignalContextWriteError).kind).toEqual('member');
        expect((caught as SignalContextWriteError).key).toEqual(0);
      });

      it('should raise a member error naming the property and the expression', () => {
        const value = create('user.name = "Bob"', { user: userOf() });

        let caught: unknown;
        try {
          value();
        } catch (error) {
          caught = error;
        }

        expect(caught).toBeInstanceOf(SignalContextWriteError);
        expect((caught as SignalContextWriteError).kind).toEqual('member');
        expect((caught as SignalContextWriteError).key).toEqual('name');
        expect((caught as SignalContextWriteError).expression).toEqual('user.name = "Bob"');
        expect((caught as SignalContextWriteError).message).toEqual(
          "Cannot assign to member 'name' in expression 'user.name = \"Bob\"': "
          + 'a signal expression may write only into objects it created.'
        );

        // Re-raised with the expression added and the kind carried over.
        expect(((caught as SignalContextWriteError).cause as SignalContextWriteError).kind)
          .toEqual('member');
      });

      it('should not let onError undefined swallow it', () => {
        const value = create('user.name = "Bob"', { user: userOf() }, { onError: 'undefined' });

        expect(() => value()).toThrow(SignalContextWriteError);
      });

      it.each([
        ['a member of an object literal', 'let o = {}; o.a = 1; o.a', 1],
        ['a loop over its own bindings', 'let t = 0; for (let i = 0; i < 3; i++) { t += i; } t', 3],
        ['a parameter of its own arrow', '((x) => (x = 2, x))(1)', 2],
        ['the lastIndex of a regex literal', 'let r = /a/g; r.lastIndex = 0', 0],
        ['a member of a literal its own arrow returns', '(() => ({}))().x = 1', 1],
        ['a member of a literal its own callback returned', '[1].map(() => ({}))[0].x = 1', 1],
        ['a member of a rest value its own arrow returns', '((...r) => r)(1).x = 1', 1],
        ['a member of an arrow its own arrow returns', '(() => () => 1)().x = 1', 1],
      ])('should allow %s', (_label, source, expected) => {
        expect(create(source, { user: userOf() })()).toEqual(expected);
      });

      it('should still refuse an assignment to the key itself, as a key error', () => {
        const value = create('user = 1', { user: userOf() });

        let caught: unknown;
        try {
          value();
        } catch (error) {
          caught = error;
        }

        expect(caught).toBeInstanceOf(SignalContextWriteError);
        expect((caught as SignalContextWriteError).kind).toEqual('key');
      });

      /**
       * A mutating method, through the factory (`docs/backlog-retired.md` C4).
       * Until 0.4.0 this was pinned the other way round, as a known gap: it
       * returned 2 and left `user().tags` as `['a', 'x']`. Changed
       * deliberately; `signal-context.spec.ts` holds the rest of the rows,
       * driven through `EvalService` with no factory in between.
       */
      it('should refuse a mutating method call, and write nothing', () => {
        const user = userOf();
        const value = create('user.tags.push("x")', { user });

        expect(() => value()).toThrow(SignalContextWriteError);

        expect(user().tags).toEqual(['a']);
      });

      it('should raise a method error naming the method, the expression and what to use instead', () => {
        const value = create('user.tags.sort()', { user: userOf() });

        let caught: unknown;
        try {
          value();
        } catch (error) {
          caught = error;
        }

        expect(caught).toBeInstanceOf(SignalContextWriteError);
        expect((caught as SignalContextWriteError).kind).toEqual('method');
        expect((caught as SignalContextWriteError).key).toEqual('Array.prototype.sort');
        expect((caught as SignalContextWriteError).expression).toEqual('user.tags.sort()');
        expect((caught as SignalContextWriteError).message).toEqual(
          "Cannot call Array.prototype.sort in expression 'user.tags.sort()': "
          + 'a signal expression may write only into objects it created. '
          + 'Use toSorted instead, which returns a sorted copy.'
        );

        // Re-raised with the expression added and the kind carried over.
        expect(((caught as SignalContextWriteError).cause as SignalContextWriteError).kind)
          .toEqual('method');
      });

      it('should not let onError undefined swallow a method error', () => {
        const value = create('user.tags.push("x")', { user: userOf() }, { onError: 'undefined' });

        expect(() => value()).toThrow(SignalContextWriteError);
      });
    });

  });

  describe('the injector option', () => {

    it('should require an injection context when none is given', () => {
      // Matched rather than left bare: an unqualified `toThrow()` here would
      // pass on a parse failure or a bad source too, and would report
      // coverage of the `inject()` branch that it does not have.
      expect(() => createEvalSignal('c + 1', { c: signal(1) }))
        .toThrow(/NG0203|injection context/);
    });

    it('should work outside one when an injector is supplied', () => {
      const injector = TestBed.inject(Injector);
      const c = signal(1);

      // Deliberately not wrapped in `runInInjectionContext`, unlike every
      // other case in this file - a wiring call is not covered by testing
      // what it calls (S 6.1).
      const value = createEvalSignal('c + 1', { c }, { injector });

      expect(value()).toEqual(2);

      c.set(4);

      expect(value()).toEqual(5);
    });

  });

  describe('invalidate', () => {

    it('should force exactly one recompute over a source with no reactive surface', () => {
      const source = { count: 1 };
      const states = jest.spyOn(compiler, 'createState');

      const value = create('count + 1', source);

      expect(value()).toEqual(2);
      expect(states).toHaveBeenCalledTimes(1);

      source.count = 10;

      // Nothing told the signal anything changed, and nothing could: a plain
      // object has no reactive surface to subscribe to. That is the honest
      // trade of S 3.5's fallback, and it is what makes the assertion below
      // load-bearing rather than a value that would have refreshed anyway.
      expect(value()).toEqual(2);
      expect(states).toHaveBeenCalledTimes(1);

      value.invalidate();

      expect(value()).toEqual(11);
      expect(states).toHaveBeenCalledTimes(2);

      // "and no more" - the version bump is one write, not a switch that
      // leaves the signal re-evaluating on every read from then on.
      expect(value()).toEqual(11);
      expect(value()).toEqual(11);
      expect(states).toHaveBeenCalledTimes(2);
    });

    it('should recompute once per call, not once per read', () => {
      const source = { count: 1 };
      const states = jest.spyOn(compiler, 'createState');
      const value = create('count + 1', source);

      expect(value()).toEqual(2);

      source.count = 2;
      value.invalidate();
      value.invalidate();
      value.invalidate();

      // Three bumps between two reads collapse into one recompute, because
      // what they change is a signal `computed` reads - not a counter it
      // replays. The value is the current one either way; the call count is
      // what distinguishes the two.
      expect(value()).toEqual(3);
      expect(states).toHaveBeenCalledTimes(2);
    });

    it('should recover a signal whose last recompute threw', () => {
      const source: Record<string, unknown> = {
        read: () => { throw new Error('bad data'); },
      };
      const value = create('read()', source);

      expect(() => value()).toThrow('bad data');

      source['read'] = () => 'fixed';

      // A `computed` caches the error and re-throws it on every read until
      // one of the producers *that run recorded* changes. Nothing here is
      // signal-backed, so without the version read there is no such producer
      // and this signal is permanently poisoned.
      expect(() => value()).toThrow('bad data');

      value.invalidate();

      // Which makes this the case that pins where `version()` sits: move it
      // below `evaluate()` and it is skipped on exactly the runs that most
      // need it - the ones that threw.
      expect(value()).toEqual('fixed');
    });

    it('should leave signal-backed tracking alone', () => {
      const c = signal(1);
      const d = signal(100);
      const states = jest.spyOn(compiler, 'createState');
      const value = create('c + 1', { c, d });

      expect(value()).toEqual(2);

      value.invalidate();

      expect(value()).toEqual(2);
      expect(states).toHaveBeenCalledTimes(2);

      // The version signal is an *additional* producer, not a replacement:
      // reading it must not make the signal depend on keys the expression
      // never named.
      d.set(200);

      expect(value()).toEqual(2);
      expect(states).toHaveBeenCalledTimes(2);
    });

  });

  describe('trackDependencies', () => {

    const source = (): SignalContextSource =>
      ({ a: signal({ b: 1 }), c: signal(2), d: signal(99) });

    it('should register no read hook by default', () => {
      const states = jest.spyOn(compiler, 'createState');

      const value = create('a.b + c', source());

      expect(value()).toEqual(3);

      const [state] = statesBuilt(states);

      // Asserted on the state the factory actually built, rather than on a
      // registry handed in from outside - that weaker form would only prove
      // nothing was installed on *that* registry, not that the factory built
      // none of its own. `hasHooks` is checked *before* `state.hooks`, whose
      // getter constructs an empty registry on first access and would leave
      // the second assertion true for the wrong reason.
      expect(state.hasHooks).toBe(false);
      expect(state.hooks.hasReadHooks).toBe(false);
    });

    it('should report an empty dependency set by default', () => {
      const value = create('a.b + c', source());

      expect(value()).toEqual(3);

      // The consumer-visible half of the case above, and deliberately not a
      // substitute for it: an empty set is also what a registered tracker
      // returns when nothing was read.
      expect([...value.dependencies]).toEqual([]);
    });

    it('should register the read hook on the state it owns, and remove it again', () => {
      const onRead = jest.spyOn(EvalHooks.prototype, 'onRead');
      const states = jest.spyOn(compiler, 'createState');

      const value = create('a.b + c', source(), { trackDependencies: true });

      expect(value()).toEqual(3);

      const [state] = statesBuilt(states);

      // Registered, and on the registry this state built for itself rather
      // than on any other: `isActive` latches on the first registration, and
      // the spy names the instance it happened on.
      expect(state.hasHooks).toBe(true);
      expect(onRead).toHaveBeenCalledTimes(1);
      expect(onRead.mock.instances[0]).toBe(state.hooks);

      // ...and gone again by the time the recompute returned. The unsubscribe
      // is taken and called even though the state is unreachable from here -
      // "it dies with the state" is a property of the current design rather
      // than a guarantee (S 3.8). This is also why `hasReadHooks` is not the
      // assertion for *registration*: it reads false after the walk either
      // way.
      expect(state.hooks.hasReadHooks).toBe(false);

      // The only global mutation in this file, and `restoreMocks` is not
      // configured - the `createState` spies elsewhere are on a per-test
      // TestBed instance, this one is on a shared prototype.
      onRead.mockRestore();
    });

    it('should collect the keys the expression named, and no others', () => {
      const value = create('a.b + c', source(), { trackDependencies: true });

      expect(value()).toEqual(3);

      // `d` is in the context and is not read, so it is not a dependency -
      // the same distinction the recompute assertions make, reported rather
      // than acted on.
      expect([...value.dependencies].sort()).toEqual(['a', 'a.b', 'c']);
    });

    it('should not broaden what the signal subscribes to', () => {
      const context = source();
      const states = jest.spyOn(compiler, 'createState');

      const value = create('a.b + c', context, { trackDependencies: true });

      expect(value()).toEqual(3);
      expect(states).toHaveBeenCalledTimes(1);

      (context['d'] as WritableSignal<number>).set(100);

      // The negative case for the *tracking* path specifically. Every other
      // assertion in this block reads a value or a reported set, and all of
      // them stay green if turning tracking on made the walk touch signals
      // the expression never named - the read hook turns on key resolution
      // and path reconstruction at every read site, which is exactly the
      // machinery that could reach further than the expression did.
      expect(value()).toEqual(3);
      expect(states).toHaveBeenCalledTimes(1);
    });

    it('should report the last recompute rather than accumulating', () => {
      const flag = signal(true);
      const value = create('flag ? a : b', {
        flag,
        a: signal(1),
        b: signal(2),
      }, { trackDependencies: true });

      expect(value()).toEqual(1);
      expect([...value.dependencies].sort()).toEqual(['a', 'flag']);

      flag.set(false);

      expect(value()).toEqual(2);

      // `a` is gone rather than joined by `b`. Each recompute has its own
      // state and therefore its own registry and its own tracker (S 3.4), so
      // no reset is needed - and this is the assertion that would fail if the
      // tracker were hoisted out of the recompute to save an allocation.
      expect([...value.dependencies].sort()).toEqual(['b', 'flag']);
    });

    describe('under caseInsensitive', () => {

      const insensitive: EvalSignalOptions = {
        eval: { caseInsensitive: true }, trackDependencies: true
      };

      it('should name a source key as the source spells it', () => {
        const value = create('COUNT + 1', { count: signal(1) }, insensitive);

        expect(value()).toEqual(2);
        expect([...value.dependencies]).toEqual(['count']);
      });

      it('should respell the first segment of a member path', () => {
        const value = create('USER.name', { user: signal({ name: 'Ada' }) }, insensitive);

        expect(value()).toEqual('Ada');
        expect([...value.dependencies].sort()).toEqual(['user', 'user.name']);
      });

      it('should leave later segments as written', () => {
        const value = create('user.NAME', { user: signal({ name: 'Ada' }) }, insensitive);

        // The member visitor resolves `NAME` to `name`, but only the first
        // segment is a key of the source; the rest are inside its values.
        expect(value()).toEqual('Ada');
        expect([...value.dependencies].sort()).toEqual(['user', 'user.NAME']);
      });

      it('should not report an arrow parameter that shadows a source key', () => {
        const value = create(
          'items.map(count => count + 1)',
          { items: signal([1, 2]), count: signal(5) },
          insensitive
        );

        expect(value()).toEqual([2, 3]);
        expect([...value.dependencies]).toEqual(['items']);
      });

      it('should name the key as written without the option', () => {
        const value = create('COUNT + count', { count: signal(1), COUNT: signal(2) },
          { trackDependencies: true });

        expect(value()).toEqual(3);
        expect([...value.dependencies].sort()).toEqual(['COUNT', 'count']);
      });
    });

    it('should drop the recorded set on destroy', () => {
      const value = create('a.b + c', source(), { trackDependencies: true });

      expect(value()).toEqual(3);
      expect(value.dependencies.size).toEqual(3);

      value.destroy();

      expect([...value.dependencies]).toEqual([]);
    });

  });

  describe('the registry-ownership rule', () => {

    it('should throw when trackDependencies meets a caller-supplied registry', () => {
      const hooks = new EvalHooks();

      let raised: unknown;
      try {
        create('c + 1', { c: signal(1) }, { trackDependencies: true, eval: { hooks } });
      } catch (error) {
        raised = error;
      }

      // Named rather than matched loosely: the escape hatch only helps a
      // consumer who can tell which two options collided.
      expect(raised).toBeInstanceOf(Error);
      expect((raised as Error).message).toContain('trackDependencies');
      expect((raised as Error).message).toContain('eval.hooks');

      // The assertion that actually pins the rule. A throw alone is
      // compatible with having installed the tracker first and thrown
      // afterwards, which would leave a hook firing on every later
      // evaluation the consumer runs through this registry, with an
      // unsubscribe they were never handed.
      expect(hooks.hasReadHooks).toBe(false);
    });

    it('should throw at createEvalSignal rather than at the first recompute', () => {
      const hooks = new EvalHooks();

      // No read of the returned signal anywhere in this case: the failure
      // has to surface where it was written, not on whatever line first
      // happens to touch the value.
      expect(() =>
        create('c + 1', { c: signal(1) }, { trackDependencies: true, eval: { hooks } })
      ).toThrow(/trackDependencies/);
    });

    it('should accept trackDependencies alone', () => {
      const value = create('c + 1', { c: signal(1) }, { trackDependencies: true });

      expect(value()).toEqual(2);
      expect([...value.dependencies]).toEqual(['c']);
    });

    it('should accept a caller-supplied registry alone, and leave it untouched', () => {
      const hooks = new EvalHooks();
      const seen: string[] = [];
      hooks.on('before', 'Identifier', (event) => seen.push(event.node.type));
      const states = jest.spyOn(compiler, 'createState');

      const value = create('c + 1', { c: signal(1) }, { eval: { hooks } });

      expect(value()).toEqual(2);

      // The registry is adopted by reference, so this is the factory's own
      // state reporting on the consumer's registry: their hook ran, and no
      // read hook of ours joined it.
      expect(seen).toEqual(['Identifier']);
      expect(statesBuilt(states)[0].hooks).toBe(hooks);
      expect(hooks.hasReadHooks).toBe(false);
    });

  });

  describe('destroy', () => {

    it('should stop recomputing, and stay stopped when called again', () => {
      const c = signal(1);
      const states = jest.spyOn(compiler, 'createState');
      const value = create('c + 1', { c });

      expect(value()).toEqual(2);
      expect(states).toHaveBeenCalledTimes(1);

      value.destroy();
      value.destroy();
      value.destroy();

      c.set(10);

      // Idempotence asserted behaviourally rather than as `not.toThrow()`:
      // the second and third calls must not resurrect or re-register
      // anything, and the only way to see that is that the recompute a
      // changed dependency would normally trigger does not run.
      expect(value()).toBeUndefined();
      expect(states).toHaveBeenCalledTimes(1);
    });

    it('should read undefined from the moment it is destroyed', () => {
      const c = signal(1);
      const value = create('c + 1', { c });

      expect(value()).toEqual(2);

      value.destroy();

      // No producer has moved here, so the `computed` is not dirty and would
      // keep serving its cached 2 - which is what makes the destroyed value
      // depend on *which* producer happens to move next. `destroy()` bumps
      // the version once itself so that it does not (plan S 3.8.2).
      expect(value()).toBeUndefined();
    });

    it('should make invalidate() inert once destroyed', () => {
      const equal = jest.fn((a: unknown, b: unknown) => Object.is(a, b));
      const states = jest.spyOn(compiler, 'createState');
      const value = create('c + 1', { c: signal(1) }, { equal });

      expect(value()).toEqual(2);

      value.destroy();

      expect(value()).toBeUndefined();

      equal.mockClear();
      const before = states.mock.calls.length;

      value.invalidate();
      value.invalidate();

      expect(value()).toBeUndefined();

      // `createState` cannot tell the no-op from step 3's fall-through: after
      // `destroy()` the compiled callback is gone, so `evaluate()` returns
      // before building a state either way, and the count is flat under both
      // (S 3.8.2). `equal` is the channel that can - a `computed` invokes it
      // only when it has actually re-run and produced a value to compare.
      expect(equal).not.toHaveBeenCalled();
      expect(states).toHaveBeenCalledTimes(before);
    });

    it('should leave the same value whichever producer moves after destroy', () => {
      // Deliberately two sources rather than one shared signal: over a shared
      // `c`, `c.set` would dirty *both* computeds and drive both signals down
      // the dependency-change arm, so the case would pass without the
      // producers ever having been compared. Each signal here is moved by one
      // producer and one only.
      const a = signal(1);
      const b = signal(1);
      const invalidated = create('a + 1', { a });
      const changed = create('b + 1', { b });

      expect(invalidated()).toEqual(2);
      expect(changed()).toEqual(2);

      invalidated.destroy();
      changed.destroy();

      invalidated.invalidate();
      b.set(10);

      // The pairing S 3.8.2 owes: an inert `invalidate()` would otherwise
      // leave a destroyed signal reporting its last good value while a
      // destroyed signal whose dependency moved reports `undefined`.
      expect(invalidated()).toEqual(changed());
      expect(invalidated()).toBeUndefined();
    });

  });

  /**
   * The two claims step 6's README makes about async, pinned here because it
   * makes them publicly (S 3.7). Step 5 deferred the async primitive to Phase
   * 5 partly on the grounds that a consumer already has the promise, and
   * found the citation it first offered for that vacuous: `eval-core`'s
   * `eval.service.async.spec.ts` table 21 `await`s the sync entry point's
   * result, and `await 3` is `3`, so it passes whether the sync path returns
   * the promise or resolves it. Nothing in the repo discriminated.
   *
   * Both cases below therefore avoid `await` on the assertion path: they
   * compare against the promise object the context function returned. If the
   * walk ever started resolving promises - which is what `evaluateAsync`
   * does, and the sync path deliberately does not - the identity comparison
   * fails rather than silently agreeing.
   */
  describe('a promise-valued expression', () => {

    it('should carry the promise itself as the value, unresolved', () => {
      const id = signal(1);
      const returned: Promise<string>[] = [];
      const load = (n: number) => {
        const promise = Promise.resolve(`user-${n}`);
        returned.push(promise);
        return promise;
      };

      const user = create('load(id)', { id, load });

      // Identity, not `toBeInstanceOf`: a path that resolved and re-wrapped
      // would still be a Promise.
      expect(user()).toBe(returned[0]);
      expect(returned).toHaveLength(1);

      id.set(2);

      // And a recompute produces the next call's promise rather than reusing
      // the first, which is what makes the `resource({ params })` composition
      // in the README reload. This line carries that claim on its own: the
      // fixture allocates a fresh promise per call, so a `returned[1] !==
      // returned[0]` assertion beside it would hold against any
      // implementation, including one that never recomputed.
      expect(user()).toBe(returned[1]);

      return Promise.all(returned).then((values) =>
        expect(values).toEqual(['user-1', 'user-2'])
      );
    });

    it('should keep a promise nested in a result unresolved', () => {
      const load = () => Promise.resolve('user-1');
      const returned: unknown[] = [];
      const value = create('[load(), 2]', { load: () => {
        const promise = load();
        returned.push(promise);
        return promise;
      } });

      // The README's second async limit. `evaluateAsync` walks a result
      // resolving promises inside it; the sync path this library uses does
      // not, so the array holds the promise itself.
      const result = value() as unknown[];
      expect(result[0]).toBe(returned[0]);
      expect(result[1]).toEqual(2);

      return Promise.all(returned);
    });

    it('should evaluate an async arrow, which is how await reaches an expression', async () => {
      const load = (n: number) => Promise.resolve(`user-${n}`);

      // Top-level `await` is a parse error at the parser's `ecmaVersion:
      // 2020`, and the README offers this form instead - so the offer is
      // asserted rather than assumed. It is `eval-core`'s parser and visitor
      // doing the work; the case is here because this library's README is
      // what promises it.
      const value = create('(async () => await load(id))()', { id: signal(1), load });

      expect(value()).toBeInstanceOf(Promise);
      await expect(value()).resolves.toEqual('user-1');

      expect(() => create('await load(id)', { id: signal(1), load })).toThrow();
    });

    // README, "An `async` arrow's `await` is evaluated only where its value is
    // the result", since 0.8.0, and the CHANGELOG's 0.8.0 Breaking lines
    // (`docs/backlog-retired.md` F30). The row above reads a promise that
    // resolves, which a promise racing the operand passes too, so identity is
    // asserted here.

    it('should throw the refusal on read for an await whose value is an operand', () => {
      const value = create('(async () => (await p) * 10)()', { p: signal(Promise.resolve(2)) });

      // The default `onError`, 'throw': the walk refuses the `await` when it
      // reaches it, so the compile succeeds and the read throws.
      expect(() => value()).toThrow(new Error(
        'Unsupported await position: an await is evaluated only as the result of the expression - the whole expression, an arrow function\'s expression body, or the last statement of a program or of an arrow function\'s block body.'));
    });

    it('should read an accepted await\'s operand itself on the sync path', () => {
      const p = Promise.resolve(2);

      // Up to 0.7.0 each read a new promise racing the operand.
      expect(create('(async () => await p)()', { p: signal(p) })()).toBe(p);
      expect(create('(async () => await 1)()', {})()).toBe(1);
    });

    it('should not route a rejection through onError', async () => {
      const onError = jest.fn(() => 'mapped');
      const rejected = Promise.reject(new Error('boom'));
      const value = create('fail()', { fail: () => rejected }, { onError });

      // The limitation the README states as the largest of the three: the
      // factory's catch is synchronous, so a rejecting promise passes through
      // untouched and it is the consumer who must handle it.
      expect(value()).toBe(rejected);

      // Settled first, and this is what makes the assertion below
      // discriminating rather than a restatement of the line above. An
      // implementation that attached `.catch(onError)` inside the recompute
      // would call the mapper a microtask later, so a check made only in the
      // synchronous instant agrees with it. Awaiting here also handles the
      // rejection, rather than leaving the runtime to report it - the very
      // hazard being documented.
      await expect(rejected).rejects.toThrow('boom');

      expect(onError).not.toHaveBeenCalled();
      expect(value()).toBe(rejected);
    });

  });

  // eval-core 0.16.1 converts a computed key before its checks, so a member
  // write through an array key fails as the same write through a string key
  // does. Up to eval-core 0.16.0, `o[["__proto__"]] = 1` reached the signal
  // context's write check and raised SignalContextWriteError, and
  // `o[["a"]] = 1` named the key `["a"]`.
  describe('a member write through an array key (eval-core 0.16.1)', () => {

    it('should refuse o[["__proto__"]] = 1 with eval-core\'s BlockedWriteError, which onError does not handle', () => {
      const value = create('o[["__proto__"]] = 1', { o: {} }, { onError: 'undefined' });
      let caught: unknown;
      try {
        value();
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(BlockedWriteError);
      expect((caught as BlockedWriteError).key).toEqual('__proto__');
    });

    it('should name the converted key in the SignalContextWriteError for o[["a"]] = 1', () => {
      const value = create('o[["a"]] = 1', { o: {} }, { onError: 'undefined' });
      let caught: unknown;
      try {
        value();
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(SignalContextWriteError);
      expect((caught as SignalContextWriteError).kind).toEqual('member');
      expect((caught as SignalContextWriteError).key).toEqual('a');
    });
  });

  // `docs/backlog-retired.md` A67: eval-core refuses a write of a name on its
  // blocklist before the context is asked, with its own BlockedWriteError,
  // which bypasses onError as the context's SignalContextWriteError does. Up to
  // 0.9.0 onError routed it, and 'undefined' rendered a blank. On a primitive
  // receiver the six names it keeps readable reach the context.
  describe('a write of a blocklisted name (A67)', () => {

    const caughtFrom = (read: () => unknown): unknown => {
      try {
        read();
      } catch (error) {
        return error;
      }
      return undefined;
    };

    const expectBypass = (source: string, key: string, options: EvalSignalOptions = {}): void => {
      const mapper = jest.fn(() => 'mapped');

      for (const onError of [undefined, 'throw', 'undefined', mapper] as const) {
        const o = {};
        const value = create(source, { o, s: 'str', k: 'constructor' }, { ...options, onError });
        const error = caughtFrom(value);

        // As eval-core threw it: this package adds no expression to it.
        expect(error).toBeInstanceOf(BlockedWriteError);
        expect((error as BlockedWriteError).key).toEqual(key);
        expect(error).not.toHaveProperty('expression');
        // The computed holds it: the second read throws the same one.
        expect(caughtFrom(value)).toBe(error);
        expect(Object.keys(o)).toEqual([]);
        expect(Object.getPrototypeOf(o)).toBe(Object.prototype);
      }
      expect(mapper).not.toHaveBeenCalled();
    };

    it.each([
      ['a bare name', 'constructor = 1', 'constructor'],
      ['a bare name, compound', 'toString += 1', 'toString'],
      ['a bare name, updated', 'valueOf++', 'valueOf'],
      ['a member of this', 'this.constructor = 1', 'constructor'],
      ['a member', 'o.constructor = 1', 'constructor'],
      ['a member, compound', 'o.constructor += 1', 'constructor'],
      ['a member, updated', 'o.constructor++', 'constructor'],
      ['a computed key', 'o[k] = 1', 'constructor'],
      ['a member of a string', 's.constructor = 1', 'constructor'],
      ['a member of an object the expression created', '({}).constructor = 1', 'constructor'],
      ['a member written inside a call', '[1].map(() => (o.constructor = 1))', 'constructor'],
    ])('should throw eval-core\'s BlockedWriteError under every onError for %s: %s', (_label, source, key) => {
      expectBypass(source, key);
    });

    it.each([
      ['a spelling of this, bare', 'THIS = 1', 'THIS'],
      ['a case variant of a blocklisted member key', 'o.CONSTRUCTOR = 1', 'constructor'],
    ])('should throw it under caseInsensitive too, for %s: %s', (_label, source, key) => {
      expectBypass(source, key, { eval: { caseInsensitive: true } });
    });

    it('should throw it over a pre-built context, whatever that context lets an expression write', () => {
      const o: Record<string, unknown> = {};
      const context = new EvalContext({ o }, {});

      expect(create('o.a = 1', context, { onError: 'undefined' })()).toBe(1);
      expect(o).toEqual({ a: 1 });
      expect(caughtFrom(create('o.constructor = 1', context, { onError: 'undefined' })))
        .toBeInstanceOf(BlockedWriteError);
    });

    it.each([
      ['a refused read', 'o.constructor', 'Access to dangerous property "constructor"'],
      ['a refused read of a bare name', 'constructor', 'Access to dangerous property "constructor"'],
      ['a refused read on the way to a target', 'o.constructor.x = 1', 'Access to dangerous property "constructor"'],
      ['a write to a const', '(() => { const c = 1; c = 2 })()', 'Assignment to constant variable "c"'],
      ['a destructuring assignment, refused for its shape', '[o.constructor] = [1]', 'Unsupported assignment target: ArrayPattern'],
      ['a parameter with a blocklisted name', '(constructor => 1)(1)', 'Access to dangerous property "constructor"'],
    ])('should still route eval-core\'s other errors through onError: %s, %s', (_label, source, message) => {
      const mapper = jest.fn<string, [unknown]>(() => 'mapped');

      expect(create(source, { o: {} }, { onError: 'undefined' })()).toBeUndefined();
      expect(create(source, { o: {} }, { onError: mapper })()).toBe('mapped');
      expect(mapper).toHaveBeenCalledTimes(1);
      expect((mapper.mock.calls[0][0] as Error).message).toContain(message);
    });

    it('should let a case variant of a blocklisted key on a primitive reach the context under caseInsensitive', () => {
      // The contrast to the rows above: on a primitive a case variant is not
      // matched to the name, so the error is the context's.
      let caught: unknown;
      try {
        create('s.TOSTRING = 1', { s: 'str' }, { eval: { caseInsensitive: true } })();
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(SignalContextWriteError);
      expect((caught as SignalContextWriteError).kind).toEqual('member');
      expect((caught as SignalContextWriteError).key).toEqual('TOSTRING');
    });

    it('should throw SignalContextWriteError for s.toString = 1, which onError undefined does not swallow', () => {
      const value = create('s.toString = 1', { s: 'str' }, { onError: 'undefined' });

      let caught: unknown;
      try {
        value();
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(SignalContextWriteError);
      expect((caught as SignalContextWriteError).kind).toEqual('member');
      expect((caught as SignalContextWriteError).key).toEqual('toString');
    });
  });

  // The README names routes of these kinds, among those by which a write is not
  // asked about (Phase 20 step 8).
  describe('a write by a route the context is not asked about (A64)', () => {

    const hasGetOrInsert =
      typeof (Map.prototype as unknown as Record<string, unknown>)['getOrInsert'] === 'function';

    it('should leave a supplied regex to its lastIndex behaviour, which test moves and match resets', () => {
      const re = /a/g;

      expect(create('re.test("aa")', { re })()).toBe(true);
      expect(re.lastIndex).toBe(1);

      const other = /a/g;
      other.lastIndex = 1;

      expect(create('"aa".match(re).length', { re: other })()).toBe(2);
      expect(other.lastIndex).toBe(0);
    });

    it('should run a method the host wrote, and a function the context supplies, as written', () => {
      const counter = { n: 0, push(by: number): number { this.n += by; return this.n; } };

      expect(create('counter.push(2)', { counter })()).toBe(2);
      expect(counter.n).toBe(2);

      const user = { name: 'Ann' };

      expect(create('Reflect.set(user, "name", "Bob")', { user, Reflect })()).toBe(true);
      expect(user.name).toBe('Bob');
    });

    it('should let a DataView\'s setter write its buffer', () => {
      const view = new DataView(new ArrayBuffer(1));

      expect(create('view.setUint8(0, 7)', { view })()).toBeUndefined();
      expect(view.getUint8(0)).toBe(7);
    });

    it(`should let getOrInsert add to a Map and a WeakMap, where this Node has it (present here: ${hasGetOrInsert})`, () => {
      if (!hasGetOrInsert) {
        expect((Map.prototype as unknown as Record<string, unknown>)['getOrInsert']).toBeUndefined();
        return;
      }

      const map = new Map<string, number>();
      const weak = new WeakMap<object, number>();
      const key = {};

      expect(create('map.getOrInsert("k", 1)', { map })()).toBe(1);
      expect([...map]).toEqual([['k', 1]]);
      expect(create('weak.getOrInsert(key, 1)', { weak, key })()).toBe(1);
      expect(weak.get(key)).toBe(1);
    });
  });

});
