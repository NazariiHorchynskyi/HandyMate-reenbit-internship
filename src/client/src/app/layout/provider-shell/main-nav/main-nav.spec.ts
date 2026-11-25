import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ProviderTabLink } from '../provider-routes';
import { MainNav } from './main-nav';

@Component({ template: '' })
class Empty {}

const TABS: readonly ProviderTabLink[] = [
  { path: 'jobs', label: 'Jobs', icon: 'info', order: 1 },
  { path: 'more', label: 'More', icon: 'more', order: 4 },
];

const THREE_TABS: readonly ProviderTabLink[] = [
  { path: 'jobs', label: 'Jobs', icon: 'info', order: 1 },
  { path: 'customers', label: 'Customers', icon: 'customers', order: 3 },
  { path: 'more', label: 'More', icon: 'more', order: 4 },
];

describe('MainNav', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'jobs', component: Empty },
          { path: 'customers', component: Empty },
          {
            path: 'more',
            children: [
              { path: '', component: Empty },
              { path: 'company-profile', component: Empty },
            ],
          },
        ]),
      ],
    });
  });

  async function render(url: string, tabs: readonly ProviderTabLink[] = TABS) {
    const fixture = TestBed.createComponent(MainNav);
    fixture.componentRef.setInput('tabs', tabs);
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function links(host: HTMLElement): HTMLAnchorElement[] {
    return [...host.querySelectorAll<HTMLAnchorElement>('a')];
  }

  it('is a navigation landmark named Main', async () => {
    const nav = (await render('/jobs')).querySelector('nav');

    expect(nav?.getAttribute('aria-label')).toBe('Main');
  });

  it('shows a link with an icon and a word for each tab, in the given order', async () => {
    const host = await render('/jobs');

    expect(links(host).map((link) => link.textContent?.trim())).toEqual(['Jobs', 'More']);
    expect(links(host).map((link) => link.getAttribute('href'))).toEqual(['/jobs', '/more']);
    links(host).forEach((link) => {
      expect(link.querySelector('app-icon svg')).not.toBeNull();
      expect(link.querySelector('app-icon')?.getAttribute('aria-hidden')).toBe('true');
    });
  });

  it('marks only the tab of the current screen as active', async () => {
    const [jobs, more] = links(await render('/jobs'));

    expect(jobs.getAttribute('aria-current')).toBe('page');
    expect(jobs.classList).toContain('active');
    expect(more.getAttribute('aria-current')).toBeNull();
    expect(more.classList).not.toContain('active');
  });

  it('puts the icon of every tab in the oval marker, which only the active tab fills', async () => {
    const [jobs, more] = links(await render('/jobs'));

    expect(jobs.querySelector('.indicator > app-icon')).not.toBeNull();
    expect(more.querySelector('.indicator > app-icon')).not.toBeNull();
    expect(jobs.firstElementChild?.classList.contains('indicator')).toBe(true);
  });

  it('keeps the tab active on an inner screen of the tab', async () => {
    const [jobs, more] = links(await render('/more/company-profile'));

    expect(more.getAttribute('aria-current')).toBe('page');
    expect(jobs.getAttribute('aria-current')).toBeNull();
  });

  it('follows the navigation', async () => {
    const host = await render('/jobs');
    await TestBed.inject(Router).navigateByUrl('/more');
    await Promise.resolve();
    const [jobs, more] = links(host);

    expect(more.getAttribute('aria-current')).toBe('page');
    expect(jobs.getAttribute('aria-current')).toBeNull();
  });

  it('shows Add job between Jobs and Customers, and the three tabs keep their names and links (3.1-T2b)', async () => {
    const host = await render('/jobs', THREE_TABS);

    const items = [...host.querySelectorAll<HTMLElement>('nav a, nav button')];
    const nameOf = (item: HTMLElement) =>
      item.getAttribute('aria-label') ?? item.textContent?.replace(/\s+/g, ' ').trim();
    expect(items.map(nameOf)).toEqual(['Jobs', 'Add job', 'Customers', 'More']);
    const hrefs = items.map((item) => item.getAttribute('href'));
    expect([hrefs[0], hrefs[2], hrefs[3]]).toEqual(['/jobs', '/customers', '/more']);
  });
});
