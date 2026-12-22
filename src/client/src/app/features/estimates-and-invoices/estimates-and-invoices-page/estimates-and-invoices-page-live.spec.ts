import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  EstimateListResponse,
  InvoiceListItemResponse,
  InvoiceListResponse,
  InvoiceStatus,
  JobListResponse,
  SwaggerException,
  TabNewsResponse,
} from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { JobListService } from '../../../shared/jobs/job-list.service';
import { LIVE_GATHER_MS } from '../../../shared/realtime/live-refresh';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import {
  RealtimeStub,
  documentChanged,
  notificationCreated,
  realtimeStub,
} from '../../../shared/realtime/realtime.testing';
import { VISIT_NOW } from '../../../shared/time/visit-now';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { ToastOutlet } from '../../../shared/ui/toast/toast-outlet';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { OtherScreen, accessibleName, text } from '../../estimates/estimates.testing';
import { jobListItem } from '../../jobs/jobs.testing';
import { LIST_READ_TIMEOUT_MS } from '../document-kinds';
import { DocumentTab } from '../document-tabs/document-tabs';
import { ESTIMATES_AND_INVOICES_ROUTES } from '../estimates-and-invoices.routes';
import { ROWS, TODAY, estimateRow } from '../estimates-and-invoices.testing';
import { EstimatesListService } from '../estimates-list.service';
import { INVOICE_ROWS, invoiceRow } from '../invoices.testing';
import { InvoicesListService } from '../invoices-list.service';
import { TabNewsService } from '../tab-news.service';

/*
 * Estimates & Invoices with live updates T3 (Design Note live updates T3, decisions 1 and 3; the spec's matrix row "Open
 * list tab"): a `DocumentChanged` of the open tab's kind re-reads that tab quietly (no skeleton, the rows swapped, the
 * search and the cards kept), and counts as a read (`seen`, the dot goes); one of the other kind drops the other tab's
 * kept rows, with no request; a (re)connect re-reads the open tab quietly once; a failed quiet read leaves the rows.
 * The server is stubbed at the list services, and the shell's `RealtimeService` is a stand-in the specs drive.
 */

const LIST_URL = '/more/estimates-and-invoices';
const INVOICES_URL = `${LIST_URL}?tab=invoices`;

