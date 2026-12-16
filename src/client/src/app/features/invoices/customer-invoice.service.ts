import { Injectable, inject } from '@angular/core';
import { Observable, map, timeout } from 'rxjs';
import { PublicInvoiceResponse, PublicInvoicesClient } from '../../api/generated/api-client';
import { CUSTOMER_REQUEST_TIMEOUT_MS } from '../../shared/documents/customer-link/customer-request';

/**
 * The time limit of the quiet read after a Pay that timed out: shorter than `CUSTOMER_REQUEST_TIMEOUT_MS`, so the
 * Customer, who has already waited 15 seconds, gets Try again (or the answer) soon.
 */
export const PAY_CHECK_TIMEOUT_MS = 5_000;

/**
 * The Invoice a Customer opens from its link (Design Notes 5.9-T2 and 5.10-T2), by the token of the link, with no session: the
 * auth interceptor leaves `/api/public/` untouched. The twin of `CustomerEstimateService`, with the same 15-second time
 * limit on every call. Provided in root only, so a test's stubbed `PublicInvoicesClient` is the one it calls.
 *
 * A failed call fails the Observable with what the generated client throws: the plain `ApiProblemDetails` object when
 * the server sends a problem body (`404 invoice.link_expired` for an unknown, deleted or expired link,
 * `410 invoice.canceled`, `409 invoice.already_answered` with `invoiceAnswer`, `409 resource.changed_elsewhere`,
 * `400 validation.failed` with `invoice.comment_required` or `invoice.comment_too_long` on `comment`), else a
 * `SwaggerException` (status 0 for no connection), or a `TimeoutError` after `CUSTOMER_REQUEST_TIMEOUT_MS`.
 */
@Injectable({ providedIn: 'root' })
export class CustomerInvoiceService {
  private readonly invoices = inject(PublicInvoicesClient);

  /**
   * `GET /api/public/invoices/{token}`: the Invoice as the Customer sees it, with its version; it fails after
   * `timeoutMs` (`PAY_CHECK_TIMEOUT_MS` for the read after a Pay that timed out).
   */
  get(token: string, timeoutMs = CUSTOMER_REQUEST_TIMEOUT_MS): Observable<PublicInvoiceResponse> {
    return this.invoices.getPublicInvoice(token).pipe(timeout(timeoutMs));
  }

  /** `GET /api/public/invoices/{token}/version`: only the version, for the page's check for a change. */
  version(token: string): Observable<number> {
    return this.invoices.getPublicInvoiceVersion(token).pipe(
      timeout(CUSTOMER_REQUEST_TIMEOUT_MS),
      map((answer) => answer.version),
    );
  }

  /**
   * `POST /api/public/invoices/{token}/pay`: the Customer pays the version the page shows (the simulated payment).
   * Answers with the Customer's view with `paidOn`.
   */
  pay(token: string, version: number): Observable<PublicInvoiceResponse> {
    return this.invoices
      .payPublicInvoice(token, { version })
      .pipe(timeout(CUSTOMER_REQUEST_TIMEOUT_MS));
  }

  /**
   * `POST /api/public/invoices/{token}/reject`: the Customer rejects the version the page shows, with the comment
   * (trimmed, at most 1,000 characters; Design Note 5.10-T2). Answers with the Customer's view with `rejectedOn`.
   */
  reject(token: string, version: number, comment: string): Observable<PublicInvoiceResponse> {
    return this.invoices
      .rejectPublicInvoice(token, { version, comment })
      .pipe(timeout(CUSTOMER_REQUEST_TIMEOUT_MS));
  }
}
