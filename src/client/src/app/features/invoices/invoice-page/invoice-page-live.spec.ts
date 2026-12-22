import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  InvoiceResponse,
  InvoiceStatus,
  PaymentMethod,
  SwaggerException,
} from '../../../api/generated/api-client';
import { ClipboardService } from '../../../shared/clipboard/clipboard.service';
import {
  JOB_ID,
  OtherScreen,
  controlsNamed,
  savedInvoice,
  text,
} from '../../../shared/documents/documents.testing';
import { LIVE_GATHER_MS } from '../../../shared/realtime/live-refresh';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import {
  RealtimeStub,
  documentChanged,
  realtimeStub,
} from '../../../shared/realtime/realtime.testing';
import { InvoiceService } from '../invoice.service';
import { INVOICES_ROUTES } from '../invoices.routes';
import { InvoicesHost, headerBack } from '../invoices.testing';

/*
 * The live Invoice screen (Story 6.7, live updates T3; Design Note section 2 "Client", items 2 to 4 and 9, decisions
 * 9 and 10) at `/jobs/job-1/invoices/i-1`, with the real screen header. The server is stubbed at `InvoiceService`
 * (`get`, `generateLink`, `payInCash`), the shell's live updates at `RealtimeService` (a stand-in the spec drives).
 * Found by role, accessible name and visible text only.
 *
 * Red by design until the client build (live updates T3, step 4).
 */

const INVOICE_URL = `/jobs/${JOB_ID}/invoices/i-1`;
const UPDATED = 'This invoice was just updated.';
const GONE = 'This invoice no longer exists.';
const LOAD_ERROR = "Couldn't load. Check your signal and try again.";
const LINK = 'https://app.example.com/i/q7Lm2Xv9TzR4kWb8Nc1PdA';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

/** The Invoice i-1 at `version`, as `GET` answers it. */
function invoice(version: number, more: Partial<InvoiceResponse> = {}): InvoiceResponse {
  return { ...savedInvoice('i-1'), version, ...more };
}

function paidInCash(version: number): InvoiceResponse {
  return invoice(version, {
    status: InvoiceStatus.Paid,
    paidOn: '2026-12-21',
    paymentMethod: PaymentMethod.Cash,
  });
}

function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

function notFound(): unknown {
  return new SwaggerException('x', 404, '', {}, null);
}

