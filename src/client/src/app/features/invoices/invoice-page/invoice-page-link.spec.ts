import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  InvoiceResponse,
  InvoiceStatus,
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
  isInactive,
  savedInvoice,
  text,
} from '../../../shared/documents/documents.testing';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { SCREEN_HEADER } from '../../../shared/screen-header/screen-header';
import { ToastOutlet } from '../../../shared/ui/toast/toast-outlet';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { InvoiceService } from '../invoice.service';
import { INVOICES_ROUTES } from '../invoices.routes';

/*
 * The Invoice screen with the link and Paid in cash (Design Note 5.3-T2, data flow 5–8 and tests, step 2; layouts
 * `layouts/invoice-screen/`) at `/jobs/job-1/invoices/i-1`, with the real screen header and the real toast outlet, as
 * the shell has them. The server is stubbed at `InvoiceService` (`get`, `generateLink`), the clipboard at
 * `ClipboardService`, the Provider's time zone (America/Chicago) at `CurrentUserService`. Found by role, accessible
 * name and visible text only.
 *
 * Red by design until the build (5.3-T2, step 3).
 */

const INVOICE_URL = `/jobs/${JOB_ID}/invoices/i-1`;
const LINK = 'https://app.example.com/i/q7Lm2Xv9TzR4kWb8Nc1PdA';
/** 12/15/2026 12:30 in Chicago. */
const EXPIRES_AT = '2026-12-15T18:30:00Z';
const WORKS_UNTIL = 'The link works until 12/15/2026.';
const HINT = 'Press and hold the link to copy it.';
const SAVE_ERROR = "Couldn't save. Check your signal and try again.";
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const FOOTER_BUTTONS = ['Generate link', 'Copy link', 'Revise'];

function invoice(more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return { ...savedInvoice(), ...more };
}

function linked(more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return invoice({ link: LINK, linkExpiresAt: EXPIRES_AT, ...more });
}

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

