/**
 * The documented-symbol drift gate for `@zvenigora/ng-eval-template` —
 * [`docs/backlog.md`](../../../docs/backlog.md) F3 as widened by
 * [`docs/gates/plan.md`](../../../docs/gates/plan.md) § 3.2, built in § 4
 * step 2.
 *
 * One README documents this package, and it is the published one, so there is
 * no published/unpublished relation to check here — that check existed only for
 * `eval-core`, whose symbols the root `README.md` also documented (§ 1.4) until
 * Phase 10 step 5 made it a landing page. What remains is the rename-drift
 * half: every identifier the README imports from the specifier must be
 * exported by it.
 *
 * The reader and the scanner live in `export-list.spec.ts` beside this file,
 * with their own probes; importing it re-registers those probes here, which is
 * the cost of a shared helper that must itself be a spec (see that file's
 * docstring).
 *
 * **The peer ranges the README quotes are checked here too** (the Phase 10
 * plan's § 3.5): each must equal the manifest's, and `## Install` must quote
 * every peer with its range. See the section below the README cases.
 */
import * as fs from 'fs';
import * as path from 'path';
import {
  SPECIFIER_ENTRY,
  exportedNames,
  namesFor,
  readmeImports,
  unresolvedImports,
  workspaceRoot,
} from './export-list.spec';
import { TEMPLATE_PROBLEM_CODES } from './lib/template';
import {
  compileTemplate,
  renderTemplate,
  type CompileTemplateOptions,
  type CompileTemplateResult,
  type CompiledTemplate,
  type RenderTemplateOptions,
  type TemplateErrorPolicy,
  type TemplateProblem,
} from './public-api';

const SPECIFIER = '@zvenigora/ng-eval-template';
const README = 'modules/eval-template/README.md';
const MANIFEST = 'modules/eval-template/package.json';

