import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL, JobStatus, SwaggerException } from '../../api/generated/api-client';
import { JobListService } from './job-list.service';

/* `JobListService` (Design Note 4.14-T1) against the HTTP testing backend. */

const API = 'http://api.test';

function blob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)]);
}

describe('JobListService', () => {
  let service: JobListService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    service = TestBed.inject(JobListService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
  });

  it('list sends GET /api/jobs and answers with the Jobs list, hasEstimate and hasInvoice', async () => {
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
          hasInvoice: false,
        },
      ],
    };
    const answer = firstValueFrom(service.list());

    const request = backend.expectOne(`${API}/api/jobs`);
    expect(request.request.method).toBe('GET');
    request.flush(blob(list), { status: 200, statusText: 'OK' });

    expect(await answer).toMatchObject({ today: '2026-12-01' });
    expect((await answer).items[0]).toMatchObject({
      id: 'job-1',
      hasEstimate: true,
      hasInvoice: false,
    });
  });

  it('list fails with status 0 offline', async () => {
    const answer = firstValueFrom(service.list());

    backend.expectOne(`${API}/api/jobs`).error(new ProgressEvent('error'), { status: 0 });

    const failure = await answer.catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(SwaggerException);
    expect((failure as SwaggerException).status).toBe(0);
  });
});
