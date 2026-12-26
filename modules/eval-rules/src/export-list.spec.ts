/**
 * The export-list reader and the README import scanner — § 3.1 of
 * [`docs/gates/plan.md`](../../../docs/gates/plan.md), with its own probes.
 *
 * **Why this file is a `*.spec.ts` and not a plain module.** Track 3 may add or
 * edit only specs, `project.json`, READMEs and `docs/`; a non-spec source file
 * under `src/lib/` is a stop-and-replan (§ 6 gate 1). A `.spec.ts` is the only
 * shape a shared test utility can legally take here, and building the reader
 * first with its own cases (§ 3.1) is what keeps "the export list is wrong" and
 * "the README is wrong" from being read as one failure.
 *
 * **Why it is copied.** `eval-core`, `eval-signals`, `eval-forms` and
 * `eval-template` carry byte-similar copies; this one, the fourth, was added with the package (the
 * Phase 12 plan, step 2). This is deliberate: `@nx/enforce-module-boundaries` runs with
 * `allow: []` (root `eslint.config.mjs`), so no spec may import a helper out of
 * another project — by alias or relatively — and § 6 gate 4 forbids loosening
 * that rule to serve a spec. What retires the copies is a shared
 * spec-utilities location the boundary rule permits. No such location exists in
 * this workspace, and building one is not this track's to do.
 *
 * The reader resolves the export list with the TypeScript compiler API rather
 * than `Object.keys` over a namespace import, because a runtime export list is
 * blind to `export interface` and `export type` and the READMEs document those
 * (§ 1.1). It reads the file each specifier resolves to in `tsconfig.base.json`
 * — `src/index.ts` for the five package specifiers.
 *
 * The scanner reads the whole markdown file rather than only fenced blocks:
 * a superset of F3's wording, which cannot miss an import a fence parser would.
 *
 * Three import forms it does **not** handle, none of which any README uses:
 * an inline type modifier (`import { type X, Y }`) yields the name `"type X"`
 * and would report a spurious failure; a default-plus-named import
 * (`import D, { X } from …`) and a namespace import (`import * as api from …`)
 * are not matched at all.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';

/** One `import { … } from '<specifier>'` statement found in a markdown file. */
export interface ReadmeImport {
  readonly specifier: string;
  readonly names: readonly string[];
  /** 1-based line of the statement's first line, for a named failure. */
  readonly line: number;
}

/** The directory holding `tsconfig.base.json`, found by walking up. */
export const workspaceRoot = ((): string => {
  let dir = __dirname;
  for (;;) {
    if (fs.existsSync(path.join(dir, 'tsconfig.base.json'))) {
      return dir;
    }
    const parent = path.dirname(dir);
    if (parent === dir) {
      throw new Error(`no tsconfig.base.json above ${__dirname}`);
    }
    dir = parent;
  }
})();

/**
 * What each published specifier resolves to, mirroring `tsconfig.base.json`
 * `paths`. The five package specifiers resolve to `src/index.ts`, one hop
 * outside `src/public-api.ts`.
 */
export const SPECIFIER_ENTRY: Readonly<Record<string, string>> = {
  '@zvenigora/ng-eval-core': 'modules/eval-core/src/index.ts',
  '@zvenigora/ng-eval-signals': 'modules/eval-signals/src/index.ts',
  '@zvenigora/ng-eval-forms': 'modules/eval-forms/src/index.ts',
  '@zvenigora/ng-eval-forms/reactive':
    'modules/eval-forms/reactive/src/public-api.ts',
  '@zvenigora/ng-eval-forms/signals':
    'modules/eval-forms/signals/src/public-api.ts',
  '@zvenigora/ng-eval-rules': 'modules/eval-rules/src/index.ts',
  '@zvenigora/ng-eval-rules/signals':
    'modules/eval-rules/signals/src/public-api.ts',
  '@zvenigora/ng-eval-template': 'modules/eval-template/src/index.ts',
};

const compilerOptions = (): ts.CompilerOptions => {
  const configPath = path.join(workspaceRoot, 'tsconfig.base.json');
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    workspaceRoot
  );
  return {
    ...parsed.options,
    types: [],
    noEmit: true,
    skipLibCheck: true,
    declaration: false,
    sourceMap: false,
  };
};

