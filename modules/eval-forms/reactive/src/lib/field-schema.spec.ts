import {
  EnvironmentInjector,
  Injector,
  computed,
  createEnvironmentInjector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AbstractControl, FormArray, FormControl, FormGroup } from '@angular/forms';
import { BlockedWriteError, EvalContext, provideColonIdentifiers } from '@zvenigora/ng-eval-core';
import type { ExpressionErrorPolicy } from '@zvenigora/ng-eval-forms';
import { SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import { Subject } from 'rxjs';
import * as fieldContext from '../../../src/lib/field-context';
// Through the entry point's barrel rather than `./field-schema`, which is what
// "driven through the public subpath import" reduces to from *this* folder.
// Step 1 measured all four combinations: a spec under `reactive/src/lib/`
// importing `@zvenigora/ng-eval-forms/reactive` is a boundary **error** - a
// subpath mapping is only provable from the other entry point's spec folder,
// which `field-context.spec.ts` is and does. What is provable here is that the
// three symbols S 5 promises actually leave `reactive/src/public-api.ts`, and
// dropping this import for a relative one to the implementation file would
// stop proving even that.
import {
  FieldProperties,
  FieldSchema,
  FormBinding,
  bindFieldProperties,
} from '../public-api';

describe('bindFieldProperties', () => {

  let injector: Injector;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    injector = TestBed.inject(Injector);
  });

  // A real `FormGroup`, never a stub (plan S 6.1), and index-signature typed
  // for the same reason `control-source.spec.ts` is: `addControl` /
  // `removeControl` are constrained by their `this` type to that form, and
  // `noPropertyAccessFromIndexSignature` is why every access is bracketed.
  const group = (
    controls: Record<string, AbstractControl> = {
      country: new FormControl('CA'),
      age: new FormControl(30),
    }
  ): FormGroup<{ [key: string]: AbstractControl }> =>
    new FormGroup<{ [key: string]: AbstractControl }>(controls);

  const observers = (control: AbstractControl): number =>
    (control.valueChanges as unknown as Subject<unknown>).observers.length;

  // The subscriber *object*, not the count. Trap 5's churn assertion is that
  // an untouched key's subscription is the same one it was, which a count of
  // 1 before and 1 after does not say: a teardown-and-resubscribe of
  // everything produces exactly that count.
  const subscriberOf = (control: AbstractControl): unknown =>
    (control.valueChanges as unknown as Subject<unknown>).observers[0];

  // `events` is exposed as `_events.asObservable()`, so the wrapper has no
  // observer count of its own and the private subject is the only place the
  // second long-lived subscription is visible. Reached deliberately rather
  // than behaviourally - see the teardown case that uses it.
  const groupEvents = (form: FormGroup): number =>
    (form as unknown as { _events: Subject<unknown> })._events.observers.length;

  // Step 5 nested the return in a `FormBinding` (plan S 5's amendment) and
  // every case written before it reads a bare record. Adapted here rather
  // than rewritten at forty call sites: the nesting itself is asserted in the
  // teardown block, where the half that motivated it is under test.
  const bindFields = (
    ...args: Parameters<typeof bindFieldProperties>
  ): Record<string, FieldProperties> => bindFieldProperties(...args).fields;

  describe('end to end', () => {

    it('should move a property when the control it names changes', () => {
      const form = group();

      const bound = bindFields(
        [{ name: 'age', visible: "country === 'US'" }],
        form,
        { injector }
      );

      expect(bound['age'].visible?.()).toBe(false);

      form.controls['country'].setValue('US');

      expect(bound['age'].visible?.()).toBe(true);
    });

    it('should bind every field of the schema', () => {
      const bound = bindFields(
        [
          { name: 'country', text: 'country' },
          { name: 'age', visible: 'age > 18', text: "age + ' years'" },
        ],
        group(),
        { injector }
      );

      expect(Object.keys(bound)).toEqual(['country', 'age']);
      expect(bound['country'].text?.()).toBe('CA');
      expect(bound['country'].visible).toBeUndefined();
      expect(bound['age'].visible?.()).toBe(true);
      expect(bound['age'].text?.()).toBe('30 years');
    });

    it('should mirror the group once for the whole form, not once per field', () => {
      // The discriminating count. A binding that called `createControlSource`
      // per field passes every other case in this file - the values are
      // identical - while holding N mirrors over one group: N x the live
      // subscriptions step 5 counts, and trap 5's O(N) diff running N times
      // per `group.events` emission, on a signal that already fires several
      // times per interaction (plan S 3.7, amended in step 4).
      const form = group();

      bindFieldProperties(
        [
          { name: 'country', text: 'country' },
          { name: 'age', text: 'age' },
          { name: 'other', text: 'age' },
        ],
        form,
        { injector }
      );

      expect(observers(form.controls['country'])).toBe(1);
      expect(observers(form.controls['age'])).toBe(1);
    });
  });

  describe('coercion (plan S 3.6)', () => {

    it('should coerce visible by truthiness rather than by equality to true', () => {
      const form = group({ country: new FormControl('CA') });

      const bound = bindFields(
        [{ name: 'country', visible: 'country' }],
        form,
        { injector }
      );

      expect(bound['country'].visible?.()).toBe(true);

      form.controls['country'].setValue('');

      expect(bound['country'].visible?.()).toBe(false);
    });

    it('should coerce an absent value to not visible', () => {
      // S 3.4.3's empty control: `undefined` is the ordinary input here, not
      // an edge case, and it is the same `undefined` a missing key produces.
      const bound = bindFields(
        [{ name: 'country', visible: 'nosuchfield' }],
        group(),
        { injector }
      );

      expect(bound['country'].visible?.()).toBe(false);
    });

    it('should coerce null and undefined to the empty string for text', () => {
      const form = group({ country: new FormControl<string | null>(null) });

      const bound = bindFields(
        [
          { name: 'country', text: 'country' },
          { name: 'missing', text: 'nosuchfield' },
        ],
        form,
        { injector }
      );

      // The failure this rule exists to prevent is the literal text
      // `undefined` rendered into a label.
      expect(bound['country'].text?.()).toBe('');
      expect(bound['missing'].text?.()).toBe('');
    });

    it('should stringify a falsy value that is not null or undefined', () => {
      // The obvious wrong way to write `toText` is "falsy -> ''", which blanks
      // a field whose value is legitimately zero.
      const bound = bindFields(
        [{ name: 'age', text: 'age' }],
        group({ age: new FormControl(0) }),
        { injector }
      );

      expect(bound['age'].text?.()).toBe('0');
    });
  });

  describe('error policy (plan S 3.4.4)', () => {

    // A **call**, and the trailing `()` is the whole assertion. The plan said
    // `user.name.first` raises a `TypeError`; measured, it does not - member
    // access goes through `safeGetProperty`, which returns `undefined` for a
    // null-ish target rather than throwing, so a member access on `null` or
    // `undefined` does not throw here, where JavaScript's does. (Other member
    // accesses do throw: a blocked name, and from eval-core 0.16.0 a getter
    // that throws.) Calling the `undefined` it produced does:
    // `call-expression.ts`'s `safeCall` raises
    // `Error('Cannot call undefined or null function')`. Corrected in the plan
    // before this spec was changed.
    //
    // That guard is also exactly why the two halves are not interchangeable: a
    // rule merely *naming* a missing field resolves `undefined` on its own and
    // would pass with no error policy at all, which leaves the throwing case
    // as the only one that discriminates.
    const throwing = 'user.name.first()';

    it('should resolve a throwing expression to the property default, not throw', () => {
      const bound = bindFields(
        [{ name: 'country', visible: throwing, text: throwing }],
        group(),
        { injector }
      );

      expect(bound['country'].visible?.()).toBe(false);
      expect(bound['country'].text?.()).toBe('');
    });

    it('should be a real throw that the default swallows', () => {
      // The probe, written as a spec rather than run once by hand: without
      // it the case above passes against an expression that never failed.
      const bound = bindFields(
        [{ name: 'country', text: throwing }],
        group(),
        { injector: injector, onError: 'throw' }
      );

      expect(() => bound['country'].text?.()).toThrow(
        'Cannot call undefined or null function'
      );
    });

    it('should not inherit eval-signals default of throw', () => {
      // `createEvalSignal` does `options?.onError ?? 'throw'`, so a binding
      // that forwarded an *absent* policy verbatim would land on `'throw'` -
      // the opposite of this library's default. Resolving it here is what the
      // first case in this block is really asserting; this one names it.
      const bound = bindFields(
        [{ name: 'country', text: throwing }],
        group(),
        { injector }
      );

      expect(() => bound['country'].text?.()).not.toThrow();
    });

    it('should forward a function policy', () => {
      const seen: unknown[] = [];

      const bound = bindFields(
        [{ name: 'country', text: throwing }],
        group(),
        {
          injector,
          onError: (error: unknown) => {
            seen.push(error);
            return 'fallback';
          },
        }
      );

      expect(bound['country'].text?.()).toBe('fallback');
      expect(seen).toHaveLength(1);
      expect(seen[0]).toBeInstanceOf(Error);
    });

    describe('a getter that throws, under each policy (eval-core 0.16.0, docs/backlog-retired.md A55)', () => {

      // Up to eval-core 0.15.1 an inherited getter's throw read `undefined`
      // under every policy, so `'throw'` rendered `''` and a function policy
      // never saw it (`docs/a48/plan.md` § 3.6, step 6). The default is
      // unchanged.
      class ThrowingGetter {
        get t(): unknown {
          throw new Error('boom');
        }
      }
      const holdingThrowingGetter = (): FormGroup =>
        group({ country: new FormControl('CA'), user: new FormControl(new ThrowingGetter()) });

      it('should render an empty text under the default policy', () => {
        const bound = bindFields([{ name: 'country', text: 'user.t' }], holdingThrowingGetter(), { injector });

        expect(bound['country'].text?.()).toBe('');
      });

      it('should throw the getter\'s error under throw', () => {
        const bound = bindFields(
          [{ name: 'country', text: 'user.t' }], holdingThrowingGetter(), { injector, onError: 'throw' }
        );

        expect(() => bound['country'].text?.()).toThrow('boom');
      });

      it('should pass the getter\'s error to a function policy', () => {
        const bound = bindFields(
          [{ name: 'country', text: 'user.t' }],
          holdingThrowingGetter(),
          { injector, onError: (error: unknown) => `handled:${(error as Error).message}` }
        );

        expect(bound['country'].text?.()).toBe('handled:boom');
      });
    });

    describe('a value that cannot become text, under each policy (docs/backlog-retired.md D16)', () => {

      // `String` throws for it. Up to 0.13.0 the conversion ran after the
      // policy, so the TypeError left the property whatever `onError` was, and
      // change detection with it. `/signals`' `rules.spec.ts` holds the same rows.
      let write: (value: unknown) => void;

      const read = (
        value: unknown,
        onError?: ExpressionErrorPolicy,
        rule = 'data'
      ): (() => string | undefined) => {
        const data = new FormControl(value);
        write = (next) => data.setValue(next);
        const bound = bindFields(
          [{ name: 'country', text: rule }],
          group({ country: new FormControl('CA'), data }),
          { injector, onError }
        );

        return () => bound['country'].text?.();
      };

      describe.each<[string, () => unknown]>([
        ['an object with no prototype', () => Object.create(null)],
        ['an object from JSON whose toString is data', () => JSON.parse('{"toString":"x"}')],
        ['an array that holds one', () => JSON.parse('[1,{"toString":"x"}]')],
      ])('%s', (_label, make) => {

        it('should render an empty text under the default policy', () => {
          expect(read(make())()).toBe('');
        });

        it('should throw the TypeError under throw', () => {
          expect(read(make(), 'throw')).toThrow(TypeError);
        });

        it('should call a function policy once, and render what it answers', () => {
          const seen: unknown[] = [];

          expect(read(make(), (error) => { seen.push(error); return 42; })()).toBe('42');
          expect(seen).toHaveLength(1);
          expect(seen[0]).toBeInstanceOf(TypeError);
        });
      });

      it('should throw for an answer of the function that cannot either, and ask it once', () => {
        let calls = 0;
        const answer = (): unknown => { calls++; return Object.create(null); };

        expect(read(Object.create(null), answer)).toThrow(TypeError);
        expect(calls).toBe(1);

        calls = 0;
        expect(read('a string', answer, 'data.nope.nope()')).toThrow(TypeError);
        expect(calls).toBe(1);
      });

      it('should render the next value that can', () => {
        const text = read(Object.create(null));
        expect(text()).toBe('');

        write('back');
        expect(text()).toBe('back');

        write(Object.create(null));
        expect(text()).toBe('');
      });

      it('should not run the rule or ask the function again while nothing it read has changed', () => {
        let calls = 0;
        const text = read(Object.create(null), () => { calls++; return 'handled'; });

        expect([text(), text(), text()]).toEqual(['handled', 'handled', 'handled']);
        expect(calls).toBe(1);
      });

      it('should let a refused write out of the conversion past the policy', () => {
        // Raised by the value's own `toString`, so inside the conversion.
        const refused = { toString: () => { throw new BlockedWriteError('refused', 'key'); } };
        let calls = 0;

        expect(read(refused)).toThrow(BlockedWriteError);
        expect(read(refused, () => { calls++; return 'handled'; })).toThrow(BlockedWriteError);
        expect(calls).toBe(0);
      });
    });

    describe('an object changed in place that is the rule\'s whole value (docs/backlog-retired.md D17)', () => {

      // `invalidate()` runs the rule again and it gives the same object. Up to
      // 0.13.0 that stopped there, and the property kept what it had made of it.
      const bind = (
        property: 'text' | 'class' | 'style',
        rule: string,
        value: unknown,
        onError?: ExpressionErrorPolicy
      ) => bindFields(
        [{ name: 'country', [property]: rule }],
        group({
          country: new FormControl('CA'),
          data: new FormControl(value),
          same: new FormControl((held: unknown) => held),
        }),
        { injector, onError, styleProperties: ['color'] }
      )['country'][property] as NonNullable<FieldProperties['text' | 'class' | 'style']>;

      describe.each<['text' | 'class' | 'style', () => unknown, unknown, unknown]>([
        ['text', () => ['a'], 'a', 'a,b'],
        ['class', () => ['a'], ['a'], ['a', 'b']],
        ['style', () => ({ color: 'red' }), { color: 'red' }, { color: 'blue' }],
      ])('%s', (property, make, before, after) => {

        const change = (value: unknown): void => {
          if (Array.isArray(value)) {
            value.push('b');
          } else {
            (value as { color: string }).color = 'blue';
          }
        };

        it.each(['data', 'same(data)'])('should be seen after invalidate(), for the rule %s', (rule) => {
          const value = make();
          const read = bind(property, rule, value);
          expect(read()).toEqual(before);

          change(value);
          expect(read()).toEqual(before);

          read.invalidate();
          expect(read()).toEqual(after);
        });

        it('should run what reads the property once for the change, and not for invalidate() alone', () => {
          const value = make();
          const read = bind(property, 'data', value);
          let runs = 0;
          const reader = computed(() => { runs++; return read(); });
          expect(reader()).toEqual(before);

          read.invalidate();
          expect(reader()).toEqual(before);
          expect(runs).toBe(1);

          change(value);
          read.invalidate();
          expect(reader()).toEqual(after);
          expect(runs).toBe(2);
        });
      });

      it('should run what reads the property after each run of the rule, where the read throws', () => {
        // As for a rule that fails under `'throw'`: Angular compares values, and
        // an error is none. Up to 0.13.0 the rule's unchanged object ended it.
        const text = bind('text', 'data', JSON.parse('{"toString":"x"}'), 'throw');
        let runs = 0;
        const reader = computed(() => {
          runs++;
          try { return text(); } catch { return 'threw'; }
        });
        expect([reader(), reader()]).toEqual(['threw', 'threw']);
        expect(runs).toBe(1);

        text.invalidate();
        expect(reader()).toBe('threw');
        expect(runs).toBe(2);
      });

      it('should ask a function policy again for a text that still cannot be made, and then render one that can', () => {
        let calls = 0;
        const value = JSON.parse('{"toString":"x"}');
        const text = bind('text', 'data', value, () => { calls++; return 'handled'; });
        expect(text()).toBe('handled');

        text.invalidate();
        expect(text()).toBe('handled');
        expect(calls).toBe(2);

        value.toString = () => 'repaired';
        text.invalidate();
        expect(text()).toBe('repaired');
        expect(calls).toBe(2);
      });
    });

    it('should let a write violation through the default rather than blanking it', () => {
      // A write violation is *static* - illegal on every recompute with every
      // dataset - so swallowing it under a default of `'undefined'` would hand
      // the consumer a silent blank for a bug in the rule's own syntax.
      const bound = bindFields(
        [{ name: 'country', text: 'count = 5' }],
        group(),
        { injector }
      );

      expect(() => bound['country'].text?.()).toThrow(SignalContextWriteError);
    });

    it('should let a member write into a control\'s value through the default too', () => {
      // `eval-signals` 0.3.0 (`docs/backlog-retired.md` C1): a rule may write
      // only into what it created. Up to 0.2.x this wrote straight into the
      // object the control holds - Angular's own value, mutated from inside a
      // derivation - and the property rendered `'x'`. Static in the same way
      // a key write is, so it passes `onError` the same way.
      const address = new FormControl({ city: 'Rome' });

      const bound = bindFields(
        [{ name: 'country', text: 'address.city = "x"' }],
        group({ country: new FormControl('CA'), address }),
        { injector }
      );

      expect(() => bound['country'].text?.()).toThrow(SignalContextWriteError);

      expect(address.value).toEqual({ city: 'Rome' });
    });

    it.each([
      ['the default', undefined],
      ["'undefined'", 'undefined' as const],
      ["'throw'", 'throw' as const],
      ['a function', () => 'handled'],
    ])('should let a member write eval-core\'s blocklist refuses through %s', (_label, policy) => {
      // `docs/backlog-retired.md` A67: `eval-core` refuses a name on its
      // blocklist before the context is asked, with its own
      // `BlockedWriteError`, which bypasses `onError` as the context's error
      // does. Up to 0.10.0 the default rendered a blank. Nothing is written:
      // the control's value keeps its own prototype and keys.
      const address = new FormControl<Record<string, unknown>>({ city: 'Rome' });
      const seen: unknown[] = [];
      const onError =
        typeof policy === 'function'
          ? (error: unknown) => { seen.push(error); return policy(); }
          : policy;

      const bound = bindFields(
        [{ name: 'country', text: 'address.constructor = "x"' }],
        group({ country: new FormControl('CA'), address }),
        { injector, onError }
      );

      expect(() => bound['country'].text?.()).toThrow(BlockedWriteError);
      expect(seen).toHaveLength(0);
      expect(address.value).toEqual({ city: 'Rome' });
      expect(Object.getPrototypeOf(address.value)).toBe(Object.prototype);
    });

    it('should render a blank, under the default, for a refused read of a blocklisted name', () => {
      // The contrast to the row above: `eval-core` refuses the read with a
      // plain `Error`, which the policy routes like any runtime failure.
      const address = new FormControl<Record<string, unknown>>({ city: 'Rome' });

      const bound = bindFields(
        [{ name: 'country', text: 'address.constructor' }],
        group({ country: new FormControl('CA'), address }),
        { injector }
      );

      expect(bound['country'].text?.()).toBe('');
    });

    it('should not ask about a write a method the host wrote makes in a control\'s value (A64)', () => {
      // "When a rule fails" says only the rule's own writes and calls are asked
      // about, and names such a method (Phase 20 step 8).
      const address = new FormControl<Record<string, unknown>>({
        city: 'Rome',
        move(this: Record<string, unknown>, to: string): string { this['city'] = to; return to; },
      });

      const bound = bindFields(
        [{ name: 'country', text: 'address.move("Oslo")' }],
        group({ country: new FormControl('CA'), address }),
        { injector }
      );

      expect(bound['country'].text?.()).toBe('Oslo');
      expect(address.value?.['city']).toBe('Oslo');
    });

    it('should let a blocklisted name a primitive keeps readable reach the context and throw', () => {
      // The contrast to the blocklist's rows above (A67): on a string, number or boolean
      // receiver `eval-core` lets `toString` and five other names through to
      // the context, whose refusal is a `SignalContextWriteError`, which the
      // default does not swallow.
      const bound = bindFields(
        [{ name: 'country', text: 'country.toString = "x"' }],
        group(),
        { injector }
      );

      let caught: unknown;
      try {
        bound['country'].text?.();
      } catch (error) {
        caught = error;
      }

      expect(caught).toBeInstanceOf(SignalContextWriteError);
      expect((caught as SignalContextWriteError).kind).toEqual('member');
      expect((caught as SignalContextWriteError).key).toEqual('toString');
    });

    it('should let a mutating method call on a control\'s value through the default too', () => {
      // `eval-signals` 0.4.0 (`docs/backlog-retired.md` C4): a built-in method
      // that would write into a control's value is refused as a member write
      // is, with `kind` `'method'`. Up to 0.3.x `tags.push("x")` pushed into
      // the array the control holds, and the property rendered `'2'`.
      const tags = new FormControl(['a']);

      const bound = bindFields(
        [{ name: 'country', text: 'tags.push("x")' }],
        group({ country: new FormControl('CA'), tags }),
        { injector }
      );

      expect(() => bound['country'].text?.()).toThrow(SignalContextWriteError);

      expect(tags.value).toEqual(['a']);
    });
  });

  describe('context composition (plan S 3.4.1)', () => {

    // Asserted through resolution, not through an identity check the binding
    // hands out no handle for. `get` resolves `scopes` before `lookups`, so a
    // scope on the context one field's walk is using would shadow every other
    // field's key of the same name for as long as it is there.
    //
    // **Rewritten in Phase 2 step 0b, and the reason is worth keeping.** Until
    // then this block observed a shared context through the *scope leak*
    // [A9](../../../../../docs/backlog-retired.md#a9) left behind:
    // `arrow-function-expression.ts` pushed a parameter scope and popped it
    // with no `try`/`finally`, so an arrow that escaped the walk and threw when
    // called later stranded its binding permanently, where a second field could
    // read it. Step 0 fixed A9. With no leak to observe by any route the case
    // below went on passing **under a single shared context** - measured, by
    // hoisting `createFieldContext` out of `bindFieldProperties`' loop - which
    // made it the vacuous case its own partner had been written to prevent.
    //
    // What replaces it needs no defect at all: the arrow's parameter scope is
    // on the context *legitimately*, for the duration of the body. Reading
    // another field from inside that window is the discriminator, and reaching
    // inside it needs two escape hatches in the form - a control whose value
    // stores the closure, so it can be called outside any reactive context, and
    // one that runs while the scope is pushed.
    const observing = (): {
      form: FormGroup<{ [key: string]: AbstractControl }>;
      enter: (value: unknown) => { fromA: unknown; fromB: unknown };
      attach: (bound: Record<string, FieldProperties>) => void;
    } => {
      let escaped: ((...args: unknown[]) => unknown) | undefined;
      let bound: Record<string, FieldProperties> | undefined;
      let fromA: unknown;
      let fromB: unknown;

      const form = group({
        country: new FormControl('CA'),
        keep: new FormControl((fn: unknown) => {
          escaped = fn as (...args: unknown[]) => unknown;
          return true;
        }),
        // The window. This runs as the arrow's body, so `a`'s parameter scope
        // is on `a`'s context right now and pops when the body returns.
        peek: new FormControl((value: unknown) => {
          fromA = bound?.['a'].text?.();
          fromB = bound?.['b'].text?.();

          return value;
        }),
      });

      // Called from test code rather than from a recompute, so neither read
      // inside `peek` is nested in another field's reactive context.
      const enter = (value: unknown): { fromA: unknown; fromB: unknown } => {
        expect(escaped).toBeInstanceOf(Function);
        escaped?.(value);

        return { fromA, fromB };
      };

      return { form, enter, attach: (value) => { bound = value; } };
    };

    it('should give each field its own context', () => {
      const { form, enter, attach } = observing();

      const bound = bindFields(
        [
          { name: 'a', visible: 'keep((country) => peek(country))', text: 'country' },
          { name: 'b', text: 'country' },
        ],
        form,
        { injector }
      );

      attach(bound);

      // Reading `a.visible` is what hands the closure out; the order matters.
      expect(bound['a'].visible?.()).toBe(true);

      const { fromA, fromB } = enter('SCOPED');

      // **The positive control, and it is not decoration.** Without it `fromB`
      // reading `'CA'` is equally true of a run in which no scope was ever
      // pushed, the arrow never ran, or `peek` was called outside the window -
      // every one of which makes the assertion below pass while discriminating
      // nothing. This says the window is real: read through `a`'s own context,
      // the pushed parameter shadows the control.
      expect(fromA).toBe('SCOPED');

      // The assertion. `b` resolves `country` against its own context, which
      // the scope on `a`'s is not on. Hoist `createFieldContext` out of
      // `bindFieldProperties`' loop and this reads `'SCOPED'` too.
      expect(fromB).toBe('CA');
    });

    it('should give each field a context that asks the form resolver first, then the states\'', () => {
      // The field's context is taken where it is built, from the
      // `createFieldContext` call this binding makes, and the field's rule
      // then shows it resolving a form key. Every lookup is asked for a key
      // the form holds, so one that does not answer shows up as an
      // `undefined`: the states' reader, since the Phase 7 plan's step 2, and
      // last, so `get` does not reach it for such a key. `toStrictEqual`,
      // because `toEqual` passes over an `undefined` at the end.
      // Up to 0.3.0 this read `[undefined, 'CA']`: `createFieldContext`'s
      // field half pushed a resolver over the `{}` this binding passes it, and
      // `get` ran it ahead of the form's on every identifier
      // (`docs/backlog-retired.md` D5).
      //
      // Spied on its defining module, not the barrel, whose re-export cannot
      // be redefined; the binding's call through the barrel reads the spy.
      // Up to `eval-core` 0.12.1 the rule reached the context itself, as
      // `keep(this)`. `eval-core` 0.13.0 refuses `this` outside a member
      // access, so no expression can.
      //
      // There is no `caseInsensitive` arm here, unlike `/signals`' pair:
      // `bindFieldProperties` takes no evaluation options, so the form
      // resolver is always built without it.
      const built = jest.spyOn(fieldContext, 'createFieldContext');

      try {
        const binding = bindFieldProperties(
          [{ name: 'country', visible: 'country === "CA"' }],
          group({ country: new FormControl('CA') }),
          { injector }
        );

        expect(binding.fields['country'].visible?.()).toBe(true);
        expect(built).toHaveBeenCalledTimes(1);

        const context = built.mock.results[0].value as EvalContext;

        expect(context.lookups.map((lookup) => lookup('country', context, context.options)))
          .toStrictEqual(['CA', undefined]);

        binding.destroy();
      } finally {
        built.mockRestore();
      }
    });
  });

  describe('schema validation (open question 8.3)', () => {

    it('should reject a duplicate field name', () => {
      expect(() =>
        bindFieldProperties(
          [
            { name: 'country', text: 'country' },
            { name: 'country', visible: 'age' },
          ],
          group(),
          { injector }
        )
      ).toThrow(/duplicate/i);
    });

    it('should accept the same expression under two different names', () => {
      expect(() =>
        bindFieldProperties(
          [
            { name: 'country', text: 'country' },
            { name: 'age', text: 'country' },
          ],
          group(),
          { injector }
        )
      ).not.toThrow();
    });

    it.each(['visible', 'text', 'class', 'style'])('should reject a non-string %s', (property) => {
      const schema = [{ name: 'country', [property]: true }] as unknown as FieldSchema[];

      expect(() => bindFieldProperties(schema, group(), { injector })).toThrow(
        /must be a string/i
      );
    });

    it('should accept a field with neither rule', () => {
      const bound = bindFields([{ name: 'country' }], group(), { injector });

      expect(bound['country']).toEqual({});
    });

    it.each(['constructor', 'toString', 'valueOf', '__proto__'])(
      'should reject the field name %s',
      (name) => {
        // Every rule naming such a field silently reads a function - truthy,
        // so `visible` renders precisely the field that has no data.
        expect(() =>
          bindFieldProperties([{ name, text: 'country' }], group(), { injector })
        ).toThrow(/Object\.prototype/);
      }
    );

    it.each(['constructor', 'toString', 'valueOf', '__proto__'])(
      'should reject a control named %s',
      (name) => {
        // The same check over the other source of names, and the mirror does
        // **not** rescue this case even though it defines an own accessor for
        // the key: the record is reached through `lookups` (step 4 of
        // `EvalContext.get`) while `original` - the empty field source - is
        // read at step 2 with a bare property access. Measured before this
        // case was written: the accessor is present and the expression still
        // reads `function Object() { [native code] }`.
        const form = group({ [name]: new FormControl('MINE') });

        expect(() =>
          bindFieldProperties([{ name: 'field', text: 'country' }], form, { injector })
        ).toThrow(/Object\.prototype/);
      }
    );

    it('should accept an ordinary field name that no control backs', () => {
      // A rule naming a field the group has no control for is not an error -
      // it resolves `undefined`, which is S 3.4.3's own case. Without this
      // the prototype check above would pass equally against a binding that
      // rejected every unbacked name.
      expect(() =>
        bindFieldProperties([{ name: 'nosuchfield', text: 'country' }], group(), {
          injector,
        })
      ).not.toThrow();
    });

    it('should reject a nested group in the form (open question 8.5)', () => {
      const form = group({
        country: new FormControl('CA'),
        address: new FormGroup({ city: new FormControl('Rome') }),
      });

      expect(() =>
        bindFieldProperties([{ name: 'country', text: 'country' }], form, { injector })
      ).toThrow(new Error(
        "Control 'address' is not a FormControl or a FormArray. Nested groups are out of scope."
      ));
    });

    it('should accept a FormArray in the form, whatever its rows are (Phase 21, D8)', () => {
      const form = group({
        country: new FormControl('CA'),
        tags: new FormArray([new FormControl('a')]),
        lines: new FormArray([
          new FormGroup({ at: new FormGroup({ city: new FormControl('Rome') }) }),
        ]),
        none: new FormArray([]),
      });

      expect(() =>
        bindFieldProperties([{ name: 'country', text: 'country' }], form, { injector })
      ).not.toThrow();
    });

    it('should reject before any subscription is opened', () => {
      // Validation that ran after `createControlSource` would leave the
      // mirror's subscriptions alive behind the throw, with no handle to
      // release them - the binding has not returned, so nothing can be
      // destroyed.
      const form = group();

      expect(() =>
        bindFieldProperties(
          [
            { name: 'country', text: 'country' },
            { name: 'country', text: 'age' },
          ],
          form,
          { injector }
        )
      ).toThrow();

      expect(observers(form.controls['country'])).toBe(0);
    });
  });

  /**
   * `/signals`' identifier guard, applied here at bind time since 0.3.0
   * (`docs/backlog-retired.md` D2). Up to 0.2.x `visible: 'constructor'`
   * bound cleanly and rendered a field with no data, while `/signals` threw on
   * the same string. The guard is the shared one, so the predicate and the
   * message are `/signals`' own; these rows pin that `/reactive` calls it over
   * every property's expression, and the bounds it brings with it.
   */
  describe('expression identifiers (D2)', () => {

    const bindWith = (property: 'visible' | 'text' | 'class' | 'style', expression: string) => () =>
      bindFieldProperties([{ name: 'country', [property]: expression }], group(), { injector });

    describe.each(['visible', 'text', 'class', 'style'] as const)('%s', (property) => {

      it('should reject constructor', () => {
        expect(bindWith(property, 'constructor')).toThrow(/Object\.prototype/);
      });
    });

    it('should name both the expression and the identifier', () => {
      const bind = bindWith('text', 'country === "US" && toString');

      expect(bind).toThrow(/country === "US" && toString/);
      expect(bind).toThrow(/identifier 'toString'/);
    });

    // One of the five names outside the seven an author might type, so a
    // hard-coded list of the seven fails here - the predicate is the rule.
    it('should reject a name the illustrative seven omit', () => {
      expect(bindWith('visible', '__lookupGetter__')).toThrow(/__lookupGetter__/);
    });

    // Ported with the guard. Not an over-rejection: `eval-core` refuses to bind
    // the name, so this expression threw on every evaluation before 0.3.0 and
    // rendered a blank under the default policy (`docs/backlog-retired.md` D2).
    it('should reject a name the expression binds itself', () => {
      expect(bindWith('visible', '[1].map(valueOf => valueOf)')).toThrow(/valueOf/);
    });

    // Bound and never read: a `VariablePattern` to `acorn-walk`, not an
    // `Identifier`, so until 0.3.0 the guard never saw one. Each bound here and
    // threw on every evaluation, `eval-core`'s refusal to bind the name.
    it.each([
      ['[1].map(valueOf => 1)', 'valueOf'],
      ['let toString = 1; 2', 'toString'],
      ['(({ valueOf }) => 1)({})', 'valueOf'],
    ])('should reject %s, which binds a name it never reads', (expression, name) => {
      expect(bindWith('visible', expression)).toThrow(`identifier '${name}'`);
    });

    it.each([
      ['a differently cased name', 'CONSTRUCTOR'],
      ['a member expression, which is eval-core\'s guard', 'country.constructor'],
    ])('should accept %s', (_label, expression) => {
      expect(bindWith('visible', expression)).not.toThrow();
    });

    it('should reject before any subscription is opened', () => {
      const form = group();

      expect(() =>
        bindFieldProperties([{ name: 'country', visible: 'constructor' }], form, { injector })
      ).toThrow(/Object\.prototype/);

      expect(observers(form.controls['country'])).toBe(0);
    });

    /**
     * Why refusing the expression breaks no working form: for such an
     * identifier to read *data*, a field or a control would have to carry the
     * name, and both are refused at construction already - so the identifier
     * only ever read `Object.prototype`'s function. Each row names the
     * identifier in a rule too, and the error is the *name* check's, which
     * runs first: no schema and group in which it resolved to data could be
     * built, before this release or after it.
     */
    describe('no form in which such an identifier read data was ever buildable', () => {

      it('should refuse a field named constructor by its name', () => {
        expect(() =>
          bindFieldProperties([{ name: 'constructor', visible: 'constructor' }], group(), { injector })
        ).toThrow(/^Field name 'constructor' is a member of Object\.prototype/);
      });

      it('should refuse a control named constructor by its name', () => {
        const form = group({ constructor: new FormControl('MINE') });

        expect(() =>
          bindFieldProperties([{ name: 'field', text: 'country' }], form, { injector })
        ).toThrow(/^Control 'constructor' is a member of Object\.prototype/);
      });
    });
  });

  describe('the property signals (plan S 5)', () => {

    it('should expose invalidate and destroy, not a plain Signal', () => {
      // Both members are load-bearing on this path: `invalidate()` is trap 3's
      // hatch and S 3.4.2's key-set hatch, and `destroy()` is what step 5
      // counts. Typing these as `Signal` would put both out of reach.
      const bound = bindFields(
        [{ name: 'country', text: 'country' }],
        group(),
        { injector }
      );

      expect(typeof bound['country'].text?.invalidate).toBe('function');
      expect(typeof bound['country'].text?.destroy).toBe('function');
    });

    it('should recover a value the mirror could not see change (trap 3)', () => {
      const form = group();

      const bound = bindFields(
        [{ name: 'country', text: 'country' }],
        form,
        { injector }
      );

      expect(bound['country'].text?.()).toBe('CA');

      form.controls['country'].setValue('US', { emitEvent: false });

      // Current behaviour, pinned rather than fixed (S 3.5.3): the mirror's
      // change-signal never ticked, so the property is stale.
      expect(bound['country'].text?.()).toBe('CA');

      bound['country'].text?.invalidate();

      expect(bound['country'].text?.()).toBe('US');
    });

    describe('after a silent write that a rule has read (D14)', () => {

      it('should see the earlier value put back, once invalidate() has recovered the write', () => {
        // Up to 0.11.0 the mirror compared the value of an event with the
        // event's before it, `'CA'` twice, and the rule stayed at `'US'`.
        const form = group();
        const bound = bindFields([{ name: 'country', text: 'country' }], form, { injector });

        expect(bound['country'].text?.()).toBe('CA');

        form.controls['country'].setValue('US', { emitEvent: false });
        bound['country'].text?.invalidate();

        expect(bound['country'].text?.()).toBe('US');

        form.controls['country'].setValue('CA');

        expect(bound['country'].text?.()).toBe('CA');
      });

      it('should see it put back in a rule first read after the write', () => {
        const form = group();
        const bound = bindFields(
          [{ name: 'country', text: 'country' }, { name: 'age', text: 'country' }],
          form,
          { injector }
        );

        expect(bound['country'].text?.()).toBe('CA');

        form.controls['country'].setValue('US', { emitEvent: false });

        expect(bound['age'].text?.()).toBe('US');

        form.controls['country'].setValue('CA');

        expect(bound['age'].text?.()).toBe('CA');
      });

      it('should run the rule for the next event only, where the events leave one value', () => {
        let walks = 0;
        const form = new FormGroup<Record<string, AbstractControl>>({
          n: new FormControl(1),
          walk: new FormControl(() => { walks++; return ''; }),
        });
        const text = bindFields([{ name: 'x', text: 'walk() + n' }], form, { injector })['x'].text;

        text?.();
        form.controls['n'].setValue(2, { emitEvent: false });
        text?.invalidate();
        text?.();

        const before = walks;
        const after = [1, 1, 1].map((value) => {
          form.controls['n'].setValue(value);
          text?.();
          return walks - before;
        });

        expect(after).toEqual([1, 1, 1]);
      });
    });

    it('should not see an object changed in place and set again, until invalidate() or a read between', () => {
      // Current behaviour, and the README's: values are compared with
      // `Object.is`, and only when the property is read.
      const cart = { items: ['a'] };
      const form = new FormGroup<Record<string, AbstractControl>>({ cart: new FormControl(cart) });
      const text = bindFields([{ name: 'x', text: 'cart.items.length' }], form, { injector })['x'].text;

      expect(text?.()).toBe('1');

      cart.items.push('b');
      form.controls['cart'].setValue(cart);

      expect(text?.()).toBe('1');

      form.controls['cart'].setValue(null);
      form.controls['cart'].setValue(cart);

      expect(text?.()).toBe('1');

      text?.invalidate();

      expect(text?.()).toBe('2');

      cart.items.push('c');
      form.controls['cart'].setValue(null);
      text?.();
      form.controls['cart'].setValue(cart);

      expect(text?.()).toBe('3');
    });

    it('should not run a rule for an event that leaves NaN where NaN was', () => {
      let walks = 0;
      const form = new FormGroup<Record<string, AbstractControl>>({
        n: new FormControl(NaN),
        walk: new FormControl(() => { walks++; return ''; }),
      });
      const text = bindFields([{ name: 'x', text: 'walk() + n' }], form, { injector })['x'].text;

      expect(text?.()).toBe('NaN');

      form.controls['n'].setValue(NaN);
      text?.();
      form.controls['n'].setValue(NaN);

      expect(text?.()).toBe('NaN');
      expect(walks).toBe(1);
    });

    it('should read the coerced empty value once destroyed', () => {
      const bound = bindFields(
        [{ name: 'country', visible: 'country', text: 'country' }],
        group(),
        { injector }
      );

      expect(bound['country'].text?.()).toBe('CA');

      bound['country'].visible?.destroy();
      bound['country'].text?.destroy();

      // A destroyed `EvalSignal` reads `undefined`; the coercion is still in
      // front of it, so the property answers with the same empty value an
      // absent key produces rather than leaking `undefined` into a template.
      expect(bound['country'].visible?.()).toBe(false);
      expect(bound['country'].text?.()).toBe('');
    });
  });

  /**
   * `class` and `style` (`docs/forms/phase-18-plan.md` step 3): each an
   * expression checked as `visible`'s is, coerced by `toClassList` or
   * `toStyleMap` downstream of the error policy, and compared so that an
   * equal list or map does not run a reader again (reading 17).
   */
  describe('class and style (Phase 18 step 3)', () => {

    // Counts the runs of a `computed` downstream of the property: the reader
    // reading 17 is about.
    const counted = <T>(read: () => T): { value: () => T; runs: () => number } => {
      let runs = 0;
      const value = computed(() => {
        runs++;
        return read();
      });
      return { value, runs: () => runs };
    };

    it('should recompute class when a value its rule read changes', () => {
      const form = group();

      const bound = bindFields(
        [{ name: 'country', class: "country === 'US' ? 'us wide' : 'other'" }],
        form,
        { injector }
      );

      expect(bound['country'].class?.()).toEqual(['other']);

      form.controls['country'].setValue('US');

      expect(bound['country'].class?.()).toEqual(['us', 'wide']);
    });

    it('should recompute style when a value its rule read changes', () => {
      const form = group();

      const bound = bindFields(
        [{ name: 'country', style: "({ color: country === 'US' ? 'red' : 'blue', width: 1 })" }],
        form,
        { injector, styleProperties: ['color', 'width'] }
      );

      expect(bound['country'].style?.()).toEqual({ color: 'blue', width: '1' });

      form.controls['country'].setValue('US');

      expect(bound['country'].style?.()).toEqual({ color: 'red', width: '1' });
    });

    it('should not run a computed reading class again when the new list is equal', () => {
      const form = group();

      const bound = bindFields(
        [{ name: 'age', class: "age > 18 ? ['adult', 'wide'] : ['minor']" }],
        form,
        { injector }
      );
      const reader = counted(() => bound['age'].class?.());

      expect(reader.value()).toEqual(['adult', 'wide']);
      expect(reader.runs()).toBe(1);

      // The rule runs again and gives a new array, so the coercion runs again
      // and builds a list equal to the last one. A rule giving the same string
      // would test nothing here: the rule's own signal would not notify.
      form.controls['age'].setValue(40);

      expect(reader.value()).toEqual(['adult', 'wide']);
      expect(reader.runs()).toBe(1);

      form.controls['age'].setValue(10);

      expect(reader.value()).toEqual(['minor']);
      expect(reader.runs()).toBe(2);
    });

    it('should run a computed reading class again when the list differs only in order', () => {
      const form = group();

      const bound = bindFields(
        [{ name: 'age', class: "age > 18 ? 'a b' : 'b a'" }],
        form,
        { injector }
      );
      const reader = counted(() => bound['age'].class?.());

      expect(reader.value()).toEqual(['a', 'b']);

      form.controls['age'].setValue(10);

      expect(reader.value()).toEqual(['b', 'a']);
      expect(reader.runs()).toBe(2);
    });

    it('should not run a computed reading style again when the new map is equal, its keys in any order', () => {
      const form = group();

      const bound = bindFields(
        [{
          name: 'age',
          style:
            "age > 50 ? ({ width: '1px', color: 'red' }) : " +
            "age > 18 ? ({ color: 'red', width: '1px' }) : ({ color: 'blue', width: '1px' })",
        }],
        form,
        { injector, styleProperties: ['color', 'width'] }
      );
      const reader = counted(() => bound['age'].style?.());

      expect(reader.value()).toEqual({ color: 'red', width: '1px' });
      expect(reader.runs()).toBe(1);

      // The same branch, a new object.
      form.controls['age'].setValue(40);

      expect(reader.value()).toEqual({ color: 'red', width: '1px' });
      expect(reader.runs()).toBe(1);

      // The other branch: the same entries, the keys in another order. The
      // reader keeps the map it had, so its keys keep their order.
      form.controls['age'].setValue(60);

      expect(Object.keys(reader.value() ?? {})).toEqual(['color', 'width']);
      expect(reader.runs()).toBe(1);

      form.controls['age'].setValue(10);

      expect(reader.value()).toEqual({ color: 'blue', width: '1px' });
      expect(reader.runs()).toBe(2);
    });

    it('should run a computed reading style again when a key is added or removed', () => {
      const form = group();

      const bound = bindFields(
        [{ name: 'age', style: "age > 50 ? ({ color: 'red', width: '1px' }) : ({ color: 'red' })" }],
        form,
        { injector, styleProperties: ['color', 'width'] }
      );
      const reader = counted(() => bound['age'].style?.());

      expect(reader.value()).toEqual({ color: 'red' });

      form.controls['age'].setValue(60);

      expect(reader.value()).toEqual({ color: 'red', width: '1px' });
      expect(reader.runs()).toBe(2);

      form.controls['age'].setValue(30);

      expect(reader.value()).toEqual({ color: 'red' });
      expect(reader.runs()).toBe(3);
    });

    it('should give an empty style map with no styleProperties, or an empty one (Q51)', () => {
      const schema: FieldSchema[] = [{ name: 'country', style: "({ color: 'red' })" }];

      expect(bindFields(schema, group(), { injector })['country'].style?.()).toEqual({});
      expect(
        bindFields(schema, group(), { injector, styleProperties: [] })['country'].style?.()
      ).toEqual({});
    });

    it('should read styleProperties once, at bind', () => {
      const allowed = ['color'];

      const bound = bindFields(
        [{ name: 'country', style: "({ color: 'red', width: '1px' })" }],
        group(),
        { injector, styleProperties: allowed }
      );

      expect(bound['country'].style?.()).toEqual({ color: 'red' });

      allowed.push('width');
      bound['country'].style?.invalidate();

      expect(bound['country'].style?.()).toEqual({ color: 'red' });
    });

    it('should read the coerced empty values once destroyed', () => {
      const bound = bindFields(
        [{ name: 'country', class: 'country', style: '({ color: country })' }],
        group(),
        { injector, styleProperties: ['color'] }
      );

      expect(bound['country'].class?.()).toEqual(['CA']);
      expect(bound['country'].style?.()).toEqual({ color: 'CA' });

      bound['country'].class?.destroy();
      bound['country'].style?.destroy();

      expect(bound['country'].class?.()).toEqual([]);
      expect(bound['country'].style?.()).toEqual({});
    });

    it('should resolve a class or style rule that throws to the empty value under the default policy', () => {
      const bound = bindFields(
        [{ name: 'country', class: 'user.name.first()', style: 'user.name.first()' }],
        group(),
        { injector, styleProperties: ['color'] }
      );

      expect(bound['country'].class?.()).toEqual([]);
      expect(bound['country'].style?.()).toEqual({});
    });

    it('should coerce what a function policy returns for a class rule that throws', () => {
      const seen: unknown[] = [];

      const bound = bindFields(
        [{ name: 'country', class: 'user.name.first()' }],
        group(),
        { injector, onError: (error: unknown) => { seen.push(error); return 'fallback a'; } }
      );

      expect(bound['country'].class?.()).toEqual(['fallback', 'a']);
      expect(seen).toHaveLength(1);
      expect(seen[0]).toBeInstanceOf(Error);
    });

    it('should coerce what a function policy returns for a style rule that throws', () => {
      const seen: unknown[] = [];

      const bound = bindFields(
        [{ name: 'country', style: 'user.name.first()' }],
        group(),
        {
          injector,
          styleProperties: ['color'],
          onError: (error: unknown) => { seen.push(error); return { color: 'red', top: '0' }; },
        }
      );

      expect(bound['country'].style?.()).toEqual({ color: 'red' });
      expect(seen).toHaveLength(1);
      expect(seen[0]).toBeInstanceOf(Error);
    });

    it('should not pass a value of the wrong shape to onError (Q49)', () => {
      const seen: unknown[] = [];

      const bound = bindFields(
        [{ name: 'country', class: '42', style: "'color: red'" }],
        group(),
        {
          injector,
          styleProperties: ['color'],
          onError: (error: unknown) => { seen.push(error); return 'handled'; },
        }
      );

      expect(bound['country'].class?.()).toEqual([]);
      expect(bound['country'].style?.()).toEqual({});
      expect(seen).toHaveLength(0);
    });

    it('should let a write violation in a class or style rule through a function policy', () => {
      // As `text`'s does, above: a write violation passes every policy, so a
      // function `onError` never sees it and nothing is coerced.
      const seen: unknown[] = [];

      const bound = bindFields(
        [{ name: 'country', class: 'count = 5', style: 'count = 5' }],
        group(),
        {
          injector,
          styleProperties: ['color'],
          onError: (error: unknown) => { seen.push(error); return 'handled'; },
        }
      );

      expect(() => bound['country'].class?.()).toThrow(SignalContextWriteError);
      expect(() => bound['country'].style?.()).toThrow(SignalContextWriteError);
      expect(seen).toHaveLength(0);
    });

    describe('styleProperties (P10)', () => {

      // A schema with no `style` rule: the option is checked whether or not a
      // field reads it.
      const bindWithStyleProperties = (value: unknown) => () =>
        bindFieldProperties([{ name: 'country', text: 'country' }], group(), {
          injector,
          styleProperties: value as readonly string[],
        });

      it.each([
        ['a string', 'color'],
        ['null', null],
        ['a Set', new Set(['color'])],
      ])('should reject %s', (_label, value) => {
        expect(bindWithStyleProperties(value)).toThrow(/styleProperties must be an array/);
      });

      const holed: string[] = ['color'];
      holed[2] = 'width';

      it.each([
        ['a number', ['color', 1]],
        ['a hole', holed],
      ])('should reject an entry that is %s', (_label, value) => {
        expect(bindWithStyleProperties(value)).toThrow(/styleProperties\[1\] must be a string/);
      });
    });
  });

  /**
   * `template` (`docs/forms/phase-18-plan.md` step 4): a template text,
   * compiled at bind with the `template` option and rendered over the field's
   * context by a signal built here (§ 3.3), under § 3.5's policy.
   */
  describe('template (Phase 18 step 4)', () => {

    it('should render the template over the field\'s context', () => {
      const bound = bindFields(
        [{ name: 'country', template: '{{ country }} is {{ age }}' }],
        group(),
        { injector }
      );

      expect(bound['country'].template?.()).toBe('CA is 30');
    });

    it('should recompute when a value a macro read changes', () => {
      const form = group();

      const bound = bindFields(
        [{ name: 'country', template: 'in {{ country }}' }],
        form,
        { injector }
      );

      expect(bound['country'].template?.()).toBe('in CA');

      form.controls['country'].setValue('US');

      expect(bound['country'].template?.()).toBe('in US');
    });

    it('should read no name an untaken branch holds', () => {
      // The field's context is taken where it is built, as the context
      // composition block takes it, and its one lookup is wrapped before the
      // first read to record each key it is asked for.
      const built = jest.spyOn(fieldContext, 'createFieldContext');

      try {
        const form = group();

        const binding = bindFieldProperties(
          [{ name: 'country', template: "{{#if country === 'US'}}{{ age }}{{#else}}none{{/if}}" }],
          form,
          { injector }
        );

        const context = built.mock.results[0].value as EvalContext;
        const [lookup] = context.lookups;
        const asked: string[] = [];

        context.lookups[0] = ((...args: Parameters<typeof lookup>) => {
          asked.push(String(args[0]));
          return lookup(...args);
        }) as typeof lookup;

        expect(binding.fields['country'].template?.()).toBe('none');
        expect(asked).toEqual(['country']);

        form.controls['country'].setValue('US');

        expect(binding.fields['country'].template?.()).toBe('30');
        expect(asked).toEqual(['country', 'country', 'age']);

        binding.destroy();
      } finally {
        built.mockRestore();
      }
    });

    it('should not render again when a control no macro read changes', () => {
      // The same counting lookup: with the branch untaken, `age` is read by
      // no macro, so a change to it asks the lookup for nothing.
      const built = jest.spyOn(fieldContext, 'createFieldContext');

      try {
        const form = group();

        const binding = bindFieldProperties(
          [{ name: 'country', template: "{{#if country === 'US'}}{{ age }}{{#else}}none{{/if}}" }],
          form,
          { injector }
        );

        const context = built.mock.results[0].value as EvalContext;
        const [lookup] = context.lookups;
        const asked: string[] = [];

        context.lookups[0] = ((...args: Parameters<typeof lookup>) => {
          asked.push(String(args[0]));
          return lookup(...args);
        }) as typeof lookup;

        expect(binding.fields['country'].template?.()).toBe('none');

        form.controls['age'].setValue(31);

        expect(binding.fields['country'].template?.()).toBe('none');
        expect(asked).toEqual(['country']);

        binding.destroy();
      } finally {
        built.mockRestore();
      }
    });

    it('should recompute on invalidate()', () => {
      // Trap 3, as `text`'s case above: a write the mirror does not see.
      const form = group();

      const bound = bindFields(
        [{ name: 'country', template: '{{ country }}' }],
        form,
        { injector }
      );

      expect(bound['country'].template?.()).toBe('CA');

      form.controls['country'].setValue('US', { emitEvent: false });

      expect(bound['country'].template?.()).toBe('CA');

      bound['country'].template?.invalidate();

      expect(bound['country'].template?.()).toBe('US');
    });

    it('should read the empty string once destroyed, invalidated or not', () => {
      const bound = bindFields(
        [{ name: 'country', template: '{{ country }}' }],
        group(),
        { injector }
      );

      expect(bound['country'].template?.()).toBe('CA');

      bound['country'].template?.destroy();

      expect(bound['country'].template?.()).toBe('');

      bound['country'].template?.invalidate();

      expect(bound['country'].template?.()).toBe('');
    });

    it('should hold an empty dependencies set', () => {
      const bound = bindFields(
        [{ name: 'country', template: '{{ country }}' }],
        group(),
        { injector }
      );

      expect(bound['country'].template?.()).toBe('CA');
      expect(bound['country'].template?.dependencies).toEqual(new Set());
    });

    it('should throw at bind, listing every problem, before the mirror subscribes', () => {
      // A subscription opened and then released by the `catch` leaves a count
      // of 0 too, so the calls of `subscribe` are what is counted.
      const form = group();
      const subscribe = jest.spyOn(form.controls['country'].valueChanges, 'subscribe');

      let message = '';

      try {
        bindFieldProperties(
          [{ name: 'greeting', template: '{{ }} and {{#if a}}' }],
          form,
          { injector }
        );
      } catch (error) {
        message = (error as Error).message;
      }

      expect(message.split('\n')).toEqual([
        "Field 'greeting': the template does not compile:",
        'empty-expression at offset 3: The expression is empty.',
        'unclosed-block at offset 10: #if is never closed by /if.',
      ]);
      expect(subscribe).not.toHaveBeenCalled();
      expect(observers(form.controls['country'])).toBe(0);
    });

    it('should reject a template that is not a string', () => {
      expect(() =>
        bindFieldProperties(
          [{ name: 'country', template: 5 as unknown as string }],
          group(),
          { injector }
        )
      ).toThrow("Field 'country': template must be a string, not number.");
    });

    it('should refuse a template naming a member of Object.prototype', () => {
      expect(() =>
        bindFieldProperties([{ name: 'country', template: '{{ constructor }}' }], group(), {
          injector,
        })
      ).toThrow(/^Field 'country': the template does not compile:\nprototype-name at offset 3: /);
    });

    it('should refuse a colon-joined name without provideColonIdentifiers()', () => {
      expect(() =>
        bindFieldProperties([{ name: 'country', template: '{{ Q1:1 }}' }], group(), {
          injector,
        })
      ).toThrow(/^Field 'country': the template does not compile:\nparse-error at offset 5: /);
    });

    describe('the template option (P8)', () => {

      const bindWithTemplate = (
        template: unknown,
        schema: readonly FieldSchema[] = [{ name: 'country', template: '{{ country }}' }]
      ) => () =>
        bindFieldProperties(schema, group(), { injector, template: template as never });

      it.each([
        ['contextReadOnly', false],
        ['contextReadOnly', true],
        ['contextReadOnly', null],
        ['caseInsensitive', false],
        ['caseInsensitive', true],
        ['caseInsensitive', null],
        ['colonIdentifiers', true],
        ['colonIdentifiers', false],
        ['colonIdentifiers', null],
      ])('should reject template.%s set to %p', (key, value) => {
        expect(bindWithTemplate({ [key]: value })).toThrow(
          `bindFieldProperties: template.${key} is set by @zvenigora/ng-eval-forms, ` +
          `and must be absent.`
        );
      });

      it('should accept each of the three set to undefined', () => {
        const binding = bindWithTemplate({
          contextReadOnly: undefined,
          caseInsensitive: undefined,
          colonIdentifiers: undefined,
        })();

        expect(binding.fields['country'].template?.()).toBe('CA');
      });

      it('should compile with the options given', () => {
        const binding = bindWithTemplate(
          { start: '[[', end: ']]' },
          [{ name: 'country', template: '[[ country ]] {{ x }}' }]
        )();

        expect(binding.fields['country'].template?.()).toBe('CA {{ x }}');
      });

      // No `template` in the schema: the option is checked whether or not a
      // field has one.
      it('should reject an unknown key with compileTemplate\'s message', () => {
        expect(bindWithTemplate({ strict: true }, [{ name: 'country', text: 'country' }]))
          .toThrow(/^compileTemplate: unknown option "strict"\./);
      });

      it('should reject a value of the wrong type with compileTemplate\'s message', () => {
        expect(bindWithTemplate({ output: 'xml' }, [{ name: 'country', text: 'country' }]))
          .toThrow("compileTemplate: the option output is 'html' or 'text'.");
      });

      it.each([
        ['null', null, 'null'],
        ['an array', [], 'an array'],
        ['a Map', new Map(), 'an object of another class'],
      ])('should reject a template option that is %s', (_label, value, kind) => {
        expect(bindWithTemplate(value)).toThrow(
          `bindFieldProperties: template must be a plain object of template options, not ${kind}.`
        );
      });

      it('should reject an onErrorPrint that is not a string', () => {
        expect(bindWithTemplate({ onErrorPrint: 0 })).toThrow(
          'bindFieldProperties: template.onErrorPrint must be a string, not number.'
        );
      });
    });

    describe('the error policy (§ 3.5, P14)', () => {

      it('should print onErrorPrint for a failed macro under the default, and render the rest', () => {
        const bound = bindFields(
          [{ name: 'country', template: '{{ country }}-{{ missing() }}-{{ age }}' }],
          group(),
          { injector, template: { onErrorPrint: '?' } }
        );

        expect(bound['country'].template?.()).toBe('CA-?-30');
      });

      it('should throw from the read under \'throw\'', () => {
        const bound = bindFields(
          [{ name: 'country', template: '{{ country }}-{{ missing() }}-{{ age }}' }],
          group(),
          { injector, onError: 'throw', template: { onErrorPrint: '?' } }
        );

        expect(() => bound['country'].template?.()).toThrow(
          'Cannot call undefined or null function'
        );
      });

      it('should call a function policy once for each error, and print onErrorPrint, not its return', () => {
        const seen: unknown[] = [];

        const bound = bindFields(
          [{ name: 'country', template: '{{ missing() }}|{{ other() }}' }],
          group(),
          {
            injector,
            onError: (error: unknown) => { seen.push(error); return 'RETURNED'; },
            template: { onErrorPrint: '?' },
          }
        );

        expect(bound['country'].template?.()).toBe('?|?');
        expect(bound['country'].template?.()).toBe('?|?');
        expect(seen).toHaveLength(2);
      });

      it.each([
        ['the default', undefined],
        ["'throw'", 'throw' as const],
        ['a function', () => 'handled'],
      ])('should let an assignment the field\'s context refuses leave the read under %s', (_label, policy) => {
        const seen: unknown[] = [];
        const onError =
          typeof policy === 'function'
            ? (error: unknown) => { seen.push(error); return policy(); }
            : policy;

        const bound = bindFields(
          [{ name: 'country', template: '{{ count = 5 }}' }],
          group(),
          { injector, onError, template: { onErrorPrint: '?' } }
        );

        expect(() => bound['country'].template?.()).toThrow(SignalContextWriteError);
        expect(seen).toHaveLength(0);
      });

      it.each([
        ['the default', undefined],
        ["'throw'", 'throw' as const],
        ['a function', () => 'handled'],
      ])('should let a member write eval-core\'s blocklist refuses leave the read under %s', (_label, policy) => {
        // A67, as `text`'s rows above.
        const address = new FormControl<Record<string, unknown>>({ city: 'Rome' });
        const seen: unknown[] = [];
        const onError =
          typeof policy === 'function'
            ? (error: unknown) => { seen.push(error); return policy(); }
            : policy;

        const bound = bindFields(
          [{ name: 'country', template: '[{{ address.constructor = "x" }}]' }],
          group({ country: new FormControl('CA'), address }),
          { injector, onError, template: { onErrorPrint: '?' } }
        );

        expect(() => bound['country'].template?.()).toThrow(BlockedWriteError);
        expect(seen).toHaveLength(0);
        expect(address.value).toEqual({ city: 'Rome' });
        expect(Object.getPrototypeOf(address.value)).toBe(Object.prototype);
      });

      it('should print onErrorPrint, under the default, for a refused read of a blocklisted name', () => {
        // The contrast to the row above: a refused read is a plain `Error`.
        const address = new FormControl<Record<string, unknown>>({ city: 'Rome' });

        const bound = bindFields(
          [{ name: 'country', template: '[{{ address.constructor }}]' }],
          group({ country: new FormControl('CA'), address }),
          { injector, template: { onErrorPrint: '?' } }
        );

        expect(bound['country'].template?.()).toBe('[?]');
      });

      it('should let a member write the field\'s context refuses leave the read under the default', () => {
        // The same receiver, a name not on the blocklist, so the context is
        // asked and refuses.
        const address = new FormControl<Record<string, unknown>>({ city: 'Rome' });

        const bound = bindFields(
          [{ name: 'country', template: '[{{ address.city = "x" }}]' }],
          group({ country: new FormControl('CA'), address }),
          { injector, template: { onErrorPrint: '?' } }
        );

        expect(() => bound['country'].template?.()).toThrow(SignalContextWriteError);
        expect(address.value).toEqual({ city: 'Rome' });
      });
    });
  });

  describe('teardown (plan S 3.7)', () => {

    // Every rule here is *truthy* against the default fixture, deliberately.
    // The cases below read a property after `destroy()` and expect the empty
    // value - and against a rule that already answered `false` / `''` that
    // assertion holds whether teardown reached the field or not. `template`,
    // `class` and `style` are here for the counts: no case below reads them.
    const rules = (name: string): FieldSchema => ({
      name,
      visible: 'country',
      text: 'country',
      template: '{{ country }}',
      class: 'country',
      style: '({ color: country })',
    });

    // Spied on the objects the caller holds, which are the objects the
    // binding retains: `coerce` builds `destroy` as an own property, so
    // replacing it here is seen by an implementation that calls
    // `signal.destroy()` and missed by one that captured the function up
    // front or destroyed the *inner* signal instead - and only the first of
    // those destroys the thing the consumer was handed.
    const destroySpies = (
      fields: Record<string, FieldProperties>
    ): jest.SpyInstance[] => {

      const spies: jest.SpyInstance[] = [];

      for (const properties of Object.values(fields)) {
        for (const property of [
          properties.visible,
          properties.text,
          properties.template,
          properties.class,
          properties.style,
        ]) {
          if (property !== undefined) {
            spies.push(jest.spyOn(property as { destroy: () => void }, 'destroy'));
          }
        }
      }

      return spies;
    };

    const destroyCalls = (spies: jest.SpyInstance[]): number =>
      spies.reduce((total, spy) => total + spy.mock.calls.length, 0);

    it('should destroy every signal it created, exactly once each', () => {
      // The count, and the count is the assertion: "the form's destroy ran"
      // holds equally for a binding that destroys the first field and leaks
      // the rest, which is what a `for` loop with a wrong bound produces.
      const binding: FormBinding = bindFieldProperties(
        [rules('country'), rules('age'), rules('other')],
        group(),
        { injector }
      );

      const spies = destroySpies(binding.fields);

      // N x M - three fields, five properties apiece. Asserted rather than
      // assumed, because a `destroyCalls` of 15 would otherwise be reachable
      // by fifteen calls against however many signals exist.
      expect(spies).toHaveLength(15);

      binding.destroy();

      expect(destroyCalls(spies)).toBe(15);

      for (const spy of spies) {
        expect(spy).toHaveBeenCalledTimes(1);
      }
    });

    it('should reach a field nothing ever read', () => {
      const binding = bindFieldProperties(
        [rules('read'), rules('never')],
        group(),
        { injector }
      );

      // Reading `read` is what proves the rule is truthy to begin with.
      // Without it every expectation below holds against a rule that was
      // false all along, and the case asserts nothing about teardown.
      expect(binding.fields['read'].visible?.()).toBe(true);
      expect(binding.fields['read'].text?.()).toBe('CA');

      binding.destroy();

      expect(binding.fields['read'].visible?.()).toBe(false);
      expect(binding.fields['never'].visible?.()).toBe(false);
      expect(binding.fields['never'].text?.()).toBe('');
    });

    it('should release every live toSignal subscription', () => {
      const form = group();

      // One field, two controls: the mirror covers the whole group (S 3.5),
      // so `age` is subscribed although no rule names it - and a teardown
      // driven off the *schema* rather than off the mirror would leave it.
      const binding = bindFieldProperties([rules('country')], form, { injector });

      expect(observers(form.controls['country'])).toBe(1);
      expect(observers(form.controls['age'])).toBe(1);

      binding.destroy();

      expect(observers(form.controls['country'])).toBe(0);
      expect(observers(form.controls['age'])).toBe(0);
    });

    it('should release the group.events subscription on the same path', () => {
      // The source holds **two** long-lived subscriptions and the per-control
      // count above reaches only one, so this reaches the other directly -
      // through Angular's private `_events`, since `events` is exposed as
      // `_events.asObservable()` and the wrapper has no observer count.
      //
      // What it does *not* buy, stated because the first draft of this comment
      // claimed it did: no assertion here can see a `group.events` subscriber
      // that outlived the per-control chains, because that state is not
      // reachable by any change to this file - `createControlSource` takes one
      // injector for both. The break this file can produce is a mirror built
      // on the caller's injector instead of the scope, and that leaves both
      // alive; the behavioural case below sees it too, without a private
      // field. Both are kept: they fail together here and independently
      // against a change to step 3's file.
      const form = group();
      const binding = bindFieldProperties([rules('country')], form, { injector });

      expect(groupEvents(form)).toBe(1);

      binding.destroy();

      expect(groupEvents(form)).toBe(0);
    });

    it('should not throw when destroyed twice', () => {
      // Load-bearing here and vacuous under the alternative step 5 rejected:
      // a release handle on the mirror is idempotent in every part, so the
      // criterion passed against a binding with no guard at all. The scope is
      // an `EnvironmentInjector`, and `R3Injector.destroy()` opens with
      // `assertNotDestroyed` - NG0205 on the second call.
      const binding = bindFieldProperties([rules('country')], group(), { injector });

      binding.destroy();

      expect(() => binding.destroy()).not.toThrow();
    });

    it('should not destroy anything a second time', () => {
      // The half that survives a change of mechanism. `not.toThrow()` above
      // would also hold for a guard that swallowed the throw and re-ran the
      // whole loop, which is a double `destroy()` on every signal.
      const binding = bindFieldProperties(
        [rules('country'), rules('age')],
        group(),
        { injector }
      );

      const spies = destroySpies(binding.fields);

      binding.destroy();
      binding.destroy();

      expect(destroyCalls(spies)).toBe(10);
    });

    it('should leave nothing live after a control instance was churned', () => {
      // Trap 5's churn assertion, carried across a full teardown: the
      // replacement is what makes the live set differ from the set the
      // binding opened with, so a teardown that released "the controls I
      // started with" leaks the replacement and over-releases the dead one.
      const form = group();
      const binding = bindFieldProperties([rules('country')], form, { injector });

      const dead = form.controls['country'];
      const untouched = form.controls['age'];
      const before = subscriberOf(untouched);
      const fresh = new FormControl('US');

      form.setControl('country', fresh);

      expect(observers(dead)).toBe(0);
      expect(observers(fresh)).toBe(1);
      expect(observers(untouched)).toBe(1);

      // The identity, not the count: a binding that tore down and re-subscribed
      // everything on the `group.events` emission produces the same three
      // counts above.
      expect(subscriberOf(untouched)).toBe(before);

      binding.destroy();

      expect(observers(fresh)).toBe(0);
      expect(observers(untouched)).toBe(0);
      expect(groupEvents(form)).toBe(0);
    });

    it('should leave nothing live when the bind itself throws', () => {
      // `createEvalSignal` compiles eagerly (S 3.4.4's amendment), so a
      // *parse* error throws from inside the loop - after the mirror is open
      // and after the first field's signals exist. `validate` cannot move
      // ahead of it the way it does for a schema-shape error: the expression
      // is a string, and only the parser knows it is not an expression.
      //
      // This is the mirror half of the criterion. The signal half - that the
      // signals already created are destroyed - is asserted in
      // `field-schema.teardown-throw.spec.ts`, which instruments the factory
      // because no route from *here* reaches it: a throwing bind returns no
      // handle, an `EvalSignal` built with an explicit injector holds no
      // `DestroyRef` registration, and a signal nobody can read never
      // recomputes. The two halves fail independently, which is why they are
      // two cases: a `catch` that released the mirror and leaked the signals
      // passes this one.
      const form = group();

      expect(() =>
        bindFieldProperties(
          [rules('country'), { name: 'age', visible: 'country ===' }],
          form,
          { injector }
        )
      ).toThrow(/Unexpected token/);

      expect(observers(form.controls['country'])).toBe(0);
      expect(observers(form.controls['age'])).toBe(0);
      expect(groupEvents(form)).toBe(0);
    });

    it('should stop diffing the control set once the binding is destroyed', () => {
      // The behavioural half of the case above, and the one that needs no
      // private field. It reddens the reachable regression - a mirror built on
      // the caller's injector rather than the scope - because that mirror's
      // `group.events` subscriber survives `destroy()` and opens a channel for
      // the added control on an injector that is still alive.
      const form = group();
      const binding = bindFieldProperties([rules('country')], form, { injector });

      binding.destroy();

      const extra = new FormControl('x');
      form.addControl('extra', extra);

      expect(observers(extra)).toBe(0);
    });

    it('should release the mirror when the injector it was given is destroyed', () => {
      // `createEnvironmentInjector` does **not** register the child with its
      // parent's destroy hooks, so the scope's lifetime is detached rather
      // than merely shorter. Step 4 scoped the mirror to the caller's injector
      // directly and got this for free; without the registration
      // `bindFieldProperties` adds, a consumer who wires a binding to a
      // component or route injector - the case S 3.7's required `injector` is
      // argued from - retains N subscriptions, the mirror and the form for the
      // life of the root injector, silently.
      const form = group();
      const owner = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));

      bindFieldProperties([rules('country')], form, { injector: owner });

      // Guards the setup: without this the case passes against a binding that
      // never subscribed anything.
      expect(observers(form.controls['country'])).toBe(1);

      owner.destroy();

      expect(observers(form.controls['country'])).toBe(0);
      expect(groupEvents(form)).toBe(0);
    });

    it('should require the injector inside an injection context too', () => {
      // The other arm of the NG0203 case at the foot of this file, which runs
      // outside a context and cannot see this. S 3.7 makes `injector` required
      // precisely so that a call which *happens* to sit in an injection
      // context does not silently get a different teardown story - so the
      // fallback that preserves NG0203 outside a context must not become a
      // working ambient binding inside one.
      expect(() =>
        TestBed.runInInjectionContext(() =>
          bindFieldProperties(
            [{ name: 'country', text: 'country' }],
            group(),
            {} as { injector: Injector }
          )
        )
      ).toThrow(/injector/);
    });

    it('should return the fields under `fields`, not on the binding itself', () => {
      // The nesting is why the shape changed (S 5's amendment): the record's
      // keys are field names, `destroy` is a legal one, and S 0's premise is
      // that those names come from a server rather than from the consumer.
      const binding = bindFieldProperties(
        [{ name: 'destroy', text: 'country' }],
        group(),
        { injector }
      );

      expect(typeof binding.destroy).toBe('function');
      expect(binding.fields['destroy'].text?.()).toBe('CA');
    });
  });

  it('should require the injector at run time, not only at compile time', () => {
    // The premise the required `injector` rests on (S 3.7): a form binding is
    // constructed in a service or a factory, never in a component's injection
    // context. Every other case in this file already builds from outside one,
    // so "it works with an injector" is not an assertion - it is a restatement
    // of the whole file. What discriminates is the other arm: without one,
    // from here, the build fails rather than quietly picking up an ambient
    // context or an auto-teardown nobody asked for.
    //
    // The cast is how an argument the type forbids gets past it, which is the
    // point: a JavaScript consumer can write this call.
    //
    // Matched on NG0203 rather than left as a bare `toThrow()`, because a bare
    // one passes on any failure at all - including the `TypeError` that
    // reading `.get` off `undefined` would produce.
    //
    // **The error moved in step 5 and now proves more than it did.** It used
    // to come from `control-source.ts`, which ordered `toSignal` ahead of its
    // `DestroyRef` read to get this message; it now comes from
    // `field-schema.ts`'s `inject(EnvironmentInjector)` fallback, which runs
    // before `createControlSource` is called at all. So a caller with no
    // injector opens **zero** subscriptions, which the old ordering did not
    // give. The in-context arm is a separate case in the teardown block, and
    // it has to be: this one runs outside an injection context, where the
    // fallback throws instead of succeeding.
    expect(() =>
      bindFieldProperties(
        [{ name: 'country', text: 'country' }],
        group(),
        {} as { injector: Injector }
      )
    ).toThrow(/NG0203/);
  });
});

