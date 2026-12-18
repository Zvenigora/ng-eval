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

describe('the rules engine page, zoneless', () => {
  it('engine: shows the first event\'s tier, rules and batch, and the new ones after the total changes to 300 and the source to store', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/rules/engine'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);

    const text = (selector: string) => element.querySelector(`demo-rules-engine ${selector}`)?.textContent;
    const items = (selector: string) => Array.from(
      element.querySelectorAll(`demo-rules-engine ${selector} li`),
      (item) => item.textContent
    );
    expect(items('.fields')).toEqual(['tier: gold']);
    expect(items('.notifications')).toEqual(['["vip",7,"checkout"]']);
    expect(text('.depth')).toBe('0');
    expect(text('.runs')).toBe('tier, vip');
    expect(text('.outcome')).toBe('committed');
    expect(text('.effects')).toBe(
      '[{"name":"setField","args":["tier","gold"]},{"name":"notify","args":["vip",7,"checkout"]}]'
    );

    const total = element.querySelector('demo-rules-engine input.total') as HTMLInputElement;
    total.value = '300';
    total.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(items('.fields')).toEqual(['tier: standard']);
    expect(items('.notifications')).toEqual(['["vip",7,"checkout"]']);
    expect(text('.runs')).toBe('tier, vip');
    expect(text('.outcome')).toBe('committed');
    expect(text('.effects')).toBe('[{"name":"setField","args":["tier","standard"]}]');

    const source = element.querySelector('demo-rules-engine select.source') as HTMLSelectElement;
    source.value = 'store';
    source.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(text('.runs')).toBe('tier');
    expect(text('.outcome')).toBe('committed');
    expect(text('.effects')).toBe('[{"name":"setField","args":["tier","standard"]}]');

    typeInto(fixture, 0, '{ "id": 9, "total": 800, "source": "checkout" }');
    await fixture.whenStable();
    expect(items('.fields')).toEqual(['tier: gold']);
    expect(items('.notifications')).toEqual(['["vip",9,"checkout"]']);
    expect(text('.runs')).toBe('tier, vip');
  });
});
