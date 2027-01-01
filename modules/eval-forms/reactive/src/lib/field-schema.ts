import {
  DestroyRef,
  EnvironmentInjector,
  Injector,
  Signal,
  computed,
  createEnvironmentInjector,
  inject,
  signal,
} from '@angular/core';
import { AbstractControl, FormArray, FormGroup } from '@angular/forms';
import { ParserService, defaultParserOptions } from '@zvenigora/ng-eval-core';
import {
  ExpressionErrorPolicy,
  applyErrorPolicy,
  FieldTemplateOptions,
  guardIdentifiers,
  toClassList,
  toStyleMap,
  toText,
  toVisible,
} from '@zvenigora/ng-eval-forms';
import { EvalSignal, createEvalSignal } from '@zvenigora/ng-eval-signals';
import { CompiledTemplate, RenderTemplateOptions } from '@zvenigora/ng-eval-template';
import { ControlMirror, createControlMirror } from './control-mirror';
import {
  isPrototypeName,
  isRefusedControl,
  notARowMessage,
  notRowsMessage,
  prototypeControlMessage,
  refusedControlMessage,
} from './control-refusals';
import { createFormObject, createNamesContext } from './field-names';
import {
  FieldTemplateSettings,
  compileFieldTemplate,
  createTemplateSignal,
  readFieldTemplateOptions,
  toTemplatePolicy,
} from './field-template';
import { bindRows, endAll, ownControl } from './row-binding';

/**
 * One field's rules, as strings resolved at runtime.
 *
 * This is the whole descriptor. It is deliberately not a schema *language*:
 * each optional key is one property of the field, `disabled` is deferred with
 * three reasons rather than a shrug, and `required` is deferred with the
 * validators.
 */
export interface FieldSchema {

  /**
   * The field's name, and the key its control is mirrored under.
   *
   * It does not have to name a control: a rule naming a field the group has
   * no control for resolves `undefined`, which is S 3.4.3's ordinary case
   * rather than an error. It may not be a member of `Object.prototype` -
   * see {@link bindFieldProperties}.
   */
  readonly name: string;

  /** An expression whose value is coerced by truthiness (`toVisible`). */
  readonly visible?: string;

  /** An expression whose value is coerced to a string (`toText`). */
  readonly text?: string;

  /**
   * A template text, `@zvenigora/ng-eval-template`'s, compiled once, at bind,
   * with {@link bindFieldProperties}' `template` option, and rendered over the
   * field's context to a string.
   */
  readonly template?: string;

  /** An expression whose value is coerced to class names (`toClassList`). */
  readonly class?: string;

  /**
   * An expression whose value is coerced to a style map (`toStyleMap`) that
   * holds only the names {@link bindFieldProperties}' `styleProperties` option
   * lists; without that option it is `{}`.
   */
  readonly style?: string;

  /**
   * The fields of each row, for a name whose control is a `FormArray` of
   * `FormGroup`s. They are bound once for each row, as `rows()` of the field's
   * {@link FieldProperties}. A rule in one reads the row's names, then those of
   * the rows around it, then the form's, and `$index`, the row's place from 0. A
   * field of a row can have `rows` too.
   *
   * A name with no control has no rows until a `FormArray` of that name comes.
   */
  readonly rows?: readonly FieldSchema[];
}

/**
 * One row of a `FormArray`, bound: an entry of `rows()`.
 *
 * It is the same object until the binding finds the row's `FormGroup` gone from the
 * array of that name: taken out of it, or gone with the array itself, or with a
 * row that holds the array. So it can be what `@for` tracks by. From then on its
 * properties read as a destroyed binding's do, and a `FormGroup` put back has a new
 * one. The binding looks at each event of the group that holds the array, the form
 * or a row; a change made with `{ emitEvent: false }` waits for the next.
 */
export interface RowBinding {

  /** The bound properties of the row, keyed by field name. */
  readonly fields: Record<string, FieldProperties>;

  /** The row itself, the array's control. */
  readonly group: FormGroup;
}

/**
 * The signals bound for one field - one per rule the schema supplied, and
 * `rows` where it supplied those.
 *
 * Typed as `EvalSignal`, not `Signal`, but for `rows`, and both extra members are load-bearing
 * on this path (plan S 5): `invalidate()` is trap 3's hatch for a
 * `{ emitEvent: false }` write and S 3.4.2's hatch for a key-set change, and
 * `destroy()` is what step 5's teardown counts. Typing these as `Signal` would
 * put both out of reach through the published surface.
 *
 * The type arguments are the coerced types rather than S 5's original
 * `unknown`, **because the coercion of S 3.6 happens here**. That section was
 * written before the coercion's placement was settled and `coercion.ts` states
 * the settlement - "both adapters call this" - so `unknown` would now describe
 * the value the property is built *from* rather than the one it answers with.
 *
 * A `computed` that reads `class` or `style` does not run again when the new
 * value equals the last one: a list compared element by element, in order, and
 * a map key by key, in any order, each value by `Object.is`.
 *
 * `template` is built here rather than by `createEvalSignal`, and its
 * `dependencies` is an empty set.
 *
 * `rows` holds a binding for each row, in the array's order, and follows rows
 * that come, go and move. A row that is not a `FormGroup` has none. It is empty
 * after the binding's `destroy()`.
 */
