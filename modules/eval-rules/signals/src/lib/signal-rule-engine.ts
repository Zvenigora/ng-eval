import {
  DestroyRef,
  Injector,
  type Signal,
  assertInInjectionContext,
  effect,
  inject,
  isSignal,
  untracked,
} from '@angular/core';
import {
  type RuleEngine,
  type RuleEngineOptions,
  type RuleEngineReport,
  createRuleEngine,
} from '@zvenigora/ng-eval-rules';

/** `createSignalRuleEngine`: the Phase 15 plan's § 3.2. */

/**
 * What `createSignalRuleEngine` takes: the fields of `RuleEngineOptions`, with
 * `facts` optional, and `signals` and `injector`. Any other own key throws, a
 * symbol or a non-enumerable one included, and an own field whose value is
 * `undefined` is absent.
 */
export interface SignalRuleEngineOptions extends Omit<RuleEngineOptions, 'facts'> {
  /**
   * The signals the engine watches, by name: a plain object with at least one
   * own key, each key a string and enumerable, and each value a signal.
   * Required. It is read once, as the engine is created: a name added, replaced
   * or deleted later changes nothing.
   */
  readonly signals: Readonly<Record<string, Signal<unknown>>>;
  /**
   * The facts port, as `RuleEngineOptions` has it. By default, a function that
   * gives a new object, with an own property for each name in `signals` that
   * holds the value its signal has at the call; a signal that throws as it is
   * read is a `facts` that throws. When given, it replaces the default whole: a
   * name in `signals` is a fact only where the facts it returns hold it.
   */
  readonly facts?: RuleEngineOptions['facts'];
  /**
   * The Angular injector the engine watches its signals with, until it is
   * destroyed: an object with a `get` method, which gives a `DestroyRef`. By
   * default, that of the injection context `createSignalRuleEngine` is called
   * in.
   */
  readonly injector?: Injector;
}

/**
 * An engine `createSignalRuleEngine` returned: a `RuleEngine` that also looks
 * at its signals, and emits an event when one has changed.
 *
 * A look reads each signal, compares its value by `Object.is` with the one kept
 * from the looks before, and keeps the new one. When any differ, the engine
 * emits one event, `valueChanged`. The payload is `{ keys }`, the names of those
 * signals, in the order of the `signals` option: a trigger's `match` tests it,
 * and a rule reads `event.payload.keys`. The first look is made as the engine is
 * created, and is no event. What the facts read is not kept. A signal set and
 * set back between two looks is not a change, and neither is an object changed
 * in place.
 *
 * The engine looks:
 * - when Angular runs its effects, after a signal changed;
 * - as `emit` is called, before its event (see `emit`);
 * - at the end of each event and `init()` call, after `onRun`. What it finds
 *   there, such as a value the sink set, is an event caused by the one that
 *   ends, one level deeper in its chain, so `maxDepth` bounds a chain of events
 *   each of which sets, before it ends, the signal that triggers the next.
 *
 * A look made as `onRun` or `onError` is called for an event the loop guard
 * refused, or at the end of that event, keeps what it reads and emits nothing.
 *
 * A signal that throws as a look reads it counts as not changed, and the value
 * kept for it stays. With none kept yet, the first one a look reads is a change.
 * As Angular runs it, the engine's effect throws what the first such signal
 * threw, for Angular to report, unless `onRun` or `onError` threw in the events
 * its look ran, and then it throws that.
 */
export interface SignalRuleEngine extends RuleEngine {
  /**
   * `RuleEngine`'s `emit`, after a look: a signal changed since the last one
   * gives its event first, before `name` is checked. While the engine is idle,
   * that event runs, with what it causes, before this one, each the start of a
   * chain. Of what `onRun` or `onError` throws in the events that run, and the
   * error of a `name` that is refused, the first thrown is thrown, at the end.
   * While the engine runs an event, both are queued, in that order, where
   * `RuleEngine`'s `emit` queues one.
   */
  emit(name: string, payload?: unknown): void;
  /**
   * Ends the watch, as the injector's destruction does: the engine no longer
   * looks at its signals, and still runs what `emit` and `init` give it. A
   * second call does nothing.
   */
  destroy(): void;
}

const CALLER = 'createSignalRuleEngine';

/** The name of the event a look emits. */
const VALUE_CHANGED = 'valueChanged';

/** The value kept for a signal that has thrown each time a look read it. */
const UNREAD: unique symbol = Symbol('unread');

/** Every option, so that one added to `RuleEngineOptions` and not here does not compile. */
const OPTIONS: Readonly<Record<keyof SignalRuleEngineOptions, true>> = {
  signals: true,
  sink: true,
  facts: true,
  functions: true,
  effects: true,
  statements: true,
  colonIdentifiers: true,
  maxDepth: true,
  onConflict: true,
  onRun: true,
  onError: true,
  injector: true,
};

