import {
  type CompiledRule,
  type RuleEffectDeclaration,
  type RuleProblem,
  type Settings,
  compileWithSettings,
  readOptions,
} from './compile-rule';
import { isPlainObject } from './pattern';
import { describeShape } from './rule-context';
import type { RuleEffect } from './rule-result';

/**
 * `createRuleEngine`: the Phase 13 plan's § 3, each exit criterion of whose
 * steps is a row of `rule-engine.spec.ts`.
 */

/**
 * What `createRuleEngine` takes. Any other own key throws, a symbol or a
 * non-enumerable one included, and an own field whose value is `undefined`
 * is absent.
 */
export interface RuleEngineOptions {
  /** The facts port, a function. Required. */
  readonly facts: () => Readonly<Record<string, unknown>>;
  /** The commit port, a function. Required. */
  readonly sink: (effects: readonly RuleEffect[]) => void;
  /**
   * The host's functions, implementations by name: each name is declared to
   * `compileRule` for every rule the engine loads.
   */
  readonly functions?: Readonly<Record<string, (...args: never[]) => unknown>>;
  /** The effects declared to `compileRule` for every rule the engine loads. */
  readonly effects?: Readonly<Record<string, RuleEffectDeclaration>>;
  /** Handed to `compileRule` for every rule the engine loads. Default `false`. */
  readonly statements?: boolean;
  /** Handed to `compileRule` for every rule the engine loads. Default `false`. */
  readonly colonIdentifiers?: boolean;
}

/**
 * What `load` returns: `ok` and no problem when the set loaded, and otherwise
 * every problem found, each path prefixed by its rule's index in the set,
 * `[2].decisions[0].cases[1].if`, and a rule's own problem at `[2]`.
 */
export interface RuleEngineLoadResult {
  readonly ok: boolean;
  readonly problems: readonly RuleProblem[];
}

/** An engine `createRuleEngine` returned. */
export interface RuleEngine {
  /**
   * Compiles each rule with the engine's options. When none has a problem,
   * and no rule's `id` is that of an earlier rule, the rules become the
   * engine's set, in their order; otherwise nothing loads. The result holds
   * every problem `compileRule` gave, and a `duplicate-id` problem at
   * `[i].id` for each rule that compiled whose `id` an earlier rule that
   * compiled has: a rule that did not compile is compared with none. An empty
   * array loads an empty set.
   *
   * @param rules the rules, each as `compileRule` takes one
   * @throws TypeError for `rules` that is not an array
   */
  load(rules: readonly unknown[]): RuleEngineLoadResult;
}

const CALLER = 'createRuleEngine';
const OPTION_KEYS: readonly string[] = ['facts', 'sink', 'functions', 'effects', 'statements', 'colonIdentifiers'];

/** The options, checked and copied. Internal. */
interface EngineSettings {
  readonly facts: () => unknown;
  readonly sink: (effects: readonly RuleEffect[]) => void;
  readonly functions: Readonly<Record<string, unknown>>;
  readonly compile: Settings;
}

/** A field of the options, read once, as an own property; `undefined` is absent. */
const ownField = (value: object, key: string): unknown =>
  Object.prototype.hasOwnProperty.call(value, key) ? (value as Record<string, unknown>)[key] : undefined;

/**
 * The options, checked: a mistake here is the caller's code, so it throws.
 * Each implementation is read once, checked and copied in that reading.
 * `statements`, `colonIdentifiers` and `effects` go to `compileRule`'s own
 * reader, with the names of the functions, and what it throws passes through.
 */