export interface FieldProperties {
  readonly visible?: EvalSignal<boolean>;
  readonly text?: EvalSignal<string>;
  readonly template?: EvalSignal<string>;
  readonly class?: EvalSignal<readonly string[]>;
  readonly style?: EvalSignal<Readonly<Record<string, string>>>;
  readonly rows?: Signal<readonly RowBinding[]>;
}

/**
 * What {@link bindFieldProperties} returns: the bound fields, and the one call
 * that ends them.
 *
 * **Nested rather than a `destroy` written onto the record** (plan S 5's step-5
 * amendment). The record is keyed by *field name*, `destroy` is a legal field
 * name, and S 0's premise is that those names arrive from a server rather than
 * from the consumer - so a flat shape would put a silent collision between the
 * consumer's data and this library's API in precisely the case where the
 * consumer controls the names least.
 */
export interface FormBinding {

  /** The bound properties, keyed by field name. */
  readonly fields: Record<string, FieldProperties>;

  /**
   * Destroys every `EvalSignal` this binding created and releases the mirror.
   *
   * **Call it.** Every signal here is built with an explicit injector, and
   * that means no `DestroyRef` registration of its own (`eval-signal.ts`) - so
   * nothing auto-destroys and all N x M are the caller's (plan S 3.7).
   *
   * There is one net under that, and it is a net rather than a substitute: the
   * binding registers this on the `DestroyRef` of the injector it was given,
   * so a binding wired to a component or route injector is released when that
   * injector dies even if nobody called it. It is not a licence to skip the
   * call - a binding built on the root injector is released at the end of the
   * application and no sooner.
   *
   * Idempotent, and that is load-bearing rather than polite: the scope is an
   * `EnvironmentInjector`, and `R3Injector.destroy()` throws NG0205 when it
   * has already run.
   */
  destroy(): void;
}

/**
 * A `computed` that reads an `EvalSignal`, with the two members that make it one.
 *
 * `Object.assign` then `defineProperty`, mirroring `createEvalSignal`'s own
 * construction: `assign` copies a getter's *current value*, which would freeze
 * `dependencies` at the empty set it holds before the first recompute.
 */
const inFront = <T>(
  inner: EvalSignal<unknown>,
  read: () => T,
  equal?: (previous: T, next: T) => boolean
): EvalSignal<T> => {

  const outer = Object.assign(computed(read, { equal }), {
    invalidate: () => inner.invalidate(),
    destroy: () => inner.destroy(),
  }) as EvalSignal<T>;

  Object.defineProperty(outer, 'dependencies', {
    get: () => inner.dependencies,
    enumerable: true,
    configurable: true,
  });

  return outer;
};

/**
 * Puts a coercion in front of an `EvalSignal` without losing the two members
 * that make it one.
 *
 * A second `computed` rather than a coercion inside the walk: the expression
 * is the consumer's and its *value* is what the error policy and the
 * dependency tracking are defined over, so the coercion belongs strictly
 * downstream of both. `text` is the exception, since its coercion is the one
 * that can throw: `coerceText`, below. Being in front is also what keeps a
 * destroyed signal - which reads `undefined` - answering `false` / `''` rather
 * than leaking `undefined` into a template.
 *
 * `equal` is the outer `computed`'s, and absent it is Angular's default,
 * `Object.is`. `class` and `style` pass one, because their coercions build a
 * new array or object on every recompute, which `Object.is` never finds equal
 * to the last (Phase 18's reading 17).
 */
const coerce = <T>(
  inner: EvalSignal<unknown>,
  map: (value: unknown) => T,
  equal?: (previous: T, next: T) => boolean
): EvalSignal<T> => inFront(inner, () => map(inner()), equal);

/**
 * `toText` in front of an `EvalSignal` that throws what its rule throws, with the
 * policy applied here and over both, so that a value `toText` cannot convert is a
 * failure of the rule and not an error out of the property
 * (`docs/backlog-retired.md` D16).
 *
 * The signal is created under `'throw'` and not under the policy, or a function
 * policy whose answer to a failed rule cannot be converted would be called again
 * for its own answer. That answer is converted outside the policy, and so throws,
 * as the function itself may.
 */
const coerceText = (
  inner: EvalSignal<unknown>,
  policy: ExpressionErrorPolicy
): EvalSignal<string> =>
  inFront(inner, () =>
    toText(applyErrorPolicy<unknown>(() => toText(inner()), policy)));

