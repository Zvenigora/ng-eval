import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AbstractControl, FormArray, FormControl, FormGroup } from '@angular/forms';
import { provideColonIdentifiers } from '@zvenigora/ng-eval-core';
import { EvalSignal, SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import { FormBinding, bindFieldProperties } from '../public-api';

/**
 * `$form` in a rule and in a template (`docs/forms/phase-21-plan.md` step 2, D2,
 * D9, D10 and R4), read through `bindFieldProperties`. A rule in no row reads
 * nothing through it that it could not read without; a row's will.
 */

type Controls = Record<string, AbstractControl>;

const text = (binding: FormBinding, name = 'x'): EvalSignal<string> => {
  const property = binding.fields[name].text;

  if (property === undefined) {
    throw new Error(`The field '${name}' has no text rule.`);
  }

  return property;
};

describe('bindFieldProperties - $form (Phase 21 step 2)', () => {

  let injector: Injector;
  let form: FormGroup<Controls>;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    injector = TestBed.inject(Injector);
    form = new FormGroup<Controls>({
      country: new FormControl('CA'),
      age: new FormControl(30),
      lines: new FormArray([new FormGroup({ sku: new FormControl('a') })]),
    });
  });

  const bindText = (rule: string): FormBinding =>
    bindFieldProperties([{ name: 'x', text: rule }], form, { injector, onError: 'throw' });

  const answer = (rule: string): string => text(bindText(rule))();

  /** Hands the object itself to the case, through a function the rule calls. */
  const formObject = (): Record<string, unknown> => {
    let held: unknown;
    form.addControl('keep', new FormControl((value: unknown) => { held = value; return ''; }));
    answer('keep($form)');
    return held as Record<string, unknown>;
  };

  it.each([
    ['a value', '$form.country', 'CA'],
    ['an array', '$form.lines[0].sku + $form.lines.length', 'a1'],
    ['a computed name', "$form['a' + 'ge']", '30'],
    ['through this', 'this.$form.country', 'CA'],
    ['kept in a variable', '{ const f = $form; f.country }', 'CA'],
    ['a state', "'' + $form.country$valid + $form.country$touched", 'truefalse'],
    ['an array\'s state', "'' + $form.lines$valid", 'true'],
    ['a name the form lacks', "'' + $form.nope", 'undefined'],
    ['the state of one', "'' + $form.nope$touched", 'undefined'],
    ['$form of itself', "'' + $form.$form", 'undefined'],
    ['$index of it', "'' + $form.$index", 'undefined'],
    ['the same object each time', "'' + ($form === $form)", 'true'],
    ['in, for a control', "'' + ('country' in $form)", 'true'],
    ['in, for a name it lacks', "'' + ('nope' in $form)", 'false'],
    ['in, for a state', "'' + ('country$touched' in $form)", 'false'],
    ['a spread of it', '{ const o = ({ ...$form }); o.country + o.age }', 'CA30'],
  ])('should read %s', (_label, rule, expected) => {
    expect(answer(rule)).toEqual(expected);
  });

  it('should read $index as absent, in a rule that is in no row', () => {
    expect(answer("'' + $index")).toEqual('undefined');
  });

  it('should be read by each property of a field', () => {
    const { fields } = bindFieldProperties(
      [{
        name: 'x',
        visible: "$form.country === 'CA'",
        text: '$form.age',
        template: '{{ $form.country }}, {{ $form.lines.length }}{{#if $form.age$touched}}!{{/if}}',
        class: '({ adult: $form.age > 17 })',
        style: '({ color: $form.country })',
      }],
      form,
      { injector, onError: 'throw', styleProperties: ['color'] }
    );

    expect(fields['x'].visible?.()).toEqual(true);
    expect(fields['x'].text?.()).toEqual('30');
    expect(fields['x'].template?.()).toEqual('CA, 1');
    expect(fields['x'].class?.()).toEqual(['adult']);
    expect(fields['x'].style?.()).toEqual({ color: 'CA' });

    form.controls['age'].markAsTouched();
    expect(fields['x'].template?.()).toEqual('CA, 1!');
  });

  it('should read a colon-joined name, and its state', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideColonIdentifiers()] });
    injector = TestBed.inject(Injector);
    form.addControl('Q1:1', new FormControl('yes'));

    expect(answer("$form['Q1:1'] + $form['Q1:1$touched']")).toEqual('yesfalse');
  });

  it('should be the same object in two rules of one binding', () => {
    const held: unknown[] = [];
    form.addControl('keep', new FormControl((value: unknown) => { held.push(value); return ''; }));
    const binding = bindFieldProperties(
      [{ name: 'x', text: 'keep($form)' }, { name: 'y', text: 'keep($form)' }],
      form,
      { injector, onError: 'throw' }
    );

    text(binding, 'x')();
    text(binding, 'y')();

    expect(held).toHaveLength(2);
    expect(held[1]).toBe(held[0]);
  });

  it('should call a control\'s value that is a signal, as the bare name does', () => {
    const ready = signal(false);
    form.addControl('ready', new FormControl(ready));
    const read = text(bindText("'' + $form.ready + ready"));

    expect(read()).toEqual('falsefalse');

    ready.set(true);
    expect(read()).toEqual('truetrue');
  });

  describe('a control of the whole name', () => {

    const undefinedControl = (): AbstractControl => {
      const control = new FormControl<unknown>(null);
      control.setValue(undefined);
      return control;
    };

    it('should win over $form, while its value is undefined too', () => {
      form.addControl('$form', new FormControl('mine'));
      expect(answer("'' + $form")).toEqual('mine');

      form.setControl('$form', undefinedControl());
      expect(answer("'' + $form")).toEqual('undefined');
    });

    it('should be what $index reads', () => {
      form.addControl('$index', new FormControl('mine'));

      expect(answer('$index + $form.$index')).toEqual('minemine');
    });

    it('should win over a state read through $form, while its value is undefined too', () => {
      form.addControl('country$touched', new FormControl('mine'));
      expect(answer('$form.country$touched')).toEqual('mine');

      form.setControl('country$touched', undefinedControl());
      expect(answer("'' + $form.country$touched")).toEqual('undefined');
    });
  });

  it('should run a rule again for the control it reads, and for no other', () => {
    let runs = 0;
    form.addControl('tick', new FormControl((value: unknown) => { runs++; return value; }));
    const read = text(bindText('tick($form.country) + $form.country$touched'));
    expect(read()).toEqual('CAfalse');
    runs = 0;

    form.controls['age'].setValue(31);
    form.controls['age'].markAsTouched();
    read();
    expect(runs).toEqual(0);

    form.controls['country'].setValue('US');
    expect(read()).toEqual('USfalse');
    form.controls['country'].markAsTouched();
    expect(read()).toEqual('UStrue');
    expect(runs).toEqual(2);
  });

  it('should see a control added or removed after invalidate(), as a bare name does', () => {
    const read = text(bindText("'' + $form.region"));
    expect(read()).toEqual('undefined');

    form.addControl('region', new FormControl('west'));
    read.invalidate();
    expect(read()).toEqual('west');

    form.removeControl('region');
    read.invalidate();
    expect(read()).toEqual('undefined');
  });

  it.each([
    '$form = 1',
    '$index = 1',
    '$form.country = 1',
    '$form.nope = 1',
    '$form.country$touched = true',
    '$form.lines[0].sku = 1',
    '$form.lines.push(1)',
  ])('should refuse the write %s under every policy, and leave the form as it was', (rule) => {
    for (const onError of ['undefined', 'throw', () => 'handled'] as const) {
      const binding = bindFieldProperties([{ name: 'x', text: rule }], form, { injector, onError });

      expect(text(binding)).toThrow(SignalContextWriteError);
    }

    expect(form.getRawValue()).toEqual({ country: 'CA', age: 30, lines: [{ sku: 'a' }] });
  });

  // The last two are made into one by the coercion of a `text`, after the rule
  // (`docs/backlog-retired.md` D16).
  it.each(["'' + $form", '`${$form}`', '$form', '[$form]'])(
    'should not turn into a string, which is a failure of the rule: %s',
    (rule) => {
      expect(() => answer(rule)).toThrow(TypeError);

      const binding = bindFieldProperties([{ name: 'x', text: rule }], form, { injector });
      expect(text(binding)()).toEqual('');

      const seen: unknown[] = [];
      const onError = (error: unknown): string => { seen.push(error); return 'handled'; };
      const asked = bindFieldProperties([{ name: 'x', text: rule }], form, { injector, onError });
      expect(text(asked)()).toEqual('handled');
      expect(seen).toEqual([expect.any(TypeError)]);
    }
  );

  it.each(['$form.constructor', '$form.toString()', "$form.hasOwnProperty('age')"])(
    'should give no way to a member of Object.prototype: %s',
    (rule) => {
      expect(() => answer(rule)).toThrow(/blocked for security reasons/);
    }
  );

  describe('handed to a function of the host\'s', () => {

    it('should have no prototype, and no symbol', () => {
      const held = formObject();

      expect(Object.getPrototypeOf(held)).toBeNull();
      expect((held as Record<symbol, unknown>)[Symbol.iterator]).toBeUndefined();
      expect(held['toString']).toBeUndefined();
    });

    it('should list and describe the controls, and no state', () => {
      const held = formObject();

      expect(Object.keys(held)).toEqual(['country', 'age', 'lines', 'keep']);
      expect(JSON.parse(JSON.stringify(held))).toEqual({
        country: 'CA', age: 30, lines: [{ sku: 'a' }],
      });
      expect(Object.getOwnPropertyDescriptor(held, 'country$touched')).toBeUndefined();
    });

    it('should refuse each way to change it', () => {
      const held = formObject();

      expect(() => { held['country'] = 'US'; }).toThrow(TypeError);
      expect(() => { held['nope'] = 1; }).toThrow(TypeError);
      expect(() => { delete held['country']; }).toThrow(TypeError);
      expect(() => Object.defineProperty(held, 'nope', { value: 1 })).toThrow(TypeError);
      expect(() => Object.freeze(held)).toThrow(TypeError);
      expect(() => Object.setPrototypeOf(held, {})).toThrow(TypeError);
      expect(form.controls['country'].value).toEqual('CA');
      expect(held['nope']).toBeUndefined();
    });
  });
});
