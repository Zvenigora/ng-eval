import {
  Component,
  EnvironmentInjector,
  Injector,
  createEnvironmentInjector,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { provideColonIdentifiers } from '@zvenigora/ng-eval-core';
import { EvalSignal, SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import { Subject } from 'rxjs';
import { FormBinding, bindFieldProperties } from '../public-api';

/**
 * A control's state in a rule, `email$touched` and the other four
 * (`docs/forms/phase-7-plan.md` step 2), read through `bindFieldProperties`.
 *
 * A state is read through `text` where a case has to tell `false` from absent:
 * `toText` gives `'false'` for the first and `''` for the second, where
 * `toVisible` gives `false` for both.
 */

type Controls = Record<string, AbstractControl>;

const STATES = ['touched', 'dirty', 'valid', 'invalid', 'pending'] as const;

const group = (controls: Controls): FormGroup<Controls> => new FormGroup<Controls>(controls);

// `events` is `_events.asObservable()`, which has no observer count of its own:
// `field-schema.spec.ts` reaches the group's the same way.
const watchers = (control: AbstractControl): number =>
  (control as unknown as { _events: Subject<unknown> })._events.observers.length;

const text = (binding: FormBinding, name: string): EvalSignal<string> => {
  const property = binding.fields[name].text;

  if (property === undefined) {
    throw new Error(`The field '${name}' has no text rule.`);
  }

  return property;
};

/** The directives that the README names, each over a group's control `email`; `formGroup`'s has no input. */
@Component({
  selector: 'zvenigora-control-input',
  imports: [ReactiveFormsModule],
  template: '<input [formControl]="$any(form.controls[\'email\'])">',
})
class ControlInputComponent {
  form = group({});
}

@Component({
  selector: 'zvenigora-named-input',
  imports: [ReactiveFormsModule],
  template: '<form [formGroup]="form"><input formControlName="email"></form>',
})
class NamedInputComponent {
  form = group({});
}

@Component({
  selector: 'zvenigora-group-only',
  imports: [ReactiveFormsModule],
  template: '<form [formGroup]="form"></form>',
})
class GroupOnlyComponent {
  form = group({});
}

describe('bindFieldProperties - a control\'s state (Phase 7 step 2)', () => {

  let injector: Injector;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    injector = TestBed.inject(Injector);
  });

  /** One field, `x`, with one text rule. */
  const bindText = (form: FormGroup<Controls>, rule: string): FormBinding =>
    bindFieldProperties([{ name: 'x', text: rule }], form, { injector });

  describe('the five states, in each row of the plan\'s M5', () => {

    /** The states that are on, in the order of `STATES`. */
    const readAll = (binding: FormBinding): string[] =>
      STATES.filter((state) => {
        const answer = text(binding, state)();
        expect(['true', 'false']).toContain(answer);
        return answer === 'true';
      });

    const bindAll = (form: FormGroup<Controls>): FormBinding =>
      bindFieldProperties(
        STATES.map((state) => ({ name: state, text: `email$${state}` })),
        form,
        { injector }
      );

    type Act = (control: AbstractControl, settle: () => void) => void;

    const touch: Act = (control) => control.markAsTouched();
    const soil: Act = (control) => control.markAsDirty();
    const disable: Act = (control) => control.disable();
    const enable: Act = (control) => control.enable();

    const required = (): [AbstractControl, () => void] =>
      [new FormControl('', Validators.required), () => undefined];

    const waiting = (): [AbstractControl, () => void] => {
      const answer = new Subject<null>();
      return [
        new FormControl('a', { asyncValidators: () => answer }),
        () => { answer.next(null); answer.complete(); },
      ];
    };

    // `/signals` takes this list too (step 3), so that a difference between the
    // two entry points shows as a row. The last of the first block is the one
    // that differs there: a touch made while disabled is dropped.
    const rows: [string, () => [AbstractControl, () => void], Act[], string[]][] = [
      ['at first', required, [], ['invalid']],
      ['touched', required, [touch], ['touched', 'invalid']],
      ['touched and dirty', required, [touch, soil], ['touched', 'dirty', 'invalid']],
      ['disabled after both', required, [touch, soil, disable], ['valid']],
      ['enabled again', required, [touch, soil, disable, enable], ['touched', 'dirty', 'invalid']],
      ['written with a valid value', required, [touch, soil, (c) => c.setValue('x')], ['touched', 'dirty', 'valid']],
      ['reset', required, [touch, soil, (c) => c.reset('')], ['invalid']],
      ['given errors by setErrors', required, [(c) => c.setValue('x'), (c) => c.setErrors({ taken: true })], ['invalid']],
      ['marked while disabled', required, [disable, touch, soil], ['valid']],
      ['marked while disabled, then enabled', required, [disable, touch, soil, enable], ['touched', 'dirty', 'invalid']],

      ['with an async validator that waits', waiting, [], ['pending']],
      ['disabled while it waits', waiting, [disable], ['valid']],
      ['once it has settled', waiting, [(_, settle) => settle()], ['valid']],
    ];

    it.each(rows)('%s, followed from the start', (_, build, acts, expected) => {
      const [email, settle] = build();
      const binding = bindAll(group({ email }));

      // Read before the first act and after each, so that a state which is not
      // followed is held at what it was.
      readAll(binding);
      for (const act of acts) {
        act(email, settle);
        readAll(binding);
      }

      expect(readAll(binding)).toEqual(expected);

      binding.destroy();
    });

    it.each(rows)('%s, first read then', (_, build, acts, expected) => {
      const [email, settle] = build();
      const binding = bindAll(group({ email }));

      for (const act of acts) {
        act(email, settle);
      }

      expect(readAll(binding)).toEqual(expected);

      binding.destroy();
    });

    it('should follow what the group does to all its controls', () => {
      const form = group({ email: new FormControl('', Validators.required) });
      const binding = bindAll(form);

      expect(readAll(binding)).toEqual(['invalid']);

      form.markAllAsTouched();

      expect(readAll(binding)).toEqual(['touched', 'invalid']);

      form.disable();

      expect(readAll(binding)).toEqual(['valid']);

      binding.destroy();
    });

    it('should read the control\'s own state for a field its visible rule hides (D8)', () => {
      const form = group({ email: new FormControl('', Validators.required) });

      const binding = bindFieldProperties(
        [{ name: 'email', visible: 'false', text: 'email$valid' }],
        form,
        { injector }
      );

      expect(binding.fields['email'].visible?.()).toBe(false);
      expect(text(binding, 'email')()).toBe('false');
      expect(form.valid).toBe(false);

      binding.destroy();
    });
  });

  describe('the subscriptions (the plan\'s M7)', () => {

    const three = (): Controls => ({
      a: new FormControl('1'),
      b: new FormControl('2'),
      c: new FormControl('3'),
    });

    const counts = (controls: Controls): number[] => Object.values(controls).map(watchers);

    it('should open none for rules that name no state', () => {
      const controls = three();
      const binding = bindText(group(controls), 'a + b + c + a$b + b$');

      expect(text(binding, 'x')()).toBe('123undefinedundefined');
      expect(counts(controls)).toEqual([0, 0, 0]);

      binding.destroy();
    });

    it('should open none before a state is read', () => {
      const controls = three();
      const binding = bindText(group(controls), 'b$touched');

      expect(counts(controls)).toEqual([0, 0, 0]);

      // The setup's other half: the read is what opens it.
      text(binding, 'x')();

      expect(counts(controls)).toEqual([0, 1, 0]);

      binding.destroy();
    });

    it('should open one, on the control named, for several properties and states', () => {
      const controls = three();

      const binding = bindFieldProperties(
        [
          { name: 'a', text: 'b$touched', visible: 'b$touched' },
          { name: 'c', text: 'b$dirty' },
          { name: 'd', template: '{{ b$valid }}' },
          { name: 'e', text: 'this["b$" + "touched"]' },
        ],
        group(controls),
        { injector }
      );

      expect(text(binding, 'a')()).toBe('false');
      expect(binding.fields['a'].visible?.()).toBe(false);
      expect(text(binding, 'c')()).toBe('false');
      expect(binding.fields['d'].template?.()).toBe('true');
      expect(text(binding, 'e')()).toBe('false');

      expect(counts(controls)).toEqual([0, 1, 0]);

      binding.destroy();

      expect(counts(controls)).toEqual([0, 0, 0]);
    });

    it('should release it when the injector given is destroyed', () => {
      const controls = three();
      const owner = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
      const binding = bindFieldProperties(
        [{ name: 'x', text: 'b$touched' }], group(controls), { injector: owner }
      );

      text(binding, 'x')();

      expect(counts(controls)).toEqual([0, 1, 0]);

      owner.destroy();

      expect(counts(controls)).toEqual([0, 0, 0]);
    });

    it('should move it to a control that replaces the one named, and release that one too', () => {
      const old = new FormControl('');
      const next = new FormControl('');
      const form = group({ b: old });
      const binding = bindText(form, 'b$touched');

      text(binding, 'x')();
      form.setControl('b', next);

      expect([old, next].map(watchers)).toEqual([0, 1]);

      binding.destroy();

      expect([old, next].map(watchers)).toEqual([0, 0]);
    });

    it('should release it when the control is removed', () => {
      const b = new FormControl('');
      const form = group({ b });
      const binding = bindText(form, 'b$touched');

      text(binding, 'x')();
      form.removeControl('b');

      expect(watchers(b)).toBe(0);

      binding.destroy();
    });

    it('should open none for a function a rule handed out and the host calls after destroy()', () => {
      // The context outlives the binding for as long as such a function does,
      // and a value still answers there. `control-mirror.spec.ts` has the same
      // read where a destroyed `DestroyRef` takes no callback.
      let escaped: (() => unknown) | undefined;
      const b = new FormControl('held');
      const form = group({
        b,
        keep: new FormControl((read: () => unknown) => { escaped = read; }),
      });
      const binding = bindText(form, 'keep(() => b + " " + b$touched)');

      text(binding, 'x')();
      b.markAsTouched();
      binding.destroy();

      expect(escaped?.()).toBe('held true');
      expect(watchers(b)).toBe(0);
    });
  });

  describe('when a rule runs again', () => {

    /** A rule on `rule` that counts its walks, and a second rule on the state. */
    const counted = (rule: string) => {
      let walks = 0;
      const b = new FormControl('1');
      const binding = bindFieldProperties(
        [{ name: 'x', text: `walk() + ${rule}` }, { name: 'y', text: 'b$touched' }],
        group({ b, walk: new FormControl(() => { walks++; return ''; }) }),
        { injector }
      );

      return { b, binding, read: text(binding, 'x'), walks: () => walks };
    };

    it.each<[string, (b: AbstractControl) => void]>([
      ['a value written', (b) => b.setValue('2')],
      ['a dirty mark', (b) => b.markAsDirty()],
      ['a change of validity', (b) => b.setErrors({ taken: true })],
    ])('should not run a rule on b$touched again for %s', (_, act) => {
      const { b, binding, read, walks } = counted('b$touched');

      expect(read()).toBe('false');
      expect(walks()).toBe(1);

      act(b);

      expect(read()).toBe('false');
      expect(walks()).toBe(1);

      binding.destroy();
    });

    it('should run it once for a touch', () => {
      const { b, binding, read, walks } = counted('b$touched');

      expect(read()).toBe('false');
      expect(walks()).toBe(1);

      b.markAsTouched();

      expect(read()).toBe('true');
      expect(walks()).toBe(2);

      binding.destroy();
    });

    it('should not run a rule on b\'s value for a touch that another rule sees', () => {
      const { b, binding, read, walks } = counted('b');

      read();
      expect(text(binding, 'y')()).toBe('false');

      b.markAsTouched();

      expect(text(binding, 'y')()).toBe('true');
      expect(read()).toBe('1');
      expect(walks()).toBe(1);

      binding.destroy();
    });
  });

  describe('a control replaced, removed and added', () => {

    const touched = (): FormControl => {
      const control = new FormControl('');
      control.markAsTouched();
      return control;
    };

    it('should follow a touched control replaced by an untouched one, and let go of the first', () => {
      const old = touched();
      const form = group({ email: old });
      const binding = bindText(form, 'email$touched');
      const read = text(binding, 'x');

      expect(read()).toBe('true');

      form.setControl('email', new FormControl(''));

      expect(read()).toBe('false');

      old.markAsUntouched();
      old.markAsTouched();

      expect(read()).toBe('false');

      form.controls['email'].markAsTouched();

      expect(read()).toBe('true');

      binding.destroy();
    });

    it('should follow an untouched control replaced by a touched one', () => {
      const form = group({ email: new FormControl('') });
      const binding = bindText(form, 'email$touched');
      const read = text(binding, 'x');

      expect(read()).toBe('false');

      form.setControl('email', touched());

      expect(read()).toBe('true');

      binding.destroy();
    });

    it('should keep a removed control\'s last state until invalidate(), and then read as absent', () => {
      const form = group({ email: touched() });
      const binding = bindText(form, 'email$touched');
      const read = text(binding, 'x');

      expect(read()).toBe('true');

      form.removeControl('email');

      expect(read()).toBe('true');

      read.invalidate();

      expect(read()).toBe('');

      binding.destroy();
    });

    it('should see a control removed and added again after invalidate(), and follow it from there', () => {
      const form = group({ email: touched() });
      const binding = bindText(form, 'email$touched');
      const read = text(binding, 'x');

      read();
      form.removeControl('email');
      form.addControl('email', new FormControl(''));

      expect(read()).toBe('true');

      read.invalidate();

      expect(read()).toBe('false');

      form.controls['email'].markAsTouched();

      expect(read()).toBe('true');

      binding.destroy();
    });

    it('should see a control added later after invalidate(), and follow it from there', () => {
      const form = group({});
      const binding = bindText(form, 'late$touched');
      const read = text(binding, 'x');

      expect(read()).toBe('');

      form.addControl('late', new FormControl(''));

      expect(read()).toBe('');

      read.invalidate();

      expect(read()).toBe('false');

      form.controls['late'].markAsTouched();

      expect(read()).toBe('true');

      binding.destroy();
    });
  });

  describe('a change with { emitEvent: false }', () => {

    it('should be seen after invalidate(), and not before', () => {
      const email = new FormControl('');
      const binding = bindText(group({ email }), 'email$touched');
      const read = text(binding, 'x');

      expect(read()).toBe('false');

      email.markAsTouched({ emitEvent: false });

      expect(read()).toBe('false');

      read.invalidate();

      expect(read()).toBe('true');

      binding.destroy();
    });

    it('should not hide the change back, from a rule that recovered it by invalidate()', () => {
      // The state the control's last event left is `false`, and so is what the
      // next one leaves. A dependency that compares those two alone stays
      // still, and the rule would hold `true` over an untouched control.
      const email = new FormControl('');
      const binding = bindText(group({ email }), 'email$touched');
      const read = text(binding, 'x');

      read();
      email.markAsTouched({ emitEvent: false });
      read.invalidate();

      expect(read()).toBe('true');

      email.markAsUntouched();

      expect(read()).toBe('false');

      binding.destroy();
    });

    it('should run it for the next event only, after a silent change it recovered', () => {
      let walks = 0;
      const email = new FormControl('');
      const binding = bindText(
        group({ email, walk: new FormControl(() => { walks++; return ''; }) }),
        'walk() + email$touched'
      );
      const read = text(binding, 'x');

      read();
      email.markAsTouched({ emitEvent: false });
      read.invalidate();
      expect(read()).toBe('true');

      const before = walks;
      const after = ['a', 'b', 'c'].map((value) => {
        email.setValue(value);
        read();
        return walks - before;
      });

      // The first write's event runs the rule, since the touch had none. The
      // others leave the state as it was.
      expect(after).toEqual([1, 1, 1]);

      binding.destroy();
    });

    it('should not hide the change back, from a rule first read after it', () => {
      const email = new FormControl('');
      const binding = bindFieldProperties(
        [{ name: 'x', text: 'email$touched' }, { name: 'y', text: 'email$touched' }],
        group({ email }),
        { injector }
      );

      expect(text(binding, 'x')()).toBe('false');

      email.markAsTouched({ emitEvent: false });

      expect(text(binding, 'y')()).toBe('true');

      email.markAsUntouched();

      expect(text(binding, 'y')()).toBe('false');
      expect(text(binding, 'x')()).toBe('false');

      binding.destroy();
    });
  });

  // Angular sets up each of these with an `updateValueAndValidity`, or for
  // `formGroup` one of the whole tree, under `{ emitEvent: false }`: found by
  // step 2's review.
  describe('a directive set up (step 5)', () => {

    const directives = [
      ['formControl', ControlInputComponent],
      ['formControlName', NamedInputComponent],
      ['formGroup, with no input', GroupOnlyComponent],
    ] as const;

    const start = () => {
      let running: Subject<null>[] = [];
      const email = new FormControl('a', {
        asyncValidators: () => {
          const run = new Subject<null>();
          running.push(run);
          return run;
        },
      });
      const settle = (): void => {
        const runs = running;
        running = [];
        runs.forEach((run) => { run.next(null); run.complete(); });
      };

      return { email, settle, form: group({ email, city: new FormControl('Oslo') }) };
    };

    const mount = (component: (typeof directives)[number][1], form: FormGroup<Controls>): void => {
      const fixture = TestBed.createComponent<{ form: FormGroup<Controls> }>(component);
      fixture.componentInstance.form = form;
      fixture.detectChanges();
    };

    it.each(directives)('should leave a rule that read pending after %s at true once it has settled, until invalidate()', (_, component) => {
      const { email, settle, form } = start();
      settle();
      const rule = text(bindText(form, 'email$pending'), 'x');

      mount(component, form);

      expect(rule()).toBe('true');

      settle();

      expect([email.pending, rule()]).toEqual([false, 'true']);

      rule.invalidate();

      expect(rule()).toBe('false');
    });

    it.each(directives)('should show it settled after %s once something else that the rule reads changes', (_, component) => {
      const { settle, form } = start();
      settle();
      const rule = text(bindText(form, 'city + email$pending'), 'x');

      mount(component, form);

      expect(rule()).toBe('Oslotrue');

      settle();

      expect(rule()).toBe('Oslotrue');

      form.controls['city'].setValue('Rome');

      expect(rule()).toBe('Romefalse');
    });

    it.each(directives)('should show a validator still running at %s as settled, since that has an event', (_, component) => {
      const { settle, form } = start();
      const rule = text(bindText(form, 'email$pending'), 'x');

      mount(component, form);

      expect(rule()).toBe('true');

      settle();

      expect(rule()).toBe('false');
    });

    it.each(directives)('should show it settled after %s at the control\'s next event', (_, component) => {
      const { email, settle, form } = start();
      settle();
      const rule = text(bindText(form, 'email$pending'), 'x');

      mount(component, form);

      expect(rule()).toBe('true');

      settle();
      email.markAsTouched();

      expect(rule()).toBe('false');
    });
  });

  describe('names (R1 to R3)', () => {

    const email = (): FormControl => {
      const control = new FormControl('');
      control.markAsTouched();
      return control;
    };

    it('should read a control of the whole name instead of the state', () => {
      const binding = bindText(
        group({ email: email(), 'email$touched': new FormControl('mine') }),
        'email$touched'
      );

      expect(text(binding, 'x')()).toBe('mine');

      binding.destroy();
    });

    it('should read it instead while its value is undefined too', () => {
      const own = new FormControl<unknown>(undefined);

      // The setup: the control's value is `undefined`, and not `null`, which
      // `EvalContext.get` would stop at before the state's lookup is asked.
      own.setValue(undefined);
      expect(own.value).toBeUndefined();

      const binding = bindText(group({ email: email(), 'email$touched': own }), 'email$touched');

      expect(text(binding, 'x')()).toBe('');

      binding.destroy();
    });

    it('should split a name at its last $', () => {
      const binding = bindText(group({ a: new FormControl(''), a$b: email() }), 'a$b$touched');

      expect(text(binding, 'x')()).toBe('true');

      binding.destroy();
    });

    it.each(['email$tuched', 'email$Touched', '$touched', 'nope$touched', 'constructor$touched'])(
      'should read %s as absent',
      (name) => {
        // A control with an empty name is legal, and `$touched` is not its state.
        const binding = bindText(group({ email: email(), '': email() }), name);

        expect(text(binding, 'x')()).toBe('');

        binding.destroy();
      }
    );

    it('should refuse a write to a state under the default policy, as a write to any key', () => {
      const control = email();
      const binding = bindText(group({ email: control }), 'email$touched = false');

      expect(() => text(binding, 'x')()).toThrow(SignalContextWriteError);
      expect(() => text(binding, 'x')()).toThrow(/Cannot assign to 'email\$touched'/);
      expect(control.touched).toBe(true);

      binding.destroy();
    });
  });

  describe('each property', () => {

    it('should read a state in visible, text, class, style and template', () => {
      const email = new FormControl('', Validators.required);
      const binding = bindFieldProperties(
        [{
          name: 'email',
          visible: 'email$touched && email$invalid',
          text: 'email$touched ? "Required" : ""',
          class: '({ error: email$touched && email$invalid })',
          style: '({ color: email$touched ? "red" : "gray" })',
          template: '{{#if email$touched }}Required{{/if}}',
        }],
        group({ email }),
        { injector, styleProperties: ['color'] }
      );
      const field = binding.fields['email'];
      const read = () => [
        field.visible?.(), field.text?.(), field.class?.(), field.style?.(), field.template?.(),
      ];

      expect(read()).toEqual([false, '', [], { color: 'gray' }, '']);

      email.markAsTouched();

      expect(read()).toEqual([true, 'Required', ['error'], { color: 'red' }, 'Required']);

      binding.destroy();
    });

    it('should follow a state read by a computed name', () => {
      const email = new FormControl('');
      const binding = bindText(group({ email }), 'this["email$" + "touched"]');
      const read = text(binding, 'x');

      expect(read()).toBe('false');

      email.markAsTouched();

      expect(read()).toBe('true');

      binding.destroy();
    });
  });
});

/**
 * A block of its own, because the provider has to be configured before the
 * outer block's `TestBed.inject` instantiates the module.
 */
describe('bindFieldProperties - a control\'s state under provideColonIdentifiers()', () => {

  it('should follow the state of a control with a colon-joined name, in a rule and in a template', () => {
    TestBed.configureTestingModule({ providers: [provideColonIdentifiers()] });

    const control = new FormControl('');
    const binding = bindFieldProperties(
      [{ name: 'x', text: 'Q1:1$touched', template: '{{ Q1:1$touched }}' }],
      group({ 'Q1:1': control }),
      { injector: TestBed.inject(Injector) }
    );
    const read = () => [text(binding, 'x')(), binding.fields['x'].template?.()];

    expect(read()).toEqual(['false', 'false']);

    control.markAsTouched();

    expect(read()).toEqual(['true', 'true']);

    binding.destroy();
  });
});
