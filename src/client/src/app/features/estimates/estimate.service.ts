import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreateEstimateItemRequest,
  EstimateResponse,
  EstimatesClient,
  JobListResponse,
  JobResponse,
  JobsClient,
  ProviderProfileResponse,
  ProvidersClient,
} from '../../api/generated/api-client';

/**
 * The Estimates of the Provider from the API (Design Note 4.1-T2), and the two reads the new Estimate form needs
 * besides: the Job it is made for and the Company profile (features don't import each other, so not through
 * `JobService`). Provided in root only, so a test's `{ provide: EstimateService, useValue }` is the one the pages get.
 *
 * A failed call fails the Observable with what the generated client throws: the plain `ApiProblemDetails` object when
 * the server sends a problem body, else a `SwaggerException` (status 0 for no connection).
 */
@Injectable({ providedIn: 'root' })
export class EstimateService {
  private readonly estimates = inject(EstimatesClient);
  private readonly jobsClient = inject(JobsClient);
  private readonly providers = inject(ProvidersClient);

  /** `POST /api/jobs/{jobId}/estimates` with the Line items: the saved Draft Estimate (`201`). */
  create(jobId: string, items: readonly CreateEstimateItemRequest[]): Observable<EstimateResponse> {
    return this.estimates.createEstimate(jobId, { items: [...items] });
  }

  /** `PUT /api/estimates/{id}` with the Line items and the `version` as read: the changed Draft Estimate (`200`). */
  update(
    id: string,
    version: number,
    items: readonly CreateEstimateItemRequest[],
  ): Observable<EstimateResponse> {
    return this.estimates.updateEstimate(id, { items: [...items], version });
  }

  /**
   * `POST /api/estimates/{id}/revise` of a Not approved Estimate (4.11-T1) with the Line items and the `version` as
   * read: the Estimate, Pending again with a new link (`200`).
   */
  revise(
    id: string,
    version: number,
    items: readonly CreateEstimateItemRequest[],
  ): Observable<EstimateResponse> {
    return this.estimates.reviseEstimate(id, { items: [...items], version });
  }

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

  /** `GET /api/jobs/{id}`: the Job the form is opened from, with its `estimate` summary. */
  job(id: string): Observable<JobResponse> {
    return this.jobsClient.getJob(id);
  }

  /**
   * `GET /api/jobs`: every Job of the Provider with `hasEstimate`, for Choose job on the new Estimate form opened from
   * the Estimates list (Design Note 4.14-T1); read on each opening of the sheet.
   */
  jobs(): Observable<JobListResponse> {
    return this.jobsClient.listJobs();
  }

  /** `GET /api/providers/{id}`: the Company profile for the company block of a new Estimate. */
  profile(providerId: string): Observable<ProviderProfileResponse> {
    return this.providers.getProvider(providerId);
  }
}
