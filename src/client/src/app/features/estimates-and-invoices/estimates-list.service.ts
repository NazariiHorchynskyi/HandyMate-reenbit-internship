import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EstimateListResponse, EstimatesClient } from '../../api/generated/api-client';

/**
 * Every Estimate of the signed-in Provider, for the Estimates tab (`GET /api/estimates`, 4.13-T1). Add estimate reads
 * the Jobs through the shared `JobListService` (Design Note 4.14-T1).
 */
@Injectable({ providedIn: 'root' })
export class EstimatesListService {
  private readonly client = inject(EstimatesClient);

  list(): Observable<EstimateListResponse> {
    return this.client.listEstimates();
  }
}
