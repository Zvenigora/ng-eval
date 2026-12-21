import type { RuleEngineErrorInfo, RuleEngineReport } from './engine-report';
import { RuleWriteError } from './rule-context';
import { createRuleEngine, type RuleEngine, type RuleEngineOptions } from './rule-engine';
import type { RuleEffect, RuleResult } from './rule-result';

/**
 * A workflow's run through the engine: the Phase 14 plan's § 3.4 for a
 * sequence, a rule and an array of rules, with R5, R11 to R14, D2, D6 to D8,
 * D11 and D12, step 3's exit criteria that its second commit meets; `run` and
 * the exports, R6 and D9, step 4's; and a branch, its guards and `labels`,
 * D4, R7, R8 and the phase `'guard'`, step 5's.
 */

const boom = new Error('boom');

/**
 * An engine whose facts are a copy of `store`, whose sink writes each `put`
 * effect to it, and whose sink, onRun and onError record what they are
 * handed; `fail()` throws `boom`, `mark(v)` records `v` in `marks` and gives
 * it, and `later()` gives a resolved promise.
 */
const setup = (options: Partial<RuleEngineOptions> = {}) => {
  const store: Record<string, unknown> = { n: 0 };
  const batches: (readonly RuleEffect[])[] = [];
  const reports: RuleEngineReport[] = [];
  const errors: [unknown, RuleEngineErrorInfo][] = [];
  const marks: unknown[] = [];
  const calls = { facts: 0 };
  const engine = createRuleEngine({
    facts: () => {
      calls.facts++;
      return { ...store };
    },
    sink: (effects) => {
      batches.push(effects);
      effects.forEach((effect) => {
        if (effect.name === 'put') {
          store[effect.args[0] as string] = effect.args[1];
        }
      });
    },
    effects: { put: {}, log: {}, set: { key: (args) => args[0] } },
    functions: {
      fail: () => {
        throw boom;
      },
      mark: (value: unknown) => {
        marks.push(value);
        return value;
      },
      later: () => Promise.resolve(true),
    },
    onRun: (report) => {
      reports.push(report);
    },
    onError: (error, info) => {
      errors.push([error, info]);
    },
    ...options,
  });
  return { engine, store, batches, reports, errors, marks, calls };
};

/** Loads `nodes`, and throws with the problems when they do not load. */
const loaded = (engine: RuleEngine, nodes: readonly unknown[]): void => {
  const result = engine.load(nodes);
  if (!result.ok) {
    throw new Error(`expected the nodes to load: ${JSON.stringify(result.problems)}`);
  }
};

/** A rule with no triggers whose one output records `items`. */
const act = (id: string, items: readonly string[], fields: Record<string, unknown> = {}) => ({
  id,
  decisions: [{ name: 'd', cases: [{ value: 'go' }] }],
  outputs: [{ on: { decision: 'd', is: 'go' }, items }],
  ...fields,
});
const logging = (id: string, fields: Record<string, unknown> = {}) => act(id, [`log("${id}")`], fields);
/** A rule whose run fails, as `fail()` throws. */
const broken = (id: string, fields: Record<string, unknown> = {}) => ({
  id,
  calculations: [{ name: 'x', value: 'fail()' }],
  ...fields,
});
/** A top-level sequence that runs for the event `save`. */
const flow = (id: string, nodes: readonly unknown[], fields: Record<string, unknown> = {}) => ({
  kind: 'sequence',
  id,
  triggers: [{ event: 'save' }],
  nodes,
  ...fields,
});
const inner = (id: string, nodes: readonly unknown[], fields: Record<string, unknown> = {}) => ({
  kind: 'sequence',
  id,
  nodes,
  ...fields,
});
/** A branch with no triggers, each case `[if, node]`, `if` `undefined` for a case with none. */
const choice = (id: string, cases: readonly (readonly [string | undefined, unknown])[], fields: Record<string, unknown> = {}) => ({
  kind: 'branch',
  id,
  cases: cases.map(([condition, node]) => (condition === undefined ? { node } : { if: condition, node })),
  ...fields,
});
/** A top-level branch that runs for the event `save`. */
const branch = (id: string, cases: readonly (readonly [string | undefined, unknown])[], fields: Record<string, unknown> = {}) =>
  choice(id, cases, { triggers: [{ event: 'save' }], ...fields });
/** A top-level rule that runs for the event `save`. */
const top = (id: string, items: readonly string[] = [`log("${id}")`]) => act(id, items, { triggers: [{ event: 'save' }] });

/** The first argument of each effect of each batch. */
const firsts = (batches: readonly (readonly RuleEffect[])[]) => batches.map((batch) => batch.map((effect) => effect.args[0]));
/** The `id`, or the `kind` for an array, of each node of a sequence's report. */
const ids = (report: unknown): unknown[] =>
  (report as { nodes: { id?: string; kind: string }[] }).nodes.map((node) => node.id ?? node.kind);
