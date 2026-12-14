import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { JobListResponse, JobsClient } from '../../api/generated/api-client';

/**
 * The Jobs list of the signed-in Provider (`GET /api/jobs`, 3.7-T1): every Job, Active, Completed and Canceled, with
 * `hasEstimate` and `hasInvoice` (5.6), read in full with no paging. The one read shared by Add estimate and Add invoice
 * on the Estimates & Invoices tabs and by Choose job on the new Estimate and Invoice forms (Design Notes 4.14-T1 and
 * 5.6-T1), so a filter or a retry added to the request is written once. Which Jobs take a document is `canAddEstimate`
 * in `shared/estimates/` and `canAddInvoice` in `shared/invoices/`, not this service.
 *
 * A failed call fails the Observable with what the generated client throws: the plain `ApiProblemDetails` object when
 * the server sends a problem body, else a `SwaggerException` (status 0 for no connection).
 */
@Injectable({ providedIn: 'root' })
export class JobListService {
  private readonly client = inject(JobsClient);

  /** `GET /api/jobs`: the Jobs list with the Provider's `today`. */
  list(): Observable<JobListResponse> {
    return this.client.listJobs();
  }
}