const cache = new Map<string, ReadonlySet<string>>();

/**
 * Every `export … from '<specifier>'` in the workspace's own sources that the
 * program failed to resolve.
 *
 * This is the reader's one *partial* failure: an `export *` whose target does
 * not resolve drops that whole branch's names and leaves the set non-empty, so
 * none of the other guards below fire and the drift gate reports a false pass
 * on any symbol that vanished. Checked here rather than through
 * `getPreEmitDiagnostics`, which type-checks the entire program for an answer
 * this reads off the export declarations directly.
 */
const unresolvedReExports = (
  program: ts.Program,
  checker: ts.TypeChecker
): readonly string[] => {
  const unresolved: string[] = [];
  for (const file of program.getSourceFiles()) {
    if (file.isDeclarationFile || file.fileName.includes('/node_modules/')) {
      continue;
    }
    for (const statement of file.statements) {
      const specifier = ts.isExportDeclaration(statement)
        ? statement.moduleSpecifier
        : undefined;
      if (specifier && !checker.getSymbolAtLocation(specifier)) {
        unresolved.push(
          `${path.relative(workspaceRoot, file.fileName)} → ${specifier.getText()}`
        );
      }
    }
  }
  return unresolved;
};

/**
 * Every symbol the entry file exports, values and types alike, following
 * `export *` through as many barrels as it takes.
 *
 * Throws rather than returning an empty set on every failure it can detect —
 * a missing file, a file the program will not load, a module that exports
 * nothing. A reader that silently returns `[]` passes every check built on it,
 * which is the failure the caller cannot see.
 */
export const exportedNames = (entryRelativePath: string): ReadonlySet<string> => {
  const cached = cache.get(entryRelativePath);
  if (cached) {
    return cached;
  }
  const entry = path.join(workspaceRoot, entryRelativePath);
  if (!fs.existsSync(entry)) {
    throw new Error(`export-list reader: no such entry file ${entryRelativePath}`);
  }
  const program = ts.createProgram([entry], compilerOptions());
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(entry);
  if (!source) {
    throw new Error(`export-list reader: ${entryRelativePath} is not in the program`);
  }
  const unresolved = unresolvedReExports(program, checker);
  if (unresolved.length > 0) {
    throw new Error(
      `export-list reader: ${entryRelativePath} has unresolved re-exports, so the list would be short: ${unresolved.join(
        '; '
      )}`
    );
  }
  const moduleSymbol = checker.getSymbolAtLocation(source);
  if (!moduleSymbol) {
    throw new Error(`export-list reader: ${entryRelativePath} is not a module`);
  }
  const names = new Set(
    checker.getExportsOfModule(moduleSymbol).map((symbol) => symbol.name)
  );
  if (names.size === 0) {
    throw new Error(`export-list reader: ${entryRelativePath} exports nothing`);
  }
  cache.set(entryRelativePath, names);
  return names;
};

