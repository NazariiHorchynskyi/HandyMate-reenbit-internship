import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { PublicEstimateResponse, PublicEstimatesClient } from '../../api/generated/api-client';

/**
 * The Estimate a Customer opens from its link (Design Note 4.7-T2), by the token of the link, with no session: the
 * auth interceptor leaves `/api/public/` untouched. Provided in root only, so a test's stubbed `PublicEstimatesClient`
 * is the one it calls.
 *
 * A failed call fails the Observable with what the generated client throws: the plain `ApiProblemDetails` object when
 * the server sends a problem body (`404 estimate.link_expired` for an unknown, deleted or expired link,
 * `410 estimate.canceled`), else a `SwaggerException` (status 0 for no connection).
 */
@Injectable({ providedIn: 'root' })
export class CustomerEstimateService {
  private readonly estimates = inject(PublicEstimatesClient);

  /** `GET /api/public/estimates/{token}`: the Estimate as the Customer sees it, with its version. */
  get(token: string): Observable<PublicEstimateResponse> {
    return this.estimates.getPublicEstimate(token);
  }

  /** `GET /api/public/estimates/{token}/version`: only the version, for the page's check for a change. */
  version(token: string): Observable<number> {
    return this.estimates.getPublicEstimateVersion(token).pipe(map((answer) => answer.version));
  }
}
