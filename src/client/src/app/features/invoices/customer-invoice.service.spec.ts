import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL, ApiProblemDetailsCode } from '../../api/generated/api-client';
import { CUSTOMER_REQUEST_TIMEOUT_MS } from '../../shared/documents/customer-link/customer-request';
import { CustomerInvoiceService } from './customer-invoice.service';
import { INVOICE_TOKEN, publicInvoice } from './invoices.testing';

/*
 * `CustomerInvoiceService` (Design Note 5.9-T2) against the HTTP testing backend: the Invoice, its version and Pay by
 * the token of the link (5.9-T1), and Reject (Design Note 5.10-T2, 5.10/5.11-T1). Failures come through as the
 * generated client throws them.
 */

const API = 'http://api.test';
const INVOICE_URL = `${API}/api/public/invoices/${INVOICE_TOKEN}`;

function blob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)]);
}

describe('CustomerInvoiceService', () => {
  let service: CustomerInvoiceService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    service = TestBed.inject(CustomerInvoiceService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('get sends GET /api/public/invoices/{token} with no Authorization and answers with the Invoice', async () => {
    const answer = firstValueFrom(service.get(INVOICE_TOKEN));

    const request = backend.expectOne(INVOICE_URL);
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(blob(publicInvoice()), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(publicInvoice());
  });

  it('version sends GET /api/public/invoices/{token}/version and answers with the version number', async () => {
    const answer = firstValueFrom(service.version(INVOICE_TOKEN));

    const request = backend.expectOne(`${INVOICE_URL}/version`);
    expect(request.request.method).toBe('GET');
    request.flush(blob({ version: 4 }), { status: 200, statusText: 'OK' });

    expect(await answer).toBe(4);
  });

  it('pay sends POST /api/public/invoices/{token}/pay with the version and answers with the Paid Invoice', async () => {
    const answer = firstValueFrom(service.pay(INVOICE_TOKEN, 3));

    const request = backend.expectOne(`${INVOICE_URL}/pay`);
    expect(request.request.method).toBe('POST');
    expect(JSON.parse(request.request.body)).toEqual({ version: 3 });
    request.flush(blob(publicInvoice({ paidOn: '2026-11-24', version: 4 })), {
      status: 200,
      statusText: 'OK',
    });

    expect((await answer).paidOn).toBe('2026-11-24');
  });

  it('pay fails with the problem body of a 409 as it is, with its invoiceAnswer', async () => {
    const answered = {
      type: 'about:blank',
      title: 'x',
      status: 409,
      code: ApiProblemDetailsCode.Invoice_already_answered,
      invoiceAnswer: { paidOn: '2026-11-24' },
    };
    const answer = firstValueFrom(service.pay(INVOICE_TOKEN, 3));

    backend
      .expectOne(`${INVOICE_URL}/pay`)
      .flush(blob(answered), { status: 409, statusText: 'Conflict' });

    await expect(answer).rejects.toMatchObject(answered);
  });

  it('reject sends POST /api/public/invoices/{token}/reject with the version and the comment, and answers with the Rejected Invoice', async () => {
    const answer = firstValueFrom(service.reject(INVOICE_TOKEN, 3, 'Can you do $170?'));

    const request = backend.expectOne(`${INVOICE_URL}/reject`);
    expect(request.request.method).toBe('POST');
    expect(request.request.headers.has('Authorization')).toBe(false);
    expect(JSON.parse(request.request.body)).toEqual({ version: 3, comment: 'Can you do $170?' });
    request.flush(
      blob(
        publicInvoice({
          rejectedOn: '2026-11-24',
          customerComment: 'Can you do $170?',
          version: 4,
        }),
      ),
      { status: 200, statusText: 'OK' },
    );

    expect((await answer).rejectedOn).toBe('2026-11-24');
  });

  it('reject fails with the problem body of a 400 on comment as it is', async () => {
    const refused = {
      type: 'about:blank',
      title: 'x',
      status: 400,
      code: ApiProblemDetailsCode.Validation_failed,
      errors: [{ field: 'comment', code: ApiProblemDetailsCode.Invoice_comment_too_long }],
    };
    const answer = firstValueFrom(service.reject(INVOICE_TOKEN, 3, 'x'));

    backend
      .expectOne(`${INVOICE_URL}/reject`)
      .flush(blob(refused), { status: 400, statusText: 'Bad Request' });

    await expect(answer).rejects.toMatchObject(refused);
  });

  it('fails with a TimeoutError when a call gets no answer for 15 seconds', async () => {
    vi.useFakeTimers();
    try {
      const answers = Promise.allSettled([
        firstValueFrom(service.get(INVOICE_TOKEN)),
        firstValueFrom(service.version(INVOICE_TOKEN)),
        firstValueFrom(service.pay(INVOICE_TOKEN, 3)),
        firstValueFrom(service.reject(INVOICE_TOKEN, 3, 'Can you do $170?')),
      ]);
      const requests = [
        backend.expectOne(INVOICE_URL),
        backend.expectOne(`${INVOICE_URL}/version`),
        backend.expectOne(`${INVOICE_URL}/pay`),
        backend.expectOne(`${INVOICE_URL}/reject`),
      ];

      await vi.advanceTimersByTimeAsync(CUSTOMER_REQUEST_TIMEOUT_MS);

      for (const result of await answers) {
        expect(result).toMatchObject({ status: 'rejected', reason: { name: 'TimeoutError' } });
      }
      expect(requests.map((request) => request.cancelled)).toEqual([true, true, true, true]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('fails with the problem body of a 404 and a 410 as it is, and with status 0 offline', async () => {
    const expired = {
      type: 'about:blank',
      title: 'x',
      status: 404,
      code: ApiProblemDetailsCode.Invoice_link_expired,
    };
    const canceled = {
      type: 'about:blank',
      title: 'x',
      status: 410,
      code: ApiProblemDetailsCode.Invoice_canceled,
    };

    for (const [problem, statusText] of [
      [expired, 'Not Found'],
      [canceled, 'Gone'],
    ] as const) {
      const answer = firstValueFrom(service.get(INVOICE_TOKEN));
      backend.expectOne(INVOICE_URL).flush(blob(problem), { status: problem.status, statusText });
      await expect(answer).rejects.toMatchObject(problem);
    }

    const offline = firstValueFrom(service.get(INVOICE_TOKEN));
    backend.expectOne(INVOICE_URL).error(new ProgressEvent('error'), { status: 0 });
    await expect(offline).rejects.toMatchObject({ status: 0 });
  });
});
