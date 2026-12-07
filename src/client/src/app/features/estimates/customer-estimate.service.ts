import { Injectable, inject } from '@angular/core';
import { Observable, map, timeout } from 'rxjs';
import { PublicEstimateResponse, PublicEstimatesClient } from '../../api/generated/api-client';

/**
 * The Estimate a Customer opens from its link (Design Note 4.7-T2), by the token of the link, with no session: the
 * auth interceptor leaves `/api/public/` untouched. Provided in root only, so a test's stubbed `PublicEstimatesClient`
 * is the one it calls.
 *
 * A failed call fails the Observable with what the generated client throws: the plain `ApiProblemDetails` object when
 * the server sends a problem body (`404 estimate.link_expired` for an unknown, deleted or expired link,
 * `410 estimate.canceled`), else a `SwaggerException` (status 0 for no connection), or a `TimeoutError` after
 * `CUSTOMER_REQUEST_TIMEOUT_MS`.
 */
/**
 * How long one read may take before it counts as failed (a stalled request on a weak signal): the page then shows
 * "Couldn't load." with Try again, and a version check simply lets the next one run.
 */
export const CUSTOMER_REQUEST_TIMEOUT_MS = 15_000;

@Injectable({ providedIn: 'root' })
export class CustomerEstimateService {
  private readonly estimates = inject(PublicEstimatesClient);

  /** `GET /api/public/estimates/{token}`: the Estimate as the Customer sees it, with its version. */
  get(token: string): Observable<PublicEstimateResponse> {
    return this.estimates.getPublicEstimate(token).pipe(timeout(CUSTOMER_REQUEST_TIMEOUT_MS));
  }

  /** `GET /api/public/estimates/{token}/version`: only the version, for the page's check for a change. */
  version(token: string): Observable<number> {
    return this.estimates.getPublicEstimateVersion(token).pipe(
      timeout(CUSTOMER_REQUEST_TIMEOUT_MS),
      map((answer) => answer.version),
    );
  }

  /**
   * `POST /api/public/estimates/{token}/approve`: the Customer approves the version the page loaded. Answers with the
   * Customer's view with `approvedOn`; `409 estimate.already_answered` carries the saved `answer`.
   */
  approve(token: string, version: number): Observable<PublicEstimateResponse> {
    return this.estimates
      .approvePublicEstimate(token, { version })
      .pipe(timeout(CUSTOMER_REQUEST_TIMEOUT_MS));
  }

  /** `POST /api/public/estimates/{token}/reject`: as `approve`, with the Customer's comment (the page trims it). */
  reject(token: string, version: number, comment: string): Observable<PublicEstimateResponse> {
    return this.estimates
      .rejectPublicEstimate(token, { version, comment })
      .pipe(timeout(CUSTOMER_REQUEST_TIMEOUT_MS));
  }
}
