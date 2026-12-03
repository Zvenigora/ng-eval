import { compileTemplate, compiledTemplateInternals, type TemplateNode } from './compile-template';
import { TEMPLATE_PROBLEM_CODES, type CompileTemplateOptions, type TemplateProblem } from './template';

// `compileTemplate` (docs/eval-template/plan.md § 3.2, § 3.4, Step 4). Every
// problem row asserts each problem's code, offset and message, in order
// (SR18), and names beside it the nearest valid template, which compiles.

const p = (code: string, offset: number, message: string): TemplateProblem => ({ code, offset, message });

const problemsOf = (text: string, options?: CompileTemplateOptions): readonly TemplateProblem[] => {
  const result = compileTemplate(text, options);
  return result.problems;
};

/** The compiled tree, each macro by its text, trimmed. Throws with the problems when it does not compile. */
const view = (text: string, options?: CompileTemplateOptions): unknown[] => {
  const result = compileTemplate(text, options);
  if (!result.ok) {
    throw new Error(`does not compile: ${JSON.stringify(result.problems)}`);
  }
  expect(result.problems).toEqual([]);
  const internals = compiledTemplateInternals(result.template);
  if (internals === undefined) {
    throw new Error('no internals');
  }
  return nodesView(internals.nodes);
};

const nodesView = (nodes: readonly TemplateNode[]): unknown[] =>
  nodes.map((node) => {
    switch (node.kind) {
      case 'text':
        return node.text;
      case 'value':
        return { [node.raw ? 'raw' : 'value']: node.macro.text.trim() };
      case 'if':
        return { if: node.branches.map((branch) => [branch.condition?.text.trim() ?? null, nodesView(branch.children)]) };
      case 'switch':
        return {
          switch: node.subject.text.trim(),
          cases: node.cases.map((c) => [c.values?.map((value) => value.text.trim()) ?? null, nodesView(c.children)]),
        };
    }
  });

const compiles = (text: string, options?: CompileTemplateOptions): void => {
  const result = compileTemplate(text, options);
  expect(result.problems).toEqual([]);
  expect(result.ok).toBe(true);
};

// Messages, as the rows read them.
const UNKNOWN = (tag: string) =>
  `${tag} is not a tag. The tags are #if, #elseif, #else, /if, #switch, #case, #default, /switch and #raw, in lowercase.`;
const NOT_PARSED = (message: string) => `The expression does not parse: ${message}.`;
const EMPTY = 'The expression is empty.';
const UNCLOSED_TAG = 'No }} closes this tag.';
const COMMA = 'A comma at a macro\'s top level separates the values of a #case, and stands nowhere else.';
const LINE_COMMENT = 'A macro holds a line comment, which this release refuses; a block comment, /* … */, is permitted.';
const STATEMENT = (type: string) => `A macro is one expression, and this one holds a ${type}.`;
const UNSUPPORTED = (type: string, message: string) =>
  `A macro is one expression, and this one holds a ${type}, which eval-core does not evaluate: ${message}.`;
const AWAIT = 'A macro holds an await, and a template renders synchronously.';
const ASYNC_FUNCTION = 'A macro holds an async function, and a template renders synchronously.';
const IMPORT = 'A macro holds an import(…), and a template renders synchronously.';
const PROTOTYPE = (name: string) => `A macro names no member of Object.prototype, and this one names ${name}.`;
const OUTSIDE_IF = (tag: string) => `#${tag} stands outside an #if.`;
const OUTSIDE_SWITCH = (tag: string) => `#${tag} stands outside a #switch.`;
const CLOSES_NONE = (name: string) => `/${name} closes no open #${name}.`;
const NEVER_CLOSED = (name: string) => `#${name} is never closed by /${name}.`;
const AFTER_ELSE = (tag: string) => `#${tag} comes after #else, which is an #if's last branch.`;
const AFTER_DEFAULT = (tag: string) => `#${tag} comes after #default, which is a #switch's last branch.`;
const EMPTY_SWITCH = '#switch has no #case and no #default.';
const SWITCH_TEXT = 'Between #switch and its first #case or #default only whitespace stands, and here text does.';
const SWITCH_MACRO = 'Between #switch and its first #case or #default only whitespace stands, and here a macro does.';
const TAG_TEXT = (tag: string) => `${tag} takes no expression, so }} follows it.`;
const NESTED_BLOCK = 'A block stands in a block\'s branch, and nestedBlocks is off.';
const NESTED_VALUE = 'A value macro stands in a block\'s branch, and nestedValues is off.';
const NESTED_LEVEL = (level: number, max: number) => `This block is at level ${level}, past maxNestedLevel, ${max}.`;
const TOO_MANY = (count: number) =>
  `The first ${count} problems are listed, as stopOnErrorCount says, and the rest of the text was not checked.`;
const TOO_MANY_ENDS = 'None of the first 100 possible ends of this tag closes one whole expression.';

