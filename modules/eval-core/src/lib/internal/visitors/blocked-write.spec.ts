import { AnyNode, AssignmentExpression, ExpressionStatement, Identifier, Program } from 'acorn';
import { BlockedWriteError as ExportedError } from '../../../index';
import { Context } from '../classes/common';
import { BlockedWriteError } from '../classes/common/blocked-write-error';
import { EvalContext, EvalMemberWrite, EvalOptions, EvalScope, EvalState } from '../classes/eval';
import { evaluate, evaluateAsync, parse } from '../functions';

/**
 * `docs/backlog.md` A67: a blocklisted name refused at an assignment's or an
 * update's target is a `BlockedWriteError`, so that a consumer such as
 * `eval-signals` can route it as the static error it is. A refused read of the
 * name is a plain `Error` with the same message.
 *
 * Each row checks the class. `toEqual(new Error(message))` compares messages
 * alone, so it could not tell the two apart.
 */
describe('a blocklisted name at a write target (A67)', () => {

  const nullPrototype = Object.assign(Object.create(null) as object, { a: 1 });

  const data = (): Record<string, unknown> => ({
    o: { a: 1 }, arr: [1], f: () => 1, bare: nullPrototype, s: 'str', n: 7, nul: null, k: 'constructor',
    ns: EvalScope.fromObject({ a: 1 }, { global: false, namespace: 'ns' }),
  });

  // ES2022, for the logical operators.
  const run = (source: string, context: Context | EvalContext = data(), options?: EvalOptions): unknown =>
    evaluate(parse(source, { ecmaVersion: 2022, extractExpressions: false }) as AnyNode,
      EvalState.fromContext(context, options));

  const caught = (action: () => unknown): unknown => {
    try {
      action();
    } catch (error) {
      return error;
    }
    return undefined;
  };

  const message = (name: string): string =>
    `Access to dangerous property "${name}" is blocked for security reasons`;

  const expectBlocked = (error: unknown, key: string, text = message(key)): void => {
    expect(error).toBeInstanceOf(BlockedWriteError);
    expect((error as BlockedWriteError).key).toBe(key);
    expect((error as BlockedWriteError).message).toBe(text);
  };

  const expectPlain = (error: unknown): void => {
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(BlockedWriteError);
  };

  describe('is refused with a BlockedWriteError', () => {

    it.each([
      ['a bare name', 'constructor = 1', 'constructor'],
      ['a bare name, compound', 'toString += 1', 'toString'],
      ['a bare name, logical', 'constructor ||= 1', 'constructor'],
      ['a bare name, updated', 'valueOf++', 'valueOf'],
      ['a member of this', 'this.constructor = 1', 'constructor'],
      ['a member of this, compound', 'this.constructor += 1', 'constructor'],
      ['a member of this, updated', '--this.constructor', 'constructor'],
      ['a member', 'o.constructor = 1', 'constructor'],
      ['a member, compound', 'o.constructor += 1', 'constructor'],
      ['a member, logical', 'o.constructor ??= 1', 'constructor'],
      ['a member, updated', 'o.constructor++', 'constructor'],
      ['a literal key', 'o["__proto__"] = 1', '__proto__'],
      ['a computed key', 'o[k] = 1', 'constructor'],
      ['a computed key, compound', 'o[k] += 1', 'constructor'],
      ['an array key', 'o[["__proto__"]] = 1', '__proto__'],
      ['an array\'s member', 'arr.constructor = 1', 'constructor'],
      ['a function\'s member', 'f.prototype = 1', 'prototype'],
      ['a member of an object with no prototype', 'bare.constructor = 1', 'constructor'],
      ['a member of null', 'nul.constructor = 1', 'constructor'],
      ['a string\'s member', 's.constructor = 1', 'constructor'],
      ['a string\'s member, compound', 's.constructor += 1', 'constructor'],
      ['a number\'s member, updated', 'n.constructor++', 'constructor'],
      ['a member of a scope', 'ns.constructor = 1', 'constructor'],
      ['a member of a scope, compound', 'ns.constructor += 1', 'constructor'],
      ['a member of an object the expression created', '({}).constructor = 1', 'constructor'],
      ['a member written in an arrow function', '[1].map(() => (o.constructor = 1))', 'constructor'],
    ])('for %s: %s', (_label, source, key) => {
      expectBlocked(caught(() => run(source)), key);
    });

    it.each([
      ['a member', 'o.CONSTRUCTOR = 1', 'constructor'],
      ['a member, compound', 'o.CONSTRUCTOR += 1', 'constructor'],
      ['a member, updated', 'o.CONSTRUCTOR++', 'constructor'],
      ['a member as it is spelled, compound', 'o.constructor += 1', 'constructor'],
      ['a member of null, compound', 'nul.constructor += 1', 'constructor'],
      ['a string\'s member, compound', 's.constructor += 1', 'constructor'],
    ])('under caseInsensitive, naming the key it matched, for %s: %s', (_label, source, key) => {
      expectBlocked(caught(() => run(source, data(), { caseInsensitive: true })), key);
    });

    it.each([
      ['a bare name', 'CONSTRUCTOR = 1'],
      ['a bare name, compound', 'CONSTRUCTOR += 1'],
      ['a member of this', 'this.CONSTRUCTOR = 1'],
      ['a member of this, compound', 'this.CONSTRUCTOR += 1'],
    ])('under caseInsensitive, over a context holding the name, for %s: %s', (_label, source) => {
      const context = { constructor: 5 } as unknown as Context;
      expectBlocked(caught(() => run(source, context, { caseInsensitive: true })), 'constructor');
    });

    it.each(['THIS = 1', 'THIS += 1', 'THIS++'])(
      'under caseInsensitive, for a spelling of this: %s', (source) => {
        expectBlocked(caught(() => run(source, data(), { caseInsensitive: true })), 'THIS',
          'Access to "this" outside a member access is blocked for security reasons');
      });

    it('for this written as a name, which only a host-built AST holds', () => {
      const program = parse('a = 1', { ecmaVersion: 2022, extractExpressions: false }) as unknown as Program;
      const assignment = (program.body[0] as ExpressionStatement).expression as AssignmentExpression;
      const node: AnyNode = { ...assignment, left: { ...(assignment.left as Identifier), name: 'this' } };

      expectBlocked(caught(() => evaluate(node, EvalState.fromContext({ a: 0 }))), 'this',
        'Access to "this" outside a member access is blocked for security reasons');
    });

    it('from an asynchronous evaluation', async () => {
      const node = parse('o.constructor = 1', { ecmaVersion: 2022 }) as AnyNode;
      const error = await evaluateAsync(node, EvalState.fromContext(data())).then(() => undefined, (e: unknown) => e);

      expectBlocked(error, 'constructor');
    });
  });

  describe('a plain Error is thrown', () => {

    it.each([
      ['a read of a bare name', 'constructor', message('constructor')],
      ['a read of a member', 'o.constructor', message('constructor')],
      ['a read of a member of this', 'this.constructor', message('constructor')],
      ['a read of a member of a scope', 'ns.constructor', message('constructor')],
      ['a read of a string\'s member', 's.constructor', message('constructor')],
      ['a call', 'o.toString()', message('toString')],
      ['a tag', 'o.toString`x`', message('toString')],
      ['a read on the way to a target', 'o.constructor.x = 1', message('constructor')],
      ['a read on the way to a compound target', 'o.constructor.x += 1', message('constructor')],
      ['a bare name read as a target\'s object', 'constructor.x = 1', message('constructor')],
      ['a bare name read as a target\'s key', 'o[constructor] += 1', message('constructor')],
      ['a read on the right side', 'o.a = o.constructor', message('constructor')],
      ['a parameter', '(constructor => 1)(1)', message('constructor')],
      ['a destructured key', '(({ constructor: c }) => 1)(o)', message('constructor')],
      ['a variable', '(() => { let constructor = 1; return 2 })()', message('constructor')],
      ['an object literal\'s key', '({ constructor: 1 })',
        'Object creation blocked: Cannot create object with dangerous property "constructor"'],
      ['a write to a const', '(() => { const c = 1; c = 2 })()', 'Assignment to constant variable "c".'],
      ['an ordinary write the object refuses', 'nul.a = 1', 'Cannot set property on non-object: object'],
    ])('for %s: %s', (_label, source, text) => {
      const error = caught(() => run(source));

      expectPlain(error);
      expect((error as Error).message).toContain(text);
    });

    it.each([
      ['a bare name', 'CONSTRUCTOR', { constructor: 5 }, message('constructor')],
      ['a member', 'o.CONSTRUCTOR', { o: {} }, message('constructor')],
      ['a member as it is spelled', 'o.constructor', { o: {} }, message('constructor')],
      ['a member of this', 'this.CONSTRUCTOR', { constructor: 5 }, message('constructor')],
      ['a spelling of this', 'THIS', {}, 'Access to "this" outside a member access is blocked for security reasons'],
    ])('under caseInsensitive, for a read of %s: %s', (_label, source, context, text) => {
      const error = caught(() => run(source, context as unknown as Context, { caseInsensitive: true }));

      expectPlain(error);
      expect((error as Error).message).toBe(text);
    });
  });

  it('should write nothing and not evaluate the right side of an =', () => {
    const right = jest.fn(() => 1);
    const o = { a: 1 };

    expectBlocked(caught(() => run('o.constructor = right()', { o, right })), 'constructor');
    expect(right).not.toHaveBeenCalled();
    expect(Object.keys(o)).toEqual(['a']);
    expect(Object.getPrototypeOf(o)).toBe(Object.prototype);
  });

  it('should be thrown before a write policy is asked, and an ordinary write asks it', () => {
    const asked: unknown[] = [];
    class Policed extends EvalContext {
      public override checkMemberWrite(write: EvalMemberWrite): void {
        asked.push(write.key);
      }
    }

    expectBlocked(caught(() => run('o.constructor = 1', new Policed({ o: {} }, {}))), 'constructor');
    expect(asked).toEqual([]);

    run('o.a = 1', new Policed({ o: {} }, {}));
    expect(asked).toEqual(['a']);
  });

  it('should be the exported class, an Error by name and by prototype', () => {
    const error = caught(() => run('o.constructor = 1'));

    expect(error).toBeInstanceOf(ExportedError);
    expect(error).toBeInstanceOf(Error);
    expect(Object.getPrototypeOf(error)).toBe(ExportedError.prototype);
    expect(String(error)).toBe(`BlockedWriteError: ${message('constructor')}`);
  });
});
