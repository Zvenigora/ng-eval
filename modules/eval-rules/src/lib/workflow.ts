import {
  type CompiledGuard,
  type CompiledRule,
  type CompiledRuleInternals,
  type RuleProblem,
  type RuleProblemCode,
  type Settings,
  compiledRuleInternals,
  compileGuard,
  compileTriggers,
  compileWithSettings,
  own,
} from './compile-rule';
import { isPlainObject } from './pattern';
import { describeShape } from './rule-context';

/**
 * A rule engine's set, as `load` reads it: the Phase 14 plan's § 3.3, with
 * R1 to R4, R8 to R10, D3, D5's second exporter, D9 and D10, each a row of
 * `workflow.spec.ts`.
 */

/** How deeply a workflow nests, the top-level node the first (D10). */
export const MAX_WORKFLOW_DEPTH = 32;

/** A rule, a child of a workflow. Internal. */
export interface LoadedRule {
  readonly kind: 'rule';
  readonly path: string;
  readonly rule: CompiledRule;
}

/** An array of rules, a child of a workflow, which commits as one batch (D8). Internal. */
export interface LoadedRules {
  readonly kind: 'rules';
  readonly path: string;
  readonly rules: readonly LoadedRule[];
}

/** A sequence, at the top or below it. Internal. */
export interface LoadedSequence {
  readonly kind: 'sequence';
  readonly path: string;
  readonly id: string;
  readonly active: boolean;
  /** Empty below the top (R4). */
  readonly triggers: CompiledRuleInternals['triggers'];
  readonly onError: 'stop' | 'continue';
  readonly nodes: readonly LoadedNode[];
}

/** A branch, at the top or below it. Internal. */
export interface LoadedBranch {
  readonly kind: 'branch';
  readonly path: string;
  readonly id: string;
  readonly active: boolean;
  /** Empty below the top (R4). */
  readonly triggers: CompiledRuleInternals['triggers'];
  readonly cases: readonly LoadedCase[];
}

/** A branch's case: its guard compiled, if any, and its node. Internal. */
export interface LoadedCase {
  readonly path: string;
  readonly guard?: CompiledGuard;
  readonly node: LoadedNode;
}

/** A workflow node. Internal. */
export type LoadedWorkflow = LoadedSequence | LoadedBranch;

/** A child of a workflow. Internal. */
export type LoadedNode = LoadedRule | LoadedRules | LoadedWorkflow;

/** What `loadSet` returns: every problem, and the set, which holds nothing when a problem was found. */
export interface LoadedSet {
  readonly problems: readonly RuleProblem[];
  /** The top-level rules, in the set's order. */
  readonly rules: readonly CompiledRule[];
  /** The top-level workflows, in the set's order. */
  readonly workflows: readonly LoadedWorkflow[];
}

const SEQUENCE_FIELDS = [
  'id', 'kind', 'name', 'description', 'meta', 'active', 'triggers', 'onError', 'nodes',
] as const;
const BRANCH_FIELDS = ['id', 'kind', 'name', 'description', 'meta', 'active', 'triggers', 'cases'] as const;
const CASE_FIELDS = ['if', 'node'] as const;

/**
 * Reads a set of nodes, each compiled or checked with `settings`: every
 * problem, each path the node's from the set down, `[1].nodes[0].id`, and the
 * set when there is none. Exported to `rule-engine.ts`, and not from the
 * barrel.
 */
export const loadSet = (nodes: readonly unknown[], settings: Settings): LoadedSet => {
  const loader = new SetLoader(settings);
  const rules: LoadedRule[] = [];
  const workflows: LoadedWorkflow[] = [];
  nodes.forEach((node, index) => {
    const path = `[${index}]`;
    if (Array.isArray(node)) {
      loader.problem(
        'invalid-field',
        path,
        'An array of rules is a child of a sequence or a branch, and not a node of the set.'
      );
      return;
    }
    const kind = loader.kindOf(node, path);
    if (kind === 'rule') {
      const rule = loader.rule(node, path, false);
      if (rule !== undefined) {
        rules.push(rule);
      }
    } else if (kind !== undefined) {
      loader.startWorkflow();
      const workflow = loader.workflow(node as Record<string, unknown>, path, kind, 1);
      if (workflow !== undefined) {
        workflows.push(workflow);
      }
    }
  });
  // D9's check reads a tree that loaded with no other problem.
  if (loader.problems.length === 0) {
    rules.forEach((rule) => loader.reads(rule, new Available()));
    workflows.forEach((workflow) => loader.reads(workflow, new Available()));
  }
  if (loader.problems.length > 0) {
    return { problems: loader.problems, rules: [], workflows: [] };
  }
  return { problems: [], rules: rules.map((rule) => rule.rule), workflows };
};

