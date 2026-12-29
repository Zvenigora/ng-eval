import { EvalContext, Registry, fromContext } from '@zvenigora/ng-eval-core';
import { compileTemplate } from './compile-template';
import { renderTemplate, type RenderTemplateOptions, type TemplateErrorPolicy } from './render-template';
import type { CompileTemplateOptions, CompiledTemplate } from './template';

// `renderTemplate` (docs/eval-template/plan.md § 3.5, Step 5, Revision 8): what
// a value prints, what a failure prints under each policy, what a macro can
// write under each value of `contextReadOnly`, the routes the write policy is
// not asked about, the unwind, a caller's context read through, escaping, and
// what `renderTemplate` throws for. The context's shapes and case modes are
// `template-context.spec.ts`', and the parse count has a file of its own.

const tpl = (text: string, options?: CompileTemplateOptions): CompiledTemplate => {
  const result = compileTemplate(text, options);
  if (!result.ok) {
    throw new Error(`does not compile: ${JSON.stringify(result.problems)}`);
  }
  return result.template;
};

/** What a render gives: the text, or the error's name and message. */
const outcome = (run: () => string): string => {
  try {
    return run();
  } catch (error) {
    return `THREW ${(error as Error).name}: ${(error as Error).message}`;
  }
};

const render = (
  text: string,
  context?: object,
  options?: RenderTemplateOptions,
  compile?: CompileTemplateOptions
): string => outcome(() => renderTemplate(tpl(text, compile), context, options));

/** The error a render throws, or a failure of the row when it throws none. */
const thrown = (run: () => unknown): unknown => {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error('nothing was thrown');
};

const CI = { caseInsensitive: true } as const;
const OFF = { contextReadOnly: false } as const;
const THROW = { onError: 'throw' } as const;
const MODES = [
  ['cs', {}],
  ['ci', CI],
] as const;

const FUNCTION_VALUE = (text: string, offset: number) =>
  `THREW TypeError: The macro "${text}" at offset ${offset} gives a function, which a template does not print: ` +
  'a call was probably meant.';
const PROMISE = (text: string, offset: number, role: string) =>
  `The macro "${text}" at offset ${offset} gives a Promise as ${role}, and an async render is not in 0.1.0.`;
const READ_ONLY_NAME = (key: string) =>
  `THREW Error: Cannot assign to '${key}': the template was compiled with contextReadOnly, and its context is read-only.`;
const READ_ONLY_MEMBER = (key: string) =>
  `THREW Error: Cannot assign to member '${key}': the template was compiled with contextReadOnly, and an ` +
  'expression writes only into objects it created.';
const READ_ONLY_METHOD = (method: string) =>
  `THREW Error: Cannot call ${method}: the template was compiled with contextReadOnly, and an expression writes ` +
  'only into objects it created.';

// ---------------------------------------------------------------------------
// T4a: what a value prints
// ---------------------------------------------------------------------------