/** Whether a value is an object whose prototype is `Object.prototype` or `null`, as `createRuleEngine` takes one. */
const isPlainObject = (value: unknown): value is Record<PropertyKey, unknown> => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
};

/** The shape of a value, as a message names it. */
const shapeOf = (value: unknown): string => {
  if (value === null || value === undefined) {
    return String(value);
  }
  if (Array.isArray(value)) {
    return 'an array';
  }
  if (typeof value === 'object') {
    return isPlainObject(value) ? 'a plain object' : 'an object that is not plain';
  }
  return `a ${typeof value}`;
};

/**
 * The options, each own field read once: a mistake here is the caller's code,
 * so it throws. What `createRuleEngine` checks is left to it.
 */
const readFields = (options: unknown): Partial<Record<keyof SignalRuleEngineOptions, unknown>> => {
  if (!isPlainObject(options)) {
    throw new TypeError(
      `${CALLER} takes its options as a plain object, { signals, sink, facts?, functions?, effects?, statements?, ` +
      `colonIdentifiers?, maxDepth?, onConflict?, onRun?, onError?, injector? }: this is ${shapeOf(options)}.`
    );
  }
  const keys = Reflect.ownKeys(options);
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(OPTIONS, key)) {
      throw new TypeError(
        `${CALLER}'s options have no field ${String(key)}: they are ${Object.keys(OPTIONS).join(', ')}.`
      );
    }
  }
  // With no prototype, an option read from it is an own field or absent.
  const fields: Record<PropertyKey, unknown> = Object.create(null);
  for (const key of keys) {
    fields[key] = options[key];
  }
  return fields;
};

/** The record of signals, checked, each read once: its names and their signals, in its order. */
const readSignals = (signals: unknown): readonly (readonly [string, Signal<unknown>])[] => {
  if (!isPlainObject(signals)) {
    throw new TypeError(
      `${CALLER}'s option signals is a plain object of signals by name, and required: this is ${shapeOf(signals)}.`
    );
  }
  const entries = Reflect.ownKeys(signals).map((name): readonly [string, Signal<unknown>] => {
    if (typeof name !== 'string') {
      throw new TypeError(
        `${CALLER}'s option signals names a signal by the symbol ${String(name)}: a signal's name is a string.`
      );
    }
    if (!Object.prototype.propertyIsEnumerable.call(signals, name)) {
      throw new TypeError(`${CALLER}'s option signals holds ${name} as a property that is not enumerable.`);
    }
    const value: unknown = signals[name];
    if (!isSignal(value)) {
      throw new TypeError(`${CALLER}'s option signals holds ${name} as ${shapeOf(value)}, not a signal.`);
    }
    return [name, value];
  });
  if (entries.length === 0) {
    throw new TypeError(`${CALLER}'s option signals is empty: it names at least one signal.`);
  }
  return entries;
};

/** Checks that an injector, when there is one, is an object with a `get` method. */
const checkInjector = (injector: unknown): void => {
  if (
    injector !== undefined &&
    (typeof injector !== 'object' || injector === null || typeof (injector as { get?: unknown }).get !== 'function')
  ) {
    throw new TypeError(
      `${CALLER}'s option injector is an Angular injector, an object with a get method: this is ${shapeOf(injector)}` +
      `${typeof injector === 'object' && injector !== null ? ', with no get method' : ''}.`
    );
  }
};

/** The `DestroyRef` an injector gives, checked, since an object with a `get` method may give none. */
const destroyRefOf = (injector: Injector): DestroyRef => {
  const ref: unknown = injector.get(DestroyRef, null);
  if (typeof (ref as DestroyRef | null | undefined)?.onDestroy !== 'function') {
    throw new TypeError(
      `${CALLER}'s option injector is an Angular injector, whose get method gives a DestroyRef: this one's gives ` +
      `${shapeOf(ref)}.`
    );
  }
  return ref as DestroyRef;
};

/** The values of the signals, as a look compares them. */
const watchOf = (entries: readonly (readonly [string, Signal<unknown>])[]) => {
  const last: unknown[] = entries.map(() => UNREAD);
  return {
    /** Reads each signal, untracked, keeps what it read, and gives the names whose value differs. */
    changed: (): readonly string[] =>
      untracked(() =>
        entries
          .filter(([, value], index) => {
            let read: unknown;
            try {
              read = value();
            } catch {
              return false;
            }
            const differs = !Object.is(read, last[index]);
            last[index] = read;
            return differs;
          })
          .map(([name]) => name)
      ),
    /** Reads each signal, tracked, and gives what each one that threw threw, in the order of the record. */
    track: (): readonly unknown[] => {
      const thrown: unknown[] = [];
      for (const [, value] of entries) {
        try {
          value();
        } catch (error) {
          thrown.push(error);
        }
      }
      return thrown;
    },
  };
};

