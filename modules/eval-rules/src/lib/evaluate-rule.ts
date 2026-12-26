import {
  EvalState,
  call,
  compile,
  createDependencyTracker,
  defaultParserOptions,
  parse,
  type EvalContext,
  type stateCallback,
} from '@zvenigora/ng-eval-core';
import {
  compiledRuleInternals,
  type CompiledExpression,
  type CompiledRule,
  type CompiledRuleInternals,
  type RuleLabel,
} from './compile-rule';
import { matchesPattern } from './pattern';
import { checkFacts, createRuleContext, describeShape } from './rule-context';
import type { RuleEffect, RuleInput, RuleResult, RuleStatus } from './rule-result';
import type { RuleTrace, RuleTraceEntry } from './rule-trace';
import { type Settled, type Steps, runAsync, runSync, signalOf } from './run-steps';

/**
 * `evaluateRule` and `evaluateInit`: the Phase 12 plan's § 3.5, each numbered
 * line of which a row of `evaluate-rule.spec.ts` holds; and
 * `evaluateRuleAsync`, the same run with its waits (the Phase 16 plan's R1 to
 * R5, R15 and R16), whose rows are in `evaluate-rule-async.spec.ts`.
 */

const INPUT_KEYS: ReadonlySet<string> = new Set(['facts', 'event', 'functions', 'run']);

/**
 * What a run binds as `run` when its input gives none: no member, so
 * `run.<name>` reads `undefined`, unless `eval-core` refuses the name, as it
 * refuses `toString`, and then the run fails; and a fact named `run` is not
 * reached (the Phase 14 plan's R6 and R9).
 */
const NO_RUN: Readonly<Record<string, never>> = Object.freeze(Object.create(null) as Record<string, never>);

/**
 * A run's own failure, as opposed to what an expression threw: a promise, a
 * strict decision, or a scope a host function popped. For a promise, its
 * `cause` is the promise, so a host can still handle a rejection: it reads
 * the result in the same turn, before the rejection is unhandled.
 */
class RuleRunError extends Error {
  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'RuleRunError';
    Object.setPrototypeOf(this, RuleRunError.prototype);
    if (cause !== undefined) {
      Object.defineProperty(this, 'cause', { value: cause, configurable: true, writable: true });
    }
  }
}

/** Thrown inside a run whose signal aborted, and caught by it: no host code sees one. */
class RunCancelled {
  constructor(readonly reason: unknown) {}
}

/**
 * Refuses a rule with an `await` where the run cannot wait: nothing of it
 * runs. An inactive rule is not refused, as it runs nothing.
 */
export const refuseAwaits = (internals: CompiledRuleInternals, caller: string, instead: string): void => {
  if (internals.active && internals.awaits) {
    throw new TypeError(
      `${caller} waits for nothing, and a calculation of the rule ${JSON.stringify(internals.id)} is an await: ` +
      `${instead} runs it.`
    );
  }
};

/** `settled()`, compiled once, at the first wait that needs it. */
let settledCall: stateCallback | undefined;

/**
 * What a wait gave, handed back through a walk of its own, as the result of a
 * call: what `eval-core` refuses there, `eval` for one, it then refuses here
 * too, with the same error (the Phase 16 plan's R4). A value that arrives in a
 * promise is otherwise seen by no walk before a later field reads it.
 */
const throughWalk = (value: unknown): unknown => {
  settledCall ??= compile(parse('settled()', { ...defaultParserOptions }) as Parameters<typeof compile>[0]);
  const context = createRuleContext({});
  context.push({ settled: () => value });
  return call(settledCall, EvalState.fromContext(context, { maxTraceItems: 0 }));
};

/** What a field gave, or what it threw. */
type Outcome = { readonly value: unknown } | { readonly error: unknown };

/** One field's walk: how it ended, and its trace entry but for that. */
interface Walked {
  readonly outcome: Outcome;
  readonly entry: (outcome: Outcome) => RuleTraceEntry;
}

