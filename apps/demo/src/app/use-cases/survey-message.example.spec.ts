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

describe('the survey-message page, zoneless', () => {
  it('survey-message: shows the message with the name as text, and the new one after `Q1:1` changes to 1 in the data box', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('use-cases/survey-message'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);
    expect(element.querySelector('demo-survey-message ul.problems')).toBeNull();

    const message = () => element.querySelector('demo-survey-message output.message');
    expect(message()?.textContent).toBe('Thanks, <b>Ann</b>. Glad you liked it!');
    expect(message()?.childElementCount).toBe(0);

    typeInto(fixture, 0, `{
  "template": "Thanks, {{ name }}. {{#switch Q1:1 }}{{#case 1, 2 }}We are sorry to hear that.{{#case 4, 5 }}Glad you liked it!{{#default}}Noted.{{/switch}}",
  "answers": { "name": "<b>Ann</b>", "Q1:1": 1 }
}`);
    await fixture.whenStable();
    expect(message()?.textContent).toBe('Thanks, <b>Ann</b>. We are sorry to hear that.');
  });
});
