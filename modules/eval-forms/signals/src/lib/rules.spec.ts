import { WritableSignal, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FieldTree, Schema, applyEach, form, schema } from '@angular/forms/signals';
import { BlockedWriteError, EvalContext } from '@zvenigora/ng-eval-core';
import type { ExpressionErrorPolicy } from '@zvenigora/ng-eval-forms';
// A spec-only import (plan S 5, whose import list governs **non-spec** files).
// The adapter must not name this class - S 3.4.1 put the bypass in the core so
// `/signals` cannot grow its own - but asserting that an assigning expression
// escapes `onError` cannot be done without naming it.
import { SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import * as ruleWalk from './evaluate-rule';
import { CLASS, STYLE } from './class-style-keys';
import * as modelSource from './model-source';
import { ExpressionRules, createExpressionRules } from './rules';
import { TEXT } from './text-key';

// The registrars, through the path a consumer actually takes: a real
// `schema()`, a real `form()`, and a read of field state (plan S 4, step 4).
// This is S 6.1's **first** harness - it proves the rule is registered with
// Angular, that its value reaches the field's state, and that the polarity is
// right. It proves nothing about tracking: Angular's value equality makes a
// re-derivation returning the same boolean indistinguishable from no
// re-derivation, so every count lives in `rules.invocation-count.spec.ts`.
//
// The model type carries **optional** members deliberately. The case S 3.2.1
// exists for is an expression naming a key the model does not hold yet, and a
// closed interface would make that fixture unwritable - which is exactly how
// the plan's earlier revisions ended up with criteria no fixture could reach.
interface Model {
  city: string;
  country?: string;
  zip?: string;
  address?: { name: string };
  tags?: string[];
  boom?: () => unknown;
  user?: unknown;
  data?: unknown;
}

describe('createExpressionRules', () => {

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  // `form()` resolves an `Injector` from the ambient injection context when it
  // is not handed one (`FormOptions.injector`, `_structure-chunk.d.ts:1815`),
  // so every construction here goes through `TestBed`.
  const buildForm = (model: WritableSignal<Model>, s: Schema<Model>): FieldTree<Model> =>
    TestBed.runInInjectionContext(() => form(model, s));

  describe('evalVisible', () => {

    it('should register hidden inverted and follow the model', () => {
      // The polarity assertion S 3.5.1 asks for, and it is the first line:
      // a **true** expression must leave the field **visible**. `evalVisible`
      // registers Angular's `hidden`, and the inversion lives inside the
      // library precisely so no consumer's expression carries it - so a sign
      // flip here is invisible to every other case in this file, which would
      // simply read the opposite booleans and still pass in pairs.
      const model = signal<Model>({ city: 'Boston', country: 'US' });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalVisible(p.city, 'country === "US"');
        })
      );

      expect(f.city().hidden()).toBe(false);

      model.set({ city: 'Boston', country: 'CA' });

      expect(f.city().hidden()).toBe(true);
    });

    it('should follow a key the model does not hold when the form is built', () => {
      // Q3, end to end. Step 2 asserts this at the source; here it runs
      // through a real `form()`, which is where a regression in the resolver
      // would actually reach a consumer.
      //
      // The read is what subscribes, and it happens even though `country`
      // resolves to nothing: `EvalContext.get` treats `undefined` as absent at
      // every step, so `keySignal('country')()` has still been *called* inside
      // Angular's derivation. A source that simply lacked the key would read
      // nothing, subscribe to nothing, and stay frozen for the life of the
      // form.
      const model = signal<Model>({ city: 'Boston' });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalVisible(p.city, 'country === "US"');
        })
      );

      expect(f.city().hidden()).toBe(true);

      model.set({ city: 'Boston', country: 'US' });

      expect(f.city().hidden()).toBe(false);
    });

    it('should still resolve a case-variant key on the second read', () => {
      // Q4, end to end, and the **second** read is the whole case. The first
      // passes under the withdrawn shape too - it is the read after a write
      // that freezes there, because a memo written back into the source record
      // becomes an exact match that shadows the model's own key. A spec that
      // read once would be the setup failure rather than the assertion
      // failure, and this is the one case that separated the two candidate
      // sources.
      const model = signal<Model>({ city: 'Boston', country: 'US' });
      const rules = createExpressionRules(model, { eval: { caseInsensitive: true } });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalVisible(p.city, 'Country === "US"');
        })
      );

      expect(f.city().hidden()).toBe(false);

      model.set({ city: 'Boston', country: 'CA' });

      expect(f.city().hidden()).toBe(true);
    });
  });

  describe('evalText', () => {

    it('should register metadata under TEXT and follow the model', () => {
      // `text` has no dedicated primitive, so it is `metadata(path, TEXT, …)`
      // against a module-scope key (S 1.2.8) - Angular's own mechanism rather
      // than a second one beside it. The read-back is two calls and an
      // optional chain: `metadata()` returns `Signal<string | undefined> |
      // undefined` (`_structure-chunk.d.ts:406`).
      const model = signal<Model>({ city: 'Boston', country: 'US' });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalText(p.city, 'country + " office"');
        })
      );

      expect(f.city().metadata(TEXT)?.()).toBe('US office');

      model.set({ city: 'Boston', country: 'CA' });

      expect(f.city().metadata(TEXT)?.()).toBe('CA office');
    });
  });

  /**
   * `evalClass` and `evalStyle` (`docs/forms/phase-18-plan.md` step 5):
   * `metadata` under the managed keys `CLASS` and `STYLE` (§ 3.7), so a
   * `computed` reading either does not run again on an equal list or map - on
   * a field and on each item of an array field (M8).
   */
  describe('evalClass and evalStyle (Phase 18 step 5)', () => {

    interface ListModel {
      country: string;
      items: { b: number }[];
    }

    // A `computed` that counts its own runs, reading one key off a field.
    const downstream = <T>(read: () => T) => {
      let runs = 0;
      const value = computed(() => {
        runs++;
        return read();
      });
      return { value: () => value(), runs: () => runs };
    };

    it('should register metadata under CLASS and follow the model', () => {
      const model = signal<Model>({ city: 'Boston', country: 'US' });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalClass(p.city, 'country === "US" ? "home  domestic" : "abroad"');
        })
      );

      expect(f.city().metadata(CLASS)?.()).toEqual(['home', 'domestic']);

      model.set({ city: 'Boston', country: 'CA' });

      expect(f.city().metadata(CLASS)?.()).toEqual(['abroad']);
    });

    it('should register metadata under STYLE and follow the model, keeping only styleProperties', () => {
      const model = signal<Model>({ city: 'Boston', country: 'US' });
      const rules = createExpressionRules(model, { styleProperties: ['color'] });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalStyle(p.city, 'country === "US" ? { color: "red", width: 2 } : { color: "blue" }');
        })
      );

      expect(f.city().metadata(STYLE)?.()).toEqual({ color: 'red' });

      model.set({ city: 'Boston', country: 'CA' });

      expect(f.city().metadata(STYLE)?.()).toEqual({ color: 'blue' });
    });

    it('should not run a computed reading CLASS again when the new list is equal', () => {
      const model = signal<Model>({ city: 'Boston', country: 'US' });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalClass(p.city, 'country ? "a b" : "c"');
        })
      );

      const reader = downstream(() => f.city().metadata(CLASS)?.());

      expect(reader.value()).toEqual(['a', 'b']);

      // The rule runs again and returns a new, equal list.
      model.set({ city: 'Boston', country: 'CA' });

      expect(reader.value()).toEqual(['a', 'b']);
      expect(reader.runs()).toBe(1);

      // The calibration arm: a different list does run it.
      model.set({ city: 'Boston', country: '' });

      expect(reader.value()).toEqual(['c']);
      expect(reader.runs()).toBe(2);
    });

    it('should not run a computed reading STYLE again when the new map is equal, its keys in any order', () => {
      const model = signal<Model>({ city: 'Boston', country: 'US' });
      const rules = createExpressionRules(model, { styleProperties: ['color', 'width'] });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalStyle(
            p.city,
            'country === "US" ? { color: "red", width: "1px" } : ' +
            'country === "CA" ? { width: "1px", color: "red" } : { color: "blue" }'
          );
        })
      );

      const reader = downstream(() => f.city().metadata(STYLE)?.());

      expect(reader.value()).toEqual({ color: 'red', width: '1px' });

      model.set({ city: 'Boston', country: 'CA' });

      expect(reader.value()).toEqual({ width: '1px', color: 'red' });
      expect(reader.runs()).toBe(1);

      model.set({ city: 'Boston', country: '' });

      expect(reader.value()).toEqual({ color: 'blue' });
      expect(reader.runs()).toBe(2);
    });

    it.each([
      ['CLASS', 'country ? "k" : "z"', ['k'], ['z']],
      ['STYLE', 'country ? { color: "red" } : { color: "blue" }', { color: 'red' }, { color: 'blue' }],
    ])('should not run a computed reading %s on an array item again when its value is equal', (key, rule, first, last) => {
      // M8's array rows: one registration, under `applyEach`, gives each item a
      // node of its own, and each holds one managed `computed`.
      const model = signal<ListModel>({ country: 'US', items: [{ b: 1 }, { b: 2 }] });
      const rules = createExpressionRules(model, { styleProperties: ['color'] });
      const register = key === 'CLASS' ? rules.evalClass : rules.evalStyle;

      const f = TestBed.runInInjectionContext(() =>
        form(
          model,
          schema<ListModel>((p) => {
            applyEach(p.items, (item) => {
              register(item, rule);
            });
          })
        )
      );

      const readers = [0, 1].map((index) =>
        downstream(() =>
          key === 'CLASS'
            ? f.items[index]().metadata(CLASS)?.()
            : f.items[index]().metadata(STYLE)?.()
        )
      );

      for (const reader of readers) {
        expect(reader.value()).toEqual(first);
      }

      // The items keep their identity, so each read is the same node's.
      model.update((value) => ({ ...value, country: 'CA' }));

      for (const reader of readers) {
        expect(reader.value()).toEqual(first);
        expect(reader.runs()).toBe(1);
      }

      model.update((value) => ({ ...value, country: '' }));

      for (const reader of readers) {
        expect(reader.value()).toEqual(last);
        expect(reader.runs()).toBe(2);
      }
    });

    it('should coerce what a function policy returns for a class rule that throws', () => {
      const model = signal<Model>({ city: 'Boston', boom: () => { throw new Error('boom'); } });
      const rules = createExpressionRules(model, { onError: () => 'x  y' });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalClass(p.city, 'boom()');
        })
      );

      expect(f.city().metadata(CLASS)?.()).toEqual(['x', 'y']);
    });

    it('should coerce what a function policy returns for a style rule that throws', () => {
      const model = signal<Model>({ city: 'Boston', boom: () => { throw new Error('boom'); } });
      const rules = createExpressionRules(model, {
        onError: () => ({ color: 'red', width: '1px' }),
        styleProperties: ['color'],
      });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalStyle(p.city, 'boom()');
        })
      );

      expect(f.city().metadata(STYLE)?.()).toEqual({ color: 'red' });
    });

    it('should not pass a value of the wrong shape to onError (Q49)', () => {
      const seen: unknown[] = [];
      const model = signal<Model>({ city: 'Boston' });
      const rules = createExpressionRules(model, {
        onError: (error: unknown) => { seen.push(error); return 'handled'; },
        styleProperties: ['color'],
      });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalClass(p.city, '[1, 2]');
          rules.evalStyle(p.city, '"color: red"');
        })
      );

      expect(f.city().metadata(CLASS)?.()).toEqual([]);
      expect(f.city().metadata(STYLE)?.()).toEqual({});
      expect(seen).toHaveLength(0);
    });

    it.each(['evalClass', 'evalStyle'] as const)(
      'should throw a write error out of %s\'s metadata, bypassing onError',
      (registrar) => {
        // As `evalText`'s case below: `metadata` is the primitive, and a
        // write the context refuses leaves the read under a function policy.
        const model = signal<Model>({ city: 'Boston', country: 'US' });
        const rules = createExpressionRules(model, { onError: () => 'handled' });

        const f = buildForm(
          model,
          schema<Model>((p) => {
            rules[registrar](p.city, 'country = "CA"');
          })
        );

        expect(() =>
          registrar === 'evalClass'
            ? f.city().metadata(CLASS)?.()
            : f.city().metadata(STYLE)?.()
        ).toThrow(SignalContextWriteError);
      }
    );

    describe('styleProperties (P10)', () => {

      const style = (
        factory: readonly string[] | undefined,
        registration: readonly string[] | undefined
      ) => {
        const model = signal<Model>({ city: 'Boston' });
        const rules = createExpressionRules(model, { styleProperties: factory });

        const f = buildForm(
          model,
          schema<Model>((p) => {
            rules.evalStyle(p.city, '({ color: "red", width: "1px" })', {
              styleProperties: registration,
            });
          })
        );

        return f.city().metadata(STYLE)?.();
      };

      it('should keep the factory\'s styleProperties when a registration gives none', () => {
        expect(style(['color'], undefined)).toEqual({ color: 'red' });
      });

      it('should let a registration\'s styleProperties replace the factory\'s whole', () => {
        expect(style(['color'], ['width'])).toEqual({ width: '1px' });
      });

      it('should give an empty style map with no styleProperties at either level', () => {
        expect(style(undefined, undefined)).toEqual({});
      });

      const holed: string[] = ['color'];
      holed[2] = 'width';

      it.each([
        ['a string', 'color', /styleProperties must be an array/],
        ['null', null, /styleProperties must be an array/],
        ['a Set', new Set(['color']), /styleProperties must be an array/],
        ['an array holding a number', ['color', 1], /styleProperties\[1\] must be a string/],
        ['an array with a hole', holed, /styleProperties\[1\] must be a string/],
      ])('should reject a factory styleProperties that is %s, when the factory is created', (_label, value, message) => {
        expect(() =>
          createExpressionRules(signal<Model>({ city: 'Boston' }), {
            styleProperties: value as readonly string[],
          })
        ).toThrow(new RegExp('^createExpressionRules: ' + message.source));
      });

      it.each([
        ['null', null, /^evalStyle: styleProperties must be an array/],
        ['an array holding a number', ['color', 1], /^evalStyle: styleProperties\[1\] must be a string/],
      ])('should reject a registration\'s styleProperties that is %s, at registration', (_label, value, message) => {
        const model = signal<Model>({ city: 'Boston' });
        const rules = createExpressionRules(model);

        expect(() =>
          buildForm(
            model,
            schema<Model>((p) => {
              rules.evalStyle(p.city, '({})', { styleProperties: value as readonly string[] });
            })
          )
        ).toThrow(message);
      });
    });
  });

  describe('evalDisabled', () => {

    it('should register disabled uninverted and follow the model', () => {
      // Unlike `evalVisible`, there is no inversion here (S 3.5.1):
      // `/reactive` ships no `disabled`, so nothing has to port, and Angular's
      // polarity is already the one an author expects. A true expression
      // disables.
      const model = signal<Model>({ city: 'Boston', country: 'US', zip: '10001' });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalDisabled(p.zip, 'country !== "US"');
        })
      );

      expect(f.zip().disabled()).toBe(false);

      model.set({ city: 'Boston', country: 'CA', zip: '10001' });

      expect(f.zip().disabled()).toBe(true);
    });

    it('should surface the authored reason through disabledReasons', () => {
      // S 3.5.2's whole point, stated positively before the trap cases below
      // state it negatively: the reason is a **static option**, authored
      // beside the expression and never derived from it.
      const model = signal<Model>({ city: 'Boston', country: 'CA', zip: '10001' });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalDisabled(p.zip, 'country !== "US"', { reason: 'ZIP is US-only' });
        })
      );

      expect(f.zip().disabled()).toBe(true);
      expect(f.zip().disabledReasons().map((r) => r.message)).toEqual(['ZIP is US-only']);
    });

    it('should not disable on a falsy expression even when a reason is authored', () => {
      // **The `on &&` conjunct of the registrar's return, which nothing else
      // here asserts.** The reason is static, so a registrar returning it
      // whenever one was supplied - dropping the conjunct - would disable
      // every field carrying a `reason` unconditionally, for the life of the
      // form, with the authored message. Every other case in this describe
      // registers a reason only alongside a *truthy* expression, so all of
      // them stay green against that.
      const model = signal<Model>({ city: 'Boston', country: 'US', zip: '10001' });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalDisabled(p.zip, 'country !== "US"', { reason: 'ZIP is US-only' });
        })
      );

      expect(f.zip().disabled()).toBe(false);
      expect(f.zip().disabledReasons()).toEqual([]);
    });

    // **The two trap cases, and they assert on `disabledReasons()` rather than
    // on `disabled()`** - which is the only assertion that can tell the trap
    // from a correctly-disabled field. Angular's `when` returns
    // `boolean | string` and a truthy string is *both* "disabled" and "the
    // reason" (1.2.7), so a registrar handing the expression's value straight
    // to `when` produces `disabled() === true` exactly as a correct one does.
    // `disabled()` is true under both arms; the **message** is where the
    // leak shows.
    //
    // `toVisible` is `!!value` (`coercion.ts:27`), so the string `'false'` is
    // truthy: the field really is disabled, and the question is only what the
    // reason says.
    it('should disable on a rule yielding the string false, without it becoming the reason', () => {
      const model = signal<Model>({ city: 'Boston', zip: '10001' });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalDisabled(p.zip, '"false"');
        })
      );

      expect(f.zip().disabled()).toBe(true);

      // No reason was authored, so there is no message - **not** the message
      // `"false"`. This is the assertion a registrar returning `evaluated()`
      // raw would fail while passing the line above.
      expect(f.zip().disabledReasons().map((r) => r.message)).toEqual([undefined]);
    });

    it('should use the authored reason and never the expression value', () => {
      const model = signal<Model>({ city: 'Boston', zip: '10001' });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalDisabled(p.zip, '"false"', { reason: 'ZIP is US-only' });
        })
      );

      expect(f.zip().disabled()).toBe(true);

      const messages = f.zip().disabledReasons().map((r) => r.message);

      expect(messages).toEqual(['ZIP is US-only']);
      expect(messages).not.toContain('false');
    });
  });

  describe('the error policy, through a registered rule', () => {

    // Step 3 proves `applyErrorPolicy` as a function. These arms prove the
    // registrars actually **call** it: `onError` is published surface
    // (S 5), and without them nothing tests that anything reads it.
    const throwingModel = (): WritableSignal<Model> =>
      signal<Model>({
        city: 'Boston',
        boom: () => {
          throw new Error('boom');
        },
      });

    it('should resolve an ordinary error per onError and still render the field', () => {
      const model = throwingModel();
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalText(p.city, 'boom()', { onError: () => 'handled' });
        })
      );

      expect(f.city().metadata(TEXT)?.()).toBe('handled');
    });

    it('should throw a parse error at registration under a function policy too (docs/backlog-retired.md F29)', () => {
      // The README's "whatever the policy": the registrar parses, guards and
      // compiles when it is called, outside the closure the policy wraps, so a
      // function policy, which would otherwise swallow the error, never sees it.
      const model = throwingModel();
      const rules = createExpressionRules(model);
      const s = schema<Model>((p) => {
        rules.evalText(p.city, 'city ===', { onError: () => 'handled' });
      });

      expect(() => buildForm(model, s)).toThrow('Unexpected token (1:8)');
    });

    it('should throw a write error out of the field state, bypassing onError', () => {
      // An assigning expression is illegal on every recompute with every
      // dataset - a bug in the rule's own syntax - so routing it through this
      // module's default of `'undefined'` would render a permanently blank
      // field with nothing in the console (1.2.11). The policy here is an
      // explicit handler, which is the mode a form-builder consumer is most
      // likely to configure and the one a fast path would swallow it under.
      const model = signal<Model>({ city: 'Boston', country: 'US' });
      const rules = createExpressionRules(model, { onError: () => 'handled' });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalVisible(p.city, 'country = "CA"');
        })
      );

      expect(() => f.city().hidden()).toThrow(SignalContextWriteError);
    });

    it('should throw a write error out of the metadata reducer, bypassing onError', () => {
      // **Step 4 covered the bypass through `evalVisible` only**, on the
      // argument that `prepare` is structurally shared - which is an argument
      // that this would pass, not evidence that it does (plan revision 16,
      // S 0.2). `metadata` is a different Angular primitive with its own
      // reducer and its own memoisation, so "the wrapper is shared" is a claim
      // about our code and not about Angular's: nothing here rules out a
      // reducer that catches what a `hidden` derivation lets through.
      //
      // It is also the registrar whose failure renders a *wrong string*
      // rather than hiding a field, which is the harder one for a consumer to
      // notice - so swallowing this throw would produce a permanently blank
      // label with nothing in the console.
      const model = signal<Model>({ city: 'Boston', country: 'US' });
      const rules = createExpressionRules(model, { onError: () => 'handled' });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalText(p.city, 'country = "CA"');
        })
      );

      expect(() => f.city().metadata(TEXT)?.()).toThrow(SignalContextWriteError);
    });

    it('should throw a member write into the model out of the field state, bypassing onError', () => {
      // `eval-signals` 0.3.0 (`docs/backlog-retired.md` C1): a rule may write
      // only into what it created, and `address` is the model's own object. Up
      // to 0.2.x this mutated `model().address` from inside the derivation and
      // the rule went on rendering. It reaches `applyErrorPolicy` as
      // `SignalContextWriteError` - the original, since `eval-core` 0.7.0 no
      // longer rewraps what a walk throws (A5/A6) - which rethrows it under an
      // explicit handler.
      const model = signal<Model>({ city: 'Boston', address: { name: 'Home' } });
      const rules = createExpressionRules(model, { onError: () => 'handled' });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalVisible(p.city, 'address.name = "x"');
        })
      );

      expect(() => f.city().hidden()).toThrow(SignalContextWriteError);

      expect(model().address).toEqual({ name: 'Home' });
    });

    it('should throw a mutating method call on the model out of the field state, bypassing onError', () => {
      // `eval-signals` 0.4.0 (`docs/backlog-retired.md` C4): a built-in method
      // that would write into the model is refused as a member write is, with
      // `kind` `'method'`. Up to 0.3.x `tags.push("x")` pushed into
      // `model().tags` from inside the derivation, and the field stayed visible.
      const model = signal<Model>({ city: 'Boston', tags: ['a'] });
      const rules = createExpressionRules(model, { onError: () => 'handled' });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalVisible(p.city, 'tags.push("x")');
        })
      );

      expect(() => f.city().hidden()).toThrow(SignalContextWriteError);

      expect(model().tags).toEqual(['a']);
    });

    it('should resolve an ordinary error per onError in evalDisabled too', () => {
      // The third registrar's policy path. Without `applyErrorPolicy` in the
      // body the throw would escape `f.zip().disabled()` and take the
      // derivation down; with it, the handler's value is what `toVisible`
      // coerces and the authored reason still applies.
      const model = signal<Model>({
        city: 'Boston',
        zip: '10001',
        boom: () => {
          throw new Error('boom');
        },
      });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalDisabled(p.zip, 'boom()', {
            onError: () => true,
            reason: 'rule failed',
          });
        })
      );

      expect(f.zip().disabled()).toBe(true);
      expect(f.zip().disabledReasons().map((r) => r.message)).toEqual(['rule failed']);
    });

    it('should throw a write error out of disabled, bypassing onError', () => {
      // **The third registrar's bypass, and the reason it is not inherited
      // from the two above is the argument this file already makes twenty
      // lines up** (S 0.2): "the wrapper is shared" is a claim about our code,
      // not about Angular's. `disabled` goes through `addDisabledReasonRule`
      // and its result is reduced into `disabledReasons` rather than read as a
      // boolean, so it is a third wrapper around our `LogicFn` and not
      // `hidden`'s.
      //
      // Under this module's default of `'undefined'` a swallowed write error
      // would leave the field permanently **enabled** with nothing logged,
      // which is the quietest of the three failures: a blank label is visible
      // and a hidden field is visible, an absent disable is not.
      const model = signal<Model>({ city: 'Boston', country: 'US', zip: '10001' });
      const rules = createExpressionRules(model, { onError: () => true });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalDisabled(p.zip, 'country = "CA"');
        })
      );

      expect(() => f.zip().disabled()).toThrow(SignalContextWriteError);
    });

    it('should coerce what the policy answers, so a thrown rule reads as hidden', () => {
      // C4, and it is the only assertion that separates the two nestings
      // S 3.5 chooses between. `!toVisible(applyErrorPolicy(walk, policy))`
      // coerces the policy's `undefined` to `false` and inverts it to `true`;
      // `applyErrorPolicy(() => !toVisible(walk()), policy)` returns
      // `undefined` and the field is **not** hidden. Both satisfy every other
      // error-policy criterion in this step, which is why risk 12's stated
      // mitigation did not gate the thing it named.
      const model = throwingModel();
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalVisible(p.city, 'boom()', { onError: 'undefined' });
        })
      );

      expect(f.city().hidden()).toBe(true);
    });

    describe('a getter that throws, under each policy (eval-core 0.16.0, docs/backlog-retired.md A55)', () => {

      // Up to eval-core 0.15.1 an inherited getter's throw read `undefined`
      // under every policy, so `'throw'` rendered `''` and a function policy
      // never saw it. The default is unchanged. `/reactive`'s
      // `field-schema.spec.ts` holds the same three rows (F31).
      class ThrowingGetter {
        get t(): unknown {
          throw new Error('boom');
        }
      }
      const holdingThrowingGetter = (): WritableSignal<Model> =>
        signal<Model>({ city: 'Boston', user: new ThrowingGetter() });

      it('should render an empty text under the default policy', () => {
        const model = holdingThrowingGetter();
        const rules = createExpressionRules(model);

        const f = buildForm(
          model,
          schema<Model>((p) => {
            rules.evalText(p.city, 'user.t');
          })
        );

        expect(f.city().metadata(TEXT)?.()).toBe('');
      });

      it('should throw the getter\'s error under throw', () => {
        const model = holdingThrowingGetter();
        const rules = createExpressionRules(model);

        const f = buildForm(
          model,
          schema<Model>((p) => {
            rules.evalText(p.city, 'user.t', { onError: 'throw' });
          })
        );

        expect(() => f.city().metadata(TEXT)?.()).toThrow('boom');
      });

      it('should pass the getter\'s error to a function policy', () => {
        const model = holdingThrowingGetter();
        const rules = createExpressionRules(model);

        const f = buildForm(
          model,
          schema<Model>((p) => {
            rules.evalText(p.city, 'user.t', {
              onError: (error: unknown) => `handled:${(error as Error).message}`,
            });
          })
        );

        expect(f.city().metadata(TEXT)?.()).toBe('handled:boom');
      });
    });

    describe('a value that cannot become text, under each policy (docs/backlog-retired.md D16)', () => {

      // `String` throws for it. Up to 0.13.0 the conversion ran after the
      // policy, so the TypeError left the property whatever `onError` was, and
      // change detection with it. `/reactive`'s `field-schema.spec.ts` holds the same rows.
      let write: (value: unknown) => void;

      const read = (
        value: unknown,
        onError?: ExpressionErrorPolicy,
        rule = 'data'
      ): (() => string | undefined) => {
        const model = signal<Model>({ city: 'Boston', data: value });
        write = (next) => model.update((held) => ({ ...held, data: next }));
        const rules = createExpressionRules(model, { onError });
        const f = buildForm(model, schema<Model>((p) => { rules.evalText(p.city, rule); }));

        return () => f.city().metadata(TEXT)?.();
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
  });

  describe('schema reuse', () => {

    it('should evaluate the factory model when one schema value is reused (characterisation)', () => {
      // **A characterisation test: it records a limitation, not a
      // guarantee** (Q9). Angular re-invokes the schema body once per
      // `form()`, so a reused schema mints fresh contexts per form - but the
      // registrars close over the **factory's** model, and the factory is
      // bound to one. Form B therefore renders against form A's data,
      // silently, with no error and a fully functional form.
      //
      // Its job is that a future change to Angular's re-invocation, or to the
      // factory's binding, goes red here instead of quietly changing which
      // data a form reads.
      const modelA = signal<Model>({ city: 'A', country: 'US' });
      const modelB = signal<Model>({ city: 'B', country: 'CA' });
      const rules = createExpressionRules(modelA);

      const s = schema<Model>((p) => {
        rules.evalVisible(p.city, 'country === "US"');
      });

      const fA = buildForm(modelA, s);
      const fB = buildForm(modelB, s);

      // B holds `country: 'CA'` and should be hidden. It is not: it read A.
      expect(fA.city().hidden()).toBe(false);
      expect(fB.city().hidden()).toBe(false);

      modelA.set({ city: 'A', country: 'FR' });

      // And flipping A moves **both** fields.
      expect(fA.city().hidden()).toBe(true);
      expect(fB.city().hidden()).toBe(true);
    });

    it('should give each form its own model when the schema is a function of the rules', () => {
      // The **supported** shape, asserted positively. Without this arm
      // S 3.6's reuse guidance is a paragraph: the characterisation above
      // records what goes wrong and nothing records what to do instead.
      const makeSchema = (rules: ExpressionRules): Schema<Model> =>
        schema<Model>((p) => {
          rules.evalVisible(p.city, 'country === "US"');
        });

      const modelA = signal<Model>({ city: 'A', country: 'US' });
      const modelB = signal<Model>({ city: 'B', country: 'CA' });

      const fA = buildForm(modelA, makeSchema(createExpressionRules(modelA)));
      const fB = buildForm(modelB, makeSchema(createExpressionRules(modelB)));

      expect(fA.city().hidden()).toBe(false);
      expect(fB.city().hidden()).toBe(true);
    });
  });

  describe('option resolution', () => {

    it('should take a per-registration onError over the factory\'s', () => {
      const model = signal<Model>({
        city: 'Boston',
        boom: () => {
          throw new Error('boom');
        },
      });
      const rules = createExpressionRules(model, { onError: () => 'factory' });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalText(p.city, 'boom()', { onError: () => 'registration' });
        })
      );

      expect(f.city().metadata(TEXT)?.()).toBe('registration');
    });

    it('should apply a per-registration caseInsensitive to identifiers and properties alike', () => {
      // `caseInsensitive` has to reach three places - the memo, the rule's
      // context and the walk - and a registration's value reaches all three.
      // Up to 0.3.0 it reached only the walk: the memo and the context were
      // built from the factory's options, so `Country` resolved to nothing
      // while `address.NAME` resolved, one expression obeying two casing
      // rules. This case was the characterisation that pinned it, reading
      // `'undefined/HQ'` (`docs/backlog-retired.md` D3).
      //
      // Both halves are asserted in one read. The property half is what stops
      // this case from passing against a registration whose `eval` reached the
      // memo and nothing else; the identifier half, one whose `eval` reached
      // only the walk.
      const model = signal<Model>({
        city: 'Boston',
        country: 'US',
        address: { name: 'HQ' },
      });
      const rules = createExpressionRules(model);

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalText(p.city, 'Country + "/" + address.NAME', {
            eval: { caseInsensitive: true },
          });
        })
      );

      expect(f.city().metadata(TEXT)?.()).toBe('US/HQ');
    });

    // One factory, two registrations reading one key spelled `Country` over a
    // model holding `country`, under two casing rules. The memo builds a key's
    // computed on its first read, so a memo keyed on the key alone hands the
    // second reader the first one's rule - which is why both read orders are
    // here: whichever registration reads first, the other must not inherit
    // its answer.
    it.each([
      ['caseInsensitive', ['city', 'zip']],
      ['case-sensitive', ['zip', 'city']],
    ] as const)(
      'should resolve one key under each registration\'s own rule, the %s one read first',
      (_first, order) => {
        const model = signal<Model>({ city: 'Boston', country: 'US', zip: '' });
        const rules = createExpressionRules(model);

        const f = buildForm(
          model,
          schema<Model>((p) => {
            rules.evalText(p.city, 'Country', { eval: { caseInsensitive: true } });
            rules.evalText(p.zip, 'Country', { eval: { caseInsensitive: false } });
          })
        );

        const read = {
          city: () => f.city().metadata(TEXT)?.(),
          zip: () => f.zip().metadata(TEXT)?.(),
        };

        expect(Object.fromEntries(order.map((name) => [name, read[name]()])))
          .toEqual({ city: 'US', zip: '' });
      }
    );

    it('should let a registration turn a factory caseInsensitive off', () => {
      // Registration wins per key and `eval` is not deep-merged, so `eval: {}`
      // is a registration *without* `caseInsensitive`. The factory's rule is
      // read first, so a memo keyed on the key alone would answer the second
      // registration with it.
      const model = signal<Model>({ city: 'Boston', country: 'US', zip: '' });
      const rules = createExpressionRules(model, { eval: { caseInsensitive: true } });

      const f = buildForm(
        model,
        schema<Model>((p) => {
          rules.evalText(p.city, 'Country');
          rules.evalText(p.zip, 'Country', { eval: {} });
        })
      );

      expect(f.city().metadata(TEXT)?.()).toBe('US');
      expect(f.zip().metadata(TEXT)?.()).toBe('');
    });
  });

  /**
   * `docs/colon-identifiers/phase-9-plan.md` step 6, criterion 3: the
   * `colonIdentifiers` rule option, at the factory and per registration,
   * resolved like the other keys - registration wins, per key (plan S 3.8).
   * Its own model type, since a colon-joined key is the fixture.
   */
  describe('colonIdentifiers', () => {

    interface ColonModel {
      city: string;
      'Q1:1'?: number;
      x?: number;
    }

    const buildColonForm = (
      model: WritableSignal<ColonModel>,
      s: Schema<ColonModel>
    ): FieldTree<ColonModel> => TestBed.runInInjectionContext(() => form(model, s));

    it('should make a factory\'s rules follow a colon-joined key', () => {
      const model = signal<ColonModel>({ city: 'Boston', 'Q1:1': 1 });
      const rules = createExpressionRules(model, { colonIdentifiers: true });

      const f = buildColonForm(
        model,
        schema<ColonModel>((p) => {
          rules.evalVisible(p.city, 'Q1:1 == 1');
        })
      );

      expect(f.city().hidden()).toBe(false);

      model.set({ city: 'Boston', 'Q1:1': 2 });

      expect(f.city().hidden()).toBe(true);
    });

    // The registration's `false` is a value, not an absence, so it wins over
    // the factory's `true` - and the rule parses as JavaScript does, a label,
    // which the guard refuses.
    it('should let a registration turn a factory\'s colonIdentifiers off for that rule', () => {
      const model = signal<ColonModel>({ city: 'Boston', 'Q1:1': 1 });
      const rules = createExpressionRules(model, { colonIdentifiers: true });

      expect(() =>
        buildColonForm(
          model,
          schema<ColonModel>((p) => {
            rules.evalVisible(p.city, 'Q1:1 == 1', { colonIdentifiers: false });
          })
        )
      ).toThrow(/statement labeled 'Q1'/);
    });

    // Per key: a registration that supplies only `onError` keeps the
    // factory's `colonIdentifiers`, as it keeps the factory's `eval`.
    it('should keep a factory\'s colonIdentifiers under a registration supplying another key', () => {
      const model = signal<ColonModel>({ city: 'Boston', 'Q1:1': 1 });
      const rules = createExpressionRules(model, { colonIdentifiers: true });

      const f = buildColonForm(
        model,
        schema<ColonModel>((p) => {
          rules.evalText(p.city, 'Q1:1 + 1', { onError: () => 'error' });
        })
      );

      expect(f.city().metadata(TEXT)?.()).toBe('2');
    });

    it('should let a registration turn colonIdentifiers on when the factory has not', () => {
      const model = signal<ColonModel>({ city: 'Boston', 'Q1:1': 1 });
      const rules = createExpressionRules(model);

      const f = buildColonForm(
        model,
        schema<ColonModel>((p) => {
          rules.evalVisible(p.city, 'Q1:1 == 1', { colonIdentifiers: true });
        })
      );

      expect(f.city().hidden()).toBe(false);
    });

    // With neither, a colon-joined name outside a statement's start is
    // JavaScript's syntax error, at its colon, thrown at registration - which
    // is `form()`, where the schema body runs.
    it('should throw a SyntaxError at registration with neither', () => {
      const model = signal<ColonModel>({ city: 'Boston', 'Q1:1': 1, x: 1 });
      const rules = createExpressionRules(model);
      const s = schema<ColonModel>((p) => {
        rules.evalVisible(p.city, 'x + Q1:1 > 0');
      });

      expect(() => buildColonForm(model, s)).toThrow(SyntaxError);
      expect(() => buildColonForm(model, s)).toThrow('Unexpected token (1:6)');
    });
  });

  describe('the rule context (docs/backlog-retired.md D5)', () => {

    interface Probe {
      city: string;
      country: string;
    }

    // The context a registrar builds, taken where it is built: the factory's
    // one model source is spied on its defining module, and that source's
    // `createRuleContext` before the schema body registers the rule. The
    // rule's walk is spied too, on `evaluateRule`'s module, and runs against
    // that same context. `model-source.spec.ts` asserts the same of the
    // source; this is what says the registrar uses that context and no other.
    // Up to `eval-core` 0.12.1 the rule reached the context itself, as
    // `keep(this)`. `eval-core` 0.13.0 refuses `this` outside a member
    // access, so no expression can.
    it.each([false, true])(
      'should give a registered rule a context whose only lookup is the memo resolver (caseInsensitive %s)',
      (caseInsensitive) => {
        const built = jest.spyOn(modelSource, 'createModelSource');
        const walked = jest.spyOn(ruleWalk, 'evaluateRule');
        let minted: jest.SpyInstance | undefined;

        try {
          const model = signal<Probe>({ city: 'Boston', country: 'US' });
          const rules = createExpressionRules(model, { eval: { caseInsensitive } });

          expect(built).toHaveBeenCalledTimes(1);

          minted = jest.spyOn(built.mock.results[0].value, 'createRuleContext');
          const key = caseInsensitive ? 'COUNTRY' : 'country';

          const f = TestBed.runInInjectionContext(() =>
            form(
              model,
              schema<Probe>((p) => {
                rules.evalVisible(p.city, `${key} === "US"`);
              })
            )
          );

          expect(f.city().hidden()).toBe(false);
          expect(minted).toHaveBeenCalledTimes(1);

          const context = minted.mock.results[0].value as EvalContext;

          expect(walked).toHaveBeenCalled();
          for (const [, walkedContext] of walked.mock.calls) {
            expect(walkedContext).toBe(context);
          }

          expect(context.lookups.map((lookup) => lookup(key, context, context.options)))
            .toEqual(['US']);
        } finally {
          minted?.mockRestore();
          walked.mockRestore();
          built.mockRestore();
        }
      }
    );
  });
});