/** One tag with four problems of what a macro holds. */
const MANY = '{{ (() => { let x = 1; })(await toString), b }}';

// ---------------------------------------------------------------------------
// T3's 65 templates (results/t3-compile.txt), with the three changes of Step 4
// ---------------------------------------------------------------------------

/** T3's rows that compile: 21 that rendered, 2 that threw at render, and § 8 q3's block comment. */
const T3_COMPILES: readonly (readonly [string, CompileTemplateOptions?])[] = [
  ['{{count}} {{item}}{{#if count != 1}}s{{/if}}'],
  ['{{numberName(count, language)}} pen{{#if count != 1}}s{{/if}}'],
  ['{{#if count == 1}}one pen{{#elseif count == 0}}none{{#else}}{{count}} pens{{/if}}'],
  ["{{#switch status}}{{#case 'new'}}New{{#case 'done', 'closed'}}Closed{{#default}}Unknown{{/switch}}"],
  ['[=#if vip]<b>Gold</b>[=#else]Standard[=/if]', { start: '[=', end: ']' }],
  ['{{ #if a }}yes{{ /if }}'],
  ['<%#if vip%>Gold<%#else%>Standard<%/if%> <% count % 2 %>', { start: '<%', end: '%>' }],
  ['\\{{count}}'],
  ['\\\\{{count}}'],
  ['\\\\\\{{count}}'],
  ['a\\b {{count}}'],
  ['a }} b'],
  ['{{#switch a}} \n {{#case 1}}one{{/switch}}'],
  ['{{#switch a}}{{#case (1, 2)}}two{{/switch}}'],
  ['{{ f(a, b) }}'],
  ['{{ [a, b].length }}'],
  ['{{ list.map(i => i * 2).join("-") }}'],
  ['{{ a.toString() }}'],
  ['{{ ({ valueOf: 1 }).valueOf }}'],
  ['{{ (/ab/).test(x) }}'],
  ['{{ a /* note */ }}'],
  ['{{#if a}}{{#if b}}x{{/if}}{{/if}}', { nestedBlocks: true }],
  ['{{ Q1:1 + 1 }}', { colonIdentifiers: true }],
  ['{{#if Q1:1 > 2}}big{{/if}}', { colonIdentifiers: true }],
];

