import { Signal, computed, untracked } from '@angular/core';
import type { RootFieldContext, SchemaPath } from '@angular/forms/signals';
import type { parse } from '@zvenigora/ng-eval-core';
import { simple } from 'acorn-walk';
import { FieldState, FieldStateError, readStateKey } from './field-state';
import type { ModelSource } from './model-source';
import { type Place, keysOf } from './row-scope';

/**
 * What a rule finds the form's root and its own place in it through: the context
 * Angular hands it.
 */
export type RuleFieldContext = Pick<RootFieldContext<unknown>, 'fieldTreeOf' | 'pathKeys'>;

/** A field: its state when called, and the fields below it by key. */
type Field = (() => { value: () => unknown } & Record<FieldState, () => boolean>) & {
  readonly [key: string]: Field | undefined;
};

/** What one registration reads the states of fields through. */
export interface StateReader {

  /**
   * Refuses a state that the rule names and may not read, as far as the names
   * written in it say: at registration (the Phase 7 plan's D6, R4).
   */
  checkNames: (node: ReturnType<typeof parse>) => void;

  /**
   * Runs the rule under the context Angular hands it, having refused a state it
   * names that depends on it (D4, R6).
   */
  run: <T>(context: RuleFieldContext, walk: () => T) => T;

  /**
   * The state a key names, tracked, or `undefined` for any other key. Asked for
   * a key whose value neither the model nor a row has. `place` is a rule's that
   * runs in a row, and the field is then looked for in its rows first.
   */
  read: (key: string, place?: Place) => unknown;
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

