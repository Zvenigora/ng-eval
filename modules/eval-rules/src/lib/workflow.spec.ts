import { createRuleEngine, type RuleEngineOptions } from './rule-engine';
import type { RuleEffect } from './rule-result';

/**
 * `load`'s tree: the Phase 14 plan's § 3.3, R1 to R4, R10, D3, D5's second
 * exporter and D10, step 2's exit criteria that its second commit meets.
 */

const PORTS = { facts: (): Record<string, unknown> => ({}), sink: (): void => undefined };
const load = (nodes: readonly unknown[], options: Partial<RuleEngineOptions> = {}) =>
  createRuleEngine({ ...PORTS, ...options }).load(nodes);
const codes = (nodes: readonly unknown[]) => load(nodes).problems.map((problem) => [problem.code, problem.path]);

/** A rule that compiles with no option, with `fields` added. */
const rule = (id: string, fields: Record<string, unknown> = {}): Record<string, unknown> => ({
  id,
  calculations: [{ name: 'x', value: '1' }],
  ...fields,
});
const sequence = (id: string, nodes: unknown, fields: Record<string, unknown> = {}): Record<string, unknown> => ({
  kind: 'sequence',
  id,
  nodes,
  ...fields,
});
const branch = (id: string, cases: unknown, fields: Record<string, unknown> = {}): Record<string, unknown> => ({
  kind: 'branch',
  id,
  cases,
  ...fields,
});
const exporting = (id: string, name: string) => rule(id, { exports: [{ name, value: '1' }] });

/** A top-level sequence whose chain of single children is `depth` nodes deep, a rule the last. */
const chain = (depth: number): unknown => {
  let node: unknown = rule('leaf');
  for (let level = depth - 1; level >= 1; level--) {
    node = sequence(`s${level}`, [node]);
  }
  return node;
};
const pathAt = (depth: number) => `[0]${'.nodes[0]'.repeat(depth - 1)}`;

