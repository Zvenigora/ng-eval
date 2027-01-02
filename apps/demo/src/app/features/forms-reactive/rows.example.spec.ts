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
// types into the example's own inputs, not a box.

describe('the reactive rows page, zoneless', () => {
  it('rows: shows each line\'s text, through a write, an added line and a removed one', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/forms-reactive/rows'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const all = <T extends HTMLElement>(selector: string) =>
      Array.from(element.querySelectorAll<T>(`demo-reactive-rows ${selector}`));
    const texts = () => all('td.text').map((cell) => cell.textContent);
    const enter = async (input: HTMLInputElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    expect(texts()).toEqual(['Line 1: 6 EUR', 'Line 2: 5 EUR']);

    await enter(all<HTMLInputElement>('input.quantity')[1], '4');
    expect(texts()).toEqual(['Line 1: 6 EUR', 'Line 2: 20 EUR']);

    all('button.add')[0].click();
    await fixture.whenStable();
    expect(texts()).toEqual(['Line 1: 6 EUR', 'Line 2: 20 EUR', 'Line 3: 1 EUR']);

    all('button.remove')[0].click();
    await fixture.whenStable();
    expect(texts()).toEqual(['Line 1: 20 EUR', 'Line 2: 1 EUR']);
    expect(all<HTMLInputElement>('input.quantity').map((input) => input.value)).toEqual(['4', '1']);

    await enter(all<HTMLInputElement>('input.currency')[0], 'USD');
    expect(texts()).toEqual(['Line 1: 20 USD', 'Line 2: 1 USD']);
  });
});
