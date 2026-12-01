import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreateEstimateItemRequest,
  EstimateResponse,
  EstimatesClient,
  JobResponse,
  JobsClient,
  ProviderProfileResponse,
  ProvidersClient,
} from '../../api/generated/api-client';

/**
 * The Estimates of the Provider from the API (Design Note 4.1-T2 tests), and the two reads the new Estimate form needs
 * besides: the Job it is made for and the Company profile (features don't import each other, so not through
 * `JobService`). Provided in root only, so a test's `{ provide: EstimateService, useValue }` is the one the pages get.
 *
 * A failed call fails the Observable with what the generated client throws: the plain `ApiProblemDetails` object when
 * the server sends a problem body, else a `SwaggerException` (status 0 for no connection).
 *
 * A stub until the build (4.1-T2, step 3): every method throws, so its tests fail.
 */
@Injectable({ providedIn: 'root' })
export class EstimateService {
  private readonly estimates = inject(EstimatesClient);
  private readonly jobs = inject(JobsClient);
  private readonly providers = inject(ProvidersClient);

  /** `POST /api/jobs/{jobId}/estimates` with the Line items: the saved Draft Estimate (`201`). */
  create(jobId: string, items: readonly CreateEstimateItemRequest[]): Observable<EstimateResponse> {
    throw notBuilt('create', jobId, items.length, typeof this.estimates);
  }

  /** `GET /api/estimates/{id}`: the Estimate with its Line items and the company block read live. */
  get(id: string): Observable<EstimateResponse> {
    throw notBuilt('get', id, typeof this.estimates);
  }

  /** `GET /api/jobs/{id}`: the Job the form is opened from, with its `estimate` summary. */
  job(id: string): Observable<JobResponse> {
    throw notBuilt('job', id, typeof this.jobs);
  }

  /** `GET /api/providers/{id}`: the Company profile for the company block of a new Estimate. */
  profile(providerId: string): Observable<ProviderProfileResponse> {
    throw notBuilt('profile', providerId, typeof this.providers);
  }
}

function notBuilt(method: string, ...values: readonly unknown[]): Error {
  return new Error(
    `EstimateService.${method} is not built yet (4.1-T2): ${values.map(String).join(', ')}`,
  );
}