const IMPORT_PATTERN =
  /import\s+(?:type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g;

/**
 * Every `@zvenigora/…` import statement in markdown text, including statements
 * that span lines.
 */
export const readmeImportsFromText = (text: string): readonly ReadmeImport[] => {
  const found: ReadmeImport[] = [];
  for (const match of text.matchAll(IMPORT_PATTERN)) {
    const specifier = match[2];
    if (!specifier.startsWith('@zvenigora/')) {
      continue;
    }
    const names = match[1]
      .split(',')
      .map((name) => name.trim().split(/\s+as\s+/)[0].trim())
      .filter((name) => name.length > 0);
    const index = match.index ?? 0;
    found.push({
      specifier,
      names,
      line: text.slice(0, index).split('\n').length,
    });
  }
  return found;
};

/** The same, read from a path relative to the workspace root. */
export const readmeImports = (
  readmeRelativePath: string
): readonly ReadmeImport[] =>
  readmeImportsFromText(
    fs.readFileSync(path.join(workspaceRoot, readmeRelativePath), 'utf8')
  );

/** The identifiers a markdown file imports from one specifier. */
export const namesFor = (
  imports: readonly ReadmeImport[],
  specifier: string
): ReadonlySet<string> =>
  new Set(
    imports
      .filter((entry) => entry.specifier === specifier)
      .flatMap((entry) => [...entry.names])
  );

/**
 * The failures a README's imports produce against an export list, one message
 * per unresolved identifier, naming the file and line.
 */
export const unresolvedImports = (
  readmeRelativePath: string,
  specifier: string,
  exported: ReadonlySet<string>
): readonly string[] =>
  readmeImports(readmeRelativePath)
    .filter((entry) => entry.specifier === specifier)
    .flatMap((entry) =>
      entry.names
        .filter((name) => !exported.has(name))
        .map(
          (name) =>
            `${readmeRelativePath}:${entry.line} imports { ${name} } from '${specifier}', which it does not export`
        )
    );

/**
 * The failures **every** `@zvenigora/…` import produces, each resolved
 * against its own specifier's export list rather than one fixed specifier
 * (`docs/backlog.md` F11). This README's own package owns a cross-package
 * line, so a rename in another package turns this package's gate red, where
 * the stale line is. Read through `SPECIFIER_ENTRY` and the TypeScript
 * compiler, which open the other package's sources as files - no import
 * crosses the module boundary rule. An unmapped specifier is a failure, not a
 * skip. The `eval-core` copy carries the full reasoning.
 */
export const unresolvedAcrossSpecifiers = (
  imports: readonly ReadmeImport[],
  label: string
): readonly string[] =>
  imports.flatMap((entry) => {
    const entryFile = SPECIFIER_ENTRY[entry.specifier];
    if (entryFile === undefined) {
      return [
        `${label}:${entry.line} imports from '${entry.specifier}', which no tsconfig.base.json path maps`,
      ];
    }
    const exported = exportedNames(entryFile);
    return entry.names
      .filter((name) => !exported.has(name))
      .map(
        (name) =>
          `${label}:${entry.line} imports { ${name} } from '${entry.specifier}', which it does not export`
      );
  });

/**
 * Why an export its package's README does not name may stay unnamed
 * (`docs/backlog.md` F10). The `eval-core` copy defines each reason but
 * `pending-readme`, which only this copy has: an export a step of the active
 * plan adds before the plan's README step names it. The Phase 16 plan's step 5
 * empties its entries and removes it.
 */
export type UndocumentedReason =
  | 'signature-type'
  | 'function-form'
  | 'example-only'
  | 'building-block'
  | 'unused'
  | 'pending-readme';

/**
 * Every identifier a markdown text names inside a code span, outside fenced
 * blocks, and not after a `.` - what "documented" means for F10. The
 * `eval-core` copy carries the reasoning.
 */
export const documentedNames = (markdown: string): ReadonlySet<string> => {
  let fence: { readonly ch: string; readonly length: number } | undefined;

  const prose = markdown
    .split(/\r?\n/)
    .map((line) => {
      const run = /^ {0,3}(`{3,}|~{3,})/.exec(line);
      if (fence) {
        if (run && run[1][0] === fence.ch && run[1].length >= fence.length && /^ {0,3}(`{3,}|~{3,})\s*$/.test(line)) {
          fence = undefined;
        }
        return '';
      }
      if (run) {
        fence = { ch: run[1][0], length: run[1].length };
        return '';
      }
      return line;
    })
    .join('\n');

  const names = new Set<string>();
  for (const span of prose.matchAll(/(?<!`)(`+)((?:(?!\n[ \t]*\n)[\s\S])*?[^`])\1(?!`)/g)) {
    for (const name of span[2].matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*/g)) {
      names.add(name[0]);
    }
  }
  return names;
};

/** Each export named in no code span of `readme` and absent from the allowlist. */
export const undocumentedExports = (
  exported: ReadonlySet<string>,
  documented: ReadonlySet<string>,
  allowlist: Readonly<Record<string, UndocumentedReason>>,
  readme: string
): readonly string[] =>
  [...exported]
    .filter((name) => !documented.has(name) && !Object.prototype.hasOwnProperty.call(allowlist, name))
    .sort()
    .map((name) => `${name}: exported, named in no code span of ${readme}, and not allowlisted`);

/**
 * Each allowlist entry the package no longer exports. The other direction - an
 * allowlisted name the README has since documented - is
 * `documentedAllowlistEntries`, below.
 */
