import {
  EnvironmentInjector,
  Injector,
  computed,
  createEnvironmentInjector,
  effect,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  AbstractControl,
  FormArray,
  FormControl,
  FormGroup,
  Validators,
} from '@angular/forms';
import { provideColonIdentifiers } from '@zvenigora/ng-eval-core';
import { SignalContextWriteError } from '@zvenigora/ng-eval-signals';
import { Subject, config } from 'rxjs';
import { FieldSchema, FormBinding, RowBinding, bindFieldProperties } from '../public-api';

/**
 * The rows of a `FormArray`, bound (`docs/forms/phase-21-plan.md` step 3): what a
 * name reads in one (§ 3.1, R1 to R4), what `/reactive` refuses (§ 3.5), and how
 * the bindings follow the array (§ 3.6, R8 to R11).
 *
 * No assertion is handed a row or a control: one that failed would put the whole
 * form, which refers to itself, into Jest's JSON report.
 */

type Controls = Record<string, AbstractControl>;

const group = (controls: Controls): FormGroup<Controls> => new FormGroup<Controls>(controls);

const values = (held: Record<string, unknown>): FormGroup<Controls> =>
  group(Object.fromEntries(
    Object.entries(held).map(([name, value]) => [name, new FormControl(value)])
  ));

const rowsOf = (from: FormBinding | RowBinding, name = 'lines'): readonly RowBinding[] => {
  const rows = from.fields[name].rows;

  if (rows === undefined) {
    throw new Error(`The field '${name}' has no rows.`);
  }

  return rows();
};

const textOf = (from: FormBinding | RowBinding, name = 'x') => {
  const text = from.fields[name].text;

  if (text === undefined) {
    throw new Error(`The field '${name}' has no text rule.`);
  }

  return text;
};

const texts = (from: FormBinding | RowBinding, name = 'lines', field = 'x'): string[] =>
  rowsOf(from, name).map((row) => textOf(row, field)());

const watchers = (control: AbstractControl): number =>
  (control.valueChanges as unknown as Subject<unknown>).observers.length +
  (control as unknown as { _events: Subject<unknown> })._events.observers.length;

/** Every subscription to a control, and to every control inside it. */
const allWatchers = (control: AbstractControl): number => {
  const inside =
    control instanceof FormGroup || control instanceof FormArray
      ? Object.values(control.controls as Controls)
      : [];

  return inside.reduce((sum, one) => sum + allWatchers(one), watchers(control));
};