/**
 * `docs/colon-identifiers/phase-9-plan.md` step 6, criterion 1: under
 * `eval-core`'s `provideColonIdentifiers()`, `/reactive` needs nothing of its
 * own. Its compile path reached the provider already, through
 * `createEvalSignal`'s `CompilerService`; what this step changes is the check
 * `bindFieldProperties` makes first, which now parses through the same
 * `ParserService` (plan S 3.8). A block of its own, because the provider has to
 * be configured before the outer block's `TestBed.inject` instantiates the
 * module.
 */
describe('bindFieldProperties under provideColonIdentifiers()', () => {

  let injector: Injector;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideColonIdentifiers()] });
    injector = TestBed.inject(Injector);
  });

  it('should follow a control named by a colon-joined key', () => {
    const control = new FormControl(1);
    const form = new FormGroup<{ [key: string]: AbstractControl }>({ 'Q1:1': control });

    const binding = bindFieldProperties([{ name: 'city', visible: 'Q1:1 == 1' }], form, { injector });

    expect(binding.fields['city'].visible?.()).toBe(true);

    control.setValue(2);

    expect(binding.fields['city'].visible?.()).toBe(false);

    binding.destroy();
  });

  // F2: with the check on the free `parse`, this rule did not parse there -
  // so the guard was skipped - and compiled under the provider, binding a
  // rule whose `||` short-circuits past `constructor`. Whether the guard ran
  // depended on where in the rule the colon-joined name sat.
  it('should refuse a prototype identifier beside a colon-joined name', () => {
    const form = new FormGroup<{ [key: string]: AbstractControl }>({
      'Q1:1': new FormControl(1),
      x: new FormControl(1),
    });

    expect(() =>
      bindFieldProperties(
        [{ name: 'city', visible: 'x + Q1:1 > 0 || constructor' }],
        form,
        { injector }
      )
    ).toThrow(
      "Expression 'x + Q1:1 > 0 || constructor': identifier 'constructor' is a member of " +
      'Object.prototype'
    );
  });

  it('should render a colon-joined name in a template', () => {
    // The template is compiled with colon-joined names when the rules are
    // parsed with them (Phase 18's reading 15).
    const control = new FormControl(1);
    const form = new FormGroup<{ [key: string]: AbstractControl }>({ 'Q1:1': control });

    const binding = bindFieldProperties([{ name: 'city', template: '{{ Q1:1 }}' }], form, { injector });

    expect(binding.fields['city'].template?.()).toBe('1');

    control.setValue(2);

    expect(binding.fields['city'].template?.()).toBe('2');

    binding.destroy();
  });
});

