import { WritableSignal } from '@angular/core';
import { type PathKind, type SchemaPath, type SchemaPathRules, disabled, hidden, metadata } from '@angular/forms/signals';
import {
  type EvalContext,
  type EvalOptions,
  compile,
  defaultParserOptions,
  parse,
} from '@zvenigora/ng-eval-core';
import {
  type ExpressionErrorPolicy,
  type FieldTemplateOptions,
  applyErrorPolicy,
  guardIdentifiers,
  toClassList,
  toStyleMap,
  toText,
  toVisible,
} from '@zvenigora/ng-eval-forms';
import { renderTemplate } from '@zvenigora/ng-eval-template';
import { CLASS, STYLE } from './class-style-keys';
import { evaluateRule } from './evaluate-rule';
import { stateErrorPolicy } from './field-state';
import { createModelSource } from './model-source';
import type { Place, RowScope } from './row-scope';
import { type RuleFieldContext, createStateReader, readRoot } from './state-reader';
import {
  compileRuleTemplate,
  readTemplateOptions,
  toCompileOptions,
  toRenderOptions,
} from './template-rule';
import { TEMPLATE, TEXT } from './text-key';

/**
 * What `createExpressionRules` takes, and what a single registration may
 * override (plan S 5).
 */
export interface ExpressionRuleOptions {

  /**
   * Passed to the context and to the walk. `caseInsensitive` has to reach
   * both: on the context it corrects identifier keys, and on the walk it
   * corrects *property* names, which the member visitor reads off the
   * state's options.
   *
   * **A per-registration value reaches every place it has to**: the rule's
   * context, the factory's key memo - which holds one entry per key and
   * casing rule - and the walk. So `caseInsensitive` set on one registration
   * corrects that rule's identifier keys and property names alike, and two
   * registrations naming the same key under different settings each resolve
   * it under their own. A registration's `eval` replaces the factory's
   * whole, so `eval: {}` turns a factory's `caseInsensitive` off for that
   * rule. `evalTemplate` refuses a resolved `caseInsensitive` other than
   * `undefined` or `false`, at registration.
   *
   * Up to 0.3.0 a per-registration value reached only the walk: the memo and
   * the context were built from the factory's options, so overriding it
   * corrected *property* names and left *identifier* keys on the factory's
   * setting, and one expression obeyed two casing rules.
   */
  eval?: EvalOptions;

  /**
   * What a field property does when its expression throws at runtime.
   * Defaults to `'undefined'` here, the opposite of `eval-signals`' own
   * default - see `ExpressionErrorPolicy` for why. At `evalTemplate` it is
   * applied to each failed macro or block: a `SignalContextWriteError` or
   * `eval-core`'s `BlockedWriteError` leaves the read under every policy, and
   * any other failure, under `'throw'`,
   * throws from the read, and otherwise prints the `template` option's
   * `onErrorPrint`, a function called with the error and its return not
   * printed. The error for a field's state that a rule or a template names and
   * may not read, which `root` describes, leaves the read under every policy.
   */
  onError?: ExpressionErrorPolicy;

  /**
   * The root path of the schema, the `p` of `schema((p) => …)`: what a rule or
   * a template reads another field's state through, `email$touched`,
   * `email$dirty`, `email$valid`, `email$invalid` and `email$pending` for the
   * model's top-level `email`. In a rule that runs in a row, `price$touched` is
   * the state of the field that `price` is: the row's where it has one. Given
   * `root`, a model or a row that holds the whole name as a key is read instead.
   *
   * A factory made inside the schema function takes it once. One made outside
   * is given it at each registration that names a state, and a registration's
   * wins. Anything but `undefined` or an object throws where it is given.
   *
   * With no `root`, reading a state throws, whatever `onError` is: when the
   * rule registers, where the rule reads the name as a variable and neither
   * binds nor assigns it, and the model has no key of the whole name, whether or
   * not a row has one; and otherwise when it is read, as in a template or for
   * `this.email$touched`. `root` has to stand for the whole of the form:
   * where its value in the form is not the object that the factory's model
   * holds, as for a path below the root or one of another form, reading a state
   * of a field that the model has throws too.
   *
   * An `evalVisible` or `evalDisabled` rule cannot name a state that depends on
   * the rule: that of its own field, of a field that holds it or of one inside
   * it, as any field is for a rule on the whole form, and a row's for a rule on
   * the row. That throws as well, from `form()` or when the rule runs, where the
   * rule reads the name as a variable and neither binds nor assigns it, and
   * otherwise when the name is read while the rule runs.
   */
  root?: SchemaPath<object>;

