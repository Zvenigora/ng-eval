import { compile, findUnsupportedStatement, type stateCallback } from '@zvenigora/ng-eval-core';
import { fullAncestor } from 'acorn-walk';
import { findMacroEnd, type MacroEndProblem } from './macro-end';
import type { TemplateProblemCode } from './template';
import type { TemplateSettings } from './template-options';
import type { ExpressionNode } from './whole-expression';

// § 3.2's scan (docs/eval-template/plan.md), one pass over the text, and what
// § 3.4 says a macro may not hold. It gives `compileTemplate` the text, each
// tag with its expressions compiled, and each problem found in a tag, in the
// order of the text; the blocks, and their problems, are
// `compile-template.ts`'. A problem from § 3.3's search is given as
// `findMacroEnd` returned it, and `compile-template.ts` maps its code. Nothing
// here is exported from the package.

/** A tag's name: a value macro has none, and a close keeps its `/`. */
export type TagName = 'value' | 'raw' | 'if' | 'elseif' | 'else' | 'switch' | 'case' | 'default' | '/if' | '/switch';

/** The tags, by mark and name as written: lowercase under every option (Q39). */
const TAGS: ReadonlyMap<string, TagName> = new Map<string, TagName>([
  ['#raw', 'raw'],
  ['#if', 'if'],
  ['#elseif', 'elseif'],
  ['#else', 'else'],
  ['/if', '/if'],
  ['#switch', 'switch'],
  ['#case', 'case'],
  ['#default', 'default'],
  ['/switch', '/switch'],
]);

/** The tags that take no expression: after whitespace, `end` (Q40). */
const BARE: ReadonlySet<TagName> = new Set<TagName>(['else', 'default', '/if', '/switch']);

/** An expression, parsed once and compiled once. */
export interface CompiledMacro {
  /** Where its text starts in the template. */
  readonly offset: number;
  readonly text: string;
  readonly run: stateCallback;
}

export type ScanItem =
  | {
      readonly kind: 'text';
      readonly text: string;
      readonly offset: number;
      /** The text after a tag with a problem, from that tag's `start` to the next tag, past any escaped `start`. */
      readonly afterProblem: boolean;
    }
  | { readonly kind: 'problem'; readonly code: TemplateProblemCode; readonly offset: number; readonly message: string }
  | { readonly kind: 'macro-end-problem'; readonly problem: MacroEndProblem; readonly expressionStart: number }
  | {
      readonly kind: 'tag';
      readonly name: TagName;
      /** Where its `start` is. */
      readonly offset: number;
      /**
       * The scan resumed after this tag's `start`: its expression is a
       * problem. Only an opener still counts, so that its close is no second
       * problem (finding 18).
       */
      readonly resumed: boolean;
      /** Its expressions, each `#case` value apart; none for a bare tag; `undefined` after a problem. */
      readonly macros: readonly CompiledMacro[] | undefined;
    };

type Problem = Extract<ScanItem, { kind: 'problem' }>;

const problem = (code: TemplateProblemCode, offset: number, message: string): Problem => ({
  kind: 'problem',
  code,
  offset,
  message,
});

const BACKSLASH = 0x5c;