/** A name or a rule `Available` added: an export's name, or a rule's id and decisions. */
type Added =
  | { readonly name: string }
  | { readonly ruleId: string; readonly decisions: ReadonlySet<string> };

/**
 * What the nodes able to run before a read provide (D9): the names exported,
 * and each rule's decisions. One for each top-level node, added to as D9's
 * check walks it, so that the check takes time linear in a sequence's length:
 * a sequence's child adds what it provides once it is read, and a branch takes
 * back what each case added before it reads the next, then adds every case's.
 */
class Available {
  readonly exports = new Set<string>();
  readonly rules = new Map<string, ReadonlySet<string>>();
  /**
   * Each name and rule added and not taken back, in order. A set the check
   * reads has no other problem, so `add` never meets a name or an id it
   * holds already (R3, D5).
   */
  private readonly added: Added[] = [];

  /** How many were added: a mark `takeBack` returns to. */
  get mark(): number {
    return this.added.length;
  }

  add(entry: Added): void {
    if ('name' in entry) {
      this.exports.add(entry.name);
    } else {
      this.rules.set(entry.ruleId, entry.decisions);
    }
    this.added.push(entry);
  }

  /** Takes back each one added since `mark`, and returns them in order. */
  takeBack(mark: number): Added[] {
    const taken = this.added.splice(mark);
    for (const entry of taken) {
      if ('name' in entry) {
        this.exports.delete(entry.name);
      } else {
        this.rules.delete(entry.ruleId);
      }
    }
    return taken;
  }
}

const internalsOf = (rule: CompiledRule): CompiledRuleInternals =>
  compiledRuleInternals(rule) as CompiledRuleInternals;

/** What a rule provides to a node after it: its exports' names, and its id with its decisions. */
const provide = (rule: LoadedRule, available: Available): void => {
  const internals = internalsOf(rule.rule);
  internals.exports.forEach((entry) => available.add({ name: entry.name }));
  available.add({
    ruleId: internals.id,
    decisions: new Set(internals.steps.flatMap((step) => (step.kind === 'decide' ? [step.name] : []))),
  });
};

class SetLoader {
  readonly problems: RuleProblem[] = [];
  /** Each id a node was compared with, and the kind and path of its first node (R3). */
  private readonly ids = new Map<string, { readonly kind: string; readonly path: string }>();
  /** The top-level workflow's exports, each name with the path of its first exporter (D5). */
  private exporters = new Map<string, string>();
  /**
   * Each workflow node, case and array read, with its path: one met again,
   * as code can build, is a problem at its second path, and is not read
   * there.
   */
  private readonly seen = new Map<object, string>();

  constructor(private readonly settings: Settings) {}

  problem(code: RuleProblemCode, path: string, message: string): void {
    this.problems.push(Object.freeze({ code, path, message }));
  }

  startWorkflow(): void {
    this.exporters = new Map();
  }

  /** Whether `value` is met for the first time; if not, the problem. */
  private once(value: object, path: string, what: string): boolean {
    const first = this.seen.get(value);
    if (first === undefined) {
      this.seen.set(value, path);
      return true;
    }
    this.problem(
      'invalid-field',
      path,
      `This ${what} is also at ${first}: a set holds each workflow node, case, nodes or cases array and ` +
      `array of rules once.`
    );
    return false;
  }

