import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { invoiceUrlOf } from '../../../shared/documents/document-views';
import { routeParam } from '../../../shared/history/route-param';

/**
 * The Edit invoice screen at `/jobs/:jobId/invoices/:id/edit` (Design Note 5.3-T2, decision 5): a stub until Story 5.7
 * replaces it. It shows only the header: "‹ Invoice" and the title "Edit invoice", no bell, and no body. "‹ Invoice"
 * goes back through history when the entry before is the Invoice, so the Invoice keeps the return target it was opened
 * with; else it opens the Invoice.
 */
@Component({
  selector: 'app-invoice-edit-page',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InvoiceEditPage {
  private readonly header = inject(ScreenHeaderService);

  constructor() {
    const snapshot = inject(ActivatedRoute).snapshot;
    const invoiceUrl = invoiceUrlOf(routeParam(snapshot, 'jobId'), routeParam(snapshot, 'id'));
    this.header.setBell(false);
    this.header.setBack({ label: 'Invoice', url: invoiceUrl });
    this.header.set('Edit invoice', null);
    inject(DestroyRef).onDestroy(() => this.header.clear());
  }
}