/**
 * The `equal` of the signal behind a `text`, a `class` and a `style`: no value is
 * equal to the last, so the coercion in front runs after every run of the rule.
 * By `Object.is` a rule whose value is an object changed in place gives the same
 * object, and the property keeps what was made of it before the change, after
 * `invalidate()` too (`docs/backlog-retired.md` D17). While the property gives a
 * value, the coercion's own `computed` compares it with the last, and an equal one
 * does not run what reads the property again. A read that throws has nothing to
 * compare, and runs it again after each run of the rule.
 *
 * `visible` has no need of it: `toVisible` is the same for the same object.
 */
const neverEqual = (): boolean => false;

/** Two class lists are equal when they hold the same names in the same order. */
const sameClassList = (
  previous: readonly string[],
  next: readonly string[]
): boolean =>
  previous.length === next.length &&
  previous.every((name, index) => Object.is(name, next[index]));

/**
 * Two style maps are equal when they hold the same keys with the same values,
 * in any order. A key `next` lacks reads `undefined` there, or a member it
 * inherits, and neither is a string, which every value of `previous` is:
 * `toStyleMap` keeps strings only.
 */
const sameStyleMap = (
  previous: Readonly<Record<string, string>>,
  next: Readonly<Record<string, string>>
): boolean => {
  const keys = Object.keys(previous);
  return (
    keys.length === Object.keys(next).length &&
    keys.every((key) => Object.is(previous[key], next[key]))
  );
};

/**
 * `styleProperties`, read once, at bind (Phase 18's P10): `undefined` is
 * absent, and gives every `style` property `{}`; anything else that is not an
 * array, `null` among them, or an entry that is not a string, a hole among
 * them, throws. The copy is what the bind keeps, so a caller who changes the
 * array later changes nothing.
 */
const readStyleProperties = (
  value: unknown
): readonly string[] | undefined => {

  if (value === undefined) {
    return undefined;
  }

  if (!Array.isArray(value)) {
    throw new Error(
      `bindFieldProperties: styleProperties must be an array of style property names, ` +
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
        `bindFieldProperties: styleProperties[${index}] must be a string, ` +
        `not ${name === null ? 'null' : typeof name}.`
      );
    }

    names.push(name);
  }

  return names;
};

/**
 * A field as the bind keeps it: what was read of it once, when it was checked,
 * with its template compiled. A row that is added later is bound from this, so a
 * caller who changes the schema after the bind changes nothing.
 */
interface CheckedField {
  readonly name: string;
  readonly visible?: string;
  readonly text?: string;
  readonly class?: string;
  readonly style?: string;
  readonly template?: CompiledTemplate;
  readonly rows?: readonly CheckedField[];
}

/** What the fields of a schema are checked with. */
interface CheckSettings {

  /**
   * The `ParserService` the rules are compiled through, so the guard walks the
   * tree that is compiled (`docs/colon-identifiers/phase-9-plan.md` S 3.8).
   */
  readonly parser: ParserService;

  /** What each field's template is compiled with. */
  readonly template: FieldTemplateSettings;
}

/**
 * The checks of a schema's fields: open question 8.3's, plus `/signals`'
 * identifier guard over every expression.
 *
 * Each catches something that is otherwise either silent or reported far from
 * its cause. Only the last is about what an expression may *say*, and it is
 * not a rule of this adapter's: it is `guardIdentifiers`, the one `/signals`
 * applies at registration, with the same predicate and message - so one
 * authored rule string is refused at both entry points or at neither
 * (`docs/backlog-retired.md` D2). Everything else an expression may say is
 * `eval-core`'s, and already answered.
 *
 * A template is compiled here, so one that does not compile throws before the
 * mirror is built (Phase 18's § 3.3).
 *
 * @param around - the names whose `rows` the fields are, from the form's inward;
 *                 empty for the schema itself. In a row every check is made
 *                 here, whether or not there is a row, or a wrong rule would
 *                 wait for the first one that is added (the Phase 21 plan's R9).
 */
