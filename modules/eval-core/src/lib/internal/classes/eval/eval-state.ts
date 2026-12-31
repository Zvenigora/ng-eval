import { EvalContext } from './eval-context';
import { EvalOptions } from './eval-options';
import { EvalResult } from './eval-result';
import { EvalHooks } from './eval-hooks';
import type { AnyNodeTypes } from '../../interfaces';
import type { EvalHookBookkeeping, EvalHookError, EvalNodeTiming } from './eval-hooks';
import { createTimingHook } from './hooks/timing-hook';
import { Context } from '../common';
import { assertCaseOption } from '../common/case-option';
// Direct, not through the visitors barrel: the module it reaches for imports
// nothing from here at runtime (its context types are `import type`), so this
// stays a one-way edge - `eval-scope.ts` reaches into the same folder.
import { hasMemberWritePolicy, refuseInstanceMemberWritePolicy, refuseUnbalancedScopeMethods }
  from '../../visitors/context-method';

/**
 * Reads a caller-supplied hook registry out of the evaluation options.
 *
 * `EvalOptions` is a union and does not index directly, so the read goes
 * through a cast - the same one `before-visitor.ts` performs. The registry is
 * adopted as-is and never cloned: the caller holds the unsubscribe closures
 * `on` returned, and a copy would leave those closures editing a registry that
 * is no longer the one being dispatched.
 */
const adoptHooks = (options?: EvalOptions): EvalHooks | undefined => {
  const value = (options as Record<string, unknown>)?.['hooks'];
  return value instanceof EvalHooks ? value : undefined;
};

/**
 * Whether the caller asked for per-node timings. Same cast, same reason.
 */
const readTrackTime = (options?: EvalOptions): boolean =>
  !!(options as Record<string, unknown>)?.['trackTime'];

/**
 * The iteration budget one evaluation gets when the caller names no other.
 *
 * Sized in the Phase 2 plan's § 3.4 rather than picked: a loop iteration is
 * roughly three walks at the measured ~1.4 M simple walks per second, so
 * ~2 microseconds, and 100,000 of them is ~0.2 s before the throw. Short enough
 * that a Jest spec fails fast rather than timing out at five seconds, and short
 * enough that a browser tab stutters rather than freezes - and far above any
 * expression a rule author writes by hand.
 */
const DEFAULT_MAX_ITERATIONS = 100000;

/**
 * The iteration budget the options ask for, or the default.
 *
 * Same cast as the two readers above, same reason. A non-numeric or negative
 * value falls back rather than throwing: options are a permissive record that
 * nothing validates but for `caseInsensitive`, and the budget exists to bound a runaway loop, so a
 * malformed one must not become a *smaller* bound than the default by accident.
 * `0` is honoured - a caller forbidding loops entirely is a coherent thing to
 * ask for - and `Infinity` opts out, which is why the test is not
 * `Number.isFinite`.
 */
const readMaxIterations = (options?: EvalOptions): number => {
  const value = (options as Record<string, unknown>)?.['maxIterations'];
  return typeof value === 'number' && !Number.isNaN(value) && value >= 0
    ? value
    : DEFAULT_MAX_ITERATIONS;
};

/**
 * How many values one state's trace holds when the caller names no other.
 *
 * Sized rather than picked: ~0.5 MB at the measured ~51 bytes an item,
 * which is three orders of magnitude above any
 * expression written by hand - the largest in this repository's own specs and
 * READMEs is a handful of nodes - and 70x below the 700,007 items a
 * 100,000-iteration loop produced unbounded.
 */
const DEFAULT_MAX_TRACE_ITEMS = 10000;

/**
 * The trace bound the options ask for, or the default.
 *
 * Same cast and same permissive fallback as {@link readMaxIterations}, for the
 * same reason: options are a record nothing validates but for
 * `caseInsensitive`, and a malformed value
 * must not become a *smaller* bound than the default by accident. `0` is
 * honoured - a caller who wants no trace at all is asking for something
 * coherent - and `Infinity` opts out, which is why the test is not
 * `Number.isFinite`.
 */
