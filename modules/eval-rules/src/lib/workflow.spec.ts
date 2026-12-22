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
const shared = (what: string, first: string) =>
  `This ${what} is also at ${first}: a set holds each workflow node, case, nodes or cases array and array of rules once.`;
const deciding = (id: string, fields: Record<string, unknown> = {}) =>
  rule(id, { decisions: [{ name: 'tier', cases: [{ if: 'amount > 1', value: 'gold' }, { value: 'basic' }] }], ...fields });
const reading = (id: string, expression: string) => ({ id, calculations: [{ name: 'x', value: expression }] });
const LABELS = (how: string) =>
  `A guard reads labels only as labels.<ruleId>.<decision>, or labels['<ruleId>'].<decision>, and here it is ${how}.`;
const REFUSED = (read: string, name: string) =>
  `eval-core refuses the read ${read}: Access to dangerous property "${name}" is blocked for security reasons`;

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

  it('refuses a node built in code that holds itself, at its second path', () => {
    const loop: Record<string, unknown> = { kind: 'sequence', id: 'loop', nodes: [] };
    (loop['nodes'] as unknown[]).push(loop);
    expect(load([loop]).problems).toEqual([
      { code: 'invalid-field', path: '[0].nodes[0]', message: shared('sequence', '[0]') },
    ]);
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

describe('RuleEngine.load: an object met twice', () => {
  it('refuses a workflow node, a case and an array met a second time, at the second path, and reads each once', () => {
    const broken = sequence('shared', [{ id: 'r', calculations: [{ name: 'x', value: '' }] }]);
    const rules = [rule('a')];
    const entry = { if: 'x', node: rule('k') };
    const nodes = [rule('n')];
    expect(
      load([
        sequence('s', [broken, broken, rules, rules]),
        branch('b', [entry, entry]),
        sequence('t', nodes),
        sequence('u', nodes),
      ]).problems
    ).toEqual([
      { code: 'empty-expression', path: '[0].nodes[0].nodes[0].calculations[0].value', message: 'The expression is empty.' },
      { code: 'invalid-field', path: '[0].nodes[1]', message: shared('sequence', '[0].nodes[0]') },
      { code: 'invalid-field', path: '[0].nodes[3]', message: shared('array', '[0].nodes[2]') },
      { code: 'invalid-field', path: '[1].cases[1]', message: shared('case', '[1].cases[0]') },
      { code: 'invalid-field', path: '[3].nodes', message: shared('array', '[2].nodes') },
    ]);
  });

  it('compiles a rule met twice twice, as 0.2.0 did, and gives duplicate-id', () => {
    const twice = rule('a');
    expect(codes([twice, sequence('s', [twice])])).toEqual([['duplicate-id', '[1].nodes[0].id']]);
  });
});

describe('RuleEngine.load: a branch\'s guard (R8)', () => {
  it('compiles a guard that reads the facts, the event, run.<name>, a label and a declared function', () => {
    const engine = createRuleEngine({ ...PORTS, functions: { twice: (n: number) => n * 2 } });
    expect(
      engine.load([
        sequence('s', [
          deciding('r', { exports: [{ name: 'total', value: '2' }] }),
          deciding('r-2'),
          branch('b', [
            { if: "labels.r.tier === 'gold' && run.total > 1 && event.name === 'save' && twice(amount) > 2", node: rule('a') },
            { if: "labels['r-2'].tier === 'basic' && run?.total", node: rule('c') },
            { node: rule('d') },
          ]),
        ]),
      ])
    ).toEqual({ ok: true, problems: [] });
  });

  it('compiles a guard with the engine\'s colonIdentifiers', () => {
    const nodes = [branch('b', [{ if: 'Q1:1 > 0', node: rule('a') }])];
    expect(load(nodes, { colonIdentifiers: true })).toEqual({ ok: true, problems: [] });
    expect(codes(nodes)).toEqual([['not-one-expression', '[0].cases[0].if']]);
  });

  const GUARDS: readonly (readonly [string, string, string, string])[] = [
    ['calc', 'calc.x > 1', 'reserved-name', 'A guard reads no calc: a calculation is its rule\'s, and here calc is read as a value.'],
    ['error', 'error', 'reserved-name', 'error is a reserved name, read only in an onError item.'],
    [
      'an effect',
      'notify()',
      'effect-outside-item',
      'notify is a declared effect, called only as an effect item, notify(…), and here it is named outside one.',
    ],
    ['labels alone', 'labels', 'reserved-name', LABELS('read another way')],
    ['labels.<ruleId> with no decision', 'labels.r', 'reserved-name', LABELS('read another way')],
    ['a computed id that is not a string literal', 'labels[id].tier', 'reserved-name', LABELS('read another way')],
    ['a computed decision', "labels.r['tier']", 'reserved-name', LABELS('read another way')],
    ['a label written', 'labels.r.tier = 1', 'reserved-name', LABELS('written')],
    ['labels read with ?.', 'labels?.r.tier', 'reserved-name', LABELS('read with ?.')],
    ['a label read with ?.', 'labels.r?.tier', 'reserved-name', LABELS('read with ?.')],
    [
      'a label of a rule whose id eval-core refuses',
      'labels.toString.tier',
      'refused-name',
      REFUSED('labels.toString.tier', 'toString'),
    ],
    [
      'such an id read by a computed member',
      "labels['constructor'].tier",
      'refused-name',
      REFUSED('labels.constructor.tier', 'constructor'),
    ],
    [
      'a label of a decision whose name eval-core refuses',
      'labels.r.toString',
      'refused-name',
      REFUSED('labels.r.toString', 'toString'),
    ],
    [
      'a label of such a decision, its rule\'s id not an identifier',
      "labels['r-2'].valueOf",
      'refused-name',
      REFUSED('labels["r-2"].valueOf', 'valueOf'),
    ],
    [
      'a label of such a decision whose name Object.prototype does not hold',
      'labels.r.prototype',
      'refused-name',
      REFUSED('labels.r.prototype', 'prototype'),
    ],
    ['an empty guard', '', 'empty-expression', 'The expression is empty.'],
  ];

  it.each(GUARDS.map((row) => [...row]))('refuses %s in a guard', (_title, guard, code, message) => {
    const nodes = [sequence('s', [deciding('r'), branch('b', [{ if: guard, node: rule('a') }])])];
    expect(load(nodes, { effects: { notify: {} } }).problems).toEqual([{ code, path: '[0].nodes[1].cases[0].if', message }]);
  });

  it('gives refused-name for a label eval-core refuses with its rule and decision in the workflow, once however often a guard reads it, and loads both with no guard that reads it (D14)', () => {
    const named = (id: string, decision: string) =>
      rule(id, { decisions: [{ name: decision, cases: [{ value: 'yes' }] }] });
    const nodes = (guard: string) => [
      sequence('s', [
        named('toString', 'tier'),
        named('r', 'toString'),
        named('q', 'arguments'),
        branch('b', [{ if: guard, node: rule('a') }]),
      ]),
    ];
    expect(codes(nodes("labels.toString.tier === 'yes' || labels.toString.tier === 'no'"))).toEqual([
      ['refused-name', '[0].nodes[3].cases[0].if'],
    ]);
    expect(codes(nodes('labels.r.toString'))).toEqual([['refused-name', '[0].nodes[3].cases[0].if']]);
    expect(load(nodes("labels.q.arguments === 'yes'"))).toEqual({ ok: true, problems: [] });
  });

  it('refuses statements in a guard, as statements off do, whatever the engine\'s statements', () => {
    const nodes = [branch('b', [{ if: 'let y = 1; y', node: rule('a') }])];
    expect(load(nodes, { statements: true }).problems.map((problem) => [problem.code, problem.path])).toEqual([
      ['not-one-expression', '[0].cases[0].if'],
    ]);
  });
});

describe('RuleEngine.load: what a read needs before it (D9)', () => {
  it('gives unknown-export for a top-level rule that reads run.<name>, and for a top-level branch\'s guard', () => {
    expect(load([reading('a', 'run.total'), branch('b', [{ if: 'run.total', node: rule('c') }])]).problems).toEqual([
      {
        code: 'unknown-export',
        path: '[0].calculations[0].value',
        message: 'A top-level rule reads no run.<name>: no node runs before it, and this one reads run.total.',
      },
      {
        code: 'unknown-export',
        path: '[1].cases[0].if',
        message: 'run.total is read by this guard, and no node able to run before its branch exports it.',
      },
    ]);
  });

  it('gives unknown-export for a read before its exporter, in its exporter\'s array, and in another case', () => {
    const message = (name: string) => `run.${name} is read, and no node able to run before this rule exports it.`;
    expect(
      load([
        sequence('s', [
          reading('r1', 'run.total'),
          exporting('e', 'total'),
          [exporting('f', 'fee'), reading('r2', 'run.fee')],
          branch('b', [{ if: 'x', node: exporting('g', 'tax') }, { node: reading('r3', 'run.tax') }]),
        ]),
      ]).problems
    ).toEqual([
      { code: 'unknown-export', path: '[0].nodes[0].calculations[0].value', message: message('total') },
      { code: 'unknown-export', path: '[0].nodes[2][1].calculations[0].value', message: message('fee') },
      { code: 'unknown-export', path: '[0].nodes[3].cases[1].node.calculations[0].value', message: message('tax') },
    ]);
  });

  it('gives unknown-export for a guard that reads its own case\'s export, and for a read of another case\'s nested export', () => {
    expect(
      load([
        sequence('s', [
          branch('b', [
            { if: 'run.own', node: exporting('a', 'own') },
            {
              if: 'x',
              node: sequence('t', [branch('c', [{ node: exporting('d', 'inner') }]), reading('e', 'run.inner')]),
            },
            { node: reading('f', 'run.inner') },
          ]),
          reading('g', 'run.own + run.inner'),
        ]),
      ]).problems
    ).toEqual([
      {
        code: 'unknown-export',
        path: '[0].nodes[0].cases[0].if',
        message: 'run.own is read by this guard, and no node able to run before its branch exports it.',
      },
      {
        code: 'unknown-export',
        path: '[0].nodes[0].cases[2].node.calculations[0].value',
        message: 'run.inner is read, and no node able to run before this rule exports it.',
      },
    ]);
  });

  it('loads a read after its exporter, after a branch one of whose cases exports it, and deeper', () => {
    expect(
      load([
        sequence('s', [
          exporting('e', 'total'),
          branch('b', [{ if: 'x', node: exporting('f', 'fee') }, { node: rule('g') }]),
          sequence('t', [reading('h', 'run.total + run.fee')]),
          [reading('i', 'run.fee'), reading('j', 'run?.total')],
          branch('c', [{ if: 'run.fee', node: reading('k', 'run.total') }]),
        ]),
      ])
    ).toEqual({ ok: true, problems: [] });
  });

  it('checks a guard\'s labels against the rules able to run before its branch, at any depth', () => {
    expect(
      load([
        sequence('s', [
          sequence('t', [deciding('r')]),
          branch('b', [
            { if: "labels.r.tier === 'gold'", node: deciding('e') },
            { if: 'labels.e.tier', node: rule('n1') },
            { if: 'labels.r.none', node: rule('n2') },
            { if: 'labels.nobody.tier', node: rule('n3') },
          ]),
        ]),
      ]).problems
    ).toEqual([
      {
        code: 'unknown-rule',
        path: '[0].nodes[1].cases[1].if',
        message: 'This guard reads a label of the rule "e", and no rule able to run before its branch has that id.',
      },
      {
        code: 'unknown-decision',
        path: '[0].nodes[1].cases[2].if',
        message: 'This guard reads labels of the decision none, and the rule "r" has no decision of that name.',
      },
      {
        code: 'unknown-rule',
        path: '[0].nodes[1].cases[3].if',
        message: 'This guard reads a label of the rule "nobody", and no rule able to run before its branch has that id.',
      },
    ]);
  });

  it('loads a guard that reads the label of a rule in an earlier branch\'s case', () => {
    expect(
      load([
        sequence('s', [
          branch('b', [{ if: 'x', node: deciding('d') }]),
          branch('c', [{ if: "labels.d.tier === 'gold'", node: rule('n') }]),
        ]),
      ])
    ).toEqual({ ok: true, problems: [] });
  });

  it('makes the check only once the set has no other problem', () => {
    expect(codes([reading('a', 'run.total'), { id: 'b', calculations: [{ name: 'x', value: '' }] }])).toEqual([
      ['empty-expression', '[1].calculations[0].value'],
    ]);
  });
});

describe('RuleEngine.load: the time D9\'s check takes', () => {
  // Step 2's third commit's review, W1: the check copied what it had read for
  // each child of a sequence, so that a sequence's load took time that grew
  // with the square of its length, and an array of the same rules did not.
  // Each shape is loaded once untimed, then three times, the two in turn, and
  // the least time of each kept. At 5000 rules the copying check took only
  // 3.4 and 5.8 times the array on the maintainer's machine (pack m14-3a,
  // probe P1), near the bound; at this length it exceeds each row's bound by
  // at least a quarter there (pack m14-3a2, probes P1 and P2).
  const many = (count: number): Record<string, unknown>[] =>
    Array.from({ length: count }, (_, index) => rule(`r${index}`));
  const timed = (nodes: readonly unknown[]): number => {
    const engine = createRuleEngine(PORTS);
    const started = performance.now();
    const loaded = engine.load(nodes);
    const took = performance.now() - started;
    expect(loaded.ok).toBe(true);
    return took;
  };
  const least = (first: () => unknown[], second: () => unknown[]): [number, number] => {
    timed(first());
    timed(second());
    let a = Infinity;
    let b = Infinity;
    for (let round = 0; round < 3; round++) {
      a = Math.min(a, timed(first()));
      b = Math.min(b, timed(second()));
    }
    return [a, b];
  };

  it('loads a sequence of 10000 rules in less than three times an array of them takes', () => {
    const [inSequence, asArray] = least(
      () => [sequence('s', many(10000))],
      () => [sequence('s', [many(10000)])]
    );
    expect(inSequence).toBeLessThan(3 * asArray);
  });

  it('loads a sequence of 10000 one-rule sequences in less than three times an array of the rules takes', () => {
    const [inSequences, asArray] = least(
      () => [sequence('s', many(10000).map((child, index) => sequence(`q${index}`, [child])))],
      () => [sequence('s', [many(10000)])]
    );
    expect(inSequences).toBeLessThan(3 * asArray);
  });
});
