import { Injectable } from '@angular/core';
import { EMPTY, Observable } from 'rxjs';

/**
 * A Visit of a new Job, as the server takes it (agreed with the server task 3.1-T1a, 24 Nov): three separate string
 * fields with no time zone, the local date and time in the Provider's time zone. `date` is `yyyy-MM-dd`, `startTime`
 * and `endTime` are 24-hour `HH:mm:ss` (the form turns the 12-hour time the Provider sees into it before sending).
 * Whether the server also takes `HH:mm` is not checked, so seconds are always sent.
 */
export interface CreateVisitRequest {
  readonly date: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly purpose: string;
}

/**
 * The body of `POST /api/jobs`: the description is already trimmed; an empty Address is sent as `null`. The Address
 * keeps the Customer Address rules: letters, digits and `. , ' " & / ( ) ! - #`, up to 250 characters.
 */
export interface CreateJobRequest {
  readonly customerId: string;
  readonly address: string | null;
  readonly description: string;
  readonly visits: readonly CreateVisitRequest[];
}

/** The Customer in a Job answer; `phone` is the Customer's first phone as 10 digits, or `null`. */
export interface JobCustomerResponse {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
}

/** A Visit in a Job answer. */
export interface VisitResponse extends CreateVisitRequest {
  readonly id: string;
}

/**
 * The answer of `POST /api/jobs` (`201 Created`, the same body as `GET /api/jobs/{id}`, with the id also in the
 * `Location` header). The form needs only `id`, to open `/jobs/{id}`. `status` is `Active` and `createdOn` is
 * `yyyy-MM-dd`; the Visits are sorted by date, then by start time.
 */
export interface JobResponse {
  readonly id: string;
  readonly status: string;
  readonly createdOn: string;
  readonly customer: JobCustomerResponse;
  readonly address: string | null;
  readonly description: string;
  readonly visits: readonly VisitResponse[];
  readonly version: number;
}

/**
 * Stub for 3.1-T2b; 3.1-T2c builds it. `JobService` stays: it becomes a thin wrapper over the generated
 * `JobsClient.createJob` (as `CatalogItemService` wraps its client), and the generated `CreateJobRequest`,
 * `CreateVisitRequest` and `JobResponse` replace the types above once the server task is merged. The form tests
 * provide `JobService.create`, so they keep working. It sends nothing now; the tests replace it.
 */
@Injectable({ providedIn: 'root' })
export class JobService {
  /** `POST /api/jobs`. */
  create(body: CreateJobRequest): Observable<JobResponse> {
    void body;
    return EMPTY;
  }
}