/** T3's rows that give problems, by mapped code, each beside its nearest valid template. */
const T3_PROBLEMS: readonly (readonly [string, CompileTemplateOptions | undefined, readonly TemplateProblem[], string])[] = [
  ['{{ }}', undefined, [p('empty-expression', 3, EMPTY)], '{{ a }}'],
  ['{{ a', undefined, [p('unclosed-tag', 3, UNCLOSED_TAG)], '{{ a }}'],
  ['{{ a + }}', undefined, [p('parse-error', 7, NOT_PARSED('Unexpected token'))], '{{ a + b }}'],
  ['{{#IF a}}x{{/IF}}', undefined, [p('unknown-tag', 0, UNKNOWN('#IF')), p('unknown-tag', 10, UNKNOWN('/IF'))], '{{#if a}}x{{/if}}'],
  ['{{#each list}}x{{/each}}', undefined, [p('unknown-tag', 0, UNKNOWN('#each')), p('unknown-tag', 15, UNKNOWN('/each'))], '{{#if list}}x{{/if}}'],
  ['{{/if}}', undefined, [p('stray-tag', 0, CLOSES_NONE('if'))], '{{#if a}}{{/if}}'],
  ['{{#else}}', undefined, [p('stray-tag', 0, OUTSIDE_IF('else'))], '{{#if a}}{{#else}}{{/if}}'],
  ['{{#case 1}}', undefined, [p('stray-tag', 0, OUTSIDE_SWITCH('case'))], '{{#switch a}}{{#case 1}}{{/switch}}'],
  ['{{#if a}}x', undefined, [p('unclosed-block', 0, NEVER_CLOSED('if'))], '{{#if a}}x{{/if}}'],
  ['{{#if a}}x{{/switch}}', undefined, [p('stray-tag', 10, CLOSES_NONE('switch')), p('unclosed-block', 0, NEVER_CLOSED('if'))], '{{#if a}}x{{/if}}'],
  ['{{#switch a}} text {{#case 1}}one{{/switch}}', undefined, [p('switch-text', 13, SWITCH_TEXT)], '{{#switch a}}  {{#case 1}}one{{/switch}}'],
  ['{{#switch a}}{{b}}{{#case 1}}one{{/switch}}', undefined, [p('switch-text', 13, SWITCH_MACRO)], '{{#switch a}}{{#case 1}}{{b}}one{{/switch}}'],
  ['{{#switch a}}{{#default}}d{{#case 1}}one{{/switch}}', undefined, [p('branch-order', 26, AFTER_DEFAULT('case'))], '{{#switch a}}{{#case 1}}one{{#default}}d{{/switch}}'],
  ['{{#switch a}}{{#default}}d{{#default}}e{{/switch}}', undefined, [p('branch-order', 26, AFTER_DEFAULT('default'))], '{{#switch a}}{{#default}}de{{/switch}}'],
  ['{{#switch a}}{{/switch}}', undefined, [p('empty-switch', 0, EMPTY_SWITCH)], '{{#switch a}}{{#default}}{{/switch}}'],
  ['{{#if a}}x{{#else}}y{{#elseif b}}z{{/if}}', undefined, [p('branch-order', 20, AFTER_ELSE('elseif'))], '{{#if a}}x{{#elseif b}}z{{#else}}y{{/if}}'],
  ['{{#if a}}x{{#else}}y{{#else}}z{{/if}}', undefined, [p('branch-order', 20, AFTER_ELSE('else'))], '{{#if a}}x{{#else}}yz{{/if}}'],
  ['{{#else x}}', undefined, [p('tag-text', 8, TAG_TEXT('#else'))], '{{#if a}}{{#else}}x{{/if}}'],
  ['{{#if a}}x{{/if a}}', undefined, [p('tag-text', 16, TAG_TEXT('/if')), p('unclosed-block', 0, NEVER_CLOSED('if'))], '{{#if a}}x{{/if}}'],
  // Finding 18: the opener opens though its expression is a problem, so its close is no second problem.
  ['{{#if}}x{{/if}}', undefined, [p('empty-expression', 5, EMPTY)], '{{#if a}}x{{/if}}'],
  ['{{#raw}}', undefined, [p('empty-expression', 6, EMPTY)], '{{#raw a}}'],
  ['{{#case}}', undefined, [p('empty-expression', 7, EMPTY)], '{{#switch a}}{{#case 1}}{{/switch}}'],
  ['{{a, b}}', undefined, [p('comma', 3, COMMA)], '{{(a, b)}}'],
  ['{{#if a, b}}x{{/if}}', undefined, [p('comma', 7, COMMA)], '{{#if (a, b)}}x{{/if}}'],
  ['{{#switch a}}{{#case 1,}}one{{/switch}}', undefined, [p('parse-error', 23, NOT_PARSED('Unexpected token')), p('empty-switch', 0, EMPTY_SWITCH)], '{{#switch a}}{{#case 1}}one{{/switch}}'],
  ['{{ (() => { let y = 1; return y })() }}', undefined, [p('unsupported-statement', 3, UNSUPPORTED('ReturnStatement', 'Unsupported statement type: ReturnStatement'))], '{{ (() => 1)() }}'],
  ['{{ list.map(i => { i }) }}', undefined, [p('statement-not-allowed', 3, STATEMENT('BlockStatement'))], '{{ list.map(i => ({ i })) }}'],
  ['{{ await a }}', undefined, [p('async-expression', 3, AWAIT)], '{{ a }}'],
  ['{{ (async () => 1)() }}', undefined, [p('async-expression', 3, ASYNC_FUNCTION)], '{{ (() => 1)() }}'],
  ["{{ import('x') }}", undefined, [p('async-expression', 3, IMPORT)], "{{ load('x') }}"],
  ['{{ a; b }}', undefined, [p('parse-error', 4, NOT_PARSED('Unexpected token'))], '{{ a && b }}'],
  ['{{ toString }}', undefined, [p('prototype-name', 3, PROTOTYPE('toString'))], '{{ text }}'],
  ['{{ constructor }}', undefined, [p('prototype-name', 3, PROTOTYPE('constructor'))], '{{ builder }}'],
  ['{{ /ab/.test(x) }}', undefined, [p('unknown-tag', 0, UNKNOWN('/ab'))], '{{ (/ab/).test(x) }}'],
  // § 8 q3: the line comment keeps its problem, whose message now says so.
  ['{{ a // note\n }}', undefined, [p('line-comment', 5, LINE_COMMENT)], '{{ a /* note */ }}'],
  ['{{#if a}}{{#if b}}x{{/if}}{{/if}}', undefined, [p('nested-block', 9, NESTED_BLOCK)], '{{#if a && b}}x{{/if}}'],
  ['{{#if a}}{{count}}{{/if}}', { nestedValues: false }, [p('nested-value', 9, NESTED_VALUE)], '{{#if a}}count{{/if}}'],
  ['{{#if a}}{{#raw count}}{{/if}}', { nestedValues: false }, [p('nested-value', 9, NESTED_VALUE)], '{{#raw count}}'],
  // The wrong implementation that stops at the first problem passes every one-problem row.
  ['{{ a + }} {{#IF}} {{/if}} {{ b', undefined, [
    p('parse-error', 7, NOT_PARSED('Unexpected token')),
    p('unknown-tag', 10, UNKNOWN('#IF')),
    p('stray-tag', 18, CLOSES_NONE('if')),
    p('unclosed-tag', 29, UNCLOSED_TAG),
  ], '{{ a + c }} {{#if d}} {{/if}} {{ b }}'],
  // Finding 18: a host that forgot the option is told it may need it.
  ['{{ Q1:1 + 1 }}', undefined, [p('parse-error', 5, `${NOT_PARSED('Unexpected token')} If Q1:1 is a colon-joined name, compile with colonIdentifiers: true.`)], '{{ Q1 + 1 }}'],
  ['{{ flag ? Q1:1 : 0 }}', { colonIdentifiers: true }, [p('parse-error', 15, NOT_PARSED('Unexpected token: a colon-joined name in the consequent of a conditional needs parentheses: (Q1:1)'))], '{{ flag ? (Q1:1) : 0 }}'],
];