/**
 * The input, checked: § 3.5 line 2. Exported to `rule-engine.ts`, not from the
 * barrel: the engine hands an `onError` run the input its rules ran with.
 */
export interface CheckedInput {
  readonly facts: Record<string, unknown>;
  readonly event: unknown;
  readonly functions: Readonly<Record<string, unknown>>;
  /** The input's `run`, copied, frozen and with a null prototype; absent when it gave none. */
  readonly run?: Readonly<Record<string, unknown>>;
}

/** What an `onError` item reads as `error` (D10): frozen, the thrown value not in it. */
export interface OnErrorValue {
  readonly phase: 'evaluate' | 'commit';
  readonly message: string;
}

/**
 * The compiled form behind a handle, or a `TypeError` for any other value (N3,
 * step 3's review). Exported to `rule-test.ts`, not from the barrel.
 */
export const internalsOf = (rule: unknown, caller: string): CompiledRuleInternals => {
  const internals =
    typeof rule === 'object' && rule !== null ? compiledRuleInternals(rule as CompiledRule) : undefined;
  if (internals === undefined) {
    throw new TypeError(`${caller} takes a rule compileRule returned: this is ${describeShape(rule)}.`);
  }
  return internals;
};

/**
 * The input's checks, before any field runs (§ 3.5 line 2): a failure is the
 * caller's error, not the rule's, so it throws. The input is an object of the
 * keys `RuleInput` names (P-1, as `compileRule` throws for an option it does
 * not define): every own key is checked, a symbol or a non-enumerable one
 * included, and a field it inherits throws, so each is read as an own
 * property (P-1, step 4's ninth and tenth reviews, M-1); the facts are a plain
 * object (§ 8 q7); the functions are exactly the declared ones, each a
 * function, every own key of them checked (§ 8 q6); and `run`, when given, is
 * a plain object, whose own enumerable properties are read once, here, into a
 * frozen copy (the Phase 14 plan's R6 and R15).
 */
const checkInput = (internals: CompiledRuleInternals, input: unknown, caller: string): CheckedInput => {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new TypeError(
      `${caller} takes an input object, { facts, event?, functions?, run? }: this is ${describeShape(input)}.`
    );
  }
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== 'string' || !INPUT_KEYS.has(key)) {
      throw new TypeError(`${caller}'s input has no field ${String(key)}: it takes facts, event, functions and run.`);
    }
  }
  for (const key of INPUT_KEYS) {
    if (key in input && !Object.prototype.hasOwnProperty.call(input, key)) {
      throw new TypeError(`${caller}'s input inherits its field ${key}: give each field as an own property.`);
    }
  }
  const own = (key: string): unknown =>
    Object.prototype.hasOwnProperty.call(input, key) ? (input as Record<string, unknown>)[key] : undefined;
  const facts = checkFacts(own('facts'), caller);
  const functions = own('functions') ?? {};
  if (typeof functions !== 'object' || functions === null || Array.isArray(functions)) {
    throw new TypeError(
      `${caller}'s functions are an object of implementations by name: these are ${describeShape(functions)}.`
    );
  }
  const implementations = functions as Readonly<Record<string, unknown>>;
  // Each implementation is read once, checked and copied in that reading: a
  // host getter that answers differently later cannot change what the run
  // calls (step 4's twelfth review, a note).
  const copied: Record<string, unknown> = {};
  for (const name of internals.functions) {
    if (!Object.prototype.hasOwnProperty.call(implementations, name)) {
      throw new TypeError(`The function ${name} was declared to compileRule, and has no implementation.`);
    }
    const implementation = implementations[name];
    if (typeof implementation !== 'function') {
      throw new TypeError(`The implementation of ${name} is ${describeShape(implementation)}, not a function.`);
    }
    copied[name] = implementation;
  }
  const declared = new Set(internals.functions);
  for (const name of Reflect.ownKeys(implementations)) {
    if (typeof name !== 'string' || !declared.has(name)) {
      throw new TypeError(`The function ${String(name)} has an implementation, and was not declared to compileRule.`);
    }
  }
  const given = own('run');
  if (given === undefined) {
    return { facts, event: own('event'), functions: copied };
  }
  if (typeof given !== 'object' || given === null || Object.getPrototypeOf(given) !== Object.prototype) {
    throw new TypeError(
      `${caller} takes a run that is a plain object, whose prototype is Object.prototype: this is ${describeShape(given)}.`
    );
  }
  // Read once, as the functions are: a host getter, or a host function the
  // run calls, cannot change what a later field reads as run.<name>.
  const run: Record<string, unknown> = Object.create(null);
  for (const name of Object.keys(given)) {
    run[name] = (given as Record<string, unknown>)[name];
  }
  return { facts, event: own('event'), functions: copied, run: Object.freeze(run) };
};

