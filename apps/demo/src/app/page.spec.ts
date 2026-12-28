import { TestBed } from '@angular/core/testing';
import { Page } from './page';
import { ENTRY, REGISTRY } from './registry';
import { SOURCE_FETCH } from './source-view';

describe('the page, zoneless', () => {
  it('links the README section, and the guide page of an entry that has one', async () => {
    const linksOf = async (path: string) => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          { provide: ENTRY, useValue: REGISTRY.find((entry) => entry.path === path) },
          { provide: SOURCE_FETCH, useValue: async () => ({ ok: true, status: 200, statusText: 'OK', text: async () => '' }) },
        ],
      });
      const fixture = TestBed.createComponent(Page);
      await fixture.whenStable();
      return Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('p.links a'),
        (link) => link.getAttribute('href')
      );
    };
    const master = 'https://github.com/Zvenigora/ng-eval/blob/master/';
    expect(await linksOf('try')).toEqual([`${master}modules/eval-core/README.md#evaluation--evalservice`]);
    expect(await linksOf('use-cases/order-rules-signals')).toEqual([
      `${master}modules/eval-rules/README.md#signals--createsignalruleengine`,
      `${master}guide/rules-and-a-form.md`,
    ]);
  });
});
