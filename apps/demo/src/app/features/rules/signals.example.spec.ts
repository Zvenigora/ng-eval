import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Block } from '../../block';
import { REGISTRY, RegistryEntry } from '../../registry';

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

describe('the rules signals page, zoneless', () => {
  it('signals: shows the discount and the events as it opens, and those of each edit of the total', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/rules/signals'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);

    const discount = () => element.querySelector('demo-rules-signals .discount')?.textContent;
    const events = () => Array.from(
      element.querySelectorAll('demo-rules-signals .events li'),
      (item) => item.textContent
    );
    const setTotal = async (value: string) => {
      const total = element.querySelector('demo-rules-signals input.total') as HTMLInputElement;
      total.value = value;
      total.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    expect(discount()).toBe('60');
    expect(events()).toEqual(['opened, depth 0', 'valueChanged {"keys":["discount"]}, depth 1']);

    await setTotal('300');
    expect(discount()).toBe('0');
    expect(events()).toEqual([
      'valueChanged {"keys":["total"]}, depth 0',
      'valueChanged {"keys":["discount"]}, depth 1',
    ]);

    // The rule sets the discount it already has, which is no change.
    await setTotal('200');
    expect(discount()).toBe('0');
    expect(events()).toEqual(['valueChanged {"keys":["total"]}, depth 0']);

    typeInto(fixture, 0, '{ "total": 800 }');
    await fixture.whenStable();
    expect(discount()).toBe('80');
    expect(events()).toEqual(['opened, depth 0', 'valueChanged {"keys":["discount"]}, depth 1']);
  });
});
