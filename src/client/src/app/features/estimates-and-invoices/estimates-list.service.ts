import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  EstimateListResponse,
  EstimatesClient,
  JobListResponse,
  JobsClient,
} from '../../api/generated/api-client';

/**
 * Every Estimate of the signed-in Provider, for the Estimates tab (`GET /api/estimates`, 4.13-T1), and every Job, for
 * Add estimate (`GET /api/jobs` with `hasEstimate`, Design Note 4.14-T1).
 */
@Injectable({ providedIn: 'root' })
export class EstimatesListService {
  private readonly client = inject(EstimatesClient);
  private readonly jobsClient = inject(JobsClient);

  list(): Observable<EstimateListResponse> {
    return this.client.listEstimates();
  }

  /** The Jobs list: Add estimate opens the form only when one of them takes a new Estimate. */
  jobs(): Observable<JobListResponse> {
    return this.jobsClient.listJobs();
  }
}
