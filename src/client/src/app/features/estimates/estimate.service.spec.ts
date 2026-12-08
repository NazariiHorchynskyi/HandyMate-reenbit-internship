import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  API_BASE_URL,
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  CatalogItemType,
  CreateEstimateItemRequest,
  EstimateResponse,
  EstimateStatus,
  JobResponse,
  JobStatus,
  ProviderProfileResponse,
} from '../../api/generated/api-client';
import { EstimateService } from './estimate.service';

/*
 * `EstimateService` (Design Note 4.1-T2 tests, section 4.1) against the HTTP testing backend: the two Estimate calls
 * of 4.1-T1 and the two reads the new Estimate form needs. Failures come through as the generated client throws them.
 */

const API = 'http://api.test';

const ITEMS: CreateEstimateItemRequest[] = [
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
  canBeDeleted: true,
  hasDraftDocuments: false,
  hasExpenses: false,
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

  it('job sends GET /api/jobs/{id} and answers with the Job', async () => {
    const answer = firstValueFrom(service.job('job-1'));

    const request = backend.expectOne(`${API}/api/jobs/job-1`);
    expect(request.request.method).toBe('GET');
    request.flush(blob(JOB), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(JOB);
  });

  // Design Note 4.14-T1: Choose job reads the Jobs list on each opening.
  it('jobs sends GET /api/jobs and answers with the Jobs list and hasEstimate', async () => {
    const list = {
      today: '2026-12-01',
      items: [
        {
          id: 'job-1',
          description: 'Spring cleanup, mulch beds and weekly mowing',
          status: JobStatus.Active,
          address: undefined,
          customerName: 'Maple Grove Townhomes',
          customerPhones: ['5550134472'],
          nextVisit: undefined,
          lastVisit: undefined,
          paidOn: undefined,
          canceledOn: undefined,
          hasEstimate: true,
        },
      ],
    };
    const answer = firstValueFrom(service.jobs());

    const request = backend.expectOne(`${API}/api/jobs`);
    expect(request.request.method).toBe('GET');
    request.flush(blob(list), { status: 200, statusText: 'OK' });

    expect((await answer).items[0]).toMatchObject({ id: 'job-1', hasEstimate: true });
  });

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
});
