import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_BASE_URL, InvoiceStatus, PaymentMethod } from '../../api/generated/api-client';
import { savedInvoice } from '../../shared/documents/documents.testing';
import { InvoiceService, PAY_IN_CASH_TIMEOUT_MS } from './invoice.service';

/*
 * `InvoiceService` (Design Note 5.3-T2, decision 6) against the HTTP testing backend: the calls of the Invoice screen,
 * with Paid in cash (Design Note 5.10-T2, decision 7). Failures come through as the generated client throws them.
 *
 * Red by design until the build (5.3-T2, step 3).
 */

const API = 'http://api.test';

function blob(body: unknown): Blob {
  return new Blob([JSON.stringify(body)]);
}

describe('InvoiceService', () => {
  let service: InvoiceService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API },
      ],
    });
    service = TestBed.inject(InvoiceService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
  });

  it('get sends GET /api/invoices/{id} and answers with the Invoice', async () => {
    const invoice = savedInvoice();
    const answer = firstValueFrom(service.get('i-1'));

    const requests = backend.match(`${API}/api/invoices/i-1`);
    expect(requests, 'one GET /api/invoices/i-1').toHaveLength(1);
    expect(requests[0].request.method).toBe('GET');
    requests[0].flush(blob(invoice), { status: 200, statusText: 'OK' });

    expect(await answer).toEqual(invoice);
  });

  it('generateLink sends POST /api/invoices/{id}/link with no body and answers with the Invoice and its link', async () => {
    const linked = {
      ...savedInvoice(),
      link: 'https://app.example.com/i/q7Lm2Xv9TzR4kWb8Nc1PdA',
      linkExpiresAt: '2026-12-15T18:30:00Z',
    };
    const answer = firstValueFrom(service.generateLink('i-1'));

    const requests = backend.match(`${API}/api/invoices/i-1/link`);
    expect(requests, 'one POST /api/invoices/i-1/link').toHaveLength(1);
    expect(requests[0].request.method).toBe('POST');
    requests[0].flush(blob(linked), { status: 200, statusText: 'OK' });

    expect(await answer).toMatchObject({ id: 'i-1', link: linked.link });
  });

  it('payInCash sends POST /api/invoices/{id}/paid-in-cash with the version and answers with the Paid Invoice', async () => {
    const paid = {
      ...savedInvoice(),
      status: InvoiceStatus.Paid,
      paidOn: '2026-11-24',
      paymentMethod: PaymentMethod.Cash,
      version: 1,
    };
    const answer = firstValueFrom(service.payInCash('i-1', 0));

    const requests = backend.match(`${API}/api/invoices/i-1/paid-in-cash`);
    expect(requests, 'one POST /api/invoices/i-1/paid-in-cash').toHaveLength(1);
    expect(requests[0].request.method).toBe('POST');
    expect(JSON.parse(requests[0].request.body)).toEqual({ version: 0 });
    requests[0].flush(blob(paid), { status: 200, statusText: 'OK' });

    expect(await answer).toMatchObject({
      id: 'i-1',
      status: InvoiceStatus.Paid,
      paidOn: '2026-11-24',
      paymentMethod: PaymentMethod.Cash,
    });
  });

  it('payInCash fails with a TimeoutError when it gets no answer for 15 seconds', async () => {
    vi.useFakeTimers();
    try {
      const answer = firstValueFrom(service.payInCash('i-1', 0)).catch((error: unknown) => error);
      const request = backend.expectOne(`${API}/api/invoices/i-1/paid-in-cash`);

      await vi.advanceTimersByTimeAsync(PAY_IN_CASH_TIMEOUT_MS - 1);
      expect(request.cancelled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);

      expect(await answer).toMatchObject({ name: 'TimeoutError' });
      expect(request.cancelled).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
