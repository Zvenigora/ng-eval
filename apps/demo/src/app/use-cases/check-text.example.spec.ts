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

/** The page's data, with some of its texts replaced. */
function draftWith(texts: { expression?: string; value?: string; template?: string }): string {
  const draft = JSON.parse(entryAt('use-cases/check-text').data);
  draft.expression = texts.expression ?? draft.expression;
  draft.rule.calculations[0].value = texts.value ?? draft.rule.calculations[0].value;
  draft.template = texts.template ?? draft.template;
  return JSON.stringify(draft);
}

async function open(): Promise<ComponentFixture<Block>> {
  const fixture = TestBed.createComponent(Block);
  fixture.componentRef.setInput('entry', entryAt('use-cases/check-text'));
  await fixture.whenStable();
  return fixture;
}

async function typeInto(fixture: ComponentFixture<Block>, value: string): Promise<void> {
  const box = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
  box.value = value;
  box.dispatchEvent(new Event('input'));
  await fixture.whenStable();
}

/** The table's rows below its head, each as its cells' texts. */
function rows(fixture: ComponentFixture<Block>): (string | undefined)[][] {
  const element: HTMLElement = fixture.nativeElement;
  return Array.from(element.querySelectorAll('demo-check-text tbody tr'), (row) =>
    Array.from(row.querySelectorAll('td'), (cell) => cell.textContent?.trim()));
}

describe('the check-text page, zoneless', () => {
  it('check-text: opens with a text that is right, one its run finds wrong, and one its check finds wrong', async () => {
    const fixture = await open();
    expect(fixture.nativeElement.querySelectorAll('textarea').length).toBe(1);
    expect(rows(fixture)).toEqual([
      ['expression', 'nothing', 'as expected'],
      ['rule', 'nothing', 'calc.discount is 0, expected 10'],
      ['template', 'at 14: No }} closes this tag.', 'not run'],
    ]);
  });

  it('check-text: runs no text its check refuses, and each text once it is right', async () => {
    const fixture = await open();
    await typeInto(fixture, draftWith({ expression: 'order.total >=', value: 'order.total >=' }));
    expect(rows(fixture)).toEqual([
      ['expression', 'Unexpected token (1:14)', 'not run'],
      ['rule', 'calculations[0].value: It does not parse: Unexpected token (1:14)', 'not run'],
      ['template', 'at 14: No }} closes this tag.', 'not run'],
    ]);

    await typeInto(fixture, draftWith({ expression: 'while (true) {}' }));
    expect(rows(fixture)[0]).toEqual(['expression', 'Unsupported statement type: WhileStatement', 'not run']);

    await typeInto(fixture, draftWith({
      value: 'order.total >= 100 ? 10 : 0',
      template: 'Thank you, {{ order.name }}.',
    }));
    expect(rows(fixture)).toEqual([
      ['expression', 'nothing', 'as expected'],
      ['rule', 'nothing', 'as expected'],
      ['template', 'nothing', 'as expected'],
    ]);
  });

  it('check-text: finds by the run a misspelled name, and a call of a function that is not there, which each check passes', async () => {
    const fixture = await open();
    await typeInto(fixture, draftWith({
      expression: 'order.totl >= 100',
      template: 'Thank you, {{ order.nme }}.',
    }));
    expect(rows(fixture)).toEqual([
      ['expression', 'nothing', 'the value is false, expected true'],
      ['rule', 'nothing', 'calc.discount is 0, expected 10'],
      ['template', 'nothing', 'the value is "Thank you, .", expected "Thank you, Ann."'],
    ]);

    await typeInto(fixture, draftWith({
      expression: 'notThere(order)',
      value: 'notThere(order)',
      template: 'Thank you, {{ notThere(order) }}.',
    }));
    expect(rows(fixture)).toEqual([
      ['expression', 'nothing', 'Cannot call undefined or null function'],
      ['rule', 'nothing', 'status is "failed"'],
      ['template', 'nothing', 'Cannot call undefined or null function'],
    ]);
  });

  it('check-text: shows that a name the check of a template refuses passes the check of an expression', async () => {
    const fixture = await open();
    await typeInto(fixture, draftWith({ expression: 'constructor', template: '{{ constructor }}' }));
    const [expression, , template] = rows(fixture);
    expect(expression.slice(0, 2)).toEqual(['expression', 'nothing']);
    expect(template).toEqual([
      'template',
      'at 3: A macro names no member of Object.prototype, and this one names constructor.',
      'not run',
    ]);
  });
});
