import type { MacroEndProblem } from './macro-end';
import { scanTemplate, type CompiledMacro, type ScanItem, type TagName } from './scan';
import type {
  CompileTemplateOptions,
  CompileTemplateResult,
  CompiledTemplate,
  TemplateProblem,
  TemplateProblemCode,
} from './template';
import { readTemplateOptions, type TemplateSettings } from './template-options';

// `compileTemplate` (docs/eval-template/plan.md § 3.2, § 3.4, Step 4): the
// options, the scan, the blocks and their problems, and the compiled tree. It
// returns the compiled template or every problem, up to `stopOnErrorCount`
// and one more saying the rest was not checked; it throws only for its options
// and its argument. Every rejection here runs before any evaluation, so none
// stands in a write's path (SR46).

export type { CompiledMacro } from './scan';

/** A node of the compiled tree. Internal; `renderTemplate` reads it. */
export type TemplateNode =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'value'; readonly offset: number; readonly raw: boolean; readonly macro: CompiledMacro }
  | {
      readonly kind: 'if';
      readonly offset: number;
      /** Each branch in order; `#else`'s has no condition. */
      readonly branches: readonly { readonly condition?: CompiledMacro; readonly children: readonly TemplateNode[] }[];
    }
  | {
      readonly kind: 'switch';
      readonly offset: number;
      readonly subject: CompiledMacro;
      /** Each case in order; `#default`'s has no values. */
      readonly cases: readonly { readonly values?: readonly CompiledMacro[]; readonly children: readonly TemplateNode[] }[];
    };

/** What a `CompiledTemplate` stands for. Internal. */
export interface TemplateInternals {
  readonly nodes: readonly TemplateNode[];
  readonly settings: TemplateSettings;
}

const internals = new WeakMap<CompiledTemplate, TemplateInternals>();

/** The compiled form behind a handle, or `undefined` for any other object. */
export const compiledTemplateInternals = (template: CompiledTemplate): TemplateInternals | undefined =>
  internals.get(template);

/**
 * Compiles a template's text.
 *
 * @param text the template
 * @param options the compile options; any key it does not define throws
 * @returns the compiled template, or the problems found
 */
export const compileTemplate = (text: string, options?: CompileTemplateOptions): CompileTemplateResult => {
  // P-1 (SR51): a text that is not a string throws, naming the argument.
  if (typeof text !== 'string') {
    throw new TypeError('compileTemplate: the text is a string.');
  }
  const settings = readTemplateOptions(options);
  const builder = new TreeBuilder(text, settings);
  const nodes = builder.build();
  if (builder.problems.length > 0) {
    return { ok: false, problems: [...builder.problems] };
  }
  const handle = Object.freeze({}) as CompiledTemplate;
  internals.set(handle, { nodes, settings });
  return { ok: true, template: handle, problems: [] };
};

// ---------------------------------------------------------------------------
// The blocks
// ---------------------------------------------------------------------------

type Children = TemplateNode[];

type Frame =
  | { readonly kind: 'root'; readonly level: 0; readonly into: Children }
  | {
      readonly kind: 'if';
      readonly level: number;
      readonly offset: number;
      readonly branches: { condition?: CompiledMacro; children: Children }[];
      into: Children;
      sawElse: boolean;
    }
  | {
      readonly kind: 'switch';
      readonly level: number;
      readonly offset: number;
      readonly cases: { values?: readonly CompiledMacro[]; children: Children }[];
      /** `undefined` before the first `#case` or `#default`. */
      into: Children | undefined;
      sawDefault: boolean;
      /** Text before the first case was reported since the last tag. */
      textReported: boolean;
    };

const BEFORE_CASE = 'Between #switch and its first #case or #default only whitespace stands, and here';

class TreeBuilder {
  readonly problems: TemplateProblem[] = [];
  private stopped = false;
  private readonly root: Frame & { kind: 'root' } = { kind: 'root', level: 0, into: [] };
  private readonly stack: Frame[] = [this.root];

  constructor(
    private readonly text: string,
    private readonly settings: TemplateSettings
  ) {}

