/**
 * The rule format, as TypeScript types: the Phase 12 plan's § 3.2, which is
 * the design's § 2.1 and § 2.9 field by field. JSON is canonical; these types
 * describe what `compileRule` accepts, and it checks every field again at run
 * time, since a rule usually arrives as text.
 *
 * Every expression field is a string of `eval-core` expression text. A label,
 * a case's `value`, is a constant: a string, a finite number or a boolean.
 */

/**
 * One rule. Only `id` is required; a missing section is an empty one.
 *
 * `name`, `description` and `meta` are carried and never read. `triggers` and
 * `onError` are checked and compiled, and `evaluateRule` runs neither: an
 * engine `createRuleEngine` or `createAsyncRuleEngine` returns reads `triggers`
 * to choose the top-level rules an event runs, and runs a rule's `onError`
 * items after its run for an event fails, unless the facts end its part of the
 * event, or its workflow's node, before its batch, and after its batch fails or
 * is refused with an effect of the rule in it, and in neither case once the
 * event is cancelled.
 */
export interface Rule {
  /** Any non-empty string; it need not be an identifier. */
  readonly id: string;
  /**
   * `'rule'`, or absent. A sequence or a branch, which a rule engine loads,
   * names its kind, and `compileRule` refuses any other value.
   */
  readonly kind?: 'rule';
  readonly name?: string;
  readonly description?: string;
  /** The host's own data about the rule, any JSON value. */
  readonly meta?: unknown;
  /** `false` makes every evaluation of the rule do nothing. Default `true`. */
  readonly active?: boolean;
  /** A decision that matches no case is an error. Default `false`. */
  readonly strict?: boolean;
  /**
   * Overrides the compile option for this rule's filter, calculations and
   * decisions. An effect item is one call whatever this is.
   */
  readonly statements?: boolean;
  /**
   * Expression-level detail in the trace: with it, each `'field'` entry also
   * holds `namesRead`, `evalTrace` and `evalTraceTruncated`; without it, none
   * does. Default `false`.
   */
  readonly debug?: boolean;
  readonly triggers?: readonly RuleTrigger[];
  readonly filter?: RuleFilter;
  /** Effect items. */
  readonly onInit?: readonly string[];
  readonly calculations?: readonly RuleCalculation[];
  readonly decisions?: readonly RuleDecision[];
  readonly outputs?: readonly RuleOutput[];
  /**
   * The names the rule exports, each evaluated by `evaluateRule` after the
   * outputs, and read as `run.<name>` by the later nodes of the rule's
   * workflow.
   */
  readonly exports?: readonly RuleExport[];
  /**
   * Effect items, which may read `error`, `{ phase, message }`, `phase`
   * `'evaluate'` or `'commit'`.
   */
  readonly onError?: readonly string[];
}

/** What starts a rule: a host-defined event name, and a pattern on its payload. */
export interface RuleTrigger {
  readonly event: string;
  readonly match?: { readonly [key: string]: unknown };
}

/** Whether the rule applies: a pattern on the facts, then an expression. */
export interface RuleFilter {
  readonly match?: { readonly [key: string]: unknown };
  readonly when?: string;
}

/** A guarded assignment of `calc.<name>`. The first one creates the name. */
export interface RuleCalculation {
  /** An identifier, `[A-Za-z_$][A-Za-z0-9_$]*`. */
  readonly name: string;
  readonly when?: string;
  readonly value: string;
}

/** A flat list of cases; the first whose `if` is truthy gives the label. */
export interface RuleDecision {
  /** An identifier, `[A-Za-z_$][A-Za-z0-9_$]*`. */
  readonly name: string;
  /** Overrides the rule's `strict` for this decision. */
  readonly strict?: boolean;
  readonly cases: readonly RuleDecisionCase[];
}

/** A case. One with no `if` always matches, and must be the last. */
export interface RuleDecisionCase {
  readonly if?: string;
  /** A label: a constant, never an expression. */
  readonly value: string | number | boolean;
}

/** Effect items, evaluated in order when a decision's label is one of `is`. */
export interface RuleOutput {
  readonly on: {
    readonly decision: string;
    readonly is: string | number | boolean | readonly (string | number | boolean)[];
  };
  /** Each item is one call of a declared effect. */
  readonly items: readonly string[];
}

/** A name the rule exports, and its value. */
export interface RuleExport {
  /** An identifier, `[A-Za-z_$][A-Za-z0-9_$]*`, and no other export's. */
  readonly name: string;
  /** One expression, whatever the rule's `statements` is. */
  readonly value: string;
}

/**
 * A node of the set a rule engine loads: a rule, a sequence or a branch. Only
 * a top-level node has `triggers`. `compileRule` compiles a rule alone.
 */
export type RuleNode = Rule | RuleSequence | RuleBranch;

/** A sequence, a workflow node: its children, in `nodes`, each a node or an array of rules. */
export interface RuleSequence {
  readonly kind: 'sequence';
  /** Any non-empty string, distinct from every other node's in the set, at any depth. */
  readonly id: string;
  readonly name?: string;
  readonly description?: string;
  /** The host's own data about the node, any JSON value. */
  readonly meta?: unknown;
  /** Default `true`. */
  readonly active?: boolean;
  /** A top-level node's only. */
  readonly triggers?: readonly RuleTrigger[];
  /**
   * What a child that fails does: under `'stop'`, the default, no later child
   * runs; under `'continue'`, the next one does. Under either, the sequence
   * has failed.
   */
  readonly onError?: 'stop' | 'continue';
  /** At least one. */
  readonly nodes: readonly (RuleNode | readonly Rule[])[];
}

/** A branch, a workflow node: its cases, in order, a case with no `if` the last. */
export interface RuleBranch {
  readonly kind: 'branch';
  /** Any non-empty string, distinct from every other node's in the set, at any depth. */
  readonly id: string;
  readonly name?: string;
  readonly description?: string;
  /** The host's own data about the node, any JSON value. */
  readonly meta?: unknown;
  /** Default `true`. */
  readonly active?: boolean;
  /** A top-level node's only. */
  readonly triggers?: readonly RuleTrigger[];
  /** At least one. */
  readonly cases: readonly RuleBranchCase[];
}

/** A branch's case: a guard, and the node it chooses. */
export interface RuleBranchCase {
  /** One expression. A case with no `if` always matches, and must be the last. */
  readonly if?: string;
  readonly node: RuleNode | readonly Rule[];
}