  /**
   * Parses the rule with `@zvenigora/ng-eval-core`'s `colonIdentifiers`, so a
   * colon-joined name such as `Q1:1:3` is one identifier, reading the model's
   * `'Q1:1:3'` key (`docs/colon-identifiers/phase-9-plan.md` S 3.8).
   *
   * **This entry point's switch, not the provider's.** `eval-core`'s
   * `provideColonIdentifiers()` reaches every parse through `ParserService`,
   * and this entry point makes none: it parses with the exported `parse`, which
   * sees only the options it is given, and it has no injector to resolve a
   * service with. Off when absent at both levels. A rule that starts with a
   * colon-joined name parses, with it off, as a label, which the registrar
   * refuses rather than registering a blank.
   */
  colonIdentifiers?: boolean;

  /**
   * The style properties `evalStyle` keeps (Phase 18's P10): a property its
   * rule returns is kept only when this list holds its name, matched exactly.
   * Read once, where it is given: the factory's when the factory is created,
   * and a registration's when `evalStyle` registers, which replaces the
   * factory's whole. Absent at both, every `style` value is `{}`. Anything but
   * an array of strings throws there. Only `evalStyle` reads it.
   */
  styleProperties?: readonly string[];

  /**
   * The options `evalTemplate` compiles and renders a template with (Phase
   * 18's § 3.2, P8): see `FieldTemplateOptions`. Read once, where it is given:
   * the factory's when the factory is created, and a registration's when
   * `evalTemplate` registers, which replaces the factory's whole. A value that
   * is not a plain object, `contextReadOnly`, `caseInsensitive` or
   * `colonIdentifiers` set to anything but `undefined`, an `onErrorPrint` that
   * is not a string, and a key or a value `compileTemplate` refuses throw
   * there. Only `evalTemplate` reads it.
   */
  template?: FieldTemplateOptions;
}

/**
 * The registrars one factory returns, one per field property.
 *
 * **One call per Angular primitive, never an aggregate** (plan S 3.5.1). A
 * single `evalRules(p.x, { visible, text, disabled })` would register three
 * different Angular rules behind one name, hiding which one each property
 * maps to - which is the `/signals` reviewer checklist's item 4 expressed as
 * an API.
 *
 * Named after the **property**, not after Angular's rule: `evalVisible`
 * registers `hidden`, inverted once inside the registrar rather than in every
 * consumer's expression, so the same expression string means the same thing
 * at this entry point and at `/reactive`.
 */
export interface ExpressionRules {

  /** Registers Angular's `hidden`, inverted (plan S 3.5.1). */
  evalVisible: <TValue, TPathKind extends PathKind = PathKind.Root>(
    path: SchemaPath<TValue, SchemaPathRules.Supported, TPathKind>,
    expression: string,
    options?: ExpressionRuleOptions
  ) => void;

  /** Registers `metadata(path, TEXT, …)` (plan S 1.2.8, S 3.5). */
  evalText: <TValue, TPathKind extends PathKind = PathKind.Root>(
    path: SchemaPath<TValue, SchemaPathRules.Supported, TPathKind>,
    expression: string,
    options?: ExpressionRuleOptions
  ) => void;

  /**
   * Registers `metadata(path, CLASS, …)`: the rule's value coerced by
   * `toClassList` (Phase 18's step 5).
   */
  evalClass: <TValue, TPathKind extends PathKind = PathKind.Root>(
    path: SchemaPath<TValue, SchemaPathRules.Supported, TPathKind>,
    expression: string,
    options?: ExpressionRuleOptions
  ) => void;

  /**
   * Registers `metadata(path, STYLE, …)`: the rule's value coerced by
   * `toStyleMap` with the resolved `styleProperties` (Phase 18's step 5).
   */
  evalStyle: <TValue, TPathKind extends PathKind = PathKind.Root>(
    path: SchemaPath<TValue, SchemaPathRules.Supported, TPathKind>,
    expression: string,
    options?: ExpressionRuleOptions
  ) => void;