  build(): TemplateNode[] {
    for (const item of scanTemplate(this.text, this.settings)) {
      this.take(item);
      if (this.stopped) {
        return this.root.into;
      }
    }
    for (const frame of this.stack.slice(1)) {
      if (frame.kind !== 'root') {
        this.problem('unclosed-block', frame.offset, `#${frame.kind} is never closed by /${frame.kind}.`);
      }
    }
    return this.root.into;
  }

  /**
   * One problem; past `stopOnErrorCount`, the one that says the rest was not
   * checked, in its place, and the scan stops (§ 8 q5).
   */
  private problem(code: TemplateProblemCode, offset: number, message: string): void {
    if (this.stopped) {
      return;
    }
    const limit = this.settings.stopOnErrorCount;
    if (this.problems.length === limit) {
      this.problems.push({
        code: 'too-many-problems',
        offset,
        message: `The first ${limit} problems are listed, as stopOnErrorCount says, and the rest of the text was not checked.`,
      });
      this.stopped = true;
      return;
    }
    this.problems.push({ code, offset, message });
  }

  private get top(): Frame {
    return this.stack[this.stack.length - 1];
  }

  private take(item: ScanItem): void {
    switch (item.kind) {
      case 'text':
        this.textItem(item.text, item.offset, item.afterProblem);
        return;
      case 'problem':
        this.problem(item.code, item.offset, item.message);
        return;
      case 'macro-end-problem':
        this.macroEndProblem(item.problem, item.expressionStart);
        return;
      case 'tag':
        this.tag(item.name, item.offset, item.resumed, item.macros);
        return;
    }
  }

  private textItem(text: string, offset: number, afterProblem: boolean): void {
    const top = this.top;
    const into = top.into;
    if (into === undefined) {
      // Only a #switch before its first case has nowhere to put text (Q40):
      // whitespace is dropped; anything else is a problem, once per gap. The
      // text after a tag with a problem is that tag's, and is not read again.
      if (top.kind === 'switch' && !afterProblem && /\S/.test(text) && !top.textReported) {
        top.textReported = true;
        this.problem('switch-text', offset, `${BEFORE_CASE} text does.`);
      }
      return;
    }
    const last = into[into.length - 1];
    if (last !== undefined && last.kind === 'text') {
      into[into.length - 1] = { kind: 'text', text: last.text + text };
    } else {
      into.push({ kind: 'text', text });
    }
  }

  /** § 3.3's problem, under its published code (Step 4's gate). */
  private macroEndProblem(found: MacroEndProblem, expressionStart: number): void {
    switch (found.code) {
      case 'unclosed':
        this.problem('unclosed-tag', found.offset, found.message);
        return;
      case 'too-many-ends':
        this.problem('too-many-ends', found.offset, found.message);
        return;
      case 'empty':
        this.problem('empty-expression', found.offset, found.message);
        return;
      case 'too-deep':
        this.problem('parse-error', found.offset, found.message);
        return;
      case 'syntax':
        this.problem(
          'parse-error',
          found.offset,
          `The expression does not parse: ${found.message}.${this.colonHint(found.offset, expressionStart)}`
        );
        return;
    }
  }

  /**
   * Finding 18: with `colonIdentifiers` off, a parse that stops at a colon
   * between a name and a name character may be a colon-joined name. A
   * heuristic: the message says what to do if it is one, and no more.
   */
  private colonHint(offset: number, expressionStart: number): string {
    if (this.settings.colonIdentifiers || this.text.charAt(offset) !== ':') {
      return '';
    }
    const name = /[A-Za-z_$][\w$]*$/.exec(this.text.slice(expressionStart, offset));
    const rest = /^(?::[\w$]+)+/.exec(this.text.slice(offset));
    if (name === null || rest === null) {
      return '';
    }
    return ` If ${name[0]}${rest[0]} is a colon-joined name, compile with colonIdentifiers: true.`;
  }

  private tag(name: TagName, offset: number, resumed: boolean, macros: readonly CompiledMacro[] | undefined): void {
    const top = this.top;
    if (top.kind === 'switch') {
      top.textReported = false;
    }
    switch (name) {
      case 'value':
      case 'raw':
        if (!resumed) {
          this.value(name === 'raw', offset, macros);
        }
        return;
      case 'if':
      case 'switch':
        // Finding 18: an opener opens though its expression is a problem.
        this.open(name, offset, macros);
        return;
      case 'elseif':
      case 'else':
        if (!resumed) {
          this.ifBranch(name, offset, macros);
        }
        return;
      case 'case':
      case 'default':
        if (!resumed) {
          this.switchCase(name, offset, macros);
        }
        return;
      case '/if':
      case '/switch':
        this.close(name === '/if' ? 'if' : 'switch', offset);
        return;
    }
  }

