import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Block } from '../block';
import { REGISTRY, RegistryEntry } from '../registry';

function entryAt(path: string): RegistryEntry {
  const entry = REGISTRY.find((e) => e.path === path);
  if (!entry) {
    throw new Error(`no registry entry at ${path}`);
  }
  return entry;
}

function typeInto(fixture: ComponentFixture<Block>, index: number, value: string): void {
  const box = fixture.nativeElement.querySelectorAll('textarea')[index] as HTMLTextAreaElement;
  box.value = value;
  box.dispatchEvent(new Event('input'));
}

// The two order-rules cases differ in their names and nothing else: the same rules, steps and
// expected values, over the two kinds of form.

describe('the order-rules-reactive page, zoneless', () => {
  it('order-rules-reactive: sets the shipping and clears the state by the stored rules, and shows what load refuses', async () => {
    const entry = entryAt('use-cases/order-rules-reactive');
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entry);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);

    const field = (name: string) =>
      element.querySelector(`demo-order-rules-reactive .${name}`) as HTMLInputElement | HTMLSelectElement | null;
    const shown = () => ({
      state: field('state')?.value,
      shipping: field('shipping')?.textContent,
    });
    const edit = (name: string, value: string) => {
      const control = field(name) as HTMLInputElement | HTMLSelectElement;
      control.value = value;
      // Both, as a browser sends them: with Signal Forms the drop-down takes its value on `input`,
      // and with Reactive Forms on `change`.
      control.dispatchEvent(new Event('input'));
      control.dispatchEvent(new Event('change'));
    };
    // The order's own shipping is 0, which would show as free: the rule has run on `opened`.
    expect(shown()).toEqual({ state: 'NY', shipping: 'Shipping: 15' });

    edit('total', '120');
    await fixture.whenStable();
    expect(shown()).toEqual({ state: 'NY', shipping: 'Free shipping' });

    edit('country', 'CA');
    await fixture.whenStable();
    expect(shown()).toEqual({ state: undefined, shipping: 'Shipping: 15' });

    // Two edits in one turn. The state is shown again, and is empty: a rule cleared it.
    edit('country', 'US');
    edit('total', '150');
    await fixture.whenStable();
    expect(shown()).toEqual({ state: '', shipping: 'Free shipping' });

    typeInto(fixture, 0, entry.data.replace('clearState()', 'dropState()'));
    await fixture.whenStable();
    expect(element.querySelector('demo-order-rules-reactive')).toBeNull();
    expect(element.querySelector('p.error')?.textContent).toBe(
      "An effect item is one call of a declared effect, such as setValue('a', 1), with statements on "
        + 'or off, and this calls dropState, which is not a declared effect.'
    );
  });
});
