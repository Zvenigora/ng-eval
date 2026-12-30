import { Signal, untracked } from '@angular/core';
import type { RootFieldContext, SchemaPath } from '@angular/forms/signals';
import type { parse } from '@zvenigora/ng-eval-core';
import { simple } from 'acorn-walk';
import { FieldState, FieldStateError, readStateKey } from './field-state';
import type { ModelSource } from './model-source';

/** What a rule finds the form's root through: the context Angular hands it. */
export type RuleFieldContext = Pick<RootFieldContext<unknown>, 'fieldTreeOf'>;

/** The root field: its state when called, and the fields below it by key. */
type RootField = (() => { value: () => unknown }) &
  Readonly<Record<string, (() => Record<FieldState, () => boolean>) | undefined>>;

/** What one registration reads the states of fields through. */
export interface StateReader {

  /**
   * Refuses a state that the rule names and may not read, as far as the names
   * written in it say: at registration (the Phase 7 plan's D6, R4).
   */
  checkNames: (node: ReturnType<typeof parse>) => void;

  /** Takes the context Angular hands the rule, inside each run of it. */
  enter: (context: RuleFieldContext) => void;

  /**
   * The state a key names, tracked, or `undefined` for any other key. Asked for
   * a key whose value the model does not have.
   */
  read: (key: string) => unknown;
}

/** What `createStateReader` is given. */
export interface StateReaderOptions {
  readonly source: ModelSource;

  /** The factory's model. */
  readonly model: Signal<unknown>;

  /** The registration's resolved `root`. */
  readonly root: SchemaPath<object> | undefined;

  /** The registration's resolved casing rule. */
  readonly caseInsensitive: boolean;

  /** The registrar, which each message names. */
  readonly caller: string;
}

/**
 * `root`, read where it is given (the Phase 7 plan's R10): `undefined` is
 * absent, and anything else that is not an object, `null` among them, throws,
 * the message naming `caller`. Whether an object is the right path is not known
 * before a rule runs, so `createStateReader`'s `read` asks that.
 */
export const readRoot = (
  value: SchemaPath<object> | undefined,
  caller: string
): SchemaPath<object> | undefined => {

  if (value !== undefined && (typeof value !== 'object' || value === null)) {
    throw new Error(
      `${caller}: root must be the root path of the schema, the p of schema((p) => ...), ` +
      `not ${value === null ? 'null' : typeof value}.`
    );
  }

  return value;
};

/**
 * The names an expression reads as variables, less those it binds or assigns.
 *
 * `acorn-walk` gives a binding and an assignment's target as a
 * `VariablePattern`, never as an `Identifier`, and what `++` or `--` assigns as
 * an `Identifier`, so that is put with them. A name in both sets is left out,
 * wherever each stands: telling an outer read of a name from an inner binding
 * of it takes a scope analysis, and what this leaves out is refused when it is
 * read. Under `caseInsensitive` the two sets are compared without case, as the
 * walk finds a rule's own variable (R7).
 */
const freeNames = (node: ReturnType<typeof parse>, caseInsensitive: boolean): string[] => {

  if (node === undefined) {
    return [];
  }

  const fold = (name: string): string => caseInsensitive ? name.toLowerCase() : name;
  const read = new Set<string>();
  const bound = new Set<string>();

  const visitors = {
    Identifier: ({ name }: { name: string }) => { read.add(name); },
    VariablePattern: ({ name }: { name: string }) => { bound.add(fold(name)); },
    UpdateExpression: ({ argument }: { argument: { name?: string } }) => {
      if (argument.name !== undefined) {
        bound.add(fold(argument.name));
      }
    },
  };

  simple(node, visitors as unknown as Parameters<typeof simple>[1]);

  return [...read].filter((name) => !bound.has(fold(name)));
};

/**
 * Builds what one registration reads the states of fields through (the Phase 7
 * plan's § 3.4).
 *
 * A rule on `p.city` is handed its own field's state and no route to another's,
 * so `email$touched` is read as `context.fieldTreeOf(root).email().touched()`,
 * from the schema's root path that the host gives as `root` (D2, D9).
 *
 * **Every key is asked of the model first**, by the caller for its value and
 * here for its presence: a model that holds the key `email$touched` answers for
 * it, while its value is `undefined` too (R2). Each question about the model is
 * asked through the source's memo, so a rule follows a field, or a key of the
 * whole name, that comes and goes (R3).
 */
export const createStateReader = (
  { source, model, root, caseInsensitive, caller }: StateReaderOptions
): StateReader => {

  // The field `root` stands for, found in the rule's own run, and `undefined`
  // where it is a path of another form. It is not dropped when the run ends: a
  // function that a rule hands out can read a state later, as it can a value.
  //
  // It is not found when a state is read, since such a function can be called
  // inside another field's rule: Angular climbs from a context by the depth of
  // the rule that is running, and keeps what it finds, or its error.
  let form: RootField | undefined;

  /** The state a key names where the model does not hold the key itself. */
  const named = (key: string): { field: string; state: FieldState } | undefined => {
    const parsed = readStateKey(key, caseInsensitive);

    return parsed === undefined || source.heldKey(key, caseInsensitive)() !== undefined
      ? undefined
      : parsed;
  };

  const needsRoot = (key: string): FieldStateError =>
    new FieldStateError(
      `${caller}: '${key}' names the state of a field, and reading one needs the root ` +
      `option: root: p, with the p of schema((p) => ...), on createExpressionRules or on ` +
      `this registration.`
    );

  // A path below the root, or a nested schema's `p`, stands for a group, whose
  // value is not the model's. The path of a schema applied to the whole form,
  // as `applyWhen(p, …)` applies one, is as good as the form's own. Untracked,
  // or the rule would depend on the whole model.
  const isRoot = (field: RootField): boolean =>
    untracked(() => field().value() === model());

  return {

    checkNames: (node) => {
      if (root !== undefined) {
        return;
      }

      untracked(() => {
        for (const name of freeNames(node, caseInsensitive)) {
          if (named(name) !== undefined) {
            throw needsRoot(name);
          }
        }
      });
    },

    enter: (context) => {
      if (root === undefined) {
        return;
      }

      try {
        form = untracked(() => context.fieldTreeOf(root as never)) as unknown as RootField;
      } catch {
        form = undefined;
      }
    },

    read: (key) => {
      const found = named(key);

      if (found === undefined) {
        return undefined;
      }

      if (root === undefined) {
        throw needsRoot(key);
      }

      // Angular has no field for a key the model lacks, nor for one whose value
      // is `undefined`.
      const field = source.fieldKey(found.field, caseInsensitive)();

      if (field === undefined) {
        return undefined;
      }

      if (form === undefined || !isRoot(form)) {
        throw new FieldStateError(
          `${caller}: '${key}' names the state of a field, and root does not stand for the ` +
          `whole of this form, over the model createExpressionRules was given.`
        );
      }

      // Not `form[field]?.()`, whose ES2016 form asks a field for `call`, which
      // Angular answers with a child of that name.
      const child = form[field];

      return child === undefined ? undefined : child()[found.state]();
    },
  };
};
