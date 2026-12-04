import { EvalContext, EvalScope, Registry, fromContext, type EvalOptions } from '@zvenigora/ng-eval-core';
import * as vm from 'vm';
import { compileTemplate } from './compile-template';
import { renderTemplate, type RenderTemplateOptions } from './render-template';
import type { CompileTemplateOptions, CompiledTemplate } from './template';

// The context `renderTemplate` takes (docs/eval-template/plan.md § 3.5 step 2,
// § 8 q1 and q6, Revisions 8 and 9): the shape, then `contextReadOnly` against a
// caller's own `EvalContext`, then the case mode, each with a message of its
// own (SR18), and each thrown whatever `onError` says. Every row goes through
// `renderTemplate`, where the caller stands (SR40).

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
  context: unknown,
  compile?: CompileTemplateOptions,
  options?: RenderTemplateOptions
): string => outcome(() => renderTemplate(tpl(text, compile), context as object, options));

const CI = { caseInsensitive: true } as const;
const OFF = { contextReadOnly: false } as const;

const SHAPES = ' A context is a plain object, a class instance, a Registry or an EvalContext.';
const SHAPE = (what: string) => `THREW TypeError: renderTemplate: the context is ${what}.${SHAPES}`;
const NO_PROTOTYPE = SHAPE('an object with no prototype, from which eval-core reads no key');
const OTHER_REALM = SHAPE('an object of another realm, from which eval-core reads no key');
const TAGGED = (tag: string) => SHAPE(`an object tagged ${tag}, not a plain object`);
const READ_ONLY =
  'THREW TypeError: renderTemplate: the template was compiled with contextReadOnly, and the context is an ' +
  'EvalContext, which the render reads through and cannot guard. Compile the template with ' +
  'contextReadOnly: false to render over an EvalContext.';
const MODE = (template: boolean, what: string) =>
  `THREW TypeError: renderTemplate: the template was compiled with caseInsensitive: ${template}, and the context is ${what}.`;
// What the check read, worded for the template's mode: a case-insensitive
// template refuses an `options.caseInsensitive` that is not `true`, and a
// case-sensitive one refuses one that is (Revision 9).
const READ = (template: boolean) => `options.caseInsensitive is ${template ? 'not true' : 'true'}`;
const REGISTRY_MODE = (template: boolean) => MODE(template, `a Registry whose ${READ(template)}`);
const CONTEXT_REGISTRY_MODE = (template: boolean) =>
  MODE(template, `an EvalContext whose store is a Registry whose ${READ(template)}`);
const CONTEXT_EXACT_STORE = MODE(true, 'an EvalContext whose store is not a Registry, which eval-core reads by exact key');
const CONTEXT_OWN_OPTIONS = (template: boolean) => MODE(template, `an EvalContext whose own ${READ(template)}`);
const CONTEXT_NOT_BOOLEAN = (template: boolean) =>
  MODE(
    template,
    'an EvalContext whose own options.caseInsensitive is set and is not a boolean, which a lookup may read in either mode'
  );

describe('renderTemplate: the context shapes it accepts', () => {
  class Holder {
    k = 'own';
  }

  it.each<[string, () => unknown]>([
    ['a plain object', () => ({ k: 'own' })],
    ['a frozen plain object', () => Object.freeze({ k: 'own' })],
    ['a class instance', () => new Holder()],
  ])('reads %s, under contextReadOnly', (_shape, make) => {
    expect(render('[{{ k }}]', make())).toBe('[own]');
    expect(render('[{{ k }}]', make(), CI)).toBe('[own]');
  });

  it('reads a Registry built in the template\'s mode, under contextReadOnly', () => {
    expect(render('[{{ k }}]', Registry.fromObject({ k: 'own' }))).toBe('[own]');
    expect(render('[{{ k }}]', Registry.fromObject({ k: 'own' }, CI), CI)).toBe('[own]');
  });

  it('reads an EvalContext, with contextReadOnly off', () => {
    expect(render('[{{ k }}]', new EvalContext({ k: 'own' }, {}), OFF)).toBe('[own]');
  });

  it('reads no context as an empty one: a name prints nothing', () => {
    expect(render('[{{ k }}]', undefined)).toBe('[]');
    expect(render('[{{ k }}]', undefined, CI)).toBe('[]');
  });
});

