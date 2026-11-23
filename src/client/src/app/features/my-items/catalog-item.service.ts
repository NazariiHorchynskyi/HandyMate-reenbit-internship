import { Injectable, inject } from '@angular/core';
import { NEVER, Observable, map } from 'rxjs';
import { CatalogItemsClient } from '../../api/generated/api-client';
import { CatalogItem, CreateCatalogItemRequest, UpdateCatalogItemRequest } from './catalog-item';

/**
 * The Provider's catalog items from the API (Design Note 2.4-T4b, section 4.1). Provided in root only, so a test's
 * `{ provide: CatalogItemService, useValue }` is the one the page and the item form get.
 *
 * A failed call fails the Observable with what `CatalogItemsClient` throws (a `SwaggerException` with status 0 for no
 * network, or the problem details of a `400`, `404` or `409`); the item form maps it (Design Note 2.4-T5b).
 */
@Injectable({ providedIn: 'root' })
export class CatalogItemService {
  private readonly client = inject(CatalogItemsClient);

  /** Every catalog item of the Provider (`GET /api/catalog-items`), in no particular order. */
  list(): Observable<CatalogItem[]> {
    return this.client.listCatalogItems().pipe(map((response) => response.items));
  }

  /**
   * `POST /api/catalog-items`: the saved item.
   *
   * Stub for 2.4-T5b: never answers; 2.4-T5c calls `createCatalogItem`.
   */
  create(body: CreateCatalogItemRequest): Observable<CatalogItem> {
    void body;
    return NEVER;
  }

  /**
   * `PUT /api/catalog-items/{id}` with the `version` the form last saw: the saved item.
   *
   * Stub for 2.4-T5b: never answers; 2.4-T5c calls `updateCatalogItem`.
   */
  update(id: string, body: UpdateCatalogItemRequest): Observable<CatalogItem> {
    void id;
    void body;
    return NEVER;
  }

  /**
   * `GET /api/catalog-items/{id}`: the latest item, for Reload after a conflict.
   *
   * Stub for 2.4-T5b: never answers; 2.4-T5c calls `getCatalogItem`.
   */
  get(id: string): Observable<CatalogItem> {
    void id;
    return NEVER;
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
