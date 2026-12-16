import ngswConfig from '../../ngsw-config.json';
import { isCustomerPath, serviceWorkerEnabled } from './app.config';

/*
 * The service worker and the Customer's pages (Design Note 4.7-T2, decision 5; 5.9-T2, decision 8): not registered when
 * the app starts on `/e/` or `/i/`, and `/e/*` and `/i/*` never served from its cache (`navigationUrls` leaves them out).
 */

/** Angular's default `navigationUrls`: every path but files and paths with `__`. */
const DEFAULT_NAVIGATION_URLS = ['/**', '!/**/*.*', '!/**/*__*', '!/**/*__*/**'];

describe('the service worker on the Customer page (4.7-T2)', () => {
  it.each(['/e/abc', '/e/q7Lm2Xv9TzR4kWb8Nc1PdA', '/i/abc', '/i/abc/pay'])(
    'is off when the app starts on %s',
    (path) => {
      expect(isCustomerPath(path)).toBe(true);
    },
  );

  it.each([
    '/',
    '/home',
    '/sign-in',
    '/jobs/job-1/estimates/e-1',
    '/jobs/job-1/invoices/i-1',
    '/estimates',
    '/everything',
    '/invoices',
  ])('stays on when the app starts on %s', (path) => {
    expect(isCustomerPath(path)).toBe(false);
  });

  it('keeps the default navigation URLs and leaves /e/** and /i/** out of them', () => {
    const { navigationUrls } = ngswConfig as { navigationUrls?: string[] };

    expect(navigationUrls).toEqual([...DEFAULT_NAVIGATION_URLS, '!/e/**', '!/i/**']);
  });

  it.each([
    { devMode: false, path: '/home', enabled: true },
    { devMode: false, path: '/e/abc', enabled: false },
    { devMode: false, path: '/i/abc', enabled: false },
    { devMode: true, path: '/home', enabled: false },
    { devMode: true, path: '/e/abc', enabled: false },
  ])(
    'serviceWorkerEnabled is $enabled in dev mode $devMode on $path (review fix)',
    ({ devMode, path, enabled }) => {
      expect(serviceWorkerEnabled(devMode, path)).toBe(enabled);
    },
  );

  it('asks the network first for a page, so a new route works before the worker updates (review fix)', () => {
    expect((ngswConfig as { navigationRequestStrategy?: string }).navigationRequestStrategy).toBe(
      'freshness',
    );
  });

  it('has no data groups, so no API answer is cached', () => {
    expect((ngswConfig as { dataGroups?: unknown }).dataGroups).toBeUndefined();
  });
});