/** The items of `text`, in order. */
export function* scanTemplate(text: string, settings: TemplateSettings): Generator<ScanItem, void, undefined> {
  const { start, end, colonIdentifiers } = settings;
  let pos = 0;
  let afterProblem = false;

  for (;;) {
    const at = text.indexOf(start, pos);
    if (at === -1) {
      if (pos < text.length) {
        yield { kind: 'text', text: text.slice(pos), offset: pos, afterProblem };
      }
      return;
    }

    // Q38: each pair of backslashes before `start` is one backslash of text,
    // and one left over makes `start` text.
    let count = 0;
    while (at - count - 1 >= pos && text.charCodeAt(at - count - 1) === BACKSLASH) {
      count++;
    }
    const before = text.slice(pos, at - count) + '\\'.repeat(count >> 1);
    const escaped = count % 2 === 1;
    const leading = escaped ? before + start : before;
    if (leading !== '') {
      yield { kind: 'text', text: leading, offset: pos, afterProblem };
    }
    if (escaped) {
      // An escaped `start` is text: the text after a problem goes on to the next real tag.
      pos = at + start.length;
      continue;
    }
    afterProblem = false;

    const from = at + start.length;
    // After a problem, the scan resumes directly after this tag's `start`.
    const resume = (): void => {
      pos = from;
      afterProblem = true;
    };

    // A mark and a name, after any whitespace; or neither, a value macro.
    let cursor = skipWhitespace(text, from);
    const mark = text.charAt(cursor);
    let name: TagName = 'value';
    if (mark === '#' || mark === '/') {
      const word = /[A-Za-z]*/y;
      word.lastIndex = cursor + 1;
      const letters = (word.exec(text) as RegExpExecArray)[0];
      const known = TAGS.get(mark + letters);
      if (known === undefined) {
        yield problem(
          'unknown-tag',
          at,
          `${mark}${letters} is not a tag. The tags are #if, #elseif, #else, /if, #switch, #case, #default, ` +
          `/switch and #raw, in lowercase.`
        );
        resume();
        continue;
      }
      name = known;
      cursor += 1 + letters.length;
    }

    if (BARE.has(name)) {
      const close = skipWhitespace(text, cursor);
      if (!text.startsWith(end, close)) {
        yield problem('tag-text', close, `${mark}${name.replace('/', '')} takes no expression, so ${end} follows it.`);
        resume();
        continue;
      }
      yield { kind: 'tag', name, offset: at, resumed: false, macros: [] };
      pos = close + end.length;
      continue;
    }

    // The expression starts after the whitespace that follows `start` or the name.
    const expressionStart = skipWhitespace(text, cursor);
    const found = findMacroEnd(text, expressionStart, end, colonIdentifiers);
    if (!found.ok) {
      yield { kind: 'macro-end-problem', problem: found.problem, expressionStart };
      // A tag never closed is no tag, so an opener does not open (no close can follow it).
      if (found.problem.code !== 'unclosed') {
        yield { kind: 'tag', name, offset: at, resumed: true, macros: undefined };
      }
      resume();
      continue;
    }

    // § 8 q3: a line comment is a problem, a block comment is not; the parser says which.
    const lineComment = found.comments.find((comment) => !comment.block);
    if (lineComment !== undefined) {
      yield problem(
        'line-comment',
        lineComment.start,
        'A macro holds a line comment, which this release refuses; a block comment, /* … */, is permitted.'
      );
      yield { kind: 'tag', name, offset: at, resumed: true, macros: undefined };
      resume();
      continue;
    }

    const problems: Problem[] = [];
    // Q35: a top-level comma separates `#case` values, and stands nowhere else.
    if (name !== 'case' && found.commas.length > 0) {
      problems.push(
        problem('comma', found.commas[0], 'A comma at a macro\'s top level separates the values of a #case, and stands nowhere else.')
      );
    }
    for (const item of problems) {
      yield item;
    }

    let held: readonly Problem[];
    try {
      held = whatItHolds(found.expression, expressionStart);
    } catch (error) {
      if (!(error instanceof RangeError)) {
        throw error;
      }
      yield problem('parse-error', expressionStart, 'The expression nests too deeply to check.');
      yield { kind: 'tag', name, offset: at, resumed: true, macros: undefined };
      resume();
      continue;
    }
    for (const item of held) {
      yield item;
    }

    pos = found.endAt + end.length;
    if (problems.length > 0 || held.length > 0) {
      yield { kind: 'tag', name, offset: at, resumed: false, macros: undefined };
      continue;
    }

    let macros: CompiledMacro[];
    try {
      macros = compileMacros(text, expressionStart, found.endAt, found.expression, name === 'case' ? found.commas : []);
    } catch (error) {
      if (!(error instanceof RangeError)) {
        throw error;
      }
      yield problem('parse-error', expressionStart, 'The expression nests too deeply to compile.');
      yield { kind: 'tag', name, offset: at, resumed: true, macros: undefined };
      resume();
      continue;
    }
    yield { kind: 'tag', name, offset: at, resumed: false, macros };
  }
}

