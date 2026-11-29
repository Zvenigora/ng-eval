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

describe('the survey-rule page, zoneless', () => {
  it('survey-rule: shows the run\'s values, and the new ones after `Q1:1` changes to 2 in the data box', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('use-cases/survey-rule'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);
    expect(element.querySelector('demo-survey-rule ul.problems')).toBeNull();

    const values = () => ['status', 'calc', 'labels'].map(
      (name) => element.querySelector(`demo-survey-rule output.${name}`)?.textContent
    );
    expect(values()).toEqual(['completed', '{"x":1}', '{"next":"follow-up"}']);

    typeInto(fixture, 0, `{
  "rule": {
    "id": "follow-up",
    "calculations": [{ "name": "x", "value": "Q2:12" }],
    "decisions": [{ "name": "next", "cases": [{ "if": "Q1:1 > 3 && calc.x == 1", "value": "follow-up" }, { "value": "done" }] }]
  },
  "answers": { "Q1:1": 2, "Q2:12": 1 }
}`);
    await fixture.whenStable();
    expect(values()).toEqual(['completed', '{"x":1}', '{"next":"done"}']);
  });
});