const checkFields = (
  schema: readonly FieldSchema[],
  settings: CheckSettings,
  around: readonly string[] = []
): readonly CheckedField[] => {

  const inRows = around.length > 0;
  const place = inRows ? `the rows of '${around.join('.')}'` : 'the schema';
  const within = inRows ? ` in ${place}` : '';

  const seen = new Set<string>();

  return schema.map((field): CheckedField => {

    const { name, template, rows } = field;

    if (seen.has(name)) {
      throw new Error(
        `Duplicate field name '${name}' in ${place}: ` +
        `each field is bound once, so the second would silently replace the first.`
      );
    }
    seen.add(name);

    // The check no other layer can make (S 3.4.3's third precedence layer).
    // A server-supplied field named `constructor`, `toString`, `valueOf` or
    // `__proto__` is legal to `FormGroup`, which rejects only keys containing
    // a dot - and when no control backs it, `EvalContext.get` consults
    // `original` first and `getContextValue` reads a plain object as a bare
    // property access, so the name resolves off `Object.prototype`. Every rule
    // reading it then gets a *function*, which is truthy: `visible` renders
    // precisely the field that has no data, with no error anywhere.
    //
    // It is not containable downstream - the resolution happens above this
    // library, in `createSignalContext`'s `original`, and S 2 forbids the
    // upstream fix - and this is the only layer that can name the offending
    // field in the message.
    if (isPrototypeName(name)) {
      throw new Error(
        `Field name '${name}'${within} is a member of Object.prototype and cannot be ` +
        `resolved reliably: an expression naming it reads the prototype's value ` +
        `whenever no control backs it. Rename the field.`
      );
    }

    const rules: { -readonly [K in 'visible' | 'text' | 'class' | 'style']?: string } = {};

    for (const property of ['visible', 'text', 'class', 'style'] as const) {
      const rule = field[property];

      if (rule !== undefined && typeof rule !== 'string') {
        throw new Error(
          `Field '${name}'${within}: ${property} must be a string expression, ` +
          `not ${typeof rule}.`
        );
      }

      if (rule === undefined) {
        continue;
      }

      rules[property] = rule;

      // An identifier naming an `Object.prototype` member resolves off the
      // prototype to a function - truthy - for the reason the name checks here
      // exist, reached through the expression instead of through a name. Up to
      // 0.2.x only `/signals` refused it, so `visible: 'constructor'` rendered
      // a data-less field here and threw there.
      //
      // A rule that does not parse is left to `createEvalSignal`, which
      // compiles it below and throws exactly as before - after the mirror is
      // built, so the binding's release-on-failure path still runs for it.
      // Throwing the parse error from here instead would be earlier and
      // equally loud, and would leave that path with no rule that reaches it.
      // In a row it is thrown from here: nothing compiles the rule until there
      // is one.
      //
      // The parse is the compile path's own - `ParserService.parse` with
      // `defaultParserOptions`, the call `BaseEval.parse` makes for
      // `CompilerService` - so `eval-core`'s `provideColonIdentifiers()`
      // reaches both, and the guard walks the AST that is compiled, the same
      // cached object. Up to 0.4.x this was the exported `parse`, which no
      // provider reaches: under the provider a rule like
      // `x + Q1:1 > 0 || constructor` would fail to parse here, skip the
      // guard, and compile - so whether the guard ran would depend on where in
      // the rule a colon-joined name sat
      // (`docs/colon-identifiers/phase-9-plan.md` S 1.2 finding 11).
      //
      // `ParserService.parse` answers `undefined` for an empty rule, without
      // parsing, where the exported `parse` gave an empty `Program`; the guard
      // declines both alike.
      let node: ReturnType<ParserService['parse']>;
      try {
        node = settings.parser.parse(rule, defaultParserOptions);
      } catch (error) {
        if (inRows) {
          throw error;
        }
        continue;
      }

      guardIdentifiers(rule, node);
    }

    // Not an expression, so not in the loop above: `compileTemplate` refuses
    // an `Object.prototype` name itself, as a problem of the text.
    if (template !== undefined && typeof template !== 'string') {
      throw new Error(
        `Field '${name}'${within}: template must be a string, not ${typeof template}.`
      );
    }

    const compiled = template === undefined
      ? undefined
      : compileFieldTemplate(template, settings.template, `Field '${name}'${within}`);

    if (rows !== undefined && !Array.isArray(rows)) {
      throw new Error(
        `Field '${name}'${within}: rows must be an array of fields, ` +
        `not ${rows === null ? 'null' : typeof rows}.`
      );
    }

    return {
      name,
      ...rules,
      ...(compiled === undefined ? {} : { template: compiled }),
      ...(rows === undefined
        ? {}
        : { rows: checkFields(rows, settings, [...around, name]) }),
    };
  });
};

/**
 * The checks of the controls a bind finds: a group's own, and those of each row
 * the fields give rules to.
 *
 * Checked over the *group*, not over the schema's names, because the mirror
 * covers every control (S 3.5) - so a control nobody named still reaches
 * every field's context, where an expression finds it.
 *
 * This pass runs once. A control added later reaches the mirror's `sync`
 * instead, which since 0.3.0 makes both checks below - and the class check
 * for one `setControl` swaps in: it does not mirror such a control, and
 * the mirror throws the same message at the end of the diff
 * (`docs/backlog-retired.md` D1). That throw is not the binding's - it
 * leaves the `group.events` subscriber, which rxjs reports out of band while
 * the subscription and the diffing carry on; the premise once written here,
 * that a throw there unsubscribes it and silently ends all diffing, was
 * false in both halves. A row added later is checked the same way, by
 * `bindRows`' `sync` and by its own mirror.
 */
