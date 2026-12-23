import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, Observable, Subject, TimeoutError, of, throwError } from 'rxjs';
import {
  ApiProblemDetailsCode,
  PayInvoiceRequest,
  PaymentMethod,
  RejectInvoiceRequest,
  PublicInvoiceResponse,
  PublicInvoiceVersionResponse,
  PublicInvoicesClient,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CUSTOMER_REQUEST_TIMEOUT_MS } from '../../../shared/documents/customer-link/customer-request';
import {
  IDLE_STOP_MS,
  VERSION_CHECK_INTERVAL_MS,
} from '../../../shared/documents/customer-link/customer-version-watch';
import {
  OtherScreen,
  TAX_LINE,
  controlsNamed,
  inOrder,
  isInactive,
  text,
  NO_COMPANY,
  NO_COMPANY_HINT,
  sheetStart,
} from '../../../shared/documents/documents.testing';
import { CUSTOMER_INVOICE_ROUTES } from '../customer-invoice.routes';
import { PAY_CHECK_TIMEOUT_MS } from '../customer-invoice.service';
import {
  INVOICE_JOB_TITLE,
  INVOICE_TOKEN,
  paidPublicInvoice,
  publicInvoice,
} from '../invoices.testing';

/*
 * The Customer's page from the Invoice link (Design Note 5.9-T2, section 4 item 11; layouts `layouts/customer-invoice/`)
 * at `/i/:token`, with the server stubbed at `PublicInvoicesClient` and `setInterval` faked, so the 60-second version
 * check (and RxJS's 15-second time limit) runs on demand. Found by role, accessible name and visible text only.
 *
 * Reject (Design Note 5.10-T2; layouts `layouts/customer-invoice-reject/`): the shared sheet with the Invoice page's
 * outcomes, those of Pay on the Payment page.
 */

const EXPIRED = 'This link has expired.';
const CANCELED = 'This invoice was canceled.';
const UPDATED = 'This invoice was just updated.';
const UPDATED_LINE = 'Refresh the page to see the latest version.';
const INVOICE_URL = `/i/${INVOICE_TOKEN}`;
const PAYMENT_URL = `/i/${INVOICE_TOKEN}/pay`;

function problem(status: number, code: string): object {
  return { type: 'about:blank', title: 'x', status, code };
}

/** What the generated client throws for a status with no problem body (status 0: no signal). */
function bare(status: number): SwaggerException {
  return new SwaggerException('An unexpected server error occurred.', status, '', {}, null);
}

const NOT_FOUND = problem(404, ApiProblemDetailsCode.Invoice_link_expired);
const GONE = problem(410, ApiProblemDetailsCode.Invoice_canceled);

