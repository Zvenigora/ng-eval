import { AbstractControl, FormArray, FormControl } from '@angular/forms';

/**
 * The reasons a control is refused, shared by `field-schema.ts`'s
 * checks at construction, and `control-mirror.ts`'s and `row-binding.ts`'s for a
 * control added later, so a consumer meets the same words either way and the
 * checks cannot drift apart. Not exported from the entry point.
 */

/**
 * Whether `name` is an own property of `Object.prototype` - `constructor`,
 * `toString`, `__proto__` and the rest of the twelve. A field or control of
 * such a name is unreadable through any expression: `EvalContext.get` reads
 * the empty field source with a bare property access before the mirror, so
 * the name resolves to the prototype's value, a truthy function.
 */
export const isPrototypeName = (name: string): boolean =>
  Object.prototype.hasOwnProperty.call(Object.prototype, name);

/** The message a control named off `Object.prototype` is refused with. */
export const prototypeControlMessage = (name: string): string =>
  `Control '${name}' is a member of Object.prototype and cannot be read by any ` +
  `expression: the name resolves to the prototype's value before the form is ` +
  `ever consulted. Rename the control.`;

/**
 * Whether a control is of a class this adapter does not mirror: a nested
 * `FormGroup`, which would reach an expression as its *aggregate value* where a
 * field's value was expected. A `FormArray` is mirrored, as the value of every
 * row it has (the Phase 21 plan's D6 and D8).
 */
export const isRefusedControl = (control: AbstractControl): boolean =>
  !(control instanceof FormControl || control instanceof FormArray);

/** The message a nested group is refused with. */
export const refusedControlMessage = (name: string): string =>
  `Control '${name}' is not a FormControl or a FormArray. Nested groups are out of scope.`;

/** The message for a control that is not an array, where the schema gives its name `rows`. */
export const notRowsMessage = (name: string): string =>
  `Control '${name}' is not a FormArray, and the schema gives it rows.`;

/** The message for a row that is not a group, where the schema gives `rows`. */
export const notARowMessage = (name: string, index: number): string =>
  `Row ${index} of '${name}' is not a FormGroup, and the schema gives '${name}' rows.`;
