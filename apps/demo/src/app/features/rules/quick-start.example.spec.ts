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

describe('the rules quick-start page, zoneless', () => {
  it('quick-start: shows the four values, and the new ones after `status` changes to "paid" in the data box', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/rules/quick-start'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);

    const values = () => ['status', 'calc', 'labels', 'effects'].map(
      (name) => element.querySelector(`demo-rules-quick-start output.${name}`)?.textContent
    );
    expect(values()).toEqual([
      'completed',
      '{"discount":10,"net":540}',
      '{"tier":"gold"}',
      '[{"name":"notify","args":["vip",7]}]',
    ]);

    typeInto(fixture, 0, '{ "order": { "id": 7, "status": "paid", "total": 600 } }');
    await fixture.whenStable();
    expect(values()).toEqual(['skipped', '{}', '{}', '[]']);
  });
});
