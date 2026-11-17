import { PROVIDER_ROUTES, ProviderRoute, firstTabUrl, tabsOf } from './provider-routes';

const jobs: ProviderRoute = {
  path: 'jobs',
  data: { tab: { label: 'Jobs', icon: 'info', order: 1 } },
};
const calendar: ProviderRoute = {
  path: 'calendar',
  data: { tab: { label: 'Calendar', icon: 'info', order: 2 } },
};
const customers: ProviderRoute = {
  path: 'customers',
  data: { tab: { label: 'Customers', icon: 'info', order: 3 } },
};
const more: ProviderRoute = {
  path: 'more',
  data: { tab: { label: 'More', icon: 'more', order: 4 } },
};

describe('provider routes', () => {
  it('has the Jobs, Customers and More tabs for now, because the Calendar does not exist', () => {
    expect(tabsOf(PROVIDER_ROUTES).map((tab) => tab.label)).toEqual(['Jobs', 'Customers', 'More']);
    expect(tabsOf(PROVIDER_ROUTES).map((tab) => tab.icon)).toEqual(['jobs', 'customers', 'more']);
    expect(tabsOf(PROVIDER_ROUTES).map((tab) => tab.order)).toEqual([1, 3, 4]);
    expect(tabsOf(PROVIDER_ROUTES).map((tab) => tab.path)).toEqual(['jobs', 'customers', 'more']);
  });

  it('lists the tabs in the agreed order whatever the order of the routes', () => {
    const tabs = tabsOf([more, customers, jobs, calendar]);

    expect(tabs.map((tab) => tab.label)).toEqual(['Jobs', 'Calendar', 'Customers', 'More']);
    expect(tabs.map((tab) => tab.path)).toEqual(['jobs', 'calendar', 'customers', 'more']);
  });

  it('does not list a route without a tab', () => {
    const inner: ProviderRoute = { path: 'company-profile' };

    expect(tabsOf([more, inner]).map((tab) => tab.path)).toEqual(['more']);
  });

  it('opens the first existing tab: Jobs', () => {
    expect(firstTabUrl(PROVIDER_ROUTES)).toBe('/jobs');
  });

  it('skips the missing screens and takes the next tab in the order', () => {
    expect(firstTabUrl([more, customers])).toBe('/customers');
    expect(firstTabUrl([more, calendar, customers])).toBe('/calendar');
    expect(firstTabUrl([more, calendar, customers, jobs])).toBe('/jobs');
  });

  it('refuses to pick a screen when no route has a tab', () => {
    expect(() => firstTabUrl([{ path: 'company-profile' }])).toThrow();
  });
});
