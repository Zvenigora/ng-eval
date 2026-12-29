/**
 * Thrown when evaluation refuses the target of an assignment or an update
 * because its name is on the prototype-pollution blocklist: `constructor = 1`,
 * `o.constructor += 1`, `o.__proto__++`. The refused assignment or update
 * writes nothing.
 *
 * It is an `Error` with the message a refused read of the name throws, so code
 * that matches either still does. The class is what tells the two refusals
 * apart: a refused read, `o.constructor`, throws a plain `Error`.
 *
 * Under `caseInsensitive` it is thrown for a target that is a bare spelling of
 * `this` too, `THIS = 1`, with that refusal's own message.
 *
 * It does not cover every write the evaluator refuses. A parameter or a
 * variable declared with such a name, an object literal's key, and a write to a
 * `const` are among those that throw a plain `Error`.
 */
export class BlockedWriteError extends Error {

  /**
   * The name the target was refused for. Under `caseInsensitive`, for a target
   * in another spelling it is the blocklisted name the spelling matched:
   * `constructor` for `o.CONSTRUCTOR = 1`. For a spelling of `this` it is the
   * name as written.
   */
  readonly key: string;

  constructor(message: string, key: string) {
    super(message);
    this.name = 'BlockedWriteError';
    this.key = key;

    // `extends Error` loses the prototype chain under a downlevelled emit,
    // which would make a consumer's `instanceof` silently false.
    Object.setPrototypeOf(this, BlockedWriteError.prototype);
  }
}