const result = (
  status: RuleStatus,
  calc: Record<string, unknown>,
  labels: Record<string, RuleLabel>,
  effects: readonly RuleEffect[],
  exports: Record<string, unknown>,
  trace: RuleTrace,
  error?: { readonly thrown: unknown }
): RuleResult =>
  Object.freeze({
    status,
    calc: Object.freeze(calc),
    labels: Object.freeze(labels),
    effects: Object.freeze(effects),
    exports: Object.freeze(exports),
    trace,
    ...(error === undefined ? {} : { error: error.thrown }),
  });

/** A trace of the entries given, frozen with them. */
const traceOf = (rule: string, entries: RuleTraceEntry[]): RuleTrace =>
  Object.freeze({ rule, entries: Object.freeze(entries) });

const nothing = (): Record<string, never> => Object.create(null) as Record<string, never>;

/** One run's state: the context, its pushed scope, and what the fields give. */
class Run {
  readonly calc: Record<string, unknown> = Object.create(null);
  readonly labels: Record<string, RuleLabel> = Object.create(null);
  readonly effects: RuleEffect[] = [];
  /** Each export's value by name, once `exportValues` has run. */
  readonly exports: Record<string, unknown> = Object.create(null);
  /** The trace's entries, in the order the run reached them (§ 3.6). */
  readonly entries: RuleTraceEntry[] = [];
  /** The run's start, the one clock read each entry's `at` is measured from. */
  private readonly start = performance.now();
  private readonly context: EvalContext;
  private readonly scope: Record<string, unknown>;
  private readonly depth: number;
  private readonly fieldDepth: number;

  constructor(
    private readonly internals: CompiledRuleInternals,
    input: CheckedInput,
    error?: OnErrorValue,
    private readonly signal?: AbortSignal
  ) {
    this.context = createRuleContext(input.facts);
    // § 3.5 line 3: one pushed scope holding `calc`, `event`, `run`, the host's
    // functions as given (§ 8 q13) and one recorder per effect. A scope pushed
    // with `push` answers before the facts, which a namespace does not
    // (finding 6). It is a plain object, not a null-prototype one: `eval-core`
    // reads a context only when it is an instance of this realm's `Object`
    // (finding 18), and a null-prototype scope read as empty. `calc` itself is
    // null-prototype: it is read by member, which any object answers.
    const scope: Record<string, unknown> = {};
    scope['calc'] = this.calc;
    scope['event'] = input.event;
    scope['run'] = input.run ?? NO_RUN;
    // `error` is bound for an `onError` run alone: `compileRule` refuses a
    // read of it anywhere else.
    if (error !== undefined) {
      scope['error'] = error;
    }
    for (const name of internals.functions) {
      scope[name] = input.functions[name];
    }
    for (const name of internals.effects) {
      scope[name] = this.recorder(name);
    }
    this.scope = scope;
    this.depth = this.context.scopes.length;
    this.context.push(scope);
    this.fieldDepth = this.context.scopes.length;
  }

