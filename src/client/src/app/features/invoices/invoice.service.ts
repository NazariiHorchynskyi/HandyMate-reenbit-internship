import { Injectable } from '@angular/core';
import { NEVER, Observable } from 'rxjs';
import { InvoiceResponse } from '../../api/generated/api-client';

/**
 * The calls of the Invoice screen (Design Note 5.3-T2, decision 6): read an Invoice and generate its link. Provided in
 * root only, so a test's `{ provide: InvoiceService, useValue }` is the one the pages get.
 *
 * A stub until the build (5.3-T2, step 3): no call is sent yet.
 */
@Injectable({ providedIn: 'root' })
export class InvoiceService {
  /** `GET /api/invoices/{id}`: the Invoice with its Line items, the company block and the link while it works. */
  get(id: string): Observable<InvoiceResponse> {
    void id;
    return NEVER;
  }

  /** `POST /api/invoices/{id}/link` of a Pending Invoice (5.3-T1): the whole Invoice with `link` and `linkExpiresAt`. */
  generateLink(id: string): Observable<InvoiceResponse> {
    void id;
    return NEVER;
  }
}
