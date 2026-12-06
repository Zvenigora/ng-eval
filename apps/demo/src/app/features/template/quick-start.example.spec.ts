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

describe('the template quick-start page, zoneless', () => {
  it('quick-start: shows the text, and the new one after the user changes to Bob with nothing unread in the data box', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/template/quick-start'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);

    const text = () => element.querySelector('demo-template-quick-start output.text')?.textContent;
    expect(text()).toBe('Hello, Ann! 3 new.');

    typeInto(fixture, 0, '{ "user": { "name": "Bob", "unread": 0 } }');
    await fixture.whenStable();
    expect(text()).toBe('Hello, Bob! Nothing new.');
  });
});
