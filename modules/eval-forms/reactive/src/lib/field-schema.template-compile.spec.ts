// A template is compiled at bind and never on a read
// (`docs/forms/phase-18-plan.md` § 3.3, step 4): a delegating `jest.mock` of
// `eval-template`'s barrel counts the calls of `compileTemplate`, as
// `eval-template`'s `render-template.parse-count.spec.ts` counts `eval-core`'s
// `parse`. The count is declared before the mock under a name starting
// `mock`, since the factory hoists above every declaration and reads it only
// when a call runs. `jest.mock` hoists to file scope, so the row has a file of
// its own.
let mockCompiles = 0;

jest.mock('@zvenigora/ng-eval-template', () => {
  const actual = jest.requireActual<typeof import('@zvenigora/ng-eval-template')>(
    '@zvenigora/ng-eval-template'
  );

  return {
    ...actual,
    compileTemplate: (...args: Parameters<typeof actual.compileTemplate>) => {
      mockCompiles += 1;
      return actual.compileTemplate(...args);
    },
  };
});

import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AbstractControl, FormControl, FormGroup } from '@angular/forms';
import { bindFieldProperties } from '../public-api';

describe('bindFieldProperties - a template compiled once (Phase 18 step 4)', () => {

  let injector: Injector;

  beforeEach(() => {
    mockCompiles = 0;
    TestBed.configureTestingModule({});
    injector = TestBed.inject(Injector);
  });

  it('should compile each template at bind, and none on a read', () => {
    const form = new FormGroup<{ [key: string]: AbstractControl }>({
      country: new FormControl('CA'),
      age: new FormControl(30),
    });

    const binding = bindFieldProperties(
      [
        { name: 'country', template: '{{ country }}' },
        { name: 'age', template: '{{ age }}' },
      ],
      form,
      { injector }
    );

    // At least one compile a template, so the mock is seen to count; the bind
    // may compile more, which the reads below do not.
    const atBind = mockCompiles;

    expect(atBind).toBeGreaterThanOrEqual(2);

    expect(binding.fields['country'].template?.()).toBe('CA');

    form.controls['country'].setValue('US');

    expect(binding.fields['country'].template?.()).toBe('US');

    binding.fields['age'].template?.invalidate();

    expect(binding.fields['age'].template?.()).toBe('30');
    expect(mockCompiles).toBe(atBind);

    binding.destroy();
  });
});
