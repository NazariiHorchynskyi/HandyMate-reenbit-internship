import { Injectable, inject } from '@angular/core';
import { Observable, timeout } from 'rxjs';
import { InvoiceResponse, InvoicesClient } from '../../api/generated/api-client';

/**
 * The calls of the Invoice screen (Design Note 5.3-T2, decision 6): read an Invoice, generate its link and mark it
 * paid in cash (Design Note 5.10-T2). The form's calls are in `shared/documents/document-form.service.ts`. Provided in
 * root only, so a test's `{ provide: InvoiceService, useValue }` is the one the pages get.
 *
 * A failed call fails the Observable with what the generated client throws: the plain `ApiProblemDetails` object when
 * the server sends a problem body, else a `SwaggerException` (status 0 for no connection).
 */
/**
 * How long Paid in cash may take before it counts as failed (a stalled request on a weak signal): the screen then reads
 * the Invoice once, as the payment may have been saved (Design Note 5.10-T2).
 */
export const PAY_IN_CASH_TIMEOUT_MS = 15_000;

/** The time limit of that read after a Paid in cash that failed: short, so the Provider gets an answer soon. */
export const PAY_IN_CASH_CHECK_TIMEOUT_MS = 5_000;

@Injectable({ providedIn: 'root' })
export class InvoiceService {
  private readonly invoices = inject(InvoicesClient);

  /** `GET /api/invoices/{id}`: the Invoice with its Line items, the company block and the link while it works. */
  get(id: string): Observable<InvoiceResponse> {
    return this.invoices.getInvoice(id);
  }

  /** `POST /api/invoices/{id}/link` of a Pending Invoice (5.3-T1): the whole Invoice with `link` and `linkExpiresAt`. */
  generateLink(id: string): Observable<InvoiceResponse> {
    return this.invoices.generateInvoiceLink(id);
  }

  /**
   * `POST /api/invoices/{id}/paid-in-cash` of a Pending Invoice (5.9-T1; Design Note 5.10-T2, decision 7) with the
   * version the screen shows: the whole Invoice, Paid with `paidOn` and `paymentMethod` Cash. It also completes the Job.
   * It fails with a `TimeoutError` after `PAY_IN_CASH_TIMEOUT_MS`.
   */
  payInCash(id: string, version: number): Observable<InvoiceResponse> {
    return this.invoices.payInvoiceInCash(id, { version }).pipe(timeout(PAY_IN_CASH_TIMEOUT_MS));
  }
}