describe('InvoicePage, live', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;
  let generateLink: ReturnType<typeof vi.fn<(id: string) => Observable<InvoiceResponse>>>;
  let payInCash: ReturnType<
    typeof vi.fn<(id: string, version: number) => Observable<InvoiceResponse>>
  >;
  let realtime: RealtimeStub;

  beforeEach(() => {
    vi.useFakeTimers();
    realtime = realtimeStub(true);
    get = vi.fn((id: string) =>
      of(id === 'i-1' ? invoice(2) : { ...savedInvoice(id), version: 2 }),
    );
    generateLink = vi.fn(() => of(invoice(2, { link: LINK })));
    payInCash = vi.fn(() => of(paidInCash(3)));
  });

  afterEach(() => vi.useRealTimers());

  async function open(withRealtime = true): Promise<void> {
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: InvoicesHost,
            children: [
              { path: 'jobs/:jobId/invoices', data: { tab: TAB }, children: INVOICES_ROUTES },
              { path: 'jobs/:id', title: 'Job', component: OtherScreen },
            ],
          },
        ]),
        { provide: InvoiceService, useValue: { get, generateLink, payInCash } },
        { provide: ClipboardService, useValue: { copy: vi.fn(() => Promise.resolve(true)) } },
        ...(withRealtime ? [{ provide: RealtimeService, useValue: realtime }] : []),
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(INVOICE_URL);
    await wait(0);
  }

  /** Lets `ms` pass, then the screen render what came. */
  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    harness.detectChanges();
  }

  /** The gathering time and a little more: the screen has acted on what it gathered. */
  function gathered(): Promise<void> {
    return wait(LIVE_GATHER_MS + 50);
  }

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  /** The screen's own words, without the header. */
  function screen(): string {
    const page = root().querySelector('app-invoice-page');
    return page ? text(page) : '';
  }

  /** The info banner "This invoice was just updated.", or `null`. */
  function updatedBanner(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('app-invoice-page app-banner')].find((banner) =>
        text(banner).includes(UPDATED),
      ) ?? null
    );
  }

  /** **Refresh** of the banner, or `null` while there is no banner. */
  function refreshButton(): HTMLElement | null {
    const banner = updatedBanner();
    return banner ? button('Refresh', banner) : null;
  }

  function button(name: string, scope: ParentNode = root()): HTMLElement | null {
    return controlsNamed(scope, name)[0] ?? null;
  }

  function dialog(): HTMLElement | null {
    return root().querySelector<HTMLElement>('[role="alertdialog"]');
  }

  function chip(): string {
    const found = root().querySelector<HTMLElement>('app-status-chip');
    return found ? text(found) : '';
  }

  async function tap(control: HTMLElement | null, name: string): Promise<void> {
    expect(control, name).toBeTruthy();
    control!.click();
    await wait(0);
  }

  function send(more: Parameters<typeof documentChanged>[0]): void {
    realtime.documentChanges$.next(
      documentChanged({ kind: 'invoice', documentId: 'i-1', jobId: JOB_ID, ...more }),
    );
  }

  describe('another device edits the Invoice', () => {
    it('shows the info banner with Refresh once the gathering time has passed, and reads nothing', async () => {
      await open();

      send({ change: 'Edited', version: 3 });
      await wait(LIVE_GATHER_MS - 50);
      expect(updatedBanner(), 'not before the gathering time').toBeNull();
      await wait(100);

      const banner = updatedBanner();
      expect(banner, 'the banner').not.toBeNull();
      expect(banner!.classList).toContain('banner-info');
      expect(text(banner!)).toBe(`${UPDATED} Refresh`);
      expect(get).toHaveBeenCalledOnce();
    });

    it('Refresh reads the Invoice once, shows it and the banner goes', async () => {
      await open();
      send({ change: 'Paid', version: 3 });
      await gathered();
      get.mockReturnValue(of(invoice(3, { status: InvoiceStatus.Paid, paidOn: '2026-12-21' })));

      await tap(refreshButton(), 'Refresh');
      await wait(0);

      expect(get).toHaveBeenCalledTimes(2);
      expect(updatedBanner()).toBeNull();
      expect(chip()).toBe('Paid');
    });

    it("a failed Refresh shows the screen's load error with Try again", async () => {
      await open();
      send({ change: 'Edited', version: 3 });
      await gathered();
      get.mockReturnValue(throwError(offline));

      await tap(refreshButton(), 'Refresh');
      await wait(0);

      expect(get).toHaveBeenCalledTimes(2);
      expect(screen()).toContain(LOAD_ERROR);
      expect(button('Try again')).not.toBeNull();
    });

    it('a Refresh that answers 404 shows "This invoice no longer exists."', async () => {
      await open();
      send({ change: 'Edited', version: 3 });
      await gathered();
      get.mockReturnValue(throwError(notFound));

      await tap(refreshButton(), 'Refresh');
      await wait(0);

      expect(screen()).toContain(GONE);
      expect(screen()).not.toContain(LOAD_ERROR);
    });
  });

  describe('an event the screen already shows', () => {
    it.each([2, 1])(
      'an Edited event at version %i (the shown one is 2) shows nothing',
      async (version) => {
        await open();

        send({ change: 'Edited', version });
        await gathered();

        expect(updatedBanner()).toBeNull();
        expect(get).toHaveBeenCalledOnce();
      },
    );

    it('a repeat of the same event gives one banner', async () => {
      await open();

      send({ change: 'Edited', version: 3 });
      send({ change: 'Edited', version: 3 });
      await gathered();

      expect(root().querySelectorAll('app-invoice-page app-banner')).toHaveLength(1);
      expect(updatedBanner()).not.toBeNull();
    });
  });

  describe('LinkGenerated (the version stays the same)', () => {
    it('shows the banner when the screen shows no link', async () => {
      await open();

      send({ change: 'LinkGenerated', version: 2 });
      await gathered();

      expect(updatedBanner()).not.toBeNull();
    });

    it('shows nothing when the screen already shows a working link', async () => {
      get.mockReturnValue(of(invoice(2, { link: LINK, linkExpiresAt: '2031-01-01T00:00:00Z' })));
      await open();

      send({ change: 'LinkGenerated', version: 2 });
      await gathered();

      expect(updatedBanner()).toBeNull();
    });
  });

  describe("the screen's own Generate link", () => {
    it('holds the events while it is on its way: its own LinkGenerated shows nothing, an edit made meanwhile shows the banner after the answer', async () => {
      await open();
      const answer = new Subject<InvoiceResponse>();
      generateLink.mockReturnValue(answer);
      button('Generate link')!.click();
      await wait(0);

      send({ change: 'LinkGenerated', version: 2 });
      send({ change: 'Edited', version: 3 });
      await gathered();
      expect(updatedBanner(), 'held while Generate link is on its way').toBeNull();

      answer.next(invoice(2, { link: LINK, linkExpiresAt: '2031-01-01T00:00:00Z' }));
      answer.complete();
      await gathered();

      expect(updatedBanner(), 'the edit made meanwhile').not.toBeNull();
      expect(get).toHaveBeenCalledOnce();
    });
  });

  describe("the screen's own Paid in cash", () => {
    it('with the banner up, Refresh shows busy while Paid in cash is on its way and reads nothing', async () => {
      await open();
      send({ change: 'Edited', version: 3 });
      await gathered();
      expect(updatedBanner()).not.toBeNull();
      const answer = new Subject<InvoiceResponse>();
      payInCash.mockReturnValue(answer);
      await tap(button('Paid in cash'), 'Paid in cash');
      await tap(button('Yes, paid', dialog()!), 'Yes, paid');

      const refresh = refreshButton()!;
      expect(refresh.hasAttribute('disabled')).toBe(true);
      expect(refresh.getAttribute('aria-busy')).toBe('true');
      refresh.click();
      await gathered();

      expect(get).toHaveBeenCalledOnce();
    });

    it('its event arrives before the answer: held, then the answer shows that version and there is no banner', async () => {
      await open();
      const answer = new Subject<InvoiceResponse>();
      payInCash.mockReturnValue(answer);
      await tap(button('Paid in cash'), 'Paid in cash');
      await tap(button('Yes, paid', dialog()!), 'Yes, paid');

      send({ change: 'PaidInCash', version: 3 });
      await gathered();
      answer.next(paidInCash(3));
      answer.complete();
      await gathered();

      expect(payInCash).toHaveBeenCalledWith('i-1', 2);
      expect(chip()).toBe('Paid');
      expect(updatedBanner()).toBeNull();
      expect(get).toHaveBeenCalledOnce();
    });

    it('an edit made meanwhile at a higher version shows the banner after the answer', async () => {
      await open();
      const answer = new Subject<InvoiceResponse>();
      payInCash.mockReturnValue(answer);
      await tap(button('Paid in cash'), 'Paid in cash');
      await tap(button('Yes, paid', dialog()!), 'Yes, paid');

      send({ change: 'PaidInCash', version: 3 });
      send({ change: 'Canceled', version: 4 });
      await gathered();
      expect(updatedBanner(), 'held while Paid in cash is on its way').toBeNull();
      answer.next(paidInCash(3));
      answer.complete();
      await gathered();

      expect(updatedBanner()).not.toBeNull();
    });
  });

  describe('the open "Paid in cash?" confirm', () => {
    it('stays open, and the banner shows with it', async () => {
      await open();
      await tap(button('Paid in cash'), 'Paid in cash');
      expect(dialog(), 'the confirm').not.toBeNull();

      send({ change: 'Edited', version: 3 });
      await gathered();

      expect(dialog(), 'the confirm stays').not.toBeNull();
      expect(updatedBanner(), 'the banner').not.toBeNull();
      expect(payInCash).not.toHaveBeenCalled();
    });
  });

  describe('Deleted', () => {
    it('shows "This invoice no longer exists." in place of the content, and the header keeps its back', async () => {
      await open();

      send({ change: 'Deleted', version: null });
      await gathered();

      const message = root().querySelector('app-invoice-page [role="alert"]');
      expect(message && text(message)).toBe(GONE);
      expect(root().querySelector('app-document-sheet')).toBeNull();
      expect(button('Generate link')).toBeNull();
      expect(button('Paid in cash')).toBeNull();
      expect(updatedBanner()).toBeNull();
      expect(headerBack(root(), 'Job')).not.toBeNull();
      expect(get).toHaveBeenCalledOnce();
    });
  });

  describe('a read that answers 404', () => {
    it('on opening shows "This invoice no longer exists.", not the load error', async () => {
      get.mockReturnValue(throwError(notFound));

      await open();

      expect(screen()).toContain(GONE);
      expect(screen()).not.toContain(LOAD_ERROR);
      expect(button('Try again')).toBeNull();
      expect(headerBack(root(), 'Job')).not.toBeNull();
    });
  });

  describe('after a (re)connect', () => {
    it('reads the Invoice once and shows the banner when its version is higher, keeping the shown one', async () => {
      await open();
      get.mockReturnValue(of(invoice(3, { status: InvoiceStatus.Paid, paidOn: '2026-12-21' })));

      realtime.catchUp$.next();
      await gathered();

      expect(get).toHaveBeenCalledTimes(2);
      expect(updatedBanner()).not.toBeNull();
      expect(chip()).toBe('Pending');
    });

    it('reads once and shows nothing when the version is the same', async () => {
      await open();

      realtime.catchUp$.next();
      await gathered();

      expect(get).toHaveBeenCalledTimes(2);
      expect(updatedBanner()).toBeNull();
    });

    it('shows the banner when the read has the same version with a link the screen does not show', async () => {
      await open();
      get.mockReturnValue(of(invoice(2, { link: LINK, linkExpiresAt: '2031-01-01T00:00:00Z' })));

      realtime.catchUp$.next();
      await gathered();

      expect(get).toHaveBeenCalledTimes(2);
      expect(updatedBanner()).not.toBeNull();
      expect(button('Generate link'), 'the shown Invoice stays').not.toBeNull();
    });

    it('a read that answers 404 shows "This invoice no longer exists."', async () => {
      await open();
      get.mockReturnValue(throwError(notFound));

      realtime.catchUp$.next();
      await gathered();

      expect(screen()).toContain(GONE);
    });

    it('a read that answers 404 once the screen shows its own answer instead changes nothing', async () => {
      await open();
      const read = new Subject<InvoiceResponse>();
      get.mockReturnValue(read);
      realtime.catchUp$.next();
      await gathered();
      expect(get).toHaveBeenCalledTimes(2);

      await tap(button('Generate link'), 'Generate link');
      expect(button('Copy link'), 'the own answer shows').not.toBeNull();
      read.error(notFound());
      await wait(0);

      expect(screen()).not.toContain(GONE);
      expect(button('Copy link')).not.toBeNull();
    });
  });

  describe('another Invoice opened in the same screen within the gathering time', () => {
    it.each([
      { change: 'Edited' as const, version: 9 },
      { change: 'Deleted' as const, version: null },
    ])(
      'a $change of the Invoice shown before shows nothing on the new one',
      async ({ change, version }) => {
        await open();

        send({ change, version });
        await harness.navigateByUrl(`/jobs/${JOB_ID}/invoices/i-2`);
        await gathered();

        expect(get).toHaveBeenLastCalledWith('i-2');
        expect(chip()).toBe('Pending');
        expect(updatedBanner()).toBeNull();
        expect(screen()).not.toContain(GONE);
      },
    );
  });

  describe('with no connection', () => {
    it('without the live updates the screen opens and Paid in cash works as before', async () => {
      await open(false);

      expect(chip()).toBe('Pending');

      await tap(button('Paid in cash'), 'Paid in cash');
      await tap(button('Yes, paid', dialog()!), 'Yes, paid');
      await wait(0);

      expect(payInCash).toHaveBeenCalledOnce();
      expect(chip()).toBe('Paid');
    });
  });
});
