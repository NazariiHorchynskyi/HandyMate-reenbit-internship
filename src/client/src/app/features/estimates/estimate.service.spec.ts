import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  API_BASE_URL,
  CatalogItemType,
  LineItemRequest,
  EstimateResponse,
  EstimateStatus,
} from '../../api/generated/api-client';
import { EstimateService } from './estimate.service';

/*
 * `EstimateService` (Design Note 4.1-T2 tests, section 4.1) against the HTTP testing backend: the calls of the Estimate
 * screen. The form's calls are in `shared/documents/document-form.service.spec.ts`. Failures come through as the
 * generated client throws them.
 */

const API = 'http://api.test';

const ITEMS: LineItemRequest[] = [
  {
    name: 'Lawn mowing and edging',
    unitPrice: 65,
    type: CatalogItemType.Service,
    taxable: false,
    quantity: 1,
  },
  {
    name: 'Mulch, 2 cubic yards',
    unitPrice: 90,
    type: CatalogItemType.Material,
    taxable: true,
    quantity: 1,
  },
];

const ESTIMATE: EstimateResponse = {
  id: 'e-1',
  jobId: 'job-1',
  number: 'E-0001',
  status: EstimateStatus.Draft,
  createdOn: '2026-12-01',
  customerName: 'Maple Grove Townhomes',
  customerPhone: '5550134472',
  address: '418 Cedar Lane, Springfield, IL 62704',
  jobDescription: 'Spring cleanup, mulch beds and weekly mowing',
  subtotal: 155,
  taxName: undefined,
  taxRate: undefined,
  tax: undefined,
  total: 155,
  version: 0,
  link: undefined,
  linkExpiresAt: undefined,
  approvedOn: undefined,
  notApprovedOn: undefined,
  customerComment: undefined,
  hasInvoice: false,
  items: ITEMS.map(
    (item, index) => ({ ...item, id: `i-${index}` }) as EstimateResponse['items'][0],
  ),
  company: {
    logoUrl: undefined,
    businessName: 'Green Lawn Care',
    phones: ['5550142290'],
    address: '77 Birch Road, Springfield, IL 62704',
  },
};

function blob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)]);
}

describe('EstimateService', () => {
  let service: EstimateService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    service = TestBed.inject(EstimateService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
  });

  it('get sends GET /api/estimates/{id} and answers with the Estimate', async () => {
    const answer = firstValueFrom(service.get('e-1'));

    const request = backend.expectOne(`${API}/api/estimates/e-1`);
    expect(request.request.method).toBe('GET');
    request.flush(blob(ESTIMATE), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(ESTIMATE);
  });

  it('generateLink sends POST /api/estimates/{id}/link with no body and answers with the Estimate and its link (4.6-T2)', async () => {
    const linked = {
      ...ESTIMATE,
      link: 'https://app.example.com/e/q7Lm2Xv9TzR4kWb8Nc1PdA',
      linkExpiresAt: '2026-11-27T18:30:00Z',
    };
    const answer = firstValueFrom(service.generateLink('e-1'), { defaultValue: undefined });

    const request = backend.match(`${API}/api/estimates/e-1/link`);
    expect(request, 'one POST /api/estimates/e-1/link').toHaveLength(1);
    expect(request[0].request.method).toBe('POST');
    request[0].flush(blob(linked), { status: 200, statusText: 'OK' });

    expect(await answer).toMatchObject({
      id: ESTIMATE.id,
      link: linked.link,
    });
  });

  it('delete sends DELETE /api/estimates/{id}?version=N and completes on 204', async () => {
    const answer = firstValueFrom(service.delete('e-1', 4), { defaultValue: undefined });

    const request = backend.expectOne(`${API}/api/estimates/e-1?version=4`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });

    await expect(answer).resolves.toBeFalsy();
  });
});