describe('renderTemplate: the context shapes it refuses (P-1)', () => {
  class Tagged {
    k = 'own';
    get [Symbol.toStringTag](): string {
      return 'Custom';
    }
  }

  it.each<[string, () => unknown, string]>([
    ['null', () => null, SHAPE('null')],
    ['a number', () => 1, SHAPE('a number')],
    ['a string', () => 'k', SHAPE('a string')],
    ['a boolean', () => true, SHAPE('a boolean')],
    ['a function', () => Object.assign(() => 1, { k: 'own' }), SHAPE('a function')],
    ['an array', () => Object.assign([1, 2], { k: 'own' }), SHAPE('an array')],
    ['a Map', () => new Map([['k', 'own']]), TAGGED('[object Map]')],
    ['a Set', () => new Set(['k']), TAGGED('[object Set]')],
    ['a Date', () => new Date(0), TAGGED('[object Date]')],
    ['a class with its own Symbol.toStringTag', () => new Tagged(), TAGGED('[object Custom]')],
    ['a null-prototype object', () => Object.assign(Object.create(null), { k: 'own' }), NO_PROTOTYPE],
    ['a plain object of another realm', () => vm.runInNewContext('({ k: "own" })'), OTHER_REALM],
  ])('throws for %s, in each case mode', (_shape, make, message) => {
    expect(render('[{{ k }}]', make())).toBe(message);
    expect(render('[{{ k }}]', make(), CI)).toBe(message);
    expect(render('[{{ k }}]', make(), OFF)).toBe(message);
  });

  it('throws for a refused shape whatever onError says, and before any macro runs', () => {
    const seen: unknown[] = [];
    let calls = 0;
    const template = tpl('{{ count() }}');
    for (const onError of ['undefined', (error: unknown) => seen.push(error)] as const) {
      expect(outcome(() => renderTemplate(template, null as unknown as object, { onError }))).toBe(SHAPE('null'));
      expect(outcome(() => renderTemplate(template, [() => ++calls], { onError }))).toBe(SHAPE('an array'));
    }
    expect(seen).toEqual([]);
    expect(calls).toBe(0);
  });
});

describe('renderTemplate: a caller\'s own EvalContext under contextReadOnly (§ 8 q1)', () => {
  it('throws before any macro runs, whatever onError says, with a message that names the option', () => {
    let calls = 0;
    const context = new EvalContext({ x: 1, count: () => ++calls }, {});
    const seen: unknown[] = [];
    const template = tpl('{{ count() }}{{ x = 5 }}');
    expect(outcome(() => renderTemplate(template, context))).toBe(READ_ONLY);
    expect(outcome(() => renderTemplate(template, context, { onError: 'throw' }))).toBe(READ_ONLY);
    expect(outcome(() => renderTemplate(template, context, { onError: (error) => seen.push(error) }))).toBe(READ_ONLY);
    expect(calls).toBe(0);
    expect(seen).toEqual([]);
    expect(context.original).toEqual({ x: 1, count: expect.any(Function) });
  });

  it('with contextReadOnly off, a write lands in a context built with no policy (contrast, SR40)', () => {
    const plain = { x: 1 };
    expect(render('{{ x = 5 }}', new EvalContext(plain, {}), OFF)).toBe('5');
    expect(plain.x).toBe(5);
    const store = Registry.fromObject({ x: 1 }, CI);
    expect(render('{{ X = 5 }}', new EvalContext(store, CI), { ...OFF, ...CI })).toBe('5');
    expect(store.get('x')).toBe(5);
  });

  it('refuses a mismatched EvalContext under contextReadOnly with the contextReadOnly message: the order', () => {
    const context = new EvalContext(Registry.fromObject({ count: 2 }, CI), CI);
    expect(render('{{ count }}', context)).toBe(READ_ONLY);
    expect(render('{{ count }}', context, OFF)).toBe(CONTEXT_REGISTRY_MODE(false));
  });
});

