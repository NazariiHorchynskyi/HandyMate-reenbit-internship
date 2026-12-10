import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ProviderAction, ProviderNavItem, ProviderTabLink } from '../provider-routes';
import { ScreenHeaderService } from '../screen-header/screen-header.service';
import { MainNav } from './main-nav';

@Component({ template: '' })
class Empty {}

const TABS: readonly ProviderTabLink[] = [
  { path: 'jobs', label: 'Jobs', icon: 'info', order: 2 },
  { path: 'more', label: 'More', icon: 'more', order: 5 },
];

const ADD_JOB: ProviderAction = {
  label: 'Add job',
  order: 3,
  loadSheet: () => Promise.reject(new Error('not loaded in this test')),
};

const ALL_ITEMS: readonly ProviderNavItem[] = [
  { path: 'jobs', label: 'Jobs', icon: 'jobs', order: 2 },
  ADD_JOB,
  { path: 'customers', label: 'Customers', icon: 'customers', order: 4 },
  { path: 'more', label: 'More', icon: 'more', order: 5 },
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

  async function render(url: string, items: readonly ProviderNavItem[] = TABS) {
    const fixture = TestBed.createComponent(MainNav);
    fixture.componentRef.setInput('items', items);
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  /** Renders and returns the fixture too, to listen to the output. */
  async function renderFixture(url: string, items: readonly ProviderNavItem[]) {
    const fixture = TestBed.createComponent(MainNav);
    fixture.componentRef.setInput('items', items);
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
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

  it('puts nothing behind the icon of any tab: the icon is right in the link, above the label', async () => {
    const [jobs, more] = links(await render('/jobs'));

    [jobs, more].forEach((link) => {
      expect(link.querySelector('.indicator')).toBeNull();
      expect([...link.children].map((child) => child.localName)).toEqual(['app-icon', 'span']);
      expect(link.lastElementChild?.classList).toContain('label');
    });
    expect(jobs.classList).toContain('active');
    expect(jobs.getAttribute('aria-current')).toBe('page');
  });

  it('keeps the tab active on an inner screen of the tab', async () => {
    const [jobs, more] = links(await render('/more/company-profile'));

    expect(more.getAttribute('aria-current')).toBe('page');
    expect(jobs.getAttribute('aria-current')).toBeNull();
  });

  // Added in 4.13-T2 (Design Note 4.13-T2, section 4.3 item 7): the Estimate opened from Estimates & Invoices.
  it("marks the tab a screen asks for in place of the URL's, and the URL's again when it stops asking", async () => {
    const fixture = await renderFixture('/jobs', TABS);
    const header = TestBed.inject(ScreenHeaderService);

    header.setActiveTab('more');
    fixture.detectChanges();
    let [jobs, more] = links(fixture.nativeElement as HTMLElement);

    expect(more.classList).toContain('active');
    expect(more.getAttribute('aria-current')).toBe('page');
    expect(jobs.classList).not.toContain('active');
    expect(jobs.getAttribute('aria-current')).toBeNull();

    header.setActiveTab(null);
    fixture.detectChanges();
    [jobs, more] = links(fixture.nativeElement as HTMLElement);

    expect(jobs.classList).toContain('active');
    expect(jobs.getAttribute('aria-current')).toBe('page');
    expect(more.classList).not.toContain('active');
  });

  it('follows the navigation', async () => {
    const host = await render('/jobs');
    await TestBed.inject(Router).navigateByUrl('/more');
    await Promise.resolve();
    const [jobs, more] = links(host);

    expect(more.getAttribute('aria-current')).toBe('page');
    expect(jobs.getAttribute('aria-current')).toBeNull();
  });

  describe('Add job', () => {
    function nameOf(item: HTMLElement): string | undefined {
      return item.getAttribute('aria-label') ?? item.textContent?.replace(/\s+/g, ' ').trim();
    }

    it('is a button between the Jobs and Customers links, and the tabs keep their names and links', async () => {
      const host = await render('/jobs', ALL_ITEMS);

      const items = [...host.querySelectorAll<HTMLElement>('nav a, nav button')];
      expect(items.map(nameOf)).toEqual(['Jobs', 'Add job', 'Customers', 'More']);
      expect(items.map((item) => item.localName)).toEqual(['a', 'button', 'a', 'a']);
      const hrefs = items.map((item) => item.getAttribute('href'));
      expect([hrefs[0], hrefs[2], hrefs[3]]).toEqual(['/jobs', '/customers', '/more']);
      expect(hrefs[1]).toBeNull();
    });

    it('has only its words, no icon, and goes nowhere', async () => {
      const host = await render('/jobs', ALL_ITEMS);
      const button = host.querySelector<HTMLButtonElement>('nav button')!;

      expect(button.type).toBe('button');
      expect(button.querySelector('app-icon')).toBeNull();
      expect(button.textContent?.trim()).toBe('Add job');
      button.click();
      await Promise.resolve();

      expect(TestBed.inject(Router).url).toBe('/jobs');
    });

    it('is never marked as the current page', async () => {
      const host = await render('/jobs', ALL_ITEMS);
      const button = host.querySelector<HTMLButtonElement>('nav button')!;

      expect(button.getAttribute('aria-current')).toBeNull();
      expect(button.classList).not.toContain('active');
    });

    it('emits its action on a tap, and a tab link emits nothing', async () => {
      const fixture = await renderFixture('/jobs', ALL_ITEMS);
      const activated: ProviderAction[] = [];
      fixture.componentInstance.activated.subscribe((action) => activated.push(action));
      const host = fixture.nativeElement as HTMLElement;

      host.querySelector<HTMLAnchorElement>('nav a[href="/customers"]')!.click();
      expect(activated).toEqual([]);

      host.querySelector<HTMLButtonElement>('nav button')!.click();
      expect(activated).toEqual([ADD_JOB]);
    });
  });
});
