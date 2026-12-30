import { TestBed } from '@angular/core/testing';
import { Block } from '../../block';
import { REGISTRY, RegistryEntry } from '../../registry';

function entryAt(path: string): RegistryEntry {
  const entry = REGISTRY.find((e) => e.path === path);
  if (!entry) {
    throw new Error(`no registry entry at ${path}`);
  }
  return entry;
}

// `entryAt` is try/core-eval.example.spec.ts's; its `typeInto` is not copied, since this case
// leaves and types into the example's own input, not a box.

describe('the reactive field-state page, zoneless', () => {
  it('field-state: shows the message once the empty input is left, and none once it is filled', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/forms-reactive/field-state'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const text = (selector: string) => element.querySelector(`demo-reactive-field-state ${selector}`)?.textContent;
    const read = () => [text('p.message'), text('dd.touched'), text('dd.invalid')];
    const email = element.querySelector('demo-reactive-field-state input.email') as HTMLInputElement;
    expect(read()).toEqual(['', 'false', 'true']);

    email.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(read()).toEqual(['Enter an email address', 'true', 'true']);

    email.value = 'ann@example.com';
    email.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(read()).toEqual(['', 'true', 'false']);
  });
});
