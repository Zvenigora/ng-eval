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

describe('the rules workflow page, zoneless', () => {
  it('workflow: shows the first order\'s discount, notification and tree, and the new ones after the total changes to 300', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/rules/workflow'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);

    const text = (selector: string) => element.querySelector(`demo-rules-workflow ${selector}`)?.textContent;
    const notifications = () => Array.from(
      element.querySelectorAll('demo-rules-workflow .notifications li'),
      (item) => item.textContent
    );
    expect(text('.discount')).toBe('10');
    expect(notifications()).toEqual(['["vip",540]']);
    expect(text('.tree')?.split('\n')).toEqual([
      'checkout: sequence',
      '  discount: committed [{"name":"setDiscount","args":[10]}]',
      '  route: branch, case 0',
      '    vip: committed [{"name":"notify","args":["vip",540]}]',
    ]);

    const total = element.querySelector('demo-rules-workflow input.total') as HTMLInputElement;
    total.value = '300';
    total.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(text('.discount')).toBe('0');
    expect(notifications()).toEqual(['["standard",300]']);
    expect(text('.tree')?.split('\n')).toEqual([
      'checkout: sequence',
      '  discount: none []',
      '  route: branch, case 1',
      '    standard: committed [{"name":"notify","args":["standard",300]}]',
    ]);

    typeInto(fixture, 0, '{ "total": 800 }');
    await fixture.whenStable();
    expect(text('.discount')).toBe('10');
    expect(notifications()).toEqual(['["vip",720]']);
  });
});
