import * as fs from 'fs';
import * as path from 'path';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
// Through `../public-api` rather than `@zvenigora/ng-eval-rules`: the published
// specifier is what the README prints, and from inside this project it is an
// `@nx/enforce-module-boundaries` error (substitution 1 below).
import {
  compileRule,
  createAsyncRuleEngine,
  createRuleEngine,
  defineRule,
  evaluateInit,
  evaluateRule,
  evaluateRuleAsync,
  RuleRegistry,
  runRuleTest,
  type RuleEngineErrorPhase,
  type RuleEngineNodeReport,
  type RuleEngineReport,
  type RuleNode,
} from '../public-api';
import { createSignalRuleEngine } from '../../signals/src/public-api';

/** The ` ```ts ` fences in `modules/eval-rules/README.md`. */
const README_TS_BLOCKS = 12;

/** The ` ```sh ` fences in the same file. */
const README_SH_BLOCKS = 1;

/**
 * Executes the snippets in `modules/eval-rules/README.md`, after
 * `modules/eval-signals/src/lib/readme-examples.spec.ts`, which is the pattern.
 *
 * **What it is not.** It reads the markdown only to count its fenced blocks, in
 * the last cases below. Nothing keeps a case and the block it mirrors in step
 * but a human. `src/public-api.spec.ts` is the other half: it gates the names
 * the README imports, the peers `## Install` quotes and the codes
 * `## Problem codes` lists, and this file gates whether what the README prints
 * runs.
 *
 * ## Coverage
 *
 * The README has `README_TS_BLOCKS` `ts` blocks and `README_SH_BLOCKS` `sh`
 * block, and the counting cases read the file (`docs/backlog.md` F13), so
 * neither constant goes stale silently. Executed here:
 *
 * 1. `## Quick start`, its one block: one case.
 * 2. `## Compilation — compileRule`, its one block: one case.
 * 3. `## Evaluation — evaluateRule and evaluateInit`, its one block: one case.
 * 4. `### The trace`, its one block: one case.
 * 5. `## Testing — runRuleTest`, its one block: one case.
 * 6. `## Caching — RuleRegistry`, its one block: one case.
 * 7. `### Events — emit`, under `## The engine — createRuleEngine`, its one
 *    block: one case.
 * 8. `### Workflows`, under the same section, its one block: one case.
 * 9. `### Failures`, under the same section, its one block: one case.
 * 10. `## The async engine — createAsyncRuleEngine`, the block it opens with:
 *     one case.
 * 11. `### Without an engine — evaluateRuleAsync`, under the same section, its
 *     one block: one case.
 * 12. `## Signals — createSignalRuleEngine`, its one block: one case.
 *
 * Not executed: the `sh` block, `npm install`.
 *
 * `## The rule format` and `### The result` have no block. Their cases below
 * witness the sentences of theirs that no other row runs: a label is a finite
 * number; a `match`'s scalar or object never matches an array, and its object
 * never matches a function; and the result's `calc` and `labels` are frozen,
 * its `trace` there and its `error` on a failed run alone, on every status
 * `evaluateRule` gives; `evaluate-rule-async.spec.ts` holds a cancelled run's.
 *
 * The engine's other subsections have no block: `rule-engine.spec.ts`,
 * `engine-batch.spec.ts` and `workflow.spec.ts` witness their sentences, and,
 * with `workflow-run.spec.ts`, a workflow's and the engine's limits. The async
 * engine's others have none either: `rule-engine-async.spec.ts` and
 * `evaluate-rule-async.spec.ts` witness their sentences, and that engine's
 * limits. Nor have those of `## Signals`:
 * `signals/src/lib/signal-rule-engine.spec.ts` witnesses their sentences, and
 * that engine's limits.
 *
 * `## Limits` has no block either. Its cases witness the limits no other row
 * runs: a name the facts do not hold, and a member of `undefined` or `null`,
 * read `undefined`; a rule calls a function the facts or the event hold,
 * undeclared; and a host function whose source text names `globalThis` fails
 * the run, declared or held by the facts; and arithmetic on a `run.<name>`
 * whose rule was skipped gives `NaN`, and completes.
 *
 * ## Substitutions, everything this file supplies that the README does not print
 *
 * 1. **The import specifier**, `../public-api` for the README's
 *    `@zvenigora/ng-eval-rules`, and `../../signals/src/public-api` for its
 *    `/signals`.
 * 2. **The printed values.** Each block's comments print values, Quick start's
 *    `status`, `calc`, `labels`, `effects` and the second run's `status`; its
 *    case asserts each. `calc` and `labels` are frozen and have null
 *    prototypes, which the comments do not print; `toEqual` compares their
 *    keys and values. The engine's blocks print `runs`, `batches`, `phases`
 *    and the first report's `outcome` and `conflicts`, and the workflow's
 *    `order.discount`, `notices` and `trees`, each asserted; the batches are
 *    frozen, which the comments do not print. The async engine's prints
 *    `saved`, `ended`, `saved.length` and `ended[2]`, and that of
 *    `evaluateRuleAsync` each run's `status`, the first's `calc` and the
 *    second's `error`, each asserted. The signals' block prints `ok`,
 *    `discount()` and `events`, each asserted.
 * 3. **The injection context and the run of the effects** of the signals'
 *    block: `TestBed.runInInjectionContext`, and `TestBed.tick()` where the
 *    block says Angular has run its effects.
 */
