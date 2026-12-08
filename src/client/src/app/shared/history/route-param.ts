import { ActivatedRouteSnapshot } from '@angular/router';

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
