import { environment } from '../../environments/environment';

/** Settings that differ between environments and are read when the page loads, not when the app is built. */
export interface RuntimeConfig {
  /** Base URL of the API, without a trailing slash. Empty: same origin as the client. */
  apiBaseUrl: string;
}

/** Served by nginx in the production image (from its `API_URL` setting). Absent with `ng serve`. */
export const CONFIG_URL = '/config.json';

/**
 * Loads `/config.json`. Without the file (404, or an answer that is not JSON, as the dev server gives) the build-time
 * `environment.apiBaseUrl` is used. A file that exists but is wrong throws, so the app never calls a wrong API.
 */
export async function loadRuntimeConfig(fetchFile: typeof fetch = fetch): Promise<RuntimeConfig> {
  const response = await fetchFile(CONFIG_URL, {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });

  const isJson = response.headers.get('Content-Type')?.includes('json') ?? false;
  if (response.status === 404 || (response.ok && !isJson)) {
    return { apiBaseUrl: environment.apiBaseUrl };
  }
  if (!response.ok) {
    throw new Error(`${CONFIG_URL} answered with status ${response.status}.`);
  }

  const body: unknown = await response.json();
  const apiUrl = (body as { apiUrl?: unknown } | null)?.apiUrl;
  const origin = typeof apiUrl === 'string' ? apiUrl.replace(/\/+$/, '') : '';
  if (!HTTPS_ORIGIN.test(origin)) {
    throw new Error(`${CONFIG_URL} has no valid "apiUrl".`);
  }
  return { apiBaseUrl: origin };
}

/** Same rule as src/client/nginx/10-check-api-url.sh: the CSP allows only this origin. */
const HTTPS_ORIGIN = /^https:\/\/[A-Za-z0-9.-]+(:\d{1,5})?$/;