describe('renderTemplate: what a value prints (T4a)', () => {
  const badError = new Error('toString threw');
  const values: Record<string, unknown> = {
    n: null,
    u: undefined,
    zero: 0,
    f: false,
    s: 'a<b & "c" \'d\'',
    o: { k: 1 },
    arr: [1, [2, 3]],
    d: new Date(0),
    sym: Symbol('s'),
    big: BigInt(10),
    nan: NaN,
    thenable: { then: () => undefined },
    markup: '<b>x</b>',
    tplText: '{{ secret }}',
    secret: 'S',
  };
  const date = String(new Date(0));

  it.each<[string, string, string]>([
    ['n', '[]', '[]'],
    ['u', '[]', '[]'],
    ['zero', '[0]', '[0]'],
    ['f', '[false]', '[false]'],
    ['s', '[a&lt;b &amp; &quot;c&quot; &#39;d&#39;]', '[a<b & "c" \'d\']'],
    ['o', '[[object Object]]', '[[object Object]]'],
    ['arr', '[1,2,3]', '[1,2,3]'],
    ['d', `[${date}]`, `[${date}]`],
    ['sym', '[Symbol(s)]', '[Symbol(s)]'],
    ['big', '[10]', '[10]'],
    ['nan', '[NaN]', '[NaN]'],
    ['thenable', '[[object Object]]', '[[object Object]]'],
    ['markup', '[&lt;b&gt;x&lt;/b&gt;]', '[<b>x</b>]'],
    ['tplText', '[{{ secret }}]', '[{{ secret }}]'],
    ['secret', '[S]', '[S]'],
    ['missing', '[]', '[]'],
  ])('%s prints %s under html, and %s under text and #raw', (key, html, plain) => {
    expect(render(`[{{${key}}}]`, values, THROW)).toBe(html);
    expect(render(`[{{${key}}}]`, values, THROW, { output: 'text' })).toBe(plain);
    expect(render(`[{{#raw ${key}}}]`, values, THROW)).toBe(plain);
  });

  it('a function as the value is a failure, with a message that names the macro, under html, text and #raw (§ 8 q4)', () => {
    const context = { fn: function host(a: unknown) { return a; } };
    expect(render('[{{fn}}]', context, THROW)).toBe(FUNCTION_VALUE('fn', 3));
    expect(render('[{{fn}}]', context, THROW, { output: 'text' })).toBe(FUNCTION_VALUE('fn', 3));
    expect(render('[{{#raw fn}}]', context, THROW)).toBe(FUNCTION_VALUE('fn', 8));
  });

  it('a Promise as the value is a failure, under html, text and #raw (reading 6)', () => {
    const context = { p: Promise.resolve(1) };
    expect(render('[{{p}}]', context, THROW)).toBe(`THREW TypeError: ${PROMISE('p', 3, 'a value')}`);
    expect(render('[{{p}}]', context, THROW, { output: 'text' })).toBe(`THREW TypeError: ${PROMISE('p', 3, 'a value')}`);
    expect(render('[{{#raw p}}]', context, THROW)).toBe(`THREW TypeError: ${PROMISE('p', 8, 'a value')}`);
  });

  it('a throw from String(value) leaves the render by identity, under html, text and #raw (SR41)', () => {
    const bad = { toString: (): string => { throw badError; } };
    expect(thrown(() => renderTemplate(tpl('[{{bad}}]'), { bad }, THROW))).toBe(badError);
    expect(thrown(() => renderTemplate(tpl('[{{bad}}]', { output: 'text' }), { bad }, THROW))).toBe(badError);
    expect(thrown(() => renderTemplate(tpl('[{{#raw bad}}]'), { bad }, THROW))).toBe(badError);
    const noPrototype = Object.create(null);
    expect(render('[{{np}}]', { np: noPrototype }, THROW)).toBe(
      'THREW TypeError: Cannot convert object to primitive value'
    );
  });

  it.each<[string, string]>([
    ['{{ fn }}', FUNCTION_VALUE('fn', 3)],
    ['{{ o.method }}', FUNCTION_VALUE('o.method', 3)],
    ['{{ flag ? fn : 0 }}', FUNCTION_VALUE('flag ? fn : 0', 3)],
    ['{{ () => 1 }}', FUNCTION_VALUE('() => 1', 3)],
  ])('the check is on the value: %s fails', (text, message) => {
    const context = { fn: (n: number) => n + 1, o: { method: () => 1 }, flag: true };
    expect(render(text, context, THROW)).toBe(message);
  });

  it('a function inside an expression works, and as a condition a function is truthy', () => {
    const context = { fn: (n: number) => n + 1 };
    expect(render('{{ fn(1) }}', context, THROW)).toBe('2');
    expect(render('{{#if fn}}yes{{/if}}', context, THROW)).toBe('yes');
  });

  it('inserts a value once: a value holding template text is not read again (finding 12, Q14)', () => {
    expect(render('{{tplText}} {{#raw tplText}}', values, THROW)).toBe('{{ secret }} {{ secret }}');
  });
});

// ---------------------------------------------------------------------------
// T4b: failures, onError and onErrorPrint
// ---------------------------------------------------------------------------