describe('RuleEngine.load: a tree of nodes (the Phase 14 plan\'s § 3.3)', () => {
  it('loads a sequence, a branch and an array of rules at each depth, beside a rule', () => {
    const nodes = [
      rule('top', { kind: 'rule', triggers: [{ event: 'save' }] }),
      sequence(
        'flow',
        [
          rule('a', { kind: 'rule' }),
          [rule('b'), rule('c')],
          branch('choose', [
            { if: 'amount > 10', node: sequence('big', [rule('d'), [rule('e')]], { onError: 'continue' }) },
            { if: 'amount > 5', node: [rule('f')] },
            { node: branch('inner', [{ node: rule('g') }]) },
          ]),
        ],
        { name: 'Flow', description: 'd', meta: { owner: 'x' }, active: false, triggers: [{ event: 'save' }] }
      ),
      branch('second', [{ if: 'true', node: rule('h') }], { triggers: [] }),
    ];
    expect(load(nodes)).toEqual({ ok: true, problems: [] });
  });

  it('gives unknown-kind at the kind\'s path for any other kind, at the top, below it and in an array', () => {
    const message = (shown: string) =>
      `A node's kind is 'rule', 'sequence' or 'branch', or absent, and ${shown} is not.`;
    expect(
      load([
        { id: 'p', kind: 'parallel' },
        sequence('s', [{ id: 'q', kind: 5 }, [{ id: 'r', kind: 'Sequence' }]]),
      ]).problems
    ).toEqual([
      { code: 'unknown-kind', path: '[0].kind', message: message('"parallel"') },
      { code: 'unknown-kind', path: '[1].nodes[0].kind', message: message('a number') },
      { code: 'unknown-kind', path: '[1].nodes[1][0].kind', message: message('"Sequence"') },
    ]);
  });

  it('refuses an array of rules as a node of the set: it is a child of a workflow', () => {
    expect(load([[rule('a')]]).problems).toEqual([
      {
        code: 'invalid-field',
        path: '[0]',
        message: 'An array of rules is a child of a sequence or a branch, and not a node of the set.',
      },
    ]);
  });

  const SHAPES: readonly (readonly [string, unknown, readonly (readonly [string, string, string])[]])[] = [
    ['a sequence with no nodes', { kind: 'sequence', id: 's' }, [['missing-field', '[0].nodes', 'A sequence has nodes.']]],
    ['nodes that are not an array', sequence('s', {}), [['invalid-field', '[0].nodes', 'nodes is an array.']]],
    ['an empty nodes', sequence('s', []), [['invalid-field', '[0].nodes', 'A sequence has at least one node.']]],
    ['a branch with no cases', { kind: 'branch', id: 'b' }, [['missing-field', '[0].cases', 'A branch has cases.']]],
    ['cases that are not an array', branch('b', 'x'), [['invalid-field', '[0].cases', 'cases is an array.']]],
    ['an empty cases', branch('b', []), [['invalid-field', '[0].cases', 'A branch has at least one case.']]],
    ['a case that is not an object', branch('b', [1]), [['invalid-field', '[0].cases[0]', 'A case is an object.']]],
    [
      'a case with a field the format does not list',
      branch('b', [{ when: 'x', node: rule('a') }]),
      [['unknown-field', '[0].cases[0].when', '"when" is not a field of a branch\'s case.']],
    ],
    ['a case with no node', branch('b', [{ if: 'x' }]), [['missing-field', '[0].cases[0].node', 'A case has a node.']]],
    [
      'a case whose if is not a string',
      branch('b', [{ if: true, node: rule('a') }]),
      [['invalid-field', '[0].cases[0].if', 'An expression field is a string.']],
    ],
    [
      'a case after a case with no if',
      branch('b', [{ node: rule('a') }, { if: 'x', node: rule('c') }]),
      [['unreachable-case', '[0].cases[1]', 'This case is never reached: [0].cases[0] has no if, and always matches.']],
    ],
    ['an empty array of rules', sequence('s', [[]]), [['invalid-field', '[0].nodes[0]', 'An array of rules holds at least one rule.']]],
    [
      'an array inside an array of rules',
      sequence('s', [[rule('a'), [rule('c')]]]),
      [['invalid-field', '[0].nodes[0][1]', 'An array of rules holds rules, and no array.']],
    ],
    [
      'a sequence inside an array of rules',
      sequence('s', [[sequence('t', [rule('a')])]]),
      [['invalid-field', '[0].nodes[0][0].kind', 'An array of rules holds rules, and no sequence: a sequence is a child of its own.']],
    ],
    [
      'a branch inside an array of rules',
      sequence('s', [[branch('t', [{ node: rule('a') }])]]),
      [['invalid-field', '[0].nodes[0][0].kind', 'An array of rules holds rules, and no branch: a branch is a child of its own.']],
    ],
    [
      'a child that is not an object',
      sequence('s', [null]),
      [['invalid-field', '[0].nodes[0]', 'A rule is an object.']],
    ],
    [
      'an onError that is not stop or continue',
      sequence('s', [rule('a')], { onError: ['notify()'] }),
      [[
        'invalid-field',
        '[0].onError',
        'A sequence\'s onError is \'stop\' or \'continue\', and an array is not: a rule\'s onError holds its effect items.',
      ]],
    ],
    ['a sequence with no id', { kind: 'sequence', nodes: [rule('a')] }, [['missing-field', '[0].id', 'A sequence has an id.']]],
    ['a branch with no id', { kind: 'branch', cases: [{ node: rule('a') }] }, [['missing-field', '[0].id', 'A branch has an id.']]],
    ['an empty id', sequence('', [rule('a')]), [['invalid-field', '[0].id', 'id is a non-empty string.']]],
    [
      'a name, a description and active of the wrong types',
      branch('b', [{ node: rule('a') }], { name: 1, description: false, active: 'yes' }),
      [
        ['invalid-field', '[0].name', 'name is a string.'],
        ['invalid-field', '[0].description', 'description is a string.'],
        ['invalid-field', '[0].active', 'active is a boolean.'],
      ],
    ],
    [
      'a field a sequence does not list, and one a branch does not',
      [sequence('s', [rule('a')], { cases: [] }), branch('b', [{ node: rule('c') }], { onError: 'stop' })],
      [
        ['unknown-field', '[0].cases', '"cases" is not a field of a sequence.'],
        ['unknown-field', '[1].onError', '"onError" is not a field of a branch.'],
      ],
    ],
  ];

  it.each(SHAPES.map(([title, node, problems]) => [title, node, problems] as const))(
    'gives a workflow\'s own problem at its path (R2): %s',
    (_title, node, problems) => {
      const nodes = Array.isArray(node) ? node : [node];
      expect(load(nodes).problems).toEqual(problems.map(([code, path, message]) => ({ code, path, message })));
    }
  );

  it('gives a rule\'s problem at its full path, from the set down', () => {
    const broken = { id: 'r', calculations: [{ name: 'x', value: '' }] };
    expect(codes([sequence('s', [rule('a'), branch('b', [{ if: 'x', node: [rule('c'), broken] }])])])).toEqual([
      ['empty-expression', '[0].nodes[1].cases[0].node[1].calculations[0].value'],
    ]);
  });

  it('gives a top-level workflow\'s trigger problems as a rule\'s, under its path', () => {
    expect(codes([sequence('s', [rule('a')], { triggers: [{ event: '' }, 'save'] })])).toEqual([
      ['invalid-field', '[0].triggers[0].event'],
      ['invalid-field', '[0].triggers[1]'],
    ]);
    expect(codes([branch('b', [{ node: rule('a') }], { triggers: 'save' })])).toEqual([
      ['invalid-field', '[0].triggers'],
    ]);
  });
});