describe('CustomerInvoicePage', () => {
  let harness: RouterTestingHarness;
  let getPublicInvoice: ReturnType<
    typeof vi.fn<(token: string) => Observable<PublicInvoiceResponse>>
  >;
  let getPublicInvoiceVersion: ReturnType<
    typeof vi.fn<(token: string) => Observable<PublicInvoiceVersionResponse>>
  >;
  let payPublicInvoice: ReturnType<
    typeof vi.fn<(token: string, body: PayInvoiceRequest) => Observable<PublicInvoiceResponse>>
  >;
  let rejectPublicInvoice: ReturnType<
    typeof vi.fn<(token: string, body: RejectInvoiceRequest) => Observable<PublicInvoiceResponse>>
  >;
  let visibility: DocumentVisibilityState;

  beforeEach(async () => {
    // Only the interval is faked: the version check (and RxJS's time limit) runs when the test moves the clock.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    visibility = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibility,
    });
    getPublicInvoice = vi.fn(() => of(publicInvoice()));
    getPublicInvoiceVersion = vi.fn(() => of({ version: 3 }));
    payPublicInvoice = vi.fn(() => of(publicInvoice({ paidOn: '2026-11-24', version: 4 })));
    rejectPublicInvoice = vi.fn(() =>
      of(publicInvoice({ rejectedOn: '2026-11-24', customerComment: 'x', version: 4 })),
    );
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'i', children: CUSTOMER_INVOICE_ROUTES },
          { path: 'other', component: OtherScreen },
        ]),
        provideLocationMocks(),
        {
          provide: PublicInvoicesClient,
          useValue: {
            getPublicInvoice,
            getPublicInvoiceVersion,
            payPublicInvoice,
            rejectPublicInvoice,
          },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
    // Listen to the browser's Back, as the app's router does from its first navigation.
    TestBed.inject(Router).initialNavigation();
  });

  afterEach(() => {
    vi.useRealTimers();
    delete (document as { visibilityState?: unknown }).visibilityState;
  });

  /** The public layout: both pages are inside it. */
  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  /** The Invoice page's own element, which takes the focus when nothing else should. */
  function page(): HTMLElement | null {
    return root().querySelector<HTMLElement>('app-customer-invoice-page');
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      // A macrotask lets the chained reads finish (promises are not tracked by whenStable).
      await new Promise<void>((resolve) => setTimeout(resolve));
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function open(url = INVOICE_URL): Promise<void> {
    await harness.navigateByUrl(url);
    await settle();
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  /** Moves the faked clock on by `ms` and lets the checks it started answer. */
  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    await settle();
  }

  async function setVisibility(state: DocumentVisibilityState): Promise<void> {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
  }

  function robots(): HTMLMetaElement | null {
    return document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  /** The words of the page itself, without anything else in the layout. */
  function pageText(): string {
    return text(page() ?? root());
  }

  function answerButtons(): HTMLElement[] {
    return [...controlsNamed(root(), 'Reject'), ...controlsNamed(root(), 'Pay $187.43')];
  }

  describe('the page', () => {
    it('reads the Invoice of the token once and is titled with its number and the business', async () => {
      await open();

      expect(getPublicInvoice).toHaveBeenCalledOnce();
      expect(getPublicInvoice).toHaveBeenCalledWith(INVOICE_TOKEN);
      expect(TestBed.inject(Title).getTitle()).toBe('Invoice I-0001 from Brightline Plumbing');
    });

    it('is titled with the number alone when the business has no name, and "Invoice" on a card', async () => {
      getPublicInvoice.mockReturnValueOnce(
        of(publicInvoice({ company: { ...publicInvoice().company, businessName: undefined } })),
      );
      await open();
      expect(TestBed.inject(Title).getTitle()).toBe('Invoice I-0001');

      getPublicInvoice.mockReturnValueOnce(throwError(() => NOT_FOUND));
      await harness.navigateByUrl('/other');
      await open();
      expect(TestBed.inject(Title).getTitle()).toBe('Invoice');
    });

    // Added in BUG-065 (Design Note BUG-065): no Document header until the Company profile is saved.
    it('with no business name and no logo starts the sheet with "Invoice I-0001": no header and no hint', async () => {
      getPublicInvoice.mockReturnValueOnce(of(publicInvoice({ company: NO_COMPANY })));
      await open();

      expect(text(sheetStart(root())!)).toBe('Invoice I-0001');
      expect(text(root())).not.toContain(NO_COMPANY_HINT);
    });

    it('shows the company, "Invoice I-0001", the Created date with Due on receipt, the Job title, the For card, the items and the totals in order', async () => {
      await open();

      const whole = pageText();
      const order = [
        'Brightline Plumbing',
        '(555) 014-2290',
        '77 Birch Road, Springfield, IL 62704',
        'Invoice I-0001',
        'Created 11/20/2026 · Due on receipt',
        INVOICE_JOB_TITLE,
        'For',
        'Oak Street Apartments',
        '418 Cedar Lane, Springfield, IL 62704',
        '(555) 013-4472',
        'Items',
        'Faucet replacement labor',
        'Kitchen faucet, chrome',
        'Supply line, braided',
        'Subtotal',
        'Total',
        'Reject',
        'Pay $187.43',
      ];
      expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
        true,
      );
      expect(whole).toMatch(/Subtotal\s*\$180\.00/);
      expect(whole).toMatch(/Sales tax \(8\.25%\)\s*\$7\.43/);
      expect(whole).toMatch(/Total\s*\$187\.43/);
    });

    it('shows each row as its unit price × its quantity with Taxable or Not taxable, and no status chip', async () => {
      await open();

      const rows = [...root().querySelectorAll('app-document-line')].map((row) => text(row));
      expect(rows).toHaveLength(3);
      expect(rows[0]).toContain('$90.00 × 1');
      expect(rows[0]).toContain('Not taxable');
      expect(rows[1]).toContain('$78.00 × 1');
      expect(rows[2]).toContain('$6.00 × 2');
      expect(rows[2]).toContain('Taxable');
      expect(root().querySelector('app-status-chip')).toBeNull();
      expect(pageText()).not.toContain('Pending');
    });

    it("draws each company phone as a tel: link, and the Customer's phone as text", async () => {
      getPublicInvoice.mockReturnValue(
        of(
          publicInvoice({
            company: { ...publicInvoice().company, phones: ['5550142290', '5550147731'] },
          }),
        ),
      );
      await open();

      const calls = [...root().querySelectorAll<HTMLAnchorElement>('a[href^="tel:"]')].map(
        (link) => [link.getAttribute('href'), text(link)],
      );
      expect(calls).toEqual([
        ['tel:+15550142290', '(555) 014-2290'],
        ['tel:+15550147731', '(555) 014-7731'],
      ]);
    });

    it('shows no tax line when nothing is taxable', async () => {
      getPublicInvoice.mockReturnValue(
        of(
          publicInvoice({
            items: publicInvoice().items.slice(0, 1),
            subtotal: 90,
            taxName: undefined,
            taxRate: undefined,
            tax: undefined,
            total: 90,
          }),
        ),
      );

      await open();

      const whole = pageText();
      expect(whole).toMatch(/Subtotal\s*\$90\.00/);
      expect(whole).toMatch(/Total\s*\$90\.00/);
      expect(whole).not.toMatch(TAX_LINE);
      expect(controlsNamed(root(), 'Pay $90.00')).toHaveLength(1);
    });

    it('tells a screen reader the Invoice is loading', async () => {
      const answer = new Subject<PublicInvoiceResponse>();
      getPublicInvoice.mockReturnValueOnce(answer);

      await open();

      const status = [...root().querySelectorAll('[role="status"]')].map((element) =>
        text(element),
      );
      expect(status).toContain('Loading the invoice…');
      answer.next(publicInvoice());
      answer.complete();
      await settle();
      expect(pageText()).not.toContain('Loading the invoice…');
    });

    it('reads again when the token changes in the same tab', async () => {
      await open();
      getPublicInvoice.mockReturnValue(of(publicInvoice({ number: 'I-0002' })));

      await open('/i/other-token');

      expect(getPublicInvoice).toHaveBeenLastCalledWith('other-token');
      expect(pageText()).toContain('Invoice I-0002');
    });
  });

  describe('the head', () => {
    it.each([INVOICE_URL, PAYMENT_URL])(
      'sets the robots noindex meta on %s, and removes it when the page is left',
      async (address) => {
        await open(address);
        expect(robots()?.getAttribute('content')).toBe('noindex');

        await harness.navigateByUrl('/other');
        await settle();

        expect(robots()).toBeNull();
      },
    );

    it('puts back a robots meta that was there before when the page is left', async () => {
      const before = document.createElement('meta');
      before.name = 'robots';
      before.content = 'nofollow';
      document.head.append(before);
      try {
        await open();
        expect(robots()?.getAttribute('content')).toBe('noindex');

        await harness.navigateByUrl('/other');
        await settle();

        expect(robots()?.getAttribute('content')).toBe('nofollow');
      } finally {
        robots()?.remove();
      }
    });

    it.each([INVOICE_URL, PAYMENT_URL])(
      "takes the Provider app's install tags out of <head> on %s, keeps them out between the pages and puts them back after",
      async (address) => {
        const manifest = document.createElement('link');
        manifest.rel = 'manifest';
        manifest.href = 'manifest.webmanifest';
        const appTitle = document.createElement('meta');
        appTitle.name = 'apple-mobile-web-app-title';
        appTitle.content = 'HandyMate';
        document.head.append(manifest, appTitle);
        const installTags = () =>
          document.head.querySelectorAll(
            'link[rel="manifest"], meta[name="apple-mobile-web-app-title"]',
          );
        try {
          await open(address);
          expect(installTags()).toHaveLength(0);
          await open(address === INVOICE_URL ? PAYMENT_URL : INVOICE_URL);
          expect(installTags()).toHaveLength(0);

          await harness.navigateByUrl('/other');
          await settle();

          expect(installTags()).toHaveLength(2);
        } finally {
          manifest.remove();
          appTitle.remove();
        }
      },
    );

    it('sends no request after the page is left', async () => {
      await open();
      await harness.navigateByUrl('/other');
      await settle();
      const reads = getPublicInvoice.mock.calls.length;

      await wait(2 * VERSION_CHECK_INTERVAL_MS);
      await setVisibility('hidden');
      await setVisibility('visible');

      expect(getPublicInvoiceVersion).not.toHaveBeenCalled();
      expect(getPublicInvoice).toHaveBeenCalledTimes(reads);
    });
  });

  describe('the answer', () => {
    it('Pending: Reject and Pay $187.43, and no answer line', async () => {
      await open();

      expect(controlsNamed(root(), 'Reject')).toHaveLength(1);
      expect(controlsNamed(root(), 'Pay $187.43')).toHaveLength(1);
      expect(pageText()).not.toContain('Paid');
      expect(pageText()).not.toContain('You rejected');
    });

    // BUG-058: the green block says who paid and how (BA decision, 22 Dec 2026; was: "Paid 11/24/2026.").
    it.each([
      [PaymentMethod.Online, 'You paid this invoice on 11/24/2026.'],
      [PaymentMethod.Cash, 'You paid this invoice in cash on 11/24/2026.'],
      // An answer with no method (an older server during a deploy): the online words, never "Paid".
      [undefined, 'You paid this invoice on 11/24/2026.'],
    ])('Paid %s: "%s" with the check above the sheet, and no buttons', async (method, said) => {
      getPublicInvoice.mockReturnValue(of(paidPublicInvoice('2026-11-24', method)));

      await open();

      const whole = pageText();
      expect(inOrder(whole, [said, 'Brightline Plumbing', 'Total']), whole).toBe(true);
      const line = [...root().querySelectorAll('[role="status"]')].find(
        (element) => text(element) === said,
      );
      expect(line?.querySelector('app-icon')).not.toBeNull();
      expect(whole).not.toContain('Paid 11/24/2026.');
      expect(answerButtons()).toEqual([]);
      expect(root().querySelectorAll('button')).toHaveLength(0);
    });

    it('Rejected: "You rejected this invoice on 11/24/2026." above the sheet, no buttons and no comment', async () => {
      getPublicInvoice.mockReturnValue(
        of(publicInvoice({ rejectedOn: '2026-11-24', customerComment: 'Too high.' })),
      );

      await open();

      const whole = pageText();
      expect(
        inOrder(whole, [
          'You rejected this invoice on 11/24/2026.',
          'Brightline Plumbing',
          'Total',
        ]),
        whole,
      ).toBe(true);
      expect(whole).not.toContain('Paid');
      expect(whole).not.toContain('Too high.');
      expect(answerButtons()).toEqual([]);
    });

    // Reject: see the describe block "Reject" (5.10-T2).

    it('Pay $187.43 opens the Payment page with no second read', async () => {
      await open();

      await tap(controlsNamed(root(), 'Pay $187.43')[0], 'Pay $187.43');

      expect(url()).toBe(PAYMENT_URL);
      expect(root().querySelector('app-payment-page')).not.toBeNull();
      expect(getPublicInvoice).toHaveBeenCalledOnce();
      expect(payPublicInvoice).not.toHaveBeenCalled();
    });
  });

  describe('not found', () => {
    it.each([
      { why: '404', error: NOT_FOUND, card: EXPIRED },
      { why: '404 with no problem body', error: bare(404), card: EXPIRED },
      { why: '410', error: GONE, card: CANCELED },
    ])('$why: only the card "$card"', async ({ error, card }) => {
      getPublicInvoice.mockReturnValue(throwError(() => error));

      await open();

      expect(pageText()).toBe(card);
      expect(root().querySelector('app-document-sheet')).toBeNull();
      expect(root().querySelectorAll('button, a')).toHaveLength(0);
    });

    it('checks no version on an end state', async () => {
      getPublicInvoice.mockReturnValue(throwError(() => NOT_FOUND));
      await open();

      await wait(2 * VERSION_CHECK_INTERVAL_MS);
      await setVisibility('hidden');
      await setVisibility('visible');

      expect(getPublicInvoiceVersion).not.toHaveBeenCalled();
    });
  });

  describe('no signal', () => {
    it.each([
      { why: 'no answer (status 0)', error: bare(0) },
      { why: '429 with no body', error: bare(429) },
      { why: '500', error: problem(500, ApiProblemDetailsCode.Server_unexpected) },
      { why: '503 with no body', error: bare(503) },
    ])(
      '$why: "Couldn\'t load.", the grey line and Try again, which reads again',
      async ({ error }) => {
        getPublicInvoice.mockReturnValueOnce(throwError(() => error));

        await open();

        const whole = pageText();
        expect(whole).toContain("Couldn't load.");
        expect(whole).toContain('Check your signal and try again.');
        expect(root().querySelector('app-document-sheet')).toBeNull();
        expect(answerButtons()).toEqual([]);

        await tap(controlsNamed(root(), 'Try again')[0], 'Try again');

        expect(getPublicInvoice).toHaveBeenCalledTimes(2);
        expect(pageText()).toContain('Invoice I-0001');
        expect(pageText()).not.toContain("Couldn't load.");
      },
    );

    it('shows "Couldn\'t load." when the first read gets no answer for 15 seconds', async () => {
      getPublicInvoice.mockReturnValueOnce(NEVER);

      await open();
      expect(pageText()).not.toContain("Couldn't load.");
      await wait(CUSTOMER_REQUEST_TIMEOUT_MS);

      expect(pageText()).toContain("Couldn't load.");
    });

    it('moves the focus to the title of the card', async () => {
      getPublicInvoice.mockReturnValue(throwError(() => bare(0)));

      await open();

      expect(document.activeElement && text(document.activeElement)).toBe("Couldn't load.");
    });

    it('Try again that reads the Invoice: the focus is on the page, not on <body>', async () => {
      getPublicInvoice.mockReturnValueOnce(throwError(() => bare(0)));
      await open();

      await tap(controlsNamed(root(), 'Try again')[0], 'Try again');

      expect(pageText()).toContain('Invoice I-0001');
      expect(document.activeElement).toBe(page());
    });
  });

  describe('change while open', () => {
    it('asks for the version every 60 seconds and shows the banner with Refresh for a higher one; the bar stays', async () => {
      await open();

      await wait(VERSION_CHECK_INTERVAL_MS - 1);
      expect(getPublicInvoiceVersion).not.toHaveBeenCalled();
      await wait(1);
      expect(getPublicInvoiceVersion).toHaveBeenCalledOnce();
      expect(getPublicInvoiceVersion).toHaveBeenCalledWith(INVOICE_TOKEN);
      expect(pageText()).not.toContain(UPDATED);

      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await wait(VERSION_CHECK_INTERVAL_MS);

      const whole = pageText();
      expect(inOrder(whole, [UPDATED, UPDATED_LINE, 'Refresh', 'Brightline Plumbing']), whole).toBe(
        true,
      );
      expect(controlsNamed(root(), 'Refresh')).toHaveLength(1);
      expect(answerButtons()).toHaveLength(2);
    });

    it('open on a Rejected Invoice, a Revise shows the banner; Refresh reads the Pending one and brings back Reject and Pay (5.11-T2)', async () => {
      getPublicInvoice.mockReturnValue(
        of(publicInvoice({ rejectedOn: '2026-11-24', customerComment: 'Too high.' })),
      );
      await open();
      expect(pageText()).toContain('You rejected this invoice on 11/24/2026.');
      expect(answerButtons()).toEqual([]);

      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(pageText()).toContain(UPDATED);

      getPublicInvoice.mockReturnValue(of(publicInvoice({ version: 4 })));
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      const whole = pageText();
      expect(whole).not.toContain(UPDATED);
      expect(whole).not.toContain('You rejected this invoice');
      expect(whole).not.toContain('Too high.');
      expect(controlsNamed(root(), 'Reject')).toHaveLength(1);
      expect(controlsNamed(root(), 'Pay $187.43')).toHaveLength(1);
    });

    it('checks when the tab comes back into view', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();

      await setVisibility('hidden');
      await setVisibility('visible');

      expect(getPublicInvoiceVersion).toHaveBeenCalledOnce();
      expect(pageText()).toContain(UPDATED);
    });

    it('Refresh reads the Invoice again: the new version shows and the banner goes', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicInvoice.mockReturnValue(
        of(publicInvoice({ version: 4, subtotal: 200, total: 207.43 })),
      );

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      const whole = pageText();
      expect(whole).toMatch(/Total\s*\$207\.43/);
      expect(whole).not.toContain(UPDATED);
      expect(controlsNamed(root(), 'Pay $207.43')).toHaveLength(1);
      expect(document.activeElement).not.toBe(document.body);
    });

    it('while the banner is up, Reject and Pay $187.43 stay but are inactive, and a tap on either opens nothing (BUG-056)', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);

      const pay = controlsNamed(root(), 'Pay $187.43')[0];
      expect(isInactive(pay)).toBe(true);
      expect(pay.querySelector('app-spinner')).toBeNull();
      await tap(pay, 'Pay $187.43');
      expect(url()).toBe(INVOICE_URL);

      const reject = controlsNamed(root(), 'Reject')[0];
      expect(isInactive(reject)).toBe(true);
      await tap(reject, 'Reject');
      expect(root().querySelector('[role="dialog"]')).toBeNull();
      expect(rejectPublicInvoice).not.toHaveBeenCalled();
    });

    it('Reject and Pay are inactive while Refresh reads, and active after it, Pay with the new total (BUG-056)', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      const answer = new Subject<PublicInvoiceResponse>();
      getPublicInvoice.mockReturnValue(answer);

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      expect(isInactive(controlsNamed(root(), 'Pay $187.43')[0])).toBe(true);
      const reject = controlsNamed(root(), 'Reject')[0];
      expect(isInactive(reject)).toBe(true);
      await tap(reject, 'Reject');
      expect(root().querySelector('[role="dialog"]')).toBeNull();

      answer.next(publicInvoice({ version: 4, subtotal: 200, total: 207.43 }));
      answer.complete();
      await settle();

      expect(isInactive(controlsNamed(root(), 'Reject')[0])).toBe(false);
      const pay = controlsNamed(root(), 'Pay $207.43')[0];
      expect(isInactive(pay)).toBe(false);
      await tap(pay, 'Pay $207.43');
      expect(url()).toBe(PAYMENT_URL);
    });

    it('after a successful Refresh, Reject opens the sheet again (BUG-056)', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicInvoice.mockReturnValue(of(publicInvoice({ version: 4 })));

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      await tap(controlsNamed(root(), 'Reject')[0], 'Reject');

      expect(root().querySelector('[role="dialog"]')).not.toBeNull();
    });

    it('a Refresh that answers after the page was left changes nothing there', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      const answer = new Subject<PublicInvoiceResponse>();
      getPublicInvoice.mockReturnValue(answer);
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      await open('/other');
      answer.next(publicInvoice({ version: 4 }));
      answer.complete();
      await settle();

      expect(url()).toBe('/other');
    });

    it('a failed Refresh keeps the banner and the document', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicInvoice.mockReturnValue(throwError(() => bare(0)));

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      expect(pageText()).toContain(UPDATED);
      expect(pageText()).toMatch(/Total\s*\$187\.43/);
      expect(pageText()).not.toContain("Couldn't load.");
    });

    it.each([
      { status: 404, error: NOT_FOUND, card: EXPIRED },
      { status: 410, error: GONE, card: CANCELED },
    ])('a check that answers $status switches to "$card"', async ({ error, card }) => {
      await open();
      controlsNamed(root(), 'Pay $187.43')[0].focus();
      getPublicInvoiceVersion.mockReturnValue(throwError(() => error));

      await wait(VERSION_CHECK_INTERVAL_MS);

      expect(pageText()).toBe(card);
      expect(document.activeElement && text(document.activeElement)).toBe(card);
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(getPublicInvoiceVersion).toHaveBeenCalledOnce();
    });

    it.each([
      { status: 404, error: NOT_FOUND, card: EXPIRED },
      { status: 410, error: GONE, card: CANCELED },
    ])('a Refresh that answers $status switches to "$card"', async ({ error, card }) => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicInvoice.mockReturnValue(throwError(() => error));

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      expect(pageText()).toBe(card);
      expect(root().querySelector('app-document-sheet')).toBeNull();
    });

    it('keeps "This invoice was canceled." when a check ends the page while Refresh is reading', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      const answer = new Subject<PublicInvoiceResponse>();
      getPublicInvoice.mockReturnValue(answer);
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      // The check comes from the return to the tab, inside the 15-second time limit of the Refresh read.
      getPublicInvoiceVersion.mockReturnValue(throwError(() => GONE));
      await setVisibility('hidden');
      await setVisibility('visible');
      expect(pageText()).toBe(CANCELED);

      answer.next(publicInvoice({ version: 4 }));
      answer.complete();
      await settle();

      expect(pageText()).toBe(CANCELED);
      expect(answerButtons()).toEqual([]);
    });

    it('keeps the card a check showed when a Refresh on its way then fails with a 404', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      const answer = new Subject<PublicInvoiceResponse>();
      getPublicInvoice.mockReturnValue(answer);
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      getPublicInvoiceVersion.mockReturnValue(throwError(() => GONE));
      await setVisibility('hidden');
      await setVisibility('visible');
      const title = document.activeElement;
      expect(pageText()).toBe(CANCELED);

      answer.error(NOT_FOUND);
      await settle();

      expect(pageText()).toBe(CANCELED);
      expect(document.activeElement).toBe(title);
    });

    it('keeps the banner when Refresh brings a version older than one a check saw', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 5 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicInvoice.mockReturnValue(of(publicInvoice({ version: 4 })));

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      expect(pageText()).toContain(UPDATED);
      getPublicInvoice.mockReturnValue(of(publicInvoice({ version: 5 })));
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      expect(pageText()).not.toContain(UPDATED);
    });

    it('ignores any other failed check, and the next one tries again', async () => {
      await open();
      getPublicInvoiceVersion.mockReturnValueOnce(throwError(() => bare(0)));
      getPublicInvoiceVersion.mockReturnValueOnce(throwError(() => bare(429)));

      await wait(2 * VERSION_CHECK_INTERVAL_MS);

      expect(pageText()).toContain('Invoice I-0001');
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(getPublicInvoiceVersion).toHaveBeenCalledTimes(3);
      expect(pageText()).toContain(UPDATED);
    });

    it('stops after 60 minutes with no activity; a tap on the page checks at once', async () => {
      await open();

      await wait(IDLE_STOP_MS + 2 * VERSION_CHECK_INTERVAL_MS);
      const checks = IDLE_STOP_MS / VERSION_CHECK_INTERVAL_MS;
      expect(getPublicInvoiceVersion).toHaveBeenCalledTimes(checks);

      page()!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      await settle();
      expect(getPublicInvoiceVersion).toHaveBeenCalledTimes(checks + 1);
    });

    it('checks nothing while the Payment page shows, and once at once back on the Invoice', async () => {
      await open();
      await tap(controlsNamed(root(), 'Pay $187.43')[0], 'Pay $187.43');

      await wait(3 * VERSION_CHECK_INTERVAL_MS);
      expect(getPublicInvoiceVersion).not.toHaveBeenCalled();

      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await tap(controlsNamed(root(), 'Cancel')[0], 'Cancel');

      expect(url()).toBe(INVOICE_URL);
      expect(getPublicInvoiceVersion).toHaveBeenCalledOnce();
      expect(pageText()).toContain(UPDATED);
      expect(getPublicInvoice).toHaveBeenCalledOnce();
    });
  });

  describe('Reject', () => {
    const COMMENT = 'Can you do $170?';
    const REJECTED_LINE = 'You rejected this invoice on 11/24/2026.';
    const SEND_FAILED = "Couldn't send. Check your signal and try again.";

    function sheet(): HTMLElement | null {
      return root().querySelector<HTMLElement>('[role="dialog"]');
    }

    function field(): HTMLTextAreaElement {
      return sheet()!.querySelector('textarea')!;
    }

    async function typeComment(value: string): Promise<void> {
      field().value = value;
      field().dispatchEvent(new Event('input', { bubbles: true }));
      await settle();
    }

    async function openSheet(): Promise<HTMLElement> {
      const reject = controlsNamed(root(), 'Reject')[0];
      reject.focus();
      await tap(reject, 'Reject');
      return sheet()!;
    }

    function sendButton(): HTMLElement {
      return controlsNamed(sheet()!, 'Send')[0];
    }

    /** Opens the sheet, types the comment and taps Send. */
    async function send(comment = COMMENT): Promise<void> {
      await open();
      await openSheet();
      await typeComment(comment);
      await tap(sendButton(), 'Send');
    }

    it('opens "What would you like changed?" with ✕, the field, the hint and Send, inactive while blank', async () => {
      await open();

      const shown = await openSheet();

      expect(
        inOrder(text(shown), [
          'What would you like changed?',
          'Required · up to 1,000 characters',
          'Send',
        ]),
      ).toBe(true);
      expect(controlsNamed(shown, 'Close')).toHaveLength(1);
      expect(document.activeElement).toBe(field());
      expect(isInactive(sendButton())).toBe(true);
      await typeComment('   ');
      expect(isInactive(sendButton())).toBe(true);
      await typeComment(COMMENT);
      expect(isInactive(sendButton())).toBe(false);
      expect(rejectPublicInvoice).not.toHaveBeenCalled();
    });

    it('Send sends the version and the trimmed comment once, then shows the amber line, no bar, and the focus on the page', async () => {
      const answer = new Subject<PublicInvoiceResponse>();
      rejectPublicInvoice.mockReturnValue(answer);
      await open();
      await openSheet();
      await typeComment(`  ${COMMENT}\nCall me first.  `);

      await tap(sendButton(), 'Send');
      expect(sendButton().getAttribute('aria-busy')).toBe('true');
      await tap(sendButton(), 'Send');

      expect(rejectPublicInvoice).toHaveBeenCalledExactlyOnceWith(INVOICE_TOKEN, {
        version: 3,
        comment: `${COMMENT}\nCall me first.`,
      });

      answer.next(
        publicInvoice({ rejectedOn: '2026-11-24', customerComment: COMMENT, version: 4 }),
      );
      answer.complete();
      await settle();

      expect(sheet()).toBeNull();
      expect(pageText()).toContain(REJECTED_LINE);
      expect(answerButtons()).toEqual([]);
      expect(root().querySelector('app-sticky-action-bar')).toBeNull();
      expect(document.activeElement).toBe(page());
    });

    it('after a Revise and Refresh the next Reject opens with an empty field and Send inactive (Bug-027)', async () => {
      rejectPublicInvoice.mockReturnValue(
        of(publicInvoice({ rejectedOn: '2026-11-24', customerComment: COMMENT, version: 4 })),
      );
      await open();
      await openSheet();
      await typeComment(COMMENT);
      expect(field().value).toBe(COMMENT);
      await tap(sendButton(), 'Send');
      expect(rejectPublicInvoice).toHaveBeenCalledExactlyOnceWith(INVOICE_TOKEN, {
        version: 3,
        comment: COMMENT,
      });
      expect(pageText()).toContain(REJECTED_LINE);

      getPublicInvoiceVersion.mockReturnValue(of({ version: 5 }));
      await wait(VERSION_CHECK_INTERVAL_MS);
      getPublicInvoice.mockReturnValue(of(publicInvoice({ version: 5 })));
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');

      await openSheet();

      expect(field().value).toBe('');
      expect(isInactive(sendButton())).toBe(true);
    });

    it.each([
      { why: 'a timeout whose read finds it rejected', error: () => new TimeoutError() },
      {
        why: '409 already answered',
        error: () => problem(409, ApiProblemDetailsCode.Invoice_already_answered),
      },
    ])(
      'a rejection saved after $why clears the comment: the next Reject opens empty (Bug-027)',
      async ({ error }) => {
        rejectPublicInvoice.mockReturnValue(throwError(error));
        await open();
        getPublicInvoice.mockReturnValue(
          of(publicInvoice({ rejectedOn: '2026-11-24', customerComment: COMMENT, version: 4 })),
        );
        await openSheet();
        await typeComment(COMMENT);
        await tap(sendButton(), 'Send');
        expect(pageText()).toContain(REJECTED_LINE);

        getPublicInvoiceVersion.mockReturnValue(of({ version: 5 }));
        await wait(VERSION_CHECK_INTERVAL_MS);
        getPublicInvoice.mockReturnValue(of(publicInvoice({ version: 5 })));
        await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
        await openSheet();

        expect(field().value).toBe('');
        expect(isInactive(sendButton())).toBe(true);
      },
    );

    it('a failed Send keeps the comment: closed and opened again, the field still has it', async () => {
      rejectPublicInvoice.mockReturnValue(throwError(() => bare(503)));
      await send();
      expect(text(sheet()!)).toContain(SEND_FAILED);

      await tap(controlsNamed(sheet()!, 'Close')[0], 'Close');
      await openSheet();

      expect(field().value).toBe(COMMENT);
    });

    it('✕, Esc and the scrim close it, send nothing, give the focus to Reject, and the text is back on reopen', async () => {
      await open();

      for (const close of [
        async () => tap(controlsNamed(sheet()!, 'Close')[0], 'Close'),
        async () => {
          sheet()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          await settle();
        },
        async () => tap(root().querySelector<HTMLElement>('app-sheet .scrim'), 'scrim'),
      ]) {
        await openSheet();
        if (field().value === '') {
          await typeComment(COMMENT);
        }
        await close();

        expect(sheet()).toBeNull();
        expect(document.activeElement).toBe(controlsNamed(root(), 'Reject')[0]);

        await openSheet();
        expect(field().value).toBe(COMMENT);
        await tap(controlsNamed(sheet()!, 'Close')[0], 'Close');
      }
      expect(rejectPublicInvoice).not.toHaveBeenCalled();
    });

    it('✕, Esc and the scrim are ignored while sending', async () => {
      rejectPublicInvoice.mockReturnValue(NEVER);
      await send();

      await tap(controlsNamed(sheet()!, 'Close')[0], 'Close');
      sheet()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();
      await tap(root().querySelector<HTMLElement>('app-sheet .scrim'), 'scrim');

      expect(sheet()).not.toBeNull();
      expect(rejectPublicInvoice).toHaveBeenCalledOnce();
    });

    it('over 1,000 characters after trimming: "This is too long. Please shorten it." under the field and no request; typing clears it', async () => {
      await send(`  ${'x'.repeat(1001)}  `);

      expect(text(sheet()!)).toContain('This is too long. Please shorten it.');
      expect(field().getAttribute('aria-invalid')).toBe('true');
      expect(rejectPublicInvoice).not.toHaveBeenCalled();

      await typeComment('x'.repeat(1000));
      expect(text(sheet()!)).not.toContain('This is too long.');
    });

    it('409 changed elsewhere: the sheet closes, "This invoice was just updated." with Refresh, the focus on Reject, the comment kept', async () => {
      rejectPublicInvoice.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );

      await send();

      expect(sheet()).toBeNull();
      expect(pageText()).toContain(UPDATED);
      expect(controlsNamed(root(), 'Refresh')).toHaveLength(1);
      const reject = controlsNamed(root(), 'Reject')[0];
      expect(document.activeElement).toBe(reject);
      expect(isInactive(reject)).toBe(true);

      // Reject works again after Refresh (BUG-056), with the comment still there.
      getPublicInvoice.mockReturnValue(of(publicInvoice({ version: 4 })));
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      await openSheet();
      expect(field().value).toBe(COMMENT);
    });

    it('a sheet opened before the banner stays and sends; its 409 closes it to the banner, the comment kept (BUG-056)', async () => {
      await open();
      await openSheet();
      await typeComment(COMMENT);

      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(sheet()).not.toBeNull();
      expect(pageText()).toContain(UPDATED);
      expect(isInactive(sendButton())).toBe(false);

      rejectPublicInvoice.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await tap(sendButton(), 'Send');

      expect(rejectPublicInvoice).toHaveBeenCalledExactlyOnceWith(INVOICE_TOKEN, {
        version: 3,
        comment: COMMENT,
      });
      expect(sheet()).toBeNull();
      expect(pageText()).toContain(UPDATED);
      const reject = controlsNamed(root(), 'Reject')[0];
      expect(document.activeElement).toBe(reject);
      expect(isInactive(reject)).toBe(true);
    });

    it('while the banner is up, Reject opens no sheet and sends nothing (BUG-056)', async () => {
      getPublicInvoiceVersion.mockReturnValue(of({ version: 4 }));
      await open();
      await wait(VERSION_CHECK_INTERVAL_MS);

      await tap(controlsNamed(root(), 'Reject')[0], 'Reject');

      expect(sheet()).toBeNull();
      expect(rejectPublicInvoice).not.toHaveBeenCalled();
      expect(pageText()).toContain(UPDATED);
    });

    it('409 already answered reads the Invoice again quietly and shows the saved answer with no bar', async () => {
      rejectPublicInvoice.mockReturnValue(
        throwError(() => ({
          ...problem(409, ApiProblemDetailsCode.Invoice_already_answered),
          invoiceAnswer: { rejectedOn: '2026-11-23', customerComment: 'x' },
        })),
      );
      await open();
      getPublicInvoice.mockReturnValue(
        of(paidPublicInvoice('2026-11-24', PaymentMethod.Cash, { version: 4 })),
      );
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      expect(sheet()).toBeNull();
      expect(pageText()).toContain('You paid this invoice in cash on 11/24/2026.');
      expect(answerButtons()).toEqual([]);
    });

    it('409 already answered with no read: the invoiceAnswer of the problem body', async () => {
      rejectPublicInvoice.mockReturnValue(
        throwError(() => ({
          ...problem(409, ApiProblemDetailsCode.Invoice_already_answered),
          invoiceAnswer: { paidOn: '2026-11-22', paymentMethod: 'Cash' },
        })),
      );
      await open();
      getPublicInvoice.mockReturnValue(throwError(() => bare(0)));
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');

      expect(sheet()).toBeNull();
      expect(pageText()).toContain('You paid this invoice in cash on 11/22/2026.');
      expect(answerButtons()).toEqual([]);
    });

    it.each([
      { status: 404, error: NOT_FOUND, card: EXPIRED },
      { status: 410, error: GONE, card: CANCELED },
    ])('$status: only "$card"', async ({ error, card }) => {
      rejectPublicInvoice.mockReturnValue(throwError(() => error));

      await send();

      expect(pageText()).toBe(card);
      expect(sheet()).toBeNull();
    });

    it.each([
      [ApiProblemDetailsCode.Invoice_comment_too_long, 'This is too long. Please shorten it.'],
      [ApiProblemDetailsCode.Invoice_comment_required, 'Please tell us what to change.'],
    ])('400 %s on comment: its message under the field, the sheet stays', async (code, message) => {
      rejectPublicInvoice.mockReturnValue(
        throwError(() => ({
          ...problem(400, ApiProblemDetailsCode.Validation_failed),
          errors: [{ field: 'comment', code }],
        })),
      );

      await send();

      expect(sheet()).not.toBeNull();
      expect(text(sheet()!)).toContain(message);
      expect(text(sheet()!)).not.toContain("Couldn't send");
    });

    it.each([
      { why: 'no signal', error: bare(0) },
      { why: '408', error: bare(408) },
      { why: '429', error: bare(429) },
      { why: '500', error: problem(500, ApiProblemDetailsCode.Server_unexpected) },
      { why: '503 with no body', error: bare(503) },
    ])(
      '$why: the sheet stays with "Couldn\'t send…" and Try again, the comment kept; Try again sends again',
      async ({ error }) => {
        rejectPublicInvoice.mockReturnValueOnce(throwError(() => error));

        await send();

        expect(text(sheet()!)).toContain(SEND_FAILED);
        expect(controlsNamed(sheet()!, 'Send')).toHaveLength(0);
        expect(field().value).toBe(COMMENT);

        await tap(controlsNamed(sheet()!, 'Try again')[0], 'Try again');

        expect(rejectPublicInvoice).toHaveBeenCalledTimes(2);
        expect(sheet()).toBeNull();
        expect(pageText()).toContain(REJECTED_LINE);
      },
    );

    it('a timeout reads the Invoice once quietly: an answer found shows', async () => {
      rejectPublicInvoice.mockReturnValue(throwError(() => new TimeoutError()));
      await open();
      getPublicInvoice.mockReturnValue(
        of(publicInvoice({ rejectedOn: '2026-11-24', customerComment: COMMENT, version: 4 })),
      );
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      expect(sheet()).toBeNull();
      expect(pageText()).toContain(REJECTED_LINE);
    });

    it('a timeout whose read is still Pending keeps the sheet with "Couldn\'t send…"', async () => {
      rejectPublicInvoice.mockReturnValue(throwError(() => new TimeoutError()));

      await send();

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      expect(text(sheet()!)).toContain(SEND_FAILED);
      expect(controlsNamed(sheet()!, 'Try again')).toHaveLength(1);
    });

    it('sends markup as text and never renders it as HTML', async () => {
      const markup = '<img src=x onerror=alert(1)><b>no</b>';
      // The answer is held, so the sheet and its field stay on screen.
      rejectPublicInvoice.mockReturnValue(NEVER);

      await send(markup);

      expect(rejectPublicInvoice).toHaveBeenCalledExactlyOnceWith(INVOICE_TOKEN, {
        version: 3,
        comment: markup,
      });
      expect(field().value).toBe(markup);
      expect(root().querySelector('img, b')).toBeNull();
    });

    /** A refused Reject (a `400` on `version`, not on the comment). */
    function refusedOnVersion(): object {
      return {
        ...problem(400, ApiProblemDetailsCode.Validation_failed),
        errors: [{ field: 'version', code: 'x' }],
      };
    }

    it('another 4xx (not on comment) whose read is still Pending: the sheet stays with "Couldn\'t send…" and the fresh Invoice behind it; Try again sends the fresh version', async () => {
      rejectPublicInvoice.mockReturnValueOnce(throwError(refusedOnVersion));
      await open();
      getPublicInvoice.mockReturnValue(
        of(publicInvoice({ version: 4, subtotal: 200, total: 207.43 })),
      );
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      expect(sheet()).not.toBeNull();
      expect(text(sheet()!)).toContain(SEND_FAILED);
      expect(field().value).toBe(COMMENT);
      expect(pageText()).toMatch(/Total\s*\$207\.43/);
      expect(controlsNamed(root(), 'Pay $207.43')).toHaveLength(1);

      await tap(controlsNamed(sheet()!, 'Try again')[0], 'Try again');

      expect(rejectPublicInvoice).toHaveBeenLastCalledWith(INVOICE_TOKEN, {
        version: 4,
        comment: COMMENT,
      });
      expect(sheet()).toBeNull();
      expect(pageText()).toContain(REJECTED_LINE);
    });

    it('another 4xx whose read fails: the sheet stays with "Couldn\'t send…" and the comment', async () => {
      rejectPublicInvoice.mockReturnValue(throwError(refusedOnVersion));
      await open();
      getPublicInvoice.mockReturnValue(throwError(() => bare(0)));
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      expect(sheet()).not.toBeNull();
      expect(text(sheet()!)).toContain(SEND_FAILED);
      expect(field().value).toBe(COMMENT);
      expect(pageText()).toContain('Invoice I-0001');
    });

    it('another 4xx whose read shows a Rejected Invoice: the sheet closes and the amber line shows', async () => {
      rejectPublicInvoice.mockReturnValue(throwError(refusedOnVersion));
      await open();
      getPublicInvoice.mockReturnValue(
        of(publicInvoice({ rejectedOn: '2026-11-24', customerComment: COMMENT, version: 4 })),
      );
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');

      expect(sheet()).toBeNull();
      expect(pageText()).toContain(REJECTED_LINE);
      expect(answerButtons()).toEqual([]);
      expect(document.activeElement).toBe(page());
    });

    it('409 already answered with no invoiceAnswer and a quiet read still Pending: the Invoice is read again and the sheet stays with "Couldn\'t send…"', async () => {
      rejectPublicInvoice.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Invoice_already_answered)),
      );
      await open();
      getPublicInvoice.mockReturnValue(of(publicInvoice({ version: 4 })));
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');

      // The first read, the quiet read, and the read again.
      expect(getPublicInvoice).toHaveBeenCalledTimes(3);
      expect(sheet()).not.toBeNull();
      expect(text(sheet()!)).toContain(SEND_FAILED);
    });

    it.each([
      { status: 404, error: NOT_FOUND, card: EXPIRED },
      { status: 410, error: GONE, card: CANCELED },
    ])('a timeout whose quiet read answers $status: only "$card"', async ({ error, card }) => {
      rejectPublicInvoice.mockReturnValue(throwError(() => new TimeoutError()));
      await open();
      getPublicInvoice.mockReturnValue(throwError(() => error));
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');

      expect(pageText()).toBe(card);
      expect(sheet()).toBeNull();
    });

    it('a timeout whose quiet read finds a newer Pending version: the sheet closes and the banner shows', async () => {
      rejectPublicInvoice.mockReturnValue(throwError(() => new TimeoutError()));
      await open();
      getPublicInvoice.mockReturnValue(of(publicInvoice({ version: 4 })));
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      expect(sheet()).toBeNull();
      expect(pageText()).toContain(UPDATED);
      expect(controlsNamed(root(), 'Refresh')).toHaveLength(1);
      expect(pageText()).not.toContain(SEND_FAILED);
    });

    it.each([
      { status: 404, error: NOT_FOUND, card: EXPIRED },
      { status: 410, error: GONE, card: CANCELED },
    ])(
      '409 already answered whose quiet read answers $status: only "$card", not the invoiceAnswer',
      async ({ error, card }) => {
        rejectPublicInvoice.mockReturnValue(
          throwError(() => ({
            ...problem(409, ApiProblemDetailsCode.Invoice_already_answered),
            invoiceAnswer: { paidOn: '2026-11-22' },
          })),
        );
        await open();
        getPublicInvoice.mockReturnValue(throwError(() => error));
        await openSheet();
        await typeComment(COMMENT);

        await tap(sendButton(), 'Send');

        expect(pageText()).toBe(card);
        expect(sheet()).toBeNull();
      },
    );

    it('while the Invoice is read again after a refused Reject, the sheet stays busy and cannot close', async () => {
      rejectPublicInvoice.mockReturnValue(throwError(refusedOnVersion));
      await open();
      const reread = new Subject<PublicInvoiceResponse>();
      getPublicInvoice.mockReturnValue(reread);
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');

      expect(sheet()).not.toBeNull();
      expect(sendButton().getAttribute('aria-busy')).toBe('true');
      await tap(controlsNamed(sheet()!, 'Close')[0], 'Close');
      expect(sheet()).not.toBeNull();

      reread.next(publicInvoice({ version: 4 }));
      reread.complete();
      await settle();

      expect(text(sheet()!)).toContain(SEND_FAILED);
    });

    it('a version check that ends the page while the sheet is open leaves only the card', async () => {
      await open();
      await openSheet();
      await typeComment(COMMENT);
      getPublicInvoiceVersion.mockReturnValue(throwError(() => NOT_FOUND));

      await wait(VERSION_CHECK_INTERVAL_MS);

      expect(pageText()).toBe(EXPIRED);
      expect(sheet()).toBeNull();
    });

    it('the sheet does not come back when the page shows an Invoice again, and another link starts with no comment', async () => {
      await open();
      await openSheet();
      await typeComment(COMMENT);
      getPublicInvoiceVersion.mockReturnValue(throwError(() => NOT_FOUND));
      await wait(VERSION_CHECK_INTERVAL_MS);
      expect(pageText()).toBe(EXPIRED);

      // Another link on the same page: the Invoice shows again.
      getPublicInvoiceVersion.mockReturnValue(of({ version: 3 }));
      await open(`/i/${INVOICE_TOKEN}x`);

      expect(pageText()).toContain('Invoice I-0001');
      expect(sheet()).toBeNull();
      await openSheet();
      expect(field().value).toBe('');
    });

    it('a timeout whose quiet read gets no answer within 5 seconds keeps the sheet with "Couldn\'t send…"', async () => {
      rejectPublicInvoice.mockReturnValue(throwError(() => new TimeoutError()));
      await open();
      getPublicInvoice.mockReturnValue(NEVER);
      await openSheet();
      await typeComment(COMMENT);

      await tap(sendButton(), 'Send');
      expect(text(sheet()!)).not.toContain(SEND_FAILED);
      await wait(PAY_CHECK_TIMEOUT_MS);

      expect(text(sheet()!)).toContain(SEND_FAILED);
      expect(controlsNamed(sheet()!, 'Try again')).toHaveLength(1);
    });
  });

  describe('history', () => {
    it('Back from the Payment page opened by Pay $187.43 shows the Invoice again with no read', async () => {
      await open('/other');
      await open();
      await tap(controlsNamed(root(), 'Pay $187.43')[0], 'Pay $187.43');

      TestBed.inject(Location).back();
      await settle();

      expect(url()).toBe(INVOICE_URL);
      expect(controlsNamed(root(), 'Pay $187.43')).toHaveLength(1);
      expect(getPublicInvoice).toHaveBeenCalledOnce();
      expect(document.activeElement).toBe(page());
    });
  });
});
