import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import {
  ApiProblemDetailsCode,
  CatalogItemsClient,
  SwaggerException,
} from '../../api/generated/api-client';
import {
  CatalogItem,
  CatalogItemType,
  CreateCatalogItemRequest,
  TaxStatus,
  UpdateCatalogItemRequest,
} from './catalog-item';
import { CatalogItemService } from './catalog-item.service';

const ID = 'id-ac';

const ITEM: CatalogItem = {
  id: ID,
  name: 'AC repair',
  unitPrice: 1234.5,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.Taxable,
  version: 3,
};

const BODY: CreateCatalogItemRequest = {
  name: 'AC repair',
  unitPrice: 1234.5,
  type: CatalogItemType.Service,
  taxStatus: TaxStatus.Taxable,
};

/** What the client throws: a `SwaggerException` with no body, and the plain problem body. */
const FAILURES = [
  {
    label: 'an exception with an empty body',
    error: new SwaggerException('Unknown Error', 0, '', {}, null),
  },
  {
    label: 'a problem body',
    error: {
      type: 'about:blank',
      title: 'x',
      status: 409,
      code: ApiProblemDetailsCode.Resource_changed_elsewhere,
    },
  },
];

describe('CatalogItemService', () => {
  let createCatalogItem: Mock<(body: CreateCatalogItemRequest) => Observable<CatalogItem>>;
  let updateCatalogItem: Mock<
    (id: string, body: UpdateCatalogItemRequest) => Observable<CatalogItem>
  >;
  let getCatalogItem: Mock<(id: string) => Observable<CatalogItem>>;
  let deleteCatalogItem: Mock<(id: string) => Observable<void>>;
  let service: CatalogItemService;

  /** Builds the service over a stubbed client whose every call answers with `answer`. */
  function create(answer: () => Observable<unknown>): void {
    createCatalogItem = vi.fn(() => answer() as Observable<CatalogItem>);
    updateCatalogItem = vi.fn(() => answer() as Observable<CatalogItem>);
    getCatalogItem = vi.fn(() => answer() as Observable<CatalogItem>);
    deleteCatalogItem = vi.fn(() => answer() as Observable<void>);
    TestBed.configureTestingModule({
      providers: [
        CatalogItemService,
        {
          provide: CatalogItemsClient,
          useValue: { createCatalogItem, updateCatalogItem, getCatalogItem, deleteCatalogItem },
        },
      ],
    });
    service = TestBed.inject(CatalogItemService);
  }

  describe('create', () => {
    it('calls createCatalogItem with the body and answers with the saved item', () => {
      create(() => of(ITEM));
      const next = vi.fn();

      service.create(BODY).subscribe(next);

      expect(createCatalogItem).toHaveBeenCalledTimes(1);
      expect(createCatalogItem).toHaveBeenCalledWith(BODY);
      expect(next).toHaveBeenCalledWith(ITEM);
    });

    it.each(FAILURES)('passes a failure with $label on unchanged', ({ error }) => {
      create(() => throwError(() => error));
      const failed = vi.fn();

      service.create(BODY).subscribe({ error: failed });

      expect(failed).toHaveBeenCalledWith(error);
    });
  });

  describe('update', () => {
    it('calls updateCatalogItem with the id and the body with its version, and answers with the saved item', () => {
      create(() => of(ITEM));
      const next = vi.fn();
      const body: UpdateCatalogItemRequest = { ...BODY, version: 3 };

      service.update(ID, body).subscribe(next);

      expect(updateCatalogItem).toHaveBeenCalledTimes(1);
      expect(updateCatalogItem).toHaveBeenCalledWith(ID, body);
      expect(next).toHaveBeenCalledWith(ITEM);
    });

    it.each(FAILURES)('passes a failure with $label on unchanged', ({ error }) => {
      create(() => throwError(() => error));
      const failed = vi.fn();

      service.update(ID, { ...BODY, version: 3 }).subscribe({ error: failed });

      expect(failed).toHaveBeenCalledWith(error);
    });
  });

  describe('get', () => {
    it('calls getCatalogItem with the id and answers with the item', () => {
      create(() => of(ITEM));
      const next = vi.fn();

      service.get(ID).subscribe(next);

      expect(getCatalogItem).toHaveBeenCalledTimes(1);
      expect(getCatalogItem).toHaveBeenCalledWith(ID);
      expect(next).toHaveBeenCalledWith(ITEM);
    });

    it.each(FAILURES)('passes a failure with $label on unchanged', ({ error }) => {
      create(() => throwError(() => error));
      const failed = vi.fn();

      service.get(ID).subscribe({ error: failed });

      expect(failed).toHaveBeenCalledWith(error);
    });
  });

  describe('delete', () => {
    it('calls deleteCatalogItem with the id and completes when the server answers', () => {
      create(() => of(undefined));
      const next = vi.fn();
      const complete = vi.fn();

      service.delete(ID).subscribe({ next, complete });

      expect(deleteCatalogItem).toHaveBeenCalledTimes(1);
      expect(deleteCatalogItem).toHaveBeenCalledWith(ID);
      expect(complete).toHaveBeenCalledTimes(1);
    });

    it.each([
      {
        label: 'an exception with an empty body',
        error: new SwaggerException('Not Found', 404, '', {}, null),
      },
      {
        label: 'a problem body',
        error: {
          type: 'about:blank',
          title: 'x',
          status: 404,
          code: ApiProblemDetailsCode.Resource_not_found,
        },
      },
    ])('passes a failure with $label on unchanged', ({ error }) => {
      create(() => throwError(() => error));
      const failed = vi.fn();

      service.delete(ID).subscribe({ error: failed });

      expect(failed).toHaveBeenCalledTimes(1);
      expect(failed).toHaveBeenCalledWith(error);
    });
  });
});
