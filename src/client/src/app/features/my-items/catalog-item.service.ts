import { Injectable, inject } from '@angular/core';
import { NEVER, Observable, map } from 'rxjs';
import { CatalogItemsClient } from '../../api/generated/api-client';
import { CatalogItem, CreateCatalogItemRequest, UpdateCatalogItemRequest } from './catalog-item';

/**
 * The Provider's catalog items from the API (Design Note 2.4-T4b, section 4.1). Provided in root only, so a test's
 * `{ provide: CatalogItemService, useValue }` is the one the page and the item form get.
 *
 * A failed call fails the Observable with what `CatalogItemsClient` throws: the plain `ApiProblemDetails` object when the
 * server sends a problem body (`400`, `404`, `409`, `429`, `500`), else a `SwaggerException` (status 0 for no
 * connection, or a status with no body). The item form maps it with `toItemError` (Design Notes 2.4-T5b and 2.4-T5c).
 */
@Injectable({ providedIn: 'root' })
export class CatalogItemService {
  private readonly client = inject(CatalogItemsClient);

  /** Every catalog item of the Provider (`GET /api/catalog-items`), in no particular order. */
  list(): Observable<CatalogItem[]> {
    return this.client.listCatalogItems().pipe(map((response) => response.items));
  }

  /** `POST /api/catalog-items`: the saved item, with `version` 0. */
  create(body: CreateCatalogItemRequest): Observable<CatalogItem> {
    return this.client.createCatalogItem(body);
  }

  /** `PUT /api/catalog-items/{id}` with the `version` the form last saw: the saved item, with `version` raised by 1. */
  update(id: string, body: UpdateCatalogItemRequest): Observable<CatalogItem> {
    return this.client.updateCatalogItem(id, body);
  }

  /** `GET /api/catalog-items/{id}`: the latest item, for Reload after a conflict. */
  get(id: string): Observable<CatalogItem> {
    return this.client.getCatalogItem(id);
  }

  /**
   * `DELETE /api/catalog-items/{id}` (Design Note 2.4-T6b). A failed call fails with what `CatalogItemsClient` throws:
   * the plain `ApiProblemDetails` object when the server sends a problem body (`404` `resource.not_found`, `500`
   * `server.unexpected`), else a `SwaggerException` (status 0 for no connection, or a status with no body). Both have
   * `status`, so the page reads `status`, never `instanceof SwaggerException`.
   *
   * Stub for 2.4-T6b: never answers; 2.4-T6c calls `deleteCatalogItem`.
   */
  delete(id: string): Observable<void> {
    void id;
    return NEVER;
  }
}
