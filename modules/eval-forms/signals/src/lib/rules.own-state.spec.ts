import { WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FieldTree, SchemaPathTree, apply, applyEach, applyWhen, form, required, schema } from '@angular/forms/signals';
import type { ExpressionErrorPolicy } from '@zvenigora/ng-eval-forms';
import { CLASS, STYLE } from './class-style-keys';
import { ExpressionRuleOptions, createExpressionRules } from './rules';
import { TEMPLATE, TEXT } from './text-key';

/**
 * A rule that changes its field's state and names a state that depends on it
 * (`docs/forms/phase-7-plan.md` step 4, D4 with R5 and R6). Angular would find a
 * cycle, for `touched` and `dirty` only once a field is marked.
 */

interface Model {
  email: string;
  city: string;
  address: { street: string; zip: string };
  items: { name: string }[];
  [key: string]: unknown;
}

type Paths = SchemaPathTree<Model>;
type Fields = FieldTree<Model>;
type Registrar = 'evalVisible' | 'evalDisabled';

const STATES = ['touched', 'dirty', 'valid', 'invalid', 'pending'] as const;
const REGISTRARS: Registrar[] = ['evalVisible', 'evalDisabled'];

const POLICIES: (ExpressionErrorPolicy | undefined)[] = [undefined, 'undefined', 'throw', () => true];

const refused = (caller: string, key: string): string =>
  `${caller}: '${key}' names a state that depends on this rule: that of the rule's own field, of a ` +
  'field that holds it or, for a rule on the whole form, of any field.';

