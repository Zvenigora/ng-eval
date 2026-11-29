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

describe('the rules testing page, zoneless', () => {
  it('testing: shows the failed test and its difference, and the new values after `total` changes to 150 in the data box', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/rules/testing'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);

    const values = () => ['passed', 'path', 'expected', 'actual'].map(
      (name) => element.querySelector(`demo-rules-testing output.${name}`)?.textContent
    );
    expect(values()).toEqual(['false', 'calc.discount', '10', '0']);

    typeInto(
      fixture,
      0,
      '{ "ruleId": "discount", "given": { "facts": { "total": 150 } }, "expect": { "calc": { "discount": 10 } } }'
    );
    await fixture.whenStable();
    expect(values()).toEqual(['true', undefined, undefined, undefined]);
  });
});
