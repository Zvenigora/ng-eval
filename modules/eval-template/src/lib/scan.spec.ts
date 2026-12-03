import { scanTemplate, type ScanItem } from './scan';
import { DEFAULT_SETTINGS, type TemplateSettings } from './template-options';

// § 3.2's scan, as the items it gives `compileTemplate`: text, tags, and the
// problems found in a tag, in the order of the text. The block structure is
// `compile-template.ts`', and its rows are there.

const items = (text: string, settings: Partial<TemplateSettings> = {}): unknown[] =>
  [...scanTemplate(text, { ...DEFAULT_SETTINGS, ...settings })].map(summary);

/** An item with its compiled macros given by their texts. */
const summary = (item: ScanItem): unknown => {
  switch (item.kind) {
    case 'tag':
      return {
        tag: item.name,
        offset: item.offset,
        resumed: item.resumed,
        macros: item.macros?.map((macro) => [macro.offset, macro.text]),
      };
    case 'macro-end-problem':
      return { macroEnd: item.problem.code, offset: item.problem.offset, expressionStart: item.expressionStart };
    case 'problem':
      return { problem: item.code, offset: item.offset };
    case 'text':
      return { text: item.text, offset: item.offset, afterProblem: item.afterProblem };
  }
};

describe('scanTemplate', () => {
  it('gives text and value macros, each macro with its offset and text', () => {
    expect(items('a {{ b }} c')).toEqual([
      { text: 'a ', offset: 0, afterProblem: false },
      { tag: 'value', offset: 2, resumed: false, macros: [[5, 'b ']] },
      { text: ' c', offset: 9, afterProblem: false },
    ]);
  });

  it('reads backslashes before start: a pair is one, and an odd one left makes start text', () => {
    expect(items('\\\\\\{{a}}')).toEqual([{ text: '\\{{', offset: 0, afterProblem: false }, { text: 'a}}', offset: 5, afterProblem: false }]);
    expect(items('x\\\\{{a}}')).toEqual([
      { text: 'x\\', offset: 0, afterProblem: false },
      { tag: 'value', offset: 3, resumed: false, macros: [[5, 'a']] },
    ]);
  });

  it('skips whitespace before a mark and after a name', () => {
    expect(items('{{ \n #if   a}}{{ /if }}')).toEqual([
      { tag: 'if', offset: 0, resumed: false, macros: [[11, 'a']] },
      { tag: '/if', offset: 14, resumed: false, macros: [] },
    ]);
  });

  it('splits a #case at its top-level commas, each value with its own text and offset', () => {
    expect(items("{{#case 'a', (1, 2) }}")).toEqual([
      { tag: 'case', offset: 0, resumed: false, macros: [[8, "'a'"], [12, ' (1, 2) ']] },
    ]);
  });

  it('resumes after the start of a tag with a problem, and marks the text that follows', () => {
    expect(items('{{#x}} a')).toEqual([
      { problem: 'unknown-tag', offset: 0 },
      { text: '#x}} a', offset: 2, afterProblem: true },
    ]);
  });

  it('gives a tag whose expression is a problem as resumed, with no macro', () => {
    expect(items('{{#if}}')).toEqual([
      { macroEnd: 'empty', offset: 5, expressionStart: 5 },
      { tag: 'if', offset: 0, resumed: true, macros: undefined },
      { text: '#if}}', offset: 2, afterProblem: true },
    ]);
  });

  it('gives no tag for one that is never closed', () => {
    expect(items('{{#if a')).toEqual([
      { macroEnd: 'unclosed', offset: 6, expressionStart: 6 },
      { text: '#if a', offset: 2, afterProblem: true },
    ]);
  });

  it('gives a tag whose macro holds a problem as not resumed, with no macro, and goes on after it', () => {
    expect(items('{{ toString }}x')).toEqual([
      { problem: 'prototype-name', offset: 3 },
      { tag: 'value', offset: 0, resumed: false, macros: undefined },
      { text: 'x', offset: 14, afterProblem: false },
    ]);
  });

  it('gives a comma as a problem outside #case, and goes on', () => {
    expect(items('{{#if a, b}}')).toEqual([
      { problem: 'comma', offset: 7 },
      { tag: 'if', offset: 0, resumed: false, macros: undefined },
    ]);
  });

  it('resumes after a line comment', () => {
    expect(items('{{ a // c\n}}')).toEqual([
      { problem: 'line-comment', offset: 5 },
      { tag: 'value', offset: 0, resumed: true, macros: undefined },
      { text: ' a // c\n}}', offset: 2, afterProblem: true },
    ]);
  });

  it('reads the delimiters it is given', () => {
    expect(items('<% a %>{{ b }}', { start: '<%', end: '%>' })).toEqual([
      { tag: 'value', offset: 0, resumed: false, macros: [[3, 'a ']] },
      { text: '{{ b }}', offset: 7, afterProblem: false },
    ]);
  });
});