describe('renderTemplate: the context shapes against the case modes (T4d, § 8 q6)', () => {
  const data = () => ({ count: 2, user: { name: 'Ann' } });
  const SHAPES_T4D: Record<string, { make: () => unknown; off?: true }> = {
    'plain object': { make: data },
    'Object.create(null)': { make: () => Object.assign(Object.create(null), data()) },
    'class instance': {
      make: () =>
        new (class {
          count = 2;
          user = { name: 'Ann' };
        })(),
    },
    Registry: { make: () => Registry.fromObject(data()) },
    'Registry ci': { make: () => Registry.fromObject(data(), CI) },
    'EvalContext, no option': { make: () => new EvalContext(data(), {}), off: true },
    'EvalContext, ci both': { make: () => new EvalContext(fromContext(data(), CI), CI), off: true },
    undefined: { make: () => undefined },
  };

  // [shape, as written, by variant], per mode the template is compiled in.
  const EXPECTED: Record<'cs' | 'ci', [string, string, string][]> = {
    cs: [
      ['plain object', '2/Ann', '//'],
      ['Object.create(null)', NO_PROTOTYPE, NO_PROTOTYPE],
      ['class instance', '2/Ann', '//'],
      ['Registry', '2/Ann', '//'],
      ['Registry ci', REGISTRY_MODE(false), REGISTRY_MODE(false)],
      ['EvalContext, no option', '2/Ann', '//'],
      ['EvalContext, ci both', CONTEXT_REGISTRY_MODE(false), CONTEXT_REGISTRY_MODE(false)],
      ['undefined', '/', '//'],
    ],
    ci: [
      ['plain object', '2/Ann', '2/Ann/Ann'],
      ['Object.create(null)', NO_PROTOTYPE, NO_PROTOTYPE],
      ['class instance', '2/Ann', '2/Ann/Ann'],
      ['Registry', REGISTRY_MODE(true), REGISTRY_MODE(true)],
      ['Registry ci', '2/Ann', '2/Ann/Ann'],
      ['EvalContext, no option', CONTEXT_EXACT_STORE, CONTEXT_EXACT_STORE],
      ['EvalContext, ci both', '2/Ann', '2/Ann/Ann'],
      ['undefined', '/', '//'],
    ],
  };

  describe.each(['cs', 'ci'] as const)('compiled %s', (mode) => {
    it.each(EXPECTED[mode])('%s: as written %s, by variant %s', (shape, written, variant) => {
      const { make, off } = SHAPES_T4D[shape];
      const compile: CompileTemplateOptions = { ...(mode === 'ci' ? CI : {}), ...(off ? OFF : {}) };
      expect(render('{{count}}/{{user.name}}', make(), compile)).toBe(written);
      expect(render('{{COUNT}}/{{USER.NAME}}/{{user.NAME}}', make(), compile)).toBe(variant);
    });
  });

  it('copies a plain object on each render under caseInsensitive, so a key added between renders is read (A57)', () => {
    const template = tpl('[{{ COUNT }}]', CI);
    const context: Record<string, unknown> = {};
    expect(renderTemplate(template, context)).toBe('[]');
    context['count'] = 3;
    expect(renderTemplate(template, context)).toBe('[3]');
  });
});