  /**
   * Registers `metadata(path, TEMPLATE, …)`: a template text,
   * `@zvenigora/ng-eval-template`'s, compiled once, at registration, and
   * rendered over the rule's context (Phase 18's step 6). The template's
   * colon-joined names follow the resolved `colonIdentifiers`. A text that is
   * not a string, or one that does not compile, throws at registration, the
   * message listing each problem; so does a resolved `eval.caseInsensitive`
   * other than `undefined` or `false` (P9).
   */
  evalTemplate: <TValue, TPathKind extends PathKind = PathKind.Root>(
    path: SchemaPath<TValue, SchemaPathRules.Supported, TPathKind>,
    text: string,
    options?: ExpressionRuleOptions
  ) => void;

  /**
   * Registers Angular's `disabled`.
   *
   * The `reason` is authored as a static string and is never
   * expression-derived (plan S 3.5.2). Angular's `when` returns
   * `boolean | string` and a truthy string is *both* "disabled" and "the
   * reason", so a rule yielding `'false'` would otherwise disable the field
   * with the reason `"false"` - the `toVisible` truthiness trap in a new
   * shape. Keeping the expression boolean and the reason static is what kills
   * it.
   */
  evalDisabled: <TValue, TPathKind extends PathKind = PathKind.Root>(
    path: SchemaPath<TValue, SchemaPathRules.Supported, TPathKind>,
    expression: string,
    options?: ExpressionRuleOptions & { reason?: string }
  ) => void;
}

/**
 * `styleProperties`, read once, where it is given (Phase 18's P10): `undefined`
 * is absent; anything else that is not an array, `null` among them, or an entry
 * that is not a string, a hole among them, throws, the message naming `caller`.
 * The copy is what is kept, so a caller who changes the array later changes
 * nothing. `/reactive`'s reader, written again here, as the equality functions
 * of `class-style-keys.ts` are.
 */
const readStyleProperties = (
  value: unknown,
  caller: string
): readonly string[] | undefined => {

  if (value === undefined) {
    return undefined;
  }

  if (!Array.isArray(value)) {
    throw new Error(
      `${caller}: styleProperties must be an array of style property names, ` +
      `not ${value === null ? 'null' : typeof value}.`
    );
  }

  const names: string[] = [];

  // An index loop rather than `every` or `for...of`: `every` skips a hole, so
  // `['color', , 'width']` would pass.
  for (let index = 0; index < value.length; index++) {
    const name: unknown = value[index];

    if (typeof name !== 'string') {
      throw new Error(
        `${caller}: styleProperties[${index}] must be a string, ` +
        `not ${name === null ? 'null' : typeof name}.`
      );
    }

    names.push(name);
  }

  return names;
};

/**
 * The contexts of one registration: one made here, for every field the rule runs
 * for outside a row, and one more for each field in a row, made when the rule
 * first runs for it (the Phase 21 plan's § 3.3).
 *
 * The first is made at registration, which is where a wrong `caseInsensitive`
 * is refused. Those of the rows are held by their fields' places, weakly, so
 * they go with the rows.
 */
const createContexts = (
  { inRow }: RowScope,
  create: (place?: Place) => EvalContext
): ((context: RuleFieldContext) => EvalContext) => {

  const outside = create();
  const inside = new WeakMap<Place, EvalContext>();

  return ({ pathKeys }) => {

    if (!inRow(pathKeys)) {
      return outside;
    }

    let context = inside.get(pathKeys);

    if (context === undefined) {
      context = create(pathKeys);
      inside.set(pathKeys, context);
    }

    return context;
  };
};

/**
 * Binds one model signal and returns the expression-driven registrars.
 *
 * **A factory rather than free functions, because a `LogicFn` cannot recover
 * the source** (plan S 3.2.1). `RootFieldContext` exposes the *current*
 * field's node plus compile-time-token accessors and no root or parent
 * handle, so a rule on `p.city` evaluating `country === "US"` has no route to
 * `country` from inside the `LogicFn`. The source must be closed over at
 * registration or it is unreachable.
 *
 * ```ts
 * const rules = createExpressionRules(model);
 * const s = schema<Model>((p) => {
 *   required(p.email);                                 // Angular's
 *   rules.evalVisible(p.city, 'country === "US"');     // ours
 * });
 * const f = form(model, s);
 * ```
 *
 * A rule that runs in a row, for a path inside `applyEach` of an array, reads
 * the row's names before the model's, and its position as `$index`. `$form`
 * holds the model's names in every rule.
 *
 * **A schema *value* shared across models is the unsupported shape.** Nothing
 * stops two `form()` calls from one schema - Angular re-invokes the schema
 * body once per `form()`, so each form mints its own contexts - but the
 * registrars close over the **factory's** model, and the factory is bound to
 * one. A schema built from `createExpressionRules(modelA)` and reused for
 * `form(modelB, s)` re-registers every rule and every one of them still reads
 * model A: form B renders against form A's data, silently, with no error and
 * a fully functional form (Q9).
 *
 * The supported reuse shape is therefore a schema **function of the rules** -
 * `const makeSchema = (rules) => schema<Model>(p => …)`, called per form -
 * which keeps reuse while giving each form a factory bound to its own model.
 *
 * What one factory retains: **one private memo**, per factory, bounded by the
 * names the rules read and the casing rules they read them under; and, per rule
 * per `form()`, one `EvalContext` and one compiled callback, or one compiled
 * template. For each field below the form's root there is a memo that finds its
 * rows, and in a row it has the names its rules read, and there is one more
 * `EvalContext` for each rule that has run for the field. Nothing registers
 * with a `DestroyRef` and there is no `destroy()` - what is per rule becomes
 * garbage with the form (S 3.6), and what is per field with the field.
 */
