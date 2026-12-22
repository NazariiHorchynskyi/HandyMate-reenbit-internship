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
  PublicInvoiceResponse,
  PublicInvoiceVersionResponse,
  PublicInvoicesClient,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CUSTOMER_REQUEST_TIMEOUT_MS } from '../../../shared/documents/customer-link/customer-request';
import {
  OtherScreen,
  controlsNamed,
  inOrder,
  isInactive,
  text,
} from '../../../shared/documents/documents.testing';
import { CUSTOMER_INVOICE_ROUTES } from '../customer-invoice.routes';
import { PAY_CHECK_TIMEOUT_MS } from '../customer-invoice.service';
import { INVOICE_TOKEN, paidPublicInvoice, publicInvoice } from '../invoices.testing';

/*
 * The simulated Payment page at `/i/:token/pay` (Design Note 5.9-T2, section 4 items 2, 6 and 11; layouts
 * `payment_page_360`, `payment_error_360`), opened from the Invoice page or directly, with the server stubbed at
 * `PublicInvoicesClient`, `setInterval` faked (RxJS's 15-second time limit runs on it) and the browser history mocked.
 */

const INVOICE_URL = `/i/${INVOICE_TOKEN}`;
const PAYMENT_URL = `/i/${INVOICE_TOKEN}/pay`;
const UPDATED = 'This invoice was just updated.';
const TEST_NOTICE = 'This is a test payment. No real money is charged.';
const PAY_FAILED = "Couldn't pay.";
const PAY_FAILED_LINE = 'Check your signal and try again.';

function problem(status: number, code: string): object {
  return { type: 'about:blank', title: 'x', status, code };
}

function bare(status: number): SwaggerException {
  return new SwaggerException('An unexpected server error occurred.', status, '', {}, null);
}

const NOT_FOUND = problem(404, ApiProblemDetailsCode.Invoice_link_expired);
const GONE = problem(410, ApiProblemDetailsCode.Invoice_canceled);
const CHANGED = problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere);

