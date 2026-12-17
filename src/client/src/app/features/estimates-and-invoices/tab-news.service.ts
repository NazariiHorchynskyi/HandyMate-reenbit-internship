import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { EstimatesAndInvoicesClient, TabNewsResponse } from '../../api/generated/api-client';
import { DocumentTab } from './document-tabs/document-tabs';

/**
 * The dots of the Estimates & Invoices tabs (Story 6.7): which tab has an answer the Provider has not seen
 * (`GET /api/estimates-and-invoices/news`), and a tab shown (`POST …/{tab}/seen`).
 */
@Injectable({ providedIn: 'root' })
export class TabNewsService {
  private readonly client = inject(EstimatesAndInvoicesClient);

  news(): Observable<TabNewsResponse> {
    return this.client.getEstimatesAndInvoicesNews();
  }

  markSeen(tab: DocumentTab): Observable<void> {
    return this.client.markEstimatesAndInvoicesTabSeen(tab);
  }
}
