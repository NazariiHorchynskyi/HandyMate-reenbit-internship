import { Route } from '@angular/router';
import { IconName } from '../../shared/ui/icon/icon';

export interface ProviderTab {
  readonly label: string;
  readonly icon: IconName;
  /** 1 Jobs, 2 Calendar, 3 Customers, 4 More. */
  readonly order: number;
}

export interface ProviderTabLink extends ProviderTab {
  readonly path: string;
}

/** A route with `data.tab` is a tab of the navigation; one without it is a screen inside a tab. */
export interface ProviderRoute extends Route {
  readonly data?: { readonly tab?: ProviderTab };
}

/** Every signed-in screen. A tab is shown only when its route is here. */
export const PROVIDER_ROUTES: readonly ProviderRoute[] = [
  {
    path: 'jobs',
    data: { tab: { label: 'Jobs', icon: 'jobs', order: 1 } },
    loadChildren: () => import('../../features/jobs/jobs.routes').then((m) => m.JOBS_ROUTES),
  },
  {
    path: 'customers',
    data: { tab: { label: 'Customers', icon: 'customers', order: 3 } },
    loadChildren: () =>
      import('../../features/customers/customers.routes').then((m) => m.CUSTOMERS_ROUTES),
  },
  {
    path: 'more',
    data: { tab: { label: 'More', icon: 'more', order: 4 } },
    loadChildren: () => import('../../features/more/more.routes').then((m) => m.MORE_ROUTES),
  },
];

export function tabsOf(routes: readonly ProviderRoute[]): readonly ProviderTabLink[] {
  return routes
    .flatMap((route) =>
      route.data?.tab && route.path ? [{ ...route.data.tab, path: route.path }] : [],
    )
    .sort((a, b) => a.order - b.order);
}

/** Where `/` goes: the first existing tab in the agreed order. */
export function firstTabUrl(routes: readonly ProviderRoute[]): string {
  const first = tabsOf(routes)[0];
  if (!first) {
    throw new Error('PROVIDER_ROUTES has no tab, so there is no screen to open.');
  }
  return `/${first.path}`;
}