/**
 * `docs/colon-identifiers/phase-9-plan.md` step 6: the check's parse is
 * `ParserService`'s, resolved from the injector or, inside a context with
 * none, by `inject()`.
 */
describe('bindFieldProperties, checking through ParserService', () => {

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  // `ParserService.parse` answers `undefined` for an empty rule without
  // parsing it, where the exported `parse` gave an empty `Program`, so this is
  // the rule that reaches `guardIdentifiers`' `undefined` branch. It binds and
  // reads blank, as it did.
  it('should bind an empty rule', () => {
    const binding = bindFieldProperties(
      [{ name: 'country', visible: '' }],
      new FormGroup({ country: new FormControl('CA') }),
      { injector: TestBed.inject(Injector) }
    );

    expect(binding.fields['country'].visible?.()).toBe(false);

    binding.destroy();
  });

  // The `inject()` arm's reason: inside a context, with no injector, the
  // schema is still checked before the missing injector is reported. The
  // in-context case of the first block binds a valid schema, so it cannot see
  // the order.
  it('should report an invalid schema before a missing injector inside a context', () => {
    expect(() =>
      TestBed.runInInjectionContext(() =>
        bindFieldProperties(
          [{ name: 'country', text: 'country' }, { name: 'country' }],
          new FormGroup({ country: new FormControl('CA') }),
          {} as { injector: Injector }
        )
      )
    ).toThrow(/^Duplicate field name 'country'/);
  });
});