  private beforeFirstCase(): boolean {
    const top = this.top;
    return top.kind === 'switch' && top.into === undefined;
  }

  private value(raw: boolean, offset: number, macros: readonly CompiledMacro[] | undefined): void {
    if (this.beforeFirstCase()) {
      this.problem('switch-text', offset, `${BEFORE_CASE} a macro does.`);
      return;
    }
    const top = this.top;
    if (top.kind !== 'root' && !this.settings.nestedValues) {
      this.problem('nested-value', offset, 'A value macro stands in a block\'s branch, and nestedValues is off.');
    }
    if (macros !== undefined && top.into !== undefined) {
      top.into.push({ kind: 'value', offset, raw, macro: macros[0] });
    }
  }

  private open(kind: 'if' | 'switch', offset: number, macros: readonly CompiledMacro[] | undefined): void {
    const top = this.top;
    const level = top.level + 1;
    if (this.beforeFirstCase()) {
      this.problem('switch-text', offset, `${BEFORE_CASE} a block does.`);
    } else if (top.kind !== 'root' && !this.settings.nestedBlocks) {
      this.problem('nested-block', offset, 'A block stands in a block\'s branch, and nestedBlocks is off.');
    } else if (level > this.settings.maxNestedLevel) {
      this.problem('nested-level', offset, `This block is at level ${level}, past maxNestedLevel, ${this.settings.maxNestedLevel}.`);
    }
    // After a problem the frame still opens, and its node is built for no template.
    const macro = macros?.[0] as CompiledMacro;
    let frame: Frame;
    if (kind === 'if') {
      const branches = [{ condition: macro, children: [] as Children }];
      frame = { kind: 'if', level, offset, branches, into: branches[0].children, sawElse: false };
      top.into?.push({ kind: 'if', offset, branches });
    } else {
      const cases: { values?: readonly CompiledMacro[]; children: Children }[] = [];
      frame = { kind: 'switch', level, offset, cases, into: undefined, sawDefault: false, textReported: false };
      top.into?.push({ kind: 'switch', offset, subject: macro, cases });
    }
    this.stack.push(frame);
  }

  private ifBranch(name: 'elseif' | 'else', offset: number, macros: readonly CompiledMacro[] | undefined): void {
    const top = this.top;
    if (top.kind !== 'if') {
      this.problem('stray-tag', offset, `#${name} stands outside an #if.`);
      return;
    }
    if (top.sawElse) {
      this.problem('branch-order', offset, `#${name} comes after #else, which is an #if's last branch.`);
      return;
    }
    const branch = name === 'else' ? { children: [] as Children } : { condition: macros?.[0] as CompiledMacro, children: [] as Children };
    top.branches.push(branch);
    top.into = branch.children;
    top.sawElse = name === 'else';
  }

  private switchCase(name: 'case' | 'default', offset: number, macros: readonly CompiledMacro[] | undefined): void {
    const top = this.top;
    if (top.kind !== 'switch') {
      this.problem('stray-tag', offset, `#${name} stands outside a #switch.`);
      return;
    }
    if (top.sawDefault) {
      this.problem('branch-order', offset, `#${name} comes after #default, which is a #switch's last branch.`);
      return;
    }
    const entry =
      name === 'default'
        ? { children: [] as Children }
        : { values: macros as readonly CompiledMacro[], children: [] as Children };
    top.cases.push(entry);
    top.into = entry.children;
    top.sawDefault = name === 'default';
  }

  private close(kind: 'if' | 'switch', offset: number): void {
    const top = this.top;
    if (top.kind !== kind) {
      this.problem('stray-tag', offset, `/${kind} closes no open #${kind}.`);
      return;
    }
    if (top.kind === 'switch' && top.cases.length === 0) {
      this.problem('empty-switch', top.offset, '#switch has no #case and no #default.');
    }
    this.stack.pop();
  }
}