  /** A recorder appends `{ name, args }` and returns `undefined` (§ 8 q8, q9). */
  private recorder(name: string): (...args: unknown[]) => undefined {
    const effects = this.effects;
    return (...args: unknown[]): undefined => {
      effects.push(Object.freeze({ name, args: Object.freeze(args) }));
      return undefined;
    };
  }

  /**
   * One field: one walk on a state of its own (§ 3.5 line 4), then an unwind
   * of the scope stack to the run's depth, since a host function can strand a
   * scope (finding 22). A state per field is what makes a `calc` value
   * replaceable and not mutable (finding 16). The trace `eval-core` records
   * on every state is kept only under `debug` (finding 23).
   *
   * Its trace entry (§ 3.6) is made for a field that throws too, and written
   * by the caller, once the field has ended: one clock read for `at`, and, under the rule's `debug`
   * only, one dependency tracker on the field's state, installed before the
   * walk, for the names it read (finding 19; step 5's timing, 12.5e), and
   * removed as the walk ends, before the entry: a function the
   * field gave re-enters the walk on this state when it is called later, and
   * would otherwise keep the hook and its tracker reading. `eval-core`'s trace
   * is copied, not frozen in place, for the same reason: that later walk
   * pushes to that array.
   */
  private walk(expression: CompiledExpression): Walked {
    const at = performance.now() - this.start;
    const debug = this.internals.debug;
    const state = EvalState.fromContext(this.context, debug ? {} : { maxTraceItems: 0 });
    const tracker = debug ? createDependencyTracker() : undefined;
    const off = tracker?.install(state.hooks);
    let outcome: Outcome;
    try {
      outcome = { value: call(expression.run, state) };
    } catch (thrown) {
      outcome = { error: thrown };
    }
    off?.();
    while (this.context.scopes.length > this.fieldDepth) {
      this.context.pop();
    }
    const read = tracker
      ? {
          namesRead: Object.freeze([...tracker.dependencies]),
          evalTrace: Object.freeze(Array.from(state.result.trace)),
          evalTraceTruncated: state.result.traceTruncated,
        }
      : undefined;
    return {
      outcome,
      entry: (ended) => Object.freeze({ kind: 'field' as const, path: expression.path, ...ended, at, ...read }),
    };
  }

  /** Writes a field's entry, and gives its value, or throws what it threw or was refused with. */
  private ended(expression: CompiledExpression, walked: Walked, outcome: Outcome): unknown {
    this.entries.push(walked.entry(outcome));
    if ('error' in outcome) {
      throw outcome.error;
    }
    // By identity, not depth alone: a host function that pops and pushes
    // leaves the depth as it was and the rule's scope gone. `asArray` lists
    // the stack top first.
    const stack = this.context.scopes.asArray();
    if (stack.length < this.fieldDepth || stack[stack.length - this.fieldDepth] !== this.scope) {
      throw new RuleRunError(
        `The field ${expression.path} popped the rule's own scope: a host function popped below the depth it was called at.`
      );
    }
    return outcome.value;
  }

  /**
   * A field the run does not wait for. A value that is an instance of
   * `Promise` fails the run (§ 8 q14; the Phase 16 plan's R3).
   */
  field(expression: CompiledExpression): unknown {
    const walked = this.walk(expression);
    const value = this.ended(expression, walked, walked.outcome);
    if (value instanceof Promise) {
      throw new RuleRunError(
        `The field ${expression.path} gave a Promise, and a run waits only for a calculation whose whole value is ` +
        `an await, compiled under asyncCalculations.`,
        value
      );
    }
    return value;
  }

  /**
   * A calculation whose value is an `await`: the walk gives the operand, the
   * driver waits for it, and the entry is written when the wait has ended.
   * What was awaited is given as it is, not copied, and not searched for
   * promises (the Phase 16 plan's R4 and R16).
   */
  private *awaited(expression: CompiledExpression): Steps<unknown> {
    const walked = this.walk(expression);
    if ('error' in walked.outcome) {
      return this.ended(expression, walked, walked.outcome);
    }
    const settled: Settled = yield walked.outcome.value;
    if ('cancelled' in settled) {
      this.entries.push(walked.entry({ error: settled.cancelled }));
      throw new RunCancelled(settled.cancelled);
    }
    let outcome: Outcome = settled;
    if ('value' in settled) {
      try {
        outcome = { value: throughWalk(settled.value) };
      } catch (refused) {
        outcome = { error: refused };
      }
    }
    return this.ended(expression, walked, outcome);
  }