describe('renderTemplate: a failure under each policy (T4b, finding 13)', () => {
  const boomError = new Error('boom');
  const badError = new Error('toString threw');
  const p = Promise.resolve(1);
  const context = {
    boom: (): never => { throw boomError; },
    a: 1,
    p,
    bad: { toString: (): string => { throw badError; } },
    np: Object.create(null),
  };
  const NP = 'Cannot convert object to primitive value';

  /** What `'throw'` gives: the host's own error by identity, a `TypeError` with a message, or the output. */
  type OnThrow = { readonly identity: Error } | { readonly typeError: string } | { readonly output: string };
  // [template, 'undefined', onErrorPrint '<i>?</i>', a function policy with
  // onErrorPrint '!', the messages of the errors it saw, what 'throw' gives]
  type Row = [string, string, string, string, string[], OnThrow];
  const boomed = { identity: boomError };
  const rows: Row[] = [
    ['A{{boom()}}B', 'AB', 'A<i>?</i>B', 'A!B', ['boom'], boomed],
    ['A{{#raw boom()}}B', 'AB', 'A<i>?</i>B', 'A!B', ['boom'], boomed],
    ['A{{#if boom()}}yes{{#else}}no{{/if}}B', 'AB', 'A<i>?</i>B', 'A!B', ['boom'], boomed],
    ['A{{#if a == 2}}yes{{#elseif boom()}}mid{{#else}}no{{/if}}B', 'AB', 'A<i>?</i>B', 'A!B', ['boom'], boomed],
    ['A{{#if a == 1}}yes{{#elseif boom()}}mid{{/if}}B', 'AyesB', 'AyesB', 'AyesB', [], { output: 'AyesB' }],
    ['A{{#switch boom()}}{{#case 1}}one{{#default}}d{{/switch}}B', 'AB', 'A<i>?</i>B', 'A!B', ['boom'], boomed],
    ['A{{#switch a}}{{#case boom()}}x{{#case 1}}one{{/switch}}B', 'AB', 'A<i>?</i>B', 'A!B', ['boom'], boomed],
    ['A{{#switch a}}{{#case 1}}one{{#case boom()}}x{{/switch}}B', 'AoneB', 'AoneB', 'AoneB', [], { output: 'AoneB' }],
    ['A{{#switch a}}{{#case 2, boom()}}x{{#default}}d{{/switch}}B', 'AB', 'A<i>?</i>B', 'A!B', ['boom'], boomed],
    ['A{{#if a}}in {{boom()}} branch{{/if}}B', 'Ain  branchB', 'Ain <i>?</i> branchB', 'Ain ! branchB', ['boom'], boomed],
    ['A{{p}}B', 'AB', 'A<i>?</i>B', 'A!B', [PROMISE('p', 3, 'a value')], { typeError: PROMISE('p', 3, 'a value') }],
    [
      'A{{#if p}}yes{{#else}}no{{/if}}B',
      'AB',
      'A<i>?</i>B',
      'A!B',
      [PROMISE('p', 7, 'a condition')],
      { typeError: PROMISE('p', 7, 'a condition') },
    ],
    ['A{{bad}}B', 'AB', 'A<i>?</i>B', 'A!B', ['toString threw'], { identity: badError }],
    ['A{{np}}B', 'AB', 'A<i>?</i>B', 'A!B', [NP], { typeError: NP }],
  ];

  it.each(rows)('%s', (text, undefinedPolicy, printed, withFunction, saw, onThrow) => {
    const template = tpl(text);
    expect(renderTemplate(template, context)).toBe(undefinedPolicy);
    expect(renderTemplate(template, context, { onError: 'undefined' })).toBe(undefinedPolicy);
    expect(renderTemplate(template, context, { onErrorPrint: '<i>?</i>' })).toBe(printed);

    const seen: unknown[] = [];
    const policy: TemplateErrorPolicy = (error) => {
      seen.push(error);
      return 'RETURNED';
    };
    const output = renderTemplate(template, context, { onError: policy, onErrorPrint: '!' });
    expect(output).toBe(withFunction);
    expect(output).not.toContain('RETURNED');
    expect(seen.map((error) => (error as Error).message)).toEqual(saw);

    if ('identity' in onThrow) {
      // By identity: the walk passes the host's throw through unchanged (SR41),
      // and the function policy sees that same object.
      expect(thrown(() => renderTemplate(template, context, THROW))).toBe(onThrow.identity);
      expect(seen).toEqual([onThrow.identity]);
      expect(seen[0]).toBe(onThrow.identity);
    } else if ('typeError' in onThrow) {
      const error = thrown(() => renderTemplate(template, context, THROW));
      expect(error).toBeInstanceOf(TypeError);
      expect((error as Error).message).toBe(onThrow.typeError);
    } else {
      expect(renderTemplate(template, context, THROW)).toBe(onThrow.output);
    }
  });

  it('a function policy that throws stops the render with its own throw', () => {
    const own = new TypeError('policy threw');
    const policy = (): never => { throw own; };
    expect(thrown(() => renderTemplate(tpl('A{{boom()}}B'), context, { onError: policy }))).toBe(own);
  });

  it('an untaken branch is not evaluated: its call counter stays at 0', () => {
    let calls = 0;
    const counted = { a: 1, count: () => ++calls };
    expect(render('{{#if a == 1}}one{{#else}}{{count()}}{{/if}}', counted, THROW)).toBe('one');
    expect(render('{{#if a == 2}}{{count()}}{{#elseif a == 1}}one{{#elseif count()}}x{{/if}}', counted, THROW)).toBe('one');
    expect(render('{{#switch a}}{{#case 1}}one{{#case count()}}x{{#default}}{{count()}}{{/switch}}', counted, THROW)).toBe('one');
    expect(calls).toBe(0);
  });

  it('evaluates a #switch subject once, compares each #case value by ===, and prints nothing where no branch matches (Q13, Q18)', () => {
    let calls = 0;
    const counted = { a: 1, count: () => ++calls };
    expect(render("{{#switch count()}}{{#case 5}}x{{#case 6}}y{{#case 1}}one{{/switch}}", counted, THROW)).toBe('one');
    expect(calls).toBe(1);
    expect(render("[{{#switch a}}{{#case '1'}}x{{/switch}}]", counted, THROW)).toBe('[]');
    expect(render("[{{#switch a}}{{#case '1'}}x{{#default}}d{{/switch}}]", counted, THROW)).toBe('[d]');
    expect(render('[{{#if a == 2}}x{{#elseif 0}}y{{/if}}]', counted, THROW)).toBe('[]');
  });

  it('a Promise as a #switch subject and as a #case value is a failure (§ 8 q7)', () => {
    expect(render('A{{#switch p}}{{#case 1}}one{{#default}}d{{/switch}}B', context, { onErrorPrint: '?' })).toBe('A?B');
    expect(render('A{{#switch p}}{{#case 1}}one{{/switch}}B', context, THROW)).toBe(
      `THREW TypeError: ${PROMISE('p', 11, 'a #switch subject')}`
    );
    expect(render('A{{#switch a}}{{#case p}}x{{#default}}d{{/switch}}B', context, THROW)).toBe(
      `THREW TypeError: ${PROMISE('p', 22, 'a #case value')}`
    );
    expect(render('A{{#if a == 2}}x{{#elseif p}}y{{/if}}B', context, THROW)).toBe(
      `THREW TypeError: ${PROMISE('p', 26, 'a condition')}`
    );
  });

  it('prints onErrorPrint as written, not escaped, under html, text and #raw (§ 2, Q37)', () => {
    expect(render('{{missing()}}', {}, { onErrorPrint: '<i>&</i>' })).toBe('<i>&</i>');
    expect(render('{{missing()}}', {}, { onErrorPrint: '<i>&</i>' }, { output: 'text' })).toBe('<i>&</i>');
    expect(render('{{#raw missing()}}', {}, { onErrorPrint: '<i>&</i>' })).toBe('<i>&</i>');
  });
});

