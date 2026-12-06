import * as fs from 'fs';
import * as path from 'path';
import { EvalContext, Registry } from '@zvenigora/ng-eval-core';
// Through `../public-api` rather than `@zvenigora/ng-eval-template`: the
// published specifier is what the README prints, and from inside this project
// it is an `@nx/enforce-module-boundaries` error (substitution 1 below).
import { compileTemplate, renderTemplate, type CompileTemplateOptions, type RenderTemplateOptions } from '../public-api';
import { compileTemplate as compileTemplateModule } from './compile-template';
import { renderTemplate as renderTemplateModule } from './render-template';

/** The ` ```ts ` fences in `modules/eval-template/README.md`. */
const README_TS_BLOCKS = 3;

/**
 * Executes the snippets in `modules/eval-template/README.md`, after
 * `modules/eval-rules/src/lib/readme-examples.spec.ts`, which is the pattern.
 *
 * **What it is not.** It reads the markdown only to count its fenced blocks, in
 * the last cases below. Nothing keeps a case and the block or sentence it
 * mirrors in step but a human. `src/public-api.spec.ts` is the other half: it
 * gates the names the README imports, the peers `## Install` quotes and the
 * codes `## Problem codes` lists, and this file gates whether what the README
 * prints runs.
 *
 * ## Coverage
 *
 * The README has `README_TS_BLOCKS` `ts` blocks and no other fence, and the
 * counting cases read the file (`docs/backlog.md` F13), so neither goes stale
 * silently. Executed here, in document order:
 *
 * 1. `## Quick start`, its one block: one case.
 * 2. `## Compilation — compileTemplate`, its one block, an import line only:
 *    one case. The line runs as this file's own import (substitution 1), and
 *    the case asserts that the name it imports is the package's function.
 * 3. `## Rendering — renderTemplate`, its one block, an import line only: one
 *    case, as for the second.
 *
 * `## Rendering — renderTemplate`'s list of what the render throws for has one
 * case here, for its last item: a throw from the caller's own code as the
 * options or the context are read, which leaves the render as it was thrown,
 * whatever `onError` says and before any macro runs, from a `Symbol.toStringTag`
 * getter, a proxy's trap, a `Registry`'s `options`, an `EvalContext`'s
 * `original`, and `onError` or `onErrorPrint`; a proxy's `ownKeys` trap only
 * under `caseInsensitive`.
 *
 * `## The template format` has no block. Its cases below witness each of its
 * sentences, an inline example among them: the text outside the macros and
 * the backslashes before a `start`; the delimiters an option sets; `#raw`; how
 * a tag is written, which tags take an expression and which do not; `#if`,
 * `#switch` and their branch order; what may stand between `#switch` and its
 * first branch; where an expression ends; and `nestedBlocks`, `maxNestedLevel`
 * and `nestedValues`.
 *
 * `## Limits` has no block either. Its cases witness the limits no other row
 * runs: what escaping leaves as written, in the template's text and in an
 * event handler, a style or a `<script>`, and what an `<iframe>`'s `srcdoc`
 * decodes; under `contextReadOnly`, the writes
 * refused over a class instance, the parameter and the array literal that are
 * not, and the host function and `Reflect.set` that write; with it off, where a
 * write over a class instance lands; a write through `this`, refused as a
 * member write under the option, and with it off written to the object, never
 * to an arrow function's parameter, or refused where the object's value is
 * `undefined`, a failure; an `await` expression and a key named
 * `await`; the block and line comments; what the `caseInsensitive` copy holds,
 * when it is made, and a getter that throws as it is made; and what a name the
 * context lacks prints, that a call of one fails, and that one `eval-core`
 * refuses fails. The witnesses of the other limits are named in the Phase 17
 * plan's step 6.
 *
 * `## Install`, `## Sibling packages`, `## Security` and `## Problem codes`
 * have no block and no case here: `src/public-api.spec.ts` reads `## Install`
 * and `## Problem codes`, and the witnesses of the others are named in the
 * Phase 17 plan's step 6 (`docs/eval-template/plan.md`).
 *
 * ## Substitutions, everything this file supplies that the README does not print
 *
 * 1. **The import specifier**, `../public-api` for the README's
 *    `@zvenigora/ng-eval-template`.
 * 2. **The printed values.** Quick start's comments print what each render
 *    returns; its case asserts each with `toBe`.
 * 3. **The contexts of the inline examples.** `## The template format` names a
 *    context where an example needs one (`{ s: '<i>' }`, `{ a: 1 }`); where it
 *    says "the value of `x`", the case supplies `{ x: 1 }`.
 * 4. **The two modules beside this file**, `./compile-template` and
 *    `./render-template`, imported only so that the import-block cases can
 *    assert that the barrel hands out the functions themselves.
 */

/** The compiled template, or a throw naming every problem. */
const compiled = (source: string, options?: CompileTemplateOptions) => {
  const result = compileTemplate(source, options);
  if (!result.ok) {
    throw new Error(result.problems.map((problem) => problem.message).join('\n'));
  }
  return result.template;
};

const render = (source: string, context?: Record<string, unknown>, options?: CompileTemplateOptions): string =>
  renderTemplate(compiled(source, options), context);

/** The codes of the problems `compileTemplate` returns, in order. */
const codes = (source: string, options?: CompileTemplateOptions): string[] =>
  compileTemplate(source, options).problems.map((problem) => problem.code);