  /**
   * D9's check of what `node` reads: each `run.<name>` read, a rule's and a
   * guard's, and each guard's label, against what the nodes able to run
   * before it provide (§ 3.3): in a sequence, the nodes before it, every
   * case of a branch included; in a branch, nothing in another case; in an
   * array of rules, nothing of the array's own. `available` holds what the
   * nodes before `node` provide, and then what `node` provides too.
   */
  reads(node: LoadedNode, available: Available): void {
    switch (node.kind) {
      case 'rule':
        this.ruleReads(node, available);
        provide(node, available);
        return;
      case 'rules':
        node.rules.forEach((rule) => this.ruleReads(rule, available));
        node.rules.forEach((rule) => provide(rule, available));
        return;
      case 'sequence':
        node.nodes.forEach((child) => this.reads(child, available));
        return;
      case 'branch': {
        const mark = available.mark;
        const cases: Added[][] = [];
        for (const entry of node.cases) {
          if (entry.guard !== undefined) {
            this.guardReads(entry.guard, `${entry.path}.if`, available);
          }
          this.reads(entry.node, available);
          cases.push(available.takeBack(mark));
        }
        cases.forEach((added) => added.forEach((entry) => available.add(entry)));
        return;
      }
    }
  }

  private ruleReads(node: LoadedRule, available: Available): void {
    for (const read of internalsOf(node.rule).runReads) {
      if (!available.exports.has(read.name)) {
        this.problem(
          'unknown-export',
          `${node.path}.${read.path}`,
          !node.path.includes('.')
            ? `A top-level rule reads no run.<name>: no node runs before it, and this one reads run.${read.name}.`
            : `run.${read.name} is read, and no node able to run before this rule exports it.`
        );
      }
    }
  }

  private guardReads(guard: CompiledGuard, path: string, available: Available): void {
    for (const read of guard.runReads) {
      if (!available.exports.has(read.name)) {
        this.problem(
          'unknown-export',
          path,
          `run.${read.name} is read by this guard, and no node able to run before its branch exports it.`
        );
      }
    }
    for (const read of guard.labelReads) {
      const decisions = available.rules.get(read.ruleId);
      if (decisions === undefined) {
        this.problem(
          'unknown-rule',
          path,
          `This guard reads a label of the rule ${JSON.stringify(read.ruleId)}, and no rule able to run ` +
          `before its branch has that id.`
        );
      } else if (!decisions.has(read.decision)) {
        this.problem(
          'unknown-decision',
          path,
          `This guard reads labels of the decision ${read.decision}, and the rule ` +
          `${JSON.stringify(read.ruleId)} has no decision of that name.`
        );
      }
    }
  }

  /**
   * A node's kind (D3): `'rule'` for a value that is not a plain object, which
   * `compileRule` refuses as a rule, and for an absent `kind` or `'rule'`;
   * otherwise `'sequence'` or `'branch'`, or `undefined` with the problem.
   */
  kindOf(node: unknown, path: string): 'rule' | 'sequence' | 'branch' | undefined {
    if (!isPlainObject(node)) {
      return 'rule';
    }
    const kind = own(node, 'kind');
    if (kind === undefined || kind === 'rule' || kind === 'sequence' || kind === 'branch') {
      return kind ?? 'rule';
    }
    this.problem(
      'unknown-kind',
      `${path}.kind`,
      `A node's kind is 'rule', 'sequence' or 'branch', or absent, and ${shown(kind)} is not.`
    );
    return undefined;
  }

  /** A rule, compiled; inside a workflow, `nested`. */
  rule(node: unknown, path: string, nested: boolean): LoadedRule | undefined {
    const result = compileWithSettings(node, this.settings);
    this.problems.push(...result.problems.map((problem) => under(path, problem)));
    if (isPlainObject(node)) {
      if (nested) {
        if (own(node, 'triggers') !== undefined) {
          this.triggersInWorkflow(path);
        }
        const onInit = own(node, 'onInit');
        if (Array.isArray(onInit) && onInit.length > 0) {
          this.problem(
            'on-init-in-workflow',
            `${path}.onInit`,
            'A rule inside a workflow has no onInit item: init() runs the top-level rules\' alone.'
          );
        }
      } else {
        const exports = own(node, 'exports');
        if (Array.isArray(exports) && exports.length > 0) {
          this.problem(
            'export-outside-workflow',
            `${path}.exports`,
            'A top-level rule exports no name: run.<name> is read inside a workflow, after its exporter.'
          );
        }
      }
    }
    if (!result.ok) {
      return undefined;
    }
    this.unique(result.rule.id, path, 'rule');
    if (nested) {
      (compiledRuleInternals(result.rule) as CompiledRuleInternals).exports.forEach((entry, index) => {
        const first = this.exporters.get(entry.name);
        if (first === undefined) {
          this.exporters.set(entry.name, path);
        } else {
          this.problem(
            'duplicate-export',
            `${path}.exports[${index}].name`,
            `run.${entry.name} is exported by the rule at ${first} too: a workflow has one exporter of a name.`
          );
        }
      });
    }
    return { kind: 'rule', path, rule: result.rule };
  }