const readMaxTraceItems = (options?: EvalOptions): number => {
  const value = (options as Record<string, unknown>)?.['maxTraceItems'];
  return typeof value === 'number' && !Number.isNaN(value) && value >= 0
    ? value
    : DEFAULT_MAX_TRACE_ITEMS;
};

/**
 * Represents the evaluation state, which includes the context, result, and options.
 */
export class EvalState {
  private _context: EvalContext | undefined;
  private _result: EvalResult;
  private _options: EvalOptions | undefined;
  private _isAsync: boolean | undefined;
  private _hooks: EvalHooks | undefined;
  private _hookBookkeeping: EvalHookBookkeeping | undefined;
  private _walkDepth = 0;
  private _iterationBudget = DEFAULT_MAX_ITERATIONS;
  private _iterationsRemaining = DEFAULT_MAX_ITERATIONS;
  private _maxTraceItems = DEFAULT_MAX_TRACE_ITEMS;
  private _constBindings: WeakMap<Context, Set<unknown>> | undefined;
  private readonly _createdObjects: WeakSet<object> | undefined;

  /**
   * Gets the evaluation context.
   */
  public get context(): EvalContext | undefined {
    return this._context;
  }

  /**
   * Gets the evaluation result.
   */
  public get result(): EvalResult {
    return this._result;
  }

  /**
   * Gets the evaluation options.
   */
  public get options(): EvalOptions | undefined {
    return this._options;
  }

  /**
   * Gets whether the evaluation is asynchronous.
   */
  public get isAsync(): boolean | undefined {
    return this._isAsync;
  }

  /**
   * Gets the hook registry for this evaluation, creating an empty one on first
   * access. A registry supplied through `options.hooks` is adopted instead.
   *
   * Merely reading this does not turn {@link hasHooks} on; registering does.
   */
  public get hooks(): EvalHooks {
    return (this._hooks ??= new EvalHooks(this._options));
  }

  /**
   * The dispatch guard read by `beforeVisitor` / `afterVisitor`. One field read
   * and no options lookup, so the no-hooks path stays cheap.
   */
  public get hasHooks(): boolean {
    return !!this._hooks && this._hooks.isActive;
  }

  /**
   * Errors raised by hooks during this evaluation and collected under the
   * 'collect' policy.
   *
   * They live here rather than on {@link hooks} because an `EvalHooks` may be
   * shared across evaluations, and an error describes one run.
   *
   * The array is the live one, so a reference taken before evaluating fills as
   * errors arrive. Returning a shared empty array until the first collection
   * would be cheaper by one allocation and wrong: the reference would silently
   * stop tracking the moment anything was collected.
   */
  public get hookErrors(): readonly EvalHookError[] {
    return this.hookBookkeeping.errors;
  }

  /**
   * Per-node-type timings for **this state**, keyed by node type. Empty unless
   * a timing hook was installed - by `options.trackTime`, or by the caller
   * through `createTimingHook().install(state.hooks)`.
   *
   * Accumulates for the life of the state, not per `evaluate` call: under the
   * `createState` + repeated `eval` style the counts are the running totals
   * across every run on this state, which is what makes them comparable. A
   * caller who wants per-run figures uses a fresh state, or drops these along
   * with the rest of the run record via {@link resetHookBookkeeping}.
   *
   * Here rather than on the handle `createTimingHook` returns for the same
   * reason {@link hookErrors} is: timings describe one run, and an `EvalHooks`
   * may be handed to several. It is also the only place a `trackTime` caller
   * could reach them, since that installation happens in this constructor and
   * hands the handle to nobody.
   *
   * Totals are inclusive of child nodes; see `EvalNodeTiming`.
   */
  public get nodeTimings(): ReadonlyMap<AnyNodeTypes, EvalNodeTiming> {
    return this.hookBookkeeping.timings;
  }

