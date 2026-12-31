/**
 * Refuses an `options.caseInsensitive` that is neither left out, `undefined`,
 * nor a boolean.
 *
 * The other evaluation options fall back when their value is malformed. This one
 * does not, since it is read in several places, and until this check they read
 * such a value differently: by whether it is truthy, and as `false`
 * (`docs/backlog-retired.md` A73). It is asked where options are given: where a
 * state, a context, a scope or a `Registry` is built, and where a record is
 * converted. A value written into the caller's options object after that is not
 * looked at again until the object is given again.
 *
 * Not exported by the barrel.
 *
 * @param options - The options given, or none.
 * @throws TypeError naming the option and the kind of value given.
 */
export const assertCaseOption = (options: unknown): void => {
  const value = (options as { readonly caseInsensitive?: unknown } | null | undefined)?.caseInsensitive;
  if (value !== undefined && typeof value !== 'boolean') {
    throw new TypeError(
      `The option caseInsensitive must be a boolean, not ${value === null ? 'null' : typeof value}.`
    );
  }
};
