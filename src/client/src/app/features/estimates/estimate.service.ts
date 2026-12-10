import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EstimateResponse, EstimatesClient } from '../../api/generated/api-client';

/**
 * The calls of the Estimate screen (Design Note 4.1-T2): read, delete and generate the link of an Estimate. The form's
 * calls are in `shared/documents/document-form.service.ts`. Provided in root only, so a test's
 * `{ provide: EstimateService, useValue }` is the one the pages get.
 *
 * A failed call fails the Observable with what the generated client throws: the plain `ApiProblemDetails` object when
 * the server sends a problem body, else a `SwaggerException` (status 0 for no connection).
 */
@Injectable({ providedIn: 'root' })
export class EstimateService {
  private readonly estimates = inject(EstimatesClient);

  /** `DELETE /api/estimates/{id}?version=N` of a Draft Estimate (`204`). */
  delete(id: string, version: number): Observable<void> {
    return this.estimates.deleteEstimate(id, version);
  }

  /** `GET /api/estimates/{id}`: the Estimate with its Line items and the company block read live. */
  get(id: string): Observable<EstimateResponse> {
    return this.estimates.getEstimate(id);
  }

  /**
   * `POST /api/estimates/{id}/link` of a Draft Estimate (4.6-T1): the whole Estimate with `link` and `linkExpiresAt`.
   */
  generateLink(id: string): Observable<EstimateResponse> {
    return this.estimates.generateEstimateLink(id);
  }
}