/** A node's report, any kind, its fields read loosely. */
interface Tree {
  readonly kind: string;
  readonly id?: string;
  readonly failed: boolean;
  readonly stopped?: boolean;
  readonly case?: number;
  readonly node?: Tree;
  readonly nodes?: readonly Tree[];
  readonly runs?: readonly { readonly id: string }[];
  readonly effects?: unknown;
  readonly conflicts?: readonly unknown[];
  readonly outcome?: string;
  readonly onError?: unknown;
  readonly error?: unknown;
}
/** The report of the workflow at `path[0]`, or of the node the rest of `path` reaches in it. */
const node = (report: RuleEngineReport, ...path: number[]): Tree => {
  let at = (report.workflows as unknown as readonly Tree[])[path[0]];
  for (const index of path.slice(1)) {
    at = (at.nodes as readonly Tree[])[index];
  }
  return at;
};
const phases = (errors: readonly [unknown, RuleEngineErrorInfo][]) =>
  errors.map(([, info]) => [info.phase, info.rule, info.node]);
/** A rule with no triggers that exports each `[name, value]` of `exports`. */
const exporter = (id: string, exports: readonly (readonly [string, string])[], fields: Record<string, unknown> = {}) => ({
  id,
  exports: exports.map(([name, value]) => ({ name, value })),
  ...fields,
});
/** A rule with no triggers whose one effect logs its `id` and `value`. */
const reader = (id: string, value: string, fields: Record<string, unknown> = {}) =>
  act(id, [`log("${id}", ${value})`], fields);
/** Each `log` effect's arguments, in the order the sink took them. */
const logged = (batches: readonly (readonly RuleEffect[])[]) =>
  batches.flatMap((batch) => batch.filter((effect) => effect.name === 'log').map((effect) => effect.args));

describe('RuleEngine.emit: the top-level rules, then the workflows (D2, R4)', () => {
  it("commits the top-level rules' batch first, then each matching workflow's batches, in the set's order, and calls onRun once", () => {
    const { engine, batches, reports, calls } = setup();
    loaded(engine, [
      flow('w1', [logging('a'), logging('b')]),
      top('r'),
      flow('w2', [logging('c')]),
    ]);
    engine.emit('save');
    expect(firsts(batches)).toEqual([['r'], ['a'], ['b'], ['c']]);
    expect(calls.facts).toBe(4);
    expect(reports).toHaveLength(1);
    expect(reports[0].runs.map((run) => run.id)).toEqual(['r']);
    expect(reports[0].effects).toBe(batches[0]);
    expect(reports[0].workflows?.map((workflow) => (workflow as { id: string }).id)).toEqual(['w1', 'w2']);
  });

  it('runs a top-level workflow only when it is active and a trigger names the event and matches the payload, and runs a rule inside it, which has no triggers', () => {
    const { engine, reports, calls } = setup();
    loaded(engine, [
      flow('off', [logging('x')], { active: false }),
      flow('other', [logging('y')], { triggers: [{ event: 'load' }] }),
      flow('none', [logging('z')], { triggers: [] }),
      flow('m', [logging('a')], { triggers: [{ event: 'save', match: { k: 1 } }] }),
    ]);
    engine.emit('save', { k: 2 });
    expect(reports[0].workflows).toEqual([]);
    expect(calls.facts).toBe(0);
    engine.emit('save', { k: 1 });
    expect(reports[1].workflows?.map((workflow) => (workflow as { id: string }).id)).toEqual(['m']);
    expect(ids(node(reports[1], 0))).toEqual(['a']);
  });

  it("ends the event when a workflow's trigger match throws as it reads the payload: no rule runs, and onError hears of it, phase match", () => {
    const { engine, batches, reports, errors, calls } = setup();
    loaded(engine, [top('r'), flow('w', [logging('a')], { triggers: [{ event: 'save', match: { k: 1 } }] })]);
    const payload = {
      get k(): unknown {
        throw boom;
      },
    };
    engine.emit('save', payload);
    expect(batches).toEqual([]);
    expect(calls.facts).toBe(0);
    expect(reports[0].runs).toEqual([]);
    expect(reports[0].workflows).toEqual([]);
    expect(reports[0].error).toBe(boom);
    expect(errors).toEqual([[boom, { phase: 'match', event: reports[0].event }]]);
  });

  it("runs the workflows when the facts end the top-level rules' part, whose report says so", () => {
    let call = 0;
    const { engine, batches, reports, errors } = setup({
      facts: () => {
        if (++call === 1) {
          throw boom;
        }
        return {};
      },
    });
    loaded(engine, [top('r'), flow('w', [logging('a')])]);
    engine.emit('save');
    expect(firsts(batches)).toEqual([['a']]);
    expect(reports[0].outcome).toBe('none');
    expect(reports[0].error).toBe(boom);
    expect(node(reports[0], 0).failed).toBe(false);
    expect(errors).toEqual([[boom, { phase: 'facts', event: reports[0].event }]]);
  });
});

