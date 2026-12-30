import type { Injector } from '@angular/core';
import { AbstractControl, FormControl, FormGroup } from '@angular/forms';
import { Subject, config } from 'rxjs';
import { createControlMirror } from './control-mirror';

/**
 * What of the mirror a binding cannot show on the workspace's Angular. The rest
 * is `control-source.spec.ts`'s, for the values, and
 * `field-schema.state.spec.ts`'s, for the states.
 */
describe('createControlMirror', () => {

  let unhandled: unknown[];
  let previous: typeof config.onUnhandledError;

  beforeEach(() => {
    unhandled = [];
    previous = config.onUnhandledError;
    config.onUnhandledError = (error) => unhandled.push(error);
  });

  afterEach(() => {
    config.onUnhandledError = previous;
  });

  it('should read a state after the teardown where a destroyed DestroyRef takes no callback', async () => {
    // Angular 19, the peer range's floor: `onDestroy` throws NG0205 once its
    // injector is destroyed, and there is no `destroyed` for
    // `takeUntilDestroyed` to look at first, as the workspace's does. rxjs
    // catches that and reports it from a timer. A rule can hand out a function
    // that reads a state for the first time by then.
    const hooks: (() => void)[] = [];
    let ended = false;

    const destroyRef = {
      onDestroy: (callback: () => void): (() => void) => {
        if (ended) {
          throw new Error('NG0205: Injector has already been destroyed.');
        }
        hooks.push(callback);
        return () => undefined;
      },
    };

    // An `Injector.create` with a provider for `DestroyRef` would not do: an
    // injector of Angular's answers that token with itself.
    const injector = { get: () => destroyRef } as unknown as Injector;

    const control = new FormControl('');
    const { source, readState } = createControlMirror(
      new FormGroup<Record<string, AbstractControl>>({ email: control }),
      { injector }
    );

    ended = true;
    hooks.forEach((hook) => hook());
    control.setValue('a');
    control.markAsTouched();

    expect(source['email']).toBe('a');
    expect(readState('email$touched')).toBe(true);
    expect((control as unknown as { _events: Subject<unknown> })._events.observers.length).toBe(0);

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(unhandled).toEqual([]);
  });
});
