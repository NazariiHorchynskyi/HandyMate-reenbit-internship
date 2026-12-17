import { OutputRef, Type } from '@angular/core';
import { Route } from '@angular/router';
import { DocumentKind, kindData } from '../../shared/documents/document-views';
import {
  NEW_ESTIMATE_FROM_LIST_URL,
  NEW_INVOICE_FROM_LIST_URL,
} from '../../shared/estimates/estimate-urls';
import { IconName } from '../../shared/ui/icon/icon';

export interface ProviderTab {
  readonly label: string;
  readonly icon: IconName;
  /** 1 Home, 2 Jobs, 3 Add job, 4 Customers, 5 More. Calendar has no place in the order. */
  readonly order: number;
}

export interface ProviderTabLink extends ProviderTab {
  readonly path: string;
}

/**
 * What the shell needs from a sheet it shows over the live screen (the New job sheet). The sheet lives in a feature and
 * is lazy-loaded, so the shell knows it through this contract only; it keeps its own state, the shell keeps the history
 * entry that makes the phone's Back close it.
 */
export interface ProviderSheet {
  /** The sheet is to go: Cancel, ✕, Esc and Discard, or what Back asked for. */
  readonly closed: OutputRef<void>;
  /** The sheet is done and the screen at this URL opens in place of the sheet's history entry (`replaceUrl`). */
  readonly navigated: OutputRef<string>;
  /** Back: closes what is on top of the sheet, or asks first when something would be lost. */
  requestClose(): void;
}

/** A sheet is named only in `PROVIDER_ROUTES`, as a lazy import, so the shell never imports a feature. */
export type ProviderSheetLoader = () => Promise<Type<ProviderSheet>>;

/** A button of the navigation that opens a sheet over the current screen, with no route of its own. Only words, no icon. */
export interface ProviderAction {
  readonly label: string;
  /** Its place among the tabs, in the order of `ProviderTab.order`. */
  readonly order: number;
  readonly loadSheet: ProviderSheetLoader;
}

/** What the navigation shows: a link to a tab, or a button that opens a sheet. */
export type ProviderNavItem = ProviderTabLink | ProviderAction;

export function isTabLink(item: ProviderNavItem): item is ProviderTabLink {
  return 'path' in item;
}

/**
 * An entry of `PROVIDER_ROUTES`. A route with `data.tab` is a tab of the navigation; one without it is a screen inside
 * a tab. An entry with `data.action` and no path is not a route: it is a button of the navigation (`screensOf` leaves
 * it out of the router).
 */
export interface ProviderRoute extends Route {
  readonly data?: {
    readonly tab?: ProviderTab;
    readonly action?: ProviderAction;
    /** No tab bar and no rail (the new Estimate form). */
    readonly fullScreen?: boolean;
    /** The new Estimate form opened from the Estimates list, with no Job yet (Design Note 4.14-T1). */
    readonly fromList?: boolean;
    /** The document of the form: 'invoice' for the new Invoice form (Design Note 5.2-T2); none is an Estimate. */
    readonly kind?: DocumentKind;
  };
}

/** Every signed-in screen, and the Add job button. A tab is shown only when its route is here. */
export const PROVIDER_ROUTES: readonly ProviderRoute[] = [
  {
    path: 'home',
    data: { tab: { label: 'Home', icon: 'home', order: 1 } },
    loadChildren: () => import('../../features/home/home.routes').then((m) => m.HOME_ROUTES),
  },
  // The Estimate screens of a Job (Design Note 4.1-T2 build, decision 1): no tab, before `jobs` so the more specific
  // path wins; the Jobs link stays active on `/jobs/…`.
  {
    path: 'jobs/:jobId/estimates',
    loadChildren: () =>
      import('../../features/estimates/estimates.routes').then((m) => m.ESTIMATES_ROUTES),
  },
  // The Invoice screens of a Job (Design Note 5.1-T2, decision 3), as the Estimate screens above.
  {
    path: 'jobs/:jobId/invoices',
    loadChildren: () =>
      import('../../features/invoices/invoices.routes').then((m) => m.INVOICES_ROUTES),
  },
  {
    path: 'jobs',
    data: { tab: { label: 'Jobs', icon: 'jobs', order: 2 } },
    loadChildren: () => import('../../features/jobs/jobs.routes').then((m) => m.JOBS_ROUTES),
  },
  {
    data: {
      action: {
        label: 'Add job',
        order: 3,
        loadSheet: () => import('../../features/jobs/job-form/job-form').then((m) => m.JobForm),
      },
    },
  },
  {
    path: 'customers',
    data: { tab: { label: 'Customers', icon: 'customers', order: 4 } },
    loadChildren: () =>
      import('../../features/customers/customers.routes').then((m) => m.CUSTOMERS_ROUTES),
  },
  // The new Estimate form opened from Estimates & Invoices, with Choose job (Design Note 4.14-T1, decision B1): the same
  // form as from a Job, full screen, before `more` so the more specific path wins.
  {
    path: NEW_ESTIMATE_FROM_LIST_URL.slice(1),
    title: 'New estimate',
    data: { fullScreen: true, fromList: true },
    loadComponent: () =>
      import('../../shared/documents/document-form-page/document-form-page').then(
        (m) => m.DocumentFormPage,
      ),
  },
  // The new Invoice form opened from the Invoices list (Design Note 5.6-T1, decision D1): the same form with `kind` 'invoice'.
  {
    path: NEW_INVOICE_FROM_LIST_URL.slice(1),
    title: 'New invoice',
    data: { fullScreen: true, fromList: true, ...kindData('invoice') },
    loadComponent: () =>
      import('../../shared/documents/document-form-page/document-form-page').then(
        (m) => m.DocumentFormPage,
      ),
  },
  // Notifications (Story 6.7, Design Note 6.7-T2): no tab; the tab it was opened from comes in the router state and the
  // page marks it in the bar (`setActiveTab`).
  {
    path: 'notifications',
    title: 'Notifications',
    loadComponent: () =>
      import('../../features/notifications/notifications-page/notifications-page').then(
        (m) => m.NotificationsPage,
      ),
  },
  {
    path: 'more',
    data: { tab: { label: 'More', icon: 'more', order: 5 } },
    loadChildren: () => import('../../features/more/more.routes').then((m) => m.MORE_ROUTES),
  },
];

/** The entries that are screens: the routes of the router. */
export function screensOf(routes: readonly ProviderRoute[]): readonly Route[] {
  return routes.filter((route) => route.data?.action === undefined);
}

export function tabsOf(routes: readonly ProviderRoute[]): readonly ProviderTabLink[] {
  return routes
    .flatMap((route) =>
      route.data?.tab && route.path ? [{ ...route.data.tab, path: route.path }] : [],
    )
    .sort((a, b) => a.order - b.order);
}

/** The links and the buttons of the navigation, in the agreed order. */
export function navItemsOf(routes: readonly ProviderRoute[]): readonly ProviderNavItem[] {
  const actions = routes.flatMap((route) => (route.data?.action ? [route.data.action] : []));
  return [...tabsOf(routes), ...actions].sort((a, b) => a.order - b.order);
}

/** Where `/` goes: the first existing link tab in the agreed order (a button is never a screen). */
export function firstTabUrl(routes: readonly ProviderRoute[]): string {
  const first = tabsOf(routes)[0];
  if (!first) {
    throw new Error('PROVIDER_ROUTES has no tab, so there is no screen to open.');
  }
  return `/${first.path}`;
}
