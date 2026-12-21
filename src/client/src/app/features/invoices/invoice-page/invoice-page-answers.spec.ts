import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, Observable, Subject, of, throwError, timeout } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  InvoiceResponse,
  InvoiceStatus,
  PaymentMethod,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { ClipboardService } from '../../../shared/clipboard/clipboard.service';
import { DocumentDraftService } from '../../../shared/documents/document-draft.service';
import {
  JOB_ID,
  ME,
  OtherScreen,
  controlsNamed,
  inOrder,
  isInactive,
  savedInvoice,
  text,
} from '../../../shared/documents/documents.testing';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { returnStateOf } from '../../../shared/history/return-target';
import { SCREEN_HEADER } from '../../../shared/screen-header/screen-header';
import { ToastOutlet } from '../../../shared/ui/toast/toast-outlet';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { InvoiceService, PAY_IN_CASH_TIMEOUT_MS } from '../invoice.service';
import { INVOICES_ROUTES } from '../invoices.routes';

/*
 * The Invoice screen with the Customer's answers and Paid in cash (Design Note 5.10-T2, data flow "Provider, Invoice
 * screen"; layouts `provider_rejected`, `provider_paid`, `paid_in_cash_confirm`, `provider_paid_in_cash`) at
 * `/jobs/job-1/invoices/i-1`, with the real screen header and toast outlet, as the shell has them. The server is
 * stubbed at `InvoiceService` (`get`, `generateLink`, `payInCash`). Found by role, accessible name and visible text
 * only.
 */

const INVOICE_URL = `/jobs/${JOB_ID}/invoices/i-1`;
const REVISE_URL = `${INVOICE_URL}/revise`;
const LINK = 'https://app.example.com/i/q7Lm2Xv9TzR4kWb8Nc1PdA';
const EXPIRES_AT = '2026-12-15T18:30:00Z';
const SAVE_ERROR = "Couldn't save. Check your signal and try again.";
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const COMMENT = 'Can you do $170?';
const LOAD_ERROR = "Couldn't load. Check your signal and try again.";

function invoice(more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return { ...savedInvoice(), ...more };
}

function rejected(more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return invoice({
    status: InvoiceStatus.Rejected,
    rejectedOn: '2026-11-24',
    customerComment: COMMENT,
    version: 1,
    ...more,
  });
}

function paid(method: PaymentMethod, more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return invoice({
    status: InvoiceStatus.Paid,
    paidOn: '2026-11-24',
    paymentMethod: method,
    version: 1,
    ...more,
  });
}

function problem(status: number, code: string, more: object = {}): object {
  return { type: 't', title: 'x', status, code, ...more };
}

function bare(status: number): SwaggerException {
  return new SwaggerException('x', status, '', {}, null);
}