describe('documented examples', () => {
  describe('Quick start', () => {
    it('completes the open order with its calculations, label and effect, and skips the paid one', () => {
      const compiled = compileRule(
        {
          id: 'order-discount',
          filter: { match: { order: { status: 'open' } }, when: 'order.total > 0' },
          calculations: [
            { name: 'discount', value: 'order.total >= 100 ? 10 : 0' },
            { name: 'net', value: 'order.total - order.total * calc.discount / 100' },
          ],
          decisions: [
            { name: 'tier', cases: [{ if: 'calc.net >= 500', value: 'gold' }, { value: 'standard' }] },
          ],
          outputs: [{ on: { decision: 'tier', is: 'gold' }, items: ['notify("vip", order.id)'] }],
        },
        { effects: { notify: {} } },
      );
      if (!compiled.ok) {
        throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
      }

      const result = evaluateRule(compiled.rule, {
        facts: { order: { id: 7, status: 'open', total: 600 } },
      });
      expect(result.status).toBe('completed');
      expect(result.calc).toEqual({ discount: 10, net: 540 });
      expect(result.labels).toEqual({ tier: 'gold' });
      expect(result.effects).toEqual([{ name: 'notify', args: ['vip', 7] }]);

      expect(
        evaluateRule(compiled.rule, {
          facts: { order: { id: 8, status: 'paid', total: 600 } },
        }).status
      ).toBe('skipped');
    });
  });

  describe('The rule format', () => {
    it.each([Number.NaN, Infinity, -Infinity])('refuses %s as a label: a label is a finite number', (value) => {
      const compiled = compileRule({ id: 'r', decisions: [{ name: 'd', cases: [{ value }] }] });
      expect(compiled.problems.map((problem) => [problem.code, problem.path])).toEqual([
        ['invalid-field', 'decisions[0].cases[0].value'],
      ]);
    });

    it('matches an array target by an array, and never by a scalar or an object', () => {
      const status = (match: Record<string, unknown>): string => {
        const compiled = compileRule({ id: 'r', filter: { match } });
        if (!compiled.ok) {
          throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
        }
        return evaluateRule(compiled.rule, { facts: { tags: [1, 2] } }).status;
      };
      expect(status({ tags: [2, 3] })).toBe('completed');
      expect(status({ tags: 2 })).toBe('skipped');
      expect(status({ tags: { 0: 1 } })).toBe('skipped');
    });

    it('never matches a function by an object pattern, though the function has the key', () => {
      const compiled = compileRule({ id: 'r', filter: { match: { tags: { length: 0 } } } });
      if (!compiled.ok) {
        throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
      }
      expect(evaluateRule(compiled.rule, { facts: { tags: () => 1 } }).status).toBe('skipped');
      expect(evaluateRule(compiled.rule, { facts: { tags: { length: 0 } } }).status).toBe('completed');
    });
  });

  describe('Compilation — compileRule', () => {
    it('returns both problems of the shipping rule, and no rule', () => {
      const shipping = defineRule({
        id: 'shipping',
        calculations: [{ name: 'fee', value: 'calc.weight * 2' }],
        decisions: [{ name: 'speed', cases: [{ value: 'standard' }, { if: 'express', value: 'express' }] }],
      });
      const compiled = compileRule(shipping);
      expect(compiled.ok).toBe(false);
      expect(compiled.problems.map((problem) => [problem.code, problem.path])).toEqual([
        ['unknown-calculation', 'calculations[0].value'],
        ['unreachable-case', 'decisions[0].cases[1]'],
      ]);
      expect(compiled.rule).toBeUndefined();
    });
  });

  describe('Evaluation — evaluateRule and evaluateInit', () => {
    it("records onInit's effect from evaluateInit, and calls the declared function from evaluateRule", () => {
      const compiled = compileRule(
        {
          id: 'greeting',
          onInit: ['log("start", event.user)'],
          calculations: [{ name: 'text', value: 'greet(event.user)' }],
        },
        { functions: ['greet'], effects: { log: {} } },
      );
      if (!compiled.ok) {
        throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
      }

      const input = {
        facts: {},
        event: { user: 'Ann' },
        functions: { greet: (name: string) => `Hello, ${name}` },
      };
      expect(evaluateInit(compiled.rule, input).effects).toEqual([{ name: 'log', args: ['start', 'Ann'] }]);
      expect(evaluateRule(compiled.rule, input).calc).toEqual({ text: 'Hello, Ann' });
    });
  });

  describe('The result', () => {
    it('freezes calc and labels, carries a trace, and an error on a failed run alone, on every status', () => {
      const run = (rule: Parameters<typeof compileRule>[0]) => {
        const compiled = compileRule(rule);
        if (!compiled.ok) {
          throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
        }
        return evaluateRule(compiled.rule, { facts: {} });
      };
      const results = [
        run({ id: 'r', active: false }),
        run({ id: 'r', filter: { when: 'false' } }),
        run({ id: 'r', calculations: [{ name: 'x', value: '1' }] }),
        run({ id: 'r', strict: true, decisions: [{ name: 'd', cases: [{ if: 'false', value: 'v' }] }] }),
      ];
      expect(
        results.map((result) => [
          result.status,
          Object.isFrozen(result.calc),
          Object.isFrozen(result.labels),
          Array.isArray(result.trace.entries),
          'error' in result,
        ])
      ).toEqual([
        ['inactive', true, true, true, false],
        ['skipped', true, true, true, false],
        ['completed', true, true, true, false],
        ['failed', true, true, true, true],
      ]);
    });
  });

  describe('The trace', () => {
    it("gives the order-size run's entries, a skipped value and a matched case among them, in order", () => {
      const compiled = compileRule({
        id: 'order-size',
        calculations: [
          { name: 'fee', when: 'order.express', value: '5' },
          { name: 'total', value: 'order.total' },
        ],
        decisions: [{ name: 'size', cases: [{ if: 'calc.total > 100', value: 'large' }, { value: 'small' }] }],
      });
      if (!compiled.ok) {
        throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
      }

      const result = evaluateRule(compiled.rule, { facts: { order: { express: false, total: 40 } } });
      expect(result.trace.entries.map((entry) => [entry.kind, entry.path])).toEqual([
        ['field', 'calculations[0].when'],
        ['skipped', 'calculations[0].value'],
        ['field', 'calculations[1].value'],
        ['field', 'decisions[0].cases[0].if'],
        ['matched', 'decisions[0].cases[1]'],
      ]);
    });
  });

  describe('Testing — runRuleTest', () => {
    it("fails the discount test at calc.discount, with the test's value and the run's", () => {
      const compiled = compileRule({
        id: 'discount',
        calculations: [{ name: 'discount', value: 'total >= 100 ? 10 : 0' }],
      });
      if (!compiled.ok) {
        throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
      }

      const outcome = runRuleTest(compiled.rule, {
        ruleId: 'discount',
        given: { facts: { total: 50 } },
        expect: { calc: { discount: 10 } },
      });
      expect(outcome.passed).toBe(false);
      expect(outcome.difference?.path).toBe('calc.discount');
      expect(outcome.difference?.expected).toBe(10);
      expect(outcome.difference?.actual).toBe(0);
    });
  });

  describe('Caching — RuleRegistry', () => {
    it('returns the stored result for the same version, and compiles again for another', () => {
      const registry = new RuleRegistry();
      const text = '{"id":"discount","calculations":[{"name":"discount","value":"total >= 100 ? 10 : 0"}]}';
      const first = registry.compile(text, '1');
      expect(first.ok).toBe(true);
      expect(registry.compile(text, '1') === first).toBe(true);
      expect(registry.compile(text, '2') === first).toBe(false);
    });
  });

  describe('The engine — createRuleEngine', () => {
    it('Events — emit: runs both rules for the payload the trigger matches, and tier alone for no payload', () => {
      const batches: unknown[] = [];
      const runs: string[][] = [];
      const engine = createRuleEngine({
        facts: () => ({ order: { id: 7, total: 600 } }),
        sink: (effects) => {
          batches.push(effects);
        },
        effects: { setField: { key: (args) => args[0] }, notify: {} },
        onRun: (report) => {
          runs.push(report.runs.map((run) => run.id));
        },
      });

      const loaded = engine.load([
        {
          id: 'tier',
          triggers: [{ event: 'order-changed' }],
          decisions: [
            { name: 'tier', cases: [{ if: 'order.total >= 500', value: 'gold' }, { value: 'standard' }] },
          ],
          outputs: [
            { on: { decision: 'tier', is: 'gold' }, items: ['setField("tier", "gold")'] },
            { on: { decision: 'tier', is: 'standard' }, items: ['setField("tier", "standard")'] },
          ],
        },
        {
          id: 'vip',
          triggers: [{ event: 'order-changed', match: { source: 'checkout' } }],
          decisions: [
            { name: 'vip', cases: [{ if: 'order.total >= 500', value: 'yes' }, { value: 'no' }] },
          ],
          outputs: [
            { on: { decision: 'vip', is: 'yes' }, items: ['notify("vip", order.id, event.payload.source)'] },
          ],
        },
      ]);
      expect(loaded.ok).toBe(true);

      engine.emit('order-changed', { source: 'checkout' });
      engine.emit('order-changed');
      expect(runs).toEqual([['tier', 'vip'], ['tier']]);
      expect(batches).toEqual([
        [
          { name: 'setField', args: ['tier', 'gold'] },
          { name: 'notify', args: ['vip', 7, 'checkout'] },
        ],
        [{ name: 'setField', args: ['tier', 'gold'] }],
      ]);
    });

    it("Workflows: a branch reads the label of the rule before it, and its node what that rule committed and exported", () => {
      const order = { total: 600, discount: 0 };
      const notices: unknown[] = [];
      const trees: string[][] = [];

      const tree = (node: RuleEngineNodeReport): string[] => {
        switch (node.kind) {
          case 'sequence':
            return [node.id, ...node.nodes.flatMap(tree)];
          case 'branch':
            return [`${node.id}, case ${node.case}`, ...(node.node ? tree(node.node) : [])];
          case 'rule':
            return [`${node.id}, ${node.outcome}`];
          default:
            return [node.kind];
        }
      };

      const engine = createRuleEngine({
        facts: () => ({ order: { ...order } }),
        sink: (effects) => {
          for (const { name, args } of effects) {
            if (name === 'setDiscount') {
              order.discount = args[0] as number;
            } else {
              notices.push(args);
            }
          }
        },
        effects: { setDiscount: { key: () => 'discount' }, notify: {} },
        onRun: (report) => {
          trees.push(...(report.workflows ?? []).map(tree));
        },
      });

      const notice = (id: string, item: string) => ({
        id,
        decisions: [{ name: 'send', cases: [{ value: true }] }],
        outputs: [{ on: { decision: 'send', is: true }, items: [item] }],
      });
      const checkout: RuleNode = {
        kind: 'sequence',
        id: 'checkout',
        triggers: [{ event: 'order-placed' }],
        nodes: [
          {
            id: 'discount',
            decisions: [
              { name: 'tier', cases: [{ if: 'order.total >= 500', value: 'gold' }, { value: 'standard' }] },
            ],
            outputs: [{ on: { decision: 'tier', is: 'gold' }, items: ['setDiscount(10)'] }],
            exports: [{ name: 'gross', value: 'order.total' }],
          },
          {
            kind: 'branch',
            id: 'route',
            cases: [
              {
                if: "labels.discount.tier === 'gold'",
                node: notice('vip', 'notify("vip", run.gross * (100 - order.discount) / 100)'),
              },
              { node: notice('standard', 'notify("standard", run.gross)') },
            ],
          },
        ],
      };
      expect(engine.load([checkout]).ok).toBe(true);

      engine.emit('order-placed');
      expect(order.discount).toBe(10);
      expect(notices).toEqual([['vip', 540]]);
      expect(trees).toEqual([['checkout', 'discount, committed', 'route, case 0', 'vip, committed']]);
    });

    it("Failures: refuses the conflicting batch under onConflict 'error', and commits the onError sections' batch", () => {
      const batches: unknown[] = [];
      const phases: RuleEngineErrorPhase[] = [];
      const reports: RuleEngineReport[] = [];
      const engine = createRuleEngine({
        facts: () => ({ order: { express: true, items: 12 } }),
        sink: (effects) => {
          batches.push(effects);
        },
        effects: { setField: { key: (args) => args[0] }, log: {} },
        onConflict: 'error',
        onRun: (report) => {
          reports.push(report);
        },
        onError: (_error, info) => {
          phases.push(info.phase);
        },
      });

      const shipping = (id: string, when: string, value: string) => ({
        id,
        triggers: [{ event: 'order-changed' }],
        decisions: [{ name: 'applies', cases: [{ if: when, value: 'yes' }, { value: 'no' }] }],
        outputs: [
          { on: { decision: 'applies', is: 'yes' }, items: [`setField("shipping", "${value}")`] },
        ],
        onError: [`log("${id}", error.phase)`],
      });
      engine.load([
        shipping('express', 'order.express', 'express'),
        shipping('bulk', 'order.items > 10', 'freight'),
      ]);

      engine.emit('order-changed');
      expect(reports[0].outcome).toBe('refused');
      expect(reports[0].conflicts).toEqual([
        {
          name: 'setField',
          key: 'shipping',
          effects: [{ index: 0, rule: 'express' }, { index: 1, rule: 'bulk' }],
        },
      ]);
      expect(phases).toEqual(['commit']);
      expect(batches).toEqual([
        [
          { name: 'log', args: ['express', 'commit'] },
          { name: 'log', args: ['bulk', 'commit'] },
        ],
      ]);
    });
  });

  describe('The async engine — createAsyncRuleEngine', () => {
    it('waits for the rule and the sink, runs the event the sink emits one level deeper, and cancels the last', async () => {
      const saved: unknown[] = [];
      const api = {
        score: async (id: string) => (id === 'A7' ? 82 : 40),
        save: async (effects: unknown) => {
          saved.push(effects);
        },
      };
      const ended: unknown[] = [];

      const engine = createAsyncRuleEngine({
        facts: () => ({ order: { id: 'A7' } }),
        functions: { score: (id: string) => api.score(id) },
        effects: { setLimit: {} },
        sink: async (effects, { emit }) => {
          await api.save(effects);
          emit('limit-saved');
        },
        onRun: ({ event, depth, outcome, cancelled }) => {
          ended.push([event?.name, depth, cancelled ? 'cancelled' : outcome]);
        },
      });
      expect(
        engine.load([
          {
            id: 'limit',
            triggers: [{ event: 'order-changed' }],
            calculations: [{ name: 'score', value: 'await score(order.id)' }],
            decisions: [{ name: 'risk', cases: [{ if: 'calc.score >= 80', value: 'low' }, { value: 'high' }] }],
            outputs: [{ on: { decision: 'risk', is: 'low' }, items: ['setLimit(order.id, 5000)'] }],
          },
        ]).ok
      ).toBe(true);

      await engine.emit('order-changed');
      expect(saved).toEqual([[{ name: 'setLimit', args: ['A7', 5000] }]]);
      expect(ended).toEqual([
        ['order-changed', 0, 'committed'],
        ['limit-saved', 1, 'none'],
      ]);

      const controller = new AbortController();
      const done = engine.emit('order-changed', undefined, { signal: controller.signal });
      controller.abort();
      await done;
      expect(saved).toHaveLength(1);
      expect(ended).toHaveLength(3);
      expect(ended[2]).toEqual(['order-changed', 0, 'cancelled']);
    });

    it('Without an engine — evaluateRuleAsync: waits for the score, and is cancelled by an aborted signal', async () => {
      const compiled = compileRule(
        {
          id: 'limit',
          calculations: [
            { name: 'score', value: 'await score(order.id)' },
            { name: 'limit', value: 'calc.score >= 80 ? 5000 : 500' },
          ],
        },
        { functions: ['score'], asyncCalculations: true },
      );
      if (!compiled.ok) {
        throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
      }

      const input = {
        facts: { order: { id: 'A7' } },
        functions: { score: async (id: string) => (id === 'A7' ? 82 : 40) },
      };
      const result = await evaluateRuleAsync(compiled.rule, input);
      expect(result.status).toBe('completed');
      expect(result.calc).toEqual({ score: 82, limit: 5000 });

      const cancelled = await evaluateRuleAsync(compiled.rule, input, { signal: AbortSignal.abort('closed') });
      expect(cancelled.status).toBe('cancelled');
      expect(cancelled.error).toBe('closed');
    });
  });

  describe('Signals — createSignalRuleEngine', () => {
    it("runs a rule for the change of a signal, and the change its effect makes is an event one level deeper", () => {
      const order = signal({ total: 100, note: '' });
      const discount = signal(0);
      const events: unknown[] = [];

      const engine = TestBed.runInInjectionContext(() =>
        createSignalRuleEngine({
          signals: { total: computed(() => order().total), discount },
          sink: (effects) => {
            for (const { args } of effects) {
              discount.set(args[0] as number);
            }
          },
          effects: { setDiscount: {} },
          onRun: ({ event, depth }) => {
            events.push([event?.payload, depth]);
          },
        })
      );
      expect(
        engine.load([
          {
            id: 'discount',
            triggers: [{ event: 'valueChanged', match: { keys: ['total'] } }],
            decisions: [
              { name: 'tier', cases: [{ if: 'total >= 500', value: 'gold' }, { value: 'standard' }] },
            ],
            outputs: [
              { on: { decision: 'tier', is: 'gold' }, items: ['setDiscount(total / 10)'] },
              { on: { decision: 'tier', is: 'standard' }, items: ['setDiscount(0)'] },
            ],
          },
        ]).ok
      ).toBe(true);

      order.set({ total: 600, note: 'gift' });
      TestBed.tick();
      expect(discount()).toBe(60);
      expect(events).toEqual([
        [{ keys: ['total'] }, 0],
        [{ keys: ['discount'] }, 1],
      ]);
    });
  });

  describe('Limits', () => {
    const calcRule = (value: string, options?: Parameters<typeof compileRule>[1]) => {
      const compiled = compileRule({ id: 'r', calculations: [{ name: 'x', value }] }, options);
      if (!compiled.ok) {
        throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
      }
      return compiled.rule;
    };

    it('reads undefined for a name the facts do not hold and for a member of undefined or null, and completes', () => {
      const missing = evaluateRule(calcRule('missing + 1'), { facts: {} });
      expect([missing.status, Number.isNaN(missing.calc['x'])]).toEqual(['completed', true]);
      for (const facts of [{}, { order: null }]) {
        const result = evaluateRule(calcRule('order.total'), { facts });
        expect(result.status).toBe('completed');
        expect(result.calc['x']).toBeUndefined();
      }
    });

    it('calls a function the facts or the event hold, undeclared', () => {
      const triple = (n: number): number => n * 3;
      expect(evaluateRule(calcRule('triple(2)'), { facts: { triple } }).calc).toEqual({ x: 6 });
      expect(evaluateRule(calcRule('event.triple(2)'), { facts: {}, event: { triple } }).calc).toEqual({ x: 6 });
    });

    it("fails the run for a host function whose source text names globalThis, declared or held by the facts", () => {
      const host = (): string => typeof globalThis;
      const declared = evaluateRule(calcRule('host()', { functions: ['host'] }), { facts: {}, functions: { host } });
      const held = evaluateRule(calcRule('host()'), { facts: { host } });
      expect([declared, held].map((result) => [result.status, (result.error as Error | undefined)?.message])).toEqual([
        ['failed', 'Function call blocked for security reasons: host'],
        ['failed', 'Function call blocked for security reasons: host'],
      ]);
    });

    it('gives NaN for arithmetic on run.fee whose rule was skipped, and completes, in a workflow load accepts', () => {
      const reports: RuleEngineReport[] = [];
      const engine = createRuleEngine({
        facts: () => ({ express: false }),
        sink: () => undefined,
        onRun: (report) => {
          reports.push(report);
        },
      });
      const nodes: RuleNode = {
        kind: 'sequence',
        id: 'fees',
        triggers: [{ event: 'save' }],
        nodes: [
          { id: 'fee', filter: { when: 'express' }, exports: [{ name: 'fee', value: '5' }] },
          { id: 'total', calculations: [{ name: 'total', value: 'run.fee + 1' }] },
        ],
      };
      expect(engine.load([nodes]).ok).toBe(true);

      engine.emit('save');
      const [fees] = reports[0].workflows ?? [];
      const runs = fees.kind === 'sequence' ? fees.nodes.flatMap((node) => ('runs' in node ? node.runs : [])) : [];
      expect(runs.map((run) => [run.id, run.result.status])).toEqual([
        ['fee', 'skipped'],
        ['total', 'completed'],
      ]);
      expect(Number.isNaN(runs[1].result.calc['total'])).toBe(true);
    });
  });
});

