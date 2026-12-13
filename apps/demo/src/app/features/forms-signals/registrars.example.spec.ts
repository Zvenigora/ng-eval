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
// types into the example's own input, not into a box.

describe('the registrars page, zoneless', () => {
  it('registrars: shows the labels for the country, enables the postal code once the state is filled, and the other labels after the button', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/forms-signals/registrars'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const text = (name: string) => element.querySelector(`demo-registrars dd.${name}`)?.textContent;
    const input = (name: string) => element.querySelector(`demo-registrars input.${name}`) as HTMLInputElement;
    const button = () => element.querySelector('demo-registrars button') as HTMLButtonElement;
    expect(text('hidden')).toBe('false');
    expect(text('state-text')).toBe('State');
    expect(text('text')).toBe('ZIP');
    expect(text('disabled')).toBe('true');
    expect(text('reasons')).toBe('Fill in the state or province first');
    expect(input('zip').disabled).toBe(true);
    expect(button().textContent).toBe('country: US');

    input('state').value = 'NY';
    input('state').dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(text('disabled')).toBe('false');
    expect(text('reasons')).toBe('');
    expect(input('zip').disabled).toBe(false);

    button().click();
    await fixture.whenStable();
    expect(button().textContent).toBe('country: CA');
    expect(text('hidden')).toBe('false');
    expect(text('state-text')).toBe('Province');
    expect(text('text')).toBe('Postal code');
    expect(input('state').value).toBe('NY');
  });
});
