import { type Injector, type Signal, isSignal } from '@angular/core';
import { type RuleEngine, type RuleEngineOptions, createRuleEngine } from '@zvenigora/ng-eval-rules';

/** `createSignalRuleEngine`: the Phase 15 plan's § 3.2. */

/**
 * What `createSignalRuleEngine` takes: the fields of `RuleEngineOptions`, with
 * `facts` optional, and `signals` and `injector`. Any other own key throws, a
 * symbol or a non-enumerable one included, and an own field whose value is
 * `undefined` is absent.
 */
export interface SignalRuleEngineOptions extends Omit<RuleEngineOptions, 'facts'> {
  /**
   * The signals, by name: a plain object with at least one own key, each key a
   * string and enumerable, and each value a signal. Required. It is read once,
   * as the engine is created: a name added, replaced or deleted later changes
   * nothing.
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
  /** An Angular injector, an object with a `get` method. */
  readonly injector?: Injector;
}

/** An engine `createSignalRuleEngine` returned. */
export type SignalRuleEngine = RuleEngine;

const CALLER = 'createSignalRuleEngine';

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

/**
 * Creates a rule engine whose rules read signals, with no rule loaded: an
 * engine `createRuleEngine` makes from the same options, whose facts, unless
 * `facts` is given, are the values of `signals`, by name.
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
 *   `get` method. What `createRuleEngine` throws for its own options passes
 *   through, with its message.
 */
export const createSignalRuleEngine = (options: SignalRuleEngineOptions): SignalRuleEngine => {
  const { signals, injector, facts, ...engine } = readFields(options);
  const entries = readSignals(signals);
  checkInjector(injector);
  // fromEntries defines each name, so that one named __proto__ is a property too.
  const values = (): Record<string, unknown> =>
    Object.fromEntries(entries.map(([name, value]) => [name, value()]));
  return createRuleEngine({ ...engine, facts: facts === undefined ? values : facts } as RuleEngineOptions);
};