describe('bindFieldProperties - the rows of a FormArray (Phase 21 step 3)', () => {

  let injector: Injector;
  let lines: FormArray<AbstractControl>;
  let form: FormGroup<Controls>;

  const line = (sku: unknown, quantity: unknown): FormGroup<Controls> => values({ sku, quantity });

  beforeEach(() => {
    TestBed.configureTestingModule({});
    injector = TestBed.inject(Injector);
    lines = new FormArray<AbstractControl>([line('a', 1), line('b', 2), line('c', 3)]);
    form = group({
      country: new FormControl('CA'),
      quantity: new FormControl(100),
      lines,
    });
  });

  const bind = (schema: readonly FieldSchema[], onError: 'throw' | 'undefined' = 'throw') =>
    bindFieldProperties(schema, form, { injector, onError, styleProperties: ['color'] });

  const bindRows = (rows: readonly FieldSchema[]): FormBinding => bind([{ name: 'lines', rows }]);

  /** What one rule reads in each row. */
  const answers = (rule: string): string[] => texts(bindRows([{ name: 'x', text: rule }]));

  describe('what a name reads', () => {

    it.each<[string, string, string[]]>([
      ['the row\'s own', 'sku + quantity', ['a1', 'b2', 'c3']],
      ['the form\'s, where the row lacks it', 'sku + country', ['aCA', 'bCA', 'cCA']],
      ['$index', "'' + $index", ['0', '1', '2']],
      ['the form\'s past the row\'s', '$form.quantity + quantity', ['101', '102', '103']],
      ['the array', 'lines[$index].sku + lines.length', ['a3', 'b3', 'c3']],
      ['the row\'s state', "'' + quantity$valid + quantity$touched", Array(3).fill('truefalse')],
      ['the form\'s state', "'' + country$valid", Array(3).fill('true')],
      ['a state past the row\'s', "'' + $form.quantity$valid", Array(3).fill('true')],
      ['a name no level holds', "'' + nope + nope$touched", Array(3).fill('undefinedundefined')],
      ['a name of $form that only a row holds', "'' + $form.sku", Array(3).fill('undefined')],
      [
        '$index and $form of $form',
        "'' + $form.$index + $form.$form",
        Array(3).fill('undefinedundefined'),
      ],
      ['through this', 'this.sku + this.$index', ['a0', 'b1', 'c2']],
      [
        'in an arrow, past its parameter',
        "['z'].map(sku => sku + quantity).join()",
        ['z1', 'z2', 'z3'],
      ],
    ])('should be %s', (_label, rule, expected) => {
      expect(answers(rule)).toEqual(expected);
    });

    it('should be read by each property of a field of a row', () => {
      const binding = bindRows([{
        name: 'quantity',
        visible: 'quantity > 1',
        text: 'quantity + country',
        template: '{{ $index }}: {{ sku }} {{ $form.quantity }}{{#if quantity$touched}}!{{/if}}',
        class: '({ many: quantity > 2, first: $index === 0 })',
        style: "({ color: quantity > 2 ? 'red' : country })",
      }]);
      lines.at(2).get('quantity')?.markAsTouched();

      expect(rowsOf(binding).map(({ fields: { quantity } }) => [
        quantity.visible?.(),
        quantity.text?.(),
        quantity.template?.(),
        quantity.class?.(),
        quantity.style?.(),
      ])).toEqual([
        [false, '1CA', '0: a 100', ['first'], { color: 'CA' }],
        [true, '2CA', '1: b 100', [], { color: 'CA' }],
        [true, '3CA', '2: c 100!', ['many'], { color: 'red' }],
      ]);
    });

    it('should be a colon-joined name, and its state, under provideColonIdentifiers()', () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideColonIdentifiers()] });
      injector = TestBed.inject(Injector);
      form.addControl('Q1:1', new FormControl('form'));
      (lines.at(0) as FormGroup<Controls>).addControl('Q1:1', new FormControl('row'));

      expect(answers("Q1:1 + Q1:1$touched + $form['Q1:1']")).toEqual([
        'rowfalseform', 'formfalseform', 'formfalseform',
      ]);
    });

    it('should be read in a field of the rows that no control of a row has', () => {
      expect(answers('x')).toEqual(['', '', '']);
    });

    it('should call a control\'s value that is a signal, in a row and around it', () => {
      const ready = signal('r');
      form.addControl('ready', new FormControl(ready));
      (lines.at(1) as FormGroup<Controls>).addControl('ready', new FormControl(signal('own')));
      const binding = bindRows([{ name: 'x', text: 'ready' }]);
      expect(texts(binding)).toEqual(['r', 'own', 'r']);

      ready.set('R');
      expect(texts(binding)).toEqual(['R', 'own', 'R']);
    });

    it('should be refused a write at every level, and leave the form as it was', () => {
      const before = form.getRawValue();

      for (const rule of [
        'sku = 1', 'country = 1', '$index = 1', '$form = 1', '$form.country = 1',
        'lines[0].sku = 1', 'nope = 1',
      ]) {
        const binding = bind([{ name: 'lines', rows: [{ name: 'x', text: rule }] }], 'undefined');
        expect(textOf(rowsOf(binding)[0])).toThrow(SignalContextWriteError);
      }

      expect(form.getRawValue()).toEqual(before);
    });

    it('should leave $index absent, and the rows\' names out, in a rule beside the rows', () => {
      const binding = bind([
        {
          name: 'lines',
          text: "'' + $index + sku + lines.length",
          rows: [{ name: 'x', text: 'sku' }],
        },
      ]);

      expect(textOf(binding, 'lines')()).toEqual('undefinedundefined3');
      expect(texts(binding)).toEqual(['a', 'b', 'c']);
    });
  });

  /** R2: a level holds a name by its control, whatever the value. */
  describe('a name that a row holds empty', () => {

    const undefinedControl = (): FormControl => {
      const control = new FormControl<unknown>(null);
      control.setValue(undefined);
      return control;
    };

    it('should be the row\'s as undefined and as null, and the form\'s where there is none', () => {
      lines.clear();
      lines.push(group({ quantity: undefinedControl() }));
      lines.push(group({ quantity: new FormControl(null) }));
      lines.push(group({}));

      expect(answers("'' + quantity")).toEqual(['undefined', 'null', '100']);
    });

    it('should have the row\'s state then, and not the form\'s', () => {
      form.controls['quantity'].markAsTouched();
      lines.clear();
      lines.push(group({ quantity: undefinedControl() }));
      lines.push(group({}));

      expect(answers("'' + quantity$touched")).toEqual(['false', 'true']);
    });
  });

  /** R3: values from the row outward, then states, then `$index` and `$form`. */
  describe('which of two answers', () => {

    it('should be a row\'s key of the whole name before the row\'s state', () => {
      (lines.at(0) as FormGroup<Controls>).addControl('sku$touched', new FormControl('key'));

      expect(answers("'' + sku$touched")).toEqual(['key', 'false', 'false']);
    });

    it('should be the form\'s key of the whole name before the row\'s state', () => {
      form.addControl('sku$touched', new FormControl('key'));

      expect(answers("'' + sku$touched")).toEqual(['key', 'key', 'key']);
    });

    it('should be a key of the whole name while its value is undefined too', () => {
      const empty = new FormControl<unknown>(null);
      empty.setValue(undefined);
      form.addControl('sku$touched', empty);

      expect(answers("'' + sku$touched")).toEqual(Array(3).fill('undefined'));
    });

    it('should be the row\'s key before the form\'s', () => {
      form.addControl('sku$touched', new FormControl('form'));
      (lines.at(0) as FormGroup<Controls>).addControl('sku$touched', new FormControl('row'));

      expect(answers('sku$touched')).toEqual(['row', 'form', 'form']);
    });

    it('should be a control named $index or $form, a row\'s first, before the names\' own', () => {
      form.addControl('$index', new FormControl('fi'));
      form.addControl('$form', new FormControl('ff'));
      (lines.at(0) as FormGroup<Controls>).addControl('$index', new FormControl('ri'));
      (lines.at(0) as FormGroup<Controls>).addControl('$form', new FormControl('rf'));

      expect(answers('$index + $form')).toEqual(['rirf', 'fiff', 'fiff']);
    });
  });

  /** M8: the bindings through each change of the array. */
  describe('following the array', () => {

    let binding: FormBinding;

    beforeEach(() => {
      binding = bindRows([{ name: 'x', text: 'sku + quantity + $index' }]);
    });

    it('should bind each row, its group the array\'s control at that place', () => {
      expect(texts(binding)).toEqual(['a10', 'b21', 'c32']);
      expect(rowsOf(binding).map((row) => lines.controls.indexOf(row.group))).toEqual([0, 1, 2]);
    });

    it.each<[string, () => void, string[], (number | undefined)[]]>([
      [
        'a push',
        () => lines.push(line('d', 4)),
        ['a10', 'b21', 'c32', 'd43'],
        [0, 1, 2, undefined],
      ],
      [
        'an insert at the front',
        () => lines.insert(0, line('z', 0)),
        ['z00', 'a11', 'b22', 'c33'],
        [undefined, 0, 1, 2],
      ],
      ['a removal', () => lines.removeAt(0), ['b20', 'c31'], [1, 2]],
      [
        'a row replaced',
        () => lines.setControl(1, line('B', 9)),
        ['a10', 'B91', 'c32'],
        [0, undefined, 2],
      ],
      ['a clear', () => lines.clear(), [], []],
      [
        'a move, in one change',
        () => {
          const [first] = lines.controls;
          lines.removeAt(0, { emitEvent: false });
          lines.push(first);
        },
        ['b20', 'c31', 'a12'],
        [1, 2, 0],
      ],
      [
        'a row taken out and then put back, in two',
        () => {
          const [first] = lines.controls;
          lines.removeAt(0);
          lines.insert(0, first);
        },
        ['a10', 'b21', 'c32'],
        [undefined, 1, 2],
      ],
      [
        'another array with one of the rows',
        () => form.setControl('lines', new FormArray<AbstractControl>([line('n', 7), lines.at(1)])),
        ['n70', 'b21'],
        [undefined, 1],
      ],
      ['the array taken out', () => form.removeControl('lines'), [], []],
      [
        'the array taken out and put back',
        () => { form.removeControl('lines'); form.addControl('lines', lines); },
        ['a10', 'b21', 'c32'],
        [undefined, undefined, undefined],
      ],
    ])('should follow %s, and keep the binding of a row that stayed', (_, change, after, kept) => {
      const before = rowsOf(binding);

      change();

      expect(texts(binding)).toEqual(after);
      expect(rowsOf(binding).map((row) => before.indexOf(row)))
        .toEqual(kept.map((index) => index ?? -1));
    });

    it('should keep rows() the same array while no row comes, goes or moves', () => {
      const before = rowsOf(binding);

      lines.at(0).get('sku')?.setValue('A');
      lines.at(0).get('sku')?.markAsTouched();
      form.controls['country'].setValue('US');

      expect(rowsOf(binding) === before).toBe(true);
      expect(texts(binding)).toEqual(['A10', 'b21', 'c32']);
    });

    it('should tell a computed that reads rows(), which it may do first', () => {
      const late = bindRows([{ name: 'x', text: 'sku' }]);
      const all = computed(() => texts(late).join());
      expect(all()).toEqual('a,b,c');

      lines.push(line('d', 4));
      expect(all()).toEqual('a,b,c,d');

      lines.at(0).get('sku')?.setValue('A');
      expect(all()).toEqual('A,b,c,d');
    });

    it('should see a silent push at the form\'s next event, and not before (R11)', () => {
      lines.push(line('d', 4), { emitEvent: false });
      expect(rowsOf(binding).length).toEqual(3);

      form.controls['country'].markAsTouched();
      expect(texts(binding)).toEqual(['a10', 'b21', 'c32', 'd43']);
    });

    it('should see a silent change of a row\'s controls at the row\'s next event alone', () => {
      const late = bindRows([{ name: 'x', text: 'country' }]);
      const read = (): string => {
        const text = textOf(rowsOf(late)[0]);
        text.invalidate();
        return text();
      };
      const row = lines.at(0) as FormGroup<Controls>;

      row.addControl('country', new FormControl('row'), { emitEvent: false });
      form.controls['country'].setValue('US');
      expect(read()).toEqual('US');

      row.markAsTouched();
      expect(read()).toEqual('row');
    });

    it('should be as before the change for a subscriber that hears of it first', () => {
      const heard: string[] = [];
      const held: { binding?: FormBinding } = {};
      const say = (who: string) => (): void => {
        heard.push(`${who}: ${held.binding && texts(held.binding).join()}`);
      };
      form.events.subscribe(say('early'));
      const binding = bindRows([{ name: 'x', text: 'sku + $index + lines.length' }]);
      held.binding = binding;
      texts(binding);
      lines.valueChanges.subscribe(say('array'));
      form.valueChanges.subscribe(say('form'));

      lines.insert(0, line('z', 0));

      const before = 'a04,b14,c24';
      const after = 'z04,a14,b24,c34';
      expect(heard.find((one) => one.startsWith('early'))).toEqual(`early: ${before}`);
      expect(heard.find((one) => one.startsWith('array'))).toEqual(`array: ${before}`);
      expect(heard.find((one) => one.startsWith('form'))).toEqual(`form: ${after}`);
      expect(texts(binding).join()).toEqual(after);
    });

    it('should bind a row pushed in an effect, and leave the effect at one run (D15)', () => {
      const go = signal(false);
      let runs = 0;
      effect(() => {
        runs++;
        if (go()) {
          lines.push(line('d', 4));
        }
      }, { injector });
      TestBed.tick();
      go.set(true);
      TestBed.tick();

      expect(texts(binding)).toEqual(['a10', 'b21', 'c32', 'd43']);

      lines.at(3).get('sku')?.setValue('D');
      TestBed.tick();
      expect(texts(binding)).toEqual(['a10', 'b21', 'c32', 'D43']);
      expect(runs).toEqual(2);
    });

    it('should read a row that was taken out as a destroyed binding', () => {
      const full = bindRows([{
        name: 'x',
        visible: 'true',
        text: 'sku',
        template: '{{ sku }}',
        class: 'sku',
        style: "({ color: 'red' })",
      }]);
      const [{ fields: { x } }] = rowsOf(full);
      expect([x.visible?.(), x.text?.(), x.template?.(), x.class?.(), x.style?.()])
        .toEqual([true, 'a', 'a', ['a'], { color: 'red' }]);

      lines.removeAt(0);

      expect([x.visible?.(), x.text?.(), x.template?.(), x.class?.(), x.style?.()])
        .toEqual([false, '', '', [], {}]);
    });

    it('should bind no row for a name with no control, until an array comes', () => {
      const late = bind([{ name: 'later', rows: [{ name: 'x', text: 'sku + $index' }] }]);
      expect(rowsOf(late, 'later').length).toEqual(0);

      form.addControl('later', new FormArray([line('p', 1)]));
      expect(texts(late, 'later')).toEqual(['p0']);
    });

    it('should see a control added to a row after invalidate(), as in the form', () => {
      const late = bindRows([{ name: 'x', text: 'country' }]);
      expect(texts(late)).toEqual(['CA', 'CA', 'CA']);

      (lines.at(0) as FormGroup<Controls>).addControl('country', new FormControl('row'));
      textOf(rowsOf(late)[0]).invalidate();
      expect(texts(late)).toEqual(['row', 'CA', 'CA']);

      (lines.at(0) as FormGroup<Controls>).removeControl('country');
      textOf(rowsOf(late)[0]).invalidate();
      expect(texts(late)).toEqual(['CA', 'CA', 'CA']);
    });

    it('should bind two lists of rows apart, and a list with no fields', () => {
      form.addControl('notes', new FormArray([values({ sku: 'n' })]));
      const two = bind([
        { name: 'lines', rows: [] },
        { name: 'notes', rows: [{ name: 'x', text: 'sku + lines.length + $index' }] },
      ]);

      expect(texts(two, 'notes')).toEqual(['n30']);
      expect(rowsOf(two).length).toEqual(3);
      expect(Object.keys(rowsOf(two)[0])).toEqual(['fields', 'group']);
      expect(rowsOf(two)[0].fields).toEqual({});

      lines.removeAt(0);
      expect(texts(two, 'notes')).toEqual(['n20']);
      expect(rowsOf(two).length).toEqual(2);
    });

    it('should bind a later row by the schema as it was at the bind', () => {
      const field = { name: 'x', text: 'sku' };
      const rows = [field];
      const late = bindRows(rows);

      field.text = 'quantity';
      rows.push({ name: 'y', text: 'sku' });
      lines.push(line('d', 4));

      expect(texts(late)).toEqual(['a', 'b', 'c', 'd']);
      expect(Object.keys(rowsOf(late)[3].fields)).toEqual(['x']);
    });
  });

  /** D7, over orders that hold lines. */
  describe('rows in rows', () => {

    let orders: FormArray<AbstractControl>;
    let binding: FormBinding;

    const order = (customer: string, skus: string[]): FormGroup<Controls> => group({
      customer: new FormControl(customer),
      note: new FormControl('order'),
      lines: new FormArray<AbstractControl>(skus.map((sku) => values({ sku }))),
    });

    const inner = (at: number): FormArray<AbstractControl> =>
      orders.at(at).get('lines') as FormArray<AbstractControl>;

    const all = (): string[][] => rowsOf(binding, 'orders').map((row) => texts(row));

    beforeEach(() => {
      orders = new FormArray<AbstractControl>([order('P', ['a', 'b']), order('Q', ['c'])]);
      form = group({
        customer: new FormControl('form'),
        note: new FormControl('form'),
        title: new FormControl('T'),
        orders,
      });
      binding = bind([{
        name: 'orders',
        rows: [
          { name: 'x', text: 'customer + $index + lines.length' },
          {
            name: 'lines',
            rows: [{
              name: 'x',
              text: "sku + customer + title + $form.customer + $index + orders.length" +
                " + customer$valid",
            }],
          },
        ],
      }]);
    });

    it('should read the line, then its order, then the form, $index being the line\'s', () => {
      expect(texts(binding, 'orders')).toEqual(['P02', 'Q11']);
      expect(all()).toEqual([
        ['aPTform02true', 'bPTform12true'],
        ['cQTform02true'],
      ]);
    });

    it('should read the state of the order\'s control, and the key of a level before it', () => {
      const states = bind([{
        name: 'orders',
        rows: [{ name: 'lines', rows: [{ name: 'x', text: "'' + customer$touched" }] }],
      }]);
      const read = (): string[][] => rowsOf(states, 'orders').map((row) => texts(row));
      form.controls['customer'].markAsTouched();
      expect(read()).toEqual([['false', 'false'], ['false']]);

      orders.at(0).get('customer')?.markAsTouched();
      expect(read()).toEqual([['true', 'true'], ['false']]);

      (orders.at(1) as FormGroup<Controls>).addControl('customer$touched', new FormControl('key'));
      for (const row of rowsOf(states, 'orders')) {
        rowsOf(row).forEach((one) => textOf(one).invalidate());
      }
      expect(read()).toEqual([['true', 'true'], ['key']]);
    });

    it('should follow a push into an inner array, and keep every other binding', () => {
      const outer = rowsOf(binding, 'orders');
      const first = rowsOf(outer[0]);

      inner(0).push(values({ sku: 'n' }));

      expect(all()).toEqual([
        ['aPTform02true', 'bPTform12true', 'nPTform22true'],
        ['cQTform02true'],
      ]);
      expect(texts(binding, 'orders')).toEqual(['P03', 'Q11']);
      expect(rowsOf(binding, 'orders') === outer).toBe(true);
      expect(rowsOf(outer[0]).map((row) => first.indexOf(row))).toEqual([0, 1, -1]);
    });

    it('should see a silent push into an inner array at an event of its order alone', () => {
      inner(0).push(values({ sku: 'n' }), { emitEvent: false });
      form.controls['note'].setValue('changed');
      orders.at(1).markAsTouched();
      expect(rowsOf(rowsOf(binding, 'orders')[0]).length).toEqual(2);

      orders.at(0).markAsTouched();
      expect(rowsOf(rowsOf(binding, 'orders')[0]).length).toEqual(3);
    });

    it('should bind the inner rows anew when their order is taken out and put back', () => {
      const [line0] = rowsOf(rowsOf(binding, 'orders')[0]);
      const taken = orders.at(0);

      orders.removeAt(0);
      orders.insert(0, taken);

      const [again] = rowsOf(rowsOf(binding, 'orders')[0]);
      expect(again.group === line0.group).toBe(true);
      expect(again === line0).toBe(false);
      expect([textOf(line0)(), textOf(again)()]).toEqual(['', 'aPTform02true']);
    });

    it('should end the inner rows with an outer one, and leave no subscription', () => {
      const [gone] = rowsOf(binding, 'orders');
      const kept = rowsOf(rowsOf(binding, 'orders')[1])[0];
      const [line0] = rowsOf(gone);
      const taken = orders.at(0);
      all();

      orders.removeAt(0);

      expect(all()).toEqual([['cQTform01true']]);
      expect(rowsOf(rowsOf(binding, 'orders')[0])[0] === kept).toBe(true);
      expect(rowsOf(gone).length).toEqual(0);
      expect(textOf(line0)()).toEqual('');
      expect(allWatchers(taken)).toEqual(0);
    });

    it('should end every level on destroy()', () => {
      all();
      expect(allWatchers(form)).toBeGreaterThan(0);

      binding.destroy();

      expect(rowsOf(binding, 'orders').length).toEqual(0);
      expect(allWatchers(form)).toEqual(0);
    });
  });

  /** § 3.5, each cell, and R9. */
  describe('what it refuses', () => {

    const rows: readonly FieldSchema[] = [{ name: 'x', text: 'sku' }];
    const nested = (): FormGroup => group({ city: new FormControl('Rome') });

    const NOT_ROWS = "Control 'lines' is not a FormArray, and the schema gives it rows.";
    const notARow = (index: number): string =>
      `Row ${index} of 'lines' is not a FormGroup, and the schema gives 'lines' rows.`;
    const NESTED =
      "Control 'at' is not a FormControl or a FormArray. Nested groups are out of scope.";

    it.each<[string, () => void, string]>([
      [
        'a control that is not an array',
        () => form.setControl('lines', new FormControl(1)),
        NOT_ROWS,
      ],
      ['a row that is a control', () => lines.push(new FormControl(1)), notARow(3)],
      ['a row that is an array', () => lines.insert(1, new FormArray([])), notARow(1)],
      ['a nested group in a row', () => lines.push(group({ at: nested() })), NESTED],
      [
        'a control of a row named off Object.prototype',
        () => lines.push(values({ toString: 1 })),
        "Control 'toString' is a member of Object.prototype",
      ],
    ])('should throw at the bind for %s, and leave no subscription', (_label, change, message) => {
      change();

      expect(() => bindRows(rows)).toThrow(message);
      expect(allWatchers(form)).toEqual(0);
    });

    it('should throw at the bind for a wrong row in a row', () => {
      form = group({
        orders: new FormArray([group({ lines: new FormArray([new FormControl(1)]) })]),
      });

      expect(() => bind([{ name: 'orders', rows: [{ name: 'lines', rows }] }])).toThrow(notARow(0));
    });

    it('should ask nothing of the rows of an array that the schema gives no rows', () => {
      lines.push(new FormControl('bare'));
      lines.push(group({ at: nested(), toString: new FormControl(1) }));

      const binding = bind([{ name: 'x', text: 'lines.length + lines[3] + lines[4].at.city' }]);
      expect(textOf(binding)()).toEqual('5bareRome');
    });

    /** R9: with no row to run them, so a check made when a row is bound says nothing. */
    describe('in the fields of the rows, over an array with no row', () => {

      it.each<[string, unknown, string | RegExp]>([
        ['a rule that does not parse', [{ name: 'x', visible: 'sku ===' }], /Unexpected token/],
        [
          'a rule that names a prototype\'s member',
          [{ name: 'x', class: 'constructor' }],
          "identifier 'constructor' is a member of Object.prototype",
        ],
        [
          'a template that does not compile',
          [{ name: 'x', template: '{{#if sku}}' }],
          "Field 'x' in the rows of 'lines'",
        ],
        [
          'a name given twice',
          [{ name: 'x' }, { name: 'x' }],
          "Duplicate field name 'x' in the rows of 'lines'",
        ],
        [
          'rows that are not an array',
          { name: 'x' },
          "Field 'lines': rows must be an array of fields, not object.",
        ],
        ['rows that are null', null, "Field 'lines': rows must be an array of fields, not null."],
        [
          'a rule that is not a string',
          [{ name: 'x', text: 1 }],
          "Field 'x' in the rows of 'lines': text must be a string expression, not number.",
        ],
        [
          'a template that is not a string',
          [{ name: 'x', template: 1 }],
          "Field 'x' in the rows of 'lines': template must be a string, not number.",
        ],
        [
          'a field named off the prototype',
          [{ name: 'valueOf' }],
          "Field name 'valueOf' in the rows of 'lines' is a member of Object.prototype",
        ],
        [
          'the same, two levels in',
          [{ name: 'y', rows: [{ name: 'x' }, { name: 'x' }] }],
          "Duplicate field name 'x' in the rows of 'lines.y'",
        ],
      ])('should throw for %s', (_label, wrong, message) => {
        lines.clear();

        expect(() => bindRows(wrong as readonly FieldSchema[])).toThrow(message);

        form.removeControl('lines');
        expect(() => bindRows(wrong as readonly FieldSchema[])).toThrow(message);
      });
    });

    describe('in a later change', () => {

      let reported: string[];
      let previous: typeof config.onUnhandledError;

      beforeEach(() => {
        reported = [];
        previous = config.onUnhandledError;
        config.onUnhandledError = (error: Error) => { reported.push(error.message); };
      });

      // rxjs reports a subscriber's throw from a timer, so each read waits for one.
      const taken = async (): Promise<string[]> => {
        await new Promise((resolve) => setTimeout(resolve));
        return reported.splice(0);
      };

      afterEach(async () => {
        await taken();
        config.onUnhandledError = previous;
      });

      const other = (): void => form.controls['country'].markAsTouched();

      it('should report a row that is no group once, bind the others, and count it', async () => {
        const binding = bindRows([{ name: 'x', text: 'sku + $index' }]);
        const bad = new FormControl(1);

        lines.insert(1, bad);
        expect(await taken()).toEqual([notARow(1)]);
        expect(texts(binding)).toEqual(['a0', 'b2', 'c3']);

        other();
        lines.push(line('d', 4));
        expect(await taken()).toEqual([]);
        expect(texts(binding)).toEqual(['a0', 'b2', 'c3', 'd4']);

        lines.removeAt(1);
        expect(await taken()).toEqual([]);
        expect(texts(binding)).toEqual(['a0', 'b1', 'c2', 'd3']);

        lines.push(bad);
        expect(await taken()).toEqual([notARow(4)]);
      });

      it('should report a control that is not an array once, with no rows, and again', async () => {
        const binding = bindRows(rows);
        const one = new FormControl(1);

        form.setControl('lines', one);
        expect(await taken()).toEqual([NOT_ROWS]);
        expect(rowsOf(binding).length).toEqual(0);

        other();
        expect(await taken()).toEqual([]);

        form.setControl('lines', lines);
        expect(await taken()).toEqual([]);
        expect(texts(binding)).toEqual(['a', 'b', 'c']);

        form.setControl('lines', one);
        expect(await taken()).toEqual([NOT_ROWS]);

        form.removeControl('lines');
        form.addControl('lines', one);
        expect(await taken()).toEqual([NOT_ROWS]);
      });

      it('should report a nested group in the array\'s place by one message', async () => {
        const binding = bindRows(rows);

        form.setControl('lines', nested());

        expect(await taken()).toEqual([NESTED.replace('at', 'lines')]);
        expect(rowsOf(binding).length).toEqual(0);
      });

      it('should report what a later row holds wrong once, and bind the row', async () => {
        const binding = bindRows([{ name: 'x', text: "sku + at + toString$touched" }]);
        form.addControl('at', new FormControl('form'));

        lines.push(group({
          sku: new FormControl('d'),
          at: nested(),
          toString: new FormControl(1),
        }));
        const [message, ...others] = await taken();
        expect(others).toEqual([]);
        expect(message.split('\n')).toEqual([
          NESTED, expect.stringMatching(/^Control 'toString' is a member of Object\.prototype/),
        ]);
        expect(texts(binding)).toEqual([
          'aformundefined', 'bformundefined', 'cformundefined', 'dundefinedundefined',
        ]);

        other();
        lines.at(3).get('sku')?.setValue('D');
        expect(await taken()).toEqual([]);
        expect(texts(binding)[3]).toEqual('Dundefinedundefined');
      });

      it('should report a nested group added to a bound row once, and again after it', async () => {
        bindRows(rows);
        const row = lines.at(0) as FormGroup<Controls>;

        row.addControl('at', nested());
        expect(await taken()).toEqual([NESTED]);
        other();
        expect(await taken()).toEqual([]);

        row.removeControl('at');
        row.addControl('at', nested());
        expect(await taken()).toEqual([NESTED]);
      });

      it('should report a wrong row of a row that comes with it', async () => {
        form = group({ orders: new FormArray<AbstractControl>([]) });
        const binding = bind([{ name: 'orders', rows: [{ name: 'lines', rows }] }]);

        (form.controls['orders'] as FormArray).push(
          group({ lines: new FormArray<AbstractControl>([line('a', 1), new FormControl(1)]) })
        );

        expect(await taken()).toEqual([notARow(1)]);
        expect(texts(rowsOf(binding, 'orders')[0])).toEqual(['a']);
      });

      it('should report one change\'s refusals together, with the rest of it applied', async () => {
        const binding = bindRows([{ name: 'x', text: 'sku + region' }]);

        form.addControl('region', new FormControl('R'), { emitEvent: false });
        form.addControl('at', nested(), { emitEvent: false });
        lines.push(new FormControl(1), { emitEvent: false });
        lines.push(line('e', 5));

        expect(await taken()).toEqual([`${NESTED}\n${notARow(3)}`]);
        expect(texts(binding)).toEqual(['aR', 'bR', 'cR', 'eR']);
      });
    });
  });

  describe('its end', () => {

    it('should leave no subscription and no row after destroy(), called twice', () => {
      const binding = bindRows([{ name: 'x', text: 'sku + quantity$touched + $index' }]);
      const [row] = rowsOf(binding);
      texts(binding);
      expect(allWatchers(form)).toBeGreaterThan(0);

      binding.destroy();
      binding.destroy();

      expect(allWatchers(form)).toEqual(0);
      expect(rowsOf(binding).length).toEqual(0);
      expect(textOf(row)()).toEqual('');

      lines.push(line('d', 4));
      expect(rowsOf(binding).length).toEqual(0);
      expect(allWatchers(form)).toEqual(0);
    });

    it('should leave no subscription to a row that was taken out', () => {
      const binding = bindRows([{ name: 'x', text: 'sku + quantity$touched' }]);
      texts(binding);
      const gone = lines.at(0);
      const kept = allWatchers(lines.at(1));
      expect(allWatchers(gone)).toEqual(kept);

      lines.removeAt(0);

      expect(allWatchers(gone)).toEqual(0);
      expect(allWatchers(lines.at(0))).toEqual(kept);
    });

    it('should come with the end of the caller\'s injector', () => {
      const scope = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
      const binding = bindFieldProperties(
        [{ name: 'lines', rows: [{ name: 'x', text: 'sku' }] }], form, { injector: scope }
      );
      texts(binding);

      scope.destroy();

      expect(allWatchers(form)).toEqual(0);
      expect(rowsOf(binding).length).toEqual(0);
    });

    it('should end every mirror though destroy() is called in a computed, which throws', () => {
      const binding = bindRows([{ name: 'x', text: 'sku' }]);
      texts(binding);

      expect(computed(() => binding.destroy())).toThrow(/NG0600/);

      expect(allWatchers(form)).toEqual(0);
    });

    it('should still refuse a binding made in a computed', () => {
      expect(computed(() => bindRows([{ name: 'x', text: 'sku' }]))).toThrow(/NG0602/);
      expect(allWatchers(form)).toEqual(0);
    });
  });

  describe('how often the rules run', () => {

    let runs: string[];
    let binding: FormBinding;

    beforeEach(() => {
      runs = [];
      form.addControl('tick', new FormControl((name: string, value: unknown) => {
        runs.push(name);
        return value;
      }));
      binding = bindRows([
        { name: 'cell', text: "tick('cell' + sku, quantity)" },
        { name: 'place', text: "tick('place', $index)" },
        { name: 'state', text: "tick('state', quantity$touched)" },
        { name: 'form', text: "tick('form', country)" },
      ]);
      read();
      runs = [];
    });

    const read = (): void => {
      for (const { fields } of rowsOf(binding)) {
        for (const field of Object.values(fields)) {
          field.text?.();
        }
      }
    };

    it.each<[string, () => void, string[]]>([
      ['a cell written', () => lines.at(1).get('quantity')?.setValue(9), ['cellb']],
      ['a cell touched', () => lines.at(1).get('quantity')?.markAsTouched(), ['state']],
      ['a field no rule reads', () => form.controls['quantity'].setValue(1), []],
      [
        'a form\'s field that each row reads',
        () => form.controls['country'].setValue('US'),
        ['form', 'form', 'form'],
      ],
      [
        'an insert at the front',
        () => lines.insert(0, line('z', 0)),
        ['cellz', 'form', 'place', 'place', 'place', 'place', 'state'],
      ],
      ['a removal at the end', () => lines.removeAt(2), []],
    ])('should be as its names say, for %s', (_label, change, expected) => {
      change();
      read();
      read();

      expect(runs.sort()).toEqual(expected);
    });

    it('should be for a write in any row, for a rule that reads the array', () => {
      const all = bindRows([{ name: 'x', text: "tick('array', lines[$index].quantity)" }]);
      texts(all);
      runs = [];

      lines.at(1).get('quantity')?.setValue(9);
      texts(all);

      expect(runs).toEqual(['array', 'array', 'array']);
    });

    it('should hold one subscription a control, one a group, one for states read', () => {
      const plain = group({ lines: new FormArray([line('a', 1)]) });
      const two = bindFieldProperties(
        [{
          name: 'lines',
          rows: [{ name: 'x', text: 'sku' }, { name: 'y', text: 'quantity$dirty' }],
        }],
        plain,
        { injector }
      );
      // The form, the array, the row and its two controls.
      expect(allWatchers(plain)).toEqual(5);

      texts(two, 'lines', 'y');
      texts(two, 'lines', 'y');
      expect(allWatchers(plain)).toEqual(6);
    });
  });

  it('should follow a validator of a row', () => {
    const sku = lines.at(0).get('sku');
    sku?.setValidators(Validators.required);
    const binding = bindRows([{ name: 'x', visible: 'sku$invalid && sku$touched' }]);
    const shown = (): unknown[] => rowsOf(binding).map((row) => row.fields['x'].visible?.());
    expect(shown()).toEqual([false, false, false]);

    sku?.setValue('');
    sku?.markAsTouched();
    expect(shown()).toEqual([true, false, false]);
  });
});