const checkControls = (
  group: FormGroup,
  fields: readonly CheckedField[]
): void => {

  for (const [name, control] of Object.entries(
    group.controls as Record<string, AbstractControl>
  )) {
    // The same check as the fields', over the other source of names rather than
    // a fourth one - and the mirror does **not** rescue this case, which is
    // easy to believe and wrong. The mirror does define an own accessor for
    // `constructor` on its record, but the record is reached through
    // `lookups`, step 4 of `EvalContext.get`, while `original` - the empty
    // field source - is read at step 2 with a bare property access. Measured:
    // the accessor is present and the expression still reads
    // `function Object() { [native code] }`. So a control named off
    // `Object.prototype` is unreadable through every expression, silently and
    // truthily, and worse than the schema case because the value exists.
    if (isPrototypeName(name)) {
      throw new Error(prototypeControlMessage(name));
    }

    // No nested group (S 2, open question 8.5): a thrown error rather than a
    // documented limitation, because the alternative surfaces as a confusing
    // evaluation result far from its cause - a nested group's *aggregate
    // object* arriving where a value was expected. A `FormArray` is a value,
    // and what its rows are is asked only where the schema gives it `rows`
    // (the Phase 21 plan's D8 and R8).
    if (isRefusedControl(control)) {
      throw new Error(refusedControlMessage(name));
    }
  }

  for (const { name, rows } of fields) {
    const control = rows === undefined ? undefined : ownControl(group, name);

    if (rows === undefined || control === undefined) {
      continue;
    }

    if (!(control instanceof FormArray)) {
      throw new Error(notRowsMessage(name));
    }

    control.controls.forEach((row, index) => {
      if (!(row instanceof FormGroup)) {
        throw new Error(notARowMessage(name, index));
      }

      checkControls(row, rows);
    });
  }
};

/** What every field of a binding is bound with, in a row or not. */
interface BindSettings {
  readonly injector: Injector;
  readonly onError: ExpressionErrorPolicy;
  readonly renderOptions: RenderTemplateOptions;
  readonly styleProperties: readonly string[] | undefined;
}

/** Where a list of fields is bound: the form, or a row. */
interface Level {
  readonly group: FormGroup;

  /** What the group's mirror ends with. */
  readonly scope: EnvironmentInjector;

  /** The mirrors of what is around a row, from the nearest outward. */
  readonly outer: readonly ControlMirror[];

  /** The binding's `$form`, absent at the form itself, which makes it. */
  readonly form?: object;

  /** The row's `$index`. */
  readonly index?: Signal<number>;

  /** Is given the message of each control, and of each row, that is refused. */
  readonly refused: string[];

  /**
   * Is given what ends each signal and each list of rows, as soon as it exists,
   * so that a bind that throws part-way is released exactly as far as it got.
   */
  readonly ends: (() => void)[];
}

/**
 * Binds a list of fields over one group: its mirror, a context and the signals
 * of each field, and, for a field that has them, a list of rows, each bound by
 * this function again.
 *
 * The rows are made last, when every rule of this level has compiled.
 */
const bindLevel = (
  fields: readonly CheckedField[],
  level: Level,
  settings: BindSettings
): Record<string, FieldProperties> => {

  const { injector, onError, renderOptions, styleProperties } = settings;
  const { ends } = level;

  const syncs: (() => readonly string[])[] = [];
  const syncRows = (): readonly string[] => syncs.flatMap((sync) => sync());

  const mirror = createControlMirror(level.group, {
    injector: level.scope,
    refused: level.refused,
    changed: syncRows,
  });

  const levels = [mirror, ...level.outer] as const;

  // One for the binding, so `$form` is the same object in each of its rules.
  const form = level.form ?? createFormObject(mirror);

  const bound: Record<string, FieldProperties> = {};

  for (const field of fields) {

    const context = createNamesContext({ levels, form, index: level.index });

    const properties: { -readonly [K in keyof FieldProperties]: FieldProperties[K] } = {};

    // The caller's injector, **not** the scope, and the distinction is not
    // cosmetic: `createEvalSignal` uses the injector it is given only to
    // resolve `CompilerService`, in the `options.injector` arm of its
    // injector / `inject()` fork (`eval-signal.ts`) - it registers no
    // teardown against it - and the scope's parent is
    // `caller.get(EnvironmentInjector)`, which for a node injector is an
    // *ancestor*. Passing the scope would therefore skip providers the
    // caller declared, silently, and diverge from step 4 for no gain. The
    // scope exists for the one thing that does need a releasable lifetime,
    // which is the mirror.
    //
    // Each `end` calls through the property rather than a captured reference to
    // the inner signal: `coerce`'s `destroy` delegates to it, so this is the one
    // call that reaches both.
    if (field.visible !== undefined) {
      const visible = coerce(
        createEvalSignal(field.visible, context, { injector, onError }),
        toVisible
      );
      properties.visible = visible;
      ends.push(() => visible.destroy());
    }

    if (field.text !== undefined) {
      const text = coerceText(
        createEvalSignal(field.text, context, {
          injector,
          equal: neverEqual,
          onError: 'throw',
        }),
        onError
      );
      properties.text = text;
      ends.push(() => text.destroy());
    }

    if (field.template !== undefined) {
      const template = createTemplateSignal(field.template, context, renderOptions);
      properties.template = template;
      ends.push(() => template.destroy());
    }

    if (field.class !== undefined) {
      const classes = coerce(
        createEvalSignal(field.class, context, {
          injector,
          equal: neverEqual,
          onError,
        }),
        toClassList,
        sameClassList
      );
      properties.class = classes;
      ends.push(() => classes.destroy());
    }

    if (field.style !== undefined) {
      const style = coerce(
        createEvalSignal(field.style, context, {
          injector,
          equal: neverEqual,
          onError,
        }),
        (value) => toStyleMap(value, styleProperties),
        sameStyleMap
      );
      properties.style = style;
      ends.push(() => style.destroy());
    }

    const inRow = field.rows;

    if (inRow !== undefined) {
      const list = bindRows(level.group, field.name, (group, place, refused) => {

        // Its own, so that a row that is taken out ends its mirror alone.
        const scope = createEnvironmentInjector([], level.scope);
        const index = signal(place);
        const rowEnds: (() => void)[] = [];
        const end = (): void => endAll([...rowEnds, () => scope.destroy()]);

        try {
          const rowFields = bindLevel(
            inRow,
            { group, scope, outer: levels, form, index, refused, ends: rowEnds },
            settings
          );

          return {
            binding: { fields: rowFields, group },
            moveTo: (to) => index.set(to),
            end,
          };
        } catch (error) {
          end();
          throw error;
        }
      });

      properties.rows = list.rows;
      ends.push(list.end);
      syncs.push(list.sync);
    }

    bound[field.name] = properties;
  }

  level.refused.push(...syncRows());

  return bound;
};