  /** Ends the run when its signal has aborted. */
  heed(): void {
    if (this.signal?.aborted) {
      throw new RunCancelled(this.signal.reason);
    }
  }

  /**
   * § 3.5 lines 6 to 8: the step list, in order. A `'matched'` entry's path
   * (§ 3.6) is the case's own, which `compileRule` gave it. The signal is
   * read after each calculation (the Phase 16 plan's R11).
   */
  *steps(): Steps<void> {
    for (const step of this.internals.steps) {
      switch (step.kind) {
        case 'assign':
          if (step.when === undefined || this.field(step.when)) {
            this.calc[step.name] = step.value.awaits ? yield* this.awaited(step.value) : this.field(step.value);
            this.heed();
          } else {
            this.entries.push(Object.freeze({ kind: 'skipped' as const, path: step.value.path }));
          }
          break;
        case 'decide': {
          const matched = step.cases.find((each) => each.if === undefined || !!this.field(each.if));
          if (matched !== undefined) {
            this.entries.push(Object.freeze({ kind: 'matched' as const, path: matched.path }));
            this.labels[step.name] = matched.label;
          } else if (step.strict) {
            throw new RuleRunError(`The decision ${step.name} matched no case, and it is strict.`);
          }
          break;
        }
        case 'emit':
          if (
            Object.prototype.hasOwnProperty.call(this.labels, step.decision) &&
            step.labels.includes(this.labels[step.decision] as RuleLabel)
          ) {
            for (const item of step.items) {
              this.field(item);
            }
          }
          break;
      }
    }
  }

  /**
   * The exports, in order, after the outputs (the Phase 14 plan's D5): each
   * value one field, kept by the export's name.
   */
  exportValues(): void {
    for (const entry of this.internals.exports) {
      this.exports[entry.name] = this.field(entry.value);
    }
  }

  /** The `onInit` items, in order. */
  init(): void {
    for (const item of this.internals.onInit) {
      this.field(item);
    }
  }

  /** The `onError` items, in order. */
  onError(): void {
    for (const item of this.internals.onError) {
      this.field(item);
    }
  }

  /** Pops the run's scope, and whatever a host function left above it, to the depth the run started at. */
  close(): void {
    while (this.context.scopes.length > this.depth) {
      this.context.pop();
    }
  }
}

/**
 * Runs a rule: lines 2 to 10 of § 3.5 once `active` is checked. The filter's
 * `match` reads the facts before line 10's rule begins, so a throw from the
 * facts themselves, a getter or a `Proxy`'s trap, is the caller's and is
 * thrown, as line 2's are; from `when` on, a throw gives `'failed'`, the
 * `error`, and an empty effect list. A signal that has aborted gives
 * `'cancelled'`, its `reason` the `error`, and an empty effect list: it is
 * read before the filter, where `steps` reads it, and where the run would
 * fail, so that what a host throws because of the signal is not a failure.
 */
