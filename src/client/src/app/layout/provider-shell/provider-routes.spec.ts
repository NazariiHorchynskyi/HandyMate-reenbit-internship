import { DocumentFormPage } from '../../shared/documents/document-form-page/document-form-page';
import { INVOICES_ROUTES } from '../../features/invoices/invoices.routes';
import { JobForm } from '../../features/jobs/job-form/job-form';
import { NotificationsPage } from '../../features/notifications/notifications-page/notifications-page';
import {
  PROVIDER_ROUTES,
  ProviderRoute,
  firstTabUrl,
  isTabLink,
  navItemsOf,
  screensOf,
  tabsOf,
} from './provider-routes';

const loadSheet = () => Promise.reject(new Error('not loaded in this test'));

const jobs: ProviderRoute = {
  path: 'jobs',
  data: { tab: { label: 'Jobs', icon: 'info', order: 2 } },
};
const addJob: ProviderRoute = {
  data: { action: { label: 'Add job', order: 3, loadSheet } },
};
const calendar: ProviderRoute = {
  path: 'calendar',
  data: { tab: { label: 'Calendar', icon: 'info', order: 1 } },
};
const customers: ProviderRoute = {
  path: 'customers',
  data: { tab: { label: 'Customers', icon: 'info', order: 4 } },
};
const more: ProviderRoute = {
  path: 'more',
  data: { tab: { label: 'More', icon: 'more', order: 5 } },
};