describe('RuleEngine.emit: a sequence, a rule and an array of rules (R5, D8)', () => {
  it('calls facts before each node of a sequence, after the sink took the batch before it, and hands the sink one batch per node', () => {
    const { engine, store, batches, calls } = setup();
    const add = (id: string) => act(id, ['put("n", n + 1)']);
    loaded(engine, [flow('w', [add('a'), add('b'), add('c')])]);
    engine.emit('save');
    expect(calls.facts).toBe(3);
    expect(batches.map((batch) => batch.map((effect) => effect.args))).toEqual([[['n', 1]], [['n', 2]], [['n', 3]]]);
    expect(store['n']).toBe(3);
  });

  it('runs an array of rules against one call of facts, and hands the sink their effects as one batch', () => {
    const { engine, batches, reports, calls } = setup();
    loaded(engine, [flow('w', [[act('a', ['put("n", n + 1)']), act('b', ['put("m", n + 1)'])]])]);
    engine.emit('save');
    expect(calls.facts).toBe(1);
    expect(batches.map((batch) => batch.map((effect) => effect.args))).toEqual([
      [
        ['n', 1],
        ['m', 1],
      ],
    ]);
    const rules = node(reports[0], 0, 0);
    expect(rules.kind).toBe('rules');
    expect((rules.runs ?? []).map((run) => run.id)).toEqual(['a', 'b']);
    expect(rules.effects).toBe(batches[0]);
  });

  it('leaves out of the report an inactive rule, an array none of whose rules is active, and an inactive sequence, and calls no facts for them', () => {
    const { engine, batches, reports, calls } = setup();
    loaded(engine, [
      flow('w', [
        logging('a', { active: false }),
        [logging('b', { active: false })],
        inner('s', [logging('c')], { active: false }),
        [logging('d', { active: false }), logging('e')],
        logging('f'),
      ]),
    ]);
    engine.emit('save');
    expect(calls.facts).toBe(2);
    expect(firsts(batches)).toEqual([['e'], ['f']]);
    expect(ids(node(reports[0], 0))).toEqual(['rules', 'f']);
    expect((node(reports[0], 0, 0).runs ?? []).map((run) => run.id)).toEqual(['e']);
  });
});