// ---------------------------------------------------------------------------
// T4c: what a macro can write (§ 8 q1)
// ---------------------------------------------------------------------------

describe('renderTemplate: what a macro can write, under each value of contextReadOnly (T4c)', () => {
  interface After {
    x?: unknown;
    o?: unknown;
    arr?: unknown;
    fresh?: unknown;
    X?: unknown;
    counter?: number;
  }
  const BASE: After = { x: 1, o: { k: 1 }, arr: [3, 1, 2], fresh: undefined, X: undefined, counter: 0 };
  /** A render's text and what changed on the caller's side. */
  type Expect = readonly [string, After?];
  interface WriteRow {
    readonly form: string;
    /** contextReadOnly on, the same over a plain object and a Registry. */
    readonly guard: { readonly cs: Expect; readonly ci: Expect };
    /** contextReadOnly off. */
    readonly object: { readonly cs: Expect; readonly ci: Expect };
    readonly registry: { readonly cs: Expect; readonly ci: Expect };
  }
  const same = (e: Expect) => ({ cs: e, ci: e });
  const unchanged = (out: string): Expect => [out];

  const ROWS: WriteRow[] = [
    {
      form: 'x = 5',
      guard: same(unchanged(READ_ONLY_NAME('x'))),
      object: { cs: ['5', { x: 5 }], ci: unchanged('5') },
      registry: same(['5', { x: 5 }]),
    },
    {
      form: 'o.k = 9',
      guard: same(unchanged(READ_ONLY_MEMBER('k'))),
      object: same(['9', { o: { k: 9 } }]),
      registry: same(['9', { o: { k: 9 } }]),
    },
    {
      form: 'o.k++',
      guard: same(unchanged(READ_ONLY_MEMBER('k'))),
      object: same(['1', { o: { k: 2 } }]),
      registry: same(['1', { o: { k: 2 } }]),
    },
    {
      form: 'arr.push(4)',
      guard: same(unchanged(READ_ONLY_METHOD('Array.prototype.push'))),
      object: same(['4', { arr: [3, 1, 2, 4] }]),
      registry: same(['4', { arr: [3, 1, 2, 4] }]),
    },
    {
      form: 'arr.sort()',
      guard: same(unchanged(READ_ONLY_METHOD('Array.prototype.sort'))),
      object: same(['1,2,3', { arr: [1, 2, 3] }]),
      registry: same(['1,2,3', { arr: [1, 2, 3] }]),
    },
    {
      form: 'delete o.k',
      guard: same(unchanged('')),
      object: same(unchanged('')),
      registry: same(unchanged('')),
    },
    {
      form: 'Object.assign(o, {k: 7})',
      guard: same(unchanged(READ_ONLY_METHOD('Object.assign'))),
      object: same(['[object Object]', { o: { k: 7 } }]),
      registry: same(['[object Object]', { o: { k: 7 } }]),
    },
    {
      form: '[...arr].reverse().join()',
      guard: same(unchanged('2,1,3')),
      object: same(unchanged('2,1,3')),
      registry: same(unchanged('2,1,3')),
    },
    {
      form: 'arr.slice().sort().join()',
      guard: same(unchanged(READ_ONLY_METHOD('Array.prototype.sort'))),
      object: same(unchanged('1,2,3')),
      registry: same(unchanged('1,2,3')),
    },
    {
      form: 'arr.toSorted().join()',
      guard: same(unchanged('1,2,3')),
      object: same(unchanged('1,2,3')),
      registry: same(unchanged('1,2,3')),
    },
    {
      form: '(y => y + 1)(x)',
      guard: same(unchanged('2')),
      object: same(unchanged('2')),
      registry: same(unchanged('2')),
    },
    {
      form: 'fresh = 1',
      guard: same(unchanged(READ_ONLY_NAME('fresh'))),
      object: { cs: ['1', { fresh: 1 }], ci: unchanged('1') },
      registry: same(['1', { fresh: 1 }]),
    },
    {
      form: 'bump()',
      guard: same(['1', { counter: 1 }]),
      object: same(['1', { counter: 1 }]),
      registry: same(['1', { counter: 1 }]),
    },
    {
      form: 'o["k"] = 3',
      guard: same(unchanged(READ_ONLY_MEMBER('k'))),
      object: same(['3', { o: { k: 3 } }]),
      registry: same(['3', { o: { k: 3 } }]),
    },
    {
      form: '({a: 1}).a = 2',
      guard: same(unchanged('2')),
      object: same(unchanged('2')),
      registry: same(unchanged('2')),
    },
    {
      form: 'X = 6',
      guard: { cs: unchanged(READ_ONLY_NAME('X')), ci: unchanged(READ_ONLY_NAME('x')) },
      object: { cs: ['6', { X: 6 }], ci: unchanged('6') },
      registry: { cs: ['6', { X: 6 }], ci: ['6', { x: 6 }] },
    },
    {
      form: 'O.K = 8',
      guard: { cs: unchanged(READ_ONLY_MEMBER('K')), ci: unchanged(READ_ONLY_MEMBER('k')) },
      object: {
        cs: unchanged('THREW Error: Cannot set property on non-object: undefined'),
        ci: ['8', { o: { k: 8 } }],
      },
      registry: {
        cs: unchanged('THREW Error: Cannot set property on non-object: undefined'),
        ci: ['8', { o: { k: 8 } }],
      },
    },
    // SR46: a refused write whose right side is a call shows the call ran.
    {
      form: 'x = bump() + 10',
      guard: same([READ_ONLY_NAME('x'), { counter: 1 }]),
      object: { cs: ['11', { x: 11, counter: 1 }], ci: ['11', { counter: 1 }] },
      registry: same(['11', { x: 11, counter: 1 }]),
    },
    {
      form: 'o.k = bump() + 10',
      guard: same([READ_ONLY_MEMBER('k'), { counter: 1 }]),
      object: same(['11', { o: { k: 11 }, counter: 1 }]),
      registry: same(['11', { o: { k: 11 }, counter: 1 }]),
    },
  ];

  const fixture = () => {
    const state = { counter: 0 };
    const data: Record<string, unknown> = { x: 1, o: { k: 1 }, arr: [3, 1, 2], Object, bump: () => ++state.counter };
    return { state, data };
  };

  const cases = ROWS.flatMap((row) =>
    MODES.flatMap(([mode]) =>
      (['object', 'registry'] as const).flatMap((store) =>
        ([true, false] as const).map((readOnly) => ({ row, mode, store, readOnly }))
      )
    )
  );

  it.each(cases)(
    '$row.form, $mode, over a $store, contextReadOnly $readOnly',
    ({ row, mode, store, readOnly }) => {
      const { state, data } = fixture();
      const compile: CompileTemplateOptions = { ...(mode === 'ci' ? CI : {}), contextReadOnly: readOnly };
      const registry = store === 'registry' ? Registry.fromObject(data, mode === 'ci' ? CI : {}) : undefined;
      const [out, changed] = readOnly ? row.guard[mode] : row[store][mode];
      expect(render(`{{ ${row.form} }}`, registry ?? data, THROW, compile)).toBe(out);
      // The caller's own object beside the result (SR19): for a Registry, what
      // it holds, read by the spelling it stored.
      const held = registry === undefined ? data : registry.toObject();
      expect({
        x: held['x'],
        o: held['o'],
        arr: held['arr'],
        fresh: held['fresh'],
        X: held['X'],
        counter: state.counter,
      }).toEqual({ ...BASE, ...changed });
    }
  );

  it('a refused write is a failure like any other: onErrorPrint under a containing policy, the error under a function', () => {
    const { data } = fixture();
    const seen: unknown[] = [];
    expect(render('A{{ x = 5 }}B', data, { onErrorPrint: '?' })).toBe('A?B');
    expect(render('A{{ o.k = 9 }}B', data, { onError: (error) => seen.push(error), onErrorPrint: '!' })).toBe('A!B');
    expect(seen.map((error) => (error as Error).message)).toEqual([READ_ONLY_MEMBER('k').slice('THREW Error: '.length)]);
    expect(data['x']).toBe(1);
    expect(data['o']).toEqual({ k: 1 });
  });

  it('a write to a blocklisted name fails with eval-core\'s own message under either value of contextReadOnly, and the caller\'s object is unchanged (A67)', () => {
    for (const contextReadOnly of [true, false]) {
      const o = { k: 1 };
      expect(render('{{ o.constructor = 1 }}', { o }, THROW, { contextReadOnly })).toBe(
        'THREW BlockedWriteError: Access to dangerous property "constructor" is blocked for security reasons'
      );
      expect(Object.keys(o)).toEqual(['k']);
      expect(o.constructor).toBe(Object);
    }
  });
});