const readEngineOptions = (options: unknown): EngineSettings => {
  if (!isPlainObject(options)) {
    throw new TypeError(
      `${CALLER} takes its options as a plain object, { facts, sink, functions?, effects?, statements?, ` +
      `colonIdentifiers? }: this is ${describeShape(options)}.`
    );
  }
  for (const key of Reflect.ownKeys(options)) {
    if (typeof key !== 'string' || !OPTION_KEYS.includes(key)) {
      throw new TypeError(
        `${CALLER}'s options have no field ${String(key)}: they are facts, sink, functions, effects, ` +
        `statements and colonIdentifiers.`
      );
    }
  }
  const port = (key: 'facts' | 'sink'): unknown => {
    const value = ownField(options, key);
    if (typeof value !== 'function') {
      throw new TypeError(`${CALLER}'s option ${key} is a function, and required: this is ${describeShape(value)}.`);
    }
    return value;
  };
  const facts = port('facts') as () => unknown;
  const sink = port('sink') as (effects: readonly RuleEffect[]) => void;
  const given = ownField(options, 'functions');
  const functions: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  const names: string[] = [];
  if (given !== undefined) {
    if (!isPlainObject(given)) {
      throw new TypeError(
        `${CALLER}'s option functions is a plain object of implementations by name: this is ${describeShape(given)}.`
      );
    }
    for (const name of Reflect.ownKeys(given)) {
      if (typeof name !== 'string') {
        throw new TypeError(
          `${CALLER}'s option functions names an implementation by the symbol ${String(name)}: a function's name ` +
          `is a string.`
        );
      }
      const implementation: unknown = given[name];
      if (typeof implementation !== 'function') {
        throw new TypeError(
          `${CALLER}'s option functions holds ${name} as ${describeShape(implementation)}, not a function.`
        );
      }
      functions[name] = implementation;
      names.push(name);
    }
  }
  const compile = readOptions({
    statements: ownField(options, 'statements') as boolean | undefined,
    colonIdentifiers: ownField(options, 'colonIdentifiers') as boolean | undefined,
    functions: names,
    effects: ownField(options, 'effects') as Readonly<Record<string, RuleEffectDeclaration>> | undefined,
  });
  return { facts, sink, functions: Object.freeze(functions), compile };
};

/** A set's rule's problem: its path prefixed by the rule's index. */
const atIndex = (index: number, problem: RuleProblem): RuleProblem =>
  Object.freeze({
    code: problem.code,
    path: problem.path === '' ? `[${index}]` : `[${index}].${problem.path}`,
    message: problem.message,
  });

/**
 * Creates a rule engine, with no rule loaded.
 *
 * @param options `facts` and `sink`, the ports, each a function and required;
 *   `functions`, the host's implementations by name; and `effects`,
 *   `statements` and `colonIdentifiers`, which every compile uses
 * @returns the engine, frozen
 * @throws TypeError for options that are not a plain object, or that hold an
 *   own key it does not define, a symbol or a non-enumerable one included;
 *   for a `facts` or a `sink` that is not a function, absent included; and
 *   for `functions` that is not a plain object, or whose own keys include a
 *   symbol or a name whose implementation is not a function. What
 *   `compileRule` throws for `statements`, `colonIdentifiers` and `effects`
 *   passes through, with `compileRule`'s message.
 */
export const createRuleEngine = (options: RuleEngineOptions): RuleEngine => {
  const settings = readEngineOptions(options);
  // The set the engine runs, replaced whole by a load that succeeds.
  const state: { rules: readonly CompiledRule[] } = { rules: Object.freeze([]) };

  const load = (rules: readonly unknown[]): RuleEngineLoadResult => {
    if (!Array.isArray(rules)) {
      throw new TypeError(`RuleEngine.load takes the rules as an array: this is ${describeShape(rules)}.`);
    }
    const problems: RuleProblem[] = [];
    const compiled: CompiledRule[] = [];
    // Each id that a rule compiled with, and the index of its first rule.
    const ids = new Map<string, number>();
    for (let index = 0; index < rules.length; index++) {
      const result = compileWithSettings(rules[index], settings.compile);
      if (!result.ok) {
        problems.push(...result.problems.map((problem) => atIndex(index, problem)));
        continue;
      }
      const { id } = result.rule;
      const first = ids.get(id);
      if (first !== undefined) {
        problems.push(
          atIndex(index, {
            code: 'duplicate-id',
            path: 'id',
            message: `The id ${JSON.stringify(id)} is also the id of the rule at [${first}]: the rules of a set have distinct ids.`,
          })
        );
        continue;
      }
      ids.set(id, index);
      compiled.push(result.rule);
    }
    if (problems.length > 0) {
      return Object.freeze({ ok: false, problems: Object.freeze(problems) });
    }
    state.rules = Object.freeze(compiled);
    return Object.freeze({ ok: true, problems: Object.freeze([]) });
  };

  return Object.freeze({ load });
};
