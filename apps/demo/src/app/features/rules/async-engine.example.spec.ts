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

// Real timers. The engine holds no `PendingTasks` task, so `whenStable` does not wait for an event:
// `shows` reads the table until it holds what is expected. A wait the case needs to last is a
// minute long, and a cancellation ends it, so no assertion depends on how fast the case runs.
describe('the rules async engine page, zoneless', () => {
  it('async-engine: shows each event\'s end, a wait cancelled by its button, and one in the queue cancelled by its button or its timeout', async () => {
    const fixture = TestBed.createComponent(Block);
    fixture.componentRef.setInput('entry', entryAt('features/rules/async-engine'));
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('textarea').length).toBe(1);

    const rows = () => Array.from(element.querySelectorAll('demo-rules-async-engine tbody tr'));
    const lines = () => rows().map(
      (row) => Array.from(row.querySelectorAll('td'), (cell) => cell.textContent?.trim()).join(' | ')
    );
    const shows = async (expected: string[]) => {
      for (let tries = 0; tries < 300 && lines().join('\n') !== expected.join('\n'); tries++) {
        await new Promise((resolve) => setTimeout(resolve, 10));
        await fixture.whenStable();
      }
      expect(lines()).toEqual(expected);
    };
    const emit = (timeout: string) => {
      (element.querySelector('demo-rules-async-engine input.timeout') as HTMLInputElement).value = timeout;
      (element.querySelector('demo-rules-async-engine button.emit') as HTMLButtonElement).click();
    };
    const cancel = (row: number) => (rows()[row].querySelector('button.cancel') as HTMLButtonElement).click();

    expect(lines()[0]).toContain('1 | order-changed | 0 | ');

    typeInto(fixture, 0, '{ "id": "A7", "scoreMs": 1, "saveMs": 1 }');
    await shows(['1 | order-changed | 0 | committed | ', '2 | limit-saved | 1 | ended, no rule ran | ']);

    typeInto(fixture, 0, '{ "id": "B2", "scoreMs": 1, "saveMs": 1 }');
    await shows(['1 | order-changed | 0 | none | ']);

    typeInto(fixture, 0, '{ "id": "A7", "scoreMs": 1, "saveMs": 60000 }');
    await shows(['1 | order-changed | 0 | waiting for the save | Cancel']);
    cancel(0);
    await shows(['1 | order-changed | 0 | cancelled, AbortError, outcome failed | ']);

    typeInto(fixture, 0, '{ "id": "A7", "scoreMs": 60000, "saveMs": 1 }');
    await shows(['1 | order-changed | 0 | waiting for the score | Cancel']);
    emit('');
    await shows([
      '1 | order-changed | 0 | waiting for the score | Cancel',
      '2 | order-changed | 0 | queued | Cancel',
    ]);
    cancel(1);
    emit('1');
    await shows([
      '1 | order-changed | 0 | waiting for the score | Cancel',
      '2 | order-changed | 0 | queued, signal aborted | ',
      '3 | order-changed | 0 | queued, signal aborted | ',
    ]);
    cancel(0);
    await shows([
      '1 | order-changed | 0 | cancelled, AbortError, outcome none | ',
      '2 | order-changed | 0 | cancelled, AbortError, outcome none | ',
      '3 | order-changed | 0 | cancelled, TimeoutError, outcome none | ',
    ]);
  });
});
