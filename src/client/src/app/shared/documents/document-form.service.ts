import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  EstimateResponse,
  EstimatesClient,
  InvoiceResponse,
  InvoicesClient,
  JobResponse,
  JobsClient,
  LineItemRequest,
  ProviderProfileResponse,
  ProvidersClient,
} from '../../api/generated/api-client';

/**
 * The calls of the shared document form (`DocumentFormPage`): create, read, update, revise and delete of an Estimate,
 * create of an Invoice (5.2-T2), and the two reads the form needs besides: the Job it is made for and the Company profile (`shared/` doesn't import
 * the features, so not through `EstimateService` or `JobService`). Provided in root only, so a test's
 * `{ provide: DocumentFormService, useValue }` is the one the form gets.
 *
 * A failed call fails the Observable with what the generated client throws: the plain `ApiProblemDetails` object when
 * the server sends a problem body, else a `SwaggerException` (status 0 for no connection).
 */
@Injectable({ providedIn: 'root' })
export class DocumentFormService {
  private readonly estimates = inject(EstimatesClient);
  private readonly invoices = inject(InvoicesClient);
  private readonly jobsClient = inject(JobsClient);
  private readonly providers = inject(ProvidersClient);

  /** `POST /api/jobs/{jobId}/estimates` with the Line items: the saved Draft Estimate (`201`). */
  create(jobId: string, items: readonly LineItemRequest[]): Observable<EstimateResponse> {
    return this.estimates.createEstimate(jobId, { items: [...items] });
  }

  /** `PUT /api/estimates/{id}` with the Line items and the `version` as read: the changed Draft Estimate (`200`). */
  update(
    id: string,
    version: number,
    items: readonly LineItemRequest[],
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
    items: readonly LineItemRequest[],
  ): Observable<EstimateResponse> {
    return this.estimates.reviseEstimate(id, { items: [...items], version });
  }

  /**
   * `POST /api/jobs/{jobId}/invoices` with the Line items (5.2-T1): the saved Pending Invoice (`201`) of a Job with no
   * Estimate and no Invoice.
   */
  createInvoice(jobId: string, items: readonly LineItemRequest[]): Observable<InvoiceResponse> {
    return this.invoices.createInvoice(jobId, { items: [...items] });
  }

  /** `GET /api/invoices/{id}`: the Invoice of the Edit invoice form (Design Note 5.7/5.8-T2). */
  getInvoice(id: string): Observable<InvoiceResponse> {
    return this.invoices.getInvoice(id);
  }

  /** `PUT /api/invoices/{id}` with the Line items and the `version` as read (5.7/5.8-T1): the changed Pending Invoice. */
  updateInvoice(
    id: string,
    version: number,
    items: readonly LineItemRequest[],
  ): Observable<InvoiceResponse> {
    return this.invoices.updateInvoice(id, { items: [...items], version });
  }

  /**
   * `POST /api/invoices/{id}/revise` of a Rejected Invoice (5.10/5.11-T1) with the Line items and the `version` as read:
   * the Invoice, Pending again with a new link (`200`). Here, not in `InvoiceService`: `shared/` never imports a feature.
   */
  reviseInvoice(
    id: string,
    version: number,
    items: readonly LineItemRequest[],
  ): Observable<InvoiceResponse> {
    return this.invoices.reviseInvoice(id, { items: [...items], version });
  }

  /** `DELETE /api/invoices/{id}?version=N` of a Pending Invoice (5.7/5.8-T1, `204`). */
  deleteInvoice(id: string, version: number): Observable<void> {
    return this.invoices.deleteInvoice(id, version);
  }

  /** `DELETE /api/estimates/{id}?version=N` of a Draft Estimate (`204`). */
  delete(id: string, version: number): Observable<void> {
    return this.estimates.deleteEstimate(id, version);
  }

  /** `GET /api/estimates/{id}`: the Estimate with its Line items and the company block read live. */
  get(id: string): Observable<EstimateResponse> {
    return this.estimates.getEstimate(id);
  }

  /** `GET /api/jobs/{id}`: the Job the form is opened from, with its `estimate` and `invoice` summaries. */
  job(id: string): Observable<JobResponse> {
    return this.jobsClient.getJob(id);
  }

  /** `GET /api/providers/{id}`: the Company profile for the company block of a new document. */
  profile(providerId: string): Observable<ProviderProfileResponse> {
    return this.providers.getProvider(providerId);
  }
}