describe("RuleEngine.emit: a sequence's onError (D6, R11, R12, D12)", () => {
  it("under 'stop', the default, runs the onError batch of a node whose run failed, with the node's facts, and no later node", () => {
    const { engine, batches, reports, errors } = setup();
    loaded(engine, [
      flow('w', [act('a', ['put("n", 7)']), broken('b', { onError: ['log("b!", error.phase, n)'] }), logging('c')]),
    ]);
    engine.emit('save');
    expect(batches.map((batch) => batch.map((effect) => effect.args))).toEqual([[['n', 7]], [['b!', 'evaluate', 7]]]);
    const sequence = node(reports[0], 0);
    expect(ids(sequence)).toEqual(['a', 'b']);
    expect(sequence.failed).toBe(true);
    expect(sequence.stopped).toBe(true);
    expect(node(reports[0], 0, 1).failed).toBe(true);
    expect(node(reports[0], 0, 0).failed).toBe(false);
    expect(phases(errors)).toEqual([['evaluate', 'b', 'w']]);
  });

  it("under 'stop', runs the onError batch of a node whose batch the engine refused, as onConflict is 'error', and no later node (R14)", () => {
    const { engine, batches, reports, errors } = setup({ onConflict: 'error' });
    loaded(engine, [
      flow('w', [
        [
          act('a', ['set("k", 1)'], { onError: ['log("a!", error.phase)'] }),
          act('b', ['set("k", 2)']),
        ],
        logging('c'),
      ]),
    ]);
    engine.emit('save');
    expect(batches.map((batch) => batch.map((effect) => effect.args))).toEqual([[['a!', 'commit']]]);
    const rules = node(reports[0], 0, 0);
    expect(rules.outcome).toBe('refused');
    expect(rules.failed).toBe(true);
    expect(rules.conflicts?.length).toBe(1);
    expect(rules.error).toBeInstanceOf(Error);
    expect(ids(node(reports[0], 0))).toEqual(['rules']);
    expect(node(reports[0], 0).stopped).toBe(true);
    expect(phases(errors)).toEqual([['commit', undefined, 'w']]);
  });

  it("under 'stop', fails a node whose sink returns a thenable, and runs no later node (M6)", () => {
    const { engine, reports } = setup({ sink: () => ({ then: () => undefined }) as unknown as void });
    loaded(engine, [flow('w', [logging('a'), logging('b')])]);
    engine.emit('save');
    const first = node(reports[0], 0, 0);
    expect(first.outcome).toBe('failed');
    expect(first.failed).toBe(true);
    expect(first.error).toBeInstanceOf(TypeError);
    expect(ids(node(reports[0], 0))).toEqual(['a']);
  });

  it("under 'continue', runs the next node after one that failed, and the sequence has failed", () => {
    const { engine, batches, reports } = setup();
    loaded(engine, [flow('w', [logging('a'), broken('b'), logging('c')], { onError: 'continue' })]);
    engine.emit('save');
    expect(firsts(batches)).toEqual([['a'], ['c']]);
    const sequence = node(reports[0], 0);
    expect(ids(sequence)).toEqual(['a', 'b', 'c']);
    expect(sequence.failed).toBe(true);
    expect(sequence.stopped).toBe(false);
  });

  it("fails a nested sequence's node of the outer one when a child of it failed, under 'continue' too, so that the outer one stops after it", () => {
    const { engine, batches, reports } = setup();
    loaded(engine, [
      flow('outer', [inner('in', [broken('x'), logging('y')], { onError: 'continue' }), logging('after')]),
    ]);
    engine.emit('save');
    expect(firsts(batches)).toEqual([['y']]);
    const nested = node(reports[0], 0, 0);
    expect(ids(nested)).toEqual(['x', 'y']);
    expect(nested.failed).toBe(true);
    expect(nested.stopped).toBe(false);
    expect(ids(node(reports[0], 0))).toEqual(['in']);
    expect(node(reports[0], 0).stopped).toBe(true);
  });

  it("ends a node when the facts throw before it: the node's report says so, it runs no onError section, no later node runs, and onError hears of it, naming the sequence", () => {
    let call = 0;
    const { engine, batches, reports, errors } = setup({
      facts: () => {
        if (++call === 2) {
          throw boom;
        }
        return {};
      },
    });
    loaded(engine, [flow('w', [logging('a'), logging('b', { onError: ['log("b!")'] }), logging('c')])]);
    engine.emit('save');
    expect(firsts(batches)).toEqual([['a']]);
    const ended = node(reports[0], 0, 1);
    expect(ended.failed).toBe(true);
    expect(ended.runs).toEqual([]);
    expect(ended.outcome).toBe('none');
    expect(ended.onError).toEqual({ runs: [], effects: [], conflicts: [], outcome: 'none' });
    expect(ended.error).toBe(boom);
    expect(ids(node(reports[0], 0))).toEqual(['a', 'b']);
    expect(errors).toEqual([[boom, { phase: 'facts', event: reports[0].event, node: 'w' }]]);
  });

  it("names, in onError's info, the sequence whose child failed, and nothing for the top-level rules", () => {
    const { engine, errors } = setup({
      sink: (effects) => {
        if (effects.some((effect) => effect.args[0] === 'c')) {
          throw boom;
        }
      },
    });
    loaded(engine, [
      act('r', ['log(fail())'], { triggers: [{ event: 'save' }] }),
      flow('o', [inner('i', [broken('x', { onError: ['log(fail())'] })], { onError: 'continue' })], {
        onError: 'continue',
      }),
      flow('p', [logging('c')]),
    ]);
    engine.emit('save');
    expect(phases(errors)).toEqual([
      ['evaluate', 'r', undefined],
      ['evaluate', 'x', 'i'],
      ['onError', 'x', 'i'],
      ['commit', undefined, 'p'],
    ]);
    expect('node' in errors[0][1]).toBe(false);
  });
});

describe('RuleEngine.emit: a workflow among the events (R12, R13)', () => {
  it("leaves the next workflow and the queue running after a workflow fails, and runs an emit from a node's sink after the whole event", () => {
    const engineRef: { engine?: RuleEngine } = {};
    const { engine, batches, reports } = setup({
      sink: (effects) => {
        batches.push(effects);
        if (effects.some((effect) => effect.name === 'log' && effect.args[0] === 'go')) {
          engineRef.engine?.emit('next');
        }
      },
    });
    engineRef.engine = engine;
    loaded(engine, [
      act('n', ['log("n")'], { triggers: [{ event: 'next' }] }),
      flow('w1', [act('a', ['log("go")']), broken('b'), logging('z')]),
      flow('w2', [logging('c')]),
    ]);
    engine.emit('save');
    expect(firsts(batches)).toEqual([['go'], ['c'], ['n']]);
    expect(reports.map((report) => report.event?.name)).toEqual(['save', 'next']);
    expect(reports[0].workflows?.map((workflow) => workflow.failed)).toEqual([true, false]);
    expect(reports[1].depth).toBe(1);
  });

  it("names a workflow's rules in the chain the loop guard reports, after the top-level rules, in the order they ran", () => {
    const engineRef: { engine?: RuleEngine } = {};
    const { engine, errors, reports } = setup({
      maxDepth: 2,
      sink: (effects) => {
        if (effects.some((effect) => effect.args[0] === 'again')) {
          engineRef.engine?.emit('save');
        }
      },
    });
    engineRef.engine = engine;
    loaded(engine, [top('r'), flow('w', [act('a', ['log("again")'])])]);
    engine.emit('save');
    const loop = errors.find(([, info]) => info.phase === 'loop');
    expect(loop?.[1].chain).toEqual([
      { name: 'save', rules: ['r', 'a'] },
      { name: 'save', rules: ['r', 'a'] },
    ]);
    expect(reports.map((report) => report.depth)).toEqual([0, 1, 2]);
    expect(reports[2].workflows).toEqual([]);
  });
});

