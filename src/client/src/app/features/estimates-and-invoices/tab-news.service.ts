import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { TabNewsResponse } from '../../api/generated/api-client';
import { DocumentTab } from './document-tabs/document-tabs';

/** Stub (6.7-T2 tests first): the news of the Estimates & Invoices tabs and a tab shown. */
@Injectable({ providedIn: 'root' })
export class TabNewsService {
  news(): Observable<TabNewsResponse> {
    throw new Error('Not implemented');
  }

  // Stub (6.7-T2 tests first): the tab is not used yet.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  markSeen(_tab: DocumentTab): Observable<void> {
    throw new Error('Not implemented');
  }
}