describe('createExpressionRules - a state that depends on the rule (Phase 7 step 4)', () => {

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  const start = (more: Record<string, unknown> = {}): WritableSignal<Model> =>
    signal<Model>({
      email: '', city: '', address: { street: '', zip: '' }, items: [{ name: 'a' }, { name: 'b' }], ...more,
    });

  const build = (model: WritableSignal<Model>, body: (p: Paths) => void): Fields =>
    TestBed.runInInjectionContext(() => form(model, schema<Model>(body)));

  /** What a registrar's rule gives, read off the field it is on. */
  const answer = (registrar: Registrar, field: () => { hidden: () => boolean; disabled: () => boolean }): boolean =>
    registrar === 'evalVisible' ? !field().hidden() : field().disabled();

  const cells = REGISTRARS.flatMap((registrar) => STATES.map((state) => [registrar, state] as const));

  describe('at registration', () => {

    it.each(cells)('should refuse %s its own field\'s %s, under each policy', (registrar, state) => {
      for (const onError of POLICIES) {
        const model = start();

        expect(() => build(model, (p) =>
          createExpressionRules(model, { root: p, onError })[registrar](p.email, `email$${state}`)))
          .toThrow(refused(registrar, `email$${state}`));
      }
    });

    it.each(cells)('should refuse %s on the whole form any field\'s %s, under each policy', (registrar, state) => {
      for (const onError of POLICIES) {
        for (const field of ['email', 'address', 'nope']) {
          const model = start();

          expect(() => build(model, (p) =>
            createExpressionRules(model, { root: p, onError })[registrar](p, `${field}$${state}`)))
            .toThrow(refused(registrar, `${field}$${state}`));
        }
      }
    });

    it.each(REGISTRARS)('should refuse %s a name in a branch the rule does not take', (registrar) => {
      const model = start();

      expect(() => build(model, (p) =>
        createExpressionRules(model, { root: p })[registrar](p.email, 'false && email$valid')))
        .toThrow(refused(registrar, 'email$valid'));
    });

    it.each(REGISTRARS)('should refuse %s a rule on a group the group\'s state', (registrar) => {
      const model = start();

      expect(() => build(model, (p) =>
        createExpressionRules(model, { root: p })[registrar](p.address, 'address$dirty')))
        .toThrow(refused(registrar, 'address$dirty'));
    });

    it('should refuse a rule on a field that the model does not have yet', () => {
      const model = start();

      expect(() => build(model, (p) =>
        createExpressionRules(model, { root: p }).evalVisible(p['late'] as never, 'late$valid')))
        .toThrow(refused('evalVisible', 'late$valid'));
    });

    it('should ask for the root first', () => {
      const model = start();

      expect(() => build(model, (p) => createExpressionRules(model).evalVisible(p.email, 'email$valid')))
        .toThrow('evalVisible: \'email$valid\' names the state of a field, and reading one needs the root option');
    });
  });

  describe('when the rule first runs', () => {

    it.each(cells)('should refuse %s the %s of the group that holds the field, under each policy', (registrar, state) => {
      for (const onError of POLICIES) {
        const model = start();
        const f = build(model, (p) =>
          createExpressionRules(model, { root: p, onError })[registrar](p.address.street, `address$${state}`));
        const message = refused(registrar, `address$${state}`);

        expect(() => answer(registrar, f.address.street)).toThrow(message);
        expect(() => f().valid()).toThrow(message);
      }
    });

    it.each(cells)('should refuse %s under applyEach the %s of the array, under each policy', (registrar, state) => {
      for (const onError of POLICIES) {
        const model = start();
        const f = build(model, (p) => {
          const rules = createExpressionRules(model, { root: p, onError });
          applyEach(p.items, (item) => rules[registrar](item.name, `items$${state}`));
        });
        const message = refused(registrar, `items$${state}`);

        expect(() => answer(registrar, f.items[1].name)).toThrow(message);
        expect(() => f().valid()).toThrow(message);
      }
    });

    it.each(REGISTRARS)('should refuse %s whichever branch the rule takes (R6)', (registrar) => {
      const model = start({ city: 'Oslo' });
      const f = build(model, (p) =>
        createExpressionRules(model, { root: p })[registrar](p.address.street, 'city || !address$valid'));

      expect(() => answer(registrar, f.address.street)).toThrow(refused(registrar, 'address$valid'));
    });

    it.each(REGISTRARS)('should refuse %s through the path of a schema applied to the whole form', (registrar) => {
      const model = start();
      const f = build(model, (p) => {
        applyWhen(p, () => true, (q) => createExpressionRules(model, { root: p })[registrar](q.email, 'email$valid'));
      });
      const whole = build(model, (p) => {
        applyWhen(p, () => true, (q) => createExpressionRules(model, { root: p })[registrar](q, 'email$valid'));
      });

      expect(() => answer(registrar, f.email)).toThrow(refused(registrar, 'email$valid'));
      expect(() => answer(registrar, whole)).toThrow(refused(registrar, 'email$valid'));
    });

    it('should refuse a name that the model held when the rule registered, once it does not', () => {
      const model = start({ email$valid: false });
      const f = build(model, (p) => createExpressionRules(model, { root: p }).evalVisible(p.email, '!email$valid'));

      expect(f.email().hidden()).toBe(false);

      model.set(start()());

      expect(() => f.email().hidden()).toThrow(refused('evalVisible', 'email$valid'));
    });
  });

  describe('when the name is read', () => {

    it.each(REGISTRARS)('should refuse %s a computed name, in the branch that reads it, under each policy', (registrar) => {
      for (const onError of POLICIES) {
        const model = start({ city: 'Oslo' });
        const f = build(model, (p) => {
          const rules = createExpressionRules(model, { root: p, onError });
          rules[registrar](p.email, 'city || this["email$" + "valid"]');
          rules[registrar](p.address.street, 'city || this.address$valid');
        });

        expect([answer(registrar, f.email), answer(registrar, f.address.street)]).toEqual([true, true]);

        model.update((value) => ({ ...value, city: '' }));

        expect(() => answer(registrar, f.email)).toThrow(refused(registrar, 'email$valid'));
        expect(() => answer(registrar, f.address.street)).toThrow(refused(registrar, 'address$valid'));
      }
    });

    it('should refuse a rule on the whole form, though the model lacks the field', () => {
      const model = start();
      const f = build(model, (p) => createExpressionRules(model, { root: p }).evalVisible(p, 'this.nope$valid'));

      expect(() => f().hidden()).toThrow(refused('evalVisible', 'nope$valid'));
    });

    it('should answer a function that the rule handed out, once the rule has run', () => {
      let kept: (() => unknown) | undefined;
      const model = start({ keep: (read: () => unknown) => { kept = read; return true; } });
      const f = build(model, (p) => {
        required(p.email);
        createExpressionRules(model, { root: p }).evalVisible(p.email, 'keep(() => this["email$" + "valid"])');
      });

      expect(f.email().hidden()).toBe(false);
      expect(kept?.()).toBe(false);
    });

    it('should ask which field the run under way is for, after a run for another inside it', () => {
      // One schema on two groups: its rule registers once and runs for each.
      let nested = false;
      const model = signal<Record<string, { a: string } | (() => boolean)>>({
        one: { a: '' },
        two: { a: '' },
        other: () => {
          if (nested) {
            return false;
          }
          nested = true;
          f['two'].a().hidden();
          nested = false;
          return true;
        },
      });
      const f = TestBed.runInInjectionContext(() => form(model as never, schema((p: Record<string, never>) => {
        const rules = createExpressionRules(model, { root: p as never });
        const shared = schema<{ a: string }>((group) => {
          rules.evalVisible(group.a, 'other() && this["one$" + "valid"]');
        });
        apply(p['one'], shared as never);
        apply(p['two'], shared as never);
      }) as never)) as unknown as Record<string, { a: () => { hidden: () => boolean } }>;

      expect(() => f['one'].a().hidden()).toThrow(refused('evalVisible', 'one$valid'));
      expect(f['two'].a().hidden()).toBe(true);
    });
  });

  describe('what is not refused', () => {

    it.each(REGISTRARS)('should let %s read another field\'s state, a group\'s among them', (registrar) => {
      const model = start();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        rules[registrar](p.city, 'email$touched');
        rules[registrar](p.email, 'address$dirty');
        rules[registrar](p.address, 'items$touched');
        applyEach(p.items, (item) => rules[registrar](item.name, 'address$dirty'));
      });
      const read = () =>
        [f.city, f.email, f.address, f.items[1].name].map((field) => answer(registrar, field as never));

      expect(read()).toEqual([false, false, false, false]);

      f.items().markAsTouched();

      expect(read()).toEqual([false, false, true, false]);
      expect(typeof f().valid()).toBe('boolean');
    });

    it('should let a visible and a disabled rule follow another field\'s state', () => {
      const model = start();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        rules.evalVisible(p.city, 'email$touched');
        rules.evalDisabled(p.address, 'email$touched');
      });

      f.email().markAsTouched();

      expect([f.city().hidden(), f.address().disabled(), f().valid()]).toEqual([false, true, true]);
    });

    it('should let evalText, evalClass, evalStyle and evalTemplate read their own field\'s state, a holder\'s and any on the whole form', () => {
      const model = start();
      const f = build(model, (p) => {
        const options: ExpressionRuleOptions = { root: p, styleProperties: ['color'] };
        const rules = createExpressionRules(model, options);
        for (const [path, name] of [[p.email, 'email'], [p.address.street, 'address'], [p, 'email']] as const) {
          rules.evalText(path as never, `${name}$valid`);
          rules.evalClass(path as never, `({ ok: ${name}$valid })`);
          rules.evalStyle(path as never, `({ color: ${name}$valid ? "green" : "red" })`);
          rules.evalTemplate(path as never, `{{ ${name}$valid }}`);
        }
      });

      for (const field of [f.email(), f.address.street(), f()]) {
        expect([
          field.metadata(TEXT)?.(), field.metadata(CLASS)?.(), field.metadata(STYLE)?.(), field.metadata(TEMPLATE)?.(),
        ]).toEqual(['true', ['ok'], { color: 'green' }, 'true']);
      }
    });

    it('should let a rule bind the name itself, and read a key of the whole name', () => {
      const model = start({ email$valid: 'mine' });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        rules.evalVisible(p.email, 'email$valid === "mine"');
        rules.evalDisabled(p.city, '[1].map(city$valid => city$valid)[0] === 1');
      });

      expect([f.email().hidden(), f.city().disabled()]).toEqual([false, true]);
    });

    it('should not refuse two rules that read each other\'s state, which Angular finds', () => {
      const model = start();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        rules.evalVisible(p.email, '!city$valid');
        rules.evalVisible(p.city, '!email$valid');
      });

      expect(() => f().valid()).toThrow(/cycle/i);
    });

    it('should show such a cycle in the form\'s valid(), or hide it in a rule\'s onError, by what is read first', () => {
      const make = (onError?: ExpressionErrorPolicy): Fields => {
        const model = start();
        return build(model, (p) => {
          const rules = createExpressionRules(model, { root: p, onError });
          rules.evalVisible(p.email, '!city$valid');
          rules.evalVisible(p.city, '!email$valid');
        });
      };

      for (const onError of POLICIES) {
        const f = make(onError);

        expect(() => f().valid()).toThrow(/cycle/i);
      }

      const handler = jest.fn(() => true);

      for (const onError of [undefined, 'undefined', handler] as const) {
        const f = make(onError);

        expect([f.email().valid(), f().valid()]).toEqual([true, true]);
      }

      expect(handler).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/cycle/i) }));
      expect(() => make('throw').email().valid()).toThrow(/cycle/i);
    });

    it('should not refuse a state reached through a function that another rule hands out', () => {
      let kept: (() => unknown) | undefined;
      let read: unknown;
      const model = start({
        keep: (hand: () => unknown) => { kept = hand; return ''; },
        use: () => { try { read = kept?.(); } catch (error) { read = error; } return true; },
      });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        rules.evalText(p.city, 'keep(() => email$touched)');
        rules.evalVisible(p.email, 'use()');
      });

      f.city().metadata(TEXT)?.();
      f.email().hidden();

      expect(read).toBe(false);
    });
  });

  describe('under caseInsensitive (R7)', () => {

    const insensitive = { eval: { caseInsensitive: true } };

    it.each(REGISTRARS)('should refuse %s its own field\'s state in another case, and under it only', (registrar) => {
      const model = start();

      expect(() => build(model, (p) =>
        createExpressionRules(model, { ...insensitive, root: p })[registrar](p.email, 'EMAIL$Valid')))
        .toThrow(refused(registrar, 'EMAIL$Valid'));
      expect(answer(registrar, build(model, (p) =>
        createExpressionRules(model, { root: p })[registrar](p.email, 'EMAIL$Valid')).email)).toBe(false);
    });

    it('should refuse a holder\'s state in another case, when the rule runs and when the name is read', () => {
      const model = start();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { ...insensitive, root: p });
        rules.evalVisible(p.address.street, 'ADDRESS$valid');
        rules.evalVisible(p.address.zip, 'this.Address$VALID');
      });

      expect(() => f.address.street().hidden()).toThrow(refused('evalVisible', 'ADDRESS$valid'));
      expect(() => f.address.zip().hidden()).toThrow(refused('evalVisible', 'Address$VALID'));
    });

    it('should read another field that is spelled so exactly', () => {
      const model = start({ EMAIL: '' });
      const f = build(model, (p) =>
        createExpressionRules(model, { ...insensitive, root: p }).evalVisible(p.email, 'EMAIL$valid'));

      expect(f.email().hidden()).toBe(false);
    });
  });
});
