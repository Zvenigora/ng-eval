import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { REGISTRY } from './registry';

// Paths from this spec's location, not from the working directory: it is `apps/demo/src/app`.
const APP = __dirname;
const ROOT = join(__dirname, '..', '..', '..', '..');
const GUIDE = join(ROOT, 'guide');
const MODULES = join(ROOT, 'modules');

/** The page that lists the others. It links no example of its own. */
const INDEX = 'README.md';

/** A fenced block of a page: its info string, its text, and the line its fence opens at. */
interface Fence {
  readonly language: string;
  readonly text: string;
  readonly line: number;
}

/** The page's fenced blocks, and its other lines. A fence that is not closed ends with the page. */
function readPage(page: string): { fences: Fence[]; prose: string } {
  const fences: Fence[] = [];
  const prose: string[] = [];
  let open: { marker: string; language: string; lines: string[]; line: number } | null = null;
  page.split(/\r?\n/).forEach((line, i) => {
    const fence = /^\s*(`{3,}|~{3,})\s*(.*?)\s*$/.exec(line);
    if (open) {
      if (fence && fence[2] === '' && fence[1].startsWith(open.marker)) {
        fences.push({ language: open.language, text: open.lines.join('\n'), line: open.line });
        open = null;
      } else {
        open.lines.push(line);
      }
    } else if (fence) {
      open = { marker: fence[1], language: fence[2], lines: [], line: i + 1 };
    } else {
      prose.push(line);
    }
  });
  const last = open as { language: string; lines: string[]; line: number } | null;
  if (last) {
    fences.push({ language: last.language, text: last.lines.join('\n'), line: last.line });
  }
  return { fences, prose: prose.join('\n') };
}

/** The lines with the indent they share taken off. A blank line has no indent. */
function dedent(lines: readonly string[]): string[] {
  const indents = lines.filter((line) => line !== '').map((line) => line.length - line.trimStart().length);
  const shared = Math.min(...indents);
  return lines.map((line) => line.slice(shared));
}

/** The text's lines, CRLF read as LF, without the spaces at their ends. */
function linesOf(text: string): string[] {
  return text.split(/\r?\n/).map((line) => line.trimEnd());
}

/**
 * Whether the block is a run of consecutive lines of the source, but for the indent the run
 * shares. A block with no text is not.
 */
function isExcerpt(block: string, source: string): boolean {
  const wanted = linesOf(block);
  if (wanted.every((line) => line === '')) {
    return false;
  }
  const text = dedent(wanted).join('\n');
  const lines = linesOf(source);
  return lines.some((_, i) => i + wanted.length <= lines.length
    && dedent(lines.slice(i, i + wanted.length)).join('\n') === text);
}

/** The example files the page's prose links, as the registry names them. */
function examplesOf(prose: string): string[] {
  return Array.from(prose.matchAll(/\]\(\.\.\/apps\/demo\/src\/app\/([^)#]+\.example\.ts)\)/g), (link) => link[1]);
}

/** The site's pages the page's prose links, by their routes. */
function sitePagesOf(prose: string): string[] {
  return Array.from(prose.matchAll(/\]\(https:\/\/zvenigora\.github\.io\/ng-eval\/#\/([^)]+)\)/g), (link) => link[1]);
}

/** The text of the page by its headings of the second level, what stands above the first left out. */
function sectionsOf(page: string): string[] {
  return page.split(/^## /m).slice(1);
}

/** What is wrong with the page: nothing, for one whose every block is an excerpt. */
function problemsOf(page: string): string[] {
  const { fences, prose } = readPage(page);
  const examples = examplesOf(prose);
  const files = examples.map((file) => readFileSync(join(APP, file), 'utf8'));
  const data = REGISTRY.filter((entry) => examples.includes(entry.file)).map((entry) => entry.data);
  const sources = new Map([['ts', files], ['html', files], ['json', data]]);

  const problems = examples.length === 0 ? ['links no example'] : [];
  for (const { language, text, line } of fences) {
    const allowed = sources.get(language);
    if (!allowed) {
      problems.push(`line ${line}: a fence of "${language}"`);
    } else if (!allowed.some((source) => isExcerpt(text, source))) {
      problems.push(`line ${line}: not an excerpt`);
    }
  }
  return problems;
}

/** Every file under the folder, as a path from it with `/` between the parts. */
function filesUnder(folder: string, prefix = ''): string[] {
  return readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((dirent) => {
    const path = prefix ? `${prefix}/${dirent.name}` : dirent.name;
    return dirent.isDirectory() ? filesUnder(folder, path) : [path];
  });
}

function pageAt(file: string): string {
  return readFileSync(join(GUIDE, file), 'utf8');
}

describe('the guide', () => {
  it('shows on each page excerpts of the examples the page links, and no other block', () => {
    const pages = filesUnder(GUIDE).filter((file) => file.endsWith('.md') && file !== INDEX);
    expect(pages.length).toBeGreaterThan(0);
    expect(pages.map((file) => ({ file, problems: problemsOf(pageAt(file)) })))
      .toEqual(pages.map((file) => ({ file, problems: [] })));
    expect(readPage(pageAt(INDEX)).fences).toEqual([]);
  });

  it('links, on each page, the site\'s page of each example the page links, and no other', () => {
    for (const file of filesUnder(GUIDE).filter((path) => path.endsWith('.md'))) {
      const { prose } = readPage(pageAt(file));
      const examples = examplesOf(prose);
      const routes = REGISTRY.filter((entry) => examples.includes(entry.file)).map((entry) => entry.path);
      expect({ file, linked: sitePagesOf(prose).sort() }).toEqual({ file, linked: routes.sort() });
    }
  });

  // A check that finds no block passes, so each page's kinds of block are named here.
  it('shows the rules, the template and the code on the page about rules and a form', () => {
    const languages = readPage(pageAt('rules-and-a-form.md')).fences.map((fence) => fence.language);
    expect(Array.from(new Set(languages)).sort()).toEqual(['html', 'json', 'ts']);
  });

  it('names each package on the page that chooses one, in the table and in a section with its README and code', () => {
    const page = pageAt('choose-a-package.md');
    const shown = (directory: string) => {
      const { name } = JSON.parse(readFileSync(join(MODULES, directory, 'package.json'), 'utf8')) as { name: string };
      return {
        name,
        row: page.split(/\r?\n/).some((line) => line.startsWith('|') && line.includes(`[\`${name}\`](#`)),
        section: sectionsOf(page).some((section) => section.includes(`[\`${name}\`](../modules/${directory}/README.md)`)
          && readPage(section).fences.some((fence) => fence.language === 'ts')),
      };
    };
    const packages = readdirSync(MODULES).map(shown);
    expect(packages.length).toBeGreaterThan(0);
    expect(packages).toEqual(packages.map(({ name }) => ({ name, row: true, section: true })));
  });

  it('shows the call of each check on the page about checking text', () => {
    const { fences } = readPage(pageAt('check-text-before-storing.md'));
    const code = fences.filter((fence) => fence.language === 'ts').map((fence) => fence.text).join('\n');
    const calls = [
      'this.parser.parse(', 'findUnsupportedStatement(', 'compileRule(', 'runRuleTest(', 'compileTemplate(',
      'renderTemplate(', 'bindFieldProperties(',
    ];
    expect(calls.filter((call) => !code.includes(call))).toEqual([]);
  });
});

