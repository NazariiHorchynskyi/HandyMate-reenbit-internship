import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { CatalogItemsClient } from '../../api/generated/api-client';
import { CatalogItem } from './catalog-item';

/**
 * The Provider's catalog items from the API (Design Note 2.4-T4b, section 4.1). Provided in root only, so a test's
 * `{ provide: CatalogItemService, useValue }` is the one the page gets.
 */
@Injectable({ providedIn: 'root' })
export class CatalogItemService {
  private readonly client = inject(CatalogItemsClient);

  /** Every catalog item of the Provider (`GET /api/catalog-items`), in no particular order. */
  list(): Observable<CatalogItem[]> {
    return this.client.listCatalogItems().pipe(map((response) => response.items));
  }
}