const run = function* (
  internals: CompiledRuleInternals,
  input: CheckedInput,
  body: (run: Run) => Steps<void> | void,
  signal?: AbortSignal
): Steps<RuleResult> {
  const state = new Run(internals, input, undefined, signal);
  const trace = (): RuleTrace => traceOf(internals.id, state.entries);
  const cancelled = (reason: unknown): RuleResult =>
    result('cancelled', state.calc, state.labels, [], nothing(), trace(), { thrown: reason });
  try {
    if (signal?.aborted) {
      return cancelled(signal.reason);
    }
    if (internals.filter.match !== undefined && !matchesPattern(internals.filter.match, input.facts)) {
      return result('skipped', state.calc, state.labels, [], nothing(), trace());
    }
    try {
      if (internals.filter.when !== undefined && !state.field(internals.filter.when)) {
        return result('skipped', state.calc, state.labels, [], nothing(), trace());
      }
      const waits = body(state);
      if (waits !== undefined) {
        yield* waits;
      }
    } catch (thrown) {
      if (thrown instanceof RunCancelled) {
        return cancelled(thrown.reason);
      }
      if (signal?.aborted) {
        return cancelled(signal.reason);
      }
      return result('failed', state.calc, state.labels, [], nothing(), trace(), { thrown });
    }
    return result('completed', state.calc, state.labels, state.effects, state.exports, trace());
  } finally {
    state.close();
  }
};

/**
 * Runs a rule's `onError` items, in order, under line 10's rule, with `error`
 * bound: for the engine alone, which hands it the input the rule ran with,
 * already checked, and runs it only for an active rule with an `onError`
 * item. The filter does not run: the rule passed it for this event. Its
 * result holds no calculation, no label and no export. Internal, not in the
 * barrel.
 */
export const evaluateOnError = (rule: CompiledRule, input: CheckedInput, error: OnErrorValue): RuleResult => {
  const internals = internalsOf(rule, 'evaluateOnError');
  const state = new Run(internals, input, error);
  try {
    try {
      state.onError();
    } catch (thrown) {
      return result('failed', state.calc, state.labels, [], nothing(), traceOf(internals.id, state.entries), { thrown });
    }
    return result('completed', state.calc, state.labels, state.effects, nothing(), traceOf(internals.id, state.entries));
  } finally {
    state.close();
  }
};

/** `evaluateRule`'s run: the steps, then the exports. */
const ruleBody = function* (state: Run): Steps<void> {
  yield* state.steps();
  state.exportValues();
};

/**
 * An active rule's run as steps, its input checked as `evaluateRule` checks
 * it, for `rule-engine.ts`, which runs them among its event's own: they wait
 * where a calculation is an `await`. Not from the barrel.
 */
export const ruleSteps = (rule: CompiledRule, input: RuleInput, signal?: AbortSignal): Steps<RuleResult> => {
  const internals = internalsOf(rule, 'evaluateRule');
  return run(internals, checkInput(internals, input, 'evaluateRule'), ruleBody, signal);
};

/** An active rule's `onInit` items as steps, as {@link ruleSteps} gives its run. They wait for nothing. */
export const initSteps = (rule: CompiledRule, input: RuleInput, signal?: AbortSignal): Steps<RuleResult> => {
  const internals = internalsOf(rule, 'evaluateInit');
  return run(internals, checkInput(internals, input, 'evaluateInit'), (state) => state.init(), signal);
};

const inactive = (internals: CompiledRuleInternals): RuleResult =>
  result('inactive', nothing(), nothing(), [], nothing(), traceOf(internals.id, []));

/**
 * Evaluates a rule `compileRule` accepted, against facts, and records its
 * effects without performing them (§ 3.5).
 *
 * @param rule what `compileRule` returned as `rule`
 * @param input the facts, the event, the declared functions' implementations,
 *   and `run`, what a rule reads as `run.<name>`
 * @returns the run's status, its calculations and labels, its effects in
 *   order, its exports, its trace, and the error a failed run threw
 * @throws TypeError for a rule `compileRule` did not return; and, for an
 *   active rule, before any field runs, for a rule with a calculation that is
 *   an `await`, which {@link evaluateRuleAsync} runs; for an input that is `null`, an array
 *   or not an object, an own key of the input `RuleInput` does not name, a
 *   field the input inherits, facts
 *   that are not a plain object, `functions` that is an array or not an object,
 *   a declared function with no implementation, an implementation with no
 *   declaration or that is not a function, and a `run` that is not a plain
 *   object; and whatever the facts throw as their prototype is read, as they
 *   are checked, or as the filter's `match` reads them, and whatever `run`
 *   throws as its prototype, its keys or its properties are read. An inactive
 *   rule's input is not checked.
 */
