import { WritableSignal, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  FieldTree,
  SchemaPath,
  SchemaPathTree,
  apply,
  applyEach,
  applyWhen,
  disabled,
  form,
  hidden,
  readonly,
  required,
  schema,
  validateAsync,
} from '@angular/forms/signals';
import type { ExpressionErrorPolicy } from '@zvenigora/ng-eval-forms';
import { SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import { ExpressionRuleOptions, ExpressionRules, createExpressionRules } from './rules';
import { TEMPLATE, TEXT } from './text-key';

/**
 * A field's state in a rule, `email$touched` and the other four
 * (`docs/forms/phase-7-plan.md` step 3), read through a real `form()`.
 *
 * A state is read through `evalText` where a case has to tell `false` from
 * absent: `toText` gives `'false'` for the first and `''` for the second.
 */

/** A field by name, for the names a case makes up. Each is a string field unless a case says. */
type Model = Record<string, unknown>;
type Fields = Record<string, () => FieldState>;
type FieldState = ReturnType<FieldTree<string>>;

const STATES = ['touched', 'dirty', 'valid', 'invalid', 'pending'] as const;

const POLICIES: [string, ExpressionErrorPolicy | undefined][] = [
  ['the default', undefined],
  ['\'undefined\'', 'undefined'],
  ['\'throw\'', 'throw'],
];

describe('createExpressionRules - a field\'s state (Phase 7 step 3)', () => {

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  type Paths = SchemaPathTree<Record<string, string>>;

  const build = (model: WritableSignal<Model>, body: (p: Paths) => void): Fields =>
    TestBed.runInInjectionContext(() =>
      form(model as WritableSignal<Record<string, string>>, schema<Record<string, string>>(body))
    ) as unknown as Fields;

  const text = (fields: Fields, name: string): string | undefined =>
    fields[name]().metadata(TEXT)?.();

  /** One rule, on `x`, by a factory made inside the schema with `root: p`. */
  const withRoot = (
    model: WritableSignal<Model>,
    rule: string,
    options: ExpressionRuleOptions = {}
  ): Fields =>
    build(model, (p) => {
      createExpressionRules(model, { ...options, root: p }).evalText(p['x'], rule);
    });

  describe('the five states, in each row of the plan\'s M5', () => {

    /** The states that are on, in the order of `STATES`. */
    const readAll = (fields: Fields): string[] =>
      STATES.filter((state) => {
        const answer = text(fields, state);
        expect(['true', 'false']).toContain(answer);
        return answer === 'true';
      });

    interface Case {
      email: () => FieldState;
      off: (on: boolean) => void;
    }

    type Act = (field: Case) => void;

    const touch: Act = ({ email }) => email().markAsTouched();
    const soil: Act = ({ email }) => email().markAsDirty();
    const disable: Act = ({ off }) => off(true);
    const enable: Act = ({ off }) => off(false);

    // `/reactive`'s list, `field-schema.state.spec.ts`'s, so that a difference
    // between the two entry points shows as a row. One does: a touch made while
    // the field is disabled is dropped here, and kept there. Two rows of that
    // list are not here: Signal Forms has no `setErrors`, and the async rows
    // follow.
    const rows: [string, Act[], string[]][] = [
      ['at first', [], ['invalid']],
      ['touched', [touch], ['touched', 'invalid']],
      ['touched and dirty', [touch, soil], ['touched', 'dirty', 'invalid']],
      ['disabled after both', [touch, soil, disable], ['valid']],
      ['enabled again', [touch, soil, disable, enable], ['touched', 'dirty', 'invalid']],
      ['written with a valid value', [touch, soil, ({ email }) => email().value.set('x')], ['touched', 'dirty', 'valid']],
      ['reset', [touch, soil, ({ email }) => email().reset('')], ['invalid']],
      ['marked while disabled', [disable, touch, soil], ['valid']],
      ['marked while disabled, then enabled', [disable, touch, soil, enable], ['dirty', 'invalid']],
    ];

    const start = (): [Fields, Case] => {
      const model = signal<Model>({
        email: '', off: false, touched: '', dirty: '', valid: '', invalid: '', pending: '',
      });
      const fields = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        required(p['email']);
        disabled(p['email'], ({ valueOf }) => !!valueOf(p['off']));
        STATES.forEach((state) => rules.evalText(p[state], `email$${state}`));
      });

      return [
        fields,
        { email: fields['email'], off: (on) => model.update((value) => ({ ...value, off: on })) },
      ];
    };

    it.each(rows)('%s, followed from the start', (_, acts, expected) => {
      const [fields, field] = start();

      readAll(fields);
      for (const act of acts) {
        act(field);
        readAll(fields);
      }

      expect(readAll(fields)).toEqual(expected);
    });

    it.each(rows)('%s, first read then', (_, acts, expected) => {
      const [fields, field] = start();

      for (const act of acts) {
        act(field);
      }

      expect(readAll(fields)).toEqual(expected);
    });

    it.each([
      ['hidden', (p: Paths) => hidden(p['email'], { when: ({ valueOf }) => !!valueOf(p['off']) })],
      ['disabled', (p: Paths) => disabled(p['email'], { when: ({ valueOf }) => !!valueOf(p['off']) })],
      ['read-only', (p: Paths) => readonly(p['email'], { when: ({ valueOf }) => !!valueOf(p['off']) })],
    ])('should read a field that is %s as not touched, not dirty and valid', (_, rule) => {
      const model = signal<Model>({ email: '', off: false, x: '' });
      const fields = build(model, (p) => {
        required(p['email']);
        rule(p);
        createExpressionRules(model, { root: p })
          .evalText(p['x'], '"" + email$touched + "," + email$dirty + "," + email$valid');
      });
      fields['email']().markAsTouched();
      fields['email']().markAsDirty();

      expect(text(fields, 'x')).toBe('true,true,false');

      model.update((value) => ({ ...value, off: true }));

      expect(text(fields, 'x')).toBe('false,false,true');
    });

    it('should follow an async validator that waits, and once it has settled', () => {
      const model = signal<Model>({
        email: 'a', touched: '', dirty: '', valid: '', invalid: '', pending: '',
      });
      const status = signal<'loading' | 'resolved'>('loading');

      const fields = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        STATES.forEach((state) => rules.evalText(p[state], `email$${state}`));

        // A resource by hand, so that the case says when it settles.
        validateAsync(p['email'], {
          params: ({ value }) => value(),
          factory: () => ({
            status,
            value: computed(() => (status() === 'resolved' ? 'ok' : undefined)),
            error: signal(undefined),
            isLoading: computed(() => status() === 'loading'),
            hasValue: () => status() === 'resolved',
            snapshot: undefined,
          }) as never,
          onSuccess: () => undefined,
          onError: () => undefined,
        });
      });

      expect(readAll(fields)).toEqual(['pending']);

      status.set('resolved');

      expect(readAll(fields)).toEqual(['valid']);
    });
  });

  describe('each registrar', () => {

    it('should read a state in evalVisible, evalText, evalClass, evalStyle, evalDisabled and evalTemplate', async () => {
      const { CLASS, STYLE } = await import('./class-style-keys');
      const model = signal<Model>({ email: '', x: '' });
      const fields = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p, styleProperties: ['color'] });
        required(p['email']);
        rules.evalVisible(p['x'], 'email$touched && email$invalid');
        rules.evalText(p['x'], 'email$touched ? "Required" : ""');
        rules.evalClass(p['x'], '({ error: email$touched && email$invalid })');
        rules.evalStyle(p['x'], '({ color: email$touched ? "red" : "gray" })');
        rules.evalDisabled(p['x'], '!email$touched');
        rules.evalTemplate(p['x'], '{{#if email$touched }}Required{{/if}}');
      });
      const x = fields['x'];
      const read = () => [
        x().hidden(), x().metadata(TEXT)?.(), x().metadata(CLASS)?.(), x().metadata(STYLE)?.(),
        x().disabled(), x().metadata(TEMPLATE)?.(),
      ];

      expect(read()).toEqual([true, '', [], { color: 'gray' }, true, '']);

      fields['email']().markAsTouched();

      expect(read()).toEqual([false, 'Required', ['error'], { color: 'red' }, false, 'Required']);
    });

    it('should follow a state read by a computed name', () => {
      const fields = withRoot(signal<Model>({ email: '', x: '' }), 'this["email$" + "touched"]');

      expect(text(fields, 'x')).toBe('false');

      fields['email']().markAsTouched();

      expect(text(fields, 'x')).toBe('true');
    });

    it('should answer a function a rule handed out, after the rule has run', () => {
      let escaped: (() => unknown) | undefined;
      const model = signal<Model>({
        email: 'held', x: '', keep: (read: () => unknown) => { escaped = read; },
      });
      const fields = withRoot(model, 'keep(() => email + " " + email$touched)');

      text(fields, 'x');

      expect(escaped?.()).toBe('held false');

      fields['email']().markAsTouched();

      expect(escaped?.()).toBe('held true');
    });

    it('should answer such a function called first inside a deeper rule, there and afterwards', () => {
      let kept: (() => unknown) | undefined;
      const model = signal({
        email: '', x: '', g: { h: { i: '' } },
        keep: (read: () => unknown) => { kept = read; return ''; },
        use: () => kept?.(),
      });
      const f = TestBed.runInInjectionContext(() => form(model, (p) => {
        const rules = createExpressionRules(model, { root: p, onError: 'throw' });
        rules.evalText(p.x, 'keep(() => email$touched)');
        rules.evalText(p.g.h.i, 'use()');
      }));

      f.x().metadata(TEXT)?.();

      expect(f.g.h.i().metadata(TEXT)?.()).toBe('false');
      expect(kept?.()).toBe(false);

      f.email().markAsTouched();

      expect(f.g.h.i().metadata(TEXT)?.()).toBe('true');
      expect(kept?.()).toBe(true);
    });

    it('should refuse a write to a state under the default policy, as a write to any key', () => {
      const fields = withRoot(signal<Model>({ email: '', x: '' }), 'email$touched = true');

      expect(() => text(fields, 'x')).toThrow(SignalContextWriteError);
      expect(fields['email']().touched()).toBe(false);
    });

    it('should not run a computed over a rule on b$touched for a value written, and run it for a touch', () => {
      const model = signal<Model>({ b: '1', x: '' });
      const fields = withRoot(model, 'b$touched');
      let runs = 0;
      const over = computed(() => { runs++; return text(fields, 'x'); });

      expect(over()).toBe('false');
      expect(runs).toBe(1);

      model.update((value) => ({ ...value, b: '2' }));

      expect(over()).toBe('false');
      expect(runs).toBe(1);

      fields['b']().markAsTouched();

      expect(over()).toBe('true');
      expect(runs).toBe(2);
    });

    // What tells the root path from another reads the whole model, and what
    // tells whether the model has the field reads the field's value.
    it.each(['other', 'b'])('should not walk a rule on b$touched again for a write to %s', (key) => {
      let walks = 0;
      const model = signal<Model>({ b: '', other: '', x: '', walk: () => { walks++; return ''; } });
      const fields = withRoot(model, 'walk() + b$touched');

      expect(text(fields, 'x')).toBe('false');
      expect(walks).toBe(1);

      model.update((value) => ({ ...value, [key]: 'written' }));

      expect(text(fields, 'x')).toBe('false');
      expect(walks).toBe(1);
    });
  });

  describe('root (D9, R10)', () => {

    const twoFields = (): WritableSignal<Model> => signal<Model>({ email: '', city: '', x: '' });

    it('should be taken from a registration of a factory made outside the schema', () => {
      const model = twoFields();
      const rules = createExpressionRules(model);
      const fields = build(model, (p) => rules.evalText(p['x'], 'email$touched', { root: p }));

      expect(text(fields, 'x')).toBe('false');
    });

    it('should be the registration\'s where the factory has one too', () => {
      const model = twoFields();
      const fields = build(model, (p) => {
        // The factory's is wrong, so a rule that used it would throw.
        createExpressionRules(model, { root: p['city'] as unknown as SchemaPath<object> })
          .evalText(p['x'], 'email$touched', { root: p });
      });

      expect(text(fields, 'x')).toBe('false');
    });

    it('should serve one factory under two forms, each rule reading its own form', () => {
      const model = twoFields();
      const rules = createExpressionRules(model);
      const one = schema<Record<string, string>>((p) => {
        rules.evalText(p['x'], 'email$touched', { root: p });
      });
      const make = (): Fields => TestBed.runInInjectionContext(() =>
        form(model as WritableSignal<Record<string, string>>, one)) as unknown as Fields;
      const [a, b] = [make(), make()];

      a['email']().markAsTouched();

      expect([text(a, 'x'), text(b, 'x')]).toEqual(['true', 'false']);
    });

    interface Nested {
      city: string;
      address: { street: string; city: string };
      items: { name: string }[];
    }

    const nested = (): WritableSignal<Nested> =>
      signal<Nested>({ city: '', address: { street: '', city: '' }, items: [{ name: 'a' }, { name: 'b' }] });

    const buildNested = (
      model: WritableSignal<Nested>,
      body: (p: SchemaPathTree<Nested>) => void
    ): FieldTree<Nested> => TestBed.runInInjectionContext(() => form(model, schema<Nested>(body)));

    it('should be the outer path in a rule of a nested schema, and read the outer field', () => {
      const model = nested();
      const f = buildNested(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        apply(p.address, (address) => rules.evalText(address.street, 'city$touched'));
      });

      f.city().markAsTouched();

      // `address.city` is untouched, and is not what the name reads.
      expect(f.address.street().metadata(TEXT)?.()).toBe('true');
    });

    it('should be as good from a schema applied to the whole form', () => {
      const model = nested();
      const f = buildNested(model, (p) => {
        applyWhen(p, () => true, (q) =>
          createExpressionRules(model, { root: q }).evalText(q.address.street, 'city$touched'));
      });

      expect(f.address.street().metadata(TEXT)?.()).toBe('false');
    });

    it('should be the outer path in a rule under applyEach, for each item', () => {
      const model = nested();
      const f = buildNested(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        applyEach(p.items, (item) => rules.evalText(item.name, 'city$touched'));
      });
      const read = () => [0, 1].map((index) => f.items[index].name().metadata(TEXT)?.());

      expect(read()).toEqual(['false', 'false']);

      f.city().markAsTouched();

      expect(read()).toEqual(['true', 'true']);
    });

    it('should read the state of a group and of an array, for the whole of it', () => {
      const model = nested();
      const f = buildNested(model, (p) => {
        createExpressionRules(model, { root: p }).evalText(p.city, '"" + address$touched + items$dirty');
      });

      expect(f.city().metadata(TEXT)?.()).toBe('falsefalse');

      f.address.street().markAsTouched();
      f.items[1].name().markAsDirty();

      expect(f.city().metadata(TEXT)?.()).toBe('truetrue');
    });

    describe('a path that does not stand for the whole form', () => {

      type Read = (onError: ExpressionErrorPolicy | undefined) => unknown;

      const wrong: [string, Read][] = [
        ['a nested schema\'s', (onError) => {
          const model = nested();
          const f = buildNested(model, (p) => {
            apply(p.address, (address) =>
              createExpressionRules(model, { root: address, onError }).evalText(address.street, 'city$touched'));
          });
          return f.address.street().metadata(TEXT)?.();
        }],
        ['a group\'s', (onError) => {
          const model = nested();
          const f = buildNested(model, (p) =>
            createExpressionRules(model, { root: p.address, onError }).evalText(p.address.street, 'city$touched'));
          return f.address.street().metadata(TEXT)?.();
        }],
        ['another form\'s, over the same model', (onError) => {
          const model = nested();
          let other: SchemaPath<object> | undefined;
          buildNested(model, (p) => { other = p; });
          const f = buildNested(model, (p) =>
            createExpressionRules(model, { root: other, onError }).evalText(p.address.street, 'city$touched'));
          return f.address.street().metadata(TEXT)?.();
        }],
        ['the form\'s own, with a factory over another model', (onError) => {
          const model = nested();
          const f = buildNested(model, (p) =>
            createExpressionRules(nested(), { root: p, onError }).evalText(p.address.street, 'city$touched'));
          return f.address.street().metadata(TEXT)?.();
        }],
        ['an object that is no path', (onError) => {
          const model = nested();
          const f = buildNested(model, (p) =>
            createExpressionRules(model, { root: {} as SchemaPath<object>, onError }).evalText(p.address.street, 'city$touched'));
          return f.address.street().metadata(TEXT)?.();
        }],
      ];

      it.each(wrong.flatMap(([name, read]) => POLICIES.map(([label, policy]) => [name, label, read, policy] as const)))(
        'should be refused at the first read: %s, under %s',
        (_, __, read, policy) => {
          expect(() => read(policy)).toThrow(
            'evalText: \'city$touched\' names the state of a field, and root does not stand for the whole of this form'
          );
        }
      );

      it.each(wrong)('should be refused and not handed to a function: %s', (_, read) => {
        const handler = jest.fn();

        expect(() => read(handler)).toThrow('root does not stand for the whole of this form');
        expect(handler).not.toHaveBeenCalled();
      });
    });

    it('should not be asked for a field the model holds as undefined', () => {
      const model = signal<Model>({ email: undefined, city: '', x: '' });
      const root = (p: Paths) => p['city'] as unknown as SchemaPath<object>;
      const fields = build(model, (p) =>
        createExpressionRules(model, { root: root(p), onError: 'throw' }).evalText(p['x'], 'email$touched'));

      expect(text(fields, 'x')).toBe('');
    });

    it.each<[string, unknown, string]>([
      ['null', null, 'null'],
      ['a string', 'p', 'string'],
      ['a function', () => undefined, 'function'],
    ])('should refuse %s, where it is given', (_, value, kind) => {
      const model = twoFields();
      const root = value as SchemaPath<object>;

      expect(() => createExpressionRules(model, { root })).toThrow(
        'createExpressionRules: root must be the root path of the schema, the p of schema((p) => ...), ' +
        `not ${kind}.`
      );

      // No rule here names a state, so it is the option that is refused.
      const rules = createExpressionRules(model);

      expect(() => build(model, (p) => rules.evalText(p['x'], 'city', { root }))).toThrow(
        `evalText: root must be the root path of the schema, the p of schema((p) => ...), not ${kind}.`
      );
      expect(() => build(model, (p) => rules.evalTemplate(p['x'], '{{ city }}', { root }))).toThrow(
        `evalTemplate: root must be the root path of the schema, the p of schema((p) => ...), not ${kind}.`
      );
    });
  });

  describe('a state with no root (D6, D11)', () => {

    const needsRoot = (caller: string, key: string): string =>
      `${caller}: '${key}' names the state of a field, and reading one needs the root option: ` +
      `root: p, with the p of schema((p) => ...), on createExpressionRules or on this registration.`;

    const HANDLED: [string, ExpressionErrorPolicy | undefined][] = [
      ...POLICIES, ['a function', () => 'handled'],
    ];

    const registrars = ['evalVisible', 'evalText', 'evalClass', 'evalStyle', 'evalDisabled'] as const;

    it.each(registrars.flatMap((registrar) => HANDLED.map(([label, policy]) => [registrar, label, policy] as const)))(
      'should be refused as the rule registers: %s, under %s',
      (registrar, _, onError) => {
        const model = signal<Model>({ email: '', x: '' });
        const rules: ExpressionRules = createExpressionRules(model, { onError });

        expect(() => build(model, (p) => rules[registrar](p['x'], 'email$touched')))
          .toThrow(needsRoot(registrar, 'email$touched'));
      }
    );

    it.each([
      ['for a field the model lacks (R4)', 'nope$touched', 'nope$touched'],
      ['in a branch the rule does not take', 'false && email$valid', 'email$valid'],
      ['in a function the rule does not call', '(() => email$valid) ? 1 : 0', 'email$valid'],
    ])('should be refused as the rule registers %s', (_, rule, key) => {
      const model = signal<Model>({ email: '', x: '' });

      expect(() => build(model, (p) => createExpressionRules(model).evalText(p['x'], rule)))
        .toThrow(needsRoot('evalText', key));
    });

    it('should register an ordinary name with a $, and read it as absent', () => {
      const model = signal<Model>({ email: '', x: '' });
      const fields = build(model, (p) => createExpressionRules(model).evalText(p['x'], 'email$tuched'));

      expect(text(fields, 'x')).toBe('');
    });

    it('should register a name the rule binds itself (R4)', () => {
      const model = signal<Model>({ email: '', x: '' });
      const fields = build(model, (p) =>
        createExpressionRules(model).evalText(p['x'], '[1].map(email$valid => email$valid)[0]'));

      expect(text(fields, 'x')).toBe('1');
    });

    it('should register a name the model holds, and refuse it once the model does not', () => {
      const model = signal<Model>({ email: '', x: '', email$touched: 'mine' });
      const fields = build(model, (p) => createExpressionRules(model).evalText(p['x'], 'email$touched'));

      expect(text(fields, 'x')).toBe('mine');

      model.set({ email: '', x: '' });

      expect(() => text(fields, 'x')).toThrow(needsRoot('evalText', 'email$touched'));
    });

    it.each(HANDLED.flatMap(([label, policy]) => [
      ['a computed name', 'this["email$" + "touched"]', label, policy] as const,
      ['a computed name, inside a call', '[1].map(() => this["email$" + "touched"])[0]', label, policy] as const,
      ['a name the rule binds elsewhere', '[1].map(email$touched => 1)[0] + email$touched', label, policy] as const,
      ['a name the rule assigns', 'email$touched++', label, policy] as const,
      ['a member of this', 'this.email$touched', label, policy] as const,
    ]))('should be refused at the read: %s, %s, under %s', (_, rule, __, onError) => {
      const model = signal<Model>({ email: '', x: '' });
      const fields = build(model, (p) => createExpressionRules(model, { onError }).evalText(p['x'], rule));

      expect(() => text(fields, 'x')).toThrow(needsRoot('evalText', 'email$touched'));
    });

    it.each(HANDLED.flatMap(([label, policy]) => [
      ['a macro', 'a{{ email$touched }}b', label, policy] as const,
      ['a condition', '{{#if email$touched }}a{{/if}}', label, policy] as const,
    ]))('should be refused at the read of a template: %s, %s, under %s', (_, template, __, onError) => {
      const model = signal<Model>({ email: '', x: '' });
      const fields = build(model, (p) =>
        createExpressionRules(model, { onError }).evalTemplate(p['x'], template));

      expect(() => fields['x']().metadata(TEMPLATE)?.()).toThrow(needsRoot('evalTemplate', 'email$touched'));
    });

    it('should not hand the refusal to a function, in a rule or in a template', () => {
      const handler = jest.fn();
      const model = signal<Model>({ email: '', x: '' });
      const fields = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: handler });
        rules.evalText(p['x'], 'this["email$" + "touched"]');
        rules.evalTemplate(p['x'], '{{ email$touched }}');
      });

      expect(() => text(fields, 'x')).toThrow('needs the root option');
      expect(() => fields['x']().metadata(TEMPLATE)?.()).toThrow('needs the root option');
      expect(handler).not.toHaveBeenCalled();
    });

    it('should still hand a function, and the default, any other failure', () => {
      const model = signal<Model>({ email: '', x: '', y: '', boom: () => { throw new Error('boom'); } });
      const fields = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        rules.evalText(p['x'], 'boom() + email$touched');
        rules.evalText(p['y'], 'boom() + email$touched', { onError: () => 'handled' });
      });

      expect([text(fields, 'x'), text(fields, 'y')]).toEqual(['', 'handled']);
    });
  });

  describe('names (R1 to R3, R7)', () => {

    it('should follow a field the model gains, loses, and holds as undefined', () => {
      const model = signal<Model>({ x: '' });
      // Under 'throw', since Angular throws for a field it does not have.
      const fields = withRoot(model, 'late$touched', { onError: 'throw' });
      const read = () => text(fields, 'x');

      expect(read()).toBe('');

      model.set({ x: '', late: '' });

      expect(read()).toBe('false');

      fields['late']().markAsTouched();

      expect(read()).toBe('true');

      model.set({ x: '', late: undefined });

      expect(read()).toBe('');

      model.set({ x: '' });

      expect(read()).toBe('');
    });

    it('should read the state of a field that holds null', () => {
      const fields = withRoot(signal<Model>({ email: null, x: '' }), 'email$valid');

      expect(text(fields, 'x')).toBe('true');
    });

    it('should read a key of the whole name instead, and follow it as it comes and goes', () => {
      const model = signal<Model>({ email: '', x: '' });
      const fields = withRoot(model, 'email$touched');
      const read = () => text(fields, 'x');

      expect(read()).toBe('false');

      model.set({ email: '', x: '', email$touched: 'mine' });

      expect(read()).toBe('mine');

      model.set({ email: '', x: '', email$touched: undefined });

      expect(read()).toBe('');

      model.set({ email: '', x: '' });

      expect(read()).toBe('false');
    });

    it('should split a name at its last $', () => {
      const model = signal<Model>({ a: '', a$b: '', x: '' });
      const fields = withRoot(model, 'a$b$touched');

      fields['a$b']().markAsTouched();

      expect(text(fields, 'x')).toBe('true');
    });

    it.each(['email$tuched', 'email$Touched', 'EMAIL$touched', '$touched', 'constructor$touched'])(
      'should read %s as absent',
      (name) => {
        // Under 'throw', so that a failure is not taken for absence.
        const fields = withRoot(signal<Model>({ email: '', '': '', x: '' }), name, { onError: 'throw' });

        expect(text(fields, 'x')).toBe('');
      }
    );

    const insensitive = { eval: { caseInsensitive: true } };

    it.each(['Email$touched', 'email$Touched', 'EMAIL$TOUCHED'])(
      'should read %s under caseInsensitive, from the factory and from a registration',
      (name) => {
        const model = signal<Model>({ email: '', x: '', y: '' });
        const fields = build(model, (p) => {
          createExpressionRules(model, { ...insensitive, root: p }).evalText(p['x'], name);
          createExpressionRules(model, { root: p }).evalText(p['y'], name, insensitive);
        });

        fields['email']().markAsTouched();

        expect([text(fields, 'x'), text(fields, 'y')]).toEqual(['true', 'true']);
      }
    );

    it('should read one name under two casing rules in one factory, each by its own', () => {
      const model = signal<Model>({ email: '', x: '', y: '' });
      const fields = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        rules.evalText(p['x'], 'EMAIL$touched', insensitive);
        rules.evalText(p['y'], 'EMAIL$touched');
      });

      expect([text(fields, 'x'), text(fields, 'y')]).toEqual(['false', '']);
    });

    it.each([
      ['[1].map(email$valid => EMAIL$valid)[0]', '1'],
      ['let email$valid = 2; EMAIL$VALID', '2'],
      ['(({ Email$Valid }) => email$valid)({ Email$Valid: 7 })', '7'],
    ])('should register a name the rule binds in another case, under caseInsensitive: %s', (rule, expected) => {
      const model = signal<Model>({ email: '', x: '' });
      const fields = build(model, (p) =>
        createExpressionRules(model).evalText(p['x'], rule, insensitive));

      expect(text(fields, 'x')).toBe(expected);
    });

    it.each(['email$valid = 1', 'this.email$valid = 1'])(
      'should refuse the write %s under caseInsensitive as a read with no root, and as a write with one',
      (rule) => {
        const model = signal<Model>({ email: '', x: '', y: '' });
        const fields = build(model, (p) => {
          createExpressionRules(model, insensitive).evalText(p['x'], rule);
          createExpressionRules(model, { ...insensitive, root: p }).evalText(p['y'], rule);
        });

        expect(() => text(fields, 'x')).toThrow('needs the root option');
        expect(() => text(fields, 'y')).toThrow(SignalContextWriteError);
      }
    );

    it('should prefer the field spelled exactly under caseInsensitive', () => {
      const model = signal<Model>({ email: '', EMAIL: '', x: '' });
      const fields = withRoot(model, '"" + email$touched + EMAIL$touched', insensitive);

      fields['EMAIL']().markAsTouched();

      expect(text(fields, 'x')).toBe('falsetrue');
    });

    it('should refuse a state in another case with no root, under caseInsensitive only', () => {
      const model = signal<Model>({ email: '', x: '' });
      const rules = createExpressionRules(model);

      expect(() => build(model, (p) => rules.evalText(p['x'], 'EMAIL$Valid', insensitive)))
        .toThrow('evalText: \'EMAIL$Valid\' names the state of a field, and reading one needs the root option');
      expect(text(build(model, (p) => rules.evalText(p['x'], 'EMAIL$Valid')), 'x')).toBe('');
    });

    it('should read the state of a field with a colon-joined name, in a rule and in a template', () => {
      const model = signal<Model>({ 'Q1:1': '', x: '' });
      const fields = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p, colonIdentifiers: true });
        rules.evalText(p['x'], 'Q1:1$touched');
        rules.evalTemplate(p['x'], '{{ Q1:1$touched }}');
      });
      const read = () => [text(fields, 'x'), fields['x']().metadata(TEMPLATE)?.()];

      expect(read()).toEqual(['false', 'false']);

      fields['Q1:1']().markAsTouched();

      expect(read()).toEqual(['true', 'true']);
    });
  });
});