/**
 * Binds a schema to a `FormGroup`, producing one `EvalSignal` per rule.
 *
 * ```ts
 * const binding = bindFieldProperties(
 *   [{ name: 'state', visible: "country === 'US'" }],
 *   form,
 *   { injector }
 * );
 *
 * binding.fields['state'].visible();   // recomputes when `country` changes
 *
 * binding.destroy();                   // yours to call - nothing here
 *                                      // auto-destroys (S 3.7)
 * ```
 *
 * **One `EvalContext` per field, never one shared** (plan S 3.4.1). `get`
 * resolves `scopes` and `original` *before* `lookups`, and an arrow function's
 * parameter scope sits on the context for as long as its body runs - so under
 * a shared context one field's arrow would shadow every other field's key of
 * the same name for that window, and anything that strands a scope rather than
 * popping it would do so for the life of the form. The count is N contexts for
 * N fields, and not N x M: the properties of one field resolve against the
 * same names. In a row it is N contexts for each row.
 *
 * **The field half of each context is empty in this phase.**
 * `createFieldContext` takes two sources and the second is `{}` here. What a
 * field-local key set should *contain* is specified nowhere - S 3.4.3's
 * "a field named `value`, `name` or `index`" illustrates collision semantics
 * rather than naming keys - and inventing three keys to fill a parameter is
 * how a public surface acquires members nobody chose. The consequence, stated
 * rather than left to be found: S 3.4.3's precedence rule is asserted at the
 * core in `field-context.spec.ts` and ships **untested end to end**, because
 * no `/reactive` path produces a field-local key. It gets settled by whichever
 * phase first has a consumer for one. Until then the context's lookups are
 * `createNamesContext`'s: the one that reads a control's value and, for a key it
 * does not answer, the one that reads a control's state.
 *
 * **A rule or a template reads a control's state by name**: `email$touched`,
 * `email$dirty`, `email$valid`, `email$invalid` and `email$pending`, for a
 * control `email`. A mirrored control that has the whole name is read instead.
 *
 * **A `FormArray` is read as a value**, every row of it, the disabled ones too,
 * so `items[1]` is its second row.
 *
 * **A field's `rows` are bound once for each row of the `FormArray` of its name**,
 * as `binding.fields['items'].rows()`, a signal of one {@link RowBinding} a row.
 * A rule in a row reads a name of the row's controls, then of the rows' around it,
 * then of the form's, and takes the first that is there, whatever its value.
 *
 * **`$form` reads the form's own names**, `$form.email` and
 * `$form.email$touched`, and **`$index` a row's place**, from 0; it is absent in
 * a rule that is in no row. A mirrored control of either name is read instead.
 *
 * **The mirror is built once, for the whole form, and once for each row.** Per field
 * would build N mirrors over one group: N x the live `toSignal` subscriptions
 * step 5 counts, and trap 5's O(N) diff running N times per `group.events`
 * emission, on a signal that already fires several times per interaction.
 *
 * **Constructed, not computed.** `toSignal` opens with
 * `assertNotInReactiveContext`, so calling this from inside an `effect()` or a
 * `computed()` throws out of the mirror with an error naming `toSignal` and
 * nothing naming this library. A form binding belongs in a service or a
 * factory, which is the same premise `injector` being required rests on.
 *
 * **Teardown runs off a child injector, and there is only one of them**
 * (S 3.7, amended in step 5). The binding opens an `EnvironmentInjector` under
 * the caller's and scopes *both* the mirror and every `createEvalSignal` to it,
 * so `destroy()` releases the whole mirror - every per-control subscription
 * and the `group.events` one - in a single call, and a bind that
 * throws part-way through releases exactly the same thing however far it got.
 * The plan's earlier premise, that releasing the mirror needed a handle
 * `createControlSource` does not return, was wrong: step 3 had already measured
 * that destroying the injector drops every control's observer count to 0 and
 * ends the diffing.
 *
 * A row has a child of that child, which ends when the row leaves the array or
 * with the binding.
 *
 * The `EvalSignal`s are **not** covered by that, and that is the point of the
 * count: built with an explicit injector, they take no `DestroyRef`
 * registration, so `destroy()` walks them itself and N x M of them is what a
 * spec asserts rather than "the form's destroy ran".
 *
 * @param schema - The fields to bind. Validated at construction: a duplicate
 *                 name, a non-string rule, a name that resolves off
 *                 `Object.prototype`, and a control that is neither a
 *                 `FormControl` nor a `FormArray` all throw here rather than
 *                 surfacing later as an evaluation result nobody can trace. So
 *                 does a rule that `guardIdentifiers` refuses, parsed as it is
 *                 compiled: one naming a member of `Object.prototype` as an
 *                 identifier (since 0.3.0), or one holding a statement `eval-core` does
 *                 not evaluate, anywhere in it (since 0.8.0; a top-level label
 *                 since 0.5.0) - a label is what a rule starting with a
 *                 colon-joined name is when `eval-core`'s
 *                 `provideColonIdentifiers()` is absent. A rule that does not
 *                 parse throws from its compile, later in this call. A
 *                 `template` that is not a string throws here, and so does one
 *                 that does not compile, its message listing each problem. The
 *                 fields of `rows` are checked too, whether or not there is a
 *                 row, and there a rule that does not parse throws here. So do
 *                 a `rows` that is not an array, one for a control that is not a
 *                 `FormArray`, and one for an array with a row that is not a
 *                 `FormGroup`. It is read once, here.
 * @param group - A `FormGroup` of `FormControl`s and `FormArray`s.
 * @param options - `injector` is **required**, not optional: S 3.7's argument
 *                  is that every `EvalSignal` here has no auto-teardown, and
 *                  an optional injector would silently vary that for a call
 *                  that happened to sit in an injection context. `onError`
 *                  defaults to `'undefined'` - the opposite of
 *                  `eval-signals`' default, and resolved *here* rather than
 *                  forwarded absent, since `createEvalSignal` would otherwise
 *                  supply `'throw'` (S 3.4.4). `styleProperties` lists the
 *                  names a `style` property's map may hold, and is read once,
 *                  here: a value other than `undefined` that is not an array,
 *                  or an entry that is not a string, throws; without it every
 *                  `style` property is `{}`. `template` holds the options every
 *                  `template` property is compiled and rendered with, read once,
 *                  here: see `FieldTemplateOptions`. The template is compiled
 *                  with colon-joined names exactly when the rules are parsed
 *                  with them, under `eval-core`'s `provideColonIdentifiers()`.
 * @returns The bound properties keyed by field name, and the `destroy()` that
 *          ends them.
 */