describe('documented examples', () => {
  describe('Quick start', () => {
    it("prints Ann's unread count from the #if branch, and Bob's #else branch", () => {
      const compiled = compileTemplate(
        'Hello, {{ user.name }}! {{#if user.unread > 0 }}{{ user.unread }} new.{{#else}}Nothing new.{{/if}}'
      );
      if (!compiled.ok) {
        throw new Error(compiled.problems.map((problem) => problem.message).join('\n'));
      }

      expect(renderTemplate(compiled.template, { user: { name: 'Ann', unread: 3 } })).toBe('Hello, Ann! 3 new.');
      expect(renderTemplate(compiled.template, { user: { name: 'Bob', unread: 0 } })).toBe('Hello, Bob! Nothing new.');
    });
  });

  describe('The template format', () => {
    it('prints the text outside the macros as written under either output, an end among it', () => {
      expect(render('a }} <b>')).toBe('a }} <b>');
      expect(render('a }} <b>', {}, { output: 'text' })).toBe('a }} <b>');
      expect(render('a\\b {{ x }}', { x: 1 })).toBe('a\\b 1');
    });

    it('reads the backslashes before a start in pairs, and one left over makes the start text', () => {
      expect(render('\\{{ x }}', { x: 1 })).toBe('{{ x }}');
      expect(render('\\\\{{ x }}', { x: 1 })).toBe('\\1');
      expect(render('\\\\\\{{ x }}', { x: 1 })).toBe('\\{{ x }}');
    });

    it('uses the delimiters the options set, and reads a backslash before their start the same way', () => {
      const options = { start: '<%=', end: '%>' };
      expect(render('<%= x %> {{ x }}', { x: 1 }, options)).toBe('1 {{ x }}');
      expect(render('\\<%= x %>', { x: 1 }, options)).toBe('<%= x %>');
    });

    it("prints #raw's value unescaped under output: 'html', and a value macro's escaped", () => {
      expect(render('{{#raw s }}|{{ s }}', { s: '<i>' })).toBe('<i>|&lt;i&gt;');
    });

    it('reads a tag after whitespace, and its name only directly after the mark, in lowercase', () => {
      expect(render('{{ #if x }}Y{{ /if }}', { x: 1 })).toBe('Y');
      expect(codes('{{# if x }}Y{{/if}}')).toEqual(['unknown-tag', 'stray-tag']);
      expect(codes('{{#IF x }}Y{{/IF}}')).toEqual(['unknown-tag', 'unknown-tag']);
    });

    it('refuses an expression after #else, #default, /if and /switch, and reads whitespace before their end', () => {
      expect(codes('{{#if x }}{{#else z }}{{/if}}')).toEqual(['tag-text']);
      expect(codes('{{#switch x }}{{#case 1 }}{{#default z }}{{/switch}}')).toEqual(['tag-text']);
      expect(codes('{{#if x }}{{/if z }}{{/if}}')).toEqual(['tag-text']);
      expect(codes('{{#switch x }}{{#default}}{{/switch z }}{{/switch}}')).toEqual(['tag-text']);
      expect(render('{{#if x }}Y{{#else }}N{{/if }}', { x: 0 })).toBe('N');
      expect(render('{{#switch x }}{{#default }}D{{/switch }}', { x: 0 })).toBe('D');
    });

    it('refuses an empty expression in each tag that takes one', () => {
      expect(
        [
          '{{#raw }}',
          '{{#if }}{{/if}}',
          '{{#if x }}{{#elseif }}{{/if}}',
          '{{#switch }}{{#default}}{{/switch}}',
          '{{#switch x }}{{#case }}{{#default}}{{/switch}}',
        ].map((source) => codes(source))
      ).toEqual([['empty-expression'], ['empty-expression'], ['empty-expression'], ['empty-expression'], ['empty-expression']]);
    });

    it("prints the first truthy condition's branch, and evaluates no later condition", () => {
      const asked: number[] = [];
      const ask = (n: number): boolean => {
        asked.push(n);
        return true;
      };
      const source = '{{#if a }}A{{#elseif b }}B{{#elseif ask(1) }}C{{#else}}D{{/if}}';
      expect(render(source, { a: 0, b: 2, ask })).toBe('B');
      expect(asked).toEqual([]);
      expect(render(source, { a: 1, b: 2, ask })).toBe('A');
      expect(render(source, { a: 0, b: 0, ask })).toBe('C');
      expect(asked).toEqual([1]);
    });

    it("prints #else's branch when no condition is truthy, and nothing without an #else", () => {
      expect(render('{{#if a }}A{{#else}}D{{/if}}', { a: 0 })).toBe('D');
      expect(render('[{{#if a }}A{{#elseif b }}B{{/if}}]', { a: 0, b: 0 })).toBe('[]');
    });

    it('refuses a branch after #else', () => {
      expect(codes('{{#if x }}a{{#else}}b{{#elseif y }}c{{/if}}')).toEqual(['branch-order']);
      expect(codes('{{#if x }}a{{#else}}b{{#else}}c{{/if}}')).toEqual(['branch-order']);
    });

    it('evaluates the subject once and the #case values in order, and prints the first #case with a value === to the subject', () => {
      let subjects = 0;
      const asked: number[] = [];
      const context = {
        subject: (): number => {
          subjects++;
          return 3;
        },
        value: (n: number): number => {
          asked.push(n);
          return n;
        },
      };
      expect(
        render('{{#switch subject() }}{{#case value(1), value(2) }}A{{#case value(3) }}B{{#default}}C{{/switch}}', context)
      ).toBe('B');
      expect([subjects, asked]).toEqual([1, [1, 2, 3]]);

      const source = '{{#switch s }}{{#case 1, 2 }}A{{#case "2" }}B{{#default}}C{{/switch}}';
      expect(render(source, { s: 1 })).toBe('A');
      expect(render(source, { s: 2 })).toBe('A');
      expect(render(source, { s: '2' })).toBe('B');
      // `NaN` is read from the context: as a name the context lacks, it would read `undefined`.
      expect(render('{{#switch s }}{{#case n }}A{{#default}}C{{/switch}}', { s: Number.NaN, n: Number.NaN })).toBe('C');
    });

    it("prints #default's branch when no #case matches, and nothing without a #default", () => {
      expect(render('{{#switch s }}{{#case 1, 2 }}A{{#default}}C{{/switch}}', { s: 3 })).toBe('C');
      expect(render('[{{#switch s }}{{#case 1 }}A{{/switch}}]', { s: 3 })).toBe('[]');
    });

    it('refuses a #switch with no #case and no #default, and a branch after #default', () => {
      expect(codes('{{#switch s }}{{/switch}}')).toEqual(['empty-switch']);
      expect(codes('{{#switch s }}{{#default}}C{{#case 1 }}A{{/switch}}')).toEqual(['branch-order']);
      expect(codes('{{#switch s }}{{#default}}C{{#default}}D{{/switch}}')).toEqual(['branch-order']);
    });

    it('drops the whitespace between #switch and its first branch, and refuses text, a macro or a block there', () => {
      expect(render('[{{#switch s }}\n  {{#case 1 }}A{{/switch}}]', { s: 1 })).toBe('[A]');
      expect(codes('{{#switch s }} x {{#case 1 }}A{{/switch}}')).toEqual(['switch-text']);
      expect(codes('{{#switch s }}{{ s }}{{#case 1 }}A{{/switch}}')).toEqual(['switch-text']);
      expect(codes('{{#switch s }}{{#if s }}{{/if}}{{#case 1 }}A{{/switch}}')).toEqual(['switch-text']);
    });

    it('ends an expression at the first end before which its text is one whole expression, or the tag is a problem', () => {
      expect(render("{{ '}}' }}")).toBe('}}');
      expect(render('{{ `}}${a}` }}', { a: 1 })).toBe('}}1');
      expect(render('{{ {a: {b: 1}}.a.b }}')).toBe('1');
      expect(render('{{ a }}b }}', { a: 1 })).toBe('1b }}');
      expect(codes('{{ (a }}')).toEqual(['parse-error']);
    });

    it('refuses a block in a branch by default, in an #if and in a #switch', () => {
      expect(codes('{{#if a }}{{#if b }}B{{/if}}{{/if}}')).toEqual(['nested-block']);
      expect(codes('{{#switch a }}{{#case 1 }}{{#if b }}B{{/if}}{{/switch}}')).toEqual(['nested-block']);
    });

    it('allows a block in a branch with nestedBlocks, to maxNestedLevel levels', () => {
      const context = { a: 1, b: 1, c: 1 };
      expect(render('{{#if a }}{{#if b }}B{{/if}}{{/if}}', context, { nestedBlocks: true })).toBe('B');
      const three = '{{#if a }}{{#if b }}{{#if c }}C{{/if}}{{/if}}{{/if}}';
      expect(codes(three, { nestedBlocks: true })).toEqual(['nested-level']);
      expect(render(three, context, { nestedBlocks: true, maxNestedLevel: 3 })).toBe('C');
    });

    it('refuses a value macro in a branch with nestedValues off, #raw among them, and not one outside every block', () => {
      const options = { nestedValues: false };
      expect(codes('{{ x }}{{#if a }}{{ x }}{{#raw x }}{{/if}}', options)).toEqual(['nested-value', 'nested-value']);
      expect(codes('{{#switch a }}{{#case 1 }}{{ x }}{{/switch}}', options)).toEqual(['nested-value']);
      expect(render('{{ x }}{{#raw x }}', { x: 1 }, options)).toBe('11');
      expect(render('{{#if a }}t{{#if b }}u{{/if}}{{/if}}', { a: 1, b: 1 }, { ...options, nestedBlocks: true })).toBe('tu');
    });
  });

  describe('Compilation — compileTemplate', () => {
    it('runs its import block: compileTemplate is the function the package exports', () => {
      expect(compileTemplate).toBe(compileTemplateModule);
    });
  });

  describe('Rendering — renderTemplate', () => {
    it('runs its import block: compileTemplate and renderTemplate are the functions the package exports', () => {
      expect(renderTemplate).toBe(renderTemplateModule);
      expect(compileTemplate).toBe(compileTemplateModule);
    });

    it("throws a throw from the caller's own code as the options or the context are read, as it was thrown, whatever onError says and before any macro runs: a Symbol.toStringTag getter, a proxy's getPrototypeOf or get trap, a Registry's options, an EvalContext's original, onError and onErrorPrint; a proxy's ownKeys trap under caseInsensitive only", () => {
      const CI = { caseInsensitive: true } as const;
      const byCaller = new Error('the caller threw');
      const thrower = (): never => {
        throw byCaller;
      };
      const calls = { host: 0 };
      const host = (): number => ++calls.host;
      const seen: unknown[] = [];
      const policies: RenderTemplateOptions[] = [{}, { onError: 'throw' }, { onError: (error) => seen.push(error) }];
      const source = '{{ before() }}{{ a }}';
      /** What the render threw, or `undefined` when it returned. */
      const thrown = (context: object, compile: CompileTemplateOptions, options?: RenderTemplateOptions): unknown => {
        try {
          renderTemplate(compiled(source, compile), context, options);
        } catch (error) {
          return error;
        }
        return undefined;
      };
      class Tagged {
        a = 1;
        before = host;
        get [Symbol.toStringTag](): string {
          return thrower();
        }
      }
      class Stranded extends EvalContext {
        public override get original(): never {
          return thrower();
        }
      }
      // Each context, the case modes it runs in, and the compile options beyond the mode.
      const contexts: [string, readonly boolean[], (ci: boolean) => object, CompileTemplateOptions][] = [
        ['a class whose Symbol.toStringTag getter throws', [false, true], () => new Tagged(), {}],
        [
          'a plain object whose own Symbol.toStringTag getter throws',
          [false],
          () => ({
            a: 1,
            before: host,
            get [Symbol.toStringTag](): string {
              return thrower();
            },
          }),
          {},
        ],
        ['a proxy whose getPrototypeOf trap throws', [false], () => new Proxy({ a: 1, before: host }, { getPrototypeOf: thrower }), {}],
        ['a proxy whose get trap throws', [false], () => new Proxy({ a: 1, before: host }, { get: thrower }), {}],
        [
          'a Registry whose options getter throws',
          [false, true],
          (ci) => Object.defineProperty(Registry.fromObject({ a: 1, before: host }, ci ? CI : {}), 'options', { get: thrower }),
          {},
        ],
        [
          'an EvalContext whose original getter throws',
          [false, true],
          (ci) => new Stranded({ a: 1, before: host }, ci ? CI : {}),
          { contextReadOnly: false },
        ],
        ['a proxy whose ownKeys trap throws', [true], () => new Proxy({ a: 1, before: host }, { ownKeys: thrower }), {}],
      ];
      for (const [label, modes, make, extra] of contexts) {
        for (const ci of modes) {
          for (const policy of policies) {
            const value = thrown(make(ci), { ...(ci ? CI : {}), ...extra }, policy);
            expect([label, ci, value]).toEqual([label, ci, byCaller]);
            expect(value).toBe(byCaller);
          }
        }
      }
      const options: [string, RenderTemplateOptions][] = [
        [
          'an onError getter',
          {
            get onError(): 'throw' {
              return thrower();
            },
          },
        ],
        // Defined, not spread beside the policy: the spec's build turns a spread into Object.assign, which reads a getter.
        ...policies.map((policy, index): [string, RenderTemplateOptions] => [
          `an onErrorPrint getter beside policy ${index}`,
          Object.defineProperty({ ...policy }, 'onErrorPrint', { enumerable: true, get: thrower }),
        ]),
      ];
      for (const [label, option] of options) {
        for (const ci of [false, true]) {
          const value = thrown({ a: 1, before: host }, ci ? CI : {}, option);
          expect([label, ci, value]).toEqual([label, ci, byCaller]);
          expect(value).toBe(byCaller);
        }
      }
      expect(calls.host).toBe(0);
      expect(seen).toEqual([]);
      // The contrast: case-sensitively the context is not copied, so its keys are never listed.
      const own = { host: 0 };
      const keyless = new Proxy({ a: 1, before: (): number => ++own.host }, { ownKeys: thrower });
      expect(renderTemplate(compiled(source), keyless)).toBe('11');
      expect(own.host).toBe(1);
    });
  });

  describe('Limits', () => {
    const CI = { caseInsensitive: true } as const;
    const MODES = [{}, CI] as const;
    const OFF = { contextReadOnly: false } as const;
    const THROW = { onError: 'throw' } as const;

    /** What a render gives: the text, or `THREW` and the error's message. */
    const outcome = (
      source: string,
      context: object | undefined,
      compile?: CompileTemplateOptions,
      options?: RenderTemplateOptions
    ): string => {
      try {
        return renderTemplate(compiled(source, compile), context, options);
      } catch (error) {
        return `THREW ${(error as Error).message}`;
      }
    };

    /** The problems `compileTemplate` returns, each by code and offset. */
    const problems = (source: string, options?: CompileTemplateOptions): [string, number][] =>
      compileTemplate(source, options).problems.map((problem) => [problem.code, problem.offset]);

    const READ_ONLY_NAME = (key: string) =>
      `THREW Cannot assign to '${key}': the template was compiled with contextReadOnly, and its context is read-only.`;
    const READ_ONLY_MEMBER = (key: string) =>
      `THREW Cannot assign to member '${key}': the template was compiled with contextReadOnly, and an expression ` +
      'writes only into objects it created.';
    const READ_ONLY_METHOD = (method: string) =>
      `THREW Cannot call ${method}: the template was compiled with contextReadOnly, and an expression writes only ` +
      'into objects it created.';

    it("escapes a value only: the template's own <script> prints as written, a value in an event handler, a style or a <script> prints alert(1) as written, and in an unquoted attribute a value with a space adds an attribute", () => {
      expect(outcome('<script>{{ x }}</script>', { x: '<b>' })).toBe('<script>&lt;b&gt;</script>');
      for (const mode of MODES) {
        expect(outcome('<a onclick="{{ v }}">x</a>', { v: 'alert(1)' }, mode)).toBe('<a onclick="alert(1)">x</a>');
        expect(outcome('<p style="{{ v }}">', { v: 'alert(1)' }, mode)).toBe('<p style="alert(1)">');
        expect(outcome('<script>{{ v }}</script>', { v: 'alert(1)' }, mode)).toBe('<script>alert(1)</script>');
      }
      expect(outcome('<p title={{ v }}>', { v: 'x onmouseover=alert(1)' })).toBe('<p title=x onmouseover=alert(1)>');
    });

    it("escapes a value in an <iframe>'s srcdoc, whose page is read with its entities decoded, so an escaped <script> is a <script> again, in both modes", () => {
      for (const mode of MODES) {
        const out = outcome('<iframe srcdoc="{{ v }}"></iframe>', { v: '<script>alert(1)</script>' }, mode, THROW);
        expect(out).toBe('<iframe srcdoc="&lt;script&gt;alert(1)&lt;/script&gt;"></iframe>');
        const frame = new DOMParser().parseFromString(out, 'text/html').querySelector('iframe');
        expect(frame?.getAttribute('srcdoc')).toBe('<script>alert(1)</script>');
      }
    });

    it('under contextReadOnly refuses a write to a name or a member, and a call of a built-in in the table, over a class instance in both modes, and the instance is unchanged', () => {
      class Holder {
        x = 1;
        o = { k: 0 };
        arr = [3, 1, 2];
      }
      const rows: [string, string][] = [
        ['x = 5', READ_ONLY_NAME('x')],
        ['x++', READ_ONLY_NAME('x')],
        ['o.k = 1', READ_ONLY_MEMBER('k')],
        ['o.k++', READ_ONLY_MEMBER('k')],
        ['arr.push(1)', READ_ONLY_METHOD('Array.prototype.push')],
        ['arr.slice().sort()', READ_ONLY_METHOD('Array.prototype.sort')],
      ];
      for (const mode of MODES) {
        for (const [form, message] of rows) {
          const holder = new Holder();
          expect([form, outcome(`{{ ${form} }}`, holder, mode, THROW)]).toEqual([form, message]);
          expect({ x: holder.x, o: holder.o, arr: holder.arr }).toEqual({ x: 1, o: { k: 0 }, arr: [3, 1, 2] });
        }
      }
    });

    it("under contextReadOnly prints a write to an arrow function's parameter, and sorts an array literal, over a plain object, a class instance and a Registry in both modes", () => {
      for (const mode of MODES) {
        const contexts = [() => ({ x: 1 }), () => new (class { x = 1; })(), () => Registry.fromObject({ x: 1 }, mode)];
        for (const make of contexts) {
          expect(outcome('{{ ((y) => y = 5)(1) }}', make(), mode, THROW)).toBe('5');
          expect(outcome('{{ [3, 1, 2].sort() }}', make(), mode, THROW)).toBe('1,2,3');
        }
      }
    });

    it("under contextReadOnly a host function that writes what it is handed, and Reflect.set given as R, change the caller's object, in both modes", () => {
      for (const mode of MODES) {
        const withSetK = { o: { k: 0 }, setK: (target: { k: number }) => (target.k = 9) };
        expect(outcome('{{ setK(o) }}', withSetK, mode, THROW)).toBe('9');
        expect(withSetK.o.k).toBe(9);
        const withReflect = { o: { k: 0 }, R: Reflect };
        expect(outcome("{{ R.set(o, 'k', 9) }}", withReflect, mode, THROW)).toBe('true');
        expect(withReflect.o.k).toBe(9);
      }
    });

    it('with contextReadOnly off, a name write lands on a class instance case-sensitively and on the copy under caseInsensitive, and a member write on its nested object in both', () => {
      class Holder {
        x = 1;
        o = { k: 0 };
      }
      const sensitive = new Holder();
      expect(outcome('{{ x = 5 }}', sensitive, OFF, THROW)).toBe('5');
      expect(sensitive.x).toBe(5);
      const insensitive = new Holder();
      expect(outcome('{{ x = 5 }}', insensitive, { ...CI, ...OFF }, THROW)).toBe('5');
      expect(insensitive.x).toBe(1);
      for (const mode of MODES) {
        const holder = new Holder();
        expect(outcome('{{ o.k = 1 }}', holder, { ...mode, ...OFF }, THROW)).toBe('1');
        expect(holder.o.k).toBe(1);
      }
    });

    it("a write through this: refused as a member write under contextReadOnly; with it off written to the object, never to an arrow function's parameter, or refused where the object's value is undefined, over a plain object, a class instance and a Registry in both modes", () => {
      class Holder {
        x = 1;
      }
      const BLOCKED = 'THREW Write to the evaluation context is blocked for security reasons';
      const shapes = (mode: (typeof MODES)[number]): [string, () => object][] => [
        ['plain object', () => ({ x: 1 })],
        ['class instance', () => new Holder()],
        ['Registry', () => Registry.fromObject({ x: 1 }, mode)],
      ];
      /** The caller's value for `key`: a `Registry`'s by `get`, an object's by its property. */
      const held = (context: object, key: string): unknown =>
        context instanceof Registry ? context.get(key) : (context as Record<string, unknown>)[key];
      /** Whether the caller's store holds `key` at all. */
      const holds = (context: object, key: string): boolean =>
        context instanceof Registry ? context.has(key) : key in context;

      // Every row on a context of its own, each arm measured before any is
      // asserted, so that a probe's red is read row by row in each arm's diff.
      const a: unknown[][] = [];
      const b: unknown[][] = [];
      const c: unknown[][] = [];
      const d: unknown[][] = [];
      const expectedA: unknown[][] = [];
      const expectedB: unknown[][] = [];
      const expectedC: unknown[][] = [];
      const expectedD: unknown[][] = [];
      for (const mode of MODES) {
        const m = mode === CI ? 'ci' : 'cs';
        const off = { ...mode, ...OFF };
        for (const [shape, make] of shapes(mode)) {
          // (a) The option on: a member write, refused, the caller's `x`
          // unchanged, inside an arrow function whose parameter is `x` too.
          const on = make();
          a.push([m, shape, 'this.x = 5', outcome('{{ this.x = 5 }}', on, mode, THROW), held(on, 'x')]);
          expectedA.push([m, shape, 'this.x = 5', READ_ONLY_MEMBER('x'), 1]);
          const onArrow = make();
          a.push([m, shape, 'arrow', outcome('{{ ((x) => this.x = 5)(1) }}', onArrow, mode, THROW), held(onArrow, 'x')]);
          expectedA.push([m, shape, 'arrow', READ_ONLY_MEMBER('x'), 1]);

          // (b) The option off: written to the object, the caller's object
          // case-sensitively, and under caseInsensitive the copy of a plain
          // object or a class instance, and a Registry itself.
          const written = make();
          b.push([m, shape, outcome('{{ this.x = 5 }}|{{ x }}', written, off, THROW), held(written, 'x')]);
          expectedB.push([m, shape, '5|5', m === 'ci' && shape !== 'Registry' ? 1 : 5]);

          // (c) The option off: a name no receiver holds is refused, and
          // nothing is written; a name write writes it; the refusal is a failure.
          const refused = make();
          c.push([m, shape, 'this.y = 1', outcome('{{ this.y = 1 }}', refused, off, THROW), held(refused, 'x'), holds(refused, 'y')]);
          expectedC.push([m, shape, 'this.y = 1', BLOCKED, 1, false]);
          c.push([m, shape, 'y = 1', outcome('{{ y = 1 }}|{{ y }}', make(), off, THROW)]);
          expectedC.push([m, shape, 'y = 1', '1|1']);
          c.push([m, shape, 'onErrorPrint', outcome('[{{ this.y = 1 }}]', make(), off, { onErrorPrint: '?' })]);
          expectedC.push([m, shape, 'onErrorPrint', '[?]']);

          // (d) The option off, inside an arrow function whose parameter
          // shares the name: a write through `this` goes to the object, as in
          // (b), never to the parameter, which a name write there writes; and
          // it is refused by the object's value, not by the parameter's.
          const arrow = make();
          d.push([m, shape, '((x) => this.x = 5)(1)', outcome('{{ ((x) => this.x = 5)(1) }}|{{ x }}', arrow, off, THROW), held(arrow, 'x')]);
          expectedD.push([m, shape, '((x) => this.x = 5)(1)', '5|5', m === 'ci' && shape !== 'Registry' ? 1 : 5]);
          const parameter = make();
          d.push([m, shape, '((x) => x = 5)(1)', outcome('{{ ((x) => x = 5)(1) }}|{{ x }}', parameter, off, THROW), held(parameter, 'x')]);
          expectedD.push([m, shape, '((x) => x = 5)(1)', '5|1', 1]);
          const unbound = make();
          d.push([m, shape, '((x) => this.x = 5)(undefined)', outcome('{{ ((x) => this.x = 5)(undefined) }}|{{ x }}', unbound, off, THROW), held(unbound, 'x')]);
          expectedD.push([m, shape, '((x) => this.x = 5)(undefined)', '5|5', m === 'ci' && shape !== 'Registry' ? 1 : 5]);
          const zero = make();
          d.push([m, shape, '((y) => this.y = 1)(0)', outcome('{{ ((y) => this.y = 1)(0) }}', zero, off, THROW), held(zero, 'x'), holds(zero, 'y')]);
          expectedD.push([m, shape, '((y) => this.y = 1)(0)', BLOCKED, 1, false]);
        }

        if (mode === CI) {
          const variant = { x: 1 };
          b.push([m, 'plain object', 'this.X', outcome('{{ this.X = 7 }}|{{ x }}', variant, off, THROW), variant.x]);
          expectedB.push([m, 'plain object', 'this.X', '7|7', 1]);
        } else {
          const variant: Record<string, unknown> = { x: 1 };
          c.push([m, 'plain object', 'this.X = 7', outcome('{{ this.X = 7 }}', variant, off, THROW), variant['x'], 'X' in variant]);
          expectedC.push([m, 'plain object', 'this.X = 7', BLOCKED, 1, false]);

          // Refusals the object's value does not decide (review 2): a name
          // eval-core blocks, though the object's value there is a function,
          // and a getter with no setter, though its value is 1.
          const blocked: [string, object][] = [['plain object', { x: 1 }], ['class instance', new Holder()]];
          for (const [shape, context] of blocked) {
            c.push([m, shape, 'this.toString = 5', outcome('{{ this.toString = 5 }}', context, off, THROW), held(context, 'x')]);
            expectedC.push([m, shape, 'this.toString = 5', 'THREW Access to dangerous property "toString" is blocked for security reasons', 1]);
          }
          class GetterOnly {
            x = 1;
            get g(): number {
              return 1;
            }
          }
          const getterOnly = new GetterOnly();
          const SETTER = 'THREW Failed to set property "g"';
          const refusal = outcome('{{ this.g = 5 }}', getterOnly, off, THROW);
          c.push([m, 'getter only', 'this.g = 5', refusal.slice(0, SETTER.length), getterOnly.x, getterOnly.g]);
          expectedC.push([m, 'getter only', 'this.g = 5', SETTER, 1, 1]);
        }
        const unset: Record<string, unknown> = { x: 1, u: undefined };
        c.push([m, 'plain object', 'this.u = 3', outcome('{{ this.u = 3 }}', unset, off, THROW), unset['u']]);
        expectedC.push([m, 'plain object', 'this.u = 3', BLOCKED, undefined]);
      }

      expect(a).toEqual(expectedA);
      expect(b).toEqual(expectedB);
      expect(c).toEqual(expectedC);
      expect(d).toEqual(expectedD);
    });

    it('gives async-expression for an await expression and a parse-error for a key named await read by its name, and reads it by this.await and as a member, in both parser modes and over each shape in both case modes', () => {
      for (const colonIdentifiers of [false, true]) {
        expect(problems('{{ await a }}', { colonIdentifiers })).toEqual([['async-expression', 3]]);
        expect(problems('{{ await }}', { colonIdentifiers })).toEqual([['parse-error', 9]]);
        for (const mode of MODES) {
          const options = { ...mode, colonIdentifiers };
          const contexts: [object, CompileTemplateOptions][] = [
            [{ await: 1 }, options],
            [new (class { await = 1; })(), options],
            [Registry.fromObject({ await: 1 }, mode), options],
            [
              mode === CI ? new EvalContext(Registry.fromObject({ await: 1 }, CI), CI) : new EvalContext({ await: 1 }, {}),
              { ...options, ...OFF },
            ],
          ];
          for (const [context, compile] of contexts) {
            expect(outcome('{{ this.await }}', context, compile, THROW)).toBe('1');
          }
          expect(outcome('{{ o.await }}', { o: { await: 2 } }, options, THROW)).toBe('2');
        }
      }
    });

    it("prints nothing for a block comment after an expression's start, an end inside it included, in both parser modes", () => {
      for (const colonIdentifiers of [false, true]) {
        expect(outcome('{{ a /* note */ }}', { a: 1 }, { colonIdentifiers })).toBe('1');
        expect(outcome('{{ a /* }} */ }}', { a: 1 }, { colonIdentifiers })).toBe('1');
      }
    });

    it("gives line-comment for a line comment in a template literal's substitution and in a #case list, and for <!-- and a --> at a line's start, in both parser modes", () => {
      for (const colonIdentifiers of [false, true]) {
        const options = { colonIdentifiers };
        expect(problems('{{ `x${ a // c\n }` }}', options)).toEqual([['line-comment', 10]]);
        // The #case whose expression is a problem joins no block, so the #switch has no #case.
        expect(problems('{{#switch s }}{{#case 1, // c\n 2 }}A{{/switch}}', options)).toEqual([
          ['line-comment', 25],
          ['empty-switch', 0],
        ]);
        expect(problems('{{ a <!-- c }}', options)).toEqual([['line-comment', 5]]);
        expect(problems('{{ a\n--> c\n }}', options)).toEqual([['line-comment', 5]]);
      }
    });

    it('under caseInsensitive reads an own enumerable getter once per render, the value every macro reads, and case-sensitively at each read', () => {
      const counted = () => {
        const state = { reads: 0 };
        const context = {
          get g(): number {
            return ++state.reads;
          },
        };
        return { state, context };
      };
      const insensitive = counted();
      const template = compiled('{{ g }}/{{ g }}', CI);
      expect(renderTemplate(template, insensitive.context)).toBe('1/1');
      expect(insensitive.state.reads).toBe(1);
      expect(renderTemplate(template, insensitive.context)).toBe('2/2');
      expect(insensitive.state.reads).toBe(2);
      const sensitive = counted();
      expect(renderTemplate(compiled('{{ g }}/{{ g }}'), sensitive.context)).toBe('1/2');
      expect(sensitive.state.reads).toBe(2);
    });

    it('under caseInsensitive does not copy a non-enumerable or a symbol-keyed property, which a case-sensitive render reads', () => {
      const hidden = () => Object.defineProperty({}, 'h', { value: 3, enumerable: false });
      expect(outcome('[{{ h }}]', hidden(), CI, THROW)).toBe('[]');
      expect(outcome('[{{ h }}]', hidden(), {}, THROW)).toBe('[3]');
      const s = Symbol('s');
      expect(outcome('[{{ this[s] }}]', { s, [s]: 2 }, CI, THROW)).toBe('[]');
      expect(outcome('[{{ this[s] }}]', { s, [s]: 2 }, {}, THROW)).toBe('[2]');
    });

    it('under caseInsensitive reads the key listed last of two that differ only in case, and case-sensitively the one named', () => {
      expect(outcome('[{{ k }}]', { k: 1, K: 2 }, CI, THROW)).toBe('[2]');
      expect(outcome('[{{ k }}]', { K: 2, k: 1 }, CI, THROW)).toBe('[1]');
      expect(outcome('[{{ k }}]', { k: 1, K: 2 }, {}, THROW)).toBe('[1]');
    });

    it('under caseInsensitive does not copy what a class instance inherits: its getter prints nothing and a call of its method fails, which a case-sensitive render reads (M-1)', () => {
      class Base {
        get g(): number {
          return 7;
        }
        m(): string {
          return 'm';
        }
      }
      class Instance extends Base {
        own = 1;
      }
      expect(outcome('[{{ own }}|{{ g }}]', new Instance(), CI, THROW)).toBe('[1|]');
      expect(outcome('[{{ m() }}]', new Instance(), CI, THROW)).toBe('THREW Cannot call undefined or null function');
      expect(outcome('[{{ m() }}]', new Instance(), CI)).toBe('[]');
      expect(outcome('[{{ own }}|{{ g }}|{{ m() }}]', new Instance(), {}, THROW)).toBe('[1|7|m]');
    });

    it("copies shallowly under caseInsensitive: a nested object's getter is read at each read", () => {
      const state = { reads: 0 };
      const src = {
        get g(): number {
          return ++state.reads;
        },
      };
      expect(outcome('{{ src.g }}/{{ src.g }}', { src }, CI, THROW)).toBe('1/2');
      expect(state.reads).toBe(2);
    });

    it('under caseInsensitive throws for a getter that throws as it is copied, whatever onError says and before any macro runs, whether a macro reads it or not, over a plain object and a class instance; case-sensitively a read of it is a failure onError handles', () => {
      const shapes = (calls: { count: number }): (() => object)[] => [
        () => ({
          a: 1,
          before: () => ++calls.count,
          get bad(): number {
            throw new Error('getter threw');
          },
        }),
        () =>
          Object.defineProperty(new (class { a = 1; before = () => ++calls.count; })(), 'bad', {
            enumerable: true,
            get: (): number => {
              throw new Error('getter threw');
            },
          }),
      ];
      const seen: unknown[] = [];
      const policies: RenderTemplateOptions[] = [
        {},
        { onErrorPrint: '?' },
        { onError: (error) => seen.push(error), onErrorPrint: '!' },
        THROW,
      ];
      for (const compile of [CI, { ...CI, ...OFF }]) {
        for (const options of policies) {
          for (const source of ['{{ before() }}{{ a }}', '{{ before() }}[{{ bad }}]']) {
            const calls = { count: 0 };
            for (const make of shapes(calls)) {
              expect([source, outcome(source, make(), compile, options)]).toEqual([source, 'THREW getter threw']);
            }
            expect(calls.count).toBe(0);
          }
        }
      }
      expect(seen).toEqual([]);
      for (const make of shapes({ count: 0 })) {
        expect(outcome('[{{ a }}|{{ bad }}]', make(), {}, { onErrorPrint: '?' })).toBe('[1|?]');
      }
    });

    it("prints '' for a name the context lacks and for a member of undefined or null, and NaN for missing + 1, and fails for a call of a missing name, which onError handles, over a plain object, a class instance, a Registry and an EvalContext in both modes", () => {
      const source = '[{{ missing }}|{{ missing.x }}|{{ missing + 1 }}|{{ n.x }}]';
      for (const mode of MODES) {
        const contexts: [object, CompileTemplateOptions][] = [
          [{ n: null }, mode],
          [new (class { n = null; })(), mode],
          [Registry.fromObject({ n: null }, mode), mode],
          [
            mode === CI ? new EvalContext(Registry.fromObject({ n: null }, CI), CI) : new EvalContext({ n: null }, {}),
            { ...mode, ...OFF },
          ],
        ];
        for (const [context, compile] of contexts) {
          expect(outcome(source, context, compile, THROW)).toBe('[||NaN|]');
          expect(outcome('[{{ fomrat(1) }}]', context, compile, THROW)).toBe('THREW Cannot call undefined or null function');
          expect(outcome('[{{ fomrat(1) }}]', context, compile, { onErrorPrint: '?' })).toBe('[?]');
        }
      }
    });

    it('fails for a name eval-core refuses as it renders, prototype, whether the context holds it or not, in both modes; and compileTemplate refuses toString', () => {
      const refused = 'THREW Access to dangerous property "prototype" is blocked for security reasons';
      for (const mode of MODES) {
        expect(outcome('[{{ prototype }}]', {}, mode, THROW)).toBe(refused);
        expect(outcome('[{{ prototype }}]', { prototype: 1 }, mode, THROW)).toBe(refused);
        expect(outcome('[{{ prototype }}]', { prototype: 1 }, mode, { onErrorPrint: '?' })).toBe('[?]');
      }
      expect(codes('{{ toString }}')).toEqual(['prototype-name']);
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
 * nor headings. The same reader as `eval-rules`' `readme-examples.spec.ts`,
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
  const blocks = (): readonly FencedBlock[] =>
    fencedBlocks(fs.readFileSync(path.join(__dirname, '../../README.md'), 'utf8'));

  it('should hold README_TS_BLOCKS ts blocks', () => {
    expect(blocks().filter((block) => block.language === 'ts').map((block) => `README.md:${block.line}`)).toHaveLength(
      README_TS_BLOCKS
    );
  });

  it('should hold no fenced block in another language', () => {
    expect(
      blocks()
        .filter((block) => block.language !== 'ts')
        .map((block) => `README.md:${block.line} ${block.language}`)
    ).toEqual([]);
  });
});