describe('renderTemplate: the case check reads a store\'s mode as eval-core does (Revisions 8 and 9)', () => {
  // `isCaseInsensitiveStore` (eval-core's context.ts): a Registry whose
  // `options.caseInsensitive` is `true`. A Registry's `options` is public and
  // can disagree with how it resolves, which is fixed when it is built (the
  // pack m17-5a's shapes.log); these rows record what the render does then,
  // and the README's sentence on a Registry's mode says it.
  const reassigned = () => {
    const registry = Registry.fromObject({ count: 2 });
    registry.options = { caseInsensitive: true };
    return registry;
  };
  const mutated = () => {
    const options: Record<string, unknown> = { caseInsensitive: false };
    const registry = Registry.fromObject({ count: 2 }, options);
    options['caseInsensitive'] = true;
    return registry;
  };
  const yes = () => Registry.fromObject({ count: 2 }, { caseInsensitive: 'yes' });

  it.each<[string, string, string, () => Registry<string, unknown>]>([
    ['options reassigned to caseInsensitive: true after it was built', REGISTRY_MODE(false), '2/', reassigned],
    ['its caller\'s options object mutated after it was built', REGISTRY_MODE(false), '2/', mutated],
    ['caseInsensitive: \'yes\' given when it was built', '2/', REGISTRY_MODE(true), yes],
  ])(
    'a case-sensitive Registry with %s: compiled cs %s, compiled ci %s',
    (_what, cs, ci, make) => {
      expect(make().has('COUNT')).toBe(false);
      expect(render('{{count}}/{{COUNT}}', make())).toBe(cs);
      expect(render('{{count}}/{{COUNT}}', make(), CI)).toBe(ci);
    }
  );

  it('reads a Registry built case-insensitive whose options were then set to {} as case-sensitive: compiled cs, COUNT prints 2 (SR44)', () => {
    const cleared = (): Registry<string, unknown> => {
      const registry = Registry.fromObject<string, unknown>({ count: 2 }, CI);
      registry.options = {};
      return registry;
    };
    expect(cleared().has('COUNT')).toBe(true);
    expect(render('{{ count }}/{{ COUNT }}', cleared())).toBe('2/2');
    expect(render('{{ count }}/{{ COUNT }}', cleared(), CI)).toBe(REGISTRY_MODE(true));
  });

  it('throws for an EvalContext over a plain object under caseInsensitive, whatever its own options say', () => {
    expect(render('{{ a }}', new EvalContext({}, CI), { ...OFF, ...CI })).toBe(CONTEXT_EXACT_STORE);
    expect(render('{{ a }}', new EvalContext({ a: 1 }, {}), { ...OFF, ...CI })).toBe(CONTEXT_EXACT_STORE);
  });

  it('throws for an EvalContext over a case-insensitive Registry under a case-sensitive template, whatever its own options say', () => {
    const store = () => Registry.fromObject({ a: 1 }, CI);
    expect(render('{{ a }}', new EvalContext(store(), {}), OFF)).toBe(CONTEXT_REGISTRY_MODE(false));
    expect(render('{{ a }}', new EvalContext(store(), CI), OFF)).toBe(CONTEXT_REGISTRY_MODE(false));
  });
});