describe('RuleEngine.emit: run and the exports (R6, D9)', () => {
  it("gives a node the exports of each earlier node of its workflow, a nested sequence's both ways", () => {
    const { engine, batches } = setup();
    loaded(engine, [
      flow('w', [
        exporter('a', [['n', '1']]),
        reader('b', 'run.n'),
        inner('s', [reader('c', 'run.n'), exporter('d', [['m', 'run.n + 1']])]),
        reader('e', 'run.m'),
      ]),
    ]);
    engine.emit('save');
    expect(logged(batches)).toEqual([
      ['b', 1],
      ['c', 1],
      ['e', 2],
    ]);
  });

  it("gives an array's rules the exports of the nodes before it, and a later node the array's", () => {
    const { engine, batches } = setup();
    loaded(engine, [
      flow('w', [
        exporter('a', [['n', '1']]),
        [reader('b', 'run.n'), exporter('c', [['m', 'run.n + 1']]), exporter('d', [['k', '3']])],
        reader('e', '[run.m, run.k]'),
      ]),
    ]);
    engine.emit('save');
    expect(logged(batches)).toEqual([
      ['b', 1],
      ['e', [2, 3]],
    ]);
  });

  it("gives a run that fails no export: under 'continue', a later node reads undefined (D9)", () => {
    const { engine, batches } = setup();
    loaded(engine, [
      flow(
        'w',
        [
          exporter('a', [
            ['n', '1'],
            ['k', 'fail()'],
          ]),
          broken('b', { exports: [{ name: 'm', value: '2' }] }),
          reader('c', '[run.n, run.k, run.m]'),
        ],
        { onError: 'continue' }
      ),
    ]);
    engine.emit('save');
    expect(logged(batches)).toEqual([['c', [undefined, undefined, undefined]]]);
  });

  it('gives no export for a run its filter skips, an inactive rule, a case not taken, or a node after a stop', () => {
    const { engine, batches } = setup();
    loaded(engine, [
      flow('w', [
        exporter('a', [['n', '1']], { filter: { when: 'false' } }),
        exporter('b', [['m', '2']], { active: false }),
        choice('x', [['false', exporter('c', [['k', '3']])]]),
        reader('d', '[run.n, run.m, run.k]'),
      ]),
      flow('u', [inner('t', [broken('h'), exporter('i', [['j', '5']])]), reader('k', 'run.j')], { onError: 'continue' }),
    ]);
    engine.emit('save');
    expect(logged(batches)).toEqual([
      ['d', [undefined, undefined, undefined]],
      ['k', undefined],
    ]);
  });

  it("keeps a node's exports whatever became of its batch: refused, or failed by the sink (R6)", () => {
    const taken: (readonly RuleEffect[])[] = [];
    const { engine, reports } = setup({
      onConflict: 'error',
      sink: (effects) => {
        taken.push(effects);
        if (effects.some((effect) => effect.name === 'put')) {
          throw boom;
        }
      },
    });
    loaded(engine, [
      flow(
        'w',
        [
          act('a', ['set("k", 1)', 'set("k", 2)'], { exports: [{ name: 'n', value: '1' }] }),
          act('b', ['put("boom", 1)'], { exports: [{ name: 'm', value: '2' }] }),
          reader('c', '[run.n, run.m]'),
        ],
        { onError: 'continue' }
      ),
    ]);
    engine.emit('save');
    expect(node(reports[0], 0, 0).outcome).toBe('refused');
    expect(node(reports[0], 0, 1).outcome).toBe('failed');
    expect(logged(taken)).toEqual([['c', [1, 2]]]);
  });

  it('starts each top-level workflow, and each event, with no export', () => {
    const { engine, batches } = setup();
    loaded(engine, [
      flow('w', [exporter('a', [['n', '1']]), reader('b', 'run.n')]),
      flow('v', [exporter('c', [['n', '2']], { filter: { when: 'event.payload === 1' } }), reader('d', 'run.n')]),
    ]);
    engine.emit('save', 1);
    engine.emit('save', 2);
    expect(logged(batches)).toEqual([
      ['b', 1],
      ['d', 2],
      ['b', 1],
      ['d', undefined],
    ]);
  });

  it("holds each run's exports in the node's report, frozen", () => {
    const { engine, batches, reports } = setup();
    loaded(engine, [flow('w', [exporter('a', [['o', '({ x: 1 })']]), reader('c', 'run.o.x')])]);
    engine.emit('save');
    const [run] = node(reports[0], 0, 0).runs as unknown as readonly { readonly result: RuleResult }[];
    expect(run.result.exports).toEqual({ o: { x: 1 } });
    expect(Object.isFrozen(run.result.exports)).toBe(true);
    expect(logged(batches)).toEqual([['c', 1]]);
  });
});

