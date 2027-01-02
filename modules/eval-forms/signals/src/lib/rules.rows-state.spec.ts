import { WritableSignal, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  FieldTree,
  SchemaPathTree,
  apply,
  applyEach,
  applyWhen,
  disabled,
  form,
  required,
  schema,
  validateAsync,
} from '@angular/forms/signals';
import type { ExpressionErrorPolicy } from '@zvenigora/ng-eval-forms';
import { CLASS, STYLE } from './class-style-keys';
import { ExpressionRuleOptions, createExpressionRules } from './rules';
import { TEMPLATE, TEXT } from './text-key';

/**
 * The states of a row's fields (`docs/forms/phase-21-plan.md` step 5, D3 with R3,
 * R5 and R6): whose state a name is, what an `evalVisible` or `evalDisabled`
 * rule is refused (M6), and how often a rule runs (M11).
 */

interface Line {
  x: string;
  sku: string;
  quantity?: number | null;
  at: { x: string; city: string };
  [key: string]: unknown;
}

interface Order {
  x: string;
  country: string;
  quantity: number;
  lines: Line[];
  [key: string]: unknown;
}

type Registrar = 'evalVisible' | 'evalDisabled';

const STATES = ['touched', 'dirty', 'valid', 'invalid', 'pending'] as const;
const REGISTRARS: Registrar[] = ['evalVisible', 'evalDisabled'];
const POLICIES: (ExpressionErrorPolicy | undefined)[] =
  [undefined, 'undefined', 'throw', () => true];

const refused = (caller: string, key: string): string =>
  `${caller}: '${key}' names a state that depends on this rule: that of the rule's own field, ` +
  'of a field that holds it or of a field inside it.';

const needsRoot = (caller: string, key: string): string =>
  `${caller}: '${key}' names the state of a field, and reading one needs the root option`;

const line = (sku: string, more: object = {}): Line =>
  ({ x: '', sku, quantity: 1, at: { x: '', city: '' }, ...more });