  /**
   * The per-run bookkeeping `EvalHooks` reads and writes: the open-node stack
   * and the collected errors, grouped behind a single accessor.
   *
   * The state owns this storage and `eval-hooks.ts` only type-imports the
   * state, which keeps the runtime import graph acyclic. Holding it in a
   * module-private `WeakMap` inside `eval-hooks.ts` was the alternative and was
   * rejected: `hookErrors` would then need a *runtime* import of that module
   * while it already imports this one, and the resulting cycle is a hazard in
   * the ng-packagr build.
   *
   * @internal Not part of the published API.
   */
  public get hookBookkeeping(): EvalHookBookkeeping {
    return (this._hookBookkeeping ??=
      { open: [], errors: [], timings: new Map(), walkBases: [] });
  }

  /**
   * How many walks on this state are currently on the JavaScript stack: 0
   * between evaluations, 1 during an ordinary walk, and more while a nested
   * walk runs - an arrow-function body is a re-entrant walk on this same state.
   *
   * Maintained by {@link enterWalk} / {@link exitWalk}, which the entry points
   * pair around their walk, the exit in a `finally` so a throw still restores
   * the count.
   *
   * **Deliberately not merged with `EvalHookBookkeeping.walkBases`**, which
   * tracks the same nesting one level down. That stack is pushed only under
   * {@link hasHooks}, because bounding `EvalHooks.exit` is meaningless with no
   * hooks to dispatch; this counter must be maintained unconditionally, because
   * § 3.4's iteration budget refills on the outermost entry and a loop is
   * bounded whether or not anyone is listening. One field cannot be both
   * guarded and unguarded, so there are two.
   *
   * @internal Not part of the published API.
   */
  public get walkDepth(): number {
    return this._walkDepth;
  }

  /**
   * Records that a walk is starting on this state and returns the new depth, so
   * a caller can recognise the outermost entry as `=== 1` without a second
   * read.
   *
   * **Refills {@link iterationsRemaining} on the outermost entry**, which is
   * what makes § 3.4's budget per-`evaluate` rather than per-state. It happens
   * here rather than at the entry points so that both of them - and any later
   * one - get it without a second copy of the 0 -> 1 test; the depth this
   * method already owns is the only thing the decision needs.
   *
   * @internal Not part of the published API.
   */
  public enterWalk(): number {

    const depth = ++this._walkDepth;

    // § 3.4's refill, and the 0 -> 1 test is the whole of it. A nested walk -
    // an arrow-function body, which re-enters the walk on this same state -
    // shares whatever the enclosing walk has left, so an escaped closure cannot
    // buy itself a fresh budget by being called again. The options are re-read
    // per outermost walk rather than in the constructor because they are a
    // mutable record the caller keeps a reference to.
    if (depth === 1) {
      this._iterationBudget = readMaxIterations(this._options);
      this._iterationsRemaining = this._iterationBudget;
      // Read here for the second half of the refill's reason, and not for the
      // first: the trace bound has no per-walk state to restore - it bounds the
      // state's trace, which spans every walk - but the options are the same
      // mutable record the caller holds, so a caller who raises it between two
      // evaluations on a held state is honoured exactly as they are above.
      this._maxTraceItems = readMaxTraceItems(this._options);
    }

    return depth;
  }

  /**
   * Records that a walk has finished. Called from the entry point's `finally`.
   *
   * @internal Not part of the published API.
   */
  public exitWalk(): void {
    this._walkDepth--;
  }

  /**
   * How many loop iterations this evaluation may still run.
   *
   * Refilled by {@link enterWalk} on the outermost entry from
   * `options.maxIterations`, defaulting to 100,000, and spent one at a time by
   * {@link chargeIteration}. `Infinity` when the caller opted out.
   *
   * Readable mainly so a spec can assert what a walk charged: nothing in the
   * library reads it except {@link chargeIteration}, and no expression without a
   * `for` in it moves it.
   *
   * @internal Not part of the published API.
   */
  public get iterationsRemaining(): number {
    return this._iterationsRemaining;
  }