export const staleAllowlistEntries = (
  exported: ReadonlySet<string>,
  allowlist: Readonly<Record<string, UndocumentedReason>>
): readonly string[] =>
  Object.keys(allowlist)
    .filter((name) => !exported.has(name))
    .sort()
    .map((name) => `${name}: allowlisted, and not exported`);

/**
 * Each allowlist entry the README names in a code span. Such an entry excuses
 * nothing, and it is not harmless: while it stands, the README's mention can be
 * deleted and the documented-or-allowlisted case stays green, so the list
 * masks the regression F10 exists to catch (`docs/backlog-retired.md` F22,
 * F24).
 */
export const documentedAllowlistEntries = (
  documented: ReadonlySet<string>,
  allowlist: Readonly<Record<string, UndocumentedReason>>,
  readme: string
): readonly string[] =>
  Object.keys(allowlist)
    .filter((name) => documented.has(name))
    .sort()
    .map((name) => `${name}: allowlisted, and named in a code span of ${readme}`);

describe('export-list reader (eval-rules copy)', () => {
  const rules = () => exportedNames(SPECIFIER_ENTRY['@zvenigora/ng-eval-rules']);

  it('returns a value export, through the hop from index.ts to public-api.ts', () => {
    // index.ts holds only `export * from './public-api'`, so a reader that
    // read the entry file's own declarations would return nothing.
    expect([...rules()]).toContain('compileRule');
    expect([...rules()]).toContain('defineRule');
  });

  it('returns a type-only export, which a runtime export list cannot see', () => {
    // `Rule` is an `export interface` and `CompileRuleResult` an `export type`
    // alias; neither has any runtime presence.
    expect([...rules()]).toContain('Rule');
    expect([...rules()]).toContain('CompileRuleResult');
  });

  it('returns exports, not every declaration the program can reach', () => {
    // `RULE_PROBLEM_CODES` and `compiledRuleInternals` are `export const` in
    // lib/compile-rule.ts, which is in this program, and the barrel names
    // neither.
    expect([...rules()]).not.toContain('RULE_PROBLEM_CODES');
    expect([...rules()]).not.toContain('compiledRuleInternals');
  });

  it('keeps the two entry points separate: /signals exports its factory and its two types, and the main entry none of them', () => {
    const names = ['SignalRuleEngine', 'SignalRuleEngineOptions', 'createSignalRuleEngine'];
    expect([...exportedNames(SPECIFIER_ENTRY['@zvenigora/ng-eval-rules/signals'])].sort()).toEqual(names);
    expect(names.filter((name) => rules().has(name))).toEqual([]);
  });

  it('throws rather than returning an empty set for a missing entry file', () => {
    expect(() =>
      exportedNames('modules/eval-rules/src/no-such-file.ts')
    ).toThrow(/no such entry file/);
  });

  it('throws rather than returning an empty set for a file the program will not load', () => {
    expect(() => exportedNames('modules/eval-rules/README.md')).toThrow(
      /export-list reader: modules\/eval-rules\/README\.md is not in the program/
    );
  });

  it('agrees with tsconfig.base.json about what each specifier resolves to', () => {
    // `SPECIFIER_ENTRY` is a hand-maintained mirror of `paths`, inside a gate
    // whose whole subject is a hand-maintained document drifting from the code.
    const parsed = ts.parseJsonConfigFileContent(
      ts.readConfigFile(
        path.join(workspaceRoot, 'tsconfig.base.json'),
        ts.sys.readFile
      ).config,
      ts.sys,
      workspaceRoot
    );
    const declared = Object.fromEntries(
      Object.entries(parsed.options.paths ?? {}).map(([specifier, targets]) => [
        specifier,
        path
          .relative(workspaceRoot, path.resolve(workspaceRoot, targets[0]))
          .split(path.sep)
          .join('/'),
      ])
    );
    expect(declared).toEqual({ ...SPECIFIER_ENTRY });
  });
});

