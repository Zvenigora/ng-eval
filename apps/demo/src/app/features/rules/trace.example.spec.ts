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

describe('the rules trace page, zoneless', () => {
  it('trace: lists the five entries, and the new ones after `express` changes to true in the data box', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/rules/trace'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);

    const lines = () => Array.from(
      element.querySelectorAll('demo-rules-trace ul.trace li'),
      (item) => item.textContent
    );
    expect(lines()).toEqual([
      'field: calculations[0].when',
      'skipped: calculations[0].value',
      'field: calculations[1].value',
      'field: decisions[0].cases[0].if',
      'matched: decisions[0].cases[1]',
    ]);

    typeInto(fixture, 0, '{ "order": { "express": true, "total": 40 } }');
    await fixture.whenStable();
    expect(lines()).toEqual([
      'field: calculations[0].when',
      'field: calculations[0].value',
      'field: calculations[1].value',
      'field: decisions[0].cases[0].if',
      'matched: decisions[0].cases[1]',
    ]);
  });
});
