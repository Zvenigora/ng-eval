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
// changes the value by the example's button, not by a box.

describe('the reactive template, class and style page, zoneless', () => {
  it('template-class-style: shows the template, class and style, and the new values after the button toggles urgent', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/forms-reactive/template-class-style'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const text = (name: string) => element.querySelector(`demo-reactive-template-class-style output.${name}`)?.textContent;
    const paragraph = () => element.querySelector('demo-reactive-template-class-style p') as HTMLElement;
    expect(text('template')).toBe('Ann has 3 new, one urgent.');
    expect(text('class')).toBe('["badge","badge-urgent"]');
    expect(text('style')).toBe('{"color":"red","font-weight":"700"}');
    expect(paragraph().textContent).toBe('Ann has 3 new, one urgent.');
    expect(paragraph().classList.contains('badge-urgent')).toBe(true);
    expect(paragraph().style.color).toBe('red');

    (element.querySelector('demo-reactive-template-class-style button') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(text('template')).toBe('Ann has 3 new.');
    expect(text('class')).toBe('["badge"]');
    expect(text('style')).toBe('{"color":"gray","font-weight":"700"}');
    expect(paragraph().textContent).toBe('Ann has 3 new.');
    expect(paragraph().classList.contains('badge-urgent')).toBe(false);
    expect(paragraph().style.color).toBe('gray');
  });
});
