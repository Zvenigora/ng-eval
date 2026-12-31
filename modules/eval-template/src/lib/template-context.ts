import { EvalContext, Registry, fromContext, type EvalMemberWrite, type EvalOptions } from '@zvenigora/ng-eval-core';
import type { TemplateSettings } from './template-options';

// The render's context, settled once per render (docs/eval-template/plan.md
// § 3.5 step 2, § 8 q1 and q6, Revisions 8 and 9), by three checks in this order,
// each a `TypeError` with a message of its own (SR18) and each thrown whatever
// `onError` says: the shape, then `contextReadOnly` against a caller's own
// `EvalContext`, then the case mode. Nothing here is exported from the
// package.

const SHAPES = ' A context is a plain object, a class instance, a Registry or an EvalContext.';

const refuse = (what: string): never => {
  throw new TypeError(`renderTemplate: the context is ${what}.${SHAPES}`);
};

/**
 * The shape check (P-1, Revision 8): a `Registry`, an `EvalContext`, or an
 * object of this realm whose tag is `[object Object]`, which is a plain
 * object, a frozen one and a class instance. Everything else throws, each
 * shape named. `eval-core` reads some of what is refused: an array's and a
 * function's own keys and `length`, and a `Map`'s `size` in the case-sensitive
 * mode (the pack m17-5a's `shapes.log`); it reads no key from a null-prototype
 * object, nor from an object of another realm (`realm.log`), since its
 * `getContextValue` (eval-core's `context.ts`) reads an object only when it
 * is an instance of this realm's `Object`.
 */
const checkShape = (context: unknown): void => {
  // A `Registry` and an `EvalContext` are class instances of this realm, so
  // the last test accepts them with the plain objects.
  if (context === null) {
    refuse('null');
  }
  if (typeof context !== 'object') {
    // A function among them: `typeof` names it.
    refuse(`a ${typeof context}`);
  }
  if (Array.isArray(context)) {
    refuse('an array');
  }
  if (Object.getPrototypeOf(context) === null) {
    refuse('an object with no prototype, from which eval-core reads no key');
  }
  if (!(context instanceof Object)) {
    refuse('an object of another realm, from which eval-core reads no key');
  }
  const tag = Object.prototype.toString.call(context);
  if (tag !== '[object Object]') {
    refuse(`an object tagged ${tag}, not a plain object`);
  }
};

/**
 * Whether `store` compares its keys case-insensitively, as `eval-core` reads
 * it: its `isCaseInsensitiveStore`, in
 * `modules/eval-core/src/lib/internal/classes/common/context.ts`, which the
 * package does not export, reproduced exactly. A `Registry` whose
 * `options.caseInsensitive` is `true`; a case-sensitive `Registry` and any
 * other store are read by exact key, whatever the options of the context that
 * holds them. The walk reads the same test, so the check and the walk read one
 * mode for one store. A `Registry`'s `options` are fixed when it is built, so
 * they say how it resolves (`docs/backlog-retired.md` A73).
 */
const isCaseInsensitiveStore = (store: unknown): boolean =>
  store instanceof Registry && store.options['caseInsensitive'] === true;

/**
 * The case check (§ 8 q6, Revision 9): a `Registry` by its `options`; an
 * `EvalContext` twice, by its store, its `original`, read as a `Registry` is,
 * and then by its own `options.caseInsensitive`, which its lookups receive
 * (P-1). Each must give the template's mode, and the message names which read
 * disagreed: the store's first. An own `caseInsensitive` that is set and is not
 * a boolean is refused in either mode (P-1). A lookup, a prior scope and a scope
 * pushed before the render each decide their own case, and none is read.
 */