const skipWhitespace = (text: string, at: number): number => {
  let cursor = at;
  while (cursor < text.length && /\s/.test(text.charAt(cursor))) {
    cursor++;
  }
  return cursor;
};

/**
 * Each expression compiled once: a `#case`'s values apart, at its top-level
 * commas, where the tree's top node is the sequence they make.
 */
const compileMacros = (
  text: string,
  from: number,
  endAt: number,
  expression: ExpressionNode,
  commas: readonly number[]
): CompiledMacro[] => {
  if (commas.length === 0) {
    return [{ offset: from, text: text.slice(from, endAt), run: compile(expression) }];
  }
  if (expression.type !== 'SequenceExpression' || expression.expressions.length !== commas.length + 1) {
    // Top-level commas make a sequence of one value more; kept honest.
    throw new Error('compileTemplate: a #case with top-level commas is not their sequence.');
  }
  const starts = [from, ...commas.map((comma) => comma + 1)];
  const ends = [...commas, endAt];
  return expression.expressions.map((value, index) => ({
    offset: starts[index],
    text: text.slice(starts[index], ends[index]),
    run: compile(value),
  }));
};

type AnyNode = Parameters<Parameters<typeof fullAncestor>[1]>[0];

/**
 * § 3.4's "what a macro may not hold", each at the expression's start, in this
 * order: one statement problem, `eval-core`'s refusal when it has one and the
 * first statement otherwise; each async form, once; each name of
 * `Object.prototype`, once. A walk that runs out of stack throws its
 * `RangeError`.
 */
const whatItHolds = (expression: ExpressionNode, offset: number): Problem[] => {
  const root = expression as unknown as AnyNode;
  let statement: AnyNode | undefined;
  const forms = new Map<string, number>();
  const names = new Map<string, number>();
  const note = (map: Map<string, number>, key: string, at: number): void => {
    const known = map.get(key);
    if (known === undefined || at < known) {
      map.set(key, at);
    }
  };

  fullAncestor(root, (node) => {
    if (/(?:Statement|Declaration)$/.test(node.type) && (statement === undefined || node.start < statement.start)) {
      statement = node;
    }
    switch (node.type) {
      case 'AwaitExpression':
        note(forms, 'A macro holds an await, and a template renders synchronously.', node.start);
        return;
      case 'ImportExpression':
        note(forms, 'A macro holds an import(…), and a template renders synchronously.', node.start);
        return;
      case 'ArrowFunctionExpression':
      case 'FunctionExpression':
      case 'FunctionDeclaration':
        if (node.async) {
          note(forms, 'A macro holds an async function, and a template renders synchronously.', node.start);
        }
        return;
      case 'Identifier':
        // Reading 8: every identifier the walk reaches, a binding among them.
        // A non-computed member's property and a non-computed key are not reached.
        if (Object.prototype.hasOwnProperty.call(Object.prototype, node.name)) {
          note(names, node.name, node.start);
        }
        return;
      default:
        return;
    }
  });

  const found: Problem[] = [];
  const unsupported = findUnsupportedStatement(root);
  if (unsupported !== undefined) {
    found.push(
      problem(
        'unsupported-statement',
        offset,
        `A macro is one expression, and this one holds a ${unsupported.statement.type}, which eval-core does not ` +
        `evaluate: ${unsupported.message}.`
      )
    );
  } else if (statement !== undefined) {
    found.push(problem('statement-not-allowed', offset, `A macro is one expression, and this one holds a ${statement.type}.`));
  }
  for (const [message] of [...forms].sort((a, b) => a[1] - b[1])) {
    found.push(problem('async-expression', offset, message));
  }
  for (const [name] of [...names].sort((a, b) => a[1] - b[1])) {
    found.push(problem('prototype-name', offset, `A macro names no member of Object.prototype, and this one names ${name}.`));
  }
  return found;
};
