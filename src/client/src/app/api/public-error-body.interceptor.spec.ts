import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { isGone, isNotFound } from './api-errors';
import { API_BASE_URL, ApiProblemDetailsCode, PublicEstimatesClient } from './generated/api-client';
import { publicErrorBodyInterceptor } from './public-error-body.interceptor';

/*
 * `publicErrorBodyInterceptor` (Design Note 4.7-T2, review fix): a 404 or 410 on /api/public/ with a body that is not
 * JSON keeps its status through the generated client; JSON problem bodies and other routes pass through untouched.
 */

const API = 'http://api.test';
const TOKEN = 'q7Lm2Xv9TzR4kWb8Nc1PdA';
const ESTIMATE_URL = `${API}/api/public/estimates/${TOKEN}`;
const HTML = { 'Content-Type': 'text/html' };

describe('publicErrorBodyInterceptor', () => {
  let client: PublicEstimatesClient;
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([publicErrorBodyInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    client = TestBed.inject(PublicEstimatesClient);
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it.each([
    { status: 404, statusText: 'Not Found', check: isNotFound },
    { status: 410, statusText: 'Gone', check: isGone },
  ])(
    'a $status with an HTML page fails with its status, not a parse error',
    async ({ status, statusText, check }) => {
      const answer = firstValueFrom(client.getPublicEstimate(TOKEN));

      backend
        .expectOne(ESTIMATE_URL)
        .flush(new Blob(['<html>Not here</html>']), { status, statusText, headers: HTML });

      const error = await answer.then(
        () => null,
        (failure: unknown) => failure,
      );
      expect(error).toMatchObject({ status });
      expect(check(error)).toBe(true);
    },
  );

  it('keeps a JSON problem body as it is', async () => {
    const problem = { status: 410, code: ApiProblemDetailsCode.Estimate_canceled };
    const answer = firstValueFrom(client.getPublicEstimateVersion(TOKEN));

    backend.expectOne(`${ESTIMATE_URL}/version`).flush(new Blob([JSON.stringify(problem)]), {
      status: 410,
      statusText: 'Gone',
      headers: { 'Content-Type': 'application/problem+json' },
    });

    await expect(answer).rejects.toMatchObject(problem);
  });

  it('leaves other routes untouched', async () => {
    const answer = firstValueFrom(http.get(`${API}/api/jobs`, { responseType: 'text' }));

    backend
      .expectOne(`${API}/api/jobs`)
      .flush('<html>Not here</html>', { status: 404, statusText: 'Not Found', headers: HTML });

    await expect(answer).rejects.toMatchObject({ status: 404, error: '<html>Not here</html>' });
  });
});