  /**
   * How many values this state's trace may hold, from `options.maxTraceItems`
   * and defaulting to 10,000. `0` disables tracing; `Infinity` opts out.
   *
   * Filled by {@link enterWalk} on the outermost entry, exactly as the
   * iteration budget is - so **before the first walk this reports the default**
   * whatever the options said, and a caller reading it to discover what they
   * asked for should read it after an evaluation rather than before one.
   *
   * Read by `visitor-result.ts`'s two push helpers and nowhere else.
   *
   * @internal Not part of the published API.
   */
  public get maxTraceItems(): number {
    return this._maxTraceItems;
  }

  /**
   * Charges one loop iteration against the budget, throwing when it is spent.
   *
   * Called from `for-statement.ts`'s iteration loop and **nowhere else**, which
   * is § 3.4's cost argument in its literal form: the no-loop path does not
   * execute a cheaper version of this check, it does not reach the call site at
   * all. The rejected alternative - a per-node fuel counter in `beforeVisitor` -
   * would have been on the hot path of every evaluation in the library, to bound
   * a recursion depth this phase does not introduce.
   *
   * The message names the **configured** budget rather than the default, since a
   * caller who set `maxIterations` needs to recognise their own number in it.
   *
   * @internal Not part of the published API.
   */
  public chargeIteration(): void {

    if (this._iterationsRemaining <= 0) {
      throw new Error(
        `Iteration budget exhausted after ${this._iterationBudget} iterations`);
    }

    this._iterationsRemaining--;
  }

  /**
   * Records that `key` was declared `const` in `scope`, so a later write to it
   * can be rejected.
   *
   * **Keyed by the scope *object*, and beside the scope rather than in it.** A
   * metadata key written onto the scope record would itself be resolvable as a
   * binding name - `getContextValue` reads the same surface a declaration binds
   * into - so `let __kind` would be readable from an expression. A `WeakMap`
   * hanging off the state has neither problem, and it is checked at the write
   * site only, so reads pay nothing.
   *
   * **The scope passed here must be the one on the stack**, not the record a
   * visitor built to push: `EvalContext.push` routes through `fromContext`,
   * which *copies* a plain record into a `Registry` when `caseInsensitive` is
   * set. Keying on the pre-push record would file every `const` under an object
   * the write site can never produce, and `caseInsensitive` alone would lose
   * const-ness silently. `EvalContext.scopeHolding` returns the stack's object,
   * which is what both sides use.
   *
   * The entries die with the scopes: scope objects are created per block entry
   * and dropped when the block exits, so nothing here outlives the walk even
   * though the state may.
   *
   * @internal Not part of the published API.
   */
  public declareConst(scope: Context, key: unknown): void {
    const bindings = (this._constBindings ??= new WeakMap<Context, Set<unknown>>());
    const keys = bindings.get(scope);
    if (keys) {
      keys.add(key);
    } else {
      bindings.set(scope, new Set([key]));
    }
  }

  /**
   * Whether `key` was declared `const` in `scope`.
   *
   * Asked by `assignment-expression.ts` and `update-expression.ts` of the scope
   * the write is about to land in, so an inner `let` of a name an outer scope
   * declared `const` stays writable - the kind belongs to the binding, not to
   * the name.
   *
   * @internal Not part of the published API.
   */
  public isConstBinding(scope: Context, key: unknown): boolean {
    return !!this._constBindings?.get(scope)?.has(key);
  }

  /**
   * The objects this state's walk created for the expression to hold -
   * object, array and regex literals, rest values, arrow functions - or
   * undefined when its context does not police member writes. See
   * `EvalContext.checkMemberWrite`, whose presence is the opt-in, and
   * `EvalMemberWrite.createdByEvaluation` for what is deliberately left out.
   *
   * **Undefined is the default path, and the reason this is a field.** It is
   * decided once, in the constructor, so each recording site and the two
   * member-write branches pay one read of it and nothing else when no policy
   * is in force: no set is allocated and no object is recorded.
   *
   * Per state rather than per `evaluate` call, deliberately: an arrow-function
   * body re-enters the walk on this same state, possibly after the outer walk
   * has returned, and an object its enclosing expression created is still that
   * expression's own. A `WeakSet`, so recording an object never keeps it alive.
   *
   * @internal Not part of the published API.
   */
  public get createdObjects(): WeakSet<object> | undefined {
    return this._createdObjects;
  }