describe("RuleEngine.emit: the report's tree (D7, D11)", () => {
  it("holds the top-level rules' batch in the report's own fields, and a frozen tree of each workflow that ran in workflows", () => {
    const { engine, batches, reports } = setup();
    loaded(engine, [
      top('r'),
      flow('w', [logging('a'), [logging('b'), logging('c')], inner('s', [logging('d')])]),
    ]);
    engine.emit('save');
    expect(reports).toHaveLength(1);
    const [report] = reports;
    expect(Object.keys(report)).toEqual([
      'event', 'depth', 'runs', 'effects', 'conflicts', 'outcome', 'onError', 'workflows',
    ]);
    expect(report.runs.map((run) => run.id)).toEqual(['r']);
    expect(report.effects).toBe(batches[0]);
    expect(Object.isFrozen(report.workflows)).toBe(true);
    const sequence = node(report, 0);
    expect(Object.keys(sequence)).toEqual(['kind', 'id', 'failed', 'nodes', 'stopped']);
    expect([sequence.kind, sequence.id, sequence.failed, sequence.stopped]).toEqual(['sequence', 'w', false, false]);
    expect(Object.isFrozen(sequence)).toBe(true);
    expect(Object.isFrozen(sequence.nodes)).toBe(true);
    const rule = node(report, 0, 0);
    expect(Object.keys(rule)).toEqual(['kind', 'id', 'failed', 'runs', 'effects', 'conflicts', 'outcome', 'onError']);
    expect(rule.kind).toBe('rule');
    expect(rule.id).toBe('a');
    expect(rule.effects).toBe(batches[1]);
    expect(rule.outcome).toBe('committed');
    expect(rule.onError).toEqual({ runs: [], effects: [], conflicts: [], outcome: 'none' });
    expect(Object.isFrozen(rule)).toBe(true);
    expect(Object.isFrozen(rule.runs)).toBe(true);
    const rules = node(report, 0, 1);
    expect(rules.kind).toBe('rules');
    expect('id' in rules).toBe(false);
    expect(rules.effects).toBe(batches[2]);
    const nested = node(report, 0, 2);
    expect(nested.kind).toBe('sequence');
    expect(ids(nested)).toEqual(['d']);
    expect(node(report, 0, 2, 0).effects).toBe(batches[3]);
  });

  it('gives workflows, empty, on the report of an event no workflow ran for', () => {
    const { engine, reports } = setup();
    loaded(engine, [top('r'), flow('w', [logging('a')], { triggers: [{ event: 'load' }] })]);
    engine.emit('save');
    expect(reports[0].workflows).toEqual([]);
    expect(Object.isFrozen(reports[0].workflows)).toBe(true);
  });
});

