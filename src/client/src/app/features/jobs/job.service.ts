import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  AddExpenseRequest,
  AddVisitRequest,
  CreateJobRequest,
  DayVisitResponse,
  ExpenseResponse,
  ExpensesClient,
  InvoiceResponse,
  InvoicesClient,
  JobListResponse,
  JobResponse,
  JobsClient,
  UpdateExpenseRequest,
  UpdateJobRequest,
  UpdateVisitRequest,
  VisitResponse,
  VisitsClient,
} from '../../api/generated/api-client';

/**
 * The Provider's Jobs from the API (Design Note 3.1-T2c, part 2), and the Provider's Visits around a day for the
 * overlap warning of the Visit sheet (`VisitsClient`, `visitsOn`; Design Note 3.3-T4). Provided in root only, so a
 * test's `{ provide: JobService, useValue }` is the one the Job form (New job and Edit job) and the Visit sheet get.
 *
 * A failed call fails the Observable with what `JobsClient` throws: the plain `ApiProblemDetails` object when the
 * server sends a problem body (`400`, `401`, `429`, `500`), else a `SwaggerException` (status 0 for no connection, or a
 * status with no body). The Job form maps it with `toJobError`.
 */
@Injectable({ providedIn: 'root' })
export class JobService {
  private readonly client = inject(JobsClient);
  private readonly visits = inject(VisitsClient);
  private readonly expenses = inject(ExpensesClient);
  private readonly invoices = inject(InvoicesClient);

  /** `POST /api/jobs`: the saved Job (`201`, the same body as `GET /api/jobs/{id}`). */
  create(body: CreateJobRequest): Observable<JobResponse> {
    return this.client.createJob(body);
  }

  /**
   * `GET /api/jobs`: every Job of the Provider with the Provider's local date, `{ today, items }` (Story 3.7). A failed
   * call fails the Observable as `create` does; the Jobs screen shows "Couldn't load." for any failure.
   */
  list(): Observable<JobListResponse> {
    return this.client.listJobs();
  }

  /**
   * `GET /api/jobs/{id}`: the Job with its Visits. A failed call fails the Observable as `create` does; a `404` is the
   * problem body `resource.not_found` or, for an id that is not a GUID, a `SwaggerException` with status 404 and no body.
   */
  get(id: string): Observable<JobResponse> {
    return this.client.getJob(id);
  }

  /**
   * `POST /api/jobs/{jobId}/visits`: the added Visit (`201`, `version` 0). A failed call fails the Observable as
   * `create` does: `400 validation.failed` with the `visit.*` codes on `date`, `startTime`, `endTime` and `purpose`, or
   * `job.too_many_visits` on `visits`; `409 resource.changed_elsewhere`; `404 resource.not_found`. `toVisitError` maps
   * it.
   */
  addVisit(jobId: string, body: AddVisitRequest): Observable<VisitResponse> {
    return this.client.addVisit(jobId, body);
  }

  /**
   * `PUT /api/jobs/{jobId}/visits/{visitId}` with the whole Visit and the `version` of the Visit as last read: the
   * Visit with its `version` raised by 1 (`200`). A failed call fails as `addVisit` does, with `visit.past_locked` on
   * `visitId` for a Visit that is over.
   */
  updateVisit(jobId: string, visitId: string, body: UpdateVisitRequest): Observable<VisitResponse> {
    return this.client.updateVisit(jobId, visitId, body);
  }

  /**
   * `DELETE /api/jobs/{jobId}/visits/{visitId}`: nothing (`204`). A failed call fails as `addVisit` does: `404` for a
   * Visit that is already gone, `400 validation.failed` with `job.visits_required` on `visits` for the only Visit or
   * `visit.past_locked` for one that is over.
   */
  deleteVisit(jobId: string, visitId: string): Observable<void> {
    return this.client.deleteVisit(jobId, visitId);
  }