describe('the excerpt check', () => {
  const source = [
    'class A {',
    '  one() {',
    '    if (this.x) {',
    '      return 1;',
    '    }',
    '',
    '    return 2;',
    '  }',
    '}',
    '',
  ];

  it('finds consecutive lines, whatever indent they share, in a source with LF or CRLF', () => {
    const blocks = [
      '  one() {\n    if (this.x) {',
      'if (this.x) {\n  return 1;\n}\n\nreturn 2;',
      'return 2;  ',
      source.join('\n'),
    ];
    for (const end of ['\n', '\r\n']) {
      expect(blocks.map((block) => isExcerpt(block, source.join(end)))).toEqual([true, true, true, true]);
      expect(blocks.map((block) => isExcerpt(block.split('\n').join(end), source.join('\n'))))
        .toEqual([true, true, true, true]);
    }
  });

  it.each([
    ['a changed word', 'if (this.y) {\n  return 1;\n}'],
    ['a skipped line', 'if (this.x) {\n}'],
    ['a changed inner indent', 'if (this.x) {\n    return 1;\n}'],
    ['no line', ''],
    ['blank lines', '\n  \n'],
  ])('refuses a block with %s', (_, block) => {
    expect(isExcerpt(block, source.join('\n'))).toBe(false);
  });

  const linked = '[an example](../apps/demo/src/app/use-cases/order-rules-signals.example.ts)\n\n';

  it('refuses a fence of another language, and one of none', () => {
    const block = 'readonly TEXT = TEXT;';
    expect(problemsOf(`${linked}\`\`\`ts\n${block}\n\`\`\`\n`)).toEqual([]);
    expect(problemsOf(`${linked}\`\`\`js\n${block}\n\`\`\`\n`)).toEqual(['line 3: a fence of "js"']);
    expect(problemsOf(`${linked}~~~\n${block}\n~~~\n`)).toEqual(['line 3: a fence of ""']);
  });

  it('refuses a page that links no example, a link inside a fence being none', () => {
    expect(problemsOf('# A page\n')).toEqual(['links no example']);
    expect(problemsOf(`\`\`\`ts\n${linked}\`\`\`\n`)).toEqual(['links no example', 'line 1: not an excerpt']);
  });
});
