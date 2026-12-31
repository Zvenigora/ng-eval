import type { EvalOptions } from '@zvenigora/ng-eval-core';

/**
 * Throws when `eval.caseInsensitive` is given and is not a boolean.
 *
 * `eval-core` refuses it too, where a context or a state is built. The factories
 * ask first, so that the refusal is thrown at the call the consumer wrote: over
 * a caller's own `EvalContext` nothing is built until a recompute, and there it
 * would meet `onError`. The same test and message, written again, since
 * `eval-core` does not export its own. Not re-exported by the package barrel.
 */
export const assertCaseOption = (evalOptions: EvalOptions | undefined): void => {
  const value: unknown = evalOptions?.['caseInsensitive'];

  if (value !== undefined && typeof value !== 'boolean') {
    throw new TypeError(
      `The option caseInsensitive must be a boolean, not ${value === null ? 'null' : typeof value}.`
    );
  }
};