describe('RuleEngine.load: ids at any depth (R3)', () => {
  it('gives duplicate-id at the path of each node whose id an earlier node has, naming the first', () => {
    expect(
      load([
        rule('a'),
        sequence('s', [rule('b'), [rule('a')], branch('s', [{ node: rule('b') }])]),
        branch('c', [{ node: sequence('a', [rule('d')]) }]),
      ]).problems
    ).toEqual([
      {
        code: 'duplicate-id',
        path: '[1].nodes[1][0].id',
        message: 'The id "a" is also the id of the rule at [0]: the nodes of a set, at any depth, have distinct ids.',
      },
      {
        code: 'duplicate-id',
        path: '[1].nodes[2].id',
        message: 'The id "s" is also the id of the sequence at [1]: the nodes of a set, at any depth, have distinct ids.',
      },
      {
        code: 'duplicate-id',
        path: '[1].nodes[2].cases[0].node.id',
        message: 'The id "b" is also the id of the rule at [1].nodes[0]: the nodes of a set, at any depth, have distinct ids.',
      },
      {
        code: 'duplicate-id',
        path: '[2].cases[0].node.id',
        message: 'The id "a" is also the id of the rule at [0]: the nodes of a set, at any depth, have distinct ids.',
      },
    ]);
  });

  it('compares no rule that did not compile, and no workflow node with a problem of its own fields', () => {
    const broken = { id: 'a', calculations: [{ name: 'x', value: '' }] };
    expect(codes([sequence('a', [broken], { active: 1 }), rule('a')])).toEqual([
      ['invalid-field', '[0].active'],
      ['empty-expression', '[0].nodes[0].calculations[0].value'],
    ]);
  });

  it('reads a workflow node met twice once: its own fields again, and its children at the first path only', () => {
    const shared = sequence('shared', [{ id: 'r', calculations: [{ name: 'x', value: '' }] }]);
    expect(codes([sequence('s', [shared, shared])])).toEqual([
      ['empty-expression', '[0].nodes[0].nodes[0].calculations[0].value'],
      ['duplicate-id', '[0].nodes[1].id'],
    ]);
  });
});

describe('RuleEngine.load: what a node inside a workflow does not hold (R4, R10)', () => {
  const TRIGGERS = 'A node inside a workflow has no triggers: only a top-level node has them.';
  it('gives triggers-in-workflow for triggers on any node below the top, an empty list included', () => {
    const save = [{ event: 'save' }];
    expect(
      load([
        sequence('s', [
          rule('a', { triggers: save }),
          sequence('t', [rule('b')], { triggers: [] }),
          branch('u', [{ node: rule('c') }], { triggers: save }),
          [rule('d', { triggers: save })],
        ]),
      ]).problems
    ).toEqual(
      ['[0].nodes[0]', '[0].nodes[1]', '[0].nodes[2]', '[0].nodes[3][0]'].map((path) => ({
        code: 'triggers-in-workflow',
        path: `${path}.triggers`,
        message: TRIGGERS,
      }))
    );
  });

  it('gives on-init-in-workflow for a rule below the top with an onInit item, and loads an empty onInit', () => {
    const message = 'A rule inside a workflow has no onInit item: init() runs the top-level rules\' alone.';
    const options = { effects: { notify: {} } };
    expect(
      load(
        [sequence('s', [rule('a', { onInit: ['notify()'] }), [rule('b', { onInit: ['notify()'] })], rule('c', { onInit: [] })])],
        options
      ).problems
    ).toEqual([
      { code: 'on-init-in-workflow', path: '[0].nodes[0].onInit', message },
      { code: 'on-init-in-workflow', path: '[0].nodes[1][0].onInit', message },
    ]);
    expect(load([rule('top', { onInit: ['notify()'] })], options)).toEqual({ ok: true, problems: [] });
  });
});

