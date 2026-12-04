import * as fs from 'fs';
import * as path from 'path';
// Through `../public-api` rather than `@zvenigora/ng-eval-template`: the
// published specifier is what the README prints, and from inside this project
// it is an `@nx/enforce-module-boundaries` error (substitution 1 below).
import { compileTemplate, renderTemplate, type CompileTemplateOptions } from '../public-api';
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
 * `## The template format` has no block. Its cases below witness each of its
 * sentences, an inline example among them: the text outside the macros and
 * the backslashes before a `start`; the delimiters an option sets; `#raw`; how
 * a tag is written, which tags take an expression and which do not; `#if`,
 * `#switch` and their branch order; what may stand between `#switch` and its
 * first branch; where an expression ends; and `nestedBlocks`, `maxNestedLevel`
 * and `nestedValues`.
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