describe('README symbols resolve against the @zvenigora/ng-eval-template export list', () => {
  it('scans a non-empty identifier set containing compileTemplate', () => {
    // The floor (§ 1.5): a named symbol known to be there, not an expected
    // count.
    const scanned = namesFor(readmeImports(README), SPECIFIER);
    expect(scanned.size).toBeGreaterThan(0);
    expect([...scanned]).toContain('compileTemplate');
  });

  it('imports no identifier the package does not export', () => {
    expect(
      unresolvedImports(
        README,
        SPECIFIER,
        exportedNames(SPECIFIER_ENTRY[SPECIFIER])
      )
    ).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Quoted peer ranges (the Phase 10 plan, § 3.5)
// ---------------------------------------------------------------------------

/** A peer range as the README quotes it. */
interface QuotedRange {
  readonly peer: string;
  readonly range: string;
  readonly line: number;
  /** The `##` section it sits in. */
  readonly section: string;
  /** A code span in prose, or a `"<peer>": "<range>"` line in a fenced block. */
  readonly form: 'span' | 'fenced';
}

/**
 * Every peer range `markdown` quotes, in one of two forms: a code span
 * `` `<peer> <range>` `` outside a fence, or a `"<peer>": "<range>"` line
 * inside one. `<peer>` must be exactly a key of `peers`, and in a span it is
 * the text before the first space — so `` `acorn-walk ^8.3.0` `` is never
 * read as `acorn`. A span may wrap a line, and its whitespace is collapsed; as
 * in CommonMark, it ends at a blank line, so a stray backtick cannot pair
 * across paragraphs and hide every span after it. A fence opens on three or
 * more backticks or tildes, and closes on the same character, at least as many.
 *
 * Not seen, by design: a range in prose without its peer as the span's first
 * word — "Angular 19+", "The `eval-core` floor is 0.13.0" — a span with no
 * space after its peer (`` `@angular/core@>=19.0.0` ``), and a range in a
 * fenced line of any other shape.
 */
const quotedRanges = (markdown: string, peers: ReadonlySet<string>): QuotedRange[] => {
  const found: QuotedRange[] = [];
  const lines = markdown.split(/\r?\n/);
  const sectionAt: string[] = [];
  let section = '';
  let fence = '';
  const prose = lines.map((text, index) => {
    const marker = /^\s*(`{3,}|~{3,})/.exec(text);
    if (marker && (!fence || (marker[1][0] === fence[0] && marker[1].length >= fence.length))) {
      fence = fence ? '' : marker[1];
      sectionAt.push(section);
      return '';
    }
    if (fence) {
      const pair = /^\s*"([^"]+)"\s*:\s*"([^"]*)"/.exec(text);
      if (pair && peers.has(pair[1])) {
        found.push({ peer: pair[1], range: pair[2], line: index + 1, section, form: 'fenced' });
      }
      sectionAt.push(section);
      return '';
    }
    const heading = /^## (.+)$/.exec(text);
    if (heading) section = heading[1].trim();
    sectionAt.push(section);
    return text;
  });
  const text = prose.join('\n');
  const spanPattern = /`((?:[^`\n]|\n(?!\s*\n))+)`/g;
  for (let match = spanPattern.exec(text); match; match = spanPattern.exec(text)) {
    const span = match[1].trim().replace(/\s+/g, ' ');
    const space = span.indexOf(' ');
    if (space < 0 || !peers.has(span.slice(0, space))) continue;
    const line = text.slice(0, match.index).split('\n').length;
    found.push({
      peer: span.slice(0, space),
      range: span.slice(space + 1),
      line,
      section: sectionAt[line - 1],
      form: 'span',
    });
  }
  return found;
};

describe('README peer ranges equal the @zvenigora/ng-eval-template manifest', () => {
  it('quotes every peer in ## Install, and every quoted range as the manifest declares it', () => {
    const declared: Readonly<Record<string, string>> =
      JSON.parse(fs.readFileSync(path.join(workspaceRoot, MANIFEST), 'utf8')).peerDependencies;
    const quoted = quotedRanges(
      fs.readFileSync(path.join(workspaceRoot, README), 'utf8'),
      new Set(Object.keys(declared))
    );
    const mismatched = quoted
      .filter((q) => q.range !== declared[q.peer])
      .map((q) => `${q.peer} at :${q.line} quotes "${q.range}"; the manifest declares "${declared[q.peer]}"`);
    const installed = new Set(
      quoted.filter((q) => q.section === 'Install' && q.form === 'span').map((q) => q.peer)
    );
    const missingFromInstall = Object.keys(declared).filter((peer) => !installed.has(peer));
    expect({ mismatched, missingFromInstall }).toEqual({ mismatched: [], missingFromInstall: [] });
  });
});

// ---------------------------------------------------------------------------
// The public types, through the barrel (the Phase 17 plan, step 4; SR9)
// ---------------------------------------------------------------------------

describe('the barrel exports compileTemplate and its four types', () => {
  it('compiles a template, each value typed by a type the barrel exports', () => {
    // `tsc -p tsconfig.spec.json` compiles these annotations; Jest does not check them.
    const options: CompileTemplateOptions = { start: '[=', end: ']' };
    const compiled: CompileTemplateResult = compileTemplate('[= a ]', options);
    const template: CompiledTemplate | undefined = compiled.template;
    const problems: readonly TemplateProblem[] = compileTemplate('[= a +]', options).problems;
    expect(compiled.ok).toBe(true);
    expect(template).toBeDefined();
    expect(problems.map((problem) => problem.code)).toEqual(['parse-error']);
  });
});

describe('the barrel exports renderTemplate and its two types (the Phase 17 plan, step 5)', () => {
  it('renders a compiled template, each value typed by a type the barrel exports', () => {
    // `tsc -p tsconfig.spec.json` compiles these annotations; Jest does not check them.
    const seen: unknown[] = [];
    const policy: TemplateErrorPolicy = (error) => seen.push(error);
    const options: RenderTemplateOptions = { onError: policy, onErrorPrint: '?' };
    const compiled = compileTemplate('{{ a }}|{{ b() }}');
    if (!compiled.ok) {
      throw new Error(JSON.stringify(compiled.problems));
    }
    const text: string = renderTemplate(compiled.template, { a: '<1>' }, options);
    expect(text).toBe('&lt;1&gt;|?');
    expect(seen).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// The problem codes (the Phase 17 plan, step 4; SR30)
// ---------------------------------------------------------------------------

/**
 * The codes the README's `## Problem codes` table lists, each the first cell
 * of a row, as a code span. Read from that section alone, so a code span
 * elsewhere in the README is not a listed code.
 */
const documentedCodes = (markdown: string): string[] => {
  const section = /^## Problem codes\r?\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(markdown);
  if (!section) {
    throw new Error(`${README} has no "## Problem codes" section`);
  }
  return [...section[1].matchAll(/^\| `([a-z-]+)` \|/gm)].map((row) => row[1]);
};

describe('README problem codes equal the codes compileTemplate can give', () => {
  it('lists every code the source can give, and no other, once each', () => {
    const listed = documentedCodes(fs.readFileSync(path.join(workspaceRoot, README), 'utf8'));
    const source: readonly string[] = TEMPLATE_PROBLEM_CODES;
    expect({
      missingFromReadme: source.filter((code) => !listed.includes(code)),
      notInSource: listed.filter((code) => !source.includes(code)),
      listedTwice: listed.filter((code, index) => listed.indexOf(code) !== index),
    }).toEqual({ missingFromReadme: [], notInSource: [], listedTwice: [] });
  });
});
