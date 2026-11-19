import { Injectable } from '@angular/core';
import { NEVER, Observable } from 'rxjs';
import { CatalogItem } from './catalog-item';

/**
 * The Provider's catalog items from the API (Design Note 2.4-T4b, section 4.1). Provided in root only, so a test's
 * `{ provide: CatalogItemService, useValue }` is the one the page gets.
 *
 * Stub for 2.4-T4b; 2.4-T4c builds it.
 */
@Injectable({ providedIn: 'root' })
export class CatalogItemService {
  /** Every catalog item of the Provider. Stub: never answers. */
  list(): Observable<CatalogItem[]> {
    return NEVER;
  }
}