// ---------------------------------------------------------------------------
// The routes the write policy is not asked about (§ 3.5, A64)
// ---------------------------------------------------------------------------

describe('renderTemplate: routes eval-core\'s write policy is not asked about, under contextReadOnly (A64)', () => {
  const hasGetOrInsert =
    typeof (Map.prototype as unknown as Record<string, unknown>)['getOrInsert'] === 'function';

  it(`Map#getOrInsert: where this Node has it, the render completes and the caller's map gains the key; where it has none (Node 24), it is absent (present here: ${hasGetOrInsert})`, () => {
    if (hasGetOrInsert) {
      for (const [, mode] of MODES) {
        const m = new Map<string, number>();
        expect(render("{{ m.getOrInsert('k', 1) }}", { m }, THROW, mode)).toBe('1');
        expect([...m]).toEqual([['k', 1]]);
      }
    } else {
      expect((Map.prototype as unknown as Record<string, unknown>)['getOrInsert']).toBeUndefined();
    }
  });

  describe.each(MODES)('%s', (_mode, compile) => {
    it("a global regex's lastIndex, moved by test", () => {
      const re = /a/g;
      expect(render("{{ re.test('a') }}", { re }, THROW, compile)).toBe('true');
      expect(re.lastIndex).toBe(1);
    });

    it("a DataView's setUint8", () => {
      const view = new DataView(new ArrayBuffer(1));
      expect(render('[{{ dv.setUint8(0, 7) }}]', { dv: view }, THROW, compile)).toBe('[]');
      expect(view.getUint8(0)).toBe(7);
    });

    it("an array iterator's next", () => {
      const iterator = [1, 2, 3][Symbol.iterator]();
      expect(render('{{ it.next().value }}', { it: iterator }, THROW, compile)).toBe('1');
      expect(iterator.next()).toEqual({ value: 2, done: false });
    });
  });
});