/**
 * `docs/colon-identifiers/phase-9-plan.md` step 6: `bindFieldProperties` now
 * resolves a `ParserService` for its check, and resolves it after the
 * `EnvironmentInjector` it resolved before - so the NG0203 a caller with no
 * injector sees outside a context still names that token, since Angular's
 * message names the one whose injection failed. The `/NG0203/` case above
 * cannot tell the two apart. Outside any `TestBed` injection context, as that
 * case runs.
 */
describe('bindFieldProperties without an injector, outside an injection context', () => {

  const noInjector = {} as { injector: Injector };

  it('should name EnvironmentInjector in its NG0203', () => {
    expect(() =>
      bindFieldProperties(
        [{ name: 'country', text: 'country' }],
        new FormGroup({ country: new FormControl('CA') }),
        noInjector
      )
    ).toThrow(/NG0203: The `EnvironmentInjector` token injection failed/);
  });

  // The change step 6 records: the injector is resolved before the schema is
  // checked, so an invalid schema no longer decides which error this caller
  // sees. Up to 0.4.x this threw the duplicate-name error.
  it('should report NG0203 before an invalid schema', () => {
    expect(() =>
      bindFieldProperties(
        [{ name: 'country', text: 'country' }, { name: 'country' }],
        new FormGroup({ country: new FormControl('CA') }),
        noInjector
      )
    ).toThrow(/NG0203/);
  });
});
