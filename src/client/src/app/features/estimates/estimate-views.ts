import { ActivatedRouteSnapshot } from '@angular/router';

/** "Couldn't load…" of a failed read on the Estimate screens, with Try again (the Job screen's wording). */
export const ESTIMATE_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

/** The route parameter `name` of `route` or of a route above it (`jobId` is on `jobs/:jobId/estimates`). */
export function routeParam(route: ActivatedRouteSnapshot, name: string): string {
  for (let at: ActivatedRouteSnapshot | null = route; at; at = at.parent) {
    const value = at.paramMap.get(name);
    if (value) {
      return value;
    }
  }
  return '';
}

/** The Job screen of `jobId`: where "‹ Job" goes. */
export function jobUrlOf(jobId: string): string {
  return `/jobs/${jobId}`;
}

/** The read-only screen of the Estimate `id` of the Job `jobId`. */
export function estimateUrlOf(jobId: string, id: string): string {
  return `/jobs/${jobId}/estimates/${id}`;
}