describe('createExpressionRules - states in a row (Phase 21 step 5)', () => {

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  const order = (more: object = {}): WritableSignal<Order> =>
    signal<Order>({
      x: '', country: 'CA', quantity: 100, lines: [line('a'), line('b'), line('c')], ...more,
    });

  const build = <T extends object>(
    model: WritableSignal<T>,
    body: (p: SchemaPathTree<T>) => void
  ): FieldTree<T> => TestBed.runInInjectionContext(() => form(model, schema<T>(body)));

  /** One text rule on the `x` of each line. */
  const withRule = (
    model: WritableSignal<Order>,
    rule: string,
    options: ExpressionRuleOptions = {}
  ): FieldTree<Order> =>
    build(model, (p) => {
      const rules = createExpressionRules(model, { onError: 'throw', root: p, ...options });
      applyEach(p.lines, (item) => rules.evalText(item.x, rule));
    });

  const texts = (f: FieldTree<Order>): (string | undefined)[] =>
    Array.from({ length: f.lines().value().length }, (_, index) =>
      f.lines[index].x().metadata(TEXT)?.());

  const edit = (model: WritableSignal<Order>, change: (lines: Line[]) => Line[]): void =>
    model.update((held) => ({ ...held, lines: change(held.lines) }));

  /** What a registrar's rule gives, read off the field it is on. */
  const answer = (
    registrar: Registrar,
    field: () => { hidden: () => boolean; disabled: () => boolean }
  ): boolean => registrar === 'evalVisible' ? !field().hidden() : field().disabled();

  describe('whose state a name is', () => {

    const all = (answer: string): string[] => [answer, answer, answer];

    it('should be the row\'s own field\'s, each of the five, where the form has the name', () => {
      const status = signal<'loading' | 'resolved'>('resolved');
      const model = order();
      const list = STATES.map((state) => `(quantity$${state} ? '${state} ' : '')`).join(' + ');
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw', root: p });
        applyEach(p.lines, (item) => {
          required(item.quantity as never);
          rules.evalText(item.x, list);
          // A resource by hand, so that the case says when it settles.
          validateAsync(item.quantity as never, {
            params: ({ value }) => value() as unknown,
            factory: () => ({
              status,
              value: computed(() => status() === 'resolved' ? 'ok' : undefined),
              error: signal(undefined),
              isLoading: computed(() => status() === 'loading'),
              hasValue: () => status() === 'resolved',
              snapshot: undefined,
            }) as never,
            onSuccess: () => undefined,
            onError: () => undefined,
          });
        });
      });
      const quantity = (index: number) => f.lines[index].quantity as FieldTree<number | null>;
      expect(texts(f)).toEqual(['valid ', 'valid ', 'valid ']);

      f.quantity().markAsTouched();
      f.quantity().markAsDirty();
      expect(texts(f)).toEqual(['valid ', 'valid ', 'valid ']);

      quantity(0)().markAsTouched();
      quantity(1)().markAsDirty();
      quantity(2)().value.set(null);
      expect(texts(f)).toEqual(['touched valid ', 'dirty valid ', 'invalid ']);

      status.set('loading');
      expect(texts(f)).toEqual(['touched pending ', 'dirty pending ', 'invalid pending ']);
    });

    it.each<[string, string, string[]]>([
      ['the form\'s field\'s, where no row has the name', 'country$touched', all('true')],
      ['the form\'s past the row\'s, through $form', '$form.quantity$touched', all('false')],
      ['the array\'s, for the whole of it', 'lines$touched', all('true')],
      ['a group\'s in the row, for the whole of it', 'at$touched', ['false', 'true', 'false']],
      ['the row\'s through this', 'this.quantity$touched', ['true', 'false', 'false']],
      ['the row\'s by a computed name', "this['sku$' + 'touched']", ['true', 'false', 'false']],
      ['its own field\'s', 'x$touched', ['false', 'false', 'true']],
      ['absent, where no level has the field', "'' + nope$touched", all('undefined')],
      ['absent through $form, where only a row has it', "'' + $form.sku$touched", all('undefined')],
    ])('should be %s', (_label, rule, expected) => {
      const f = withRule(order(), rule);
      texts(f);

      f.country().markAsTouched();
      (f.lines[0].quantity as FieldTree<number>)().markAsTouched();
      f.lines[0].sku().markAsTouched();
      f.lines[1].at.city().markAsTouched();
      f.lines[2].x().markAsTouched();

      expect(texts(f)).toEqual(expected);
    });

    it('should be the row\'s field\'s in each registrar and in a template', () => {
      const model = order();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, {
          onError: 'throw', root: p, styleProperties: ['color'],
        });
        applyEach(p.lines, (item) => {
          rules.evalVisible(item.x, 'sku$touched');
          rules.evalDisabled(item.x, '!sku$touched');
          rules.evalText(item.x, 'sku$touched');
          rules.evalClass(item.x, '({ seen: sku$touched })');
          rules.evalStyle(item.x, "({ color: sku$touched ? 'red' : 'gray' })");
          rules.evalTemplate(item.x, '{{#if sku$touched}}{{ $index }}{{/if}}');
        });
      });
      const read = (index: number): unknown[] => {
        const x = f.lines[index].x();
        return [
          x.hidden(), x.disabled(), x.metadata(TEXT)?.(), x.metadata(CLASS)?.(),
          x.metadata(STYLE)?.(), x.metadata(TEMPLATE)?.(),
        ];
      };
      const not = [true, true, 'false', [], { color: 'gray' }, ''];
      expect([read(0), read(1)]).toEqual([not, not]);

      f.lines[1].sku().markAsTouched();
      expect(read(0)).toEqual(not);
      expect(read(1)).toEqual([false, false, 'true', ['seen'], { color: 'red' }, '1']);
    });

    it('should be that of a row around the row, and then the form\'s', () => {
      interface Inner { x: string; sku: string; quantity?: number }
      const model = signal({
        title: 'T', quantity: 1,
        orders: [
          {
            code: 'o', quantity: 1,
            lines: [{ x: '', sku: 'a' }, { x: '', sku: 'b', quantity: 1 }],
          },
          { code: 'p', lines: [{ x: '', sku: 'c' }] },
        ] as { code: string; quantity?: number; lines: Inner[] }[],
      });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw', root: p });
        applyEach(p.orders, (one) => applyEach(one.lines, (item) =>
          rules.evalText(item.x, "[quantity$touched, code$touched, title$touched].join()")));
      });
      const read = () => [f.orders[0].lines[0], f.orders[0].lines[1], f.orders[1].lines[0]]
        .map((row) => row.x().metadata(TEXT)?.());
      expect(read()).toEqual(Array(3).fill('false,false,false'));

      (f.orders[0].quantity as FieldTree<number>)().markAsTouched();
      expect(read()).toEqual(['true,false,false', 'false,false,false', 'false,false,false']);

      f.quantity().markAsTouched();
      f.orders[1].code().markAsTouched();
      expect(read()).toEqual(['true,false,false', 'false,false,false', 'true,true,false']);

      (f.orders[0].lines[1].quantity as FieldTree<number>)().markAsTouched();
      f.title().markAsTouched();
      expect(read()).toEqual(['true,false,true', 'true,false,true', 'true,true,true']);
    });

    it('should be a row\'s from a group inside it, and of a model that is an array', () => {
      const model = order();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw', root: p });
        applyEach(p.lines, (item) => apply(item.at, (at) =>
          rules.evalText(at.x, "'' + sku$touched + city$touched + at$touched")));
      });
      f.lines[1].sku().markAsTouched();
      f.lines[1].at.city().markAsTouched();
      expect([0, 1].map((index) => f.lines[index].at.x().metadata(TEXT)?.()))
        .toEqual(['falseundefinedfalse', 'trueundefinedtrue']);

      const list = signal([{ x: '', sku: 'a' }, { x: '', sku: 'b' }]);
      const g = build(list, (p) => {
        const rules = createExpressionRules(list, { onError: 'throw', root: p });
        applyEach(p, (item) => rules.evalText(item.x, 'sku$touched'));
      });
      g[0].sku().markAsTouched();
      expect([g[0].x().metadata(TEXT)?.(), g[1].x().metadata(TEXT)?.()]).toEqual(['true', 'false']);
    });

    it('should be the form\'s in an entry of an object, and in an item that has no names', () => {
      const model = signal({ length: 1, name: 'F', by: { k: { name: 'a' } }, tags: ['t'] });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw', root: p });
        applyEach(p.by, (entry) => rules.evalText(entry.name, 'name$touched'));
        applyEach(p.tags, (tag) => rules.evalText(tag, 'length$touched'));
      });
      const read = () => [f.by.k.name().metadata(TEXT)?.(), f.tags[0]().metadata(TEXT)?.()];

      f.by.k.name().markAsTouched();
      f.tags[0]().markAsTouched();
      expect(read()).toEqual(['false', 'false']);

      f.name().markAsTouched();
      f.length().markAsTouched();
      expect(read()).toEqual(['true', 'true']);
    });

    it('should be found in any case under caseInsensitive, a level at a time', () => {
      const model = order({ lines: [line('a', { Price: 1 }), line('b')], price: 1 });
      const f = withRule(model, 'PRICE$TOUCHED', { eval: { caseInsensitive: true } });
      (f.lines[0]['Price'] as FieldTree<number>)().markAsTouched();
      expect(texts(f)).toEqual(['true', 'false']);

      (f['price'] as FieldTree<number>)().markAsTouched();
      expect(texts(f)).toEqual(['true', 'true']);
    });

    it('should be a colon-joined name\'s', () => {
      const model = order({ lines: [line('a', { 'my:name': 1 }), line('b', { 'my:name': 1 })] });
      const f = withRule(model, 'my:name$touched', { colonIdentifiers: true });
      (f.lines[1]['my:name'] as FieldTree<number>)().markAsTouched();

      expect(texts(f)).toEqual(['false', 'true']);
    });
  });

  describe('what it follows', () => {

    it('should follow its row through a swap, an insert, a removal and a new array', () => {
      const model = order();
      const f = withRule(model, "sku + quantity$touched");
      (f.lines[1].quantity as FieldTree<number>)().markAsTouched();
      expect(texts(f)).toEqual(['afalse', 'btrue', 'cfalse']);

      edit(model, ([a, b, c]) => [b, a, c]);
      expect(texts(f)).toEqual(['btrue', 'afalse', 'cfalse']);

      edit(model, (rows) => [line('n'), ...rows]);
      expect(texts(f)).toEqual(['nfalse', 'btrue', 'afalse', 'cfalse']);

      edit(model, (rows) => rows.slice(1));
      expect(texts(f)).toEqual(['btrue', 'afalse', 'cfalse']);

      edit(model, (rows) => rows.slice(1));
      expect(texts(f)).toEqual(['afalse', 'cfalse']);

      (f.lines[1].quantity as FieldTree<number>)().markAsTouched();
      expect(texts(f)).toEqual(['afalse', 'ctrue']);

      edit(model, () => [line('z')]);
      expect(texts(f)).toEqual(['zfalse']);
    });

    it('should follow a row that gains the name, holds it as undefined, and loses it', () => {
      const model = order({ lines: [{ x: '', sku: 'a', at: { x: '', city: '' } }] });
      const f = withRule(model, "'' + quantity$touched");
      const set = (change: (row: Line) => void) => edit(model, ([row]) => {
        const next = { ...row };
        change(next);
        return [next];
      });
      f.quantity().markAsTouched();
      expect(texts(f)).toEqual(['true']);

      set((row) => { row.quantity = 1; });
      expect(texts(f)).toEqual(['false']);

      set((row) => { row.quantity = undefined; });
      expect(texts(f)).toEqual(['undefined']);

      set((row) => { row.quantity = null; });
      expect(texts(f)).toEqual(['false']);

      set((row) => { delete row.quantity; });
      expect(texts(f)).toEqual(['true']);
    });

    it('should have a function that a rule handed out answer for its own row', () => {
      const kept: (() => unknown)[] = [];
      const model = order({ keep: (read: () => unknown) => { kept.push(read); return ''; } });
      const f = withRule(model, 'keep(() => sku + quantity$touched)');
      texts(f);
      (f.lines[0].quantity as FieldTree<number>)().markAsTouched();
      expect(kept.map((read) => read())).toEqual(['atrue', 'bfalse', 'cfalse']);

      edit(model, ([a, b, c]) => [c, b, a]);
      expect(kept.slice(0, 3).map((read) => read())).toEqual(['atrue', 'bfalse', 'cfalse']);
    });

    it('should read the state of the form\'s field in a row that was taken out', () => {
      const model = order();
      const f = withRule(model, 'quantity$touched');
      const held = f.lines[2].x();
      f.quantity().markAsTouched();
      expect(held.metadata(TEXT)?.()).toEqual('false');

      edit(model, (rows) => rows.slice(0, 2));
      expect(held.metadata(TEXT)?.()).toEqual('true');
      expect(texts(f)).toEqual(['false', 'false']);
    });
  });

  /** The plan's finding 8: `/reactive`'s `field-schema.array.spec.ts` has the other answers. */
  describe('an array\'s own state', () => {

    const states = (f: FieldTree<Order>): string | undefined => f.x().metadata(TEXT)?.();

    const onForm = (model: WritableSignal<Order>, off: () => boolean = () => false) =>
      build(model, (p) => {
        createExpressionRules(model, { onError: 'throw', root: p })
          .evalText(p.x, "'' + lines$touched + lines$dirty");
        applyEach(p.lines, (item) => disabled(item.sku, off));
      });

    it('should go with the row that was touched', () => {
      const model = order();
      const f = onForm(model);
      f.lines[0].sku().markAsTouched();
      f.lines[0].sku().markAsDirty();
      expect(states(f)).toEqual('truetrue');

      edit(model, ([, ...rows]) => rows);
      expect(states(f)).toEqual('falsefalse');
    });

    it('should be its rows\' too, where the array itself is marked as touched', () => {
      const f = onForm(order());
      expect(states(f)).toEqual('falsefalse');

      f.lines().markAsTouched();

      expect(states(f)).toEqual('truefalse');
      expect([f.lines[1]().touched(), f.lines[1].sku().touched()]).toEqual([true, true]);
    });

    it('should not be touched by a field that is disabled when it is marked, nor later', () => {
      const off = signal(true);
      const f = onForm(order(), off);
      f.lines[0].sku().markAsTouched();
      expect(states(f)).toEqual('falsefalse');

      off.set(false);
      expect(states(f)).toEqual('falsefalse');
    });
  });

  /** M11: a rule runs for what it names, and for nothing else. */
  describe('how often a rule runs', () => {

    it.each<[string, (f: FieldTree<Order>, model: WritableSignal<Order>) => void, string]>([
      ['a write to the cell', (f) => (f.lines[1].quantity as FieldTree<number>)().value.set(5), ''],
      [
        'a touch of the cell',
        (f) => (f.lines[1].quantity as FieldTree<number>)().markAsTouched(), 'bt',
      ],
      ['a touch of the form\'s field', (f) => f.quantity().markAsTouched(), ''],
      ['a write to another cell of the row', (f) => f.lines[1].at.city().value.set('Oslo'), ''],
      ['an insert above', (_, model) => edit(model, (rows) => [line('n'), ...rows]), 'ntnv'],
      ['a swap', (_, model) => edit(model, ([a, b, c]) => [b, a, c]), ''],
      ['a removal above', (_, model) => edit(model, ([, ...rows]) => rows), ''],
    ])('should be by the row\'s state for %s', (_label, act, expected) => {
      let runs = '';
      const model = order({
        tick: (sku: string, kind: string, value: unknown) => { runs += sku + kind; return value; },
      });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw', root: p });
        applyEach(p.lines, (item) => {
          rules.evalText(item.x, "tick(sku, 't', quantity$touched)");
          rules.evalVisible(item.sku, "tick(sku, 'v', quantity$valid)");
        });
      });
      const read = () => {
        texts(f);
        f.lines().value().forEach((_, index) => f.lines[index].sku().hidden());
      };
      read();
      runs = '';

      act(f, model);
      read();
      expect(runs).toEqual(expected);
    });
  });

  describe('a state that depends on the rule (R6)', () => {

    type At = (p: SchemaPathTree<Order>, rule: (path: never) => void) => void;
    type Of = (f: FieldTree<Order>) => () => { hidden: () => boolean; disabled: () => boolean };

    const onCell: At = (p, rule) => applyEach(p.lines, (item) => rule(item.quantity as never));
    const onGroup: At = (p, rule) => applyEach(p.lines, (item) => rule(item.at as never));
    const inGroup: At = (p, rule) => applyEach(p.lines, (item) => rule(item.at.city as never));
    const onRow: At = (p, rule) => applyEach(p.lines, (item) => rule(item as never));

    const cell: Of = (f) => f.lines[1].quantity as never;
    const group: Of = (f) => f.lines[1].at as never;
    const grouped: Of = (f) => f.lines[1].at.city as never;
    const row: Of = (f) => f.lines[1] as never;

    const wrong: [string, At, Of, string][] = [
      ['a cell its own', onCell, cell, 'quantity'],
      ['a cell the array\'s', onCell, cell, 'lines'],
      ['a group in a row its own', onGroup, group, 'at'],
      ['a cell of a group the group\'s', inGroup, grouped, 'at'],
      ['a row a cell\'s', onRow, row, 'quantity'],
      ['a row a group\'s', onRow, row, 'at'],
      ['a row the array\'s', onRow, row, 'lines'],
    ];

    it.each(wrong.flatMap(([label, at, of, name]) => REGISTRARS.flatMap((registrar) =>
      STATES.map((state) => [registrar, label, `${name}$${state}`, at, of] as const))))(
      'should refuse %s on %s state, %s, under each policy', (registrar, _label, key, at, of) => {
        for (const onError of POLICIES) {
          const model = order();
          const f = build(model, (p) => {
            const rules = createExpressionRules(model, { root: p, onError });
            at(p, (path) => rules[registrar](path, `!${key}`));
          });

          expect(() => answer(registrar, of(f))).toThrow(refused(registrar, key));
          expect(() => f().valid()).toThrow(refused(registrar, key));
        }
      });

    it.each(REGISTRARS)('should refuse %s whichever branch the rule takes', (registrar) => {
      const model = order();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        onCell(p, (path) => rules[registrar](path, "country === 'CA' || quantity$valid"));
      });

      expect(() => answer(registrar, cell(f))).toThrow(refused(registrar, 'quantity$valid'));
    });

    it.each(REGISTRARS.flatMap((registrar) => ([
      ['$form', onCell, cell, '$form.lines$valid', 'lines$valid'],
      ['this', onCell, cell, 'this.quantity$valid', 'quantity$valid'],
      ['a computed name, on a row', onRow, row, "this['sku$' + 'valid']", 'sku$valid'],
    ] as [string, At, Of, string, string][]).map((one) => [registrar, ...one] as const)))(
      'should refuse %s through %s, when it is read, under each policy',
      (registrar, _label, at, of, read, key) => {
        for (const onError of POLICIES) {
          const model = order({ on: false });
          const f = build(model, (p) => {
            const rules = createExpressionRules(model, { root: p, onError });
            at(p, (path) => rules[registrar](path, `on && ${read}`));
          });
          expect(answer(registrar, of(f))).toBe(false);

          model.update((held) => ({ ...held, on: true }));
          expect(() => answer(registrar, of(f))).toThrow(refused(registrar, key));
        }
      });

    it.each(REGISTRARS)('should refuse %s on a line its order\'s lines', (registrar) => {
      const model = signal({ orders: [{ quantity: 1, lines: [{ sku: 'a' }] }] });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        applyEach(p.orders, (one) => applyEach(one.lines, (item) =>
          rules[registrar](item.sku, '!lines$valid')));
      });

      expect(() => answer(registrar, f.orders[0].lines[0].sku))
        .toThrow(refused(registrar, 'lines$valid'));
    });

    it('should refuse a cell that the row gains, and the rule names', () => {
      const model = order({ lines: [{ x: '', sku: 'a', at: { x: '', city: '' } }] });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        onRow(p, (path) => rules.evalVisible(path, "country === 'CA' || quantity$valid"));
      });
      expect(f.lines[0]().hidden()).toBe(false);

      edit(model, ([one]) => [{ ...one, quantity: 1 }]);
      expect(() => f.lines[0]().hidden()).toThrow(refused('evalVisible', 'quantity$valid'));
    });

    it('should refuse a cell that the row holds as undefined', () => {
      const model = order({ lines: [line('a', { quantity: undefined })] });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        onRow(p, (path) => rules.evalVisible(path, 'quantity$valid'));
      });

      expect(() => f.lines[0]().hidden()).toThrow(refused('evalVisible', 'quantity$valid'));
    });

    it.each(REGISTRARS)('should refuse %s its own state in another case', (registrar) => {
      const model = order();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p, eval: { caseInsensitive: true } });
        onCell(p, (path) => rules[registrar](path, '!QUANTITY$valid'));
      });

      expect(() => answer(registrar, cell(f))).toThrow(refused(registrar, 'QUANTITY$valid'));
    });

    it.each(REGISTRARS)('should refuse %s what 0.13.0 read of the form', (registrar) => {
      const model = order();
      const rule = (names: string) => build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        onCell(p, (path) => rules[registrar](path, `!${names}`));
      });

      expect(() => answer(registrar, cell(rule('quantity$valid'))))
        .toThrow(refused(registrar, 'quantity$valid'));
      expect(answer(registrar, cell(rule('$form.quantity$valid')))).toBe(false);
    });

    it('should ask which field the run under way is for, and not the function\'s', () => {
      const kept: (() => unknown)[] = [];
      const model = order({
        keep: (read: () => unknown) => { kept.push(read); return true; },
        use: undefined,
      });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p });
        onCell(p, (path) =>
          rules.evalVisible(path, "use ? use($index) : keep(() => this['quantity$' + 'valid'])"));
      });
      const hidden = (at: number) => (f.lines[at].quantity as FieldTree<number>)().hidden();
      expect([hidden(0), hidden(1)]).toEqual([false, false]);

      // Row 2's rule reads the state of row 0's cell, and then row 0's its own.
      model.update((held) => ({ ...held, use: (at: number) => at !== 2 || kept[0]() }));
      expect([hidden(2), hidden(0)]).toEqual([false, false]);

      model.update((held) => ({ ...held, use: (at: number) => at !== 0 || kept[0]() }));
      expect(() => hidden(0)).toThrow(refused('evalVisible', 'quantity$valid'));
    });
  });

  describe('a state that does not depend on the rule', () => {

    const reads: [string, string][] = [
      ['another cell\'s', 'sku'],
      ['a group\'s beside it', 'at'],
      ['the form\'s field\'s', 'country'],
      ['the form\'s past the row\'s', '$form.quantity'],
    ];

    it.each(reads.flatMap(([label, name]) => REGISTRARS.flatMap((registrar) =>
      STATES.map((state) => [registrar, label, `${name}$${state}`] as const))))(
      'should let %s on a cell read %s, %s', (registrar, _label, key) => {
        const marked = (f: FieldTree<Order>, mark: 'markAsTouched' | 'markAsDirty') => {
          f.country()[mark]();
          f.quantity()[mark]();
          f.lines[1].sku()[mark]();
          f.lines[1].at.city()[mark]();
          (f.lines[1].quantity as FieldTree<number>)()[mark]();
        };
        const model = order();
        const f = build(model, (p) => {
          const rules = createExpressionRules(model, { root: p, onError: 'throw' });
          applyEach(p.lines, (item) => rules[registrar](item.quantity as never, key));
        });
        const read = () => answer(registrar, f.lines[1].quantity as never);
        expect(read()).toBe(key.endsWith('$valid'));

        marked(f, 'markAsTouched');
        marked(f, 'markAsDirty');
        expect(read()).toBe(!/invalid|pending/.test(key));
        expect(f().valid()).toBe(true);
        expect([typeof f().touched(), typeof f().dirty()]).toEqual(['boolean', 'boolean']);
      });

    it.each(REGISTRARS)('should let %s read its order\'s, and the form\'s', (registrar) => {
      const model = signal({
        name: 'F', orders: [{ quantity: 1, name: 'o', lines: [{ sku: 'a' }, { sku: 'b' }] }],
      });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p, onError: 'throw' });
        applyEach(p.orders, (one) => {
          rules[registrar](one, '$form.name$touched');
          applyEach(one.lines, (item) => rules[registrar](item.sku, 'quantity$touched'));
        });
      });
      const read = () =>
        [f.orders[0], f.orders[0].lines[1].sku].map((field) => answer(registrar, field));
      // The answer that leaves the order shown and enabled first, since a field of
      // a hidden or a disabled order is so too, and reads as not touched.
      const off = registrar === 'evalVisible' ? 'name' : 'quantity';
      expect(read()).toEqual([false, false]);

      if (off === 'name') {
        f.name().markAsTouched();
        expect(read()).toEqual([true, false]);
      }

      f.orders[0].quantity().markAsTouched();
      expect(read()).toEqual([off === 'name', true]);
      expect(f().valid()).toBe(true);
    });

    it.each(REGISTRARS)('should let %s read a row\'s key, and bind the name', (registrar) => {
      const model = order({
        lines: [line('a', { quantity$valid: true }), line('b', { quantity$valid: false })],
      });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p, onError: 'throw' });
        applyEach(p.lines, (item) => {
          rules[registrar](item.quantity as never, 'quantity$valid');
          rules[registrar](item.sku, '((sku$valid) => sku$valid)($index === 0)');
        });
      });

      expect([0, 1].map((at) => answer(registrar, f.lines[at].quantity as never)))
        .toEqual([true, false]);
      expect([0, 1].map((at) => answer(registrar, f.lines[at].sku))).toEqual([true, false]);
    });

    it('should not refuse, nor throw, in a row that was taken out', () => {
      const model = order();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p, onError: 'throw' });
        applyEach(p.lines, (item) => rules.evalVisible(item.quantity as never, 'quantity$touched'));
      });
      const held = f.lines[2].quantity as FieldTree<number>;
      expect(() => held().hidden()).toThrow(refused('evalVisible', 'quantity$touched'));

      edit(model, (rows) => rows.slice(0, 2));
      expect(held().hidden()).toBe(true);

      f.quantity().markAsTouched();
      expect(held().hidden()).toBe(false);
    });

    it('should let the other registrars read any of them', () => {
      const model = order();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { root: p, onError: 'throw' });
        applyEach(p.lines, (item) => {
          rules.evalText(item.x, '[x$valid, lines$valid, at$valid].join()');
          rules.evalText(item as never, '[quantity$valid, lines$valid].join()');
          rules.evalTemplate(item.at, '{{ at$valid }}');
        });
      });

      expect(f.lines[0].x().metadata(TEXT)?.()).toEqual('true,true,true');
      expect(f.lines[0]().metadata(TEXT)?.()).toEqual('true,true');
      expect(f.lines[0].at().metadata(TEMPLATE)?.()).toEqual('true');
    });
  });

  /** R5: no row is known where a rule registers. */
  describe('with no root, or a wrong one', () => {

    const registrars =
      ['evalText', 'evalVisible', 'evalDisabled', 'evalClass', 'evalStyle'] as const;

    it.each(registrars)('should refuse %s at registration, whatever a row has', (registrar) => {
      for (const onError of POLICIES) {
        const model = order({ lines: [line('a', { quantity$valid: 'key' })] });

        expect(() => build(model, (p) => {
          const rules = createExpressionRules(model, { onError });
          applyEach(p.lines, (item) => rules[registrar](item.x, 'quantity$valid'));
        })).toThrow(needsRoot(registrar, 'quantity$valid'));
      }
    });

    it.each<[string, 'evalText' | 'evalTemplate', string, string]>([
      ['$form', 'evalText', '$form.quantity$valid', 'quantity$valid'],
      ['this', 'evalText', 'this.quantity$valid', 'quantity$valid'],
      ['a computed name', 'evalText', "this['sku$' + 'valid']", 'sku$valid'],
      ['a template', 'evalTemplate', '{{ sku$valid }}', 'sku$valid'],
    ])('should refuse %s when it is read, under each policy', (_label, registrar, rule, key) => {
      for (const onError of POLICIES) {
        const model = order();
        const f = build(model, (p) => {
          const rules = createExpressionRules(model, { onError });
          applyEach(p.lines, (item) => rules[registrar](item.x, rule));
        });

        expect(() => f.lines[1].x().metadata(registrar === 'evalText' ? TEXT : TEMPLATE)?.())
          .toThrow(needsRoot(registrar, key));
      }
    });

    it('should read a row\'s key of the whole name through this and in a template', () => {
      const model = order({ lines: [line('a', { quantity$valid: 'key' })] });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw' });
        applyEach(p.lines, (item) => {
          rules.evalText(item.x, 'this.quantity$valid');
          rules.evalTemplate(item.x, '{{ quantity$valid }}');
        });
      });

      expect([TEXT, TEMPLATE].map((key) => f.lines[0].x().metadata(key)?.()))
        .toEqual(['key', 'key']);
    });

    it('should read a key of the model of the whole name, which registers', () => {
      const model = order({ quantity$valid: 'key' });

      expect(texts(withRule(model, 'quantity$valid', { root: undefined })))
        .toEqual(['key', 'key', 'key']);
    });

    it('should refuse a root that is a row\'s path, or a group\'s, under each policy', () => {
      const wrong = (p: SchemaPathTree<Order>, item: SchemaPathTree<Line>) =>
        [item, item.at, p.lines];

      for (const onError of POLICIES) {
        for (const at of [0, 1, 2]) {
          for (const rule of ['quantity$valid', '$form.quantity$valid', 'country$valid']) {
            const model = order();
            const f = build(model, (p) => applyEach(p.lines, (item) => {
              createExpressionRules(model, { onError, root: wrong(p, item as never)[at] as never })
                .evalText(item.x, rule);
            }));

            expect(() => texts(f)).toThrow('root does not stand for the whole of this form');
          }
        }
      }
    });

    it('should not ask for the root\'s form where the row holds the field as undefined', () => {
      const model = order({ lines: [line('a', { quantity: undefined })] });
      const f = build(model, (p) => applyEach(p.lines, (item) => {
        createExpressionRules(model, { onError: 'throw', root: item as never })
          .evalText(item.x, "'' + quantity$valid");
      }));

      expect(texts(f)).toEqual(['undefined']);
    });

    it('should be as good from a schema applied to the whole form', () => {
      const model = order();
      const f = build(model, (p) => applyWhen(p, () => true, (q) => {
        const rules = createExpressionRules(model, { onError: 'throw', root: q as never });
        applyEach(q.lines, (item) => rules.evalText(item.x, 'quantity$touched'));
      }));
      (f.lines[1].quantity as FieldTree<number>)().markAsTouched();

      expect(texts(f)).toEqual(['false', 'true', 'false']);
    });
  });
});