/** The shell's parts the screen needs: the header, the routed screen and the toast outlet. */
@Component({
  selector: 'app-answers-host',
  imports: [RouterOutlet, ScreenHeader, ToastOutlet],
  providers: [
    AppHistoryService,
    { provide: APP_HISTORY, useExisting: AppHistoryService },
    { provide: SCREEN_HEADER, useExisting: ScreenHeaderService },
    DocumentDraftService,
    ToastService,
  ],
  template: '<app-screen-header /><router-outlet /><app-toast-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class AnswersHost {}

describe('InvoicePage with the answers and Paid in cash', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;
  let generateLink: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;
  let payInCash: ReturnType<
    typeof vi.fn<(id: string, version: number) => Observable<InvoiceResponse>>
  >;
  let copy: ReturnType<typeof vi.fn<(text: string) => Promise<boolean>>>;

  beforeEach(async () => {
    get = vi.fn(() => of(invoice()));
    generateLink = vi.fn(() => of(invoice({ link: LINK, linkExpiresAt: EXPIRES_AT })));
    payInCash = vi.fn(() => of(paid(PaymentMethod.Cash)));
    copy = vi.fn(() => Promise.resolve(true));
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: AnswersHost,
            children: [
              { path: 'jobs/:jobId/invoices', data: { tab: TAB }, children: INVOICES_ROUTES },
              { path: 'jobs/:id', title: 'Job', component: OtherScreen },
            ],
          },
        ]),
        { provide: InvoiceService, useValue: { get, generateLink, payInCash } },
        { provide: ClipboardService, useValue: { copy } },
        {
          provide: CurrentUserService,
          useValue: {
            user: signal(ME).asReadonly(),
            loaded: signal(true).asReadonly(),
            timeZoneId: signal(ME.timeZoneId).asReadonly(),
            reload: vi.fn(() => Promise.resolve()),
          },
        },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  /** The screen's own words, without the header and the toast. */
  function screen(): string {
    return text(root().querySelector('app-invoice-page')!);
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      // A macrotask lets the chained reads finish (promises are not tracked by whenStable).
      await new Promise<void>((resolve) => setTimeout(resolve));
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function open(answer?: InvoiceResponse): Promise<void> {
    if (answer) {
      get.mockReturnValue(of(answer));
    }
    await harness.navigateByUrl(INVOICE_URL);
    await settle();
  }

  function button(name: string, scope: ParentNode = root()): HTMLElement | null {
    return controlsNamed(scope, name)[0] ?? null;
  }

  async function tap(control: HTMLElement | null, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function headerAction(word: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('app-screen-header button')].find(
        (candidate) => text(candidate) === word,
      ) ?? null
    );
  }

  function chip(): string {
    const found = root().querySelector<HTMLElement>('app-status-chip');
    return found ? text(found) : '';
  }

  /** The block around the status chip: it takes the focus after Paid in cash, so "Paid" is read. */
  function statusWrapper(): HTMLElement | null {
    return root().querySelector('app-invoice-page app-status-chip')?.parentElement ?? null;
  }

  /** Lets the screen render without waiting for a read that is held open (`settle` would wait for it). */
  async function renderHeld(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise<void>((resolve) => setTimeout(resolve));
      harness.detectChanges();
    }
  }

  function dialog(): HTMLElement | null {
    return root().querySelector<HTMLElement>('[role="alertdialog"]');
  }

  function toastText(): string {
    const outlet = root().querySelector('app-toast-outlet');
    return outlet ? text(outlet) : '';
  }

  /** The buttons of the screen itself, not the header's. */
  function screenButtons(): string[] {
    return [...root().querySelectorAll<HTMLElement>('app-invoice-page button')].map((found) =>
      text(found),
    );
  }

  describe('Rejected', () => {
    it('shows the Rejected chip, then "Maple asked:" and the quoted comment above the sheet', async () => {
      await open(rejected());

      expect(chip()).toBe('Rejected');
      const whole = screen();
      expect(
        inOrder(whole, ['Rejected', 'Maple asked:', `"${COMMENT}"`, 'Green Lawn Care', 'Total']),
        whole,
      ).toBe(true);
    });

    it('has Revise in the sticky bar, and no Edit, Generate link, Copy link or Paid in cash', async () => {
      await open(rejected({ link: LINK, linkExpiresAt: EXPIRES_AT }));

      const revise = button('Revise');
      expect(revise, 'Revise').not.toBeNull();
      expect(revise!.closest('app-sticky-action-bar'), 'in the sticky bar').not.toBeNull();
      expect(screenButtons()).toEqual(['Revise']);
      expect(headerAction('Edit')).toBeNull();
      expect(screen()).not.toContain('works until');
    });

    // The form it opens (the shared document form, 5.11-T2) is tested in invoice-revise-form.spec.ts.
    it('Revise opens the Revise invoice form as a new entry with the return target, and sends nothing (5.11-T2)', async () => {
      await open(rejected());
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

      await tap(button('Revise'), 'Revise');

      expect(navigate).toHaveBeenCalledOnce();
      expect(navigate).toHaveBeenCalledWith(REVISE_URL, {
        state: { returnTarget: { label: 'Job', url: `/jobs/${JOB_ID}` } },
      });
      expect(toastText()).toBe('');
      expect(get).toHaveBeenCalledOnce();
      expect(payInCash).not.toHaveBeenCalled();
      expect(generateLink).not.toHaveBeenCalled();
    });

    it('Revise passes on the return target the screen was opened with, such as "‹ Invoices"', async () => {
      const target = { label: 'Invoices', url: '/invoices' };
      get.mockReturnValue(of(rejected()));
      await harness.navigateByUrl('/jobs/job-1');
      await TestBed.inject(Router).navigateByUrl(INVOICE_URL, { state: returnStateOf(target) });
      await settle();
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);

      await tap(button('Revise'), 'Revise');

      expect(navigate).toHaveBeenCalledWith(REVISE_URL, { state: { returnTarget: target } });
    });

    it('a second tap on Revise while the first one is opening does not open the form twice', async () => {
      await open(rejected());
      let finish: (done: boolean) => void = () => undefined;
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockReturnValue(
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
      );

      await tap(button('Revise'), 'Revise');
      await tap(button('Revise'), 'Revise');
      finish(true);

      expect(navigate).toHaveBeenCalledOnce();
    });

    it('shows no comment box when the comment is only spaces', async () => {
      await open(rejected({ customerComment: '   ' }));

      expect(chip()).toBe('Rejected');
      expect(root().querySelector('app-document-comment')).toBeNull();
      expect(screen()).not.toContain('asked:');
    });

    it('shows markup in the comment as text, with its line break', async () => {
      await open(rejected({ customerComment: '<b>x</b>\nline' }));

      expect(root().querySelector('app-invoice-page b')).toBeNull();
      const quoted = [...root().querySelectorAll<HTMLElement>('app-document-comment p')].find(
        (found) => (found.textContent ?? '').includes('<b>x</b>'),
      );
      expect(quoted, 'the quoted comment').toBeDefined();
      expect(quoted!.textContent).toBe('"<b>x</b>\nline"');
    });
  });

  describe('Paid', () => {
    it.each([
      [PaymentMethod.Online, 'Paid'],
      [PaymentMethod.Cash, 'Paid in cash'],
    ])(
      '%s: the Paid chip and "%s 11/24/2026" under Total, no comment, no buttons and no Edit',
      async (method, label) => {
        await open(paid(method, { link: LINK, linkExpiresAt: EXPIRES_AT }));

        expect(chip()).toBe('Paid');
        expect(screen()).toMatch(new RegExp(`Total\\s*\\$282\\.43\\s*${label}\\s*11/24/2026`));
        if (method === PaymentMethod.Online) {
          expect(screen()).not.toContain('Paid in cash');
        }
        expect(screen()).not.toContain('asked:');
        expect(screenButtons()).toEqual([]);
        expect(headerAction('Edit')).toBeNull();
      },
    );

    it('a payment method the client does not know shows "Paid 11/24/2026"', async () => {
      await open(paid('Check' as PaymentMethod));

      expect(screen()).toMatch(/Total\s*\$282\.43\s*Paid\s*11\/24\/2026/);
      expect(screen()).not.toContain('Paid in cash');
    });

    it('a Pending Invoice has no paid row', async () => {
      await open();

      expect(screen()).not.toMatch(/Paid\s*\d/);
      expect(screen()).not.toMatch(/Paid in cash\s*\d/);
    });
  });

  describe('Paid in cash', () => {
    async function openDialog(answer?: InvoiceResponse): Promise<void> {
      await open(answer);
      const paidInCash = button('Paid in cash');
      paidInCash?.focus();
      await tap(paidInCash, 'Paid in cash');
    }

    it.each([
      ['with no link', invoice()],
      ['with a link', invoice({ link: LINK, linkExpiresAt: EXPIRES_AT })],
    ])(
      'Pending %s: the dialog "Paid in cash?" with the number and the Total, Yes, paid and Cancel, the focus on Cancel',
      async (_, answer) => {
        await openDialog(answer);

        const shown = dialog();
        expect(shown, 'the dialog').not.toBeNull();
        expect(
          inOrder(text(shown!), [
            'Paid in cash?',
            'Invoice I-0001 for Total $282.43',
            'Yes, paid',
            'Cancel',
          ]),
          text(shown!),
        ).toBe(true);
        expect(document.activeElement).toBe(button('Cancel', shown!));
        expect(payInCash).not.toHaveBeenCalled();
      },
    );

    it('Cancel, Esc and the scrim close it and send nothing; the focus goes back to Paid in cash', async () => {
      await open();

      for (const close of [
        async () => tap(button('Cancel', dialog()!), 'Cancel'),
        async () => {
          dialog()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
          await settle();
        },
        async () => tap(root().querySelector<HTMLElement>('app-confirm-dialog .scrim'), 'scrim'),
      ]) {
        const paidInCash = button('Paid in cash')!;
        paidInCash.focus();
        await tap(paidInCash, 'Paid in cash');
        expect(dialog()).not.toBeNull();

        await close();

        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(button('Paid in cash'));
      }
      expect(payInCash).not.toHaveBeenCalled();
    });

    it('Yes, paid sends the version once, then shows Paid with "Paid in cash 11/24/2026", no buttons and no Edit', async () => {
      const answer = new Subject<InvoiceResponse>();
      payInCash.mockReturnValue(answer);
      await openDialog();

      await tap(button('Yes, paid', dialog()!), 'Yes, paid');
      const busy = button('Yes, paid', dialog()!);
      expect(isInactive(busy!)).toBe(true);
      await tap(busy, 'Yes, paid');

      expect(payInCash).toHaveBeenCalledExactlyOnceWith('i-1', 0);

      answer.next(paid(PaymentMethod.Cash));
      answer.complete();
      await settle();

      expect(dialog()).toBeNull();
      expect(chip()).toBe('Paid');
      expect(screen()).toMatch(/Total\s*\$282\.43\s*Paid in cash\s*11\/24\/2026/);
      expect(screenButtons()).toEqual([]);
      expect(headerAction('Edit')).toBeNull();
      expect(get).toHaveBeenCalledOnce();
      expect(document.activeElement).not.toBe(document.body);
      expect(document.activeElement, 'the focus on the status').toBe(statusWrapper());
    });

    it('after a refused copy, a successful Paid in cash leaves no "works until", Copy link or link field', async () => {
      copy.mockResolvedValue(false);
      await open(invoice({ link: LINK, linkExpiresAt: EXPIRES_AT }));
      await tap(button('Copy link'), 'Copy link');
      expect(root().querySelector('app-document-link-field'), 'the link field').not.toBeNull();

      await tap(button('Paid in cash'), 'Paid in cash');
      await tap(button('Yes, paid', dialog()!), 'Yes, paid');

      expect(chip()).toBe('Paid');
      expect(screen()).not.toContain('works until');
      expect(button('Copy link')).toBeNull();
      expect(root().querySelector('app-document-link-field')).toBeNull();
    });

    it('Paid in cash is inactive while the Invoice is read again, and a tap opens no dialog', async () => {
      generateLink.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await open();
      const reread = new Subject<InvoiceResponse>();
      get.mockReturnValue(reread);

      button('Generate link')!.click();
      await renderHeld();
      expect(get).toHaveBeenCalledTimes(2);
      const paidInCash = button('Paid in cash');
      expect(paidInCash, 'Paid in cash while the Invoice is read again').not.toBeNull();
      expect(isInactive(paidInCash!)).toBe(true);
      paidInCash!.click();
      await renderHeld();

      expect(dialog()).toBeNull();
      reread.next(invoice());
      reread.complete();
      await settle();
      expect(isInactive(button('Paid in cash')!)).toBe(false);
    });

    it("Paid in cash is inactive while the banner's Try again is sending, and a tap opens no dialog", async () => {
      payInCash.mockReturnValueOnce(throwError(() => bare(0)));
      await openDialog();
      await tap(button('Yes, paid', dialog()!), 'Yes, paid');
      const answer = new Subject<InvoiceResponse>();
      payInCash.mockReturnValue(answer);

      await tap(button('Try again', root().querySelector('app-banner')!), 'Try again');
      const paidInCash = button('Paid in cash');
      expect(isInactive(paidInCash!)).toBe(true);
      await tap(paidInCash, 'Paid in cash');

      expect(dialog()).toBeNull();
      expect(payInCash).toHaveBeenCalledTimes(2);
      answer.next(paid(PaymentMethod.Cash));
      answer.complete();
      await settle();
      expect(chip()).toBe('Paid');
    });

    /** The refusals of Paid in cash the screen answers by reading the Invoice once more (but 404). */
    const REFUSED: [string, unknown][] = [
      [
        '400 invoice.not_pending',
        problem(400, ApiProblemDetailsCode.Validation_failed, {
          errors: [{ field: 'id', code: ApiFieldErrorCode.Invoice_not_pending }],
        }),
      ],
      [
        '409 resource.changed_elsewhere',
        problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere),
      ],
      [
        '400 validation.failed on version',
        problem(400, ApiProblemDetailsCode.Validation_failed, {
          errors: [{ field: 'version', code: 'x' }],
        }),
      ],
      ['403 with no body', bare(403)],
    ];

    /** The save banner is up, with the focus on it or inside it. */
    function expectFocusedBanner(): HTMLElement {
      const banner = root().querySelector<HTMLElement>('app-banner');
      expect(banner, 'the banner').not.toBeNull();
      expect(text(banner!)).toContain(SAVE_ERROR);
      expect(banner === document.activeElement || banner!.contains(document.activeElement)).toBe(
        true,
      );
      return banner!;
    }

    it.each(REFUSED)(
      '%s whose read answers Paid: the dialog closes and the Paid Invoice shows, with no banner',
      async (_, error) => {
        payInCash.mockReturnValue(throwError(() => error));
        await openDialog();
        get.mockReturnValue(of(paid(PaymentMethod.Online)));

        await tap(button('Yes, paid', dialog()!), 'Yes, paid');

        expect(dialog()).toBeNull();
        expect(get).toHaveBeenCalledTimes(2);
        expect(screen()).not.toContain(SAVE_ERROR);
        expect(chip()).toBe('Paid');
        expect(document.activeElement).not.toBe(document.body);
        expect(root().querySelector('app-invoice-page')!.contains(document.activeElement)).toBe(
          true,
        );
        expect(document.activeElement, 'the focus on the status').toBe(statusWrapper());
      },
    );

    it.each(REFUSED)(
      '%s whose read is still Pending: the fresh Invoice shows with the save banner, focused; Try again sends its version',
      async (_, error) => {
        payInCash.mockReturnValueOnce(throwError(() => error));
        await openDialog();
        get.mockReturnValue(of(invoice({ version: 1, subtotal: 300, total: 307.43 })));

        await tap(button('Yes, paid', dialog()!), 'Yes, paid');

        expect(dialog()).toBeNull();
        expect(get).toHaveBeenCalledTimes(2);
        expect(chip()).toBe('Pending');
        expect(screen()).toMatch(/Total\s*\$307\.43/);
        const banner = expectFocusedBanner();

        await tap(button('Try again', banner), 'Try again');

        expect(payInCash).toHaveBeenLastCalledWith('i-1', 1);
        expect(chip()).toBe('Paid');
        expect(screen()).not.toContain(SAVE_ERROR);
      },
    );

    it('a refusal whose read fails: the save banner, focused, and the Invoice stays as shown', async () => {
      payInCash.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openDialog();
      get.mockReturnValue(throwError(() => bare(0)));

      await tap(button('Yes, paid', dialog()!), 'Yes, paid');

      expect(dialog()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      expect(chip()).toBe('Pending');
      expect(screen()).toMatch(/Total\s*\$282\.43/);
      expectFocusedBanner();
    });

    it("404 whose read answers 404: the screen's not-found state", async () => {
      payInCash.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      await openDialog();
      get.mockReturnValue(throwError(() => bare(404)));

      await tap(button('Yes, paid', dialog()!), 'Yes, paid');

      expect(dialog()).toBeNull();
      // Changed in live updates T3 (decision 9): the not-found state is "This invoice no longer exists.".
      expect(text(root())).toContain('This invoice no longer exists.');
      expect(text(root())).not.toContain(LOAD_ERROR);
      expect(root().querySelector('app-document-sheet')).toBeNull();
      expect(screen()).not.toContain(SAVE_ERROR);
    });

    it.each([
      ['Paid', () => paid(PaymentMethod.Cash), 'Paid', false],
      ['still Pending', () => invoice(), 'Pending', true],
    ])(
      'a Paid in cash with no answer for 15 seconds reads the Invoice once: %s',
      async (_, read, word, banner) => {
        // The service's time limit (tested in invoice.service.spec.ts) on a call that never answers.
        payInCash.mockImplementation(() => NEVER.pipe(timeout(PAY_IN_CASH_TIMEOUT_MS)));
        await openDialog();
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
        try {
          get.mockReturnValue(of(read()));

          button('Yes, paid', dialog()!)!.click();
          await vi.advanceTimersByTimeAsync(PAY_IN_CASH_TIMEOUT_MS - 1);
          await settle();
          expect(get).toHaveBeenCalledOnce();
          expect(dialog()).not.toBeNull();

          await vi.advanceTimersByTimeAsync(1);
          await settle();

          expect(get).toHaveBeenCalledTimes(2);
          expect(dialog()).toBeNull();
          expect(chip()).toBe(word);
          if (banner) {
            expectFocusedBanner();
          } else {
            expect(screen()).not.toContain(SAVE_ERROR);
            expect(screen()).toMatch(/Paid in cash\s*11\/24\/2026/);
          }
        } finally {
          vi.useRealTimers();
        }
      },
    );

    it.each([
      ['no signal, with no link', bare(0), invoice()],
      ['a 500, with no link', bare(500), invoice()],
      ['a 408, with no link', bare(408), invoice()],
      ['no signal, with a link', bare(0), invoice({ link: LINK, linkExpiresAt: EXPIRES_AT })],
    ])(
      '%s: the dialog closes and the save banner shows with Try again, which sends again',
      async (_, error, answer) => {
        payInCash.mockReturnValueOnce(throwError(() => error));
        await openDialog(answer);

        await tap(button('Yes, paid', dialog()!), 'Yes, paid');

        expect(dialog()).toBeNull();
        const banner = root().querySelector('app-banner');
        expect(banner, 'the banner').not.toBeNull();
        expect(text(banner!)).toContain(SAVE_ERROR);
        expect(banner === document.activeElement || banner!.contains(document.activeElement)).toBe(
          true,
        );
        expect(get).toHaveBeenCalledOnce();

        await tap(button('Try again', banner!), 'Try again');

        expect(payInCash).toHaveBeenCalledTimes(2);
        expect(screen()).not.toContain(SAVE_ERROR);
        expect(chip()).toBe('Paid');
        expect(screen()).toMatch(/Paid in cash\s*11\/24\/2026/);
      },
    );

    it.each(['Generate link first', 'Paid in cash first'])(
      'shows one save banner at a time (%s)',
      async (order) => {
        generateLink.mockReturnValue(throwError(() => bare(0)));
        payInCash.mockReturnValue(throwError(() => bare(0)));
        await open();

        const generateThenCash = order === 'Generate link first';
        for (const step of generateThenCash ? ['generate', 'cash'] : ['cash', 'generate']) {
          if (step === 'generate') {
            await tap(button('Generate link'), 'Generate link');
          } else {
            await tap(button('Paid in cash'), 'Paid in cash');
            await tap(button('Yes, paid', dialog()!), 'Yes, paid');
          }
          expect(root().querySelectorAll('app-banner'), step).toHaveLength(1);
        }
        const banner = root().querySelector('app-banner')!;
        await tap(button('Try again', banner), 'Try again');
        expect(generateThenCash ? payInCash : generateLink).toHaveBeenCalledTimes(2);
      },
    );
  });
});