  /** A sequence or a branch, at `depth`, the top-level node the first. */
  workflow(
    node: Record<string, unknown>,
    path: string,
    kind: 'sequence' | 'branch',
    depth: number
  ): LoadedWorkflow | undefined {
    if (!this.once(node, path, kind)) {
      return undefined;
    }
    const before = this.problems.length;
    const sequence = kind === 'sequence';
    for (const key of Object.keys(node)) {
      if (!((sequence ? SEQUENCE_FIELDS : BRANCH_FIELDS) as readonly string[]).includes(key)) {
        this.problem('unknown-field', `${path}.${key}`, `"${key}" is not a field of a ${kind}.`);
      }
    }
    const id = own(node, 'id');
    if (id === undefined) {
      this.problem('missing-field', `${path}.id`, `A ${kind} has an id.`);
    } else if (typeof id !== 'string' || id === '') {
      this.problem('invalid-field', `${path}.id`, 'id is a non-empty string.');
    }
    for (const key of ['name', 'description'] as const) {
      const value = own(node, key);
      if (value !== undefined && typeof value !== 'string') {
        this.problem('invalid-field', `${path}.${key}`, `${key} is a string.`);
      }
    }
    const active = own(node, 'active');
    if (active !== undefined && typeof active !== 'boolean') {
      this.problem('invalid-field', `${path}.active`, 'active is a boolean.');
    }
    let triggers: CompiledRuleInternals['triggers'] = [];
    if (depth > 1) {
      if (own(node, 'triggers') !== undefined) {
        this.triggersInWorkflow(path);
      }
    } else {
      const compiled = compileTriggers(own(node, 'triggers'));
      this.problems.push(...compiled.problems.map((problem) => under(path, problem)));
      triggers = compiled.triggers;
    }
    let onError: 'stop' | 'continue' = 'stop';
    if (sequence) {
      const value = own(node, 'onError');
      if (value === 'stop' || value === 'continue') {
        onError = value;
      } else if (value !== undefined) {
        this.problem(
          'invalid-field',
          `${path}.onError`,
          `A sequence's onError is 'stop' or 'continue', and ${shown(value)} is not: a rule's onError ` +
          `holds its effect items.`
        );
      }
    }
    const children = this.children(node, path, sequence);
    if (this.problems.length === before && typeof id === 'string') {
      this.unique(id, path, kind);
    }
    const base = { path, id: id as string, active: active !== false, triggers };
    if (sequence) {
      const nodes = children
        .map((child, index) => this.child(child, `${path}.nodes[${index}]`, depth + 1))
        .filter((child): child is LoadedNode => child !== undefined);
      return { kind: 'sequence', ...base, onError, nodes };
    }
    const cases = this.cases(children, `${path}.cases`, depth + 1);
    return { kind: 'branch', ...base, cases };
  }

  /** A sequence's `nodes` or a branch's `cases`: a non-empty array (R2). */
  private children(node: Record<string, unknown>, path: string, sequence: boolean): readonly unknown[] {
    const key = sequence ? 'nodes' : 'cases';
    const value = own(node, key);
    if (value === undefined) {
      this.problem('missing-field', `${path}.${key}`, `A ${sequence ? 'sequence' : 'branch'} has ${key}.`);
      return [];
    }
    if (!Array.isArray(value)) {
      this.problem('invalid-field', `${path}.${key}`, `${key} is an array.`);
      return [];
    }
    if (!this.once(value, `${path}.${key}`, 'array')) {
      return [];
    }
    if (value.length === 0) {
      this.problem(
        'invalid-field',
        `${path}.${key}`,
        `A ${sequence ? 'sequence has at least one node' : 'branch has at least one case'}.`
      );
    }
    return value;
  }