describe('RuleEngine.load: exports (D5, P-1)', () => {
  it('gives duplicate-export at the second exporter of a name in one workflow, at any depth', () => {
    const message = (name: string, first: string) =>
      `run.${name} is exported by the rule at ${first} too: a workflow has one exporter of a name.`;
    expect(
      load([
        sequence('s', [
          exporting('a', 'total'),
          [exporting('b', 'total')],
          branch('c', [{ if: 'x', node: exporting('d', 'fee') }, { node: exporting('e', 'fee') }]),
        ]),
      ]).problems
    ).toEqual([
      { code: 'duplicate-export', path: '[0].nodes[1][0].exports[0].name', message: message('total', '[0].nodes[0]') },
      {
        code: 'duplicate-export',
        path: '[0].nodes[2].cases[1].node.exports[0].name',
        message: message('fee', '[0].nodes[2].cases[0].node'),
      },
    ]);
  });

  it('loads a name two workflows each export once', () => {
    expect(load([sequence('s', [exporting('a', 'total')]), branch('b', [{ node: exporting('c', 'total') }])])).toEqual({
      ok: true,
      problems: [],
    });
  });

  it('gives export-outside-workflow for a top-level rule with an export, and loads an empty exports', () => {
    expect(load([exporting('a', 'total'), rule('b', { exports: [] })]).problems).toEqual([
      {
        code: 'export-outside-workflow',
        path: '[0].exports',
        message: 'A top-level rule exports no name: run.<name> is read inside a workflow, after its exporter.',
      },
    ]);
  });
});

describe('RuleEngine.load: how deeply a workflow nests (D10)', () => {
  it('loads a node 32 deep, the top-level node the first, and an array of rules there', () => {
    expect(load([chain(32)])).toEqual({ ok: true, problems: [] });
    let deep: unknown = [rule('leaf')];
    for (let level = 31; level >= 1; level--) {
      deep = sequence(`s${level}`, [deep]);
    }
    expect(load([deep])).toEqual({ ok: true, problems: [] });
  });

  it('gives invalid-field at the path of a node 33 deep, and reads nothing below it', () => {
    const tooDeep = chain(34);
    expect(load([tooDeep]).problems).toEqual([
      {
        code: 'invalid-field',
        path: pathAt(33),
        message: 'A workflow nests at most 32 nodes, the top-level node the first, and this node is deeper.',
      },
    ]);
  });

  it('reads a node built in code that holds itself once, and gives duplicate-id at its second path', () => {
    const loop: Record<string, unknown> = { kind: 'sequence', id: 'loop', nodes: [] };
    (loop['nodes'] as unknown[]).push(loop);
    expect(codes([loop])).toEqual([['duplicate-id', '[0].nodes[0].id']]);
  });
});

describe('RuleEngine.load: a set with a problem', () => {
  it('loads nothing, and the set loaded before it still runs', () => {
    const batches: (readonly RuleEffect[])[] = [];
    const engine = createRuleEngine({
      ...PORTS,
      effects: { notify: {} },
      sink: (effects) => {
        batches.push(effects);
      },
    });
    const firing = (id: string) => ({
      id,
      triggers: [{ event: 'save' }],
      decisions: [{ name: 'd', cases: [{ value: 'go' }] }],
      outputs: [{ on: { decision: 'd', is: 'go' }, items: [`notify('${id}')`] }],
    });
    expect(engine.load([firing('first'), sequence('s', [rule('a')])]).ok).toBe(true);
    expect(engine.load([firing('second'), sequence('s', [rule('a', { triggers: [{ event: 'save' }] })])]).ok).toBe(false);
    engine.emit('save');
    expect(batches).toEqual([[{ name: 'notify', args: ['first'] }]]);
  });
});
