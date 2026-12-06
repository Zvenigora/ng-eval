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

describe('the template problems page, zoneless', () => {
  it('problems: lists the three problems, and none after the expression box holds one #else', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/template/problems'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(2);

    const problems = () => Array.from(
      element.querySelectorAll('demo-template-problems ul.problems li'),
      (li) => li.textContent
    );
    expect(problems()).toEqual([
      'branch-order at 21: #else comes after #else, which is an #if\'s last branch.',
      'prototype-name at 42: A macro names no member of Object.prototype, and this one names toString.',
      'comma at 58: A comma at a macro\'s top level separates the values of a #case, and stands nowhere else.',
    ]);

    typeInto(fixture, 0, '{{#if a }}x{{#else}}y{{/if}}');
    await fixture.whenStable();
    expect(problems()).toEqual([]);
    expect(element.querySelector('demo-template-problems p.none')?.textContent).toBe('No problems.');
  });
});