export const evaluateRule = (rule: CompiledRule, input: RuleInput): RuleResult => {
  const internals = internalsOf(rule, 'evaluateRule');
  if (!internals.active) {
    return inactive(internals);
  }
  refuseAwaits(internals, 'evaluateRule', 'evaluateRuleAsync');
  return runSync(run(internals, checkInput(internals, input, 'evaluateRule'), ruleBody));
};

/**
 * Evaluates a rule as {@link evaluateRule} does, and waits for each
 * calculation whose whole `value` is an `await`, which `compileRule` takes
 * under `asyncCalculations`: the fields after it run once it has settled, one
 * after another, in the rule's order. A rule with no `await` runs too.
 *
 * The run starts before this returns. While it waits, the facts are the
 * host's own object, not a copy: a later field reads what the host has changed
 * in it since.
 *
 * The operand's value is waited for with an `await` of JavaScript's: a promise
 * or a thenable gives its value, and a value that is neither is given as it
 * is. A rejection fails the run, what it was rejected with the result's
 * `error`; and so does a value `eval-core` refuses as the result of a call,
 * `eval` among them. A run that would fail once its signal has aborted is
 * cancelled instead.
 *
 * @param rule what `compileRule` returned as `rule`
 * @param input as {@link evaluateRule} takes it
 * @param options `signal`, an `AbortSignal`, which cancels the run: it is read
 *   before the run, after each calculation whose `value` ran, while an `await`
 *   is waited for, and where the run would fail. A cancelled run's status is
 *   `'cancelled'`, its `error` the signal's `reason`, and it has no effect and
 *   no export; what a declared function has started goes on. A run that waits is ended at once, and a field that is
 *   running is not. For a timeout, `AbortSignal.timeout(ms)`
 * @returns a promise of the run's result, as {@link evaluateRule} gives it.
 *   A failed and a cancelled run resolve it
 * @throws TypeError at the call, not as a rejection, as {@link evaluateRule}
 *   does for its rule and its input, but for a rule with an `await`; and for
 *   options that are not a plain object, that hold another own key, or whose
 *   `signal` is not an `AbortSignal`, an inactive rule's among them. Whatever
 *   else {@link evaluateRule} throws is thrown at the call too
 */
export const evaluateRuleAsync = (
  rule: CompiledRule,
  input: RuleInput,
  options?: { readonly signal?: AbortSignal }
): Promise<RuleResult> => {
  const internals = internalsOf(rule, 'evaluateRuleAsync');
  const signal = signalOf(options, 'evaluateRuleAsync');
  if (!internals.active) {
    return Promise.resolve(inactive(internals));
  }
  return runAsync(run(internals, checkInput(internals, input, 'evaluateRuleAsync'), ruleBody, signal), signal);
};

/**
 * Runs a rule's `onInit` items: lines 1 to 5 of § 3.5, then the items in
 * order, under line 10's rule. Its result holds no calculation, no label and
 * no export. No `onInit` item holds an `await`, so it runs those of a rule
 * whose calculations do.
 *
 * @param rule what `compileRule` returned as `rule`
 * @param input the facts, the event, the declared functions' implementations,
 *   and `run`, checked as {@link evaluateRule} checks it, which no `onInit`
 *   item reads
 * @returns the run's status, its effects in order, its trace, and the error a
 *   failed run threw
 * @throws TypeError as {@link evaluateRule} does; and, as it does, whatever
 *   the facts throw as their prototype is read, as they are checked, or as the
 *   filter's `match` reads them, and whatever `run` throws as it is read
 */
export const evaluateInit = (rule: CompiledRule, input: RuleInput): RuleResult => {
  const internals = internalsOf(rule, 'evaluateInit');
  if (!internals.active) {
    return inactive(internals);
  }
  return runSync(run(internals, checkInput(internals, input, 'evaluateInit'), (state) => state.init()));
};