  /**
   * The path a rule is on, given by a registrar whose rule changes the state of
   * its field: a hidden or a disabled field reads as valid and not touched, and
   * so counts for nothing in the state of what holds it. Absent for the others.
   */
  readonly changes?: unknown;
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
 *
 * **In a row, `price$touched` is the state of the field that `price` is**: that
 * of the innermost row that holds `price`, and of the form where none does (the
 * Phase 21 plan's R3, § 3.4). What depends on the rule is told by path, since
 * another cell of the row has a state that a rule on this one can read (R6).
 */
export const createStateReader = (
  { source, model, root, caseInsensitive, caller, changes }: StateReaderOptions
): StateReader => {

  // The field `root` stands for, found in the rule's own run, and `undefined`
  // where it is a path of another form. It is not dropped when the run ends: a
  // function that a rule hands out can read a state later, as it can a value.
  //
  // It is not found when a state is read, since such a function can be called
  // inside another field's rule: Angular climbs from a context by the depth of
  // the rule that is running, and keeps what it finds, or its error.
  let form: Field | undefined;

  // The context of the run under way, and of none between runs. One
  // registration can run for several fields, of a schema that two groups share,
  // and inside its own run for another, so a run puts back the one it found.
  let running: RuleFieldContext | undefined;

  // The states' names written in the rule, for `run`'s check.
  let written: readonly string[] = [];

  // The field of a row that a name is, for each place that asked: a `computed`,
  // so that a rule does not run again as its row moves, for the field goes with
  // the row. Held by the place, weakly, as the rows are.
  const rowFields = new WeakMap<Place, Map<string, Signal<Field | undefined>>>();

  /** The state a key names where the model does not hold the key itself. */
  const named = (key: string): { field: string; state: FieldState } | undefined => {
    const parsed = readStateKey(key, caseInsensitive);

    return parsed === undefined || source.heldKey(key, caseInsensitive)() !== undefined
      ? undefined
      : parsed;
  };

  /** The row of `place` that holds the name, where the place is in one. */
  const holderOf = (place: Place | undefined, name: string) =>
    place === undefined || !source.rows.inRow(place)
      ? undefined
      : source.rows.holder(place, name, caseInsensitive);

  /** The field a name is in the row that holds it, below the form's `root`. */
  const rowField = (root: Field, place: Place, name: string): Field | undefined => {

    let fields = rowFields.get(place);

    if (fields === undefined) {
      rowFields.set(place, fields = new Map());
    }

    let cell = fields.get(name);

    if (cell === undefined) {
      cell = computed(() => {
        const holder = holderOf(place, name);

        return holder === undefined
          ? undefined
          : [...(keysOf(place) ?? []).slice(0, holder.depth), holder.name]
            .reduce<Field | undefined>((field, key) => field?.[key], root);
      });
      fields.set(name, cell);
    }

    return cell();
  };

  const dependsOnRule = (key: string): FieldStateError =>
    new FieldStateError(
      `${caller}: '${key}' names a state that depends on this rule: that of the rule's own ` +
      `field, of a field that holds it or of a field inside it.`
    );

  /**
   * Refuses the state of a field that `isOwn` says depends on the rule, which is
   * on that field, below it, or on the whole form (D4, R5). `isOwn` is asked of
   * the model's spelling (R7), and of the name as spelled where the model has no
   * such field, so that a rule does not wait for the field to be refused.
   */
  const refuseOwn = (key: string, field: string, isOwn: (name: string) => boolean): void => {
    if (isOwn(source.heldKey(field, caseInsensitive)() ?? field)) {
      throw dependsOnRule(key);
    }
  };

  /**
   * The same by the place of the run under way, for a rule that changes state:
   * the field named is the rule's own, holds it or is inside it, where the path
   * of one is the start of the other's (the Phase 21 plan's R6). A field that
   * has left the form is none of these, and counts for no state in it.
   *
   * The paths are read untracked: fields that hold one another go on doing so
   * as rows move. Which row holds the name is tracked, as it can change.
   */
  const refuseRunning = (key: string, field: string, place: Place | undefined): void => {
    if (changes === undefined || running === undefined) {
      return;
    }

    const { pathKeys } = running;
    const keys = untracked(() => keysOf(pathKeys));
    const holder = holderOf(place, field);

    if (keys === undefined) {
      return;
    }

    if (place === undefined || holder === undefined) {
      refuseOwn(key, field, (name) => keys.length === 0 || keys[0] === name);
      return;
    }

    const path = [...untracked(() => keysOf(place) ?? []).slice(0, holder.depth), holder.name];

    if (path.every((step, at) => at >= keys.length || step === keys[at])) {
      throw dependsOnRule(key);
    }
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
  const isRoot = (field: Field): boolean =>
    untracked(() => field().value() === model());

  return {

    checkNames: (node) => {
      written = freeNames(node, caseInsensitive)
        .filter((name) => readStateKey(name, caseInsensitive) !== undefined);

      untracked(() => {
        for (const name of written) {
          const found = named(name);

          if (found === undefined) {
            continue;
          }

          if (root === undefined) {
            throw needsRoot(name);
          }

          // Angular gives one path object for a key of a path, so this tells the
          // rule's own top-level field. A path it does not tell, such as one of
          // a schema that `applyWhen(p, …)` applies, is told when the rule runs.
          if (changes !== undefined) {
            refuseOwn(name, found.field, (field) =>
              changes === root || changes === (root as Record<string, unknown>)[field]);
          }
        }
      });
    },

    run: (context, walk) => {
      const outer = running;
      running = context;

      try {
        if (root !== undefined) {
          try {
            form = untracked(() => context.fieldTreeOf(root as never)) as unknown as Field;
          } catch {
            form = undefined;
          }

          // Before the walk, so that a rule fails when it is tried, and not when
          // its data takes it to the branch that names the state.
          for (const name of changes === undefined ? [] : written) {
            const found = holderOf(context.pathKeys, name) === undefined ? named(name) : undefined;

            if (found !== undefined) {
              refuseRunning(name, found.field, context.pathKeys);
            }
          }
        }

        return walk();
      } finally {
        running = outer;
      }
    },

    read: (key, place) => {
      const found = named(key);

      if (found === undefined) {
        return undefined;
      }

      if (root === undefined) {
        throw needsRoot(key);
      }

      refuseRunning(key, found.field, place);

      const holder = holderOf(place, found.field);

      // Angular has no field for a key the model lacks, nor for one whose value
      // is `undefined`.
      const field = holder === undefined
        ? source.fieldKey(found.field, caseInsensitive)()
        : holder.absent ? undefined : holder.name;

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
      const child = place === undefined || holder === undefined
        ? form[field]
        : rowField(form, place, found.field);

      return child === undefined ? undefined : child()[found.state]();
    },
  };
};