describe('RuleEngine.emit: a branch (D4, R5, R8, R12)', () => {
  it('runs the node of the first case whose guard is truthy, and evaluates no later guard', () => {
    const { engine, batches, marks, reports } = setup();
    loaded(engine, [
      branch('x', [
        ['mark(1) && 0', logging('a')],
        ['mark(2)', logging('b')],
        ['mark(3)', logging('c')],
        [undefined, logging('d')],
      ]),
    ]);
    engine.emit('save');
    expect(marks).toEqual([1, 2]);
    expect(firsts(batches)).toEqual([['b']]);
    expect([node(reports[0], 0).case, node(reports[0], 0).node?.id]).toEqual([1, 'b']);
  });

  it('runs a case with no if when no earlier guard holds, and nothing, failing nothing, when no case holds', () => {
    const { engine, batches, errors, reports } = setup();
    loaded(engine, [
      branch('x', [
        ['false', logging('a')],
        [undefined, logging('b')],
      ]),
      flow('w', [choice('y', [['n === 1', logging('c')]]), logging('d')]),
    ]);
    engine.emit('save');
    expect(firsts(batches)).toEqual([['b'], ['d']]);
    expect(node(reports[0], 0).case).toBe(1);
    const none = node(reports[0], 1, 0);
    expect(Object.keys(none)).toEqual(['kind', 'id', 'failed']);
    expect([none.kind, none.id, none.failed]).toEqual(['branch', 'y', false]);
    expect(ids(node(reports[0], 1))).toEqual(['y', 'd']);
    expect(node(reports[0], 1).failed).toBe(false);
    expect(errors).toEqual([]);
  });

  it('reads, in each guard, facts read after the node before its branch ended, so a later branch reads what an earlier node committed', () => {
    const { engine, batches, calls } = setup();
    loaded(engine, [
      flow('w', [
        choice('x', [['n === 0', act('a', ['put("n", 1)'])]]),
        choice('y', [
          ['n === 1', logging('b')],
          [undefined, logging('c')],
        ]),
      ]),
    ]);
    engine.emit('save');
    expect(firsts(batches)).toEqual([['n'], ['b']]);
    expect(calls.facts).toBe(4);
  });

  it('calls facts once for a branch, before its first guard, and not at all when its first case has no if', () => {
    const { engine, calls } = setup();
    loaded(engine, [
      branch('x', [
        ['false', logging('a')],
        ['false', logging('b')],
      ]),
      branch('y', [[undefined, choice('z', [[undefined, inner('s', [choice('t', [[undefined, inner('u', [logging('c')])]])])]])]]),
    ]);
    engine.emit('save');
    expect(calls.facts).toBe(2);
  });

  it("reads in a guard the event, run.<name>, a completed rule's labels, by member and by computed member, and the declared functions", () => {
    const { engine, batches, marks } = setup();
    loaded(engine, [
      flow('w', [
        exporter('a', [['k', '2']]),
        inner('s', [act('r', []), act('a-b', [])]),
        choice('x', [
          ['mark([event.name, event.payload, run.k, labels.r.d, labels["a-b"].d])', logging('yes')],
          [undefined, logging('no')],
        ]),
      ]),
    ]);
    engine.emit('save', 7);
    expect(marks).toEqual([['save', 7, 2, 'go', 'go']]);
    expect(firsts(batches)).toEqual([['yes']]);
  });

  it("gives undefined, with no throw, for a label of a rule that failed, was skipped, is inactive, or whose decision matched no case (R7)", () => {
    const { engine, errors, marks, reports } = setup();
    loaded(engine, [
      flow(
        'w',
        [
          act('f', ['put(fail())']),
          act('s', [], { filter: { when: 'false' } }),
          act('u', [], { active: false }),
          { id: 'm', decisions: [{ name: 'd', cases: [{ if: 'false', value: 'go' }] }] },
          choice('x', [['mark([labels.f.d, labels.s.d, labels.u.d, labels.m.d])', logging('y')]]),
        ],
        { onError: 'continue' }
      ),
    ]);
    engine.emit('save');
    const [failed] = node(reports[0], 0, 0).runs as unknown as readonly { readonly result: RuleResult }[];
    expect([failed.result.status, failed.result.labels]).toEqual(['failed', { d: 'go' }]);
    expect(marks).toEqual([[undefined, undefined, undefined, undefined]]);
    expect(phases(errors)).toEqual([['evaluate', 'f', 'w']]);
    expect(node(reports[0], 0, 3).failed).toBe(false);
  });

  it("throws in a guard for a label of a rule whose id eval-core refuses, as toString, whether that rule ran or not", () => {
    const { engine, errors, batches } = setup();
    loaded(engine, [
      flow('w', [act('toString', []), choice('x', [['labels.toString.d', logging('a')]])]),
      flow('v', [act('constructor', [], { active: false }), choice('y', [['labels["constructor"].d', logging('b')]])]),
    ]);
    engine.emit('save');
    expect(phases(errors)).toEqual([
      ['guard', undefined, 'x'],
      ['guard', undefined, 'y'],
    ]);
    expect((errors[0][0] as Error).message).toContain('"toString"');
    expect((errors[1][0] as Error).message).toContain('"constructor"');
    expect(batches).toEqual([]);
  });

  it("starts each top-level workflow's labels empty, for each event", () => {
    const { engine, marks } = setup();
    loaded(engine, [
      flow('w', [act('r', [], { filter: { when: 'event.payload === 1' } }), choice('x', [['mark(labels.r.d)', logging('y')]])]),
    ]);
    engine.emit('save', 1);
    engine.emit('save', 2);
    expect(marks).toEqual(['go', undefined]);
  });

  it("gives a later node the exports of the node a branch ran, and none of a case not taken", () => {
    const { engine, batches } = setup();
    loaded(engine, [
      flow('w', [
        exporter('a', [['n', '1']]),
        choice('x', [
          ['run.n === 2', exporter('b', [['m', '2']])],
          ['run.n === 1', exporter('c', [['k', '3']])],
        ]),
        reader('d', '[run.m, run.k]'),
      ]),
    ]);
    engine.emit('save');
    expect(logged(batches)).toEqual([['d', [undefined, 3]]]);
  });

  it("fails the branch when a guard throws: onError hears of it, phase 'guard', naming the branch, and no later guard or node runs", () => {
    const { engine, batches, errors, marks, reports } = setup();
    loaded(engine, [
      flow('w', [
        choice('x', [
          ['fail()', logging('a')],
          ['mark(1)', logging('b')],
          [undefined, logging('c')],
        ]),
        logging('d'),
      ]),
    ]);
    engine.emit('save');
    expect(errors).toEqual([[boom, { phase: 'guard', event: { name: 'save', payload: undefined }, node: 'x' }]]);
    expect(Object.isFrozen(errors[0][1])).toBe(true);
    expect(marks).toEqual([]);
    expect(batches).toEqual([]);
    const failed = node(reports[0], 0, 0);
    expect(Object.keys(failed)).toEqual(['kind', 'id', 'failed', 'error']);
    expect([failed.kind, failed.id, failed.failed, failed.error]).toEqual(['branch', 'x', true, boom]);
    expect([node(reports[0], 0).failed, node(reports[0], 0).stopped]).toEqual([true, true]);
  });

  it("refuses a guard's write into the facts, failing the branch, phase 'guard'", () => {
    const { engine, errors, store, reports } = setup();
    loaded(engine, [branch('x', [['n = 5', logging('a')]])]);
    engine.emit('save');
    const [[error, info]] = errors;
    expect(error).toBeInstanceOf(RuleWriteError);
    expect((error as Error).message).toBe("Cannot assign to 'n': a rule's facts are read-only.");
    expect([info.phase, info.node]).toEqual(['guard', 'x']);
    expect(store['n']).toBe(0);
    expect(node(reports[0], 0).failed).toBe(true);
  });

  it("fails the branch when a guard gives a Promise, phase 'guard', the promise the error's cause", () => {
    const { engine, errors, batches } = setup();
    loaded(engine, [branch('x', [['later()', logging('a')]])]);
    engine.emit('save');
    const [[error, info]] = errors;
    expect((error as Error).message).toBe("The guard [0].cases[0].if gave a Promise: this release does not await a guard's value.");
    expect((error as { cause?: unknown }).cause).toBeInstanceOf(Promise);
    expect([info.phase, info.node]).toEqual(['guard', 'x']);
    expect(batches).toEqual([]);
  });

  it("fails the branch when the facts fail before its first guard, phase 'facts', naming the branch", () => {
    const { engine, errors, reports } = setup({
      facts: () => {
        throw boom;
      },
    });
    loaded(engine, [branch('x', [['true', logging('a')]])]);
    engine.emit('save');
    expect(errors).toEqual([[boom, { phase: 'facts', event: { name: 'save', payload: undefined }, node: 'x' }]]);
    const failed = node(reports[0], 0);
    expect(Object.keys(failed)).toEqual(['kind', 'id', 'failed', 'error']);
    expect([failed.failed, failed.error]).toEqual([true, boom]);
  });

  it("fails the branch when the node it ran failed, naming the branch in the node's failure, and stops the sequence holding it", () => {
    const { engine, errors, batches, reports } = setup();
    loaded(engine, [flow('w', [choice('x', [['true', broken('a')]]), logging('d')])]);
    engine.emit('save');
    expect(phases(errors)).toEqual([['evaluate', 'a', 'x']]);
    const failed = node(reports[0], 0, 0);
    expect(Object.keys(failed)).toEqual(['kind', 'id', 'failed', 'case', 'node']);
    expect([failed.failed, failed.case, failed.node?.id, failed.node?.failed]).toEqual([true, 0, 'a', true]);
    expect(node(reports[0], 0).stopped).toBe(true);
    expect(batches).toEqual([]);
  });

  it("gives the report of a branch that ran, frozen: the case that held, and its node's report, absent when that node is inactive", () => {
    const { engine, batches, reports } = setup();
    loaded(engine, [
      branch('x', [['true', logging('a')]]),
      branch('y', [['true', logging('b', { active: false })]]),
      branch('z', [['true', inner('s', [logging('c')], { active: false })]]),
    ]);
    engine.emit('save');
    const ran = node(reports[0], 0);
    expect(Object.keys(ran)).toEqual(['kind', 'id', 'failed', 'case', 'node']);
    expect([ran.kind, ran.id, ran.failed, ran.case, ran.node?.kind, ran.node?.id]).toEqual(['branch', 'x', false, 0, 'rule', 'a']);
    expect(ran.node?.effects).toBe(batches[0]);
    expect(Object.isFrozen(ran)).toBe(true);
    for (const at of [1, 2]) {
      expect(Object.keys(node(reports[0], at))).toEqual(['kind', 'id', 'failed', 'case']);
      expect(node(reports[0], at).case).toBe(0);
    }
    expect(batches).toHaveLength(1);
  });

  it("runs each active top-level branch one of whose triggers matches the event, after the top-level rules, in the set's order with the sequences, and an inactive one never", () => {
    const { engine, batches, reports } = setup();
    loaded(engine, [
      branch('x', [['true', logging('a')]]),
      top('r'),
      flow('w', [logging('b')]),
      branch('y', [['true', logging('c')]], { active: false }),
      branch('z', [['true', logging('d')]], { triggers: [{ event: 'load' }] }),
      branch('v', [['true', logging('e')]], { triggers: [{ event: 'save', match: { k: 1 } }] }),
    ]);
    engine.emit('save', { k: 1 });
    expect(firsts(batches)).toEqual([['r'], ['a'], ['b'], ['e']]);
    expect(reports[0].workflows?.map((tree) => tree.id)).toEqual(['x', 'w', 'v']);
  });

  it('runs a branch nested in a sequence, and a sequence or a branch as a case node, inactive ones never', () => {
    const { engine, batches, reports } = setup();
    loaded(engine, [
      flow('w', [
        choice('x', [['true', inner('s', [logging('a'), choice('y', [[undefined, logging('b')]])])]]),
        choice('z', [['true', logging('c')]], { active: false }),
        logging('d'),
      ]),
    ]);
    engine.emit('save');
    expect(firsts(batches)).toEqual([['a'], ['b'], ['d']]);
    expect(ids(node(reports[0], 0))).toEqual(['x', 'd']);
  });
});