export const bindFieldProperties = (
  schema: readonly FieldSchema[],
  group: FormGroup,
  options: {
    injector: Injector;
    onError?: ExpressionErrorPolicy;
    styleProperties?: readonly string[];
    template?: FieldTemplateOptions;
  }
): FormBinding => {

  // `?.` and the `inject` fallback are not defensive dressing: the type makes
  // `injector` required, but a JavaScript caller can omit it, and reading
  // `.get` off `undefined` is a `TypeError` naming nothing. `toSignal` solves
  // the same problem the same way (`rxjs-interop.mjs:106`), and it is what
  // keeps the error a caller sees NG0203 - naming the injection context -
  // rather than a property read on `undefined`. `control-mirror.ts` orders
  // its own statements for that error; this preserves it one layer up.
  //
  // First, ahead of the parser below, because NG0203 names the token whose
  // injection failed: so the error a caller with no injector sees outside a
  // context still names `EnvironmentInjector`. It opens nothing, so `checkFields`
  // still runs before any subscription exists - but after this line and the
  // parser's, so an error resolving from the injector now precedes the
  // schema's: NG0203 for a caller with no injector outside a context, NG0205
  // for a destroyed one. Up to 0.4.x the schema's error came first
  // (`docs/colon-identifiers/phase-9-plan.md` step 6).
  const parent =
    options?.injector?.get(EnvironmentInjector) ?? inject(EnvironmentInjector);

  // Resolved as `createEvalSignal` resolves `CompilerService` - the given
  // injector, or `inject()` without one - so the check below parses with the
  // `ParserService` the rules are compiled through - for every bind, whether or
  // not the schema holds a rule. Without an injector the binding throws below
  // whatever this resolves; the fallback is reached only inside a context,
  // where it succeeds, and it is what lets `checkFields` report a schema's error
  // ahead of the missing injector there, as up to 0.4.x.
  const parser = options?.injector
    ? options.injector.get(ParserService)
    : inject(ParserService);

  // Read once per bind, from the parser the rules are parsed through
  // (Phase 18's reading 15): the key is absent without the provider.
  const templateSettings = readFieldTemplateOptions(
    options?.template,
    parser.parserOptions.colonIdentifiers === true,
    'bindFieldProperties'
  );

  // Before the mirror, deliberately. A rejection then opens no
  // subscription at all, which is a stronger statement than "the catch below
  // releases it" and is asserted separately.
  const checked = checkFields(schema, { parser, template: templateSettings });

  checkControls(group, checked);

  // With the schema's checks, and for the same reason: whether or not a field
  // has a `style` rule, a wrong `styleProperties` is the caller's error, and
  // it is reported before any subscription exists.
  const styleProperties = readStyleProperties(options?.styleProperties);

  // The other arm of the same problem, and the fallback above is what opens
  // it: *inside* an injection context that fallback succeeds, so a caller who
  // omitted the required `injector` would get a working binding parented at
  // the ambient environment injector - with no auto-teardown and no
  // diagnostic. That is the exact silent variation S 3.7 makes `injector`
  // required to prevent, so it is rejected here by name rather than left to
  // surface as a leak. Outside a context the `parent` line has already thrown
  // NG0203 and this is unreachable.
  if (!options?.injector) {
    throw new Error(
      `bindFieldProperties requires an 'injector': every signal it creates is built ` +
      `with one and therefore takes no DestroyRef registration, so an ambient ` +
      `injection context would silently vary when teardown runs.`
    );
  }

  const scope = createEnvironmentInjector([], parent);

  const onError = options.onError ?? 'undefined';

  // The render's options, the same for every template of the binding.
  const renderOptions = {
    onError: toTemplatePolicy(onError),
    ...(templateSettings.onErrorPrint === undefined
      ? {}
      : { onErrorPrint: templateSettings.onErrorPrint }),
  };

  // What ends each signal, in creation order, so the `catch` below releases
  // exactly what exists rather than walking the fields - which hold nothing for
  // the field that threw and nothing at all for a throw in
  // `createControlMirror`.
  const ends: (() => void)[] = [];

  let destroyed = false;

  // The registration on the *caller's* injector, held so `destroy()` can drop
  // it. See below for why it exists at all.
  let unregister: (() => void) | undefined;

  const destroy = (): void => {

    if (destroyed) {
      return;
    }

    destroyed = true;

    // Cleared before it is called, so a teardown driven *by* the caller's
    // injector does not turn around and mutate the hook list that injector is
    // iterating - the pattern and the reason of `createEvalSignal`'s
    // `destroyRef.onDestroy` wrapper (`eval-signal.ts`), which clears its
    // handle before calling `destroy()`.
    const release = unregister;
    unregister = undefined;
    release?.();

    // The scope is ended whatever a signal's `destroy` did, because `destroyed`
    // is already set: one that throws - a consumer calling this from inside a
    // `computed()` reaches NG0600 - would otherwise leave the scope alive with
    // the retry guarded into a no-op, and every mirror subscription live with no
    // way back.
    //
    // Last, and idempotence is why the guard above exists at all:
    // `R3Injector.destroy()` opens with `assertNotDestroyed` and throws NG0205
    // on a second call.
    endAll([...ends, () => scope.destroy()]);
  };

  // **The scope is detached, not merely shorter-lived.**
  // `createEnvironmentInjector` does not register the child with its parent's
  // destroy hooks, so without this the mirror would outlive the injector the
  // caller scoped it to - and step 4, which passed that injector to
  // `createControlSource` directly, released everything when it died. A
  // consumer who wires a binding to a component or route injector and forgets
  // `destroy()` would otherwise retain N subscriptions, the mirror, the N
  // contexts and the form itself for the life of the root injector, silently.
  // `destroy()` stays the documented call; this is the net under it.
  unregister = options.injector.get(DestroyRef).onDestroy(() => {
    unregister = undefined;
    destroy();
  });

  try {

    // Scoped to the child, not to the caller's injector: it is what makes the
    // mirror's subscriptions releasable at all without a handle.
    //
    // Nothing is left to refuse: `checkControls` has met every control there is.
    const fields = bindLevel(
      checked,
      { group, scope, outer: [], refused: [], ends },
      { injector: options.injector, onError, renderOptions, styleProperties }
    );

    return { fields, destroy };

  } catch (error) {
    // A *parse* error is the reachable case (S 3.4.4's amendment):
    // `createEvalSignal` compiles eagerly, so `visible: 'country ==='` throws
    // from inside `bindLevel` with the mirror already open - and the caller
    // holds no handle to any of it, because the binding never returned.
    destroy();
    throw error;
  }
};
