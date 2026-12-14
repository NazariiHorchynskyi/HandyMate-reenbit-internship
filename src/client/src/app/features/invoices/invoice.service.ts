import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { InvoiceResponse, InvoicesClient } from '../../api/generated/api-client';

/**
 * The calls of the Invoice screen (Design Note 5.3-T2, decision 6): read an Invoice and generate its link. The form's
 * calls are in `shared/documents/document-form.service.ts`. Provided in root only, so a test's
 * `{ provide: InvoiceService, useValue }` is the one the pages get.
 *
 * A failed call fails the Observable with what the generated client throws: the plain `ApiProblemDetails` object when
 * the server sends a problem body, else a `SwaggerException` (status 0 for no connection).
 */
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

  /** Not built yet (5.10-T2): a stub so the failing tests compile. */
  payInCash(id: string, version: number): Observable<InvoiceResponse> {
    throw new Error(`Not built yet: payInCash ${id} ${version}`);
  }
}
