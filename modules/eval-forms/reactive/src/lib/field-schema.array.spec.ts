import { Injector, computed, effect, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  Validators,
} from '@angular/forms';
import { EvalSignal, SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import { Subject } from 'rxjs';
import { FormBinding, bindFieldProperties } from '../public-api';

/**
 * A `FormArray` as a value in a rule (`docs/forms/phase-21-plan.md` step 2),
 * read through `bindFieldProperties`: every row of it, the disabled ones too, so
 * that a position in it is the row's (D6), and the states of the array itself
 * (R12).
 */

type Controls = Record<string, AbstractControl>;

const line = (sku: string, quantity: number): FormGroup =>
  new FormGroup({
    sku: new FormControl(sku, { validators: Validators.required }),
    quantity: new FormControl(quantity),
  });

const text = (binding: FormBinding, name = 'x'): EvalSignal<string> => {
  const property = binding.fields[name].text;

  if (property === undefined) {
    throw new Error(`The field '${name}' has no text rule.`);
  }

  return property;
};

describe('bindFieldProperties - a FormArray (Phase 21 step 2)', () => {

  let injector: Injector;
  let lines: FormArray;
  let form: FormGroup<Controls>;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    injector = TestBed.inject(Injector);

    lines = new FormArray([line('a', 1), line('b', 2), line('c', 3)]);
    form = new FormGroup<Controls>({ country: new FormControl('CA'), lines });
  });

  const bindText = (rule: string): FormBinding =>
    bindFieldProperties([{ name: 'x', text: rule }], form, { injector, onError: 'throw' });

  const SKUS = "lines.length + ':' + lines.map(l => l.sku + l.quantity).join()";

  describe('its value', () => {

    it('should hold a disabled row and a disabled control, at their own places', () => {
      lines.at(0).disable();
      lines.at(1).get('quantity')?.disable();

      expect(lines.value).toEqual([{ sku: 'b' }, { sku: 'c', quantity: 3 }]);
      expect(text(bindText(SKUS))()).toEqual('3:a1,b2,c3');
      expect(text(bindText('lines[1].sku'))()).toEqual('b');
    });

    it('should hold every row of an array that is disabled as a whole', () => {
      const read = text(bindText(SKUS));
      expect(read()).toEqual('3:a1,b2,c3');

      lines.disable();

      expect(read()).toEqual('3:a1,b2,c3');
    });

    it.each<[string, (array: FormArray) => void, string]>([
      ['a control written', (array) => array.at(1).get('quantity')?.setValue(9), '3:a1,b9,c3'],
      ['a row patched', (array) => array.at(1).patchValue({ sku: 'B' }), '3:a1,B2,c3'],
      ['a push', (array) => array.push(line('d', 4)), '4:a1,b2,c3,d4'],
      ['an insert', (array) => array.insert(0, line('z', 0)), '4:z0,a1,b2,c3'],
      ['a removal', (array) => array.removeAt(0), '2:b2,c3'],
      ['a row replaced', (array) => array.setControl(2, line('C', 0)), '3:a1,b2,C0'],
      ['a clear', (array) => array.clear(), '0:'],
    ])('should follow %s', (_label, change, after) => {
      const read = text(bindText(SKUS));
      expect(read()).toEqual('3:a1,b2,c3');

      change(lines);

      expect(read()).toEqual(after);
    });

    it('should follow a write to a disabled control and to one of a disabled row', () => {
      lines.at(0).get('quantity')?.disable();
      lines.at(2).disable();
      const read = text(bindText(SKUS));
      expect(read()).toEqual('3:a1,b2,c3');

      lines.at(0).get('quantity')?.setValue(7);
      expect(read()).toEqual('3:a7,b2,c3');

      lines.at(2).get('quantity')?.setValue(8);
      expect(read()).toEqual('3:a7,b2,c8');
    });

    it.each<[string, (array: FormArray) => void, string]>([
      [
        'a write',
        (array) => array.at(1).get('quantity')?.setValue(9, { emitEvent: false }),
        '3:a1,b9,c3',
      ],
      ['a push', (array) => array.push(line('d', 4), { emitEvent: false }), '4:a1,b2,c3,d4'],
    ])('should not see %s with { emitEvent: false } until invalidate()', (_label, change, to) => {
      const read = text(bindText(SKUS));
      expect(read()).toEqual('3:a1,b2,c3');

      change(lines);
      expect(read()).toEqual('3:a1,b2,c3');

      read.invalidate();
      expect(read()).toEqual(to);
    });

    it('should not see a write with { onlySelf: true }, until one that reaches the array', () => {
      const read = text(bindText(SKUS));
      expect(read()).toEqual('3:a1,b2,c3');

      lines.at(1).get('quantity')?.setValue(9, { onlySelf: true });
      read.invalidate();
      expect(read()).toEqual('3:a1,b2,c3');

      lines.at(0).get('quantity')?.setValue(7);
      expect(read()).toEqual('3:a7,b9,c3');
    });

    it('should read an array of controls, and one with nested groups in its rows', () => {
      form.addControl('tags', new FormArray([new FormControl('x'), new FormControl('y')]));
      form.addControl('stops', new FormArray([
        new FormGroup({ at: new FormGroup({ city: new FormControl('Rome') }) }),
      ]));

      expect(text(bindText('tags.join()'))()).toEqual('x,y');
      expect(text(bindText('stops[0].at.city'))()).toEqual('Rome');
    });

    it('should refuse a rule\'s write into it, and leave the form as it was', () => {
      for (const rule of ['lines[0].quantity = 5', 'lines.push(1)', 'lines = 1']) {
        expect(text(bindText(rule))).toThrow(SignalContextWriteError);
      }

      expect(lines.getRawValue()).toEqual([
        { sku: 'a', quantity: 1 }, { sku: 'b', quantity: 2 }, { sku: 'c', quantity: 3 },
      ]);
    });

    it('should show an object that one of its controls holds, changed in place, after invalidate()', () => {
      const held = ['a'];
      form.addControl('tags', new FormArray([new FormControl(held)]));
      const read = text(bindText('tags'));
      expect(read()).toEqual('a');

      held.push('b');
      expect(read()).toEqual('a');

      read.invalidate();
      expect(read()).toEqual('a,b');
    });

    it('should reach a rule as the same object until Angular makes its value anew', () => {
      const seen: unknown[] = [];
      const keep = (value: unknown): string => { seen.push(value); return ''; };
      form.addControl('keep', new FormControl(keep));
      const read = text(bindText('keep(lines)'));

      read();
      read.invalidate();
      read();
      expect(seen).toHaveLength(2);
      expect(seen[1]).toBe(seen[0]);

      lines.at(0).get('quantity')?.setValue(5);
      read();
      expect(seen).toHaveLength(3);
      expect(seen[2]).not.toBe(seen[0]);

      // No write, and a new `value` all the same.
      lines.updateValueAndValidity();
      read();
      expect(seen).toHaveLength(4);
      expect(seen[3]).not.toBe(seen[2]);
      expect(seen[3]).toEqual(seen[2]);
    });
  });

  describe('how often a rule over it runs', () => {

    let runs: number;

    beforeEach(() => {
      runs = 0;
      form.addControl('tick', new FormControl((value: unknown) => { runs++; return value; }));
    });

    it.each<[string, () => void, number]>([
      ['a control of a row written', () => lines.at(0).get('quantity')?.setValue(5), 1],
      ['a push', () => lines.push(line('d', 4)), 1],
      ['a control of a row touched', () => lines.at(0).get('quantity')?.markAsTouched(), 0],
      ['a control of a row marked dirty', () => lines.at(0).get('quantity')?.markAsDirty(), 0],
      ['another control written', () => form.controls['country'].setValue('US'), 0],
    ])('should count its runs for %s', (_label, change, expected) => {
      const read = text(bindText('tick(lines.length)'));
      read();
      runs = 0;

      change();
      read();
      read();

      expect(runs).toEqual(expected);
    });

    it('should not run a rule that names no array for a write to one', () => {
      const read = text(bindText('tick(country)'));
      read();
      runs = 0;

      lines.at(0).get('quantity')?.setValue(5);
      read();

      expect(runs).toEqual(0);
    });
  });

  /**
   * Phase 7's formula over the array's own flags (R12). The first list is equal
   * at `/signals`; the second pins `/reactive`'s answer where the two Angulars
   * differ (the plan's finding 8). Step 5 holds the same lists there.
   */
  describe('its states', () => {

    const STATES = ['touched', 'dirty', 'valid', 'invalid', 'pending'] as const;

    const states = (): (() => string[]) => {
      const binding = bindFieldProperties(
        STATES.map((state) => ({ name: state, text: `lines$${state}` })),
        form,
        { injector, onError: 'throw' }
      );

      return () => STATES.filter((state) => {
        const answer = text(binding, state)();
        expect(['true', 'false']).toContain(answer);
        return answer === 'true';
      });
    };

    it('should follow its rows, a disabled one counting for nothing', () => {
      const read = states();
      const sku = lines.at(0).get('sku');
      expect(read()).toEqual(['valid']);

      sku?.markAsTouched();
      expect(read()).toEqual(['touched', 'valid']);

      sku?.markAsDirty();
      sku?.setValue('');
      expect(read()).toEqual(['touched', 'dirty', 'invalid']);

      sku?.disable();
      expect(read()).toEqual(['valid']);

      sku?.enable();
      expect(read()).toEqual(['touched', 'dirty', 'invalid']);

      sku?.setValue('a');
      expect(read()).toEqual(['touched', 'dirty', 'valid']);
    });

    it('should read as a disabled control does while it is disabled as a whole', () => {
      const read = states();
      lines.at(0).get('sku')?.markAsTouched();
      lines.at(0).get('sku')?.setValue('');
      expect(read()).toEqual(['touched', 'invalid']);

      lines.disable();

      expect(read()).toEqual(['valid']);
    });

    it('should be valid, and nothing else, with no rows', () => {
      const read = states();

      lines.clear();

      expect(read()).toEqual(['valid']);
    });

    it('should follow an async validator that settles', () => {
      const done = new Subject<null>();
      const read = states();

      lines.at(0).get('sku')?.setAsyncValidators(() => done);
      lines.at(0).get('sku')?.updateValueAndValidity();
      expect(read()).toEqual(['pending']);

      done.next(null);
      done.complete();
      expect(read()).toEqual(['valid']);
    });

    it('should keep its flags when the row that set them is removed', () => {
      const read = states();
      lines.at(0).get('sku')?.markAsTouched();
      lines.at(0).get('sku')?.markAsDirty();

      lines.removeAt(0);

      expect(read()).toEqual(['touched', 'dirty', 'valid']);
    });

    it('should be touched alone by its own markAsTouched()', () => {
      const read = states();

      lines.markAsTouched();

      expect(read()).toEqual(['touched', 'valid']);
      expect(lines.at(0).touched).toBe(false);
    });

    it('should be touched and dirty by a control marked while that one is disabled', () => {
      const read = states();
      const sku = lines.at(0).get('sku');

      sku?.disable();
      sku?.markAsTouched();
      sku?.markAsDirty();

      expect(read()).toEqual(['touched', 'dirty', 'valid']);
    });
  });

  describe('added in an effect (D15)', () => {

    it('should be read after invalidate(), and leave the effect at one run', () => {
      const go = signal(false);
      let runs = 0;
      const read = text(bindText("'' + (tags && tags.length)"));
      const tags = new FormArray([new FormControl('x')]);
      expect(read()).toEqual('undefined');

      effect(() => {
        runs++;
        if (go()) {
          form.addControl('tags', tags);
        }
      }, { injector });
      TestBed.tick();
      go.set(true);
      TestBed.tick();

      read.invalidate();
      expect(read()).toEqual('1');

      tags.push(new FormControl('y'));
      TestBed.tick();
      expect(read()).toEqual('2');
      expect(runs).toEqual(2);
    });

    it('should still refuse a binding made in a computed', () => {
      expect(computed(() => bindText('country'))).toThrow(/NG0602/);
    });
  });

  it('should leave no subscription after destroy()', () => {
    const watchers = (control: AbstractControl): number =>
      (control.valueChanges as unknown as Subject<unknown>).observers.length +
      (control as unknown as { _events: Subject<unknown> })._events.observers.length;

    const binding = bindText('lines$touched + lines.length');
    text(binding)();
    expect(watchers(lines)).toEqual(2);

    binding.destroy();

    expect(watchers(lines)).toEqual(0);
    expect(watchers(form)).toEqual(0);
  });
});