export const createExpressionRules = <TModel extends object>(
  model: WritableSignal<TModel>,
  options?: ExpressionRuleOptions
): ExpressionRules => {

  // Called **once** per factory: it is what fixes the memo's lifetime, one
  // per factory rather than one per rule (plan S 3.6). Calling it per
  // registrar instead would satisfy every behavioural criterion in this phase
  // while quietly making the memo per rule, which is why the count has a spec
  // of its own. The factory's `eval` is only the source's default: each rule
  // context is built from its registration's resolved options below.
  const source = createModelSource(model, options?.eval);

  // Read once, here, whether or not a rule is a `style` rule (P10).
  const styleProperties = readStyleProperties(options?.styleProperties, 'createExpressionRules');

  // Read once, here, whether or not a rule names a state (the Phase 7 plan's R10).
  const factoryRoot = readRoot(options?.root, 'createExpressionRules');

  // Read once, here, whether or not a rule is a template rule (P8), its empty
  // text compiled with the factory's colon switch.
  const templateSettings = readTemplateOptions(
    options?.template,
    !!options?.colonIdentifiers,
    'createExpressionRules'
  );

  /**
   * Resolves the two levels `ExpressionRuleOptions` arrives at:
   * **registration wins, per key** (plan S 3.5.3). Each key is resolved
   * independently and none is a deep merge, so a registration supplying
   * only `onError` keeps the factory's `eval` and vice versa. A registration's
   * `colonIdentifiers: false` is a value, not an absence, so it turns a
   * factory's `true` off for that rule.
   *
   * Exact for every key. The resolved `eval` builds the rule's context and
   * reaches the walk, and the context reads the memo under its casing rule -
   * see the note on `ExpressionRuleOptions.eval`. Up to 0.3.0 the context
   * was built from the factory's `eval`, so `caseInsensitive` resolved per
   * registration for the walk alone (`docs/backlog-retired.md` D3).
   */
  const resolveOptions = (rule?: ExpressionRuleOptions): ExpressionRuleOptions => ({
    eval: rule?.eval ?? options?.eval,
    onError: rule?.onError ?? options?.onError,
    colonIdentifiers: rule?.colonIdentifiers ?? options?.colonIdentifiers,
  });

  /**
   * What one registration reads fields' states through, over its resolved
   * options. A registration's `root` replaces the factory's. `changes` is the
   * path of a rule that changes its field's state.
   */
  const createReader = (
    caller: string,
    resolved: ExpressionRuleOptions,
    rule?: ExpressionRuleOptions,
    changes?: unknown
  ) =>
    createStateReader({
      source,
      model,
      root: rule?.root === undefined ? factoryRoot : readRoot(rule.root, caller),
      caseInsensitive: !!resolved.eval?.['caseInsensitive'],
      caller,
      changes,
    });

  /**
   * Everything a registrar does before handing Angular a `LogicFn`, and the
   * shape of what it returns is the phase's one structural invariant.
   *
   * **Called once per registration**, so `parse` + `compile` and
   * `createRuleContext()` happen at schema-body time - which Angular re-runs
   * once per `form()` (Q8), giving S 3.6's count of one context and one
   * compiled callback per rule per form, and one more context for each field
   * in a row that the rule runs for (`createContexts`). Nothing here re-parses per
   * derivation; risk 8 is a compile that drifts into the returned closure, and
   * `rules.invocation-count.spec.ts` counts `compile` to say it has not.
   *
   * **`guardIdentifiers` runs here, between `parse` and `compile`, and one
   * call site is deliberate** (S 3.8, revision 18 item 1). Revision 16's rule
   * rejects "the wrapper is shared" as a substitute for a per-registrar case,
   * and the discriminator it states is whether the subject is a path Angular
   * owns. This one is not: the guard throws **before any Angular primitive is
   * reached**, so in the rejecting case `hidden`, `metadata` and
   * `addDisabledReasonRule` are never called and the registrars have
   * nothing downstream that could diverge. Contrast the invocation count and
   * the write-error bypass, whose values arrive *through* those three
   * primitives - `rules.spec.ts` gives each of them a case per registrar for
   * exactly that reason. Anything the returned closure does stays
   * registrar-level; this runs before there is a closure.
   *
   * **`applyErrorPolicy` is the outermost call in the returned closure, and
   * that is load-bearing twice over** (S 3.5). The policy has to cover the
   * coercion's *input* rather than only the walk - a registrar that coerced
   * first would hand `toVisible` a value the policy never saw - and S 6.1.1's
   * invocation instrument counts this exact call. M7 measured what a guard
   * hoisted *above* the wrapper does to that number: ground truth 1,
   * instrument **0**, which reads as "the rule did not re-run" in every
   * negative case in this package. A later guard belongs **inside** the
   * `run` callback, never ahead of this call.
   *
   * **A state's name is checked after `guardIdentifiers`**, over the same
   * tree, and the closure takes the context Angular hands the `LogicFn`, which
   * a state is read through (the Phase 7 plan's § 3.4). `changes` is the path of
   * a rule that changes its field's state, and is absent for the others (D4).
   *
   * **`convert` runs inside the policy**, after the walk's containment: it is for
   * the one coercion that can throw, `toText`, whose throw is then a failure of
   * the rule (`docs/backlog-retired.md` D16). What the policy answers with is not
   * converted here.
   */
  const prepare = (
    caller: string,
    expression: string,
    ruleOptions?: ExpressionRuleOptions,
    changes?: unknown,
    convert: (value: unknown) => unknown = (value) => value
  ): ((context: RuleFieldContext) => unknown) => {
    const resolved = resolveOptions(ruleOptions);
    const reader = createReader(caller, resolved, ruleOptions, changes);

    // `defaultParserOptions` itself when the switch is off - the parse this
    // entry point has always made - and a copy adding the key when it is on:
    // the exported constant never carries `colonIdentifiers`
    // (`docs/colon-identifiers/phase-9-plan.md` S 1.2 finding 4).
    const node = parse(
      expression,
      resolved.colonIdentifiers
        ? { ...defaultParserOptions, colonIdentifiers: true }
        : defaultParserOptions
    );

    guardIdentifiers(expression, node);
    reader.checkNames(node);

    const compiled = compile(node);
    const contextOf = createContexts(source.rows, (place) =>
      source.createRuleContext(resolved.eval, reader.read, place));
    const policy = stateErrorPolicy(resolved.onError);

    return (fieldContext) =>
      applyErrorPolicy(
        () => convert(
          reader.run(fieldContext, () =>
            evaluateRule(compiled, contextOf(fieldContext), resolved.eval))
        ),
        policy
      );
  };

  return {

    // Angular's **config** overload (S 1.2.7); the deprecated one takes the
    // `LogicFn` positionally. `hidden`'s `when` is the only required config of
    // the three primitives this entry point registers.
    //
    // The `!` is S 3.5.1's inversion, and it lives here rather than in every
    // consumer's expression so the same rule string means the same thing at
    // this entry point and at `/reactive`'s `visible`.
    evalVisible: (path, expression, ruleOptions) => {
      const evaluated = prepare('evalVisible', expression, ruleOptions, path);

      hidden(path, { when: (context) => !toVisible(evaluated(context)) });
    },

    // `text` has no dedicated primitive, so it is Angular's `metadata` against
    // the module-scope key of `text-key.ts` (S 1.2.8) - its own mechanism
    // rather than a second one beside it. `toText` runs twice: inside the
    // policy, over the rule's value, and here over what a function policy
    // answered with. A string is its own text.
    evalText: (path, expression, ruleOptions) => {
      const evaluated = prepare('evalText', expression, ruleOptions, undefined, toText);

      metadata(path, TEXT, (context) => toText(evaluated(context)));
    },

    // Managed keys (`class-style-keys.ts`, Phase 18's § 3.7), so an equal list
    // or map does not notify. The coercion runs outside `applyErrorPolicy`:
    // `toClassList` and `toStyleMap` never throw, and a value of the wrong shape
    // reaches no `onError`.
    evalClass: (path, expression, ruleOptions) => {
      const evaluated = prepare('evalClass', expression, ruleOptions);

      metadata(path, CLASS, (context) => toClassList(evaluated(context)));
    },

    // A registration's `styleProperties` replaces the factory's whole (P10),
    // read once, here.
    evalStyle: (path, expression, ruleOptions) => {
      const evaluated = prepare('evalStyle', expression, ruleOptions);
      const allowed =
        ruleOptions?.styleProperties === undefined
          ? styleProperties
          : readStyleProperties(ruleOptions.styleProperties, 'evalStyle');

      metadata(path, STYLE, (context) => toStyleMap(evaluated(context), allowed));
    },

    // Not through `prepare`: a template is not one expression (§ 3.4). It is
    // compiled here, once per registration, and the `LogicFn` only renders,
    // with no `applyErrorPolicy` around it, since the render applies § 3.5's
    // policy to each failed macro or block.
    evalTemplate: (path, text, ruleOptions) => {
      const resolved = resolveOptions(ruleOptions);

      // P9, before compiling: the resolved `eval`, so a factory's
      // `caseInsensitive` reaches it and a registration's `eval: {}` lifts it.
      const caseInsensitive: unknown = resolved.eval?.['caseInsensitive'];

      if (caseInsensitive !== undefined && caseInsensitive !== false) {
        throw new Error(
          `evalTemplate: a template rule's eval.caseInsensitive must be absent or false, ` +
          `and is ${String(caseInsensitive)}: @zvenigora/ng-eval-template renders over ` +
          `a case-sensitive signal context only.`
        );
      }

      if (typeof text !== 'string') {
        throw new Error(`evalTemplate: the template text must be a string, not ${typeof text}.`);
      }

      // A registration's `template` replaces the factory's whole (P8).
      const colonIdentifiers = !!resolved.colonIdentifiers;
      const settings =
        ruleOptions?.template === undefined
          ? templateSettings
          : readTemplateOptions(ruleOptions.template, colonIdentifiers, 'evalTemplate');

      const template = compileRuleTemplate(
        text,
        toCompileOptions(settings, colonIdentifiers),
        'evalTemplate'
      );

      // A compiled template tells no names, so a state it names is refused when
      // it is read, and not here (the Phase 7 plan's D11).
      const reader = createReader('evalTemplate', resolved, ruleOptions);
      const contextOf = createContexts(source.rows, (place) =>
        source.createRuleContext(resolved.eval, reader.read, place));
      const renderOptions = toRenderOptions(settings, stateErrorPolicy(resolved.onError));

      metadata(path, TEMPLATE, (fieldContext) =>
        reader.run(fieldContext, () =>
          renderTemplate(template, contextOf(fieldContext), renderOptions)));
    },

    // Angular's polarity, uninverted: `/reactive` ships no `disabled`, so no
    // expression has to mean the same thing at two entry points, and `true`
    // disabling is what an author expects (S 3.5.1).
    //
    // **The reason is a static option, never the expression's return**
    // (S 3.5.2). Angular's `when` is a single field carrying both the
    // condition and the reason - it returns `boolean | string`, and a truthy
    // string is *both* (1.2.7) - so a registrar forwarding `evaluated()` raw
    // would disable a field on the string `'false'` **with the reason
    // `"false"`**. Coercing through `toVisible` first, and sourcing the reason
    // from the registration instead, is what kills that: the string never
    // comes from the expression at all.
    //
    // A *dynamic* reason stays out of scope - it reopens the trap and needs a
    // coercion rule of its own.
    evalDisabled: (path, expression, ruleOptions) => {
      const evaluated = prepare('evalDisabled', expression, ruleOptions, path);
      const reason = ruleOptions?.reason;

      disabled(path, {
        when: (context) => {
          // `evaluated` first, so `applyErrorPolicy` stays the outermost
          // call in this body as it is in the other two (S 3.5). `reason` is
          // read from a closure rather than branched on ahead of the call:
          // a guard hoisted above the wrapper is M7's arrangement, which
          // reads 0 on an instrument whose ground truth is 1.
          const on = toVisible(evaluated(context));

          return on && reason !== undefined ? reason : on;
        },
      });
    },
  };
};
