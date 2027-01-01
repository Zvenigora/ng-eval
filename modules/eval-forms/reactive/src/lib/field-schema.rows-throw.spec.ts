// A bind that throws after it has made rows, and a row that throws when it comes.
// No schema or form reaches either: the checks that run first refuse what would.
// So the factory is made to throw, in a file of its own, as
// `field-schema.teardown-throw.spec.ts` says why.
let left = Infinity;
const destroys: jest.SpyInstance[] = [];

jest.mock('@zvenigora/ng-eval-signals', () => {
  const actual = jest.requireActual('@zvenigora/ng-eval-signals');

  return {
    ...actual,
    createEvalSignal: (...args: unknown[]) => {
      if (left-- <= 0) {
        throw new Error('made to throw');
      }

      const created = (
        actual.createEvalSignal as (...a: unknown[]) => { destroy: () => void }
      )(...args);

      destroys.push(jest.spyOn(created, 'destroy'));

      return created;
    },
  };
});

import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AbstractControl, FormArray, FormControl, FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';
import { bindFieldProperties } from '../public-api';

const watchers = (control: AbstractControl): number => {
  const own =
    (control.valueChanges as unknown as Subject<unknown>).observers.length +
    (control as unknown as { _events: Subject<unknown> })._events.observers.length;
  const inside =
    control instanceof FormGroup || control instanceof FormArray
      ? Object.values(control.controls as Record<string, AbstractControl>)
      : [];

  return inside.reduce((sum, one) => sum + watchers(one), own);
};

describe('bindFieldProperties - a bind that throws with rows made (Phase 21 step 3)', () => {

  let injector: Injector;
  let form: FormGroup;

  const order = (): FormGroup =>
    new FormGroup({
      lines: new FormArray([
        new FormGroup({ sku: new FormControl('a') }),
        new FormGroup({ sku: new FormControl('b') }),
      ]),
    });

  beforeEach(() => {
    left = Infinity;
    destroys.length = 0;
    TestBed.configureTestingModule({});
    injector = TestBed.inject(Injector);
    form = new FormGroup({ orders: new FormArray([order(), order()]) });
  });

  const bind = () =>
    bindFieldProperties(
      [{
        name: 'orders',
        text: 'orders.length',
        rows: [
          { name: 'x', text: '$index' },
          { name: 'lines', rows: [{ name: 'x', text: 'sku' }] },
        ],
      }],
      form,
      { injector }
    );

  // The form's rule, an order's, its two lines', the other order's, its two.
  it.each([1, 2, 3, 4, 5, 6])('should end everything made before rule %i threw', (made) => {
    left = made;

    expect(bind).toThrow('made to throw');

    expect(destroys).toHaveLength(made);
    for (const destroy of destroys) {
      expect(destroy).toHaveBeenCalledTimes(1);
    }
    expect(watchers(form)).toEqual(0);
  });

  it('should destroy each signal once, in every row, on destroy()', () => {
    const binding = bind();
    expect(destroys).toHaveLength(7);

    binding.destroy();

    for (const destroy of destroys) {
      expect(destroy).toHaveBeenCalledTimes(1);
    }
  });

  it('should end each row and the rest, though a signal of one throws as it ends', () => {
    const binding = bind();
    destroys[2].mockImplementation(() => { throw new Error('at its end'); });

    expect(() => binding.destroy()).toThrow('at its end');

    for (const destroy of destroys) {
      expect(destroy).toHaveBeenCalledTimes(1);
    }
    expect(watchers(form)).toEqual(0);
    expect(binding.fields['orders'].rows?.().length).toEqual(0);
  });
});