  /**
   * Drops every per-run record this state holds: the collected hook errors, the
   * open-node stack, the accumulated timings, and the walk bases bounding
   * `EvalHooks.exit`.
   *
   * It resets the whole record rather than only the errors, which is why it is
   * not named for them. `EvalHooks.clear` cannot reach any of this - the
   * bookkeeping belongs to the state - so without this method nothing drains
   * the open-node stack at all. Frames left on it keep their AST nodes
   * reachable for as long as the state is.
   *
   * The errors matter for the same reason under the state-first style:
   * `createState` plus repeated `eval` on one state accumulates them for the
   * life of that state, and a thrown value can close over consumer objects.
   *
   * The record is replaced rather than emptied in place, so a caller still
   * holding the array {@link hookErrors} handed out keeps its own contents and
   * simply stops tracking - the alternative would mutate a collection the
   * caller owns a reference to.
   *
   * Calling this mid-walk is unsupported for the same reason `EvalHooks.clear`
   * is: it abandons frames the dispatcher expects to close.
   */
  public resetHookBookkeeping(): void {
    this._hookBookkeeping = undefined;
  }

  /**
   * Represents the state of an evaluation.
   * @param context The evaluation context.
   * @param result The evaluation result.
   * @param options The evaluation options.
   * @param isAsync Indicates whether the evaluation is asynchronous.
   * @throws TypeError when `options.caseInsensitive` is given and is not a boolean.
   */
  constructor(context: EvalContext | undefined,
    result: EvalResult,
    options?: EvalOptions,
    isAsync?: boolean) {

    assertCaseOption(options);
    this._context = context;
    this._result = result;
    this._options = options;
    this._isAsync = isAsync;
    this._hooks = adoptHooks(options);
    // Asked of the context's class, not of the instance: an expression can
    // plant an own `checkMemberWrite` (`docs/backlog-retired.md` A42), and the
    // opt-in has to agree with what `member-write-policy.ts` will actually
    // call - which is the class's policy or none (`context-method.ts`). A
    // policy a *host* assigned to the instance would therefore be inert, so
    // it is refused here rather than ignored.
    refuseInstanceMemberWritePolicy(context);
    refuseUnbalancedScopeMethods(context);
    this._createdObjects = hasMemberWritePolicy(context)
      ? new WeakSet<object>()
      : undefined;

    // Options configure the registry this state owns, never an adopted one -
    // the same rule `onHookError` follows, and for the same reason: an adopted
    // `EvalHooks` belongs to the caller, and installing into it would leave a
    // hook firing on every later evaluation they run through it, with the
    // unsubscribe this call discards as the only way off. A caller who wants
    // both passes their own registry and installs the hook on it themselves.
    if (!this._hooks && readTrackTime(options)) {
      // Registering here rather than lazily means `isActive` has latched before
      // the walk starts, so every node dispatches for its whole duration. That
      // is what was asked for: per-node-type totals cannot be had without
      // visiting each node, and `EvalResult.duration` already covers the
      // cheaper walk-level question.
      createTimingHook().install(this.hooks);
    }
  }

  /**
   * Creates an instance of EvalState from a given context, options, and async flag.
   *
   * @param context - The evaluation context or context object.
   * @param options - The evaluation options.
   * @param isAsync - A flag indicating whether the evaluation is asynchronous.
   * @returns The created EvalState instance.
   */
  static fromContext(context?: EvalContext | Context,
                     options?: EvalOptions,
                     isAsync?: boolean): EvalState {

    const ctx = EvalContext.fromContext(context, options);
    const result = new EvalResult(ctx);
    const state = new EvalState(ctx, result, options, isAsync);
    return state;
  }

}