describe("T3's 65 templates", () => {
  it('are 65: 24 that compile and 41 that give problems', () => {
    expect(T3_COMPILES.length + T3_PROBLEMS.length).toBe(65);
  });

  // As objects: a one-element row would hand the test Jest's `done` as its options.
  it.each(T3_COMPILES.map(([text, options]) => ({ text, options })))('compiles $text', ({ text, options }) => {
    compiles(text, options);
  });

  describe.each(T3_PROBLEMS)('%p', (text, options, problems, valid) => {
    it('gives its problems, by code, offset and message, in order, and no template', () => {
      const result = compileTemplate(text, options);
      expect(result.problems).toEqual(problems);
      expect(result.ok).toBe(false);
      expect(result.template).toBeUndefined();
      expect(Object.keys(result).sort()).toEqual(['ok', 'problems']);
    });

    it(`has a nearest valid template, which compiles: ${JSON.stringify(valid)}`, () => {
      compiles(valid, options);
    });
  });
});

// ---------------------------------------------------------------------------
// The compiled tree
// ---------------------------------------------------------------------------

describe('the compiled tree', () => {
  it('holds text, value macros and #raw', () => {
    expect(view('Hi {{ name }}, {{#raw html}}!')).toEqual(['Hi ', { value: 'name' }, ', ', { raw: 'html' }, '!']);
  });

  it("reads Q38's backslashes: a pair prints one, and an odd one left escapes start", () => {
    expect(view('\\{{count}}')).toEqual(['{{count}}']);
    expect(view('\\\\{{count}}')).toEqual(['\\', { value: 'count' }]);
    expect(view('\\\\\\{{count}}')).toEqual(['\\{{count}}']);
    expect(view('a\\b {{count}}')).toEqual(['a\\b ', { value: 'count' }]);
    expect(view('\\[= x ]', { start: '[=', end: ']' })).toEqual(['[= x ]']);
  });

  it('reads an end outside a tag as text (Q31)', () => {
    expect(view('a }} b')).toEqual(['a }} b']);
  });

  it('holds an #if with its branches, each condition compiled', () => {
    expect(view('{{#if a}}x{{#elseif b}}y{{#else}}z{{/if}}')).toEqual([
      { if: [['a', ['x']], ['b', ['y']], [null, ['z']]] },
    ]);
  });

  it('holds a #switch, drops the whitespace before its first #case, and splits a #case at its top-level commas', () => {
    expect(view("{{#switch s}} \n {{#case 'a', (1, 2)}}A{{#case 3}}B{{#default}}D{{/switch}}")).toEqual([
      { switch: 's', cases: [[["'a'", '(1, 2)'], ['A']], [['3'], ['B']], [null, ['D']]] },
    ]);
  });

  it('nests a block with nestedBlocks on', () => {
    expect(view('{{#if a}}{{#switch b}}{{#case 1}}{{c}}{{/switch}}{{/if}}', { nestedBlocks: true })).toEqual([
      { if: [['a', [{ switch: 'b', cases: [[['1'], [{ value: 'c' }]]] }]]] },
    ]);
  });

  it('is a frozen handle with no field of its own', () => {
    const result = compileTemplate('{{ a }}');
    expect(result.ok).toBe(true);
    expect(Object.isFrozen(result.template)).toBe(true);
    expect(Reflect.ownKeys(result.template as object)).toEqual([]);
    expect(compiledTemplateInternals({} as never)).toBeUndefined();
  });

  it('gives an empty template one empty tree', () => {
    expect(view('')).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// The scan's three wrong implementations (Step 4)
// ---------------------------------------------------------------------------

describe("the scan's wrong implementations", () => {
  it('skips whitespace before a tag name', () => {
    expect(view('{{ #if a }}yes{{ /if }}')).toEqual([{ if: [['a', ['yes']]] }]);
    expect(view('{{\n#raw a}}')).toEqual([{ raw: 'a' }]);
  });

  it('asks the parser for a line comment, not the text for //', () => {
    expect(view("{{ 'http://x' }}")).toEqual([{ value: "'http://x'" }]);
    expect(view('{{ a /* // */ }}')).toEqual([{ value: 'a /* // */' }]);
    expect(problemsOf('{{ a <!-- c\n }}')).toEqual([p('line-comment', 5, LINE_COMMENT)]);
  });
});

// ---------------------------------------------------------------------------
// § 3.4's refusals not in T3, and the readings of Step 4's Outcome
// ---------------------------------------------------------------------------

describe('what a macro may not hold', () => {
  const rows: readonly (readonly [string, readonly TemplateProblem[], string])[] = [
    // One statement problem per macro: eval-core's refusal when it has one (reading 1).
    ['{{ (() => { while (a) {} })() }}', [p('unsupported-statement', 3, UNSUPPORTED('WhileStatement', 'Unsupported statement type: WhileStatement'))], '{{ (() => a)() }}'],
    ['{{ (() => { var y = 1; })() }}', [p('unsupported-statement', 3, UNSUPPORTED('VariableDeclaration', 'Unsupported variable declaration kind: var'))], '{{ (() => 1)() }}'],
    ['{{ (() => { let y = 1; y; })() }}', [p('statement-not-allowed', 3, STATEMENT('BlockStatement'))], '{{ ((y) => y)(1) }}'],
    ['{{ (async function () { return 1; }) }}', [
      p('unsupported-statement', 3, UNSUPPORTED('ReturnStatement', 'Unsupported statement type: ReturnStatement')),
      p('async-expression', 3, ASYNC_FUNCTION),
    ], '{{ (() => 1) }}'],
    ['{{ await a + (async () => b)() + import(c) }}', [
      p('async-expression', 3, AWAIT),
      p('async-expression', 3, ASYNC_FUNCTION),
      p('async-expression', 3, IMPORT),
    ], '{{ a + (() => b)() + load(c) }}'],
    ['{{ valueOf + toString + valueOf }}', [p('prototype-name', 3, PROTOTYPE('valueOf')), p('prototype-name', 3, PROTOTYPE('toString'))], '{{ value + text }}'],
    ['{{ ({ hasOwnProperty }) }}', [p('prototype-name', 3, PROTOTYPE('hasOwnProperty'))], '{{ ({ hasOwnProperty: has }) }}'],
    // A shorthand key and a name in brackets are refused; a key with a colon and a name after a `.` are not.
    ['{{ ({ toString }) }}', [p('prototype-name', 3, PROTOTYPE('toString'))], '{{ ({ toString: 1 }) }}'],
    ['{{ a[toString] }}', [p('prototype-name', 3, PROTOTYPE('toString'))], '{{ a.toString }}'],
    ['{{ ((isPrototypeOf) => 1)(2) }}', [p('prototype-name', 3, PROTOTYPE('isPrototypeOf'))], '{{ ((x) => 1)(2) }}'],
    ['{{ __proto__ }}', [p('prototype-name', 3, PROTOTYPE('__proto__'))], '{{ a.__proto }}'],
    // At a named tag, the expression starts after the name and its whitespace.
    ['{{#if  await a}}x{{/if}}', [p('async-expression', 7, AWAIT)], '{{#if  a}}x{{/if}}'],
    ['{{#if  a', [p('unclosed-tag', 7, UNCLOSED_TAG)], '{{#if  a}}{{/if}}'],
    // An empty expression's offset is where the first end after it starts. (A
    // value macro cannot start with a comment: `{{ /*` is a close tag, reading 9.)
    ['{{#raw /* c */ }}', [p('empty-expression', 15, EMPTY)], '{{#raw /* c */ a }}'],
    // Problems in one tag, in order: the comma, the statement, the async forms, the names.
    [MANY, [
      p('comma', MANY.indexOf(', b'), COMMA),
      p('statement-not-allowed', 3, STATEMENT('BlockStatement')),
      p('async-expression', 3, AWAIT),
      p('prototype-name', 3, PROTOTYPE('toString')),
    ], '{{ (() => x)() }}'],
  ];

  describe.each(rows)('%p', (text, problems, valid) => {
    it('gives its problems', () => {
      expect(problemsOf(text)).toEqual(problems);
    });

    it(`has a nearest valid template, which compiles: ${JSON.stringify(valid)}`, () => {
      compiles(valid);
    });
  });

  it('reads a value macro that starts with a comment as a close tag (reading 9)', () => {
    expect(problemsOf('{{ /* c */ a }}')).toEqual([p('unknown-tag', 0, UNKNOWN('/'))]);
    // The nearest valid template: the comment after the expression.
    compiles('{{ a /* c */ }}');
  });

  it('names no prototype member read as a member, or as a key, as T3 rows do', () => {
    compiles('{{ a.constructor + a["valueOf"] + ({ toString: 1 }).toString }}');
  });

  it('counts an offset in UTF-16 code units, a surrogate pair as two', () => {
    expect(problemsOf('😀{{ a + }}')).toEqual([p('parse-error', 9, NOT_PARSED('Unexpected token'))]);
    // The nearest valid template.
    compiles('😀{{ a + b }}');
  });

  it('reads acorn\'s own stack message as a parse-error', () => {
    const problems = problemsOf(`{{ ${'('.repeat(5000)}a${')'.repeat(5000)} }}`);
    // Whether acorn's message or a RangeError stops the parse depends on the
    // host's stack (step 3's M1); each is a parse-error, with its own message.
    expect(problems).toHaveLength(1);
    expect(problems[0].code).toBe('parse-error');
    expect([NOT_PARSED('Not enough stack space to parse input'), 'The expression nests too deeply to parse.']).toContain(
      problems[0].message
    );
  });

  it('gives the colonIdentifiers hint only beside a name, a colon and a name character', () => {
    expect(problemsOf('{{ x:1 }}')).toEqual([
      p('parse-error', 4, `${NOT_PARSED('Unexpected token')} If x:1 is a colon-joined name, compile with colonIdentifiers: true.`),
    ]);
    expect(problemsOf('{{ a ? b : }}')).toEqual([p('parse-error', 11, NOT_PARSED('Unexpected token'))]);
    expect(problemsOf('{{ x: }}')).toEqual([p('parse-error', 4, NOT_PARSED('Unexpected token'))]);
    expect(problemsOf('{{ x:1 }}', { colonIdentifiers: true })).toEqual([]);
  });
});

describe('the tags and the blocks', () => {
  const rows: readonly (readonly [string, CompileTemplateOptions | undefined, readonly TemplateProblem[], string])[] = [
    ['{{#}}', undefined, [p('unknown-tag', 0, UNKNOWN('#'))], '{{#raw a}}'],
    ['{{/raw}}', undefined, [p('unknown-tag', 0, UNKNOWN('/raw'))], '{{#raw a}}'],
    ['{{#ifa}}x{{/if}}', undefined, [p('unknown-tag', 0, UNKNOWN('#ifa')), p('stray-tag', 9, CLOSES_NONE('if'))], '{{#if a}}x{{/if}}'],
    ['{{#elseif a}}', undefined, [p('stray-tag', 0, OUTSIDE_IF('elseif'))], '{{#if b}}{{#elseif a}}{{/if}}'],
    ['{{#default}}', undefined, [p('stray-tag', 0, OUTSIDE_SWITCH('default'))], '{{#switch a}}{{#default}}{{/switch}}'],
    ['{{#switch a}}{{#case 1}}{{/if}}{{/switch}}', undefined, [p('stray-tag', 24, CLOSES_NONE('if'))], '{{#switch a}}{{#case 1}}{{/switch}}'],
    ['{{#switch a}}', undefined, [p('unclosed-block', 0, NEVER_CLOSED('switch'))], '{{#switch a}}{{#default}}{{/switch}}'],
    ['{{#if a}}{{#else}}{{#case 1}}{{/if}}', undefined, [p('stray-tag', 18, OUTSIDE_SWITCH('case'))], '{{#if a}}{{#else}}{{/if}}'],
    ['{{/switch x}}', undefined, [p('tag-text', 10, TAG_TEXT('/switch'))], '{{#switch x}}{{#default}}{{/switch}}'],
    ['{{#default', undefined, [p('tag-text', 10, TAG_TEXT('#default'))], '{{#switch a}}{{#default}}{{/switch}}'],
    // Each tag that takes no expression, with text after its name and with no end after it.
    ['{{#default x}}', undefined, [p('tag-text', 11, TAG_TEXT('#default'))], '{{#switch a}}{{#default}}x{{/switch}}'],
    ['{{#else', undefined, [p('tag-text', 7, TAG_TEXT('#else'))], '{{#if a}}{{#else}}{{/if}}'],
    ['{{/if', undefined, [p('tag-text', 5, TAG_TEXT('/if'))], '{{#if a}}{{/if}}'],
    ['{{/switch', undefined, [p('tag-text', 9, TAG_TEXT('/switch'))], '{{#switch a}}{{#default}}{{/switch}}'],
    // A macro that starts with `/` is read as a close tag, so `/if` and `/switch` take no expression.
    ['{{ /if/.test(s) }}', undefined, [p('tag-text', 6, TAG_TEXT('/if'))], '{{ (/if/).test(s) }}'],
    ['{{ /switch/.test(s) }}', undefined, [p('tag-text', 10, TAG_TEXT('/switch'))], '{{ (/switch/).test(s) }}'],
    // A block before the first #case is the switch-text problem alone.
    ['{{#switch a}}{{#if b}}x{{/if}}{{#case 1}}{{/switch}}', undefined, [p('switch-text', 13, 'Between #switch and its first #case or #default only whitespace stands, and here a block does.')], '{{#switch a}}{{#case 1}}{{/switch}}'],
    // Text before the first #case is one problem however it is split.
    ['{{#switch a}} x \\{{ y {{#case 1}}{{/switch}}', undefined, [p('switch-text', 13, SWITCH_TEXT)], '{{#switch a}}{{#case 1}} x \\{{ y {{/switch}}'],
    // The text after a tag with a problem is that tag's, past an escaped start, and is not read again.
    ['{{#switch a}}{{#case 1,}}x \\{{ y {{/switch}}', undefined, [p('parse-error', 23, NOT_PARSED('Unexpected token')), p('empty-switch', 0, EMPTY_SWITCH)], '{{#switch a}}{{#case 1}}x \\{{ y {{/switch}}'],
    // An unclosed opener does not open, so it is one problem, not two.
    ['{{#if a', undefined, [p('unclosed-tag', 6, UNCLOSED_TAG)], '{{#if a}}{{/if}}'],
    ['{{#raw a', undefined, [p('unclosed-tag', 7, UNCLOSED_TAG)], '{{#raw a}}'],
    ['{{#case 1', undefined, [p('unclosed-tag', 8, UNCLOSED_TAG)], '{{#switch b}}{{#case 1}}{{/switch}}'],
  ];

  describe.each(rows)('%p', (text, options, problems, valid) => {
    it('gives its problems', () => {
      expect(problemsOf(text, options)).toEqual(problems);
    });

    it(`has a nearest valid template, which compiles: ${JSON.stringify(valid)}`, () => {
      compiles(valid, options);
    });
  });
});

// ---------------------------------------------------------------------------
// Each option a leg (SR19)
// ---------------------------------------------------------------------------

describe('each option a leg', () => {
  it('reads both delimiters set, and refuses under them as under the defaults', () => {
    const options = { start: '[=', end: ']' };
    expect(view('[= a ] and {{ b }}', options)).toEqual([{ value: 'a' }, ' and {{ b }}']);
    expect(problemsOf('[= a + ]', options)).toEqual([p('parse-error', 7, NOT_PARSED('Unexpected token'))]);
    expect(problemsOf('[= a', options)).toEqual([p('unclosed-tag', 3, 'No ] closes this tag.')]);
    expect(problemsOf('[=#else x]', options)).toEqual([p('tag-text', 8, '#else takes no expression, so ] follows it.')]);
  });

  it('reads colonIdentifiers off and on', () => {
    expect(problemsOf('{{ Q1:1 }}')[0].code).toBe('parse-error');
    expect(view('{{ Q1:1 }}', { colonIdentifiers: true })).toEqual([{ value: 'Q1:1' }]);
  });

  it('reads nestedBlocks off and on', () => {
    const text = '{{#if a}}{{#if b}}x{{/if}}{{/if}}';
    expect(problemsOf(text, { nestedBlocks: false })).toEqual([p('nested-block', 9, NESTED_BLOCK)]);
    compiles(text, { nestedBlocks: true });
  });

  it('reads nestedValues on and off', () => {
    const text = '{{#if a}}{{b}}{{/if}}';
    compiles(text, { nestedValues: true });
    expect(problemsOf(text, { nestedValues: false })).toEqual([p('nested-value', 9, NESTED_VALUE)]);
    compiles('{{b}}', { nestedValues: false });
  });

  it('reads caseInsensitive as nothing at compile time: {{#IF a}} is still an unknown tag (Q39)', () => {
    const problems = [p('unknown-tag', 0, UNKNOWN('#IF')), p('unknown-tag', 10, UNKNOWN('/IF'))];
    expect(problemsOf('{{#IF a}}x{{/IF}}', { caseInsensitive: true })).toEqual(problems);
    expect(problemsOf('{{#IF a}}x{{/IF}}', { caseInsensitive: false })).toEqual(problems);
  });

  it('reads contextReadOnly as nothing at compile time: {{ x = 5 }} compiles under either value', () => {
    expect(view('{{ x = 5 }}', { contextReadOnly: true })).toEqual([{ value: 'x = 5' }]);
    expect(view('{{ x = 5 }}', { contextReadOnly: false })).toEqual([{ value: 'x = 5' }]);
  });

  it('reads output as nothing at compile time', () => {
    expect(view('{{ a }}', { output: 'text' })).toEqual(view('{{ a }}', { output: 'html' }));
  });
});

// ---------------------------------------------------------------------------
// § 8 q5's three bounds, each at the bound and past it
// ---------------------------------------------------------------------------

describe('the bounds', () => {
  const unknownTags = (n: number) => '{{#x}}'.repeat(n);
  const unknownAt = (n: number) => Array.from({ length: n }, (_, index) => p('unknown-tag', index * 6, UNKNOWN('#x')));

  it('stopOnErrorCount at its default: 100 problems are listed, and nothing more', () => {
    expect(problemsOf(unknownTags(100))).toEqual(unknownAt(100));
  });

  it('stopOnErrorCount at its default: the 101st is the one that says the rest was not checked', () => {
    expect(problemsOf(unknownTags(101))).toEqual([...unknownAt(100), p('too-many-problems', 600, TOO_MANY(100))]);
    expect(problemsOf(unknownTags(150))).toEqual([...unknownAt(100), p('too-many-problems', 600, TOO_MANY(100))]);
  });

  it('stopOnErrorCount set: at it, and past it', () => {
    expect(problemsOf(unknownTags(3), { stopOnErrorCount: 3 })).toEqual(unknownAt(3));
    expect(problemsOf(unknownTags(4), { stopOnErrorCount: 3 })).toEqual([...unknownAt(3), p('too-many-problems', 18, TOO_MANY(3))]);
  });

  it('stopOnErrorCount counts the unclosed blocks found at the end, and stops before the rest', () => {
    expect(problemsOf('{{#if a}}{{#x}}{{#y}}', { stopOnErrorCount: 2, nestedBlocks: true })).toEqual([
      p('unknown-tag', 9, UNKNOWN('#x')),
      p('unknown-tag', 15, UNKNOWN('#y')),
      p('too-many-problems', 0, TOO_MANY(2)),
    ]);
  });

  it('stopOnErrorCount stops inside one tag\'s problems', () => {
    expect(problemsOf(MANY, { stopOnErrorCount: 2 })).toEqual([
      p('comma', MANY.indexOf(', b'), COMMA),
      p('statement-not-allowed', 3, STATEMENT('BlockStatement')),
      p('too-many-problems', 3, TOO_MANY(2)),
    ]);
  });

  // `+` as `end`: each `+` is a candidate, and only the last closes the expression.
  const h5 = (n: number) => '{{ x ? ' + '1 + '.repeat(n) + '1 : 0 +';

  it('candidate ends at 100: the 100th confirms', () => {
    expect(view(h5(99), { end: '+' })).toHaveLength(1);
  });

  it('candidate ends past 100: the too-many-ends problem, at the expression\'s start', () => {
    expect(problemsOf(h5(100), { end: '+' })).toEqual([p('too-many-ends', 3, TOO_MANY_ENDS)]);
  });

  const nest = (depth: number) => '{{#if a}}'.repeat(depth) + 'x' + '{{/if}}'.repeat(depth);

  it('maxNestedLevel at its default of 2: two levels compile', () => {
    compiles(nest(2), { nestedBlocks: true });
  });

  it('maxNestedLevel at its default of 2: the third level is a problem, at its tag', () => {
    expect(problemsOf(nest(3), { nestedBlocks: true })).toEqual([p('nested-level', 18, NESTED_LEVEL(3, 2))]);
  });

  it('maxNestedLevel set: at it, and past it', () => {
    compiles(nest(4), { nestedBlocks: true, maxNestedLevel: 4 });
    expect(problemsOf(nest(5), { nestedBlocks: true, maxNestedLevel: 4 })).toEqual([p('nested-level', 36, NESTED_LEVEL(5, 4))]);
    expect(problemsOf(nest(3), { nestedBlocks: true, maxNestedLevel: 1 })).toEqual([
      p('nested-level', 9, NESTED_LEVEL(2, 1)),
      p('nested-level', 18, NESTED_LEVEL(3, 1)),
    ]);
  });

  it('maxNestedLevel counts a #switch as a level, and a value macro as none', () => {
    compiles('{{#if a}}{{#switch b}}{{#case 1}}{{c}}{{/switch}}{{/if}}', { nestedBlocks: true, maxNestedLevel: 2 });
    expect(problemsOf('{{#switch a}}{{#case 1}}{{#if b}}{{/if}}{{/switch}}', { nestedBlocks: true, maxNestedLevel: 1 })).toEqual([
      p('nested-level', 24, NESTED_LEVEL(2, 1)),
    ]);
  });

  it('with nestedBlocks off, a nested block is the nestedBlocks problem, whatever maxNestedLevel says', () => {
    expect(problemsOf(nest(2), { nestedBlocks: false, maxNestedLevel: 5 })).toEqual([p('nested-block', 9, NESTED_BLOCK)]);
  });
});

describe('the codes', () => {
  it('gives only codes the list holds', () => {
    // Every code a row above asserts is in the list; the README case compares the list with the README.
    const used = new Set<string>([
      'parse-error', 'empty-expression', 'unclosed-tag', 'too-many-ends', 'unknown-tag', 'tag-text',
      'comma', 'line-comment', 'statement-not-allowed', 'unsupported-statement', 'async-expression',
      'prototype-name', 'stray-tag', 'unclosed-block', 'branch-order', 'empty-switch', 'switch-text',
      'nested-block', 'nested-value', 'nested-level', 'too-many-problems',
    ]);
    expect([...TEMPLATE_PROBLEM_CODES].sort()).toEqual([...used].sort());
  });
});