/**
 * Creates a rule engine that watches signals, with no rule loaded: an engine
 * `createRuleEngine` makes from the same options, whose facts, unless `facts`
 * is given, are the values of `signals`, by name, and which emits
 * `valueChanged` when one of them has changed (see `SignalRuleEngine`).
 *
 * It is called in an injection context, or with `injector`. The engine watches
 * until that injector is destroyed, or `destroy()` is called.
 *
 * @param options `signals`, the signals by name, and `sink`, the commit port,
 *   each required; `facts`, which replaces the default facts; `injector`; and
 *   the other options of `createRuleEngine`, which it hands on
 * @returns the engine, frozen
 * @throws TypeError for options that are not a plain object, or that hold an
 *   own key it does not define, a symbol or a non-enumerable one included; for
 *   `signals` that is not a plain object, absent included, that is empty, that
 *   has a symbol or a non-enumerable own key, or that holds a value that is not
 *   a signal; and for an `injector` that is present and is not an object with a
 *   `get` method, or whose `get` returns no `DestroyRef`. What
 *   `createRuleEngine` throws for its own options passes through, with its
 *   message, and so does what the `injector`'s `get` throws.
 * @throws what Angular throws for an effect it cannot create, as outside an
 *   injection context with no `injector`, or inside a `computed` or an effect
 */
export const createSignalRuleEngine = (options: SignalRuleEngineOptions): SignalRuleEngine => {
  const { signals, injector, facts, onRun, ...rest } = readFields(options);
  const entries = readSignals(signals);
  checkInjector(injector);
  const watch = watchOf(entries);
  // The first look, which is no event.
  watch.changed();
  let watching = true;
  let running = false;

  // Every call that starts the engine is made here, so that `running` says
  // whether an emit is queued, and none subscribes an effect of the host's to
  // what the facts read.
  const start = (call: () => void): void => {
    if (running) {
      call();
      return;
    }
    running = true;
    try {
      untracked(call);
    } finally {
      running = false;
    }
  };

  const look = (): void => {
    const keys = watching ? watch.changed() : [];
    if (keys.length === 0) {
      return;
    }
    const payload = Object.freeze({ keys: Object.freeze(keys) });
    if (!running) {
      start(() => engine.emit(VALUE_CHANGED, payload));
      return;
    }
    try {
      engine.emit(VALUE_CHANGED, payload);
    } catch {
      // Queued while the engine runs, an emit of a valid name throws in one
      // case, a callback of an event the loop guard refused: what was written
      // there is read above, and is no event.
    }
  };

  // fromEntries defines each name, so that one named __proto__ is a property too.
  const values = (): Record<string, unknown> =>
    Object.fromEntries(entries.map(([name, value]) => [name, value()]));
  // One look as each event ends, after its last callback, and not one after
  // each call of the sink: a workflow calls the sink for each of its nodes'
  // batches, and events that each caused several would multiply at each depth.
  // They do when the sink calls emit for each batch, since emit looks first.
  const reported = (report: RuleEngineReport): void => {
    try {
      (onRun as RuleEngineOptions['onRun'])?.(report);
    } finally {
      look();
    }
  };
  const engine = createRuleEngine({
    ...rest,
    facts: facts === undefined ? values : facts,
    onRun: onRun === undefined || typeof onRun === 'function' ? reported : onRun,
  } as RuleEngineOptions);

  if (injector === undefined) {
    assertInInjectionContext(createSignalRuleEngine);
  }
  const host = injector === undefined ? inject(Injector) : (injector as Injector);
  const destroyRef = destroyRefOf(host);
  const watcher = effect(
    () => {
      const thrown = watch.track();
      look();
      if (thrown.length > 0) {
        throw thrown[0];
      }
    },
    { injector: host }
  );
  const forget = destroyRef.onDestroy(() => {
    watching = false;
  });

  return Object.freeze({
    load: engine.load,
    emit: (name: string, payload?: unknown): void => {
      const thrown: unknown[] = [];
      for (const step of [look, () => start(() => engine.emit(name, payload))]) {
        try {
          step();
        } catch (error) {
          thrown.push(error);
        }
      }
      if (thrown.length > 0) {
        throw thrown[0];
      }
    },
    init: (): void => start(() => engine.init()),
    destroy: (): void => {
      if (watching) {
        watching = false;
        forget();
        watcher.destroy();
      }
    },
  });
};
