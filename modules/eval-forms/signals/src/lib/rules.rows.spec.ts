import { WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  FieldTree,
  SchemaPathTree,
  apply,
  applyEach,
  applyWhen,
  form,
  schema,
} from '@angular/forms/signals';
import { SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import { CLASS, STYLE } from './class-style-keys';
import { ExpressionRuleOptions, ExpressionRules, createExpressionRules } from './rules';
import { TEMPLATE, TEXT } from './text-key';

/**
 * The names of a rule that runs in a row (`docs/forms/phase-21-plan.md` step 4):
 * what each reads (§ 3.1, R1 to R4), over which shapes (M2), and how often a rule
 * runs (M11). The cases of the first three blocks are those of `/reactive`'s
 * `field-schema.rows.spec.ts`, so that a difference between the two shows.
 *
 * The states of a row's fields are in `rules.rows-state.spec.ts`.
 */

interface Line {
  x: string;
  sku: string;
  quantity?: number | null;
  [key: string]: unknown;
}

interface Order {
  x: string;
  country: string;
  quantity: number;
  lines: Line[];
  [key: string]: unknown;
}

const line = (sku: string, quantity?: number | null, more: object = {}): Line =>
  ({ x: '', sku, quantity, ...more });

describe('createExpressionRules - names in a row (Phase 21 step 4)', () => {

  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  const order = (more: object = {}): WritableSignal<Order> =>
    signal<Order>({
      x: '',
      country: 'CA',
      quantity: 100,
      lines: [line('a', 1), line('b', 2), line('c', 3)],
      ...more,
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

  const answers = (
    model: WritableSignal<Order>,
    rule: string,
    options?: ExpressionRuleOptions
  ): (string | undefined)[] => texts(withRule(model, rule, options));

  describe('what a name reads', () => {

    it.each<[string, string, string[]]>([
      ['the row\'s own, which 0.13.0 read of the form (D1)', 'sku + quantity', ['a1', 'b2', 'c3']],
      ['the form\'s, where the row lacks it', 'sku + country', ['aCA', 'bCA', 'cCA']],
      ['$index', "'' + $index", ['0', '1', '2']],
      ['the form\'s past the row\'s', '$form.quantity + quantity', ['101', '102', '103']],
      ['the array', 'lines[$index].sku + lines.length', ['a3', 'b3', 'c3']],
      ['a state past the row\'s', "'' + $form.quantity$valid", Array(3).fill('true')],
      ['a name no level holds', "'' + nope", Array(3).fill('undefined')],
      ['a name of $form that only a row holds', "'' + $form.sku", Array(3).fill('undefined')],
      [
        '$index and $form of $form',
        "'' + $form.$index + $form.$form",
        Array(3).fill('undefinedundefined'),
      ],
      ['through this', 'this.sku + this.$index + this.$form.country', ['a0CA', 'b1CA', 'c2CA']],
      [
        'in an arrow, past its parameter',
        "['z'].map(sku => sku + quantity).join()",
        ['z1', 'z2', 'z3'],
      ],
    ])('should be %s', (_label, rule, expected) => {
      expect(answers(order(), rule)).toEqual(expected);
    });

    it('should be read by each registrar', () => {
      const model = order();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, {
          onError: 'throw', styleProperties: ['color'],
        });
        applyEach(p.lines, (item) => {
          rules.evalVisible(item.sku, 'quantity > 1');
          rules.evalDisabled(item.x, '$index === 1');
          rules.evalText(item.x, 'quantity + country');
          rules.evalTemplate(item.x, '{{ $index }}: {{ sku }} {{ $form.quantity }}');
          rules.evalClass(item.x, '({ many: quantity > 2, first: $index === 0 })');
          rules.evalStyle(item.x, "({ color: quantity > 2 ? 'red' : country })");
        });
      });

      expect([0, 1, 2].map((index) => {
        const x = f.lines[index].x();
        return [
          !f.lines[index].sku().hidden(),
          x.disabled(),
          x.metadata(TEXT)?.(),
          x.metadata(TEMPLATE)?.(),
          x.metadata(CLASS)?.(),
          x.metadata(STYLE)?.(),
        ];
      })).toEqual([
        [false, false, '1CA', '0: a 100', ['first'], { color: 'CA' }],
        [true, true, '2CA', '1: b 100', [], { color: 'CA' }],
        [true, false, '3CA', '2: c 100', ['many'], { color: 'red' }],
      ]);
    });

    it('should be a colon-joined name under colonIdentifiers', () => {
      const model = order({
        'Q1:1': 'form',
        lines: [line('a', 1, { 'Q1:1': 'row' }), line('b', 2)],
      });

      expect(answers(model, "Q1:1 + $form['Q1:1']", { colonIdentifiers: true }))
        .toEqual(['rowform', 'formform']);
    });

    it('should call a value that is a signal, in a row and around it', () => {
      const ready = signal('r');
      const own = signal('own');
      const f = withRule(
        order({ ready, lines: [line('a', 1), line('b', 2, { ready: own })] }),
        'ready + $form.ready'
      );
      expect(texts(f)).toEqual(['rr', 'ownr']);

      ready.set('R');
      own.set('OWN');
      expect(texts(f)).toEqual(['RR', 'OWNR']);
    });

    it.each([
      'sku = 1', 'country = 1', '$index = 1', '$form = 1', '$form.country = 1',
      'lines[0].sku = 1', 'nope = 1',
    ])('should be refused a write, and leave the model as it was: %s', (rule) => {
      const model = order();
      const before = JSON.stringify(model());
      const f = withRule(model, rule, { onError: 'undefined' });

      expect(() => texts(f)).toThrow(SignalContextWriteError);
      expect(JSON.stringify(model())).toEqual(before);
    });

    it('should leave $index absent, and the rows\' names out, in a rule on the array', () => {
      const model = order();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw' });
        rules.evalText(p.lines, "'' + $index + sku + lines.length");
        rules.evalText(p.x, "'' + $index + sku + lines.length");
      });

      expect(f.lines().metadata(TEXT)?.()).toEqual('undefinedundefined3');
      expect(f.x().metadata(TEXT)?.()).toEqual('undefinedundefined3');
    });
  });

  /** R2: a level holds a name by its key, whatever the value. */
  it('should read a name that the row holds as undefined or null as the row\'s', () => {
    const bare = { x: '', sku: 'c' };

    const model = order({ lines: [line('a', undefined), line('b', null), bare] });

    expect(answers(model, "'' + quantity")).toEqual(['undefined', 'null', '100']);
  });

  /** R3, for values: from the row outward, and `$index` and `$form` last. */
  describe('which of two answers', () => {

    it.each<[string, object, (object | undefined)[], string, string[]]>([
      [
        'a row\'s key of a state\'s whole name',
        {}, [{ 'country$touched': 'key' }, {}], "'' + country$touched", ['key', 'false'],
      ],
      [
        'the form\'s key of the whole name',
        { 'sku$touched': 'key' }, [{}, {}], "'' + sku$touched", ['key', 'key'],
      ],
      [
        'a key of the whole name while its value is undefined too',
        {}, [{ 'country$touched': undefined }, {}], "'' + country$touched", ['undefined', 'false'],
      ],
      [
        'the row\'s key before the form\'s',
        { 'sku$touched': 'form' }, [{ 'sku$touched': 'row' }, {}], 'sku$touched', ['row', 'form'],
      ],
      [
        'a key $index or $form, a row\'s first, before the names\' own',
        { $index: 'fi', $form: 'ff' },
        [{ $index: 'ri', $form: 'rf' }, {}],
        '$index + $form',
        ['rirf', 'fiff'],
      ],
      [
        'such a key while its value is undefined',
        { $form: undefined }, [{ $index: undefined }, {}], "'' + $index + $form",
        ['undefinedundefined', '1undefined'],
      ],
    ])('should be %s', (_label, more, rows, rule, expected) => {
      const model = order({ ...more, lines: rows.map((row) => line('a', 1, row)) });

      expect(answers(model, rule)).toEqual(expected);
    });
  });

  describe('under caseInsensitive', () => {

    const loose: ExpressionRuleOptions = { eval: { caseInsensitive: true } };

    it('should be found in any case, a row\'s exact spelling first', () => {
      const model = order({ lines: [line('a', 1, { SKU: 'exact' }), line('b', 2)] });

      expect(answers(model, 'SKU + Quantity + COUNTRY', loose)).toEqual(['exact1CA', 'b2CA']);
    });

    it('should be $form and $index in any case, and $form\'s own names too', () => {
      expect(answers(order(), '$INDEX + $FORM.COUNTRY + $Form.Quantity', loose))
        .toEqual(['0CA100', '1CA100', '2CA100']);
    });

    it('should be a key that differs from $index in case alone, before the position', () => {
      expect(answers(order({ $Index: 'form' }), '$index', loose)).toEqual(Array(3).fill('form'));
    });

    it('should be one registration\'s own rule, and not another\'s', () => {
      const model = order();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model);
        applyEach(p.lines, (item) => {
          rules.evalText(item.x, "'' + SKU + $INDEX + $FORM", loose);
          rules.evalText(item.sku, "'' + SKU + $INDEX + $FORM");
        });
      });

      // `$FORM` is the object, which cannot become a string.
      expect(f.lines[0].x().metadata(TEXT)?.()).toEqual('');
      expect(f.lines[0].sku().metadata(TEXT)?.()).toEqual('undefinedundefinedundefined');
    });
  });

  /** M2, D7, D14, R1. */
  describe('over each shape', () => {

    it('should read the line, then its order, then the form, in rows in rows', () => {
      const inner = (skus: string[]) => skus.map((sku) => ({ x: '', sku }));
      const model = signal({
        customer: 'form',
        title: 'T',
        orders: [
          { x: '', customer: 'P', lines: inner(['a', 'b']) },
          { x: '', customer: 'Q', lines: inner(['c']) },
        ],
      });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw' });
        applyEach(p.orders, (one) => {
          rules.evalText(one.x, 'customer + $index + lines.length');
          applyEach(one.lines, (item) =>
            rules.evalText(
              item.x, 'sku + customer + title + $form.customer + $index + orders.length'
            ));
        });
      });
      const read = () => model().orders.map((one, at) => [
        f.orders[at].x().metadata(TEXT)?.(),
        ...one.lines.map((_, index) => f.orders[at].lines[index].x().metadata(TEXT)?.()),
      ]);

      expect(read()).toEqual([['P02', 'aPTform02', 'bPTform12'], ['Q11', 'cQTform02']]);

      model.update((held) => ({ ...held, orders: held.orders.slice(1) }));
      expect(read()).toEqual([['Q01', 'cQTform01']]);
    });

    it('should read the row, and no name of the group, from a group inside a row', () => {
      const model = signal({ city: 'form', lines: [{ sku: 'a', at: { city: 'Rome' } }] });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw' });
        applyEach(p.lines, (item) => rules.evalText(item.at.city, 'sku + at.city + city + $index'));
      });

      expect(f.lines[0].at.city().metadata(TEXT)?.()).toEqual('aRomeform0');
    });

    it('should have a position and no names in an item that is a string', () => {
      const model = signal({ length: 7, tags: ['p', 'q'] });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw' });
        applyEach(p.tags, (tag) => rules.evalText(tag, 'tags[$index] + $index + length'));
      });

      expect([0, 1].map((index) => f.tags[index]().metadata(TEXT)?.())).toEqual(['p07', 'q17']);
    });

    it('should have the innermost position, and no array\'s names, in a matrix', () => {
      const model = signal({ length: 7, grid: [[1, 2], [3]] });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw' });
        applyEach(p.grid, (row) => {
          rules.evalText(row, "'r' + $index + length");
          applyEach(row, (cell) => rules.evalText(cell, "'c' + $index + length"));
        });
      });

      expect([0, 1].map((at) => f.grid[at]().metadata(TEXT)?.())).toEqual(['r07', 'r17']);
      expect([f.grid[0][0], f.grid[0][1], f.grid[1][0]].map((cell) => cell().metadata(TEXT)?.()))
        .toEqual(['c07', 'c17', 'c07']);
    });

    it('should read the rows of a model that is itself an array', () => {
      const model = signal([{ sku: 'a', q: 1 }, { sku: 'b', q: 2 }]);
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw' });
        rules.evalText(p, "'all' + $index + this[0].sku");
        applyEach(p, (item) => {
          rules.evalText(item, "'row' + $index + sku");
          rules.evalText(item.sku, 'sku + q + $index + $form[0].sku + $form.length');
        });
      });

      expect(f().metadata(TEXT)?.()).toEqual('allundefineda');
      expect([0, 1].map((index) => f[index]().metadata(TEXT)?.())).toEqual(['row0a', 'row1b']);
      expect([0, 1].map((index) => f[index].sku().metadata(TEXT)?.())).toEqual(['a10a2', 'b21a2']);
    });

    it('should read its own row under applyWhen, and from one schema for two arrays', () => {
      const model = signal({
        on: true, name: 'F', p: [{ name: 'a' }], q: [{ name: 'b' }, { name: 'c' }],
      });
      const rules = createExpressionRules(model, { onError: 'throw' });
      const shared = schema<{ name: string }>((item) =>
        rules.evalText(item.name, 'name + $index + $form.name'));
      const f = build(model, (p) => {
        applyEach(p.p, shared);
        applyWhen(p, ({ value }) => value().on, (root) => applyEach(root.q, shared));
      });

      expect(f.p[0].name().metadata(TEXT)?.()).toEqual('a0F');
      expect([0, 1].map((index) => f.q[index].name().metadata(TEXT)?.())).toEqual(['b0F', 'c1F']);
    });

    it('should read the form\'s names and no $index in an entry of an object (D14)', () => {
      const model = signal({
        name: 'F', by: { k: { name: 'a' } } as Record<string, { name: string }>,
      });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw' });
        applyEach(p.by, (entry) => rules.evalText(entry.name, "name + '|' + $index"));
      });

      expect(f.by['k'].name().metadata(TEXT)?.()).toEqual('F|undefined');
    });

    it('should read a row of an array that an entry of an object is', () => {
      const model = signal({
        name: 'F', by: { k: [{ name: 'a' }, { name: 'b' }] } as Record<string, { name: string }[]>,
      });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw' });
        applyEach(p.by, (list) =>
          applyEach(list, (item) => rules.evalText(item.name, 'name + $index')));
      });

      expect([0, 1].map((at) => f.by['k'][at].name().metadata(TEXT)?.())).toEqual(['a0', 'b1']);
    });
  });

  /** M4. */
  describe('$form', () => {

    /** In a rule on a field, in no row, by each way a rule reads a value. */
    const read = (rule: string, more: object = {}): unknown => {
      let seen: unknown;
      const model = order({ keep: (value: unknown) => { seen = value; return ''; }, ...more });
      const f = build(model, (p) => {
        createExpressionRules(model, { onError: 'throw', root: p })
          .evalText(p.x, `keep(${rule})`);
      });
      f.x().metadata(TEXT)?.();

      return seen;
    };

    it.each<[string, unknown]>([
      ['$form.country', 'CA'],
      ['$form.country$valid', true],
      ['$form.nope', undefined],
      ['$form === $form', true],
      ["'country' in $form", true],
      ["'country$valid' in $form", false],
      ["'toString' in $form", false],
      ['({ ...$form }).country', 'CA'],
      ['$form.lines[1].sku', 'b'],
      ['typeof $form', 'object'],
    ])('should answer %s in a rule in no row', (rule, expected) => {
      expect(read(rule)).toEqual(expected);
    });

    it('should list the model\'s keys', () => {
      expect(read('Object.keys($form).join()', { Object })).toEqual(
        'x,country,quantity,lines,keep,Object'
      );
    });

    it('should be read in each registrar, in no row and on the whole form', () => {
      const model = order();
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, {
          onError: 'throw', styleProperties: ['color'],
        });
        rules.evalVisible(p.x, "$form.country === 'US'");
        rules.evalDisabled(p.country, "$form.country === 'CA'");
        rules.evalText(p, '$form.country');
        rules.evalTemplate(p, '{{ $form.country }}');
        rules.evalClass(p, '$form.country');
        rules.evalStyle(p, '({ color: $form.country })');
      });

      expect([f.x().hidden(), f.country().disabled()]).toEqual([true, true]);
      expect([TEXT, TEMPLATE, CLASS, STYLE].map((key) => f().metadata(key as typeof TEXT)?.()))
        .toEqual(['CA', 'CA', ['CA'], { color: 'CA' }]);
    });

    it.each(["'' + $form", '`${$form}`', '$form', '[$form]'])(
      'should not turn into a string, which is a failure of the rule: %s',
      (rule) => {
        const f = (options: ExpressionRuleOptions) => texts(withRule(order(), rule, options));

        expect(() => f({ onError: 'throw' })).toThrow(TypeError);
        expect(f({ onError: 'undefined' })).toEqual(['', '', '']);
        expect(f({ onError: (error) => (error as Error).name }))
          .toEqual(Array(3).fill('TypeError'));
      }
    );

    it('should refuse a name off a prototype, and a write by a function it is handed to', () => {
      expect(() => read('$form.constructor')).toThrow();

      const given = read('$form') as Record<string, unknown>;
      expect(() => { given['country'] = 'US'; }).toThrow(TypeError);
      expect(() => { delete given['country']; }).toThrow(TypeError);
      expect(() => Object.defineProperty(given, 'a', { value: 1 })).toThrow(TypeError);
      expect(() => Object.freeze(given)).toThrow(TypeError);
      expect(() => Object.setPrototypeOf(given, {})).toThrow(TypeError);
      expect(Object.getPrototypeOf(given)).toBeNull();
      expect(given['country']).toEqual('CA');
      expect((given as Record<symbol, unknown>)[Symbol.iterator]).toBeUndefined();
    });

    it('should be a model\'s key of that name, and the object again once the key has gone', () => {
      const model = order({ $form: { country: 'mine' } });
      const f = withRule(model, '$form.country');
      expect(texts(f)).toEqual(Array(3).fill('mine'));

      model.update((held) => {
        const rest = { ...held };
        delete rest['$form'];
        return rest;
      });
      expect(texts(f)).toEqual(Array(3).fill('CA'));
    });
  });

  describe('following the model', () => {

    const edit = (model: WritableSignal<Order>, change: (lines: Line[]) => Line[]): void =>
      model.update((held) => ({ ...held, lines: change(held.lines) }));

    it('should follow a name that a row loses, gains and holds as undefined', () => {
      const model = order();
      const f = withRule(model, "'' + quantity");
      const first = (row: object) => {
        edit(model, ([, ...rest]) => [{ x: '', sku: 'a', ...row }, ...rest]);
        return texts(f)[0];
      };

      expect([{}, { quantity: 5 }, { quantity: undefined }, {}, { quantity: null }].map(first))
        .toEqual(['100', '5', 'undefined', '100', 'null']);
    });

    it('should follow an insert, a swap and a removal, $index with them', () => {
      const model = order();
      const f = withRule(model, 'sku + quantity + $index');
      const after = (change: (lines: Line[]) => Line[]) => {
        edit(model, change);
        return texts(f);
      };

      expect(after((rows) => [line('z', 0), ...rows])).toEqual(['z00', 'a11', 'b22', 'c33']);
      expect(after(([a, b, ...rows]) => [b, a, ...rows])).toEqual(['a10', 'z01', 'b22', 'c33']);
      expect(after((rows) => rows.slice(1))).toEqual(['z00', 'b21', 'c32']);
      expect(after(() => [])).toEqual([]);
      expect(after(() => [line('n', 9)])).toEqual(['n90']);
    });

    it('should follow a row that one field was held for as it moves', () => {
      const model = order();
      const f = withRule(model, 'sku + quantity + $index');
      const held = f.lines[0].x();
      expect(held.metadata(TEXT)?.()).toEqual('a10');

      edit(model, ([a, ...rows]) => [...rows, a]);
      expect(held.metadata(TEXT)?.()).toEqual('a12');
    });

    it('should read the form\'s names, and not throw, in a row that was taken out', () => {
      const model = order();
      const f = withRule(model, "'' + quantity + sku + $index");
      const held = f.lines[2].x();
      expect(held.metadata(TEXT)?.()).toEqual('3c2');

      edit(model, (rows) => rows.slice(0, 2));
      expect(held.metadata(TEXT)?.()).toEqual('100undefinedundefined');
    });

    it('should follow an object that becomes an array, and back', () => {
      const model = signal<{ name: string; by: Record<string, { name: string }> }>({
        name: 'F', by: { 0: { name: 'a' } },
      });
      const f = build(model, (p) => {
        const rules = createExpressionRules(model, { onError: 'throw' });
        applyEach(p.by, (entry) => rules.evalText(entry.name, "name + '|' + $index"));
      });
      const read = () => f.by['0'].name().metadata(TEXT)?.();
      expect(read()).toEqual('F|undefined');

      model.set({ name: 'F', by: [{ name: 'b' }] as never });
      expect(read()).toEqual('b|0');

      model.set({ name: 'F', by: { 0: { name: 'c' } } });
      expect(read()).toEqual('F|undefined');
    });
  });

  /** § 3.3: a context for each field in a row that the rule runs for. */
  it('should have a function that a rule hands out answer for its own row', () => {
    const kept: (() => unknown)[] = [];
    const model = order({ keep: (read: () => unknown) => { kept.push(read); return ''; } });
    const f = withRule(model, 'keep(() => sku + quantity + $index + country)');
    texts(f);

    expect(kept.map((read) => read())).toEqual(['a10CA', 'b21CA', 'c32CA']);

    model.update((held) => ({
      ...held, country: 'US', lines: held.lines.map((row) => ({ ...row, quantity: 7 })),
    }));
    expect(kept.slice(0, 3).map((read) => read())).toEqual(['a70US', 'b71US', 'c72US']);
  });

  it('should refuse a wrong caseInsensitive when the form is made, with no row', () => {
    const wrong = { eval: { caseInsensitive: 'yes' } } as unknown as ExpressionRuleOptions;

    expect(() => withRule(order({ lines: [] }), 'sku', wrong)).toThrow(TypeError);
  });

  /** M11. */
  describe('how often the rules run', () => {

    let runs: string[];
    let model: WritableSignal<Order>;
    let read: () => void;

    beforeEach(() => {
      runs = [];
      model = order({
        zip: '1',
        tick: (name: string, value: unknown) => { runs.push(name); return value; },
      });
      const f = build(model, (p) => {
        const rules: ExpressionRules = createExpressionRules(model, { onError: 'throw' });
        applyEach(p.lines, (item) => {
          rules.evalText(item.x, "tick('cell' + sku, quantity)");
          rules.evalClass(item.x, "tick('place', $index)");
          rules.evalTemplate(item.x, "{{ tick('form', country) }}");
          rules.evalStyle(item.x, "tick('past', $form.quantity)");
        });
      });
      read = () => model().lines.forEach((_, index) => {
        const x = f.lines[index].x();
        [x.metadata(TEXT), x.metadata(CLASS), x.metadata(TEMPLATE), x.metadata(STYLE)]
          .forEach((value) => value?.());
      });
      read();
      runs = [];
    });

    const row = (at: number, change: object) => () =>
      model.update((held) => ({
        ...held,
        lines: held.lines.map((one, index) => (index === at ? { ...one, ...change } : one)),
      }));

    it.each<[string, () => void, string[]]>([
      ['a cell written', row(1, { quantity: 9 }), ['cellb']],
      ['a cell of a row that no rule names', row(1, { note: 'n' }), []],
      ['a field that no rule names', () => model.update((held) => ({ ...held, zip: '2' })), []],
      [
        'a form\'s field that each row reads',
        () => model.update((held) => ({ ...held, country: 'US' })),
        ['form', 'form', 'form'],
      ],
      [
        'a form\'s field that a row has too',
        () => model.update((held) => ({ ...held, quantity: 1 })),
        ['past', 'past', 'past'],
      ],
      [
        'an insert at the front',
        () => model.update((held) => ({ ...held, lines: [line('z', 0), ...held.lines] })),
        ['cellz', 'form', 'past', 'place', 'place', 'place', 'place'],
      ],
      [
        'a removal at the end',
        () => model.update((held) => ({ ...held, lines: held.lines.slice(0, 2) })),
        [],
      ],
    ])('should be as its names say, for %s', (_label, change, expected) => {
      change();
      read();
      read();

      expect(runs.sort()).toEqual(expected);
    });

    it('should be for a write in any row, for a rule that reads the array', () => {
      const f = withRule(model, "tick('array', lines[$index].quantity)");
      texts(f);
      runs = [];

      row(1, { quantity: 9 })();
      texts(f);

      expect(runs).toEqual(['array', 'array', 'array']);
    });
  });

  it('should not call a signal that a row holds where it is read through the array', () => {
    const model = order({ lines: [line('a', 1, { ready: signal('called') })] });

    expect(answers(model, "ready + ' ' + typeof lines[0].ready")).toEqual(['called function']);
  });

  it('should read a schema applied to a group, with rows of its own', () => {
    const model = signal({
      name: 'F', at: { name: 'G', rows: [{ name: 'a' }, {} as { name: string }] },
    });
    const f = build(model, (p) => {
      const rules = createExpressionRules(model, { onError: 'throw' });
      apply(p.at, (at) =>
        applyEach(at.rows, (item) => rules.evalText(item, 'name + at.name + $index')));
    });

    expect([0, 1].map((index) => f.at.rows[index]().metadata(TEXT)?.())).toEqual(['aG0', 'FG1']);
  });
});
