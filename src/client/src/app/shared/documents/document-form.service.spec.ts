import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  API_BASE_URL,
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  CatalogItemType,
  LineItemRequest,
  EstimateResponse,
  EstimateStatus,
  InvoiceResponse,
  InvoiceStatus,
  JobResponse,
  JobStatus,
  ProviderProfileResponse,
} from '../../api/generated/api-client';
import { DocumentFormService } from './document-form.service';

/*
 * `DocumentFormService` (Design Note 4.1-T2 tests, section 4.1) against the HTTP testing backend: the Estimate calls of
 * the shared document form and the two reads it needs. Failures come through as the generated client throws them.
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

const JOB: JobResponse = {
  id: 'job-1',
  status: JobStatus.Active,
  createdOn: '2026-11-30',
  canceledOn: undefined,
  paidOn: undefined,
  customer: {
    id: 'c-1',
    name: 'Maple Grove Townhomes',
    email: 'office@maplegrove.example.com',
    phone: '5550134472',
  },
  address: '418 Cedar Lane, Springfield, IL 62704',
  description: 'Spring cleanup, mulch beds and weekly mowing',
  visits: [],
  version: 0,
  estimate: undefined,
  invoice: undefined,
  canBeDeleted: true,
  hasDraftDocuments: false,
  hasExpenses: false,
  expenses: [],
  expensesTotal: 0,
};

const PROFILE = {
  id: 'p-1',
  timeZoneId: 'America/Chicago',
  trialStartedAt: '2026-11-01T00:00:00Z',
  businessName: 'Green Lawn Care',
  phones: ['5550142290', '5550147731'],
  address: '77 Birch Road, Springfield, IL 62704',
  email: undefined,
  taxName: undefined,
  taxRate: 0,
  version: 3,
  readyToSend: true,
  logoUrl: undefined,
} as ProviderProfileResponse;

function blob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)]);
}

describe('DocumentFormService', () => {
  let service: DocumentFormService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    service = TestBed.inject(DocumentFormService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
  });

  it('create sends POST /api/jobs/{jobId}/estimates with the items and answers with the Estimate', async () => {
    const answer = firstValueFrom(service.create('job-1', ITEMS));

    const request = backend.expectOne(`${API}/api/jobs/job-1/estimates`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body as string)).toEqual({ items: ITEMS });
    request.flush(blob(ESTIMATE), { status: 201, statusText: 'Created' });

    expect(await answer).toEqual(ESTIMATE);
  });

  it('get sends GET /api/estimates/{id} and answers with the Estimate', async () => {
    const answer = firstValueFrom(service.get('e-1'));

    const request = backend.expectOne(`${API}/api/estimates/e-1`);
    expect(request.request.method).toBe('GET');
    request.flush(blob(ESTIMATE), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(ESTIMATE);
  });

  it('update sends PUT /api/estimates/{id} with the items and the version and answers with the Estimate', async () => {
    const answer = firstValueFrom(service.update('e-1', 4, ITEMS));

    const request = backend.expectOne(`${API}/api/estimates/e-1`);
    expect(request.request.method).toBe('PUT');
    expect(JSON.parse(request.request.body as string)).toEqual({ items: ITEMS, version: 4 });
    request.flush(blob(ESTIMATE), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(ESTIMATE);
  });

  it('revise sends POST /api/estimates/{id}/revise with the items and the version and answers with the Estimate (4.11-T2)', async () => {
    const answer = firstValueFrom(service.revise('e-1', 4, ITEMS));

    const request = backend.expectOne(`${API}/api/estimates/e-1/revise`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body as string)).toEqual({ items: ITEMS, version: 4 });
    request.flush(blob(ESTIMATE), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(ESTIMATE);
  });

  it('delete sends DELETE /api/estimates/{id}?version=N and completes on 204', async () => {
    const answer = firstValueFrom(service.delete('e-1', 4), { defaultValue: undefined });

    const request = backend.expectOne(`${API}/api/estimates/e-1?version=4`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });

    await expect(answer).resolves.toBeFalsy();
  });

  it('job sends GET /api/jobs/{id} and answers with the Job', async () => {
    const answer = firstValueFrom(service.job('job-1'));

    const request = backend.expectOne(`${API}/api/jobs/job-1`);
    expect(request.request.method).toBe('GET');
    request.flush(blob(JOB), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(JOB);
  });

  // Design Note 4.14-T1: Choose job reads the Jobs list on each opening.
  it('profile sends GET /api/providers/{id} and answers with the Company profile', async () => {
    const answer = firstValueFrom(service.profile('p-1'));

    const request = backend.expectOne(`${API}/api/providers/p-1`);
    expect(request.request.method).toBe('GET');
    request.flush(blob(PROFILE), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(PROFILE);
  });

  it('create fails with the problem body of a 409 and a 400 as it is, and with status 0 and no code offline', async () => {
    const url = `${API}/api/jobs/job-1/estimates`;
    const exists = {
      type: 'about:blank',
      title: 'x',
      status: 409,
      code: ApiProblemDetailsCode.Estimate_already_exists,
    };
    const locked = {
      type: 'about:blank',
      title: 'x',
      status: 400,
      code: ApiProblemDetailsCode.Validation_failed,
      errors: [{ field: 'jobId', code: ApiFieldErrorCode.Job_locked }],
    };

    for (const [problem, statusText] of [
      [exists, 'Conflict'],
      [locked, 'Bad Request'],
    ] as const) {
      const answer = firstValueFrom(service.create('job-1', ITEMS));
      backend.expectOne(url).flush(blob(problem), { status: problem.status, statusText });
      await expect(answer).rejects.toMatchObject(problem);
    }

    const offline = firstValueFrom(service.create('job-1', ITEMS));
    backend.expectOne(url).error(new ProgressEvent('error'), { status: 0 });
    await expect(offline).rejects.toMatchObject({ status: 0 });
    await expect(offline).rejects.not.toHaveProperty('code');
  });

  // Design Note 5.2-T2: the new Invoice form's Save (5.2-T1).
  it('createInvoice sends POST /api/jobs/{jobId}/invoices with the items and answers with the Invoice', async () => {
    const invoice: InvoiceResponse = {
      id: 'i-1',
      jobId: 'job-1',
      number: 'I-0001',
      status: InvoiceStatus.Pending,
      createdOn: '2026-12-10',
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
      paidOn: undefined,
      paymentMethod: undefined,
      rejectedOn: undefined,
      customerComment: undefined,
      items: ITEMS.map(
        (item, index) => ({ ...item, id: `ii-${index}` }) as InvoiceResponse['items'][0],
      ),
      company: {
        logoUrl: undefined,
        businessName: 'Green Lawn Care',
        phones: ['5550142290', '5550147731'],
        address: '77 Birch Road, Springfield, IL 62704',
      },
    };
    const answer = firstValueFrom(service.createInvoice('job-1', ITEMS));

    const request = backend.expectOne(`${API}/api/jobs/job-1/invoices`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body as string)).toEqual({ items: ITEMS });
    request.flush(blob(invoice), { status: 201, statusText: 'Created' });

    expect(await answer).toEqual(invoice);
  });

  it('createInvoice fails with the problem body of a 409 invoice.already_exists as it is', async () => {
    const exists = {
      type: 'about:blank',
      title: 'x',
      status: 409,
      code: ApiProblemDetailsCode.Invoice_already_exists,
    };
    const answer = firstValueFrom(service.createInvoice('job-1', ITEMS));

    backend
      .expectOne(`${API}/api/jobs/job-1/invoices`)
      .flush(blob(exists), { status: 409, statusText: 'Conflict' });

    await expect(answer).rejects.toMatchObject(exists);
  });

  // Design Note 5.7/5.8-T2: the Edit invoice form's read, Save and Delete (5.7/5.8-T1).
  describe('the Edit invoice calls', () => {
    const invoice: InvoiceResponse = {
      id: 'i-1',
      jobId: 'job-1',
      number: 'I-0001',
      status: InvoiceStatus.Pending,
      createdOn: '2026-12-08',
      customerName: 'Maple Grove Townhomes',
      customerPhone: '5550134472',
      address: '418 Cedar Lane, Springfield, IL 62704',
      jobDescription: 'Spring cleanup, mulch beds and weekly mowing',
      subtotal: 155,
      taxName: 'Sales tax',
      taxRate: 8.25,
      tax: 7.43,
      total: 162.43,
      version: 3,
      link: undefined,
      linkExpiresAt: undefined,
      paidOn: undefined,
      paymentMethod: undefined,
      rejectedOn: undefined,
      customerComment: undefined,
      items: ITEMS.map(
        (item, index) => ({ ...item, id: `ii-${index}` }) as InvoiceResponse['items'][0],
      ),
      company: {
        logoUrl: undefined,
        businessName: 'Green Lawn Care',
        phones: ['5550142290', '5550147731'],
        address: '77 Birch Road, Springfield, IL 62704',
      },
    };

    it('getInvoice sends GET /api/invoices/{id} and answers with the Invoice', async () => {
      const answer = firstValueFrom(service.getInvoice('i-1'));

      const request = backend.expectOne(`${API}/api/invoices/i-1`);
      expect(request.request.method).toBe('GET');
      request.flush(blob(invoice), { status: 200, statusText: 'OK' });

      expect(await answer).toEqual(invoice);
    });

    it('updateInvoice sends PUT /api/invoices/{id} with the items and the version and answers with the Invoice', async () => {
      const answer = firstValueFrom(service.updateInvoice('i-1', 3, ITEMS));

      const request = backend.expectOne(`${API}/api/invoices/i-1`);
      expect(request.request.method).toBe('PUT');
      expect(JSON.parse(request.request.body as string)).toEqual({ items: ITEMS, version: 3 });
      request.flush(blob({ ...invoice, version: 4 }), { status: 200, statusText: 'OK' });

      expect(await answer).toEqual({ ...invoice, version: 4 });
    });

    it('reviseInvoice sends POST /api/invoices/{id}/revise with the items and the version and answers with the Invoice (5.11-T2)', async () => {
      const answer = firstValueFrom(service.reviseInvoice('i-1', 3, ITEMS));

      const request = backend.expectOne(`${API}/api/invoices/i-1/revise`);
      expect(request.request.method).toBe('POST');
      expect(JSON.parse(request.request.body as string)).toEqual({ items: ITEMS, version: 3 });
      request.flush(blob({ ...invoice, version: 4 }), { status: 200, statusText: 'OK' });

      expect(await answer).toEqual({ ...invoice, version: 4 });
    });

    it('deleteInvoice sends DELETE /api/invoices/{id}?version=N and completes on 204', async () => {
      const answer = firstValueFrom(service.deleteInvoice('i-1', 3), { defaultValue: undefined });

      const request = backend.expectOne(`${API}/api/invoices/i-1?version=3`);
      expect(request.request.method).toBe('DELETE');
      request.flush(null, { status: 204, statusText: 'No Content' });

      await expect(answer).resolves.toBeFalsy();
    });

    it('updateInvoice fails with the problem body of a 400 invoice.not_pending as it is', async () => {
      const notPending = {
        type: 'about:blank',
        title: 'x',
        status: 400,
        code: ApiProblemDetailsCode.Validation_failed,
        errors: [{ field: 'id', code: ApiFieldErrorCode.Invoice_not_pending }],
      };
      const answer = firstValueFrom(service.updateInvoice('i-1', 3, ITEMS));

      backend
        .expectOne(`${API}/api/invoices/i-1`)
        .flush(blob(notPending), { status: 400, statusText: 'Bad Request' });

      await expect(answer).rejects.toMatchObject(notPending);
    });
  });
});
