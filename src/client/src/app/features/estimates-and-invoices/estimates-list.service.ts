import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable } from 'rxjs';
import {
  EstimateListResponse,
  EstimatesClient,
  JobListResponse,
} from '../../api/generated/api-client';

/** Every Estimate of the signed-in Provider, for the Estimates tab (`GET /api/estimates`, 4.13-T1). */
@Injectable({ providedIn: 'root' })
export class EstimatesListService {
  private readonly client = inject(EstimatesClient);

  list(): Observable<EstimateListResponse> {
    return this.client.listEstimates();
  }

  /** `GET /api/jobs`, for Add estimate. Stub for the failing tests (Design Note 4.14-T1, step B): the build fills it in. */
  jobs(): Observable<JobListResponse> {
    return EMPTY;
  }
}
