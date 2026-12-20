import {
  type CompiledRule,
  type CompiledRuleInternals,
  type RuleProblem,
  type RuleProblemCode,
  type Settings,
  compiledRuleInternals,
  compileTriggers,
  compileWithSettings,
  own,
} from './compile-rule';
import { isPlainObject } from './pattern';
import { describeShape } from './rule-context';

/**
 * A rule engine's set, as `load` reads it: the Phase 14 plan's § 3.3, with
 * R1 to R4, R10, D3, D5's second exporter and D10, each a row of
 * `workflow.spec.ts`. A guard is read as a string here, and compiled, with
 * D9's check of each `run.<name>` read, by step 2's next commit.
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
  readonly rules: readonly CompiledRule[];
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
  readonly cases: readonly { readonly path: string; readonly if?: string; readonly node: LoadedNode }[];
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
  const rules: CompiledRule[] = [];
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
        rules.push(rule.rule);
      }
    } else if (kind !== undefined) {
      loader.startWorkflow();
      const workflow = loader.workflow(node as Record<string, unknown>, path, kind, 1);
      if (workflow !== undefined) {
        workflows.push(workflow);
      }
    }
  });
  if (loader.problems.length > 0) {
    return { problems: loader.problems, rules: [], workflows: [] };
  }
  return { problems: [], rules, workflows };
};

class SetLoader {
  readonly problems: RuleProblem[] = [];
  /** Each id a node was compared with, and the kind and path of its first node (R3). */
  private readonly ids = new Map<string, { readonly kind: string; readonly path: string }>();
  /** The top-level workflow's exports, each name with the path of its first exporter (D5). */
  private exporters = new Map<string, string>();
  /**
   * Each workflow node read, by object: one met again has its own fields
   * checked and its id compared again, and its children are not read again.
   */
  private readonly read = new WeakSet<object>();

  constructor(private readonly settings: Settings) {}

  problem(code: RuleProblemCode, path: string, message: string): void {
    this.problems.push(Object.freeze({ code, path, message }));
  }

  startWorkflow(): void {
    this.exporters = new Map();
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
    if (this.read.has(node)) {
      return undefined;
    }
    this.read.add(node);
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
  ): { readonly path: string; readonly if?: string; readonly node: LoadedNode }[] {
    const cases: { readonly path: string; readonly if?: string; readonly node: LoadedNode }[] = [];
    let fallback: string | undefined;
    entries.forEach((entry, index) => {
      const casePath = `${path}[${index}]`;
      if (!isPlainObject(entry)) {
        this.problem('invalid-field', casePath, 'A case is an object.');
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
      if (condition === undefined) {
        fallback ??= casePath;
      } else if (typeof condition !== 'string') {
        this.problem('invalid-field', `${casePath}.if`, 'An expression field is a string.');
      }
      const value = own(entry, 'node');
      if (value === undefined) {
        this.problem('missing-field', `${casePath}.node`, 'A case has a node.');
        return;
      }
      const node = this.child(value, `${casePath}.node`, depth);
      if (node !== undefined) {
        cases.push({ path: casePath, ...(typeof condition === 'string' ? { if: condition } : {}), node });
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
  private rules(entries: readonly unknown[], path: string): LoadedRules {
    if (entries.length === 0) {
      this.problem('invalid-field', path, 'An array of rules holds at least one rule.');
    }
    const rules: CompiledRule[] = [];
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
          rules.push(rule.rule);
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