describe('PaymentPage', () => {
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

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    getPublicInvoice = vi.fn(() => of(publicInvoice()));
    getPublicInvoiceVersion = vi.fn(() => of({ version: 3 }));
    payPublicInvoice = vi.fn(() =>
      of(paidPublicInvoice('2026-11-24', PaymentMethod.Online, { version: 4 })),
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
          useValue: { getPublicInvoice, getPublicInvoiceVersion, payPublicInvoice },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
    // Listen to the browser's Back, as the app's router does from its first navigation.
    TestBed.inject(Router).initialNavigation();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function paymentPage(): HTMLElement | null {
    return root().querySelector<HTMLElement>('app-payment-page');
  }

  function invoicePage(): HTMLElement | null {
    return root().querySelector<HTMLElement>('app-customer-invoice-page');
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise<void>((resolve) => setTimeout(resolve));
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function open(address: string): Promise<void> {
    await harness.navigateByUrl(address);
    await settle();
  }

  async function tap(control: HTMLElement | null | undefined, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    await settle();
  }

  /** `/other`, then the Invoice, then **Pay $187.43**: the Payment page opened by the Invoice page. */
  async function openFromInvoice(): Promise<void> {
    await open('/other');
    await open(INVOICE_URL);
    await tap(controlsNamed(root(), 'Pay $187.43')[0], 'Pay $187.43');
    expect(url()).toBe(PAYMENT_URL);
  }

  /** `/other`, then the Payment page's address: opened directly (a reload, a copied address). */
  async function openDirectly(): Promise<void> {
    await open('/other');
    await open(PAYMENT_URL);
  }

  function pay(): HTMLElement {
    return controlsNamed(paymentPage()!, 'Pay')[0];
  }

  function cancel(): HTMLElement {
    return controlsNamed(paymentPage()!, 'Cancel')[0];
  }

  /** Back in the browser: where it goes shows that the Payment page left no entry of its own behind. */
  async function browserBack(): Promise<void> {
    TestBed.inject(Location).back();
    await settle();
  }

  describe('the page', () => {
    it('shows "Payment", the business, the number and Job, the amount, the test notice, Cancel and Pay', async () => {
      await openFromInvoice();

      const whole = text(paymentPage()!);
      const order = [
        'Payment',
        'Brightline Plumbing',
        'Invoice I-0001 · Replace the kitchen faucet',
        'Amount to pay',
        '$187.43',
        TEST_NOTICE,
        'Cancel',
        'Pay',
      ];
      expect(inOrder(whole, order), `in this order: ${order.join(' | ')}\nshown: ${whole}`).toBe(
        true,
      );
      expect(paymentPage()!.querySelector('h1')?.textContent?.trim()).toBe('Payment');
      expect(invoicePage()).toBeNull();
      expect(text(paymentPage()!)).not.toContain(PAY_FAILED);
      expect(TestBed.inject(Title).getTitle()).toBe(
        'Payment for invoice I-0001 from Brightline Plumbing',
      );
      expect(payPublicInvoice).not.toHaveBeenCalled();
    });

    it('opened by Pay $187.43, the focus is on the Payment page, not on <body>', async () => {
      await openFromInvoice();

      expect(document.activeElement).toBe(paymentPage());
      expect(document.activeElement).not.toBe(document.body);
    });

    it('opened directly for a Paid Invoice: no version check on the Invoice it shows', async () => {
      getPublicInvoice.mockReturnValue(of(publicInvoice({ paidOn: '2026-11-24' })));

      await openDirectly();

      expect(url()).toBe(INVOICE_URL);
      expect(getPublicInvoiceVersion).not.toHaveBeenCalled();
    });

    it('opened directly with a Pending Invoice: one read, then the Payment page', async () => {
      await openDirectly();

      expect(url()).toBe(PAYMENT_URL);
      expect(getPublicInvoice).toHaveBeenCalledOnce();
      expect(text(paymentPage()!)).toContain('Amount to pay');
    });

    it('opened directly, shows the loading state while it reads', async () => {
      const answer = new Subject<PublicInvoiceResponse>();
      getPublicInvoice.mockReturnValueOnce(answer);

      await openDirectly();

      const status = [...root().querySelectorAll('[role="status"]')].map((element) =>
        text(element),
      );
      expect(status).toContain('Loading the invoice…');
      expect(controlsNamed(root(), 'Pay')).toHaveLength(0);
      answer.next(publicInvoice());
      answer.complete();
      await settle();
      expect(controlsNamed(paymentPage()!, 'Pay')).toHaveLength(1);
    });

    it.each([
      {
        why: 'a Paid Invoice',
        read: () => of(paidPublicInvoice('2026-11-24', PaymentMethod.Cash)),
        shown: 'You paid this invoice in cash on 11/24/2026.',
      },
      {
        why: 'a Rejected Invoice',
        read: () => of(publicInvoice({ rejectedOn: '2026-11-24' })),
        shown: 'You rejected this invoice on 11/24/2026.',
      },
      { why: '404', read: () => throwError(() => NOT_FOUND), shown: 'This link has expired.' },
      { why: '410', read: () => throwError(() => GONE), shown: 'This invoice was canceled.' },
      { why: 'no signal', read: () => throwError(() => bare(0)), shown: "Couldn't load." },
    ])(
      'opened directly with $why: the Invoice address in its place, showing "$shown"',
      async ({ read, shown }) => {
        getPublicInvoice.mockReturnValue(read());

        await openDirectly();

        expect(url()).toBe(INVOICE_URL);
        expect(paymentPage()).toBeNull();
        expect(text(invoicePage()!)).toContain(shown);
        expect(getPublicInvoice).toHaveBeenCalledOnce();
        await browserBack();
        expect(url()).toBe('/other');
      },
    );
  });

  describe('Cancel', () => {
    it('from the Invoice page: back to it, nothing sent and no read; Back then leaves the Invoice', async () => {
      await openFromInvoice();

      await tap(cancel(), 'Cancel');

      expect(url()).toBe(INVOICE_URL);
      expect(controlsNamed(root(), 'Pay $187.43')).toHaveLength(1);
      expect(payPublicInvoice).not.toHaveBeenCalled();
      expect(getPublicInvoice).toHaveBeenCalledOnce();
      expect(document.activeElement).toBe(invoicePage());
      await browserBack();
      expect(url()).toBe('/other');
    });

    it('opened directly: the Invoice in place of the Payment page, never off the site', async () => {
      await openDirectly();

      await tap(cancel(), 'Cancel');

      expect(url()).toBe(INVOICE_URL);
      expect(controlsNamed(root(), 'Pay $187.43')).toHaveLength(1);
      await browserBack();
      expect(url()).toBe('/other');
    });
  });

  describe('Cancel tapped twice', () => {
    it('from the Invoice page: goes back one entry only; Back then leaves the Invoice', async () => {
      await openFromInvoice();

      const button = cancel();
      button.click();
      button.click();
      await settle();

      expect(url()).toBe(INVOICE_URL);
      await browserBack();
      expect(url()).toBe('/other');
    });
  });

  describe('Pay', () => {
    it('sends the version of the shown Invoice once even when tapped twice; Pay is busy and Cancel inactive meanwhile', async () => {
      const answer = new Subject<PublicInvoiceResponse>();
      payPublicInvoice.mockReturnValue(answer);
      await openFromInvoice();

      const button = pay();
      await tap(button, 'Pay');
      await tap(button, 'Pay');
      await tap(cancel(), 'Cancel');

      expect(payPublicInvoice).toHaveBeenCalledOnce();
      expect(payPublicInvoice).toHaveBeenCalledWith(INVOICE_TOKEN, { version: 3 });
      expect(button.getAttribute('aria-busy')).toBe('true');
      expect(isInactive(button)).toBe(true);
      expect(isInactive(cancel())).toBe(true);
      expect(url()).toBe(PAYMENT_URL);

      answer.next(publicInvoice({ paidOn: '2026-11-24', version: 4 }));
      answer.complete();
      await settle();
      expect(url()).toBe(INVOICE_URL);
    });

    it('200: back on the Invoice with "You paid this invoice on 11/24/2026." and no buttons, with no read; Back does not open the Payment page', async () => {
      await openFromInvoice();

      await tap(pay(), 'Pay');

      expect(url()).toBe(INVOICE_URL);
      const whole = text(invoicePage()!);
      expect(
        inOrder(whole, ['You paid this invoice on 11/24/2026.', 'Brightline Plumbing']),
        whole,
      ).toBe(true);
      expect(invoicePage()!.querySelectorAll('button')).toHaveLength(0);
      expect(getPublicInvoice).toHaveBeenCalledOnce();
      expect(document.activeElement).toBe(invoicePage());
      await browserBack();
      expect(url()).toBe('/other');
    });

    it('Forward onto the old Payment entry after paying returns to the Invoice; Back then leaves it', async () => {
      await openFromInvoice();
      await tap(pay(), 'Pay');
      expect(url()).toBe(INVOICE_URL);

      TestBed.inject(Location).forward();
      await settle();

      expect(url()).toBe(INVOICE_URL);
      expect(text(invoicePage()!)).toContain('You paid this invoice on 11/24/2026.');
      await browserBack();
      expect(url()).toBe('/other');
    });

    it('200 on a Payment page opened directly: the Paid Invoice in its place', async () => {
      await openDirectly();

      await tap(pay(), 'Pay');

      expect(url()).toBe(INVOICE_URL);
      expect(text(invoicePage()!)).toContain('You paid this invoice on 11/24/2026.');
      await browserBack();
      expect(url()).toBe('/other');
    });

    it('409 changed elsewhere: the Invoice with the "just updated" banner', async () => {
      payPublicInvoice.mockReturnValue(throwError(() => CHANGED));
      await openFromInvoice();

      await tap(pay(), 'Pay');

      expect(url()).toBe(INVOICE_URL);
      expect(text(invoicePage()!)).toContain(UPDATED);
      expect(controlsNamed(root(), 'Refresh')).toHaveLength(1);
      expect(controlsNamed(root(), 'Pay $187.43')).toHaveLength(1);
    });

    it('409 already answered: the Invoice is read again and shows its saved answer', async () => {
      payPublicInvoice.mockReturnValue(
        throwError(() => ({
          ...problem(409, ApiProblemDetailsCode.Invoice_already_answered),
          invoiceAnswer: { rejectedOn: '2026-11-23' },
        })),
      );
      await openFromInvoice();
      getPublicInvoice.mockReturnValue(of(publicInvoice({ paidOn: '2026-11-24', version: 4 })));

      await tap(pay(), 'Pay');

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      expect(url()).toBe(INVOICE_URL);
      expect(text(invoicePage()!)).toContain('You paid this invoice on 11/24/2026.');
      expect(invoicePage()!.querySelectorAll('button')).toHaveLength(0);
    });

    it.each([
      {
        answer: { paidOn: '2026-11-24', paymentMethod: 'Online' },
        line: 'You paid this invoice on 11/24/2026.',
      },
      // BUG-058: the Provider recorded cash first; the answer says so.
      {
        answer: { paidOn: '2026-11-24', paymentMethod: 'Cash' },
        line: 'You paid this invoice in cash on 11/24/2026.',
      },
      {
        answer: { rejectedOn: '2026-11-23', customerComment: 'Too high.' },
        line: 'You rejected this invoice on 11/23/2026.',
      },
    ])(
      '409 already answered and the read fails: the answer of the problem body, "$line"',
      async ({ answer, line }) => {
        payPublicInvoice.mockReturnValue(
          throwError(() => ({
            ...problem(409, ApiProblemDetailsCode.Invoice_already_answered),
            invoiceAnswer: answer,
          })),
        );
        await openFromInvoice();
        getPublicInvoice.mockReturnValue(throwError(() => bare(0)));

        await tap(pay(), 'Pay');

        expect(url()).toBe(INVOICE_URL);
        expect(text(invoicePage()!)).toContain(line);
        expect(text(invoicePage()!)).not.toContain('already answered');
        expect(invoicePage()!.querySelectorAll('button')).toHaveLength(0);
      },
    );

    it.each([
      { why: '404', error: NOT_FOUND, card: 'This link has expired.' },
      { why: '410', error: GONE, card: 'This invoice was canceled.' },
    ])('$why: back on the Invoice address with only "$card"', async ({ error, card }) => {
      payPublicInvoice.mockReturnValue(throwError(() => error));
      await openFromInvoice();

      await tap(pay(), 'Pay');

      expect(url()).toBe(INVOICE_URL);
      expect(text(invoicePage()!)).toBe(card);
    });

    it.each([
      { why: 'no signal', error: bare(0) },
      { why: '408 with no body', error: bare(408) },
      { why: '429', error: bare(429) },
      { why: '500', error: problem(500, ApiProblemDetailsCode.Server_unexpected) },
      { why: '503 with no body', error: bare(503) },
    ])(
      '$why: stays with "Couldn\'t pay." above the card and Try again in place of Pay, which sends again',
      async ({ error }) => {
        payPublicInvoice.mockReturnValueOnce(throwError(() => error));
        await openFromInvoice();

        await tap(pay(), 'Pay');

        expect(url()).toBe(PAYMENT_URL);
        const whole = text(paymentPage()!);
        expect(inOrder(whole, [PAY_FAILED, PAY_FAILED_LINE, 'Amount to pay']), whole).toBe(true);
        const banner = paymentPage()!.querySelector('[role="alert"]');
        expect(banner && text(banner)).toContain(PAY_FAILED);
        expect(controlsNamed(paymentPage()!, 'Pay')).toHaveLength(0);
        expect(getPublicInvoice).toHaveBeenCalledOnce();

        await tap(controlsNamed(paymentPage()!, 'Try again')[0], 'Try again');

        expect(payPublicInvoice).toHaveBeenCalledTimes(2);
        expect(url()).toBe(INVOICE_URL);
        expect(text(invoicePage()!)).toContain('You paid this invoice on 11/24/2026.');
      },
    );

    it('a timeout reads once: a Paid Invoice there is shown as after a 200', async () => {
      payPublicInvoice.mockReturnValue(NEVER);
      await openFromInvoice();
      getPublicInvoice.mockReturnValue(of(publicInvoice({ paidOn: '2026-11-24', version: 4 })));

      await tap(pay(), 'Pay');
      expect(url()).toBe(PAYMENT_URL);
      await wait(CUSTOMER_REQUEST_TIMEOUT_MS);

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      expect(url()).toBe(INVOICE_URL);
      expect(text(invoicePage()!)).toContain('You paid this invoice on 11/24/2026.');
      expect(payPublicInvoice).toHaveBeenCalledOnce();
    });

    it('a timeout whose read is still Pending stays with "Couldn\'t pay." and Try again', async () => {
      payPublicInvoice.mockReturnValueOnce(throwError(() => new TimeoutError()));
      await openFromInvoice();

      await tap(pay(), 'Pay');

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      expect(url()).toBe(PAYMENT_URL);
      expect(text(paymentPage()!)).toContain(PAY_FAILED);
      expect(controlsNamed(paymentPage()!, 'Try again')).toHaveLength(1);
    });

    it('409 already answered with no answer anywhere, and the read still Pending: the Invoice is read again and shown, with no "Couldn\'t pay."', async () => {
      payPublicInvoice.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Invoice_already_answered)),
      );
      await openFromInvoice();

      await tap(pay(), 'Pay');

      expect(getPublicInvoice).toHaveBeenCalledTimes(3);
      expect(url()).toBe(INVOICE_URL);
      expect(text(root())).not.toContain(PAY_FAILED);
      expect(controlsNamed(root(), 'Pay $187.43')).toHaveLength(1);
      await browserBack();
      expect(url()).toBe('/other');
    });

    it.each([
      {
        why: 'a Rejected Invoice',
        read: () => of(publicInvoice({ rejectedOn: '2026-11-23', version: 4 })),
        shown: 'You rejected this invoice on 11/23/2026.',
      },
      { why: '404', read: () => throwError(() => NOT_FOUND), shown: 'This link has expired.' },
      { why: '410', read: () => throwError(() => GONE), shown: 'This invoice was canceled.' },
    ])(
      'a timeout whose read finds $why: back on the Invoice with "$shown"',
      async ({ read, shown }) => {
        payPublicInvoice.mockReturnValueOnce(throwError(() => new TimeoutError()));
        await openFromInvoice();
        getPublicInvoice.mockReturnValue(read());

        await tap(pay(), 'Pay');

        expect(getPublicInvoice).toHaveBeenCalledTimes(2);
        expect(url()).toBe(INVOICE_URL);
        expect(text(invoicePage()!)).toContain(shown);
        expect(invoicePage()!.querySelectorAll('button')).toHaveLength(0);
      },
    );

    it('a timeout whose read gets no answer within 5 seconds stays with "Couldn\'t pay."', async () => {
      payPublicInvoice.mockReturnValueOnce(throwError(() => new TimeoutError()));
      await openFromInvoice();
      getPublicInvoice.mockReturnValue(NEVER);

      await tap(pay(), 'Pay');
      expect(text(paymentPage()!)).not.toContain(PAY_FAILED);
      await wait(PAY_CHECK_TIMEOUT_MS);

      expect(url()).toBe(PAYMENT_URL);
      expect(text(paymentPage()!)).toContain(PAY_FAILED);
    });

    it('a 409 changed elsewhere after a Refresh already brought a newer version: a Refresh of that version takes the banner away', async () => {
      const answer = new Subject<PublicInvoiceResponse>();
      payPublicInvoice.mockReturnValue(answer);
      await openFromInvoice();
      await tap(pay(), 'Pay');

      // Back on the Invoice while Pay is on its way: its check sees version 5, and Refresh brings it.
      getPublicInvoiceVersion.mockReturnValue(of({ version: 5 }));
      await browserBack();
      expect(text(invoicePage()!)).toContain(UPDATED);
      getPublicInvoice.mockReturnValue(of(publicInvoice({ version: 5 })));
      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      expect(text(invoicePage()!)).not.toContain(UPDATED);

      answer.error(CHANGED);
      await settle();
      expect(text(invoicePage()!)).toContain(UPDATED);

      await tap(controlsNamed(root(), 'Refresh')[0], 'Refresh');
      expect(text(invoicePage()!)).not.toContain(UPDATED);
    });

    it("a 200 that comes after the browser's Back to the Invoice: the Invoice shows it is Paid, with no buttons", async () => {
      const answer = new Subject<PublicInvoiceResponse>();
      payPublicInvoice.mockReturnValue(answer);
      await openFromInvoice();
      await tap(pay(), 'Pay');

      await browserBack();
      expect(url()).toBe(INVOICE_URL);
      answer.next(publicInvoice({ paidOn: '2026-11-24', version: 4 }));
      answer.complete();
      await settle();

      expect(url()).toBe(INVOICE_URL);
      expect(text(invoicePage()!)).toContain('You paid this invoice on 11/24/2026.');
      expect(invoicePage()!.querySelectorAll('button')).toHaveLength(0);
    });

    it('another 4xx (a 400 on the version): the Invoice is read again and shown', async () => {
      payPublicInvoice.mockReturnValue(
        throwError(() => problem(400, ApiProblemDetailsCode.Validation_failed)),
      );
      await openFromInvoice();

      await tap(pay(), 'Pay');

      expect(getPublicInvoice).toHaveBeenCalledTimes(2);
      expect(url()).toBe(INVOICE_URL);
      expect(text(invoicePage()!)).not.toContain(PAY_FAILED);
      expect(controlsNamed(root(), 'Pay $187.43')).toHaveLength(1);
    });
  });
});
