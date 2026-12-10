import { jobUrlOf } from '../jobs/job-url';

/**
 * Where a screen opened from another feature returns to, with the word of its worded back (Design Note 4.3-T2 tests,
 * decision 4): the new Estimate form opens Tax & Time zone with `{ label: 'Estimate', url }`, and the settings page
 * shows "‹ Estimate". Passed in the router state under `RETURN_TARGET_KEY`, so it lasts for that one navigation.
 */
export interface ReturnTarget {
  readonly label: string;
  readonly url: string;
}

/** The key of the return target in the router state (`history.state`). */
export const RETURN_TARGET_KEY = 'returnTarget';

/** The return target in a router state, or `null` when there is none or it is not one. */
export function returnTargetOf(state: unknown): ReturnTarget | null {
  if (typeof state !== 'object' || state === null) {
    return null;
  }
  const target = (state as Record<string, unknown>)[RETURN_TARGET_KEY];
  if (typeof target !== 'object' || target === null) {
    return null;
  }
  const { label, url } = target as Record<string, unknown>;
  return typeof label === 'string' && label !== '' && typeof url === 'string' && isAppPath(url)
    ? { label, url }
    : null;
}

/** A path of this app: starts with one `/`, so never another host (`//host`, `/\host`). */
function isAppPath(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//') && !url.includes('\\');
}

/** The router state that passes `target` on to the next screen: what `returnTargetOf` reads. */
export function returnStateOf(target: ReturnTarget): Record<string, ReturnTarget> {
  return { [RETURN_TARGET_KEY]: target };
}

/** The return target the screen was opened with, else the Job of the URL as "Job" (Design Note 4.4-T2, decision 3). */
export function originOf(state: unknown, jobId: string): ReturnTarget {
  return returnTargetOf(state) ?? { label: 'Job', url: jobUrlOf(jobId) };
}