  /**
   * `POST /api/jobs/{jobId}/expenses` (`ExpensesClient`): the added Expense (`201`); the server raises the Job's
   * `version` by 1 (Design Note 6.1-T2). A failed call fails the Observable as `create` does: `400 validation.failed`
   * with the `expense.*` codes on `name` and `amount`, or `expense.too_many` on `expenses`; `409
   * resource.changed_elsewhere`; `404 resource.not_found`. `toExpenseError` maps it.
   */
  addExpense(jobId: string, body: AddExpenseRequest): Observable<ExpenseResponse> {
    return this.expenses.addExpense(jobId, body);
  }

  /**
   * `PUT /api/jobs/{jobId}/expenses/{expenseId}` with the name, the amount and the `version` of the Expense as last
   * read: the saved Expense (`200`); the server raises the Expense's and the Job's `version` by 1 (Design Note 6.2-T2).
   * A failed call fails as `addExpense` does: `400 validation.failed` with the `expense.*` codes on `name` and
   * `amount`, `409 resource.changed_elsewhere`, `404 resource.not_found`. `toExpenseError` maps it.
   */
  updateExpense(
    jobId: string,
    expenseId: string,
    body: UpdateExpenseRequest,
  ): Observable<ExpenseResponse> {
    return this.expenses.updateExpense(jobId, expenseId, body);
  }

  /**
   * `DELETE /api/jobs/{jobId}/expenses/{expenseId}?version=n`: nothing (`204`); the server raises the Job's `version`
   * by 1. A failed call fails as `updateExpense` does: `404` for an Expense that is already gone, `409` for one
   * edited since the read.
   */
  deleteExpense(jobId: string, expenseId: string, version: number): Observable<void> {
    return this.expenses.deleteExpense(jobId, expenseId, version);
  }

  /**
   * `POST /api/jobs/{id}/cancel` with the `version` of the Job as last read: the Canceled Job (`200`). A failed call
   * fails the Observable as `create` does: `409 resource.changed_elsewhere`, or `400 validation.failed` with
   * `job.completed_locked` or `job.already_canceled` on `id` (Design Note 3.5-T1b), or a `404`.
   */
  cancel(id: string, version: number): Observable<JobResponse> {
    return this.client.cancelJob(id, { version });
  }

  /**
   * `POST /api/jobs/{id}/move-to-active` with the `version` of the Job as last read: the Active Job (`200`). A failed
   * call fails the Observable as `cancel` does, with `job.not_canceled` on `id` for a Job that isn't Canceled.
   */
  moveToActive(id: string, version: number): Observable<JobResponse> {
    return this.client.moveToActive(id, { version });
  }

  /**
   * `PUT /api/jobs/{id}` with the description, the address (`undefined` for none) and the `version` of the Job as last
   * read: the Job with its `version` raised by 1 (`200`). A failed call fails the Observable with the problem body or a
   * `SwaggerException`: `409 resource.changed_elsewhere` for a Job changed since that read; `400 validation.failed` with
   * the `job.*` codes on `description` and `address`, or `job.locked` or `job.completed_locked` on `id`; a `404` for
   * a Job that is gone; status 0 or a `5xx` with no signal or a server error. `toJobError` maps it.
   */
  update(id: string, body: UpdateJobRequest): Observable<JobResponse> {
    return this.client.updateJob(id, body);
  }

  /**
   * `DELETE /api/jobs/{id}`, with no version (Design Note 3.6-T1, decision D2): nothing (`204`). A failed call fails the
   * Observable as `cancel` does: `409 resource.changed_elsewhere`, `400 validation.failed` with
   * `job.cannot_be_deleted`, `job.locked` or `job.completed_locked` on `id`, or a `404` for a Job already gone.
   */
  delete(id: string): Observable<void> {
    return this.client.deleteJob(id);
  }

  /**
   * `POST /api/jobs/{jobId}/invoices/from-estimate` with no body (5.7/5.8-T1): the new Pending Invoice made from the
   * Job's Approved Estimate (Design Note 5.7/5.8-T2: Add invoice on the Job screen calls it).
   */
  addInvoiceFromEstimate(jobId: string): Observable<InvoiceResponse> {
    return this.invoices.createInvoiceFromEstimate(jobId);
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