const checkCaseMode = (context: Registry<unknown, unknown> | EvalContext, caseInsensitive: boolean): void => {
  const lead = `renderTemplate: the template was compiled with caseInsensitive: ${caseInsensitive}, and the context is`;
  const read = `options.caseInsensitive is ${caseInsensitive ? 'not true' : 'true'}`;
  const store = context instanceof EvalContext ? context.original : context;
  if (isCaseInsensitiveStore(store) !== caseInsensitive) {
    if (!(context instanceof EvalContext)) {
      throw new TypeError(`${lead} a Registry whose ${read}.`);
    }
    if (store instanceof Registry) {
      throw new TypeError(`${lead} an EvalContext whose store is a Registry whose ${read}.`);
    }
    throw new TypeError(`${lead} an EvalContext whose store is not a Registry, which eval-core reads by exact key.`);
  }
  if (context instanceof EvalContext) {
    // Typed as always present; a caller outside TypeScript can pass none.
    const own: EvalOptions | undefined = context.options;
    const value = own?.['caseInsensitive'];
    if (value !== undefined && typeof value !== 'boolean') {
      // P-1 (SR51): a lookup may read such a value either way, so neither mode is
      // accepted for it. The constructor refuses one, but the options are the
      // caller's own object, which can be written to afterwards.
      throw new TypeError(
        `${lead} an EvalContext whose own options.caseInsensitive is set and is not a boolean, which a lookup ` +
          'may read in either mode.'
      );
    }
    if ((value === true) !== caseInsensitive) {
      throw new TypeError(`${lead} an EvalContext whose own ${read}.`);
    }
  }
};

/**
 * The context of a template compiled with `contextReadOnly` (§ 8 q1, finding
 * 10): `eval-signals`' two overrides, written again here, since this package
 * depends on `eval-core` alone (SR29). `set` refuses an assignment or update
 * to a name; `checkMemberWrite` refuses an assignment or update to a member,
 * and a call the expression makes of a built-in in `eval-core`'s table of
 * writers, unless the walk created the target. Each throws a plain `Error`,
 * which is a failure like any other. Nothing else is asked about (A64): a
 * function the host supplied, a built-in outside the table that changes what
 * it is handed, and `delete`. Not exported.
 */
class ReadOnlyTemplateContext extends EvalContext {
  public override set(key: unknown): void {
    throw new Error(
      `Cannot assign to '${String(key)}': the template was compiled with contextReadOnly, and its context is read-only.`
    );
  }

  public override checkMemberWrite(write: EvalMemberWrite): void {
    if (write.createdByEvaluation) {
      return;
    }
    const target = write.method !== undefined ? `call ${write.method}` : `assign to member '${String(write.key)}'`;
    throw new Error(
      `Cannot ${target}: the template was compiled with contextReadOnly, and an expression writes only into ` +
        'objects it created.'
    );
  }
}

/** The options each walk and the context are built with: the template's `caseInsensitive`. */
export const evalOptionsOf = (settings: TemplateSettings): EvalOptions =>
  settings.caseInsensitive ? { caseInsensitive: true } : {};

/**
 * The render's context, after the three checks. With `contextReadOnly` on, a
 * plain object or a `Registry` is put behind {@link ReadOnlyTemplateContext};
 * with it off, behind an ordinary `EvalContext`, and a caller's own
 * `EvalContext` is used as the caller built it, read through and never
 * copied (finding 16). Under `caseInsensitive` `eval-core`'s `fromContext`
 * copies a plain object into a `Registry`, on each render (A57).
 */
export const settleContext = (context: unknown, settings: TemplateSettings): EvalContext => {
  if (context === undefined) {
    context = {};
  } else {
    checkShape(context);
  }
  if (context instanceof EvalContext && settings.contextReadOnly) {
    throw new TypeError(
      'renderTemplate: the template was compiled with contextReadOnly, and the context is an EvalContext, which ' +
        'the render reads through and cannot guard. Compile the template with contextReadOnly: false to render ' +
        'over an EvalContext.'
    );
  }
  if (context instanceof EvalContext || context instanceof Registry) {
    checkCaseMode(context, settings.caseInsensitive);
  }
  if (context instanceof EvalContext) {
    return context;
  }
  const options = evalOptionsOf(settings);
  const store = fromContext(context as Record<string, unknown> | Registry<unknown, unknown>, options);
  return settings.contextReadOnly ? new ReadOnlyTemplateContext(store, options) : new EvalContext(store, options);
};
