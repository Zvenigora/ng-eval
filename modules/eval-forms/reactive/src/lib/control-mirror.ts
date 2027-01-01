import { DestroyRef, Injector, Signal, computed, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { type AbstractControl, FormArray, type FormGroup } from '@angular/forms';
import type { SignalContextSource } from '@zvenigora/ng-eval-signals';
import { Observable, Subject, scan, startWith, switchMap, takeUntil } from 'rxjs';
import {
  isPrototypeName,
  isRefusedControl,
  prototypeControlMessage,
  refusedControlMessage,
} from './control-refusals';
import { ControlState, controlState, readStateKey } from './field-state';

/**
 * One key's mirror: the control it currently points at, the channel that
 * re-points it, and the one that ends it.
 *
 * Both channels exist because `toSignal(obs, { injector })` takes its cleanup
 * from that injector's `DestroyRef` and hands back no per-subscription handle.
 * Releasing *one* control's subscription while the injector is still alive
 * therefore has to happen inside the stream, and the two cases need different
 * operators:
 *
 * - **replaced** - `instances` emits, `switchMap` drops the previous inner
 *   subscription and takes the new one. One release, one subscribe.
 * - **removed** - `released` emits and `takeUntil` unsubscribes the chain.
 *   Completing `instances` is *not* enough and the difference is not academic:
 *   `switchMap` completes only once its inner completes too, and
 *   `valueChanges` never does - so the dead control keeps its subscriber. This
 *   is measured, not reasoned; the removal spec fails against the version that
 *   only completed `instances`.
 */
interface ControlChannel {
  control: AbstractControl;
  instances: Subject<AbstractControl>;
  released: Subject<void>;

  /** The states read so far, by name. Absent until the first read of one. */
  states?: Map<ControlState, () => boolean>;

  /** Ticks on each event of the control, once a state of it has been read. */
  ticks?: Signal<number>;
}

/**
 * Reads something of a control, a value or a state, so that a rule which reads
 * it runs again when an event of the control changes it.
 *
 * A rule depends on `seen`, what the control held when it was first read after
 * its last event, and not on the ticks, so an event that leaves it as it was
 * does not run the rule again. The answer handed out is the control's own, and
 * not `seen`'s: it is what `invalidate()` recovers a `{ emitEvent: false }`
 * change by.
 *
 * So after such a change a rule can hold what `seen` does not: a control
 * touched silently and read again reads `true` over a `seen` of `false`. The
 * next event may then bring it back to `false`, which equals the last `seen`
 * and would leave that rule at `true` (`docs/backlog-retired.md` D14). So the
 * first event after such a read counts as a change, whatever it leaves.
 */
const follow = <T>(ticks: Signal<number>, read: () => T): (() => T) => {

  let strayed = false;

  const seen = computed(
    () => {
      ticks();
      return read();
    },
    {
      equal: (last, next) => {
        const same = Object.is(last, next) && !strayed;
        strayed = false;
        return same;
      },
    }
  );

  return () => {

    const last = seen();
    const current = read();

    if (!Object.is(current, last)) {
      strayed = true;
    }

    return current;
  };
};

/**
 * Reads the value of the control that `current` answers with: a `FormArray`'s
 * raw one, which keeps the rows and the controls that are disabled. Its `value`
 * leaves them out, unless the whole of it is disabled, and so moves the rows
 * after them (the Phase 21 plan's D6).
 *
 * `getRawValue()` builds a new array at each call, so the last one is kept, or
 * each read would answer otherwise than the one before it. It is built again
 * once `value` is another object. Angular makes a new `value` for each write
 * that reaches the array, one with `{ emitEvent: false }` and one to a disabled
 * control among them, which is what `invalidate()` recovers a silent write by. A
 * write with `{ onlySelf: true }` does not reach the array, and goes unseen here
 * once a value is kept.
 */
const valueReader = (current: () => AbstractControl): (() => unknown) => {

  let last: { readonly value: unknown; readonly raw: unknown } | undefined;

  return () => {

    const control = current();

    if (!(control instanceof FormArray)) {
      return control.value;
    }

    if (last === undefined || last.value !== control.value) {
      last = { value: control.value, raw: control.getRawValue() };
    }

    return last.raw;
  };
};

/**
 * What `createControlMirror` returns: the values of a group's controls, and the
 * reader of their states.
 */
export interface ControlMirror {

  /** The controls' values, by control name: what `createControlSource` returns. */
  readonly source: SignalContextSource;

  /** Whether a control of that name is mirrored now, whatever its value. Not tracked. */
  readonly holds: (name: string) => boolean;

  /** Whether the group has a control of that name that was refused. Not tracked. */
  readonly refuses: (name: string) => boolean;

  /**
   * The state a name such as `email$touched` names, tracked, or `undefined` for
   * any other key: a lookup of an `EvalContext`, to be asked after the form's.
   */
  readonly readState: (key: unknown) => boolean | undefined;
}

/**
 * Mirrors a `FormGroup`'s controls: their values, whose contract is
 * `createControlSource`'s, and their states (the Phase 7 plan's § 3.3). Not
 * exported from the entry point.
 *
 * **A form that names no state opens no subscription for them.** The first read
 * of any state of a control opens one, to the `events` of that control, and every
 * state of it that any rule reads shares it. It lives as the control's mirror
 * does: it follows a replaced instance, ends with a removed one, and ends with
 * the injector.
 *
 * @param group - as `createControlSource`'s.
 * @param options - `injector` as `createControlSource`'s. `refused`, where it is
 *                  given, has the controls the group holds now checked as later
 *                  ones are: one that is refused is not mirrored, and its
 *                  message is added to the list. `changed` is called after each
 *                  later comparison of the control set, and answers with what it
 *                  refused, which is reported with the mirror's own.
 */
export const createControlMirror = (
  group: FormGroup,
  options: {
    injector: Injector;
    refused?: string[];
    changed?: () => readonly string[];
  }
): ControlMirror => {

  const source: SignalContextSource = {};
  const channels = new Map<string, ControlChannel>();

  // `FormGroup`'s default type argument is `any`, so its `controls` is too.
  // Narrowed once here rather than at four call sites.
  const controls = (): Record<string, AbstractControl> =>
    group.controls as Record<string, AbstractControl>;

  const open = (name: string, control: AbstractControl): void => {

    const channel: ControlChannel = {
      control,
      instances: new Subject<AbstractControl>(),
      released: new Subject<void>(),
    };

    // `startWith` twice, and both are load-bearing. The outer one subscribes
    // the control the key opened with. The inner one emits for the *current*
    // instance on subscribe, so a replacement produces an emission
    // immediately instead of waiting for its first edit - without it a
    // property reading this key would sit on the dead control's value until
    // someone typed into the new one.
    //
    // It counts, because `toSignal` dedupes with `Object.is`: a stream that
    // emitted a constant would tick once and never again, and one that emitted
    // the values would not tick for a value put back after a silent write.
    // Which ticks run a rule again is `follow`'s to say.
    const ticks: Signal<number> = toSignal(
      channel.instances.pipe(
        startWith(control),
        switchMap((instance) =>
          instance.valueChanges.pipe(startWith(undefined))
        ),
        scan((count) => count + 1, 0),
        takeUntil(channel.released)
      ),
      { injector: options.injector, requireSync: true }
    );

    Object.defineProperty(source, name, {
      get: follow<unknown>(ticks, valueReader(() => channel.control)),
      enumerable: true,
      configurable: true,
    });

    // Registered last, after everything that can throw. `toSignal` can
    // (NG0205 from a destroyed injector, NG0601 from a stream that does not
    // emit synchronously), and a channel registered before it would leave
    // `channels` holding a key `source` has no accessor for - which `sync`
    // then reads as "unchanged" forever, so the key is permanently
    // un-mirrored with no path back.
    channels.set(name, channel);
  };

  const close = (name: string, channel: ControlChannel): void => {
    channel.released.next();
    channel.released.complete();
    channel.instances.complete();
    channels.delete(name);
    delete source[name];
  };

  // The controls `sync` has refused and reported, by name, so each is
  // reported once rather than on every later emission. A name leaves the set
  // when its control leaves the group, or when a control under it is mirrored,
  // so a later re-add or swap is reported afresh.
  const reported = new Set<string>();

  // Diffs the key -> instance map against the group's current controls
  // (S 3.5.5). Deleting the entry being visited is safe: `Map` iteration
  // tolerates it.
  //
  // **It answers with what it refused** (`docs/backlog-retired.md` D1). A
  // control added after construction that construction would have refused -
  // a name off `Object.prototype`, which no expression could read, or a nested
  // `FormGroup`, which would reach one as an aggregate value - is not
  // mirrored, and is refused with the message `bindFieldProperties` gives at
  // construction, by one throw of the subscriber below once every other change
  // in this emission has been applied. The throw leaves `group.events`:
  // `addControl` has already returned, rxjs reports it out of band, and the
  // subscription stays open, so later emissions still diff. Measured on this
  // repo's rxjs before the change, with a throw forced out of `open`.
  //
  // `setControl` swapping a nested group in for a mirrored control is refused
  // the same way: the key is closed, then reported as an added one would be. A
  // `FormControl` or a `FormArray` swapped in later is mirrored again.
  const sync = (): string[] => {

    const live = controls();

    for (const name of reported) {
      if (!Object.prototype.hasOwnProperty.call(live, name)) {
        reported.delete(name);
      }
    }

    for (const [name, channel] of channels) {
      // Own-property, never a bare `live[name]` (plan S 3.4.2's rule, applied
      // on this side of the library too). `FormGroup` keeps the caller's
      // object literal and rejects only keys containing a dot, so a
      // server-supplied field named `constructor` or `toString` is legal -
      // and after its control is removed a bare read resolves the
      // *prototype's* value instead of `undefined`. This loop would then take
      // the "replaced" branch and push `Object` down the channel, so the key
      // would never be closed and its ticker would error. The throw that
      // follows lands in that key's own subscriber; written here before 0.3.0
      // as unsubscribing `group.events` and silently ending all diffing, which
      // was false (`docs/backlog-retired.md` D1).
      const replacement: AbstractControl | undefined =
        Object.prototype.hasOwnProperty.call(live, name)
          ? live[name]
          : undefined;

      if (replacement === channel.control) {
        continue;
      }

      // Removed, or swapped by `setControl` for a control construction would
      // have refused, a nested group. Either way the key closes, and a refused
      // replacement is then met by the loop below exactly as an added one is,
      // so it is reported there.
      if (replacement === undefined || isRefusedControl(replacement)) {
        close(name, channel);
        continue;
      }

      channel.control = replacement;
      channel.instances.next(replacement);
    }

    const refused: string[] = [];

    for (const [name, control] of Object.entries(live)) {
      if (channels.has(name)) {
        continue;
      }

      // In construction's order: the name first, then the class.
      const refusal = isPrototypeName(name)
        ? prototypeControlMessage(name)
        : isRefusedControl(control)
          ? refusedControlMessage(name)
          : undefined;

      if (refusal !== undefined) {
        if (!reported.has(name)) {
          reported.add(name);
          refused.push(refusal);
        }
        continue;
      }

      reported.delete(name);
      open(name, control);
    }

    return refused;
  };

  if (options.refused === undefined) {
    for (const [name, control] of Object.entries(controls())) {
      open(name, control);
    }
  } else {
    options.refused.push(...sync());
  }

  // After the channels, deliberately: with the injector missing - which the
  // type forbids but a JavaScript caller can still do - `toSignal` above
  // throws NG0203 naming the injection context, where reading `DestroyRef` off
  // `undefined` first would throw a `TypeError` naming nothing.
  //
  // `group.events` and not `valueChanges`: `setControl` / `addControl` /
  // `removeControl` all reach `updateValueAndValidity`, so the control set
  // changing is observable here.
  //
  // It fires on ordinary interaction too, and on more than one event apiece -
  // value, status, pristine, touched and reset are all `ControlEvent`s - so
  // this runs several O(N) diffs per interaction rather than one. That is the
  // price of not handing the consumer a `rebind()` they will forget to call,
  // and there is no narrower signal available: Angular's collection-change
  // callback is private. Nothing per-node is touched, so eval-core's
  // performance gate is unaffected.
  const destroyRef = options.injector.get(DestroyRef);

  // `untracked`, because the caller that changes the control set may be an
  // `effect`: `open`'s `toSignal` refuses to run in a reactive context, so a
  // control added in one was reported and not mirrored until a later event
  // (`docs/backlog-retired.md` D15). Nor is what the diff reads the effect's to
  // depend on. A row's mirror is opened by `changed`, so the same holds of it.
  const diffing = group.events
    .pipe(takeUntilDestroyed(destroyRef))
    .subscribe(() => {
      const refused = untracked(() => [...sync(), ...(options.changed?.() ?? [])]);

      if (refused.length > 0) {
        throw new Error(refused.join('\n'));
      }
    });

  // `events` and not `statusChanges`: it carries the touched and the dirty
  // changes too. It emits nothing on subscribing, and that is what lets a rule
  // open this from inside its own `computed`, where `toSignal` refuses to run
  // and a signal write throws NG0600. So the instance the channel holds now
  // ticks nothing here, and only a later one, which arrives from `sync`, does.
  const openTicks = (channel: ControlChannel): Signal<number> => {

    const ticks = signal(0);

    channel.instances
      .pipe(
        startWith(channel.control),
        switchMap((instance, index): Observable<unknown> =>
          index === 0 ? instance.events : instance.events.pipe(startWith(undefined))
        ),
        takeUntil(channel.released),
        takeUntilDestroyed(destroyRef)
      )
      .subscribe(() => ticks.update((count) => count + 1));

    return ticks;
  };

  const readState = (key: unknown): boolean | undefined => {

    const named = typeof key === 'string' ? readStateKey(key) : undefined;

    // A mirrored control of the whole name wins, by being there: the form's
    // lookup has answered for it already unless its value is `undefined`, and
    // then the name still is that control's (the Phase 7 plan's R2).
    if (named === undefined || channels.has(key as string)) {
      return undefined;
    }

    const channel = channels.get(named.field);

    if (channel === undefined) {
      return undefined;
    }

    // Reached after the teardown only through a function a rule handed out:
    // there is nothing left to follow. On Angular 19 a destroyed `DestroyRef`
    // throws NG0205 at a registration, which rxjs would report out of band.
    if (diffing.closed) {
      return controlState(channel.control, named.state);
    }

    const ticks = (channel.ticks ??= openTicks(channel));
    const states = (channel.states ??= new Map<ControlState, () => boolean>());

    let read = states.get(named.state);

    if (read === undefined) {
      read = follow(ticks, () => controlState(channel.control, named.state));
      states.set(named.state, read);
    }

    return read();
  };

  const holds = (name: string): boolean => channels.has(name);

  const refuses = (name: string): boolean => reported.has(name);

  return { source, holds, refuses, readState };
};