// ---------------------------------------------------------------------------
// T4e: the unwind (finding 15)
// ---------------------------------------------------------------------------

describe('renderTemplate: the unwind after each macro (T4e)', () => {
  it.each(MODES)('%s: a scope a host function strands is gone before the next macro, over one context rendered twice', (_mode, mode) => {
    const context = new EvalContext(
      fromContext(
        {
          a: 'ctx',
          strand(this: EvalContext) {
            this.push({ a: 'stranded' });
            return '';
          },
        },
        mode
      ),
      mode
    );
    const template = tpl('{{strand()}}{{a}}', { ...mode, ...OFF });
    expect(renderTemplate(template, context, THROW)).toBe('ctx');
    expect(context.scopes.length).toBe(0);
    expect(renderTemplate(template, context, THROW)).toBe('ctx');
    expect(context.scopes.length).toBe(0);
  });

  it.each(MODES)('%s: after throws inside arrow functions the scope stack is at its starting depth', (_mode, mode) => {
    const context = new EvalContext(
      fromContext({ a: 'ctx', f: () => { throw new Error('x'); } }, mode),
      mode
    );
    const template = tpl('{{ [1].map(i => f()) }}{{#if (y => f())(1)}}x{{/if}}{{a}}', { ...mode, ...OFF });
    expect(renderTemplate(template, context)).toBe('ctx');
    expect(context.scopes.length).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// T4g: a caller's EvalContext is read through (finding 16)
// ---------------------------------------------------------------------------

describe('renderTemplate: a caller\'s EvalContext is read through, not copied (T4g)', () => {
  // Revision 8: the case-insensitive row's context is over an empty
  // case-insensitive Registry. T4g built it over `{}`, which eval-core reads
  // by exact key, and which the case check refuses (template-context.spec.ts).
  const stores = [
    ['cs', {}, () => ({})],
    ['ci', CI, () => Registry.fromObject({}, CI)],
  ] as const;

  it.each(stores)('%s: asks the lookup for a, b and user, never for c, and reads a changed source on the next render', (_mode, mode, store) => {
    const asked: string[] = [];
    const source: Record<string, unknown> = { a: 1, b: 'B', c: 'C', user: { name: 'Ann' } };
    const context = new EvalContext(store(), mode);
    context.lookups.push((key) => {
      asked.push(String(key));
      return source[String(key)];
    });
    const template = tpl('{{#if a == 1}}{{b}} {{user.name}}{{#else}}{{c}}{{/if}}', { ...mode, ...OFF });
    expect(renderTemplate(template, context, THROW)).toBe('B Ann');
    expect([...new Set(asked)]).toEqual(['a', 'b', 'user']);
    source['b'] = 'B2';
    expect(renderTemplate(template, context, THROW)).toBe('B2 Ann');
    expect(asked).not.toContain('c');
  });
});

// ---------------------------------------------------------------------------
// T4f: escaping (finding 17)
// ---------------------------------------------------------------------------

describe('renderTemplate: escaping (T4f)', () => {
  const e = { v: `<img src=x onerror="a('b')"> & co`, url: 'javascript:alert(1)' };

  it('escapes the five characters in a value, which is then inert in a quoted attribute', () => {
    expect(render('<p title="{{v}}">{{v}}</p>', e)).toBe(
      '<p title="&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt; &amp; co">' +
        '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt; &amp; co</p>'
    );
  });

  it('escapes nothing under #raw, nor under output text', () => {
    expect(render('<p>{{#raw v}}</p>', e)).toBe(`<p><img src=x onerror="a('b')"> & co</p>`);
    expect(render('<p>{{v}}</p>', e, {}, { output: 'text' })).toBe(`<p><img src=x onerror="a('b')"> & co</p>`);
  });

  it('prints a javascript: URL as written: nothing in it needs escaping', () => {
    expect(render('<a href="{{url}}">x</a>', e)).toBe('<a href="javascript:alert(1)">x</a>');
  });

  it('prints the template text as written, and escapes a value only', () => {
    expect(render('<b>&amp;"\'</b>{{v}}', { v: '' })).toBe('<b>&amp;"\'</b>');
  });

  it('a member of an unknown name does not throw', () => {
    expect(render('[{{missing.x.y}}]', e, THROW)).toBe('[]');
  });

  it.each([
    ['&', '&amp;'],
    ['<', '&lt;'],
    ['>', '&gt;'],
    ['"', '&quot;'],
    ["'", '&#39;'],
  ])('escapes %s alone in a value under html, and not under text or #raw', (character, entity) => {
    expect(render('[{{ c }}]', { c: character })).toBe(`[${entity}]`);
    expect(render('[{{ c }}]', { c: character }, {}, { output: 'text' })).toBe(`[${character}]`);
    expect(render('[{{#raw c }}]', { c: character })).toBe(`[${character}]`);
  });
});

// ---------------------------------------------------------------------------
// What renderTemplate throws for (§ 3.5 step 1, Revision 8)
// ---------------------------------------------------------------------------

describe('renderTemplate: what it throws for, whatever onError says', () => {
  const template = tpl('{{ a }}');
  const OPTIONS_OBJECT = 'THREW TypeError: renderTemplate: the options are an object.';
  const UNKNOWN = (key: string) =>
    `THREW TypeError: renderTemplate: unknown option "${key}". The options are onError and onErrorPrint.`;
  const COMPILE_KEY = (key: string) =>
    `${UNKNOWN(key)} ${key} is a compileTemplate option, and the compiled template carries it.`;
  const ON_ERROR = "THREW TypeError: renderTemplate: the option onError is 'throw', 'undefined' or a function.";
  const ON_ERROR_PRINT = 'THREW TypeError: renderTemplate: the option onErrorPrint is a string.';
  const NOT_A_TEMPLATE =
    'THREW TypeError: renderTemplate: the first argument is not a template compileTemplate returned. Pass the ' +
    "result's template, once its ok is true.";
  const run = (first: unknown, context: unknown, options: unknown) =>
    outcome(() => renderTemplate(first as CompiledTemplate, context as object, options as RenderTemplateOptions));

  it.each<[string, unknown]>([
    ['undefined', undefined],
    ['null', null],
    ['an object', {}],
    ['a frozen empty object', Object.freeze({})],
    ['the CompileTemplateResult itself', compileTemplate('{{ a }}')],
    ['a string', '{{ a }}'],
  ])('throws for a first argument compileTemplate did not return: %s', (_what, first) => {
    expect(run(first, { a: 1 }, undefined)).toBe(NOT_A_TEMPLATE);
    expect(run(first, { a: 1 }, { onError: () => 'x' })).toBe(NOT_A_TEMPLATE);
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['an array', []],
    ['a Date', new Date(0)],
    ['a class instance', new (class { onError = 'throw'; })()],
    ['a string', 'throw'],
  ])('throws for options that are not a plain object: %s', (_what, options) => {
    expect(run(template, { a: 1 }, options)).toBe(OPTIONS_OBJECT);
  });

  it('reads options with no prototype, and options set to undefined as absent', () => {
    const noPrototype = Object.assign(Object.create(null), { onErrorPrint: '?' });
    expect(run(tpl('{{ boom() }}'), {}, noPrototype)).toBe('?');
    expect(run(template, { a: 1 }, { onError: undefined, onErrorPrint: undefined })).toBe('1');
    expect(run(template, { a: 1 }, {})).toBe('1');
  });

  it.each([
    'start',
    'end',
    'output',
    'nestedBlocks',
    'nestedValues',
    'colonIdentifiers',
    'caseInsensitive',
    'contextReadOnly',
    'stopOnErrorCount',
    'maxNestedLevel',
  ])('throws for the compile option %s, and says it is compileTemplate\'s', (key) => {
    expect(run(template, { a: 1 }, { [key]: undefined })).toBe(COMPILE_KEY(key));
  });

  it('throws for an unknown key, a symbol or a non-enumerable one included', () => {
    expect(run(template, { a: 1 }, { onerror: 'throw' })).toBe(UNKNOWN('onerror'));
    expect(run(template, { a: 1 }, { [Symbol('onError')]: 'throw' })).toBe(UNKNOWN('Symbol(onError)'));
    expect(run(template, { a: 1 }, Object.defineProperty({}, 'hidden', { value: 1, enumerable: false }))).toBe(
      UNKNOWN('hidden')
    );
  });

  it('reads a non-enumerable onError as compileTemplate reads a non-enumerable option of its own', () => {
    const options = Object.defineProperty({}, 'onError', { value: 'throw', enumerable: false });
    expect(run(tpl('{{ boom() }}'), { boom: () => { throw new Error('boom'); } }, options)).toBe('THREW Error: boom');
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['another string', 'ignore'],
    ['a number', 1],
    ['an object', {}],
  ])('throws for an onError that is none of the three forms: %s', (_what, onError) => {
    expect(run(template, { a: 1 }, { onError })).toBe(ON_ERROR);
  });

  it.each<[string, unknown]>([
    ['null', null],
    ['a number', 1],
    ['a String object', Object('?')],
  ])('throws for an onErrorPrint that is not a string: %s', (_what, onErrorPrint) => {
    expect(run(template, { a: 1 }, { onErrorPrint })).toBe(ON_ERROR_PRINT);
  });

  it("accepts each of onError's three forms and a string onErrorPrint", () => {
    const failing = tpl('[{{ boom() }}]');
    const context = { boom: () => { throw new Error('boom'); } };
    expect(run(failing, context, { onError: 'undefined', onErrorPrint: '' })).toBe('[]');
    expect(run(failing, context, { onError: 'throw' })).toBe('THREW Error: boom');
    expect(run(failing, context, { onError: () => undefined, onErrorPrint: '?' })).toBe('[?]');
  });

  it('checks the first argument, then the options, then the context, each whatever onError says and before any macro runs', () => {
    let calls = 0;
    const counted = tpl('{{ count() }}');
    const context = { count: () => ++calls };
    expect(run({}, null, { bogus: 1 })).toBe(NOT_A_TEMPLATE);
    expect(run(template, null, { bogus: 1, onError: 'throw' })).toBe(UNKNOWN('bogus'));
    expect(run(template, null, { onError: () => 'x' })).toBe(
      'THREW TypeError: renderTemplate: the context is null. A context is a plain object, a class instance, a ' +
        'Registry or an EvalContext.'
    );
    expect(run(counted, context, { onError: null })).toBe(ON_ERROR);
    expect(run(counted, context, { onErrorPrint: 1, onError: () => 'x' })).toBe(ON_ERROR_PRINT);
    expect(run(counted, context, { start: '[' })).toBe(COMPILE_KEY('start'));
    expect(calls).toBe(0);
    expect(run(counted, context, undefined)).toBe('1');
  });

  it('reads each option once', () => {
    let reads = 0;
    const options = {
      get onErrorPrint() {
        reads += 1;
        return '?';
      },
    };
    expect(run(tpl('{{ boom() }}{{ boom() }}'), {}, options)).toBe('??');
    expect(reads).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// What does not bound a render (A62)
// ---------------------------------------------------------------------------

describe('renderTemplate: what does not bound a render', () => {
  // The README's Limits say so (Phase 20 step 8). Eight more characters multiply the work by about
  // 256. The short text's time is the least of five, so a pause during one run does not count.
  it('takes time exponential in the length of a text that /^(a+)+$/ backtracks over: nothing bounds it (A62)', () => {
    const template = tpl('{{ (/^(a+)+$/).test(text) }}');
    const timeOf = (length: number): number => {
      const text = 'a'.repeat(length) + '!';
      const start = performance.now();
      const result = renderTemplate(template, { text }, THROW);
      const time = performance.now() - start;
      expect(result).toBe('false');
      return time;
    };
    const short = Math.min(...[1, 2, 3, 4, 5].map(() => timeOf(15)));
    expect(timeOf(23)).toBeGreaterThan(8 * short);
  });
});
