import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { CreateJobRequest, JobResponse, JobsClient } from '../../api/generated/api-client';

/**
 * The Provider's Jobs from the API (Design Note 3.1-T2c, part 2). Provided in root only, so a test's
 * `{ provide: JobService, useValue }` is the one the New job form gets.
 *
 * A failed call fails the Observable with what `JobsClient` throws: the plain `ApiProblemDetails` object when the
 * server sends a problem body (`400`, `401`, `429`, `500`), else a `SwaggerException` (status 0 for no connection, or a
 * status with no body). The New job form maps it with `toJobError`.
 */
@Injectable({ providedIn: 'root' })
export class JobService {
  private readonly client = inject(JobsClient);

  /** `POST /api/jobs`: the saved Job (`201`, the same body as `GET /api/jobs/{id}`). */
  create(body: CreateJobRequest): Observable<JobResponse> {
    return this.client.createJob(body);
  }

  /**
   * `GET /api/jobs/{id}`: the Job with its Visits. A failed call fails the Observable as `create` does; a `404` is the
   * problem body `resource.not_found` or, for an id that is not a GUID, a `SwaggerException` with status 404 and no body.
   *
   * Stub for 3.4-T1b; 3.4-T1c builds it.
   */
  get(id: string): Observable<JobResponse> {
    throw new Error(`JobService.get(${id}) is not built`);
  }

  /**
   * `POST /api/jobs/{id}/cancel` with the `version` of the Job as last read: the Canceled Job (`200`). A failed call
   * fails the Observable as `create` does: `409 resource.changed_elsewhere`, or `400 validation.failed` with
   * `job.completed_locked` or `job.already_canceled` on `id` (Design Note 3.5-T1b).
   *
   * Stub for 3.5-T2b; 3.5-T2c builds it.
   */
  cancel(id: string, version: number): Observable<JobResponse> {
    throw new Error(`JobService.cancel(${id}, ${version}) is not built`);
  }

  /**
   * `POST /api/jobs/{id}/move-to-active` with the `version` of the Job as last read: the Active Job (`200`). A failed
   * call fails the Observable as `cancel` does, with `job.not_canceled` on `id` for a Job that isn't Canceled.
   *
   * Stub for 3.5-T2b; 3.5-T2c builds it.
   */
  moveToActive(id: string, version: number): Observable<JobResponse> {
    throw new Error(`JobService.moveToActive(${id}, ${version}) is not built`);
  }
}