describe('renderTemplate: the case check reads an EvalContext\'s own options too (Revision 9, P-1)', () => {
  // An EvalContext agrees with the template twice: its store, as above, and its
  // own `options.caseInsensitive`, which its lookups receive. The store is read
  // first, so a context that disagrees both ways gets the store's message (the
  // rows above). Each refusal throws before any macro runs.
  const CI_OFF = { ...CI, ...OFF };

  it('throws for an EvalContext over {} built with caseInsensitive and a lookup that answers in any case: compiled cs by its options, compiled ci by its store', () => {
    const asked: unknown[] = [];
    const make = () => {
      const context = new EvalContext({}, CI);
      context.lookups.push((key) => {
        asked.push(key);
        return typeof key === 'string' && key.toLowerCase() === 'count' ? 2 : undefined;
      });
      return context;
    };
    // The setup: the lookup reads COUNT as count, the mode the check refuses.
    expect(make().get('COUNT')).toBe(2);
    asked.length = 0;
    expect(render('{{ count }}/{{ COUNT }}', make(), OFF)).toBe(CONTEXT_OWN_OPTIONS(false));
    expect(render('{{ count }}/{{ COUNT }}', make(), CI_OFF)).toBe(CONTEXT_EXACT_STORE);
    expect(asked).toEqual([]);
  });

  it('throws for an EvalContext over a case-insensitive Registry built with no option: compiled cs by its store, compiled ci by its options', () => {
    const make = () => new EvalContext(Registry.fromObject({ count: 2 }, CI), {});
    expect(make().get('COUNT')).toBe(2);
    expect(render('{{ count }}/{{ COUNT }}', make(), OFF)).toBe(CONTEXT_REGISTRY_MODE(false));
    expect(render('{{ count }}/{{ COUNT }}', make(), CI_OFF)).toBe(CONTEXT_OWN_OPTIONS(true));
  });

  it('throws for the options under each onError, and calls no function of the context', () => {
    let calls = 0;
    const seen: unknown[] = [];
    const template = tpl('{{ count() }}', OFF);
    const context = new EvalContext({ count: () => ++calls }, CI);
    for (const onError of ['undefined', 'throw', (error: unknown) => seen.push(error)] as const) {
      expect(outcome(() => renderTemplate(template, context, { onError }))).toBe(CONTEXT_OWN_OPTIONS(false));
    }
    expect(calls).toBe(0);
    expect(seen).toEqual([]);
  });

  it('reads an EvalContext over a case-insensitive Registry built with caseInsensitive, compiled ci (contrast)', () => {
    const context = new EvalContext(Registry.fromObject({ count: 2 }, CI), CI);
    expect(render('{{ count }}/{{ COUNT }}', context, CI_OFF)).toBe('2/2');
  });

  it('reads an EvalContext over a plain object built with no option, compiled cs: COUNT prints nothing (contrast)', () => {
    expect(render('{{ count }}/{{ COUNT }}', new EvalContext({ count: 2 }, {}), OFF)).toBe('2/');
  });

  it('does not read a lookup: one the caller added decides its own case, in either mode (contrast, SR44)', () => {
    const anyCase = new EvalContext({}, {});
    anyCase.lookups.push((key) => (typeof key === 'string' && key.toLowerCase() === 'count' ? 2 : undefined));
    expect(render('{{ count }}/{{ COUNT }}', anyCase, OFF)).toBe('2/2');
    const exactKey = new EvalContext(Registry.fromObject({}, CI), CI);
    exactKey.lookups.push((key) => (key === 'count' ? 2 : undefined));
    expect(render('{{ count }}/{{ COUNT }}', exactKey, CI_OFF)).toBe('2/');
  });

  it.each<[string, unknown]>([
    ["'yes'", 'yes'],
    ['1', 1],
    ['null', null],
  ])('throws for an EvalContext whose own caseInsensitive is %s, not a boolean, in either mode (P-1)', (_what, value) => {
    const options = { caseInsensitive: value };
    expect(render('{{ count }}/{{ COUNT }}', new EvalContext({ count: 2 }, options), OFF)).toBe(CONTEXT_NOT_BOOLEAN(false));
    expect(
      render('{{ count }}/{{ COUNT }}', new EvalContext(Registry.fromObject({ count: 2 }, CI), options), CI_OFF)
    ).toBe(CONTEXT_NOT_BOOLEAN(true));
  });

  it('does not read a prior scope or a scope pushed before the render: each decides its own case (contrast, SR44)', () => {
    const withPrior = new EvalContext({}, {});
    withPrior.priorScopes.push(
      new EvalScope(Registry.fromObject({ count: 2 }, CI), { global: true, caseInsensitive: true })
    );
    expect(render('{{ count }}/{{ COUNT }}', withPrior, OFF)).toBe('2/2');
    const withPushed = new EvalContext({}, {});
    withPushed.push(Registry.fromObject({ count: 2 }, CI));
    expect(render('{{ count }}/{{ COUNT }}', withPushed, OFF)).toBe('2/2');
    const ciPrior = new EvalContext(Registry.fromObject({}, CI), CI);
    ciPrior.priorScopes.push(new EvalScope({ count: 2 }, { global: true }));
    expect(render('{{ count }}/{{ COUNT }}', ciPrior, CI_OFF)).toBe('2/');
    const ciPushed = new EvalContext(Registry.fromObject({}, CI), CI);
    ciPushed.push({ count: 2 });
    expect(render('{{ count }}/{{ COUNT }}', ciPushed, CI_OFF)).toBe('2/');
  });

  it('reads an EvalContext built with undefined for its options as case-sensitive, and throws for it compiled ci', () => {
    const make = (store: object) => new EvalContext(store as Record<string, unknown>, undefined as unknown as EvalOptions);
    expect(render('{{ count }}/{{ COUNT }}', make({ count: 2 }), OFF)).toBe('2/');
    expect(render('{{ count }}/{{ COUNT }}', make(Registry.fromObject({ count: 2 }, CI)), CI_OFF)).toBe(
      CONTEXT_OWN_OPTIONS(true)
    );
  });
});
