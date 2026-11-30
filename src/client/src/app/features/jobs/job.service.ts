import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  CreateJobRequest,
  DayVisitResponse,
  JobResponse,
  JobsClient,
  VisitsClient,
} from '../../api/generated/api-client';

/**
 * The Provider's Jobs from the API (Design Note 3.1-T2c, part 2), and the Provider's Visits around a day for the
 * overlap warning of the Visit sheet (`VisitsClient`, `visitsOn`; Design Note 3.3-T4). Provided in root only, so a
 * test's `{ provide: JobService, useValue }` is the one the New job form and the Visit sheet get.
 *
 * A failed call fails the Observable with what `JobsClient` throws: the plain `ApiProblemDetails` object when the
 * server sends a problem body (`400`, `401`, `429`, `500`), else a `SwaggerException` (status 0 for no connection, or a
 * status with no body). The New job form maps it with `toJobError`.
 */
@Injectable({ providedIn: 'root' })
export class JobService {
  private readonly client = inject(JobsClient);
  private readonly visits = inject(VisitsClient);

  /** `POST /api/jobs`: the saved Job (`201`, the same body as `GET /api/jobs/{id}`). */
  create(body: CreateJobRequest): Observable<JobResponse> {
    return this.client.createJob(body);
  }

  /**
   * `GET /api/visits?date=`: the Provider's Visits on every Job dated the day before `date` (`yyyy-MM-dd`), on it and
   * the next day, for the overlap warning of the Visit sheet (Design Note 3.3-T4).
   */
  visitsOn(date: string): Observable<DayVisitResponse[]> {
    // The generated client gives `null` for an empty body: no Visits, not an error.
    return this.visits.listVisits(date).pipe(map((visits) => visits ?? []));
  }
}