/** The shell's parts the screen needs: the header, the routed screen and the toast outlet. */
@Component({
  selector: 'app-link-host',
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
class LinkHost {}

describe('InvoicePage with the link', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;
  let generateLink: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;
  let copy: ReturnType<typeof vi.fn<(text: string) => Promise<boolean>>>;

  beforeEach(async () => {
    get = vi.fn(() => of(invoice()));
    generateLink = vi.fn(() => of(linked()));
    copy = vi.fn(() => Promise.resolve(true));
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: LinkHost,
            children: [
              { path: 'jobs/:jobId/invoices', data: { tab: TAB }, children: INVOICES_ROUTES },
              { path: 'jobs/:id', title: 'Job', component: OtherScreen },
            ],
          },
        ]),
        { provide: InvoiceService, useValue: { get, generateLink } },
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

  afterEach(() => {
    vi.useRealTimers();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function whole(): string {
    return text(root());
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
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

  function button(name: string): HTMLElement | null {
    return controlsNamed(root(), name)[0] ?? null;
  }

  async function tap(name: string): Promise<void> {
    const control = button(name);
    expect(control, name).toBeTruthy();
    control!.click();
    await settle();
  }

  function chip(): HTMLElement | null {
    return root().querySelector<HTMLElement>('app-status-chip');
  }

  function toastText(): string {
    const outlet = root().querySelector('app-toast-outlet');
    return outlet ? text(outlet) : '';
  }

  function expectNoFooterButton(): void {
    for (const name of FOOTER_BUTTONS) {
      expect(button(name), name).toBeNull();
    }
  }

  /** Taps a control and lets the toast's timers run under fake timers. */
  async function tapWithFakeTimers(name: string): Promise<void> {
    const control = button(name);
    expect(control, name).not.toBeNull();
    control!.click();
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await vi.advanceTimersByTimeAsync(0);
    }
  }

  describe('Pending', () => {
    it('with no link shows Generate link in the sticky footer, and no Copy link or "works until"', async () => {
      await open();

      const generate = button('Generate link');
      expect(generate, 'Generate link').not.toBeNull();
      expect(generate!.closest('app-sticky-action-bar'), 'in the sticky footer').not.toBeNull();
      expect(button('Copy link')).toBeNull();
      expect(whole()).not.toContain('works until');
    });

    it('with an expired link (link null) looks exactly like no link: Generate link, no extra text', async () => {
      await open(invoice({ link: undefined, linkExpiresAt: '2026-12-09T18:30:00Z' }));

      expect(button('Generate link')).not.toBeNull();
      expect(button('Copy link')).toBeNull();
      expect(whole()).not.toContain('works until');
      expect(whole()).not.toMatch(/expired/i);
    });

    it('Generate link sends the POST once, cannot be tapped twice while it runs, then shows "works until" and Copy link with the focus on it', async () => {
      const answer = new Subject<InvoiceResponse>();
      generateLink.mockReturnValue(answer);
      await open();

      await tap('Generate link');

      expect(generateLink).toHaveBeenCalledExactlyOnceWith('i-1');
      const busy = button('Generate link');
      expect(busy, 'Generate link while it runs').not.toBeNull();
      expect(isInactive(busy!)).toBe(true);

      busy!.click();
      await settle();
      expect(generateLink).toHaveBeenCalledOnce();

      answer.next(linked());
      answer.complete();
      await settle();

      expect(whole()).toContain(WORKS_UNTIL);
      const copyLink = button('Copy link');
      expect(copyLink, 'Copy link').not.toBeNull();
      expect(button('Generate link')).toBeNull();
      expect(document.activeElement, 'the focus on Copy link').toBe(copyLink);
      expect(get).toHaveBeenCalledOnce();
    });

    it('with a working link shows "The link works until 12/15/2026." and Copy link, and no Generate link', async () => {
      await open(linked());

      expect(whole()).toContain(WORKS_UNTIL);
      const copyLink = button('Copy link');
      expect(copyLink).not.toBeNull();
      expect(copyLink!.closest('app-sticky-action-bar'), 'in the sticky footer').not.toBeNull();
      expect(button('Generate link')).toBeNull();
    });

    it('shows the "works until" day in the Provider\'s time zone, also just after midnight UTC', async () => {
      // 03:30 UTC on 12/16 is 21:30 on 12/15 in Chicago.
      await open(linked({ linkExpiresAt: '2026-12-16T03:30:00Z' }));

      expect(whole()).toContain(WORKS_UNTIL);
      expect(whole()).not.toContain('12/16/2026');
    });
  });

  describe('Paid in cash', () => {
    it.each([
      ['with no link', invoice()],
      ['with a link', linked()],
    ])(
      'a Pending Invoice %s shows Paid in cash inside the sheet, under Total',
      async (_, answer) => {
        await open(answer);

        const paid = button('Paid in cash');
        expect(paid, 'Paid in cash').not.toBeNull();
        expect(paid!.closest('app-document-sheet'), 'inside the sheet').not.toBeNull();
        expect(paid!.closest('app-sticky-action-bar'), 'not in the footer').toBeNull();
        expect(whole()).toMatch(/Total\s*\$282\.43\s*Paid in cash/);
      },
    );

    // Changed in 5.10-T2: the dialog and its outcomes are in invoice-page-answers.spec.ts.
    it('a tap opens the dialog "Paid in cash?" with no toast, and sends nothing', async () => {
      await open();

      await tap('Paid in cash');

      const dialog = root().querySelector('[role="alertdialog"]');
      expect(dialog && text(dialog)).toContain('Paid in cash?');
      expect(toastText()).toBe('');
      expect(generateLink).not.toHaveBeenCalled();
      expect(get).toHaveBeenCalledOnce();
    });
  });

  describe('Copy link', () => {
    it('writes the full link to the clipboard and shows "Link copied." with the check for 6 seconds, sending nothing', async () => {
      await open(linked());
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

      await tapWithFakeTimers('Copy link');

      expect(copy).toHaveBeenCalledExactlyOnceWith(LINK);
      expect(toastText()).toBe('Link copied.');
      expect(
        root().querySelector('app-toast-outlet .icon.icon-done'),
        'the green check',
      ).not.toBeNull();

      await vi.advanceTimersByTimeAsync(5_999);
      harness.detectChanges();
      expect(toastText()).toBe('Link copied.');

      await vi.advanceTimersByTimeAsync(1);
      harness.detectChanges();
      expect(toastText()).toBe('');

      // Nothing is sent to the Customer: no call besides the first read.
      expect(generateLink).not.toHaveBeenCalled();
      expect(get).toHaveBeenCalledOnce();
      expect(whole()).not.toContain(HINT);
    });

    it('when the clipboard is refused shows no toast, but the hint and the whole link in a focused read-only field under the sheet', async () => {
      copy.mockResolvedValue(false);
      await open(linked());

      expect(whole()).not.toContain(HINT);
      expect(root().querySelector('input, textarea'), 'no field before a failed copy').toBeNull();

      await tap('Copy link');

      expect(copy).toHaveBeenCalledExactlyOnceWith(LINK);
      expect(toastText()).toBe('');
      expect(whole()).toContain(HINT);
      const field = root().querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea');
      expect(field, 'the field with the link').not.toBeNull();
      expect(field!.value).toBe(LINK);
      expect(field!.readOnly).toBe(true);
      expect(document.activeElement, 'the focus on the field').toBe(field);
      expect(field!.selectionStart).toBe(0);
      expect(field!.selectionEnd).toBe(LINK.length);
      const sheet = root().querySelector('app-document-sheet')!;
      expect(
        sheet.compareDocumentPosition(field!) & Node.DOCUMENT_POSITION_FOLLOWING,
        'the field is under the sheet',
      ).toBeTruthy();
      expect(field!.closest('app-sticky-action-bar'), 'not in the footer').toBeNull();
      expect(button('Copy link')).not.toBeNull();
      expect(generateLink).not.toHaveBeenCalled();
    });
  });

  describe('other statuses', () => {
    // Changed in 5.10-T2: Rejected now has Revise (invoice-page-answers.spec.ts).
    it.each([
      [InvoiceStatus.Paid, 'Paid'],
      [InvoiceStatus.Canceled, 'Canceled'],
    ])('%s shows its chip, no footer button and no Paid in cash', async (status, word) => {
      await open(linked({ status }));

      expect(whole()).toContain('Invoice I-0001');
      expect(chip() && text(chip()!)).toBe(word);
      expectNoFooterButton();
      expect(button('Paid in cash')).toBeNull();
      expect(whole()).not.toContain('works until');
    });
  });

  describe('failures of Generate link', () => {
    it('with no signal shows the save-failure banner with Try again, which sends it again', async () => {
      generateLink.mockReturnValueOnce(throwError(offline));
      await open();

      await tap('Generate link');

      const banner = root().querySelector('app-banner');
      expect(banner, 'the banner').not.toBeNull();
      expect(text(banner!)).toContain(SAVE_ERROR);
      expect(controlsNamed(banner!, 'Try again')).toHaveLength(1);

      controlsNamed(banner!, 'Try again')[0].click();
      await settle();

      expect(generateLink).toHaveBeenCalledTimes(2);
      expect(whole()).not.toContain(SAVE_ERROR);
      expect(whole()).toContain(WORKS_UNTIL);
    });

    it('with a 500 shows the same banner', async () => {
      generateLink.mockReturnValueOnce(
        throwError(() => new SwaggerException('x', 500, '', {}, null)),
      );
      await open();

      await tap('Generate link');

      expect(whole()).toContain(SAVE_ERROR);
      expect(get).toHaveBeenCalledOnce();
    });

    it.each([
      [
        '400 invoice.not_pending',
        {
          type: 't',
          title: 'x',
          status: 400,
          code: ApiProblemDetailsCode.Validation_failed,
          errors: [{ field: 'id', code: ApiFieldErrorCode.Invoice_not_pending }],
        },
      ],
      [
        '409 resource.changed_elsewhere',
        {
          type: 't',
          title: 'x',
          status: 409,
          code: ApiProblemDetailsCode.Resource_changed_elsewhere,
        },
      ],
      [
        '404 resource.not_found',
        { type: 't', title: 'x', status: 404, code: ApiProblemDetailsCode.Resource_not_found },
      ],
    ])(
      'on %s reads the Invoice again and shows it as it is now, with no banner',
      async (_, problem) => {
        generateLink.mockReturnValue(throwError(() => problem));
        await open();
        get.mockReturnValue(of(invoice({ status: InvoiceStatus.Paid })));

        await tap('Generate link');

        expect(get).toHaveBeenCalledTimes(2);
        expect(chip() && text(chip()!)).toBe('Paid');
        expect(root().querySelector('app-banner')).toBeNull();
        expect(whole()).not.toContain(SAVE_ERROR);
        expectNoFooterButton();
      },
    );

    it('moves the focus to the save banner when Generate link fails with no signal', async () => {
      generateLink.mockReturnValue(throwError(offline));
      await open();

      await tap('Generate link');

      const banner = root().querySelector('app-banner');
      expect(banner, 'the banner').not.toBeNull();
      expect(banner === document.activeElement || banner!.contains(document.activeElement)).toBe(
        true,
      );
    });

    it('keeps Generate link inactive after a 409 until the Invoice is read again', async () => {
      generateLink.mockReturnValue(
        throwError(() => ({
          type: 't',
          title: 'x',
          status: 409,
          code: ApiProblemDetailsCode.Resource_changed_elsewhere,
        })),
      );
      await open();
      const reread = new Subject<InvoiceResponse>();
      get.mockReturnValue(reread);

      // Not `settle`: it would wait for the read that is held open.
      button('Generate link')!.click();
      for (let i = 0; i < 3; i++) {
        await Promise.resolve();
        harness.detectChanges();
      }

      expect(get).toHaveBeenCalledTimes(2);
      const generate = button('Generate link');
      expect(generate, 'Generate link while the Invoice is read again').not.toBeNull();
      expect(isInactive(generate!)).toBe(true);

      reread.next(invoice());
      reread.complete();
      await settle();

      expect(isInactive(button('Generate link')!)).toBe(false);
      expect(generateLink).toHaveBeenCalledOnce();
    });
  });
});