describe('README import scanner (eval-rules copy)', () => {
  it('scans a single-line import', () => {
    const found = readmeImportsFromText(
      "```ts\nimport { compileRule } from '@zvenigora/ng-eval-rules';\n```\n"
    );
    expect(found).toEqual([
      {
        specifier: '@zvenigora/ng-eval-rules',
        names: ['compileRule'],
        line: 2,
      },
    ]);
  });

  it('scans an import statement that spans two lines', () => {
    // The arm a first-line-only reader fails.
    const found = readmeImportsFromText(
      "import { compileRule,\n  OTHER } from '@zvenigora/ng-eval-rules';\n"
    );
    expect(found).toHaveLength(1);
    expect(found[0].names).toEqual(['compileRule', 'OTHER']);
  });

  it('ignores imports from other packages', () => {
    const found = readmeImportsFromText(
      "import { signal } from '@angular/core';\n"
    );
    expect(found).toEqual([]);
  });
});

describe('every @zvenigora import resolves against its own specifier (F11, eval-rules copy)', () => {
  it('modules/eval-rules/README.md', () => {
    const readme = 'modules/eval-rules/README.md';
    expect(unresolvedAcrossSpecifiers(readmeImports(readme), readme)).toEqual([]);
  });

  it('checks a cross-package import against the other package, and names it', () => {
    const found = unresolvedAcrossSpecifiers(
      readmeImportsFromText(
        "import { EvalService, EvalServicez } from '@zvenigora/ng-eval-core';\n"
      ),
      'fixture.md'
    );
    expect(found).toEqual([
      "fixture.md:1 imports { EvalServicez } from '@zvenigora/ng-eval-core', which it does not export",
    ]);
  });
});

/**
 * The exports `modules/eval-rules/README.md` names in no code span, each
 * with its reason (`docs/backlog.md` F10).
 */
// Empty from the Phase 15 plan's step 4, the README naming every export of both
// entry points in a code span, to the Phase 16 plan's step 2, which exports the
// async run's names, and its step 3, which exports the async engine's; its
// step 5 documents them in the README, which then empties this list: once the
// README names them, the case below that allowlists no name the README names is
// red until it does.
const UNDOCUMENTED: Readonly<Record<string, UndocumentedReason>> = {
  AsyncRuleEngine: 'pending-readme',
  AsyncRuleEngineOptions: 'pending-readme',
  AsyncRuleSinkContext: 'pending-readme',
  createAsyncRuleEngine: 'pending-readme',
  evaluateRuleAsync: 'pending-readme',
  runRuleTestAsync: 'pending-readme',
};

describe('every export is documented or allowlisted (F10, eval-rules copy)', () => {
  const README = 'modules/eval-rules/README.md';
  // One README for the two entry points, so their exports are read as one
  // surface.
  const exported = () =>
    new Set(
      ['@zvenigora/ng-eval-rules', '@zvenigora/ng-eval-rules/signals'].flatMap((specifier) => [
        ...exportedNames(SPECIFIER_ENTRY[specifier]),
      ])
    );
  const documented = () =>
    documentedNames(fs.readFileSync(path.join(workspaceRoot, README), 'utf8'));

  it('names every export in a code span of the package README, or allowlists it', () => {
    expect(undocumentedExports(exported(), documented(), UNDOCUMENTED, README)).toEqual([]);
  });

  it('allowlists only names the package still exports', () => {
    expect(staleAllowlistEntries(exported(), UNDOCUMENTED)).toEqual([]);
  });

  it('allowlists no name the package README names', () => {
    expect(documentedAllowlistEntries(documented(), UNDOCUMENTED, README)).toEqual([]);
  });

  it('reads code spans, not fenced blocks, and not a member access', () => {
    const names = documentedNames(
      'Use `createEvalSignal` and\n`signal.destroy()`.\n\n```ts\nimport { Queue } from "x";\n```\n'
    );
    expect([...names].sort()).toEqual(['createEvalSignal', 'signal']);
  });

  it('names the export it cannot account for, and the entry that excuses nothing', () => {
    const fixture = new Set(['A', 'B', 'C']);
    expect(undocumentedExports(fixture, new Set(['A']), { B: 'unused' }, 'fixture.md')).toEqual([
      'C: exported, named in no code span of fixture.md, and not allowlisted',
    ]);
    expect(staleAllowlistEntries(fixture, { B: 'unused', D: 'unused' })).toEqual([
      'D: allowlisted, and not exported',
    ]);
    expect(documentedAllowlistEntries(new Set(['A']), { A: 'unused', B: 'unused' }, 'fixture.md')).toEqual([
      'A: allowlisted, and named in a code span of fixture.md',
    ]);
  });
});