@Component({
  selector: 'app-live-list-host',
  imports: [RouterOutlet, ScreenHeader, ToastOutlet],
  providers: [AppHistoryService, ToastService],
  template: '<app-screen-header /><router-outlet /><app-toast-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ListHost {}

function offline(): Observable<never> {
  return throwError(() => new SwaggerException('x', 0, '', {}, null));
}

function invoicesAnswer(
  items: readonly InvoiceListItemResponse[] = INVOICE_ROWS,
): Observable<InvoiceListResponse> {
  return of({ items: [...items] });
}

/** The Invoices after an event: I-0003 paid, and a new I-0004 for a faucet. */
const INVOICES_AFTER: readonly InvoiceListItemResponse[] = [
  invoiceRow({
    id: 'i-4',
    number: 'I-0004',
    jobId: 'job-4',
    jobTitle: 'Bathroom faucet swap',
    customerName: 'Lee Ortiz',
  }),
  { ...INVOICE_ROWS[0], status: InvoiceStatus.Paid },
  ...INVOICE_ROWS.slice(1),
];

describe('EstimatesAndInvoicesPage live updates (T3)', () => {
  let harness: RouterTestingHarness;
  let realtime: RealtimeStub;
  let estimates: ReturnType<typeof vi.fn<() => Observable<EstimateListResponse>>>;
  let estimateAnswers: Observable<EstimateListResponse>[];
  let invoices: ReturnType<typeof vi.fn<() => Observable<InvoiceListResponse>>>;
  let invoiceAnswers: Observable<InvoiceListResponse>[];
  let jobAnswers: Observable<JobListResponse>[];
  let news: ReturnType<typeof vi.fn<() => Observable<TabNewsResponse>>>;
  let newsAnswer: Observable<TabNewsResponse>;
  let seen: ReturnType<typeof vi.fn<(tab: DocumentTab) => Observable<void>>>;

  beforeEach(() => {
    realtime = realtimeStub(true);
    estimateAnswers = [of({ items: [...ROWS] })];
    invoiceAnswers = [invoicesAnswer()];
    jobAnswers = [of({ today: TODAY, items: [jobListItem('Deck', { hasEstimate: true })] })];
    newsAnswer = of({ estimates: false, invoices: false });
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-05-17T12:00:00Z'));
  });

  afterEach(() => vi.useRealTimers());

  /** Each read answers with the next of its answers (the last one repeats). */
  function inTurn<T>(answers: () => Observable<T>[]): () => Observable<T> {
    let call = 0;
    return () => {
      const given = answers();
      return given[Math.min(call++, given.length - 1)];
    };
  }

  async function open(url = LIST_URL, live: Provider[] = liveProviders()): Promise<void> {
    estimates = vi.fn(inTurn(() => estimateAnswers));
    invoices = vi.fn(inTurn(() => invoiceAnswers));
    news = vi.fn(() => newsAnswer);
    seen = vi.fn(() => of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: ListHost,
            children: [
              {
                path: 'more',
                children: [
                  { path: '', title: 'More', component: OtherScreen },
                  {
                    path: 'estimates-and-invoices',
                    title: 'Estimates & Invoices',
                    children: ESTIMATES_AND_INVOICES_ROUTES,
                  },
                ],
              },
              { path: 'jobs/:jobId/estimates/:id', component: OtherScreen },
              { path: 'jobs/:jobId/invoices/:id', component: OtherScreen },
            ],
          },
        ]),
        { provide: EstimatesListService, useValue: { list: estimates } },
        { provide: InvoicesListService, useValue: { list: invoices } },
        { provide: JobListService, useValue: { list: vi.fn(inTurn(() => jobAnswers)) } },
        { provide: TabNewsService, useValue: { news, markSeen: seen } },
        { provide: VISIT_NOW, useValue: () => ({ date: TODAY, time: '10:00' }) },
        ...live,
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    await wait(0);
  }

  function liveProviders(): Provider[] {
    return [{ provide: RealtimeService, useValue: realtime }];
  }

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    harness.detectChanges();
  }

  /** The server says a document changed; the page gathers for 300 ms and acts then. */
  async function changed(more: Parameters<typeof documentChanged>[0] = {}): Promise<void> {
    realtime.documentChanges$.next(documentChanged(more));
    await wait(0);
  }

  function root(): HTMLElement {
    return harness.fixture.nativeElement as HTMLElement;
  }

  function page(): HTMLElement {
    return root().querySelector<HTMLElement>('app-estimates-and-invoices-page') ?? root();
  }

  function tabs(): HTMLButtonElement[] {
    return [...page().querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  }

  function tab(name: string): HTMLButtonElement {
    return tabs().find((candidate) => text(candidate) === name)!;
  }

  function dots(): string[] {
    return tabs()
      .filter((candidate) => candidate.querySelector('[aria-hidden="true"]') !== null)
      .map((candidate) => text(candidate));
  }

  function cards(): HTMLElement[] {
    return [...page().querySelectorAll<HTMLElement>('app-document-card')];
  }

  function numbers(): string[] {
    return cards().map((card) => /[EI]-\d{4}/.exec(text(card))?.[0] ?? '');
  }

  function cardOf(number: string): HTMLElement | undefined {
    return cards().find((card) => text(card).includes(number));
  }

  /** The page's one live region of the count. */
  function counter(): string {
    return text(page().querySelector('p[role="status"]')!);
  }

  function searchField(): HTMLInputElement | null {
    return page().querySelector<HTMLInputElement>('app-search-field input');
  }

  function quiet(): void {
    expect(page().querySelector('app-screen-state .skeleton'), 'no skeleton').toBeNull();
    expect(
      page().querySelector('app-screen-state[aria-busy="true"]'),
      'the list is not busy',
    ).toBeNull();
    expect(text(page())).not.toContain("Couldn't load.");
    expect(page().querySelector('app-banner'), 'no banner').toBeNull();
  }

  describe('an event of the open tab', () => {
    it('re-reads the Invoices tab quietly on an invoice event: the rows swapped, the search and the cards kept', async () => {
      const pending = new Subject<InvoiceListResponse>();
      invoiceAnswers = [invoicesAnswer(), pending];
      await open(`${INVOICES_URL}&q=faucet`);
      expect(numbers()).toEqual(['I-0003']);
      const card = cardOf('I-0003');

      await changed({ kind: 'invoice', change: 'Paid', version: 3 });
      expect(invoices, 'it gathers first').toHaveBeenCalledTimes(1);
      await wait(LIVE_GATHER_MS);
      expect(invoices).toHaveBeenCalledTimes(2);

      await wait(SKELETON_DELAY_MS);
      quiet();
      expect(numbers(), 'the rows stay while it reads').toEqual(['I-0003']);
      expect(counter()).toBe('1 invoice found');

      pending.next({ items: [...INVOICES_AFTER] });
      pending.complete();
      await wait(0);

      quiet();
      expect(numbers()).toEqual(['I-0004', 'I-0003']);
      expect(text(cardOf('I-0003')!)).toContain('Paid');
      expect(cardOf('I-0003'), 'the same card, so the scroll stays').toBe(card);
      expect(searchField()?.value).toBe('faucet');
      expect(TestBed.inject(Location).path()).toBe(`${INVOICES_URL}&q=faucet`);
      expect(counter()).toBe('2 invoices found');
    });

    it('re-reads the Estimates tab quietly on an estimate event', async () => {
      estimateAnswers = [
        of({ items: [...ROWS] }),
        of({ items: [estimateRow({ id: 'e-48', number: 'E-0048' }), ...ROWS] }),
      ];
      await open();

      await changed({ kind: 'estimate', change: 'Created', version: 1 });
      await wait(LIVE_GATHER_MS);

      quiet();
      expect(estimates).toHaveBeenCalledTimes(2);
      expect(numbers()).toContain('E-0048');
      expect(invoices).not.toHaveBeenCalled();
    });

    it('counts as a read: sends seen for the tab and takes its dot away', async () => {
      await open(INVOICES_URL);
      expect(seen.mock.calls).toEqual([['invoices']]);
      // The Customer paid: the notification gives the open tab its dot (T2), the document event follows.
      realtime.notifications$.next(
        notificationCreated({ notificationId: 'n-paid', tab: 'invoices' }),
      );
      await changed({ kind: 'invoice', change: 'Paid', version: 2 });
      expect(dots()).toEqual(['Invoices']);

      await wait(LIVE_GATHER_MS);

      expect(invoices).toHaveBeenCalledTimes(2);
      expect(seen.mock.calls).toEqual([['invoices'], ['invoices']]);
      expect(dots()).toEqual([]);
      expect(tabs().find((candidate) => accessibleName(candidate) === 'Invoices')).toBeTruthy();
    });

    it('two events within 300 ms make one read', async () => {
      await open(INVOICES_URL);

      await changed({ kind: 'invoice', documentId: 'i-1', change: 'Canceled', version: 2 });
      await wait(100);
      await changed({ kind: 'invoice', documentId: 'i-2', change: 'Canceled', version: 4 });
      await wait(LIVE_GATHER_MS);
      await wait(LIVE_GATHER_MS);

      expect(invoices).toHaveBeenCalledTimes(2);
    });

    it('a failed quiet read leaves the rows, with no error and the dot kept', async () => {
      invoiceAnswers = [invoicesAnswer(), offline()];
      await open(INVOICES_URL);
      realtime.notifications$.next(notificationCreated({ notificationId: 'n-x', tab: 'invoices' }));
      await changed({ kind: 'invoice', change: 'Rejected', version: 2 });

      await wait(LIVE_GATHER_MS);

      expect(invoices).toHaveBeenCalledTimes(2);
      quiet();
      expect(numbers()).toEqual(['I-0003', 'I-0002', 'I-0001']);
      expect(counter()).toBe('3 invoices');
      expect(seen.mock.calls).toEqual([['invoices']]);
      expect(dots()).toEqual(['Invoices']);
    });

    it('a quiet read with no answer before the time limit leaves the rows too', async () => {
      invoiceAnswers = [invoicesAnswer(), new Subject<InvoiceListResponse>()];
      await open(INVOICES_URL);
      await changed({ kind: 'invoice' });

      await wait(LIVE_GATHER_MS);
      await wait(LIST_READ_TIMEOUT_MS);

      quiet();
      expect(numbers()).toEqual(['I-0003', 'I-0002', 'I-0001']);
    });

    it('a quiet read that replaces the first read and fails ends in "Couldn\'t load." with Try again, as that read would', async () => {
      invoiceAnswers = [new Subject<InvoiceListResponse>(), offline(), invoicesAnswer()];
      await open(INVOICES_URL);
      expect(cards(), 'the first read is on its way').toEqual([]);

      await changed({ kind: 'invoice', change: 'Paid', version: 2 });
      await wait(LIVE_GATHER_MS);

      expect(invoices).toHaveBeenCalledTimes(2);
      expect(text(page())).toContain("Couldn't load.");
      const retry = [...page().querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => text(button) === 'Try again',
      );
      expect(retry, 'Try again').toBeTruthy();
      expect(seen).not.toHaveBeenCalled();

      retry!.click();
      await wait(0);

      expect(invoices).toHaveBeenCalledTimes(3);
      expect(numbers()).toEqual(['I-0003', 'I-0002', 'I-0001']);
      expect(seen.mock.calls).toEqual([['invoices']]);
    });

    it('never closes the open no-Job message: the rows are read behind it', async () => {
      estimateAnswers = [
        of({ items: [...ROWS] }),
        of({ items: [estimateRow({ id: 'e-48', number: 'E-0048' }), ...ROWS] }),
      ];
      await open();
      [...root().querySelectorAll<HTMLButtonElement>('app-sticky-action-bar button')]
        .find((button) => text(button) === 'Add estimate')!
        .click();
      await wait(0);
      const dialog = () => root().querySelector('[role="alertdialog"]');
      expect(dialog(), 'the no-Job message').not.toBeNull();

      await changed({ kind: 'estimate', change: 'Created', version: 1 });
      await wait(LIVE_GATHER_MS);

      expect(estimates).toHaveBeenCalledTimes(2);
      expect(numbers()).toContain('E-0048');
      expect(dialog(), 'still open').not.toBeNull();
    });
  });

  describe('while the app is hidden (the hub stays connected 30 s)', () => {
    afterEach(() => {
      delete (document as { visibilityState?: unknown }).visibilityState;
    });

    function setVisibility(state: DocumentVisibilityState): void {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }

    it('reads nothing and sends no seen, so the dot stays; visible again, one quiet read sends seen', async () => {
      await open(INVOICES_URL);
      expect(seen.mock.calls).toEqual([['invoices']]);
      setVisibility('hidden');
      realtime.notifications$.next(
        notificationCreated({ notificationId: 'n-hidden', tab: 'invoices' }),
      );
      await changed({ kind: 'invoice', change: 'Paid', version: 2 });

      await wait(LIVE_GATHER_MS * 3);

      expect(invoices, 'no read while hidden').toHaveBeenCalledTimes(1);
      expect(seen.mock.calls, 'no seen while hidden').toEqual([['invoices']]);
      expect(dots()).toEqual(['Invoices']);

      setVisibility('visible');
      await wait(0);
      await wait(SKELETON_DELAY_MS);

      quiet();
      expect(invoices).toHaveBeenCalledTimes(2);
      expect(seen.mock.calls).toEqual([['invoices'], ['invoices']]);
      expect(dots()).toEqual([]);
    });
  });

  describe('an event of the other tab', () => {
    it("drops the Estimates' kept rows on an estimate event while Invoices is open, with no request; a switch reads them", async () => {
      await open();
      tab('Invoices').click();
      await wait(0);
      expect(estimates).toHaveBeenCalledTimes(1);

      await changed({ kind: 'estimate', change: 'Approved', version: 2 });
      await wait(LIVE_GATHER_MS);

      expect(estimates, 'no request for the other tab').toHaveBeenCalledTimes(1);
      expect(invoices, 'no request for the open tab').toHaveBeenCalledTimes(1);

      tab('Estimates').click();
      await wait(0);

      expect(estimates, 'read fresh, not the kept rows').toHaveBeenCalledTimes(2);
    });

    it("drops the Invoices' kept rows on an invoice event while Estimates is open", async () => {
      await open(INVOICES_URL);
      tab('Estimates').click();
      await wait(0);

      await changed({ kind: 'invoice', change: 'PaidInCash', version: 2 });
      await wait(LIVE_GATHER_MS);
      expect(invoices).toHaveBeenCalledTimes(1);
      expect(estimates).toHaveBeenCalledTimes(1);

      tab('Invoices').click();
      await wait(0);

      expect(invoices).toHaveBeenCalledTimes(2);
    });
  });

  describe('a (re)connect', () => {
    it('re-reads the open tab quietly once, beside the news read', async () => {
      const pending = new Subject<InvoiceListResponse>();
      invoiceAnswers = [invoicesAnswer(), pending];
      await open(INVOICES_URL);

      realtime.catchUp$.next();
      await wait(LIVE_GATHER_MS);
      await wait(SKELETON_DELAY_MS);

      expect(news).toHaveBeenCalledTimes(2);
      expect(invoices).toHaveBeenCalledTimes(2);
      quiet();
      expect(numbers()).toEqual(['I-0003', 'I-0002', 'I-0001']);

      pending.next({ items: [...INVOICES_AFTER] });
      pending.complete();
      await wait(LIVE_GATHER_MS);

      expect(numbers()).toEqual(['I-0004', 'I-0003', 'I-0002', 'I-0001']);
      expect(invoices, 'once').toHaveBeenCalledTimes(2);
    });

    it("drops the other tab's kept rows, as events may have been missed", async () => {
      await open();
      tab('Invoices').click();
      await wait(0);

      realtime.catchUp$.next();
      await wait(LIVE_GATHER_MS);
      expect(estimates).toHaveBeenCalledTimes(1);

      tab('Estimates').click();
      await wait(0);

      expect(estimates).toHaveBeenCalledTimes(2);
    });
  });

  describe('no connection', () => {
    it('with no live updates service, the tabs read and switch as before', async () => {
      await open(INVOICES_URL, []);

      expect(numbers()).toEqual(['I-0003', 'I-0002', 'I-0001']);
      tab('Estimates').click();
      await wait(0);
      tab('Invoices').click();
      await wait(LIVE_GATHER_MS);

      expect(invoices).toHaveBeenCalledTimes(1);
      expect(estimates).toHaveBeenCalledTimes(1);
      expect(seen.mock.calls).toEqual([['invoices'], ['estimates']]);
    });

    it('with no events, nothing is read again', async () => {
      await open(INVOICES_URL);

      await wait(LIVE_GATHER_MS * 10);

      expect(invoices).toHaveBeenCalledTimes(1);
    });
  });
});
