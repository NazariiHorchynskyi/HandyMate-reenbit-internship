import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { InvoiceListResponse, InvoicesClient } from '../../api/generated/api-client';

/** Every Invoice of the signed-in Provider, for the Invoices tab (`GET /api/invoices`, 5.5-T1). */
@Injectable({ providedIn: 'root' })
export class InvoicesListService {
  private readonly client = inject(InvoicesClient);

  list(): Observable<InvoiceListResponse> {
    return this.client.listInvoices();
  }
}