  /** A branch's cases: `{ if?, node }`, a case with no `if` the last (R2, D4). */
  private cases(
    entries: readonly unknown[],
    path: string,
    depth: number
  ): LoadedCase[] {
    const cases: LoadedCase[] = [];
    let fallback: string | undefined;
    entries.forEach((entry, index) => {
      const casePath = `${path}[${index}]`;
      if (!isPlainObject(entry)) {
        this.problem('invalid-field', casePath, 'A case is an object.');
        return;
      }
      if (!this.once(entry, casePath, 'case')) {
        return;
      }
      for (const key of Object.keys(entry)) {
        if (!(CASE_FIELDS as readonly string[]).includes(key)) {
          this.problem('unknown-field', `${casePath}.${key}`, `"${key}" is not a field of a branch's case.`);
        }
      }
      if (fallback !== undefined) {
        this.problem(
          'unreachable-case',
          casePath,
          `This case is never reached: ${fallback} has no if, and always matches.`
        );
      }
      const condition = own(entry, 'if');
      let guard: CompiledGuard | undefined;
      if (condition === undefined) {
        fallback ??= casePath;
      } else {
        const compiled = compileGuard(condition, this.settings);
        this.problems.push(...compiled.problems.map((problem) => under(casePath, problem)));
        guard = compiled.guard;
      }
      const value = own(entry, 'node');
      if (value === undefined) {
        this.problem('missing-field', `${casePath}.node`, 'A case has a node.');
        return;
      }
      const node = this.child(value, `${casePath}.node`, depth);
      if (node !== undefined) {
        cases.push({ path: casePath, ...(guard === undefined ? {} : { guard }), node });
      }
    });
    return cases;
  }

  /** A child of a workflow at `depth`: a rule, a workflow node, or an array of rules (R1, D10). */
  private child(value: unknown, path: string, depth: number): LoadedNode | undefined {
    if (depth > MAX_WORKFLOW_DEPTH) {
      this.problem(
        'invalid-field',
        path,
        `A workflow nests at most ${MAX_WORKFLOW_DEPTH} nodes, the top-level node the first, and this ` +
        `node is deeper.`
      );
      return undefined;
    }
    if (Array.isArray(value)) {
      return this.rules(value, path);
    }
    const kind = this.kindOf(value, path);
    if (kind === 'rule') {
      return this.rule(value, path, true);
    }
    return kind === undefined ? undefined : this.workflow(value as Record<string, unknown>, path, kind, depth);
  }

  /** An array of rules: at least one, and rules only (D8, R2). */
  private rules(entries: readonly unknown[], path: string): LoadedRules | undefined {
    if (!this.once(entries, path, 'array')) {
      return undefined;
    }
    if (entries.length === 0) {
      this.problem('invalid-field', path, 'An array of rules holds at least one rule.');
    }
    const rules: LoadedRule[] = [];
    entries.forEach((entry, index) => {
      const entryPath = `${path}[${index}]`;
      if (Array.isArray(entry)) {
        this.problem('invalid-field', entryPath, 'An array of rules holds rules, and no array.');
        return;
      }
      const kind = this.kindOf(entry, entryPath);
      if (kind === 'sequence' || kind === 'branch') {
        this.problem(
          'invalid-field',
          `${entryPath}.kind`,
          `An array of rules holds rules, and no ${kind}: a ${kind} is a child of its own.`
        );
      } else if (kind === 'rule') {
        const rule = this.rule(entry, entryPath, true);
        if (rule !== undefined) {
          rules.push(rule);
        }
      }
    });
    return { kind: 'rules', path, rules };
  }

  private triggersInWorkflow(path: string): void {
    this.problem(
      'triggers-in-workflow',
      `${path}.triggers`,
      'A node inside a workflow has no triggers: only a top-level node has them.'
    );
  }

  /** `duplicate-id` when an earlier node compared has `id` (R3). */
  private unique(id: string, path: string, kind: string): void {
    const first = this.ids.get(id);
    if (first === undefined) {
      this.ids.set(id, { kind, path });
      return;
    }
    this.problem(
      'duplicate-id',
      `${path}.id`,
      `The id ${JSON.stringify(id)} is also the id of the ${first.kind} at ${first.path}: the nodes of a ` +
      `set, at any depth, have distinct ids.`
    );
  }
}

/** A value as a message names it: a string quoted, any other value by its shape. */
const shown = (value: unknown): string => (typeof value === 'string' ? JSON.stringify(value) : describeShape(value));

/** A problem `compileRule` gave, its path under the node's. */
const under = (path: string, problem: RuleProblem): RuleProblem =>
  Object.freeze({
    code: problem.code,
    path: problem.path === '' ? path : `${path}.${problem.path}`,
    message: problem.message,
  });
