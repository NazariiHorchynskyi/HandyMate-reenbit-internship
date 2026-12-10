import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL, ApiProblemDetailsCode } from '../../api/generated/api-client';
import { CUSTOMER_REQUEST_TIMEOUT_MS, CustomerEstimateService } from './customer-estimate.service';
import { TOKEN, publicEstimate } from './estimates.testing';

/*
 * `CustomerEstimateService` (Design Note 4.7-T2) against the HTTP testing backend: the Estimate and its version by the
 * token of the link (4.7-T1). Failures come through as the generated client throws them.
 */

const API = 'http://api.test';
const ESTIMATE_URL = `${API}/api/public/estimates/${TOKEN}`;

function blob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)]);
}

describe('CustomerEstimateService', () => {
  let service: CustomerEstimateService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    service = TestBed.inject(CustomerEstimateService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('get sends GET /api/public/estimates/{token} and answers with the Estimate', async () => {
    const answer = firstValueFrom(service.get(TOKEN));

    const request = backend.expectOne(ESTIMATE_URL);
    expect(request.request.method).toBe('GET');
    request.flush(blob(publicEstimate()), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(publicEstimate());
  });

  it('version sends GET /api/public/estimates/{token}/version and answers with the version number', async () => {
    const answer = firstValueFrom(service.version(TOKEN));

    const request = backend.expectOne(`${ESTIMATE_URL}/version`);
    expect(request.request.method).toBe('GET');
    request.flush(blob({ version: 4 }), { status: 200, statusText: 'OK' });

    expect(await answer).toBe(4);
  });

  it('approve sends POST /api/public/estimates/{token}/approve with the version and answers with the Estimate', async () => {
    const answer = firstValueFrom(service.approve(TOKEN, 3));

    const request = backend.expectOne(`${ESTIMATE_URL}/approve`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body)).toEqual({ version: 3 });
    request.flush(blob(publicEstimate({ approvedOn: '2026-12-02' })), {
      status: 200,
      statusText: 'OK',
    });

    expect((await answer).approvedOn).toBe('2026-12-02');
  });

  it('reject sends POST /api/public/estimates/{token}/reject with the version and the comment', async () => {
    const answer = firstValueFrom(service.reject(TOKEN, 3, 'Skip the hedge.'));

    const request = backend.expectOne(`${ESTIMATE_URL}/reject`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body)).toEqual({ version: 3, comment: 'Skip the hedge.' });
    request.flush(blob(publicEstimate({ notApprovedOn: '2026-12-02' })), {
      status: 200,
      statusText: 'OK',
    });

    expect((await answer).notApprovedOn).toBe('2026-12-02');
  });

  it('an answer fails with the problem body of a 409 as it is, and with a TimeoutError after 15 seconds', async () => {
    const answered = {
      type: 'about:blank',
      title: 'x',
      status: 409,
      code: ApiProblemDetailsCode.Estimate_already_answered,
      answer: { approvedOn: '2026-12-02' },
    };
    const first = firstValueFrom(service.approve(TOKEN, 3));
    backend
      .expectOne(`${ESTIMATE_URL}/approve`)
      .flush(blob(answered), { status: 409, statusText: 'Conflict' });
    await expect(first).rejects.toMatchObject(answered);

    vi.useFakeTimers();
    try {
      const slow = Promise.allSettled([
        firstValueFrom(service.approve(TOKEN, 3)),
        firstValueFrom(service.reject(TOKEN, 3, 'x')),
      ]);
      backend.expectOne(`${ESTIMATE_URL}/approve`);
      backend.expectOne(`${ESTIMATE_URL}/reject`);
      await vi.advanceTimersByTimeAsync(CUSTOMER_REQUEST_TIMEOUT_MS);
      const [approve, reject] = await slow;
      expect(approve).toMatchObject({ status: 'rejected', reason: { name: 'TimeoutError' } });
      expect(reject).toMatchObject({ status: 'rejected', reason: { name: 'TimeoutError' } });
    } finally {
      vi.useRealTimers();
    }
  });

  it('reject fails with the 400 problem body and its comment field error as it is', async () => {
    const invalid = {
      type: 'about:blank',
      title: 'x',
      status: 400,
      code: ApiProblemDetailsCode.Validation_failed,
      errors: [{ field: 'comment', code: ApiProblemDetailsCode.Estimate_comment_too_long }],
    };
    const answer = firstValueFrom(service.reject(TOKEN, 3, 'x'));

    backend
      .expectOne(`${ESTIMATE_URL}/reject`)
      .flush(blob(invalid), { status: 400, statusText: 'Bad Request' });

    await expect(answer).rejects.toMatchObject(invalid);
  });

  it('fails with a TimeoutError when a read gets no answer for 15 seconds (review fix)', async () => {
    vi.useFakeTimers();
    try {
      const answers = Promise.allSettled([
        firstValueFrom(service.get(TOKEN)),
        firstValueFrom(service.version(TOKEN)),
      ]);
      const estimateRequest = backend.expectOne(ESTIMATE_URL);
      const versionRequest = backend.expectOne(`${ESTIMATE_URL}/version`);

      await vi.advanceTimersByTimeAsync(CUSTOMER_REQUEST_TIMEOUT_MS);

      const [estimate, version] = await answers;
      expect(estimate).toMatchObject({ status: 'rejected', reason: { name: 'TimeoutError' } });
      expect(version).toMatchObject({ status: 'rejected', reason: { name: 'TimeoutError' } });
      expect(estimateRequest.cancelled).toBe(true);
      expect(versionRequest.cancelled).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('fails with the problem body of a 404 and a 410 as it is, and with status 0 and no code offline', async () => {
    const expired = {
      type: 'about:blank',
      title: 'x',
      status: 404,
      code: ApiProblemDetailsCode.Estimate_link_expired,
    };
    const canceled = {
      type: 'about:blank',
      title: 'x',
      status: 410,
      code: ApiProblemDetailsCode.Estimate_canceled,
    };

    for (const [problem, statusText] of [
      [expired, 'Not Found'],
      [canceled, 'Gone'],
    ] as const) {
      const answer = firstValueFrom(service.get(TOKEN));
      backend.expectOne(ESTIMATE_URL).flush(blob(problem), { status: problem.status, statusText });
      await expect(answer).rejects.toMatchObject(problem);

      const version = firstValueFrom(service.version(TOKEN));
      backend
        .expectOne(`${ESTIMATE_URL}/version`)
        .flush(blob(problem), { status: problem.status, statusText });
      await expect(version).rejects.toMatchObject(problem);
    }

    const offline = firstValueFrom(service.get(TOKEN));
    backend.expectOne(ESTIMATE_URL).error(new ProgressEvent('error'), { status: 0 });
    await expect(offline).rejects.toMatchObject({ status: 0 });
    await expect(offline).rejects.not.toHaveProperty('code');
  });
});