interface FencedBlock {
  readonly language: string;
  /** 1-based line of the opening fence. */
  readonly line: number;
  /** The headings the block sits under, indexed by level - 1. */
  readonly headings: readonly string[];
}

/**
 * Every fenced block in a markdown text.
 *
 * A fence opens on three or more backticks or tildes at **any** indentation,
 * so one inside a list item counts, and closes on the next bare run of the
 * same character at least as long. Lines inside a block are neither fences
 * nor headings. The same reader as `eval-signals`' `readme-examples.spec.ts`,
 * copied because no spec may import out of another project
 * (`export-list.spec.ts` records why).
 */
const fencedBlocks = (markdown: string): readonly FencedBlock[] => {
  const blocks: FencedBlock[] = [];
  const headings: string[] = [];
  let closing: RegExp | undefined;

  markdown.split(/\r?\n/).forEach((line, index) => {
    if (closing) {
      if (closing.test(line)) {
        closing = undefined;
      }
      return;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      headings.length = heading[1].length - 1;
      headings[heading[1].length - 1] = heading[2].trim();
      return;
    }
    const fence = /^\s*(`{3,}|~{3,})\s*([^\s`]*)/.exec(line);
    if (fence) {
      closing = new RegExp(`^\\s*${fence[1][0]}{${fence[1].length},}\\s*$`);
      blocks.push({ language: fence[2], line: index + 1, headings: [...headings] });
    }
  });

  return blocks;
};

describe('README block count (docs/backlog.md F13)', () => {
  // Lines, not bare numbers, so a failure names the blocks it counted.
  const linesIn = (language: string): string[] =>
    fencedBlocks(fs.readFileSync(path.join(__dirname, '../../README.md'), 'utf8'))
      .filter((block) => block.language === language)
      .map((block) => `README.md:${block.line}`);

  it('should hold README_TS_BLOCKS ts blocks', () => {
    expect(linesIn('ts')).toHaveLength(README_TS_BLOCKS);
  });

  it('should hold README_SH_BLOCKS sh blocks', () => {
    expect(linesIn('sh')).toHaveLength(README_SH_BLOCKS);
  });
});
