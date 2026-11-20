import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import {
  ApiProblemDetailsCode,
  CatalogItemsClient,
  SwaggerException,
} from '../../api/generated/api-client';
import { CatalogItemService } from './catalog-item.service';

const ID = 'id-ac';

describe('CatalogItemService', () => {
  let deleteCatalogItem: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let service: CatalogItemService;

  function create(answer: Observable<void>): void {
    deleteCatalogItem = vi.fn(() => answer);
    TestBed.configureTestingModule({
      providers: [
        CatalogItemService,
        { provide: CatalogItemsClient, useValue: { deleteCatalogItem } },
      ],
    });
    service = TestBed.inject(CatalogItemService);
  }

  describe('delete', () => {
    it('calls deleteCatalogItem with the id and completes when the server answers', () => {
      create(of(undefined));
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
      create(throwError(() => error));
      const failed = vi.fn();

      service.delete(ID).subscribe({ error: failed });

      expect(failed).toHaveBeenCalledTimes(1);
      expect(failed).toHaveBeenCalledWith(error);
    });
  });
});
