import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, of, throwError } from 'rxjs';
import {
  API_BASE_URL,
  ApiProblemDetailsCode,
  PublicInvoiceResponse,
  PublicInvoiceVersionResponse,
  PublicInvoicesClient,
} from '../../../api/generated/api-client';
import { text } from '../../../shared/documents/documents.testing';
import { VERSION_CHANGED_EVENT } from '../../../shared/realtime/realtime-contract';
import { FakeRealtime, provideFakeRealtime } from '../../../shared/realtime/realtime.testing';
import { CUSTOMER_INVOICE_ROUTES } from '../customer-invoice.routes';
import { INVOICE_TOKEN, publicInvoice } from '../invoices.testing';

/*
 * The Customer's Invoice page live (Design Note live updates T4, decisions 1 and 11): the page gives its watch the
 * Invoice's kind and the link's token, so it watches the Invoice on the Customer hub, and an event shows through the
 * check the page already has. The Payment page has no watch, so no connection. The server is stubbed at
 * `PublicInvoicesClient`, the hub is T2's stand-in.
 */

const API = 'http://api.test';
const CANCELED = 'This invoice was canceled.';
const UPDATED = 'This invoice was just updated.';

describe('CustomerInvoicePage, live', () => {
  let fake: FakeRealtime;
  let harness: RouterTestingHarness;
  let getPublicInvoiceVersion: ReturnType<
    typeof vi.fn<(token: string) => Observable<PublicInvoiceVersionResponse>>
  >;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    fake = new FakeRealtime();
    getPublicInvoiceVersion = vi.fn(() => of({ version: 3 }));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'i', children: CUSTOMER_INVOICE_ROUTES }]),
        provideLocationMocks(),
        provideFakeRealtime(fake),
        { provide: API_BASE_URL, useValue: API },
        {
          provide: PublicInvoicesClient,
          useValue: {
            getPublicInvoice: vi.fn((): Observable<PublicInvoiceResponse> => of(publicInvoice())),
            getPublicInvoiceVersion,
            payPublicInvoice: vi.fn(),
            rejectPublicInvoice: vi.fn(),
          },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
    TestBed.inject(Router).initialNavigation();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise<void>((resolve) => setTimeout(resolve));
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function open(url = `/i/${INVOICE_TOKEN}`): Promise<void> {
    await harness.navigateByUrl(url);
    await settle();
  }

  function pageText(): string {
    return text(harness.routeNativeElement!);
  }

  function watchCalls(): unknown[][] {
    return fake.connections.flatMap((built) =>
      built.invokeCalls.filter((call) => call.method === 'Watch').map((call) => call.args),
    );
  }

  async function versionChanged(version: number | null): Promise<void> {
    expect(fake.connections.length, 'connections built').toBeGreaterThan(0);
    fake.connection.emit({ version }, VERSION_CHANGED_EVENT);
    await settle();
  }

  it('watches the Invoice of the link on the Customer hub once it shows', async () => {
    await open();

    expect(fake.connections.map((built) => built.url)).toEqual([
      `${API}/hubs/customer?ngsw-bypass=true`,
    ]);
    expect(watchCalls()).toEqual([['invoice', INVOICE_TOKEN]]);
  });

  it('an edit by the Provider shows the "just updated" banner at once', async () => {
    await open();
    expect(pageText()).not.toContain(UPDATED);
    getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));

    await versionChanged(4);

    expect(pageText()).toContain(UPDATED);
  });

  it('Cancel job by the Provider shows "This invoice was canceled." at once', async () => {
    await open();
    getPublicInvoiceVersion.mockReturnValue(
      throwError(() => ({ status: 410, code: ApiProblemDetailsCode.Invoice_canceled })),
    );

    await versionChanged(4);

    expect(pageText()).toContain(CANCELED);
  });

  it('the Payment page has no connection: the Invoice page stops its own when it goes', async () => {
    await open();
    expect(fake.connections.length, 'connections built').toBeGreaterThan(0);

    await open(`/i/${INVOICE_TOKEN}/pay`);

    expect(fake.connection.stopCalls).toBe(1);
    expect(watchCalls()).toHaveLength(1);
  });

  it('with no connection the page shows the Invoice as today', async () => {
    fake.failLoad = true;

    await open();

    expect(pageText()).toContain('Total');
    expect(pageText()).not.toContain(UPDATED);
    expect(fake.connections).toHaveLength(0);
  });
});
