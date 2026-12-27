/**
 * Throws, from Jest's hooks, the promise rejections zone.js reports as unhandled
 * (docs/backlog-retired.md F17). Each library's `jest.config.ts` lists it in `setupFilesAfterEnv`,
 * after the `test-setup.ts` that loads zone.js. The promises the specs make are zone.js's, and a
 * plain one rejected with no handler would otherwise leave its case green. zone.js swallows what
 * its hook throws, so each rejection is kept here, and thrown from the `afterEach` and `afterAll`
 * below.
 *
 * A rejection fails the case whose `afterEach` comes next, which can be a later one than its own.
 * One that comes after the last `afterEach` fails the file, if it comes before the `afterAll` has
 * waited its macrotask. One that is handled only in a later macrotask is thrown too.
 *
 * Among those not seen: one that comes after that wait; one inside Angular's `NgZone`, which goes to
 * `NgZone.onError`; and one that comes while a spec has set the hook for itself, as eval-signals'
 * `eval-signal-async.spec.ts` does, restoring it after.
 */
export {};

type ZoneGlobal = { __symbol__(name: string): string } & Record<string, unknown>;

const zone = (globalThis as unknown as { Zone: ZoneGlobal }).Zone;
const unhandled: unknown[] = [];

zone[zone.__symbol__('unhandledPromiseRejectionHandler')] = (reason: unknown): void => {
  unhandled.push(reason);
};

const said = (reason: unknown): string =>
  (reason instanceof Error && reason.stack) || String(reason);

const report = (): void => {
  const reasons = unhandled.splice(0);
  if (reasons.length > 0) {
    const text = reasons.map(said).join('\n');
    throw new Error(`Nothing handled a rejection, of this case or an earlier one:\n${text}`);
  }
};

afterEach(report);

afterAll(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  report();
});