describe('provider routes', () => {
  it('has the Home, Jobs, Customers and More tabs, because Calendar has left', () => {
    expect(tabsOf(PROVIDER_ROUTES).map((tab) => tab.label)).toEqual([
      'Home',
      'Jobs',
      'Customers',
      'More',
    ]);
    expect(tabsOf(PROVIDER_ROUTES).map((tab) => tab.icon)).toEqual([
      'home',
      'jobs',
      'customers',
      'more',
    ]);
    expect(tabsOf(PROVIDER_ROUTES).map((tab) => tab.order)).toEqual([1, 2, 4, 5]);
    expect(tabsOf(PROVIDER_ROUTES).map((tab) => tab.path)).toEqual([
      'home',
      'jobs',
      'customers',
      'more',
    ]);
  });

  it('has the Add job button, with no icon, between Jobs and Customers (order 3)', () => {
    const items = navItemsOf(PROVIDER_ROUTES);

    expect(items.map((item) => item.label)).toEqual([
      'Home',
      'Jobs',
      'Add job',
      'Customers',
      'More',
    ]);
    expect(items.map((item) => item.order)).toEqual([1, 2, 3, 4, 5]);
    expect('icon' in items[2]).toBe(false);
    expect(items.map(isTabLink)).toEqual([true, true, false, true, true]);
  });

  it('leaves the Add job button out of the tabs and out of the screens of the router', () => {
    expect(tabsOf(PROVIDER_ROUTES).map((tab) => tab.label)).not.toContain('Add job');
    const screens = screensOf(PROVIDER_ROUTES);

    expect(screens.map((route) => route.path)).toEqual([
      'home',
      'jobs/:jobId/estimates',
      'jobs/:jobId/invoices',
      'jobs',
      'customers',
      'more/estimates-and-invoices/new-estimate',
      'more/estimates-and-invoices/new-invoice',
      'notifications',
      'more',
    ]);
    expect(screens.every((route) => route.path !== undefined)).toBe(true);
  });

  // Design Note 4.14-T1: the new Estimate form opened from the Estimates list, with no tab of its own.
  it('has the new Estimate form from the list before More: full screen, from the list, lazy-loaded', async () => {
    const route = PROVIDER_ROUTES.find(
      (candidate) => candidate.path === 'more/estimates-and-invoices/new-estimate',
    );

    expect(route, 'the route').toBeTruthy();
    expect(route!.title).toBe('New estimate');
    expect(route!.data).toEqual({ fullScreen: true, fromList: true });
    expect(route!.loadComponent, 'a lazy component').toBeTypeOf('function');
    expect(await route!.loadComponent!()).toBe(DocumentFormPage);
  });

  // Design Note 5.6-T1, decision D1: the new Invoice form opened from the Invoices list, the Estimate twin with `kind`.
  it('has the new Invoice form from the list before More: full screen, from the list, kind invoice, lazy-loaded', async () => {
    const route = PROVIDER_ROUTES.find(
      (candidate) => candidate.path === 'more/estimates-and-invoices/new-invoice',
    );

    expect(route, 'the route').toBeTruthy();
    expect(route!.title).toBe('New invoice');
    expect(route!.data).toEqual({ fullScreen: true, fromList: true, kind: 'invoice' });
    expect(route!.loadComponent, 'a lazy component').toBeTypeOf('function');
    expect(await route!.loadComponent!()).toBe(DocumentFormPage);
    const paths = PROVIDER_ROUTES.map((candidate) => candidate.path);
    expect(paths.indexOf('more/estimates-and-invoices/new-invoice')).toBeLessThan(
      paths.indexOf('more'),
    );
  });

  // Design Note 6.7-T2: the Notifications screen, no tab of its own (the tab it was opened from is in the router state).
  it('has the Notifications screen before More: titled Notifications, no tab and no data, lazy-loaded', async () => {
    const route = PROVIDER_ROUTES.find((candidate) => candidate.path === 'notifications');

    expect(route, 'the route').toBeTruthy();
    expect(route!.title).toBe('Notifications');
    expect(route!.data).toBeUndefined();
    expect(route!.loadComponent, 'a lazy component').toBeTypeOf('function');
    expect(route!.component, 'not an eager import').toBeUndefined();
    expect(await route!.loadComponent!()).toBe(NotificationsPage);
    const paths = PROVIDER_ROUTES.map((candidate) => candidate.path);
    expect(paths.indexOf('notifications')).toBeLessThan(paths.indexOf('more'));
  });

  it('does not make Notifications a tab or a button of the navigation', () => {
    expect(tabsOf(PROVIDER_ROUTES).map((tab) => tab.path)).not.toContain('notifications');
    expect(navItemsOf(PROVIDER_ROUTES).map((item) => item.label)).not.toContain('Notifications');
  });

  it('mounts the Invoice screens of a Job lazily at jobs/:jobId/invoices (Design Note 5.1-T2)', async () => {
    const route = PROVIDER_ROUTES.find((candidate) => candidate.path === 'jobs/:jobId/invoices');

    expect(route?.loadChildren).toBeDefined();
    expect(await route!.loadChildren!()).toBe(INVOICES_ROUTES);
  });

  it('names the New job sheet only as a lazy import in the Add job button', async () => {
    const action = navItemsOf(PROVIDER_ROUTES).find((item) => item.label === 'Add job');

    expect(action && !isTabLink(action)).toBe(true);
    if (action && !isTabLink(action)) {
      const sheet = await action.loadSheet();
      expect(sheet).toBe(JobForm);
    }
  });

  it('lists the tabs in the agreed order whatever the order of the routes', () => {
    const tabs = tabsOf([more, customers, jobs, calendar]);

    expect(tabs.map((tab) => tab.label)).toEqual(['Calendar', 'Jobs', 'Customers', 'More']);
    expect(tabs.map((tab) => tab.path)).toEqual(['calendar', 'jobs', 'customers', 'more']);
    expect(navItemsOf([more, customers, addJob, jobs]).map((item) => item.label)).toEqual([
      'Jobs',
      'Add job',
      'Customers',
      'More',
    ]);
  });

  it('does not list a route without a tab', () => {
    const inner: ProviderRoute = { path: 'company-profile' };

    expect(tabsOf([more, inner]).map((tab) => tab.path)).toEqual(['more']);
    expect(navItemsOf([more, inner]).map((item) => item.label)).toEqual(['More']);
  });

  it('opens the first existing tab: Home', () => {
    expect(firstTabUrl(PROVIDER_ROUTES)).toBe('/home');
  });

  it('skips the missing screens and takes the next tab in the order', () => {
    expect(firstTabUrl([more, customers])).toBe('/customers');
    expect(firstTabUrl([more, jobs, customers])).toBe('/jobs');
    expect(firstTabUrl([more, calendar, customers, jobs])).toBe('/calendar');
  });

  it('never opens the Add job button as the first screen: only a link tab is a screen', () => {
    expect(firstTabUrl([addJob, more])).toBe('/more');
    expect(firstTabUrl([more, addJob, customers])).toBe('/customers');
  });

  it('refuses to pick a screen when no route has a tab', () => {
    expect(() => firstTabUrl([{ path: 'company-profile' }])).toThrow();
    expect(() => firstTabUrl([addJob])).toThrow();
  });
});
