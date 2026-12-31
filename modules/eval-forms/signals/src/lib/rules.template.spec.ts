import { WritableSignal, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FieldTree, Schema, form, schema } from '@angular/forms/signals';
// A spec-only import, as in `rules.spec.ts`: the adapter names no class of its
// own, but asserting that a write escapes the policy needs these two.
import { BlockedWriteError } from '@zvenigora/ng-eval-core';
import { SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import { ExpressionRuleOptions, createExpressionRules } from './rules';
import { TEMPLATE } from './text-key';

// `evalTemplate` (`docs/forms/phase-18-plan.md` step 6, § 3.2, § 3.4, § 3.5):
// a template text compiled once at registration and rendered over the rule's
// context, read back as `field().metadata(TEMPLATE)?.()`. The rows for the
// helpers `/reactive` has (P17) are its `field-schema.spec.ts` rows, by this
// entry point's names. The compile count is in `rules.invocation-count.spec.ts`.
interface Model {
  city: string;
  country?: string;
  zip?: string;
  address?: { name: string };
  'Q1:1'?: number;
}

describe('createExpressionRules - evalTemplate (Phase 18 step 6)', () => {

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  const buildForm = (model: WritableSignal<Model>, s: Schema<Model>): FieldTree<Model> =>
    TestBed.runInInjectionContext(() => form(model, s));

  /** One template rule on `city`, its text read back. */
  const render = (
    model: WritableSignal<Model>,
    text: string,
    factory?: ExpressionRuleOptions,
    registration?: ExpressionRuleOptions
  ): (() => string | undefined) => {
    const rules = createExpressionRules(model, factory);
    const f = buildForm(
      model,
      schema<Model>((p) => {
        rules.evalTemplate(p.city, text, registration);
      })
    );
    return () => f.city().metadata(TEMPLATE)?.();
  };

  it('should register metadata under TEMPLATE and follow the model', () => {
    const model = signal<Model>({ city: 'Boston', country: 'US', zip: '02101' });
    const read = render(model, '{{ country }} office, {{ zip }}');

    expect(read()).toBe('US office, 02101');

    model.set({ city: 'Boston', country: 'CA', zip: 'H2X' });

    expect(read()).toBe('CA office, H2X');
  });

  it('should not run a computed reading TEMPLATE again when the new text is equal', () => {
    const model = signal<Model>({ city: 'Boston', country: 'US' });
    const read = render(model, "{{ country ? 'home' : 'abroad' }}");

    let runs = 0;
    const reader = computed(() => {
      runs++;
      return read();
    });

    expect(reader()).toBe('home');

    // The template renders again, to an equal text.
    model.set({ city: 'Boston', country: 'CA' });

    expect(reader()).toBe('home');
    expect(runs).toBe(1);

    // The calibration arm: a different text does run it.
    model.set({ city: 'Boston', country: '' });

    expect(reader()).toBe('abroad');
    expect(runs).toBe(2);
  });

  it('should throw at registration, listing every problem', () => {
    const model = signal<Model>({ city: 'Boston' });
    const rules = createExpressionRules(model);
    let message = '';

    try {
      buildForm(
        model,
        schema<Model>((p) => {
          rules.evalTemplate(p.city, '{{ }} and {{#if a}}');
        })
      );
    } catch (error) {
      message = (error as Error).message;
    }

    expect(message.split('\n')).toEqual([
      'evalTemplate: the template does not compile:',
      'empty-expression at offset 3: The expression is empty.',
      'unclosed-block at offset 10: #if is never closed by /if.',
    ]);
  });

  it('should reject a template text that is not a string', () => {
    expect(() => render(signal<Model>({ city: 'Boston' }), 5 as unknown as string)).toThrow(
      'evalTemplate: the template text must be a string, not number.'
    );
  });

  it('should refuse a template naming a member of Object.prototype', () => {
    expect(() => render(signal<Model>({ city: 'Boston' }), '{{ constructor }}')).toThrow(
      /^evalTemplate: the template does not compile:\nprototype-name at offset 3: /
    );
  });

  describe('a case-insensitive eval (P9)', () => {

    const message = (value: string): string =>
      `evalTemplate: a template rule's eval.caseInsensitive must be absent or false, and is ` +
      `${value}: @zvenigora/ng-eval-template renders over a case-sensitive signal context only.`;

    it.each([
      [true, 'true'],
      [0, '0'],
      [null, 'null'],
      [1, '1'],
    ])('should refuse a factory eval.caseInsensitive of %p when evalTemplate registers', (value, printed) => {
      const model = signal<Model>({ city: 'Boston', country: 'US' });
      const rules = createExpressionRules(model, { eval: { caseInsensitive: value } });

      // Not when the factory is created. Another registrar takes a boolean, and
      // refuses anything else with a message that is not this one (A73).
      const text = () =>
        buildForm(
          model,
          schema<Model>((p) => {
            rules.evalText(p.city, 'country');
          })
        );

      if (typeof value === 'boolean') {
        expect(text).not.toThrow();
      } else {
        expect(text).toThrow(/^The option caseInsensitive must be a boolean, not (null|number)\.$/);
      }

      expect(() =>
        buildForm(
          model,
          schema<Model>((p) => {
            rules.evalTemplate(p.city, '{{ country }}');
          })
        )
      ).toThrow(message(printed));
    });

    it.each([
      [true, 'true'],
      [0, '0'],
      [null, 'null'],
      [1, '1'],
    ])('should refuse a registration\'s eval.caseInsensitive of %p', (value, printed) => {
      expect(() =>
        render(signal<Model>({ city: 'Boston', country: 'US' }), '{{ country }}', undefined, {
          eval: { caseInsensitive: value },
        })
      ).toThrow(message(printed));
    });

    it.each([undefined, false])('should register under an eval.caseInsensitive of %p, at either level', (value) => {
      const model = signal<Model>({ city: 'Boston', country: 'US' });

      expect(render(model, '{{ country }}', { eval: { caseInsensitive: value } })()).toBe('US');
      expect(render(model, '{{ country }}', undefined, { eval: { caseInsensitive: value } })())
        .toBe('US');
    });

    it('should register under a case-insensitive factory when the registration\'s eval is {}', () => {
      const read = render(
        signal<Model>({ city: 'Boston', country: 'US' }),
        '{{ country }}',
        { eval: { caseInsensitive: true } },
        { eval: {} }
      );

      expect(read()).toBe('US');
    });
  });

  describe('colonIdentifiers', () => {

    it('should render a colon-joined name under a factory\'s colonIdentifiers', () => {
      const model = signal<Model>({ city: 'Boston', 'Q1:1': 1 });
      const read = render(model, 'Q1:1 is {{ Q1:1 }}', { colonIdentifiers: true });

      expect(read()).toBe('Q1:1 is 1');

      model.set({ city: 'Boston', 'Q1:1': 2 });

      expect(read()).toBe('Q1:1 is 2');
    });

    it('should render a colon-joined name when a registration turns colonIdentifiers on', () => {
      const read = render(signal<Model>({ city: 'Boston', 'Q1:1': 1 }), '{{ Q1:1 }}', undefined, {
        colonIdentifiers: true,
      });

      expect(read()).toBe('1');
    });

    it.each([
      ['with neither', undefined, undefined],
      ['when a registration turns a factory\'s off', { colonIdentifiers: true }, { colonIdentifiers: false }],
    ])('should refuse a colon-joined name %s', (_label, factory, registration) => {
      expect(() =>
        render(signal<Model>({ city: 'Boston', 'Q1:1': 1 }), '{{ Q1:1 }}', factory, registration)
      ).toThrow(/^evalTemplate: the template does not compile:\nparse-error at offset 5: /);
    });
  });

  describe('the template option (P8)', () => {

    const created = (template: unknown) => () =>
      createExpressionRules(signal<Model>({ city: 'Boston' }), { template: template as never });

    const registered = (template: unknown) => () =>
      render(signal<Model>({ city: 'Boston', country: 'US' }), '{{ country }}', undefined, {
        template: template as never,
      })();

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
    ])('should reject a registration\'s template.%s set to %p', (key, value) => {
      expect(registered({ [key]: value })).toThrow(
        `evalTemplate: template.${key} is set by @zvenigora/ng-eval-forms, and must be absent.`
      );
    });

    it.each(['contextReadOnly', 'caseInsensitive', 'colonIdentifiers'])(
      'should reject a factory\'s template.%s set to false, when the factory is created',
      (key) => {
        expect(created({ [key]: false })).toThrow(
          `createExpressionRules: template.${key} is set by @zvenigora/ng-eval-forms, ` +
          `and must be absent.`
        );
      }
    );

    it('should accept each of the three set to undefined', () => {
      expect(
        registered({
          contextReadOnly: undefined,
          caseInsensitive: undefined,
          colonIdentifiers: undefined,
        })()
      ).toBe('US');
    });

    it('should compile with the options given', () => {
      const read = render(
        signal<Model>({ city: 'Boston', country: 'US' }),
        '[[ country ]] {{ x }}',
        { template: { start: '[[', end: ']]' } }
      );

      expect(read()).toBe('US {{ x }}');
    });

    it('should let a registration\'s template replace the factory\'s whole', () => {
      interface Office {
        city: string;
        zip: string;
        country: string;
      }

      const model = signal<Office>({ city: 'Boston', zip: '02101', country: 'US' });
      const rules = createExpressionRules(model, {
        template: { start: '[[', end: ']]', onErrorPrint: '!' },
      });

      const f = TestBed.runInInjectionContext(() => form(
        model,
        schema<Office>((p) => {
          rules.evalTemplate(p.city, '[[ country ]]-[[ missing() ]]-{{ zip }}');
          rules.evalTemplate(p.zip, '{{ country }}-{{ missing() }}-[[ zip ]]', {
            template: { onErrorPrint: '?' },
          });
        })
      ));

      expect(f.city().metadata(TEMPLATE)?.()).toBe('US-!-{{ zip }}');
      expect(f.zip().metadata(TEMPLATE)?.()).toBe('US-?-[[ zip ]]');
    });

    // No template rule: the factory's option is checked whether or not one
    // registers.
    it('should reject a factory\'s unknown key with compileTemplate\'s message, when the factory is created', () => {
      expect(created({ strict: true })).toThrow(/^compileTemplate: unknown option "strict"\./);
    });

    it('should reject a registration\'s unknown key with compileTemplate\'s message', () => {
      expect(registered({ strict: true })).toThrow(/^compileTemplate: unknown option "strict"\./);
    });

    it('should reject a value of the wrong type with compileTemplate\'s message', () => {
      expect(created({ output: 'xml' })).toThrow(
        "compileTemplate: the option output is 'html' or 'text'."
      );
    });

    it.each([
      ['null', null, 'null'],
      ['an array', [], 'an array'],
      ['a Map', new Map(), 'an object of another class'],
    ])('should reject a factory template option that is %s', (_label, value, kind) => {
      expect(created(value)).toThrow(
        `createExpressionRules: template must be a plain object of template options, not ${kind}.`
      );
    });

    it('should reject a registration\'s template option that is null', () => {
      expect(registered(null)).toThrow(
        'evalTemplate: template must be a plain object of template options, not null.'
      );
    });

    it('should reject an onErrorPrint that is not a string', () => {
      expect(created({ onErrorPrint: 0 })).toThrow(
        'createExpressionRules: template.onErrorPrint must be a string, not number.'
      );
    });

    it.each(['evalVisible', 'evalText', 'evalClass', 'evalStyle', 'evalDisabled'] as const)(
      'should not read a registration\'s template at %s',
      (registrar) => {
        const model = signal<Model>({ city: 'Boston', country: 'US' });
        const rules = createExpressionRules(model);

        const f = buildForm(
          model,
          schema<Model>((p) => {
            rules[registrar](p.city, 'country', { template: null as never });
          })
        );

        expect(f.city().hidden()).toBe(false);
      }
    );
  });

  describe('the error policy (§ 3.5, P14)', () => {

    it('should print onErrorPrint for a failed macro under the default, and render the rest', () => {
      const read = render(
        signal<Model>({ city: 'Boston', country: 'US', zip: '02101' }),
        '{{ country }}-{{ missing() }}-{{ zip }}',
        { template: { onErrorPrint: '?' } }
      );

      expect(read()).toBe('US-?-02101');
    });

    it('should throw from the read under \'throw\'', () => {
      const read = render(
        signal<Model>({ city: 'Boston', country: 'US', zip: '02101' }),
        '{{ country }}-{{ missing() }}-{{ zip }}',
        { onError: 'throw', template: { onErrorPrint: '?' } }
      );

      expect(read).toThrow('Cannot call undefined or null function');
    });

    it('should call a function policy once for each error, and print onErrorPrint, not its return', () => {
      const seen: unknown[] = [];
      const read = render(
        signal<Model>({ city: 'Boston' }),
        '{{ missing() }}|{{ other() }}',
        {
          onError: (error: unknown) => { seen.push(error); return 'RETURNED'; },
          template: { onErrorPrint: '?' },
        }
      );

      expect(read()).toBe('?|?');
      expect(read()).toBe('?|?');
      expect(seen).toHaveLength(2);
    });

    it.each([
      ['the default', undefined],
      ["'throw'", 'throw' as const],
      ['a function', () => 'handled'],
    ])('should let an assignment the rule\'s context refuses leave the read under %s', (_label, policy) => {
      const seen: unknown[] = [];
      const onError =
        typeof policy === 'function'
          ? (error: unknown) => { seen.push(error); return policy(); }
          : policy;

      const read = render(signal<Model>({ city: 'Boston', country: 'US' }), '{{ country = 5 }}', {
        onError,
        template: { onErrorPrint: '?' },
      });

      expect(read).toThrow(SignalContextWriteError);
      expect(seen).toHaveLength(0);
    });

    it.each([
      ['the default', undefined],
      ["'throw'", 'throw' as const],
      ['a function', () => 'handled'],
    ])('should let a member write eval-core\'s blocklist refuses leave the read under %s', (_label, policy) => {
      // `docs/backlog-retired.md` A67: `eval-core` refuses the name before the
      // context is asked, with its own `BlockedWriteError`.
      const model = signal<Model>({ city: 'Boston', address: { name: 'Home' } });
      const seen: unknown[] = [];
      const onError =
        typeof policy === 'function'
          ? (error: unknown) => { seen.push(error); return policy(); }
          : policy;

      const read = render(model, '[{{ address.constructor = "x" }}]', {
        onError,
        template: { onErrorPrint: '?' },
      });

      expect(read).toThrow(BlockedWriteError);
      expect(seen).toHaveLength(0);
      expect(model().address).toEqual({ name: 'Home' });
      expect(Object.getPrototypeOf(model().address)).toBe(Object.prototype);
    });

    it('should print onErrorPrint, under the default, for a refused read of a blocklisted name', () => {
      // The contrast to the row above: a refused read is a plain `Error`.
      const model = signal<Model>({ city: 'Boston', address: { name: 'Home' } });

      expect(render(model, '[{{ address.constructor }}]', { template: { onErrorPrint: '?' } })()).toBe('[?]');
    });

    it('should let a member write the rule\'s context refuses leave the read under the default', () => {
      // The same receiver, a name not on the blocklist, so the context is
      // asked and refuses.
      const model = signal<Model>({ city: 'Boston', address: { name: 'Home' } });
      const read = render(model, '[{{ address.name = "x" }}]', {
        template: { onErrorPrint: '?' },
      });

      expect(read).toThrow(SignalContextWriteError);
      expect(model().address).toEqual({ name: 'Home' });
    });
  });
});
