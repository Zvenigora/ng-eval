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

describe('the template error-policy page, zoneless', () => {
  it('error-policy: shows the text and no error, and `?` and the error after `name` is removed from the data box', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/template/error-policy'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(2);

    const text = () => element.querySelector('demo-template-error-policy output.text')?.textContent;
    const errors = () => Array.from(
      element.querySelectorAll('demo-template-error-policy ul.errors li'),
      (li) => li.textContent
    );
    expect(text()).toBe('ANN has 3 items.');
    expect(errors()).toEqual([]);

    typeInto(fixture, 1, '{ "count": 3 }');
    await fixture.whenStable();
    expect(text()).toBe('? has 3 items.');
    expect(errors()).toEqual(['Cannot call undefined or null function']);
  });
});
