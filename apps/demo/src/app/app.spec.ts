import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';
import { REGISTRY } from './registry';
import { routes } from './routes';

// A path from this spec's location, not from the working directory: it is `apps/demo/src/app`.
const GUIDE = join(__dirname, '..', '..', '..', '..', 'guide');

@Component({ selector: 'demo-blank', template: '' })
class BlankPage {}

// No navigation to a page here: a page's source view would call `fetch`. A link array, `['/', path]`,
// encodes the slashes inside `path`, so a nested page's link went to `/features%2Fcore%2Fhooks`,
// and the '**' route sent it to `try`.
describe('the navigation', () => {
  it('links each entry at "/" + its path, in registry order, under the sections and the six library groups', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('nav a'),
      (a) => a.getAttribute('href')
    );
    expect(links.filter((href) => href?.startsWith('/'))).toEqual(REGISTRY.map((entry) => '/' + entry.path));

    const texts = (selector: string) => Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(selector),
      (heading) => heading.textContent
    );
    expect(texts('nav h2')).toEqual(['Guide, on GitHub', 'Features', 'Use cases']);
    expect(texts('nav h3')).toEqual(['core', 'signals', 'forms, /reactive', 'forms, /signals', 'rules', 'template']);
  });

  it('marks the link of the page shown, and no other, as the page changes', async () => {
    // The registry's paths over an empty page, so that no source view calls `fetch`.
    TestBed.configureTestingModule({
      providers: [provideRouter(REGISTRY.map(({ path }) => ({ path, component: BlankPage })))],
    });
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    for (const { path } of REGISTRY) {
      await router.navigateByUrl('/' + path);
      await fixture.whenStable();
      const marked = Array.from(
        (fixture.nativeElement as HTMLElement).querySelectorAll('nav a[aria-current="page"]'),
        (a) => a.getAttribute('href')
      );
      expect(marked).toEqual(['/' + path]);
    }
  });

  it('links every file of the guide on GitHub, and nothing else outside the site, each page by its title', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const outside = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('nav a'),
      (a) => ({ href: a.getAttribute('href') ?? '', title: a.textContent })
    ).filter(({ href }) => !href.startsWith('/'));
    const titleOf = (file: string) => file === 'README.md'
      ? 'Overview'
      : /^# (.+?)\r?$/m.exec(readFileSync(join(GUIDE, file), 'utf8'))?.[1];
    const byHref = (a: { href: string }, b: { href: string }) => (a.href < b.href ? -1 : 1);
    expect(outside.sort(byHref)).toEqual(readdirSync(GUIDE).map((file) => ({
      href: `https://github.com/Zvenigora/ng-eval/blob/master/guide/${file}`,
      title: titleOf(file),
    })).sort(byHref));
  });
});
