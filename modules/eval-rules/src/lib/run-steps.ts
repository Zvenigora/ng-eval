import { isPlainObject } from './pattern';
import { describeShape } from './rule-context';

/**
 * One run, two drivers (the Phase 16 plan's D8): a run is a generator that
 * yields what it waits for. `runSync` drives one that waits for nothing, and
 * `runAsync` one that may. Internal, not in the barrel.
 */

/** How a wait ended: the value it gave, what it was rejected with, or the signal's `reason`. */
export type Settled =
  | { readonly value: unknown }
  | { readonly error: unknown }
  | { readonly cancelled: unknown };

/** A run's steps: each `yield` hands its driver a value to wait for, and is answered with how the wait ended. */
export type Steps<T> = Generator<unknown, T, Settled>;

/** Drives steps that wait for nothing. A `yield` here is this library's own mistake. */
export const runSync = <T>(steps: Steps<T>): T => {
  const next = steps.next();
  if (!next.done) {
    throw new Error('a synchronous run waited for a value');
  }
  return next.value;
};

/**
 * Makes one call that runs steps up to their next wait, or to their end. An
 * engine marks its running event around it, so that the mark is gone while the
 * steps wait (the Phase 16 plan's D2).
 */
export type Segment = <R>(go: () => R) => R;

const unmarked: Segment = (go) => go();

/**
 * Drives steps that may wait. They start before this returns, so what they
 * throw before their first wait is thrown here, and what they throw after it
 * rejects the promise.
 */
export const runAsync = <T>(
  steps: Steps<T>,
  signal: AbortSignal | undefined,
  segment: Segment = unmarked
): Promise<T> => {
  const first = segment(() => steps.next());
  return first.done ? Promise.resolve(first.value) : resume(steps, first.value, signal, segment);
};

const resume = async <T>(
  steps: Steps<T>,
  waited: unknown,
  signal: AbortSignal | undefined,
  segment: Segment
): Promise<T> => {
  let settled = await settle(waited, signal);
  let next = segment(() => steps.next(settled));
  while (!next.done) {
    settled = await settle(next.value, signal);
    next = segment(() => steps.next(settled));
  }
  return next.value;
};

/**
 * An `await` of its own, so that what a promise's own members throw rejects
 * here, and does not escape `settle`: `Promise.resolve(waited).then(…)` calls
 * an own `then`, and throws what a `constructor` getter does.
 */
const awaited = async (waited: unknown): Promise<unknown> => await waited;

/**
 * Waits for a value, or until the signal is heard to abort, whichever comes
 * first, and then leaves no listener on it. A value given up on is still
 * listened to, so that its later rejection is not an unhandled one. A
 * rejection can come first though the signal has aborted, since a browser runs
 * microtasks between the listeners of a timeout: the run reads the signal
 * again where it would fail.
 */
const settle = (waited: unknown, signal: AbortSignal | undefined): Promise<Settled> =>
  new Promise((resolve) => {
    const end = (settled: Settled): void => {
      signal?.removeEventListener('abort', abort);
      resolve(settled);
    };
    const abort = (): void => end({ cancelled: signal?.reason });
    if (signal?.aborted) {
      abort();
    } else {
      signal?.addEventListener('abort', abort);
    }
    awaited(waited).then(
      (value) => end({ value }),
      (error: unknown) => end({ error })
    );
  });

/**
 * The options of an async run, `{ signal? }`, checked, and the signal they
 * hold. The options are a plain object, so that a signal they inherit, as an
 * `AbortController` passed for them has one, is refused and not left unread.
 * The signal is checked by shape, not by class: one of another realm, as
 * jsdom's is under Jest, is one too (the Phase 16 plan's R10).
 */
export const signalOf = (options: unknown, caller: string): AbortSignal | undefined => {
  if (options === undefined) {
    return undefined;
  }
  if (!isPlainObject(options)) {
    throw new TypeError(`${caller} takes its options as a plain object, { signal? }: this is ${describeShape(options)}.`);
  }
  for (const key of Reflect.ownKeys(options)) {
    if (key !== 'signal') {
      throw new TypeError(`${caller}'s options have no field ${String(key)}: they take signal.`);
    }
  }
  const signal = Object.prototype.hasOwnProperty.call(options, 'signal') ? options['signal'] : undefined;
  if (signal === undefined) {
    return undefined;
  }
  const shape = signal as Partial<AbortSignal> | null;
  if (
    typeof shape !== 'object' ||
    shape === null ||
    typeof shape.aborted !== 'boolean' ||
    typeof shape.addEventListener !== 'function' ||
    typeof shape.removeEventListener !== 'function'
  ) {
    throw new TypeError(`${caller}'s option signal is an AbortSignal: this is ${describeShape(signal)}.`);
  }
  return signal as AbortSignal;
};
