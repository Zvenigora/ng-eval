import type { Injector } from '@angular/core';
import type { FormGroup } from '@angular/forms';
import type { SignalContextSource } from '@zvenigora/ng-eval-signals';
import { createControlMirror } from './control-mirror';

/**
 * Builds the form-wide source of an expression context from a `FormGroup`.
 *
 * One mirror **per control, never per group** (plan S 3.5.1). A disabled
 * control is excluded from its parent's aggregate value and there is no
 * `rawValueChanges` to go with `getRawValue()`, so a group-backed mirror would
 * lose a field the moment anything disabled it - and this library computes
 * disablement, so one field's rule would silently blank the value every *other*
 * field's rules resolve against. A control's own `valueChanges` keeps emitting
 * regardless of its enabled state.
 *
 * **The record holds live values behind accessors, not the mirrored signals**
 * (S 3.5.5). Each key is an enumerable accessor that reads its change-signal -
 * which is what a surrounding `computed()` records as a dependency, per key -
 * and then answers with the control's *current* value. Reading the control
 * rather than the signal is what makes `invalidate()` a working hatch for
 * trap 3: a `{ emitEvent: false }` write leaves the change-signal stale, and a
 * record that handed out that signal would have nothing to recover, however
 * often it was re-evaluated.
 *
 * **One entry per key, for the life of that key** (S 3.5.5). A replaced control
 * instance re-points its channel; it does not get a new accessor or a new
 * signal. Building fresh ones would leave every property that had already read
 * the key tracking the *dead* control's signal - frozen at its last value, for
 * the life of the binding, which is the failure trap 5 exists to prevent
 * reappearing one layer up. A replacement by a nested `FormGroup` ends the key
 * instead, as a removal does - see `sync`, in `control-mirror.ts`.
 *
 * **The returned record must be passed by reference, never spread or cloned.**
 * `{ ...source }` flattens the accessors to the values they happened to hold,
 * so the copy records no dependency and every property over it freezes at its
 * first value with no error. The type - `Record<string, unknown>` - gives no
 * hint of this, and phase-3-plan S 9.2 describes composing sources by
 * spreading, which is why it is said here.
 *
 * **`invalidate()` covers a stale *value*, not a suppressed *control-set*
 * change.** Trap 3's hatch works because the accessor re-reads the control, so
 * re-running the walk recovers. `setControl` / `addControl` / `removeControl`
 * with `{ emitEvent: false }` suppress `group.events` instead, so `sync` never
 * runs and the channel still points at the dead instance - there is nothing
 * for a re-run to recover, in the same structural sense that rules out a
 * signal-valued record. Current behaviour, pinned here rather than fixed:
 * the observable is the only signal there is.
 *
 * **The record holds the controls' values only.** The states of a control, which
 * a rule of `bindFieldProperties` reads by names such as `email$touched`, are not
 * in it.
 *
 * **A `FormArray` is held as its raw value**, every row of it, the disabled ones
 * too, and as the same object until Angular makes the array's `value` anew, as
 * each write that reaches the array does (the Phase 21 plan's D6, R13).
 *
 * @param group - A `FormGroup` of `FormControl`s and `FormArray`s. A nested group
 *                is out of scope.
 * @param options - `injector` scopes every subscription here to the form's
 *                  lifetime; it is required rather than optional because an
 *                  explicit injector means no `DestroyRef` auto-teardown, and
 *                  an optional one would silently vary that (plan S 3.7).
 */
export const createControlSource = (
  group: FormGroup,
  options: { injector: Injector }
): SignalContextSource => createControlMirror(group, options).source;
