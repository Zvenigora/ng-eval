import { DestroyRef, Injector, Signal, computed, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import type { AbstractControl, FormGroup } from '@angular/forms';
import type { SignalContextSource } from '@zvenigora/ng-eval-signals';
import { Observable, Subject, startWith, switchMap, takeUntil } from 'rxjs';
import {
  isNotFormControl,
  isPrototypeName,
  nonFormControlMessage,
  prototypeControlMessage,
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
  states?: Map<ControlState, WatchedState>;

  /** Ticks on each event of the control, once a state of it has been read. */
  ticks?: Signal<number>;
}

/** One state of one control, as the rules that read it depend on it. */
interface WatchedState {

  /** The state after the control's last event. Its value is never handed out. */
  readonly seen: Signal<boolean>;

  /** Whether a read has answered otherwise than `seen` since it last ran. */
  strayed: boolean;
}

/**
 * What `createControlMirror` returns: the values of a group's controls, and the
 * reader of their states.
 */
export interface ControlMirror {

  /** The controls' values, by control name: what `createControlSource` returns. */
  readonly source: SignalContextSource;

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
 * @param options - as `createControlSource`'s.
 */
export const createControlMirror = (
  group: FormGroup,
  options: { injector: Injector }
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
    // the control the key opened with. The inner one replays the *current*
    // instance's value on subscribe, so a replacement produces an emission
    // immediately instead of waiting for its first edit - without it a
    // property reading this key would sit on the dead control's value until
    // someone typed into the new one.
    //
    // The signal's own value is never read; it is a change ticker. It still
    // has to carry values, because `toSignal` dedupes with `Object.is` and a
    // stream emitting a constant would tick once and never again.
    const changed: Signal<unknown> = toSignal(
      channel.instances.pipe(
        startWith(control),
        switchMap((instance) =>
          instance.valueChanges.pipe(startWith(instance.value))
        ),
        takeUntil(channel.released)
      ),
      { injector: options.injector, requireSync: true }
    );

    Object.defineProperty(source, name, {
      get: () => {
        changed();
        return channel.control.value;
      },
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
  // **It can throw, and only at its end** (`docs/backlog-retired.md` D1). A
  // control added after construction that construction would have refused -
  // a name off `Object.prototype`, which no expression could read, or a nested
  // `FormGroup` or `FormArray`, which would reach one as an aggregate value -
  // is not mirrored, and is refused with the message `bindFieldProperties`
  // gives at construction, by one throw once every other change in this
  // emission has been applied. The throw leaves the `group.events` subscriber:
  // `addControl` has already returned, rxjs reports it out of band, and the
  // subscription stays open, so later emissions still diff. Measured on this
  // repo's rxjs before the change, with a throw forced out of `open`.
  //
  // `setControl` swapping a nested group or a `FormArray` in for a mirrored
  // control is refused the same way: the key is closed, then reported as an
  // added one would be. A `FormControl` swapped back later is mirrored again.
  const sync = (): void => {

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
      // have refused - a nested group or a `FormArray`. Either way the key
      // closes, and a refused replacement is then met by the loop below
      // exactly as an added one is, so it is reported there.
      if (replacement === undefined || isNotFormControl(replacement)) {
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
        : isNotFormControl(control)
          ? nonFormControlMessage(name)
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

    if (refused.length > 0) {
      throw new Error(refused.join('\n'));
    }
  };

  for (const [name, control] of Object.entries(controls())) {
    open(name, control);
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

  const diffing = group.events
    .pipe(takeUntilDestroyed(destroyRef))
    .subscribe(() => sync());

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

  // A rule depends on `seen`, not on the ticks, so an event that leaves the
  // state as it was does not run the rule again.
  //
  // `strayed` is the exception. A `{ emitEvent: false }` change reaches no
  // `seen`, so after one a rule can hold what `seen` does not: touched silently
  // and read again, it holds `true` over a `seen` of `false`. The next event
  // may then bring the control back to `false`, which equals the last `seen`
  // and would leave that rule at `true`. So the first event after such a read
  // counts as a change, whatever it leaves.
  const watch = (
    channel: ControlChannel,
    ticks: Signal<number>,
    state: ControlState
  ): WatchedState => {

    const watched: WatchedState = {
      strayed: false,
      seen: computed(
        () => {
          ticks();
          return controlState(channel.control, state);
        },
        {
          equal: (last, next) => {
            const same = last === next && !watched.strayed;
            watched.strayed = false;
            return same;
          },
        }
      ),
    };

    return watched;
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
    const states = (channel.states ??= new Map<ControlState, WatchedState>());

    let watched = states.get(named.state);

    if (watched === undefined) {
      watched = watch(channel, ticks, named.state);
      states.set(named.state, watched);
    }

    const seen = watched.seen();

    // The control's own answer, as a value is: it is what `invalidate()`
    // recovers a `markAsTouched({ emitEvent: false })` by.
    const current = controlState(channel.control, named.state);

    if (current !== seen) {
      watched.strayed = true;
    }

    return current;
  };

  return { source, readState };
};
