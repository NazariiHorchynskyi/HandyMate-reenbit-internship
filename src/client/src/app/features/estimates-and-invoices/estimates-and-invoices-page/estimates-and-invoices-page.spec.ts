import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  EstimateListItemResponse,
  EstimateListResponse,
  InvoiceListResponse,
  JobListItemResponse,
  JobListResponse,
  JobStatus,
  SwaggerException,
  TabNewsResponse,
} from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import {
  RealtimeStub,
  notificationCreated,
  realtimeStub,
} from '../../../shared/realtime/realtime.testing';
import { VISIT_NOW } from '../../../shared/time/visit-now';
import { SKELETON_DELAY_MS } from '../../../shared/ui/screen-state/screen-state';
import { SEARCH_URL_DELAY_MS } from '../../../shared/url-search/url-search';
import { ToastOutlet } from '../../../shared/ui/toast/toast-outlet';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import {
  OtherScreen,
  accessibleName,
  headerBack,
  headerTitle,
  text,
} from '../../estimates/estimates.testing';
import { jobListItem } from '../../jobs/jobs.testing';
import { ESTIMATES_AND_INVOICES_ROUTES } from '../estimates-and-invoices.routes';
import { JobListService } from '../../../shared/jobs/job-list.service';
import { EstimatesListService } from '../estimates-list.service';
import { ROWS, TODAY, estimateRow } from '../estimates-and-invoices.testing';
import { LIST_FRESH_MS, LIST_READ_TIMEOUT_MS } from '../document-kinds';
import { InvoicesListService } from '../invoices-list.service';
import { DocumentTab } from '../document-tabs/document-tabs';
import { TabNewsService } from '../tab-news.service';
import { INVOICE_ROWS } from '../invoices.testing';

/*
 * The Estimates & Invoices screen (Design Note 4.13-T2, section 4.2; layouts `layouts/estimates-list/`) at
 * `/more/estimates-and-invoices`, with the real screen header and toast outlet. The server is stubbed at
 * `EstimatesListService.list` (and `JobListService.list` for Add estimate, Design Note 4.14-T1); "now" is fixed on the Provider's date (`VISIT_NOW`), and the phone's clock is set far
 * from it, so a page that used it would show other groups. Found by role, accessible name and visible text.
 */

const LIST_URL = '/more/estimates-and-invoices';
const NEW_ESTIMATE_URL = '/more/estimates-and-invoices/new-estimate';
const NEW_INVOICE_URL = '/more/estimates-and-invoices/new-invoice';
const JOBS_ERROR = "Couldn't load your jobs. Check your signal and try again.";
const NO_JOB = 'No jobs without an estimate or an invoice.';

/** A Job that takes a new Estimate, and three that don't (an Estimate, Canceled, Completed). */
const OPEN_JOB = jobListItem('Duct cleaning, upstairs unit', { id: 'j-open' });
const TAKEN_JOBS: readonly JobListItemResponse[] = [
  jobListItem('Deck board repair', { id: 'j-estimate', hasEstimate: true }),
  jobListItem('Gate latch fix', {
    id: 'j-canceled',
    status: JobStatus.Canceled,
    canceledOn: '2026-11-28',
  }),
  jobListItem('Ceiling fan install', {
    id: 'j-completed',
    status: JobStatus.Completed,
    paidOn: '2026-11-28',
  }),
];

/** A Job with an Invoice and no Estimate: it takes neither a new Estimate nor a new Invoice (5.6). */
const INVOICED_JOB = jobListItem('Porch light repair', { id: 'j-invoiced', hasInvoice: true });

/**
 * The guard of the new Estimate form's route (its code loading), of the new Invoice form's, and of the Estimate screen's
 * (a card's navigation).
 */
type Gate = () => boolean | Observable<boolean>;
let formGate: Gate;
let invoiceFormGate: Gate;
let cardGate: Gate;

function jobsAnswer(items: readonly JobListItemResponse[]): Observable<JobListResponse> {
  return of({ today: TODAY, items: [...items] });
}

function offline(): Observable<never> {
  return throwError(() => new SwaggerException('x', 0, '', {}, null));
}

/** The shell's parts the screen needs: the header, the routed screen and the toast outlet. */
@Component({
  selector: 'app-list-host',
  imports: [RouterOutlet, ScreenHeader, ToastOutlet],
  providers: [AppHistoryService, ToastService],
  template: '<app-screen-header /><router-outlet /><app-toast-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ListHost {}

function answer(
  items: readonly EstimateListItemResponse[] = ROWS,
): Observable<EstimateListResponse> {
  return of({ items: [...items] });
}

describe('EstimatesAndInvoicesPage', () => {
  let harness: RouterTestingHarness;
  let list: ReturnType<typeof vi.fn<() => Observable<EstimateListResponse>>>;
  let jobs: ReturnType<typeof vi.fn<() => Observable<JobListResponse>>>;
  /** What each read of the Jobs answers, in turn (the last one repeats). */
  let jobAnswers: Observable<JobListResponse>[];
  let invoices: ReturnType<typeof vi.fn<() => Observable<InvoiceListResponse>>>;
  /** What each read of the Invoices answers, in turn (the last one repeats). */
  let invoiceAnswers: Observable<InvoiceListResponse>[];
  /** The dots (6.7-T2): `GET …/news`, answered with `newsAnswer`, and `POST …/{tab}/seen`, answered with `seenAnswer`. */
  let news: ReturnType<typeof vi.fn<() => Observable<TabNewsResponse>>>;
  let seen: ReturnType<typeof vi.fn<(tab: DocumentTab) => Observable<void>>>;
  let newsAnswer: Observable<TabNewsResponse>;
  let seenAnswer: Observable<void>;
  /** The router state the page opens with, for a screen opened by a tap (`{ from: 'notifications' }`); none by default. */
  let openingState: Record<string, string> | undefined;
  /** The shell's live updates (Design Note live updates T2), as a stand-in the specs drive. */
  let realtime: RealtimeStub;

  beforeEach(() => {
    openingState = undefined;
    realtime = realtimeStub(true);
    newsAnswer = of({ estimates: false, invoices: false });
    seenAnswer = of(undefined);
    jobAnswers = [jobsAnswer([...TAKEN_JOBS, OPEN_JOB])];
    invoiceAnswers = [of({ items: [...INVOICE_ROWS] })];
    formGate = () => true;
    invoiceFormGate = () => true;
    cardGate = () => true;
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2031-05-17T12:00:00Z'));
  });

  afterEach(() => vi.useRealTimers());

  /** Opens `url`; each read answers with the next of `answers` (the last one repeats). */
  async function open(
    url = LIST_URL,
    ...answers: Observable<EstimateListResponse>[]
  ): Promise<void> {
    let call = 0;
    const given = answers.length ? answers : [answer()];
    list = vi.fn(() => given[Math.min(call++, given.length - 1)]);
    let jobCall = 0;
    jobs = vi.fn(() => jobAnswers[Math.min(jobCall++, jobAnswers.length - 1)]);
    let invoiceCall = 0;
    invoices = vi.fn(() => invoiceAnswers[Math.min(invoiceCall++, invoiceAnswers.length - 1)]);
    news = vi.fn(() => newsAnswer);
    seen = vi.fn(() => seenAnswer);
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: ListHost,
            children: [
              {
                path: NEW_ESTIMATE_URL.slice(1),
                title: 'New estimate',
                component: OtherScreen,
                canActivate: [() => formGate()],
              },
              {
                path: NEW_INVOICE_URL.slice(1),
                title: 'New invoice',
                component: OtherScreen,
                canActivate: [() => invoiceFormGate()],
              },
              {
                path: 'more',
                data: { tab: { label: 'More', icon: 'more', order: 5 } },
                children: [
                  { path: '', title: 'More', component: OtherScreen },
                  {
                    path: 'estimates-and-invoices',
                    title: 'Estimates & Invoices',
                    children: ESTIMATES_AND_INVOICES_ROUTES,
                  },
                ],
              },
              {
                path: 'jobs/:jobId/estimates/:id',
                title: 'Estimate',
                component: OtherScreen,
                canActivate: [() => cardGate()],
              },
              { path: 'jobs/:jobId/invoices/:id', title: 'Invoice', component: OtherScreen },
            ],
          },
        ]),
        { provide: EstimatesListService, useValue: { list } },
        { provide: InvoicesListService, useValue: { list: invoices } },
        { provide: JobListService, useValue: { list: jobs } },
        { provide: TabNewsService, useValue: { news, markSeen: seen } },
        { provide: RealtimeService, useValue: realtime },
        { provide: VISIT_NOW, useValue: () => ({ date: TODAY, time: '10:00' }) },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
    if (openingState === undefined) {
      await harness.navigateByUrl(url);
    } else {
      await TestBed.inject(Router).navigateByUrl(url, { state: openingState });
    }
    await wait(0);
  }

  async function wait(ms: number): Promise<void> {
    await vi.advanceTimersByTimeAsync(ms);
    harness.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    harness.detectChanges();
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

  function tab(name: string): HTMLButtonElement | undefined {
    return tabs().find((candidate) => text(candidate) === name);
  }

  function selectedTab(): string | undefined {
    const selected = tabs().find((candidate) => candidate.getAttribute('aria-selected') === 'true');
    return selected ? text(selected) : undefined;
  }

  /** The search field, found by its visible label. */
  function field(): HTMLInputElement | null {
    const label = [...page().querySelectorAll('label')].find((l) => text(l) === 'Search estimates');
    return label?.htmlFor ? page().querySelector<HTMLInputElement>(`#${label.htmlFor}`) : null;
  }

  async function type(value: string): Promise<void> {
    const input = field();
    expect(input, 'the search field').not.toBeNull();
    input!.value = value;
    input!.dispatchEvent(new Event('input'));
    await wait(0);
  }

  /** The counter line under the search. */
  function counter(): string | undefined {
    const status = [...page().querySelectorAll('[role="status"]')].find((element) =>
      /\bestimates?\b/.test(text(element)),
    );
    return status ? text(status) : undefined;
  }

  function cards(): HTMLElement[] {
    return [...page().querySelectorAll<HTMLElement>('app-document-card')];
  }

  /** The headings with the numbers of the cards under each, in order. */
  function groups(): [string, string[]][] {
    return [...page().querySelectorAll('section')].map((section) => [
      text(section.querySelector('h2')!),
      [...section.querySelectorAll('app-document-card')].map(
        (card) => /E-\d{4}/.exec(text(card))?.[0] ?? '',
      ),
    ]);
  }

  function addEstimate(): HTMLButtonElement | undefined {
    return [...root().querySelectorAll<HTMLButtonElement>('app-sticky-action-bar button')].find(
      (button) => text(button) === 'Add estimate',
    );
  }

  function toastText(): string {
    const outlet = root().querySelector('app-toast-outlet');
    return outlet ? text(outlet) : '';
  }

  /** The no-Job message, found by its name. */
  function noJobDialog(): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (dialog) => accessibleName(dialog) === NO_JOB,
      ) ?? null
    );
  }

  /** The banner of a failed read of the Jobs. */
  function jobsBanner(): HTMLElement | null {
    return (
      [...page().querySelectorAll<HTMLElement>('app-banner')].find((banner) =>
        text(banner).includes(JOBS_ERROR),
      ) ?? null
    );
  }

  function bannerTryAgain(): HTMLButtonElement | null {
    return (
      [...(jobsBanner()?.querySelectorAll<HTMLButtonElement>('button') ?? [])].find(
        (button) => text(button) === 'Try again',
      ) ?? null
    );
  }

  async function tapAddEstimate(): Promise<void> {
    expect(addEstimate(), 'Add estimate').toBeTruthy();
    addEstimate()!.click();
    await wait(0);
  }

  describe('opening', () => {
    // Changed in 6.7-T2 (Design Note 6.7-T2): a screen below a tab has no bell (EXPERIENCE.md "Header"), as layouts 6 and 7 show.
    it('shows ‹ More and the title "Estimates & Invoices", and no bell, as the other screens below More', async () => {
      await open();

      expect(TestBed.inject(Title).getTitle()).toBe('Estimates & Invoices');
      expect(headerTitle(root())).toBe('Estimates & Invoices');
      expect(
        root().querySelector('app-screen-header button[aria-label="Back to More"]'),
      ).not.toBeNull();
      expect(headerBack(root(), 'More'), 'the worded "‹ More"').not.toBeNull();
      expect(root().querySelector('app-screen-header .bar.stacked')).toBeNull();
      expect(root().querySelector('app-screen-header button.bell')).toBeNull();
      expect(root().querySelector('button[aria-label^="Notifications"]')).toBeNull();
    });

    it('‹ More returns to More', async () => {
      await open();

      const back = root().querySelector<HTMLButtonElement>(
        'app-screen-header button[aria-label="Back to More"]',
      );
      expect(back, '‹ More').not.toBeNull();
      back!.click();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe('/more');
    });

    it('has the tabs Estimates and Invoices, with Estimates selected, and reads the Estimates once', async () => {
      await open();

      expect(tabs().map((candidate) => text(candidate))).toEqual(['Estimates', 'Invoices']);
      expect(selectedTab()).toBe('Estimates');
      expect(list).toHaveBeenCalledOnce();
    });

    it('ties the tabs to one tab panel, labelled by the selected tab', async () => {
      await open();
      const panel = page().querySelector<HTMLElement>('[role="tabpanel"]');
      expect(panel, 'the tab panel').toBeTruthy();

      for (const candidate of tabs()) {
        expect(candidate.getAttribute('aria-controls')).toBe(panel!.id);
      }
      expect(panel!.getAttribute('aria-labelledby')).toBe(tab('Estimates')!.id);

      tab('Invoices')!.click();
      await wait(0);

      expect(page().querySelector('[role="tabpanel"]')!.getAttribute('aria-labelledby')).toBe(
        tab('Invoices')!.id,
      );
    });
  });

  // Replaced in 5.5-T2 (Design Note 5.5-T2, section 4.6; layouts `layouts/invoices-list/`): the Invoices list.
  describe('the Invoices tab', () => {
    const INVOICES_URL = `${LIST_URL}?tab=invoices`;

    function invoiceField(): HTMLInputElement | null {
      const label = [...page().querySelectorAll('label')].find(
        (l) => text(l) === 'Search invoices',
      );
      return label?.htmlFor ? page().querySelector<HTMLInputElement>(`#${label.htmlFor}`) : null;
    }

    async function typeInvoices(value: string): Promise<void> {
      const input = invoiceField();
      expect(input, 'the Invoices search field').not.toBeNull();
      input!.value = value;
      input!.dispatchEvent(new Event('input'));
      await wait(0);
    }

    /** The page's one live region of the count. */
    function statusRegion(): HTMLElement | null {
      return page().querySelector<HTMLElement>('.visually-hidden[role="status"]');
    }

    function invoiceCounter(): string | undefined {
      const status = [...page().querySelectorAll('[role="status"]')].find((element) =>
        /\binvoices?\b/.test(text(element)),
      );
      return status ? text(status) : undefined;
    }

    function invoiceGroups(): [string, string[]][] {
      return [...page().querySelectorAll('section')].map((section) => [
        text(section.querySelector('h2')!),
        [...section.querySelectorAll('app-document-card')].map(
          (card) => /I-\d{4}/.exec(text(card))?.[0] ?? '',
        ),
      ]);
    }

    function addInvoice(): HTMLButtonElement | undefined {
      return [...root().querySelectorAll<HTMLButtonElement>('app-sticky-action-bar button')].find(
        (button) => text(button) === 'Add invoice',
      );
    }

    async function tapAddInvoice(): Promise<void> {
      expect(addInvoice(), 'Add invoice').toBeTruthy();
      addInvoice()!.click();
      await wait(0);
    }

    it('shows the Invoices list when chosen: "3 invoices", the groups, the chips and Add invoice', async () => {
      await open();

      expect(tab('Invoices'), 'Invoices').toBeTruthy();
      tab('Invoices')!.click();
      await wait(0);

      expect(selectedTab()).toBe('Invoices');
      expect(TestBed.inject(Location).path()).toBe(INVOICES_URL);
      expect(invoices).toHaveBeenCalledOnce();
      expect(invoiceField(), 'the field with its label').not.toBeNull();
      expect(invoiceField()!.placeholder).toBe('Customer or job');
      expect(invoiceCounter()).toBe('3 invoices');
      expect(invoiceGroups()).toEqual([
        ['Today', ['I-0003']],
        ['Yesterday', ['I-0002']],
        ['Wed, Nov 25', ['I-0001']],
      ]);
      expect(
        cards().map((card) => text(card.querySelector('app-status-chip')!)),
        'the chips',
      ).toEqual(['Pending', 'Paid', 'Canceled']);
      expect(addInvoice(), 'Add invoice').toBeTruthy();
      expect(addEstimate()).toBeUndefined();
    });

    it('opened from ?tab=invoices reads only the Invoices', async () => {
      await open(INVOICES_URL);

      expect(invoices).toHaveBeenCalledOnce();
      expect(list).not.toHaveBeenCalled();
      expect(invoiceCounter()).toBe('3 invoices');
    });

    it('"duct" shows one card and "1 invoice found"; "gazebo" the no-match line; "I-0003" no card', async () => {
      await open(INVOICES_URL);

      await typeInvoices('duct');
      expect(invoiceGroups()).toEqual([['Wed, Nov 25', ['I-0001']]]);
      expect(invoiceCounter()).toBe('1 invoice found');

      await typeInvoices('gazebo');
      expect(invoiceCounter()).toBe('0 invoices found');
      expect(page().querySelector('app-no-match h2')?.textContent?.trim()).toBe(
        "No invoices found for 'gazebo'.",
      );
      expect(cards()).toEqual([]);

      await typeInvoices('I-0003');
      expect(invoiceCounter()).toBe('0 invoices found');
      expect(cards()).toEqual([]);
    });

    it('shows "0 invoices", "No invoices yet." and "Tap Add invoice to create one." when there are none', async () => {
      invoiceAnswers = [of({ items: [] })];
      await open(INVOICES_URL);

      expect(invoiceCounter()).toBe('0 invoices');
      expect(text(page())).toContain('No invoices yet.');
      expect(text(page())).toContain('Tap Add invoice to create one.');
      expect(page().querySelector('.empty-icon')).toBeNull();
      expect(cards()).toEqual([]);
    });

    it('shows "Couldn\'t load." with no counter, and Try again reads the Invoices again', async () => {
      invoiceAnswers = [offline(), of({ items: [...INVOICE_ROWS] })];
      await open(INVOICES_URL);

      expect(text(page())).toContain("Couldn't load.");
      expect(invoiceCounter()).toBeUndefined();
      expect(addInvoice(), 'Add invoice').toBeTruthy();

      const retry = [...page().querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => text(button) === 'Try again',
      );
      expect(retry, 'Try again').toBeTruthy();
      retry!.click();
      await wait(0);

      expect(invoices).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(3);
    });

    // Replaced in 5.6-T1 (Design Note 5.6-T1, data flow 1): Add invoice reads the Jobs, as Add estimate does.
    it('Add invoice reads the Jobs and opens the new Invoice form with "Invoices" back to this tab and its search', async () => {
      await open(INVOICES_URL);
      await typeInvoices('duct');
      jobAnswers = [jobsAnswer([...TAKEN_JOBS, INVOICED_JOB, OPEN_JOB])];

      await tapAddInvoice();

      expect(jobs).toHaveBeenCalledOnce();
      expect(TestBed.inject(Router).url).toBe(NEW_INVOICE_URL);
      expect(TestBed.inject(Location).getState()).toMatchObject({
        returnTarget: { label: 'Invoices', url: `${LIST_URL}?q=duct&tab=invoices` },
      });
      expect(toastText(), 'no "Coming soon"').toBe('');
    });

    it('Add invoice opens the form from every state of the tab that has a Job to choose (cards, loading, error, none)', async () => {
      const states: [string, Observable<InvoiceListResponse>][] = [
        ['cards', of({ items: [...INVOICE_ROWS] })],
        ['loading', new Subject<InvoiceListResponse>()],
        ['error', offline()],
        ['none', of({ items: [] })],
      ];
      for (const [name, answered] of states) {
        TestBed.resetTestingModule();
        invoiceAnswers = [answered];
        await open(INVOICES_URL);
        await wait(SKELETON_DELAY_MS);

        expect(addInvoice(), `Add invoice (${name})`).toBeTruthy();
        await tapAddInvoice();

        expect(TestBed.inject(Router).url, name).toBe(NEW_INVOICE_URL);
        expect(toastText(), name).toBe('');
      }
    });

    it('Add invoice reads the Jobs again on each tap', async () => {
      await open(INVOICES_URL);
      await tapAddInvoice();
      TestBed.inject(Location).back();
      await wait(0);
      await wait(0);
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);

      await tapAddInvoice();

      expect(jobs).toHaveBeenCalledTimes(2);
      expect(TestBed.inject(Router).url).toBe(NEW_INVOICE_URL);
    });

    it('Add invoice opens the form only for an Active Job with no Estimate and no Invoice: with only taken Jobs it shows the no-Job message and stays', async () => {
      jobAnswers = [jobsAnswer([...TAKEN_JOBS, INVOICED_JOB])];
      await open(INVOICES_URL);

      await tapAddInvoice();

      const dialog = noJobDialog();
      expect(dialog, 'the no-Job message').not.toBeNull();
      expect(text(dialog!)).toContain('Create a new job first.');
      expect(
        [...dialog!.querySelectorAll('button')].map((button) => accessibleName(button)),
      ).toEqual(['Close', 'OK']);
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
      expect(cards()).toHaveLength(3);
    });

    it('a Job with an Invoice alone is no Job to choose for an Invoice, and the message closes with OK and the list stays', async () => {
      jobAnswers = [jobsAnswer([INVOICED_JOB])];
      await open(INVOICES_URL);
      await tapAddInvoice();
      expect(noJobDialog(), 'the no-Job message').not.toBeNull();

      [...noJobDialog()!.querySelectorAll('button')].find((b) => text(b) === 'OK')!.click();
      await wait(0);

      expect(noJobDialog()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
      expect(cards()).toHaveLength(3);
    });

    it('a pending Add estimate check ignores Add invoice tapped on the Invoices tab, and opens no form when it answers there', async () => {
      const read = new Subject<JobListResponse>();
      jobAnswers = [read];
      await open();
      await tapAddEstimate();

      tab('Invoices')!.click();
      await wait(0);
      await tapAddInvoice();

      expect(jobs).toHaveBeenCalledOnce();

      read.next({ today: TODAY, items: [OPEN_JOB] });
      read.complete();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
      expect(TestBed.inject(Router).url).not.toBe(NEW_INVOICE_URL);
      expect(TestBed.inject(Router).url).not.toBe(NEW_ESTIMATE_URL);
      expect(noJobDialog()).toBeNull();
    });

    it('Add invoice ignores a second tap while the Jobs are read', async () => {
      jobAnswers = [new Subject<JobListResponse>()];
      await open(INVOICES_URL);

      await tapAddInvoice();
      expect(addInvoice()!.getAttribute('aria-busy')).toBe('true');
      await tapAddInvoice();

      expect(jobs).toHaveBeenCalledOnce();
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
    });

    it('Add invoice stays busy until the form has opened, and ignores a tap meanwhile', async () => {
      const gate = new Subject<boolean>();
      invoiceFormGate = () => gate;
      await open(INVOICES_URL);

      await tapAddInvoice();
      await tapAddInvoice();
      expect(jobs).toHaveBeenCalledOnce();

      gate.next(true);
      gate.complete();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe(NEW_INVOICE_URL);
    });

    it('when the read of the Jobs fails Add invoice shows the danger banner above the Invoices search, and Try again runs Add invoice again', async () => {
      jobAnswers = [offline(), jobsAnswer([OPEN_JOB])];
      await open(INVOICES_URL);

      await tapAddInvoice();

      const banner = jobsBanner();
      expect(banner, 'the banner').not.toBeNull();
      expect(text(banner!)).toContain(JOBS_ERROR);
      expect(
        banner!.compareDocumentPosition(invoiceField()!) & Node.DOCUMENT_POSITION_FOLLOWING,
        'the banner is above the search',
      ).toBeTruthy();
      expect(document.activeElement).toBe(banner);
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);

      bannerTryAgain()!.click();
      await wait(0);

      expect(jobs).toHaveBeenCalledTimes(2);
      expect(jobsBanner()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(NEW_INVOICE_URL);
    });

    it('when the Invoice form does not open Add invoice shows the banner, and Add invoice works again', async () => {
      invoiceFormGate = () => {
        throw new Error('The code of the form did not load.');
      };
      await open(INVOICES_URL);

      await tapAddInvoice();

      expect(jobsBanner(), 'the banner').not.toBeNull();
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
      expect(addInvoice()!.getAttribute('aria-busy')).toBeNull();
    });

    // `failedAdd` (Design Note 5.6-T1, decision E1): Try again repeats the Add that failed.
    it('Try again of a failed Add estimate, pressed on Invoices, only takes the banner away and opens no form', async () => {
      jobAnswers = [offline(), jobsAnswer([OPEN_JOB])];
      await open();
      await tapAddEstimate();
      tab('Invoices')!.click();
      await wait(0);

      bannerTryAgain()!.click();
      await wait(0);

      expect(jobsBanner()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
      expect(noJobDialog()).toBeNull();
    });

    it('Try again of a failed Add invoice, pressed on Estimates, only takes the banner away and opens no form', async () => {
      jobAnswers = [offline(), jobsAnswer([OPEN_JOB])];
      await open(INVOICES_URL);
      await tapAddInvoice();
      expect(jobsBanner(), 'the banner').not.toBeNull();
      tab('Estimates')!.click();
      await wait(0);
      expect(selectedTab()).toBe('Estimates');

      bannerTryAgain()!.click();
      await wait(0);

      expect(jobs).toHaveBeenCalledTimes(2);
      expect(jobsBanner()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
      expect(noJobDialog()).toBeNull();
    });

    it('Try again of a failed Add invoice, pressed on Invoices, shows the no-Job message when no Job takes an Invoice', async () => {
      jobAnswers = [offline(), jobsAnswer([INVOICED_JOB, ...TAKEN_JOBS])];
      await open(INVOICES_URL);
      await tapAddInvoice();

      bannerTryAgain()!.click();
      await wait(0);

      expect(jobsBanner()).toBeNull();
      expect(noJobDialog(), 'the no-Job message').not.toBeNull();
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
    });

    // Design Note 5.6-T1, data flow 1 (the tab guard): the four tab-switch tests of Add invoice.
    it('Add invoice tapped before a switch to Estimates opens no form and no message, and stays on Estimates', async () => {
      const read = new Subject<JobListResponse>();
      jobAnswers = [read];
      await open(INVOICES_URL);
      await tapAddInvoice();

      tab('Estimates')!.click();
      await wait(0);
      expect(selectedTab()).toBe('Estimates');

      read.next({ today: TODAY, items: [OPEN_JOB] });
      read.complete();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe(LIST_URL);
      expect(noJobDialog()).toBeNull();
      expect(selectedTab()).toBe('Estimates');
    });

    it('Add invoice with a switch to Estimates and back during the read opens nothing, not the form and not the no-Job message', async () => {
      const read = new Subject<JobListResponse>();
      jobAnswers = [read];
      await open(INVOICES_URL);
      await tapAddInvoice();

      tab('Estimates')!.click();
      await wait(0);
      tab('Invoices')!.click();
      await wait(0);
      read.next({ today: TODAY, items: [OPEN_JOB] });
      read.complete();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
      expect(noJobDialog()).toBeNull();

      // The same with no Job to choose: no message either.
      TestBed.resetTestingModule();
      const second = new Subject<JobListResponse>();
      jobAnswers = [second];
      await open(INVOICES_URL);
      await tapAddInvoice();
      tab('Estimates')!.click();
      await wait(0);
      tab('Invoices')!.click();
      await wait(0);
      second.next({ today: TODAY, items: [...TAKEN_JOBS] });
      second.complete();
      await wait(0);

      expect(noJobDialog()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
    });

    it('a read of the Jobs that fails after a switch from Invoices shows the banner on Estimates, above the search, focused', async () => {
      const read = new Subject<JobListResponse>();
      jobAnswers = [read];
      await open(INVOICES_URL);
      await tapAddInvoice();

      tab('Estimates')!.click();
      await wait(0);
      read.error(new SwaggerException('x', 0, '', {}, null));
      await wait(0);

      const banner = jobsBanner();
      expect(banner, 'the banner on Estimates').not.toBeNull();
      expect(
        banner!.compareDocumentPosition(field()!) & Node.DOCUMENT_POSITION_FOLLOWING,
        'the banner is above the search',
      ).toBeTruthy();
      expect(document.activeElement).toBe(banner);
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
    });

    it('Try again on Estimates that works takes the banner away after an Add invoice failed, and opens no Invoice form', async () => {
      jobAnswers = [offline(), jobsAnswer([OPEN_JOB])];
      await open(INVOICES_URL);
      await tapAddInvoice();
      tab('Estimates')!.click();
      await wait(0);
      expect(bannerTryAgain(), 'Try again on Estimates').not.toBeNull();

      bannerTryAgain()!.click();
      await wait(0);

      expect(jobsBanner()).toBeNull();
      expect(TestBed.inject(Router).url).not.toBe(NEW_INVOICE_URL);
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
      expect(cards()).toHaveLength(6);
    });

    it('Add estimate on Estimates after an Add invoice failed opens the Estimate form, as the banner remembers only the last failure', async () => {
      jobAnswers = [offline(), jobsAnswer([OPEN_JOB])];
      await open(INVOICES_URL);
      await tapAddInvoice();
      tab('Estimates')!.click();
      await wait(0);

      await tapAddEstimate();

      expect(jobsBanner()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(NEW_ESTIMATE_URL);
    });

    // Design Note 5.6-T1, risk 3: the rows kept for 60 s must not show after the form closes; the list is a new visit.
    it('the Invoices list reads again, not the kept rows, when the form opened by Add invoice closes', async () => {
      await open(INVOICES_URL);
      expect(invoices).toHaveBeenCalledOnce();
      expect(invoiceGroups()[0]).toEqual(['Today', ['I-0003']]);
      invoiceAnswers = [
        of({
          items: [{ ...INVOICE_ROWS[0], id: 'i-4', number: 'I-0004' }, ...INVOICE_ROWS],
        }),
      ];
      await tapAddInvoice();
      expect(TestBed.inject(Router).url).toBe(NEW_INVOICE_URL);

      TestBed.inject(Location).back();
      await wait(0);
      await wait(0);

      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
      expect(invoices).toHaveBeenCalledTimes(2);
      expect(invoiceGroups()[0]).toEqual(['Today', ['I-0004', 'I-0003']]);
    });

    it('a card opens the Invoice screen of its Job with "Invoices" back to this tab and its search', async () => {
      await open(`${INVOICES_URL}&q=duct`);

      expect(cards(), 'the card').toHaveLength(1);
      cards()[0].querySelector<HTMLAnchorElement>('a')!.click();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe('/jobs/job-1/invoices/i-1');
      expect(TestBed.inject(Location).getState()).toMatchObject({
        returnTarget: { label: 'Invoices', url: `${LIST_URL}?q=duct&tab=invoices` },
      });
    });

    it('brings the search back with ← Back from an Invoice, also when the card was tapped at once', async () => {
      await open(INVOICES_URL);
      await typeInvoices('duct');
      expect(TestBed.inject(Location).path()).toBe(INVOICES_URL);

      cards()[0].querySelector<HTMLAnchorElement>('a')!.click();
      await wait(0);
      expect(TestBed.inject(Router).url).toBe('/jobs/job-1/invoices/i-1');

      TestBed.inject(Location).back();
      await wait(0);
      await wait(0);

      // The pending text is merged into the entry's `?tab=invoices`, so `q` comes after `tab`.
      const back = TestBed.inject(Router).parseUrl(TestBed.inject(Location).path());
      expect(back.root.children['primary']?.toString()).toBe(LIST_URL.slice(1));
      expect(back.queryParams).toEqual({ q: 'duct', tab: 'invoices' });
      expect(invoiceField()?.value).toBe('duct');
      expect(cards()).toHaveLength(1);
    });

    // Changed in the 5.5-T2 review (finding A2): Add estimate stops when the tab changes while the Jobs are read.
    it('Add estimate tapped before a switch to Invoices opens no form and no message, and stays on Invoices', async () => {
      const read = new Subject<JobListResponse>();
      jobAnswers = [read];
      await open();
      await type('duct');
      await tapAddEstimate();

      tab('Invoices')!.click();
      await wait(0);
      expect(selectedTab()).toBe('Invoices');

      read.next({ today: TODAY, items: [OPEN_JOB] });
      read.complete();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe(`${LIST_URL}?q=duct&tab=invoices`);
      expect(noJobDialog()).toBeNull();
      expect(selectedTab()).toBe('Invoices');
    });

    // Added in the 5.5-T2 light review: any tab change stops Add estimate, also away and back.
    it('Add estimate with a switch to Invoices and back during the read opens no form', async () => {
      const read = new Subject<JobListResponse>();
      jobAnswers = [read];
      await open();
      await tapAddEstimate();

      tab('Invoices')!.click();
      await wait(0);
      tab('Estimates')!.click();
      await wait(0);
      read.next({ today: TODAY, items: [OPEN_JOB] });
      read.complete();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe(LIST_URL);
      expect(noJobDialog()).toBeNull();
      expect(selectedTab()).toBe('Estimates');
    });

    it('Add estimate with a switch to Invoices and back during the read shows no no-Job message', async () => {
      const read = new Subject<JobListResponse>();
      jobAnswers = [read];
      await open();
      await tapAddEstimate();

      tab('Invoices')!.click();
      await wait(0);
      tab('Estimates')!.click();
      await wait(0);
      read.next({ today: TODAY, items: [...TAKEN_JOBS] });
      read.complete();
      await wait(0);

      expect(noJobDialog()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
    });

    it('keeps the same banner element over a switch, so its alert is not raised again', async () => {
      jobAnswers = [offline()];
      await open();
      await tapAddEstimate();
      const banner = jobsBanner();
      expect(banner, 'the banner').not.toBeNull();

      tab('Invoices')!.click();
      await wait(0);

      expect(jobsBanner()).toBe(banner);
      expect(
        banner!.compareDocumentPosition(invoiceField()!) & Node.DOCUMENT_POSITION_FOLLOWING,
        'still above the search',
      ).toBeTruthy();
    });

    // Added in the 5.5-T2 light review: one live region of the count in the page.
    it("has one count status region that a switch keeps, with the kept rows' count after a quick switch back", async () => {
      await open(INVOICES_URL);
      const status = statusRegion();
      expect(status, 'the status region').not.toBeNull();
      expect(text(status!)).toBe('3 invoices');

      tab('Estimates')!.click();
      await wait(0);
      expect(statusRegion()).toBe(status);
      expect(text(status!)).toBe('6 estimates');

      tab('Invoices')!.click();
      await wait(0);
      expect(statusRegion()).toBe(status);
      expect(text(status!)).toBe('3 invoices');
      expect(invoices).toHaveBeenCalledOnce();
    });

    it('keeps the count status region empty while the list loads', async () => {
      invoiceAnswers = [new Subject<InvoiceListResponse>()];
      await open(INVOICES_URL);
      await wait(SKELETON_DELAY_MS);

      expect(statusRegion(), 'the status region').not.toBeNull();
      expect(text(statusRegion()!)).toBe('');
      expect(page().querySelectorAll('[role="status"]').length).toBeGreaterThanOrEqual(1);
      expect(
        page().querySelector('.counter[role="status"]'),
        'no live region in the list',
      ).toBeNull();
    });

    it('with no Job that takes an Estimate, a switch to Invoices during the read shows no message', async () => {
      const read = new Subject<JobListResponse>();
      jobAnswers = [read];
      await open();
      await tapAddEstimate();

      tab('Invoices')!.click();
      await wait(0);
      read.next({ today: TODAY, items: [...TAKEN_JOBS] });
      read.complete();
      await wait(0);

      expect(noJobDialog()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
    });

    it('a read of the Jobs that fails after a switch shows the banner on Invoices, above the search, focused', async () => {
      const read = new Subject<JobListResponse>();
      jobAnswers = [read];
      await open();
      await tapAddEstimate();

      tab('Invoices')!.click();
      await wait(0);
      read.error(new SwaggerException('x', 0, '', {}, null));
      await wait(0);

      const banner = jobsBanner();
      expect(banner, 'the banner on Invoices').not.toBeNull();
      expect(
        banner!.compareDocumentPosition(invoiceField()!) & Node.DOCUMENT_POSITION_FOLLOWING,
        'the banner is above the search',
      ).toBeTruthy();
      expect(document.activeElement).toBe(banner);
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
    });

    it('keeps the banner when the tab changes', async () => {
      jobAnswers = [offline()];
      await open();
      await tapAddEstimate();
      expect(jobsBanner(), 'the banner on Estimates').not.toBeNull();

      tab('Invoices')!.click();
      await wait(0);
      expect(jobsBanner(), 'the banner on Invoices').not.toBeNull();
      expect(invoiceField(), 'the Invoices list').not.toBeNull();

      tab('Estimates')!.click();
      await wait(0);
      expect(jobsBanner(), 'the banner on Estimates again').not.toBeNull();
    });

    it('Try again on Invoices that works takes the banner away and opens nothing', async () => {
      jobAnswers = [offline(), jobsAnswer([OPEN_JOB])];
      await open();
      await tapAddEstimate();
      tab('Invoices')!.click();
      await wait(0);
      expect(bannerTryAgain(), 'Try again on Invoices').not.toBeNull();

      bannerTryAgain()!.click();
      await wait(0);

      expect(jobs).toHaveBeenCalledTimes(2);
      expect(jobsBanner()).toBeNull();
      expect(noJobDialog()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(INVOICES_URL);
      expect(cards()).toHaveLength(3);
    });

    // Added in the 5.5-T2 review (finding A8): the Estimates read that answers after a switch changes nothing.
    it('a switch while the Estimates are read drops that read: the Invoices list stays as it is', async () => {
      const estimatesRead = new Subject<EstimateListResponse>();
      await open(LIST_URL, estimatesRead);

      tab('Invoices')!.click();
      await wait(0);
      expect(invoiceCounter()).toBe('3 invoices');

      estimatesRead.next({ items: [...ROWS] });
      await wait(0);

      expect(estimatesRead.observed).toBe(false);
      expect(invoiceCounter()).toBe('3 invoices');
      expect(invoiceGroups()).toEqual([
        ['Today', ['I-0003']],
        ['Yesterday', ['I-0002']],
        ['Wed, Nov 25', ['I-0001']],
      ]);

      // The dropped read kept nothing, so a switch back reads the Estimates again.
      tab('Estimates')!.click();
      await wait(0);
      expect(list).toHaveBeenCalledTimes(2);
    });

    // Changed in the 5.5-T2 review: within LIST_FRESH_MS a switch back shows the kept rows, with no second read.
    it('keeps "duct" from Estimates to Invoices and back, and each tab reads once when first shown', async () => {
      await open();
      await type('duct');

      tab('Invoices')!.click();
      await wait(0);

      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?q=duct&tab=invoices`);
      expect(invoiceField()?.value).toBe('duct');
      expect(invoiceCounter()).toBe('1 invoice found');
      expect(invoices).toHaveBeenCalledOnce();

      tab('Estimates')!.click();
      await wait(0);

      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?q=duct`);
      expect(field()?.value).toBe('duct');
      expect(counter()).toBe('1 estimate found');
      expect(list).toHaveBeenCalledOnce();
    });

    // Added in the 5.5-T2 review: the rows of a tab are kept on the page for LIST_FRESH_MS.
    it('within 60 s, Estimates → Invoices → Estimates reads the Estimates once and shows them at once', async () => {
      // A second read would never answer: cards on the way back can only be the kept rows.
      await open(LIST_URL, answer(), new Subject<EstimateListResponse>());
      tab('Invoices')!.click();
      await wait(0);

      tab('Estimates')!.click();
      await wait(0);

      expect(cards()).toHaveLength(6);
      expect(page().querySelector('app-screen-state .skeleton')).toBeNull();
      expect(list).toHaveBeenCalledOnce();
    });

    it('within 60 s, Invoices → Estimates → Invoices reads the Invoices once and shows them at once', async () => {
      invoiceAnswers = [of({ items: [...INVOICE_ROWS] }), new Subject<InvoiceListResponse>()];
      await open(INVOICES_URL);
      tab('Estimates')!.click();
      await wait(0);

      tab('Invoices')!.click();
      await wait(0);

      expect(cards()).toHaveLength(3);
      expect(page().querySelector('app-screen-state .skeleton')).toBeNull();
      expect(invoices).toHaveBeenCalledOnce();
    });

    it('after more than 60 s, a switch back reads again', async () => {
      await open();
      tab('Invoices')!.click();
      await wait(0);

      await wait(LIST_FRESH_MS + 1);
      tab('Estimates')!.click();
      await wait(0);

      expect(list).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(6);
    });

    // The boundary of `LIST_FRESH_MS`: rows 1 ms younger are still fresh, and rows exactly that old are read again.
    it('a switch back 1 ms before 60 s shows the kept rows with no read', async () => {
      await open();
      tab('Invoices')!.click();
      await wait(0);

      await wait(LIST_FRESH_MS - 1);
      tab('Estimates')!.click();
      await wait(0);

      expect(list).toHaveBeenCalledOnce();
      expect(cards()).toHaveLength(6);
    });

    it('a switch back at exactly 60 s reads again', async () => {
      await open();
      tab('Invoices')!.click();
      await wait(0);

      await wait(LIST_FRESH_MS);
      tab('Estimates')!.click();
      await wait(0);

      expect(list).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(6);
    });

    // Added in the 5.5-T2 light review: a clock set back never makes kept rows fresh.
    it('reads again on a switch back when the clock was set back', async () => {
      await open();
      tab('Invoices')!.click();
      await wait(0);

      vi.setSystemTime(Date.now() - 10 * 60_000);
      tab('Estimates')!.click();
      await wait(0);

      expect(list).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(6);
    });

    it('a new visit to the screen reads again', async () => {
      await open();
      expect(list).toHaveBeenCalledOnce();

      await harness.navigateByUrl('/more');
      await wait(0);
      await harness.navigateByUrl(LIST_URL);
      await wait(0);

      expect(list).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(6);
    });

    it('a failed read keeps nothing: Try again reads, and so does a switch back', async () => {
      invoiceAnswers = [offline(), offline(), of({ items: [...INVOICE_ROWS] })];
      await open(INVOICES_URL);
      expect(text(page())).toContain("Couldn't load.");

      tab('Estimates')!.click();
      await wait(0);
      tab('Invoices')!.click();
      await wait(0);
      expect(invoices).toHaveBeenCalledTimes(2);

      const retry = [...page().querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => text(button) === 'Try again',
      );
      expect(retry, 'Try again').toBeTruthy();
      retry!.click();
      await wait(0);

      expect(invoices).toHaveBeenCalledTimes(3);
      expect(cards()).toHaveLength(3);
    });

    // Added in the 5.5-T2 review: one read timeout for both tabs.
    it('an Estimates read that never answers shows "Couldn\'t load." after the timeout, and not before', async () => {
      await open(LIST_URL, new Subject<EstimateListResponse>());

      await wait(LIST_READ_TIMEOUT_MS - 1);
      expect(text(page())).not.toContain("Couldn't load.");

      await wait(1);
      expect(text(page())).toContain("Couldn't load.");
      expect(addEstimate(), 'Add estimate').toBeTruthy();
    });

    it('opens on Invoices from ?tab=invoices, and Estimates brings the list back', async () => {
      await open(`${LIST_URL}?tab=invoices`);

      expect(selectedTab()).toBe('Invoices');

      expect(tab('Estimates'), 'Estimates').toBeTruthy();
      tab('Estimates')!.click();
      await wait(0);

      expect(selectedTab()).toBe('Estimates');
      expect(TestBed.inject(Location).path()).toBe(LIST_URL);
      expect(cards()).toHaveLength(6);
    });
  });

  describe('the list', () => {
    it('groups the cards under "Today", "Yesterday" and "Wed, Nov 25", newest first', async () => {
      await open();

      expect(groups()).toEqual([
        ['Today', ['E-0047', 'E-0046']],
        ['Yesterday', ['E-0045']],
        ['Wed, Nov 25', ['E-0044', 'E-0043', 'E-0042']],
      ]);
    });

    it('shows the label "Search estimates", the hint "Customer or job" and the counter "6 estimates", with no total', async () => {
      await open();

      expect(field(), 'the field with its label').not.toBeNull();
      expect(field()!.placeholder).toBe('Customer or job');
      expect(counter()).toBe('6 estimates');
      expect(counter()).not.toContain('$');
    });

    it('says "1 estimate" for one Estimate', async () => {
      await open(LIST_URL, answer([estimateRow()]));

      expect(counter()).toBe('1 estimate');
    });
  });

  describe('the search', () => {
    it('"duct" shows one card and "1 estimate found"', async () => {
      await open();

      await type('duct');

      expect(groups()).toEqual([['Wed, Nov 25', ['E-0044']]]);
      expect(counter()).toBe('1 estimate found');
    });

    it('finds words of the title and the name in any order, and says "3 estimates found" for three', async () => {
      await open();

      await type('dana faucet');
      expect(groups()).toEqual([['Today', ['E-0047']]]);
      expect(counter()).toBe('1 estimate found');

      // "Gutter cleaning…", "Duct cleaning" and "Water heater flush".
      await type('ea');
      expect(groups()).toEqual([
        ['Yesterday', ['E-0045']],
        ['Wed, Nov 25', ['E-0044', 'E-0042']],
      ]);
      expect(counter()).toBe('3 estimates found');
    });

    it('"gazebo" shows "0 estimates found" and "No estimates found for \'gazebo\'." with no icon and no hint', async () => {
      await open();

      await type('gazebo');

      expect(counter()).toBe('0 estimates found');
      expect(page().querySelector('app-no-match h2')?.textContent?.trim()).toBe(
        "No estimates found for 'gazebo'.",
      );
      expect(page().querySelector('app-no-match p')).toBeNull();
      expect(page().querySelector('.empty-title'), 'no empty-state title').toBeNull();
      expect(text(page())).not.toContain('Check the spelling');
      expect(page().querySelector('.empty-icon')).toBeNull();
      expect(cards()).toEqual([]);
    });

    it('keeps "No estimates yet." for a search when there is no Estimate at all', async () => {
      await open(LIST_URL, answer([]));

      await type('gazebo');

      expect(page().querySelector('.empty-title')?.textContent?.trim()).toBe('No estimates yet.');
      expect(page().querySelector('app-no-match')).toBeNull();
    });

    it('does not search the number', async () => {
      await open();

      await type('E-0047');

      expect(counter()).toBe('0 estimates found');
    });

    it('clearing the field shows all the cards again', async () => {
      await open();
      await type('duct');
      expect(cards()).toHaveLength(1);

      await type('');

      expect(cards()).toHaveLength(6);
      expect(counter()).toBe('6 estimates');
    });

    it('shows ✕ "Clear search" only while there is text; it empties the field and puts the focus back in it', async () => {
      await open();
      const clear = (): HTMLButtonElement | null =>
        page().querySelector<HTMLButtonElement>('button[aria-label="Clear search"]');
      expect(clear()).toBeNull();

      await type('duct');
      expect(clear(), 'Clear search').toBeTruthy();
      clear()!.click();
      await wait(0);

      expect(field()!.value).toBe('');
      expect(document.activeElement).toBe(field());
      expect(cards()).toHaveLength(6);
      expect(clear()).toBeNull();
    });

    it('keeps the search in the URL as ?q=', async () => {
      await open(`${LIST_URL}?q=duct`);

      expect(field()?.value).toBe('duct');
      expect(cards()).toHaveLength(1);
    });

    // Added in the 4.13-T2 build review: the search survives a tab change (`selectTab` takes the pending text).
    it('keeps the search across Invoices and back, in the URL and in the field', async () => {
      await open();
      await type('duct');

      tab('Invoices')!.click();
      await wait(0);
      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?q=duct&tab=invoices`);

      tab('Estimates')!.click();
      await wait(0);

      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?q=duct`);
      expect(field()?.value).toBe('duct');
      expect(cards()).toHaveLength(1);
    });

    // Added in the 4.13-T2 build review: a card tapped before the URL follows the typing writes the search first.
    it('brings the search back with ← Back from an Estimate, also when the card was tapped at once', async () => {
      await open();
      await type('faucet');
      expect(TestBed.inject(Location).path()).toBe(LIST_URL);

      cards()[0].querySelector<HTMLAnchorElement>('a')!.click();
      await wait(0);
      expect(TestBed.inject(Router).url).toBe('/jobs/job-47/estimates/e-47');

      TestBed.inject(Location).back();
      await wait(0);
      await wait(0);

      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?q=faucet`);
      expect(field()?.value).toBe('faucet');
      expect(cards()).toHaveLength(1);
    });
  });

  describe('no Estimates', () => {
    it('shows "0 estimates", "No estimates yet." and "Tap Add estimate to create one."', async () => {
      await open(LIST_URL, answer([]));

      expect(counter()).toBe('0 estimates');
      expect(text(page())).toContain('No estimates yet.');
      expect(text(page())).toContain('Tap Add estimate to create one.');
      expect(page().querySelector('.empty-icon')).toBeNull();
      expect(cards()).toEqual([]);
    });
  });

  describe('a tap on a card', () => {
    it('opens the Estimate screen of its Job with "Estimates" back to the list and its search', async () => {
      await open();
      await type('faucet');

      expect(cards(), 'the card').toHaveLength(1);
      cards()[0].querySelector<HTMLAnchorElement>('a')!.click();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe('/jobs/job-47/estimates/e-47');
      expect(TestBed.inject(Location).getState()).toMatchObject({
        returnTarget: { label: 'Estimates', url: `${LIST_URL}?q=faucet` },
      });
    });
  });

  describe('Add estimate', () => {
    it('is pinned at the bottom with cards, with no match and with no Estimates', async () => {
      await open();
      expect(addEstimate(), 'with cards').toBeTruthy();

      await type('gazebo');
      expect(addEstimate(), 'no match').toBeTruthy();

      TestBed.resetTestingModule();
      await open(LIST_URL, answer([]));
      expect(addEstimate(), 'no Estimates').toBeTruthy();
    });

    it('is there while loading and after a failed read', async () => {
      await open(LIST_URL, new Subject<EstimateListResponse>());
      await wait(SKELETON_DELAY_MS);
      expect(addEstimate(), 'loading').toBeTruthy();

      TestBed.resetTestingModule();
      await open(
        LIST_URL,
        throwError(() => new SwaggerException('x', 0, '', {}, null)),
      );
      expect(addEstimate(), 'error').toBeTruthy();
    });

    // Design Note 4.14-T1, data flow 1: Add estimate reads the Jobs and opens the form when one takes an Estimate.
    it('reads the Jobs and opens the new Estimate form with "Estimates" back to the list and its search', async () => {
      await open();
      await type('duct');

      await tapAddEstimate();

      expect(jobs).toHaveBeenCalledOnce();
      expect(TestBed.inject(Router).url).toBe(NEW_ESTIMATE_URL);
      expect(TestBed.inject(Location).getState()).toMatchObject({
        returnTarget: { label: 'Estimates', url: `${LIST_URL}?q=duct` },
      });
      expect(toastText()).toBe('');
    });

    it('reads the Jobs again on each tap', async () => {
      await open();
      await tapAddEstimate();
      TestBed.inject(Location).back();
      await wait(0);
      await wait(0);
      expect(TestBed.inject(Router).url).toBe(LIST_URL);

      await tapAddEstimate();

      expect(jobs).toHaveBeenCalledTimes(2);
      expect(TestBed.inject(Router).url).toBe(NEW_ESTIMATE_URL);
    });

    it('ignores a second tap while the Jobs are read', async () => {
      jobAnswers = [new Subject<JobListResponse>()];
      await open();

      await tapAddEstimate();
      await tapAddEstimate();

      expect(jobs).toHaveBeenCalledOnce();
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
    });

    it('with no Job that takes an Estimate shows "No jobs without an estimate or an invoice." with OK and ✕, and stays on the list', async () => {
      jobAnswers = [jobsAnswer(TAKEN_JOBS)];
      await open();
      await type('duct');

      await tapAddEstimate();

      const dialog = noJobDialog();
      expect(dialog, 'the no-Job message').not.toBeNull();
      expect(text(dialog!)).toContain('Create a new job first.');
      expect(
        [...dialog!.querySelectorAll('button')].map((button) => accessibleName(button)),
      ).toEqual(['Close', 'OK']);
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
      expect(cards()).toHaveLength(1);
    });

    // Design Note 5.6-T1, data flow 9: the Jobs list has `hasInvoice` now, so a Job with an Invoice is no Job for an Estimate.
    it('a Job with an Invoice and no Estimate is no Job to choose for an Estimate: with only such Jobs it shows the no-Job message', async () => {
      jobAnswers = [jobsAnswer([INVOICED_JOB, ...TAKEN_JOBS])];
      await open();

      await tapAddEstimate();

      expect(noJobDialog(), 'the no-Job message').not.toBeNull();
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
    });

    it('opens the Estimate form when one Job takes an Estimate besides a Job with an Invoice', async () => {
      jobAnswers = [jobsAnswer([INVOICED_JOB, OPEN_JOB])];
      await open();

      await tapAddEstimate();

      expect(noJobDialog()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(NEW_ESTIMATE_URL);
    });

    it('shows the same message when there are no Jobs at all', async () => {
      jobAnswers = [jobsAnswer([])];
      await open();

      await tapAddEstimate();

      expect(noJobDialog(), 'the no-Job message').not.toBeNull();
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
    });

    it('OK, ✕, Esc and the scrim each close the message, and the list stays as it was', async () => {
      jobAnswers = [jobsAnswer(TAKEN_JOBS)];
      await open();
      const closers: [string, (dialog: HTMLElement) => void][] = [
        [
          'OK',
          (dialog) => [...dialog.querySelectorAll('button')].find((b) => text(b) === 'OK')!.click(),
        ],
        [
          '✕',
          (dialog) =>
            dialog.querySelector<HTMLButtonElement>('button[aria-label="Close"]')!.click(),
        ],
        [
          'Esc',
          (dialog) =>
            dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
        ],
        [
          'the scrim',
          () => root().querySelector<HTMLElement>('app-confirm-dialog .scrim')!.click(),
        ],
      ];

      for (const [name, close] of closers) {
        await tapAddEstimate();
        const dialog = noJobDialog();
        expect(dialog, `the message before ${name}`).not.toBeNull();
        close(dialog!);
        await wait(0);

        expect(noJobDialog(), `closed by ${name}`).toBeNull();
        expect(TestBed.inject(Router).url).toBe(LIST_URL);
        expect(cards()).toHaveLength(6);
      }
      expect(jobs).toHaveBeenCalledTimes(4);
    });

    // 4.14-T1 review: the message has a history entry, as every other dialog.
    it("the phone's Back closes the message, and the list stays as it was", async () => {
      jobAnswers = [jobsAnswer(TAKEN_JOBS)];
      await open();
      await tapAddEstimate();
      expect(noJobDialog(), 'the message').not.toBeNull();

      TestBed.inject(Location).back();
      await wait(0);
      await wait(0);

      expect(noJobDialog()).toBeNull();
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
      expect(cards()).toHaveLength(6);
    });

    // 4.14-T1 review: busy until the navigation has settled, so a tap while the form's code loads starts nothing.
    it('stays busy until the form has opened, and ignores a tap meanwhile', async () => {
      const gate = new Subject<boolean>();
      formGate = () => gate;
      await open();

      await tapAddEstimate();
      expect(addEstimate()!.getAttribute('aria-busy')).toBe('true');
      await tapAddEstimate();
      expect(jobs).toHaveBeenCalledOnce();

      gate.next(true);
      gate.complete();
      await wait(0);

      expect(TestBed.inject(Router).url).toBe(NEW_ESTIMATE_URL);
    });

    // 4.14-T1 review: a navigation that fails (the form's code did not load) is no silent rejection.
    it('when the form does not open shows the banner, and Add estimate works again', async () => {
      formGate = () => {
        throw new Error('The code of the form did not load.');
      };
      await open();

      await tapAddEstimate();

      expect(jobsBanner(), 'the banner').not.toBeNull();
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
      expect(addEstimate()!.getAttribute('aria-busy')).toBeNull();
    });

    // 4.14-T1 review: the navigation the Provider started last wins.
    it('a card tapped while the Jobs are read opens its Estimate, with no form and no message', async () => {
      const read = new Subject<JobListResponse>();
      jobAnswers = [read];
      const gate = new Subject<boolean>();
      cardGate = () => gate;
      await open();
      await tapAddEstimate();

      cards()[0].querySelector<HTMLAnchorElement>('a')!.click();
      await wait(0);
      read.next({ today: TODAY, items: [OPEN_JOB] });
      read.complete();
      await wait(0);
      gate.next(true);
      gate.complete();
      await wait(0);

      expect(TestBed.inject(Router).url).toMatch(/^\/jobs\/[^/]+\/estimates\/[^/]+$/);
      expect(noJobDialog()).toBeNull();
    });

    it('when the read fails shows the danger banner above the search, focused, and stays on the list', async () => {
      jobAnswers = [offline()];
      await open();

      await tapAddEstimate();

      const banner = jobsBanner();
      expect(banner, 'the banner').not.toBeNull();
      expect(text(banner!)).toContain(JOBS_ERROR);
      expect(bannerTryAgain(), 'Try again').not.toBeNull();
      expect(
        banner!.compareDocumentPosition(field()!) & Node.DOCUMENT_POSITION_FOLLOWING,
        'the banner is above the search',
      ).toBeTruthy();
      expect(document.activeElement).toBe(banner);
      expect(TestBed.inject(Router).url).toBe(LIST_URL);
      expect(noJobDialog()).toBeNull();
      expect(cards()).toHaveLength(6);
    });

    it('Try again runs Add estimate again: the banner goes and the form opens', async () => {
      jobAnswers = [offline(), jobsAnswer([OPEN_JOB])];
      await open();
      await tapAddEstimate();
      expect(bannerTryAgain(), 'Try again').not.toBeNull();

      bannerTryAgain()!.click();
      await wait(0);

      expect(jobs).toHaveBeenCalledTimes(2);
      expect(TestBed.inject(Router).url).toBe(NEW_ESTIMATE_URL);
    });

    it('Try again is busy while the Jobs are read, and a read that works takes the banner away', async () => {
      const second = new Subject<JobListResponse>();
      jobAnswers = [offline(), second];
      await open();
      await tapAddEstimate();

      bannerTryAgain()!.click();
      await wait(0);
      expect(bannerTryAgain()!.getAttribute('aria-busy')).toBe('true');

      second.next({ today: TODAY, items: [...TAKEN_JOBS] });
      second.complete();
      await wait(0);

      expect(jobsBanner()).toBeNull();
      expect(noJobDialog(), 'the no-Job message').not.toBeNull();
    });

    it('shows the banner again after a second failure', async () => {
      jobAnswers = [offline()];
      await open();
      await tapAddEstimate();

      await tapAddEstimate();

      expect(jobs).toHaveBeenCalledTimes(2);
      expect(page().querySelectorAll('app-banner')).toHaveLength(1);
      expect(document.activeElement).toBe(jobsBanner());
    });
  });

  // Design Note 6.7-T2, section 2, steps 9 to 12 (layouts `tabs_with_dots_360.png`, `estimates_and_invoices_from_notifications_360.png`).
  describe('the dots on the tabs and the back from Notifications (6.7-T2)', () => {
    /** The tab by its accessible name: "Invoices, new" with a dot, "Invoices" without. */
    function tabNamed(name: string): HTMLButtonElement | undefined {
      return tabs().find((candidate) => accessibleName(candidate) === name);
    }

    function dots(): string[] {
      return tabs()
        .filter((candidate) => candidate.querySelector('[aria-hidden="true"]') !== null)
        .map((candidate) => text(candidate));
    }

    it('reads GET …/news once when the page opens, and not again for a switch, a search or a new list read', async () => {
      await open();
      expect(news).toHaveBeenCalledTimes(1);

      tab('Invoices')!.click();
      await wait(0);
      tab('Estimates')!.click();
      await wait(0);
      await wait(LIST_FRESH_MS + 1000);
      tab('Invoices')!.click();
      await wait(0);

      expect(news).toHaveBeenCalledTimes(1);
    });

    it('shows a dot on the tab with news only: Invoices, while Estimates is open', async () => {
      newsAnswer = of({ estimates: false, invoices: true });
      await open();

      expect(dots()).toEqual(['Invoices']);
      expect(tabNamed('Invoices, new'), 'named with "new"').toBeTruthy();
      expect(tabNamed('Estimates'), 'no "new"').toBeTruthy();
      expect(tabNamed('Invoices')).toBeUndefined();
    });

    it('shows the dot of Estimates while Invoices is open', async () => {
      newsAnswer = of({ estimates: true, invoices: false });
      await open(`${LIST_URL}?tab=invoices`);

      expect(dots()).toEqual(['Estimates']);
      expect(tabNamed('Estimates, new')).toBeTruthy();
    });

    it('sends POST …/estimates/seen for the tab it opens on, and none for the other', async () => {
      newsAnswer = of({ estimates: false, invoices: true });
      await open();

      expect(seen.mock.calls).toEqual([['estimates']]);
    });

    it('sends POST …/invoices/seen for an Invoices tab it opens on', async () => {
      await open(`${LIST_URL}?tab=invoices`);

      expect(seen.mock.calls).toEqual([['invoices']]);
    });

    it('a switch to Invoices sends its seen call once its list has loaded, and the dot goes without waiting for the answer', async () => {
      newsAnswer = of({ estimates: false, invoices: true });
      await open();
      const answer = new Subject<void>();
      seenAnswer = answer;

      tab('Invoices')!.click();
      await wait(0);

      expect(seen.mock.calls).toEqual([['estimates'], ['invoices']]);
      expect(dots()).toEqual([]);
      expect(tabNamed('Invoices'), 'named with no "new"').toBeTruthy();
    });

    it('sends a seen call for each read of a tab, and none for the kept rows of a switch back within 60 s', async () => {
      newsAnswer = of({ estimates: true, invoices: true });
      await open();
      expect(dots()).toEqual(['Invoices']);

      tab('Invoices')!.click();
      await wait(0);
      expect(dots()).toEqual([]);
      tab('Estimates')!.click();
      await wait(0);
      tab('Invoices')!.click();
      await wait(0);

      expect(seen.mock.calls).toEqual([['estimates'], ['invoices']]);
      expect(dots()).toEqual([]);
    });

    // Added in the 6.7-T2 PR review: an answer that came after the kept rows were read is not in them.
    it('sends the seen call again when a switch back after 60 s reads the list again', async () => {
      await open();
      tab('Invoices')!.click();
      await wait(0);
      expect(seen.mock.calls).toEqual([['estimates'], ['invoices']]);

      await wait(LIST_FRESH_MS + 1000);
      tab('Estimates')!.click();
      await wait(0);

      expect(list).toHaveBeenCalledTimes(2);
      expect(seen.mock.calls).toEqual([['estimates'], ['invoices'], ['estimates']]);
    });

    it('a tab changed by the URL, as the phone Back or Forward do, sends its seen call too', async () => {
      newsAnswer = of({ estimates: false, invoices: true });
      await open(`${LIST_URL}?tab=invoices`);
      expect(seen.mock.calls).toEqual([['invoices']]);

      await TestBed.inject(Router).navigateByUrl(LIST_URL);
      await wait(0);

      expect(selectedTab()).toBe('Estimates');
      expect(seen.mock.calls).toEqual([['invoices'], ['estimates']]);
    });

    // Added in the 6.7-T2 PR review: the Provider has not seen what a list that did not load holds.
    it('keeps the dot and sends no seen call while the list loads, and both follow its rows', async () => {
      newsAnswer = of({ estimates: true, invoices: false });
      const rows = new Subject<EstimateListResponse>();
      await open(LIST_URL, rows);

      expect(seen).not.toHaveBeenCalled();
      expect(tabNamed('Estimates, new'), 'the dot while loading').toBeTruthy();

      rows.next({ items: [...ROWS] });
      rows.complete();
      await wait(0);

      expect(seen.mock.calls).toEqual([['estimates']]);
      expect(dots()).toEqual([]);
    });

    it('keeps the dot and sends no seen call when the list fails, and Try again that works sends it', async () => {
      newsAnswer = of({ estimates: true, invoices: false });
      await open(LIST_URL, offline(), answer());
      expect(text(page())).toContain("Couldn't load.");

      expect(seen).not.toHaveBeenCalled();
      expect(tabNamed('Estimates, new'), 'the dot after a failed read').toBeTruthy();

      const retry = [...page().querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => text(button) === 'Try again',
      );
      retry!.click();
      await wait(0);

      expect(cards().length).toBeGreaterThan(0);
      expect(seen.mock.calls).toEqual([['estimates']]);
      expect(dots()).toEqual([]);
    });

    it('keeps the dot and sends no seen call for a list with no answer before the timeout', async () => {
      newsAnswer = of({ estimates: false, invoices: true });
      invoiceAnswers = [new Subject<InvoiceListResponse>()];
      await open();

      tab('Invoices')!.click();
      await wait(LIST_READ_TIMEOUT_MS);

      expect(text(page())).toContain("Couldn't load.");
      expect(seen.mock.calls).toEqual([['estimates']]);
      expect(tabNamed('Invoices, new')).toBeTruthy();
    });

    it('a switch away before the list answers sends no seen call and keeps the dot', async () => {
      newsAnswer = of({ estimates: false, invoices: true });
      invoiceAnswers = [new Subject<InvoiceListResponse>()];
      await open();

      tab('Invoices')!.click();
      await wait(0);
      tab('Estimates')!.click();
      await wait(0);

      expect(seen.mock.calls).toEqual([['estimates']]);
      expect(dots()).toEqual(['Invoices']);
    });

    it('never shows a dot on the tab that is open, when news arrives after the page opened', async () => {
      const answer = new Subject<TabNewsResponse>();
      newsAnswer = answer;
      await open();
      expect(dots()).toEqual([]);

      answer.next({ estimates: true, invoices: true });
      answer.complete();
      await wait(0);

      expect(dots(), 'only the tab that is not open').toEqual(['Invoices']);
    });

    it('shows no dots when the news read fails, and no error', async () => {
      newsAnswer = offline();
      await open();

      expect(dots()).toEqual([]);
      expect(page().querySelector('app-banner')).toBeNull();
      expect(toastText()).toBe('');
      expect(seen.mock.calls).toEqual([['estimates']]);
      expect(cards().length).toBeGreaterThan(0);
    });

    it('ignores a failed seen call: no error, the dot gone, the list as it was', async () => {
      newsAnswer = of({ estimates: false, invoices: true });
      await open();
      seenAnswer = offline();

      tab('Invoices')!.click();
      await wait(0);

      expect(dots()).toEqual([]);
      expect(page().querySelector('app-banner')).toBeNull();
      expect(toastText()).toBe('');
      expect(selectedTab()).toBe('Invoices');
    });

    it('draws the dot as decoration: aria-hidden, no number', async () => {
      newsAnswer = of({ estimates: false, invoices: true });
      await open();

      const dot = tabNamed('Invoices, new')!.querySelector('[aria-hidden="true"]');
      expect(dot).not.toBeNull();
      expect(text(dot!)).toBe('');
    });

    it('keeps the shell\'s own header: "‹ More" through the history, when opened from More', async () => {
      await open();

      expect(TestBed.inject(ScreenHeaderService).back()).toBeNull();
      expect(headerBack(root(), 'More')).not.toBeNull();
    });

    it('opened from Notifications, "‹ More" always opens /more and never goes back through the history', async () => {
      await openFromNotifications();
      const historyBack = vi.spyOn(TestBed.inject(Location), 'back');

      expect(TestBed.inject(ScreenHeaderService).back()).toEqual({
        label: 'More',
        url: '/more',
        alwaysUrl: true,
      });
      headerBack(root(), 'More')!.click();
      await wait(0);

      expect(historyBack).not.toHaveBeenCalled();
      expect(TestBed.inject(Router).url).toBe('/more');
    });

    it('opened from Notifications, a switch of tab keeps that back, and leaving gives the header back', async () => {
      await openFromNotifications();

      tab('Invoices')!.click();
      await wait(0);
      expect(TestBed.inject(ScreenHeaderService).back()?.url).toBe('/more');

      await harness.navigateByUrl('/more');
      await wait(0);
      expect(TestBed.inject(ScreenHeaderService).back()).toBeNull();
    });

    // Added in the 6.7-T2 build review: a tab switch or the search replaces the entry, and the page opened again on it
    // (Back from a card) must still know it came from Notifications.
    it('opened from Notifications, keeps "‹ More" to /more after a tab switch and Back from a card', async () => {
      await openFromNotifications();
      tab('Invoices')!.click();
      await wait(0);

      cards()[0].querySelector<HTMLAnchorElement>('a')!.click();
      await wait(0);
      expect(TestBed.inject(Router).url).toMatch(/^\/jobs\/[^/]+\/invoices\//);
      TestBed.inject(Location).back();
      await wait(0);
      await wait(0);

      expect(TestBed.inject(Router).url).toBe(`${LIST_URL}?tab=invoices`);
      expect(TestBed.inject(ScreenHeaderService).back()).toEqual({
        label: 'More',
        url: '/more',
        alwaysUrl: true,
      });
    });

    it('opened from Notifications, keeps "‹ More" to /more after the search is written and Back from a card', async () => {
      await openFromNotifications();
      await type('faucet');
      await wait(SEARCH_URL_DELAY_MS);
      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?q=faucet`);

      cards()[0].querySelector<HTMLAnchorElement>('a')!.click();
      await wait(0);
      TestBed.inject(Location).back();
      await wait(0);
      await wait(0);

      expect(TestBed.inject(Location).path()).toBe(`${LIST_URL}?q=faucet`);
      expect(TestBed.inject(ScreenHeaderService).back()?.url).toBe('/more');
    });

    describe('live updates (Design Note live updates T2, decision D2)', () => {
      async function event(tab: 'estimates' | 'invoices', id = `n-${tab}`): Promise<void> {
        realtime.notifications$.next(notificationCreated({ notificationId: id, tab }));
        await wait(0);
      }

      it('an event for the other tab gives it its dot, with no read and no seen call', async () => {
        await open();
        expect(dots()).toEqual([]);

        await event('invoices');

        expect(dots()).toEqual(['Invoices']);
        expect(tabNamed('Invoices, new')).toBeTruthy();
        expect(invoices).not.toHaveBeenCalled();
        expect(seen.mock.calls).toEqual([['estimates']]);
        expect(news).toHaveBeenCalledTimes(1);
      });

      it('an event for the open tab gives it its dot, keeps the rows on the screen and sends no seen call', async () => {
        await open(`${LIST_URL}?tab=invoices`);
        const shown = cards().length;
        expect(shown).toBeGreaterThan(0);

        await event('invoices');

        expect(dots()).toEqual(['Invoices']);
        expect(selectedTab()).toBe('Invoices');
        expect(cards()).toHaveLength(shown);
        expect(invoices).toHaveBeenCalledTimes(1);
        expect(seen.mock.calls).toEqual([['invoices']]);
      });

      it("drops the kept rows of the event's tab: a switch back within 60 s reads again, sends seen, and the dot goes", async () => {
        await open(`${LIST_URL}?tab=invoices`);
        await event('invoices');

        tab('Estimates')!.click();
        await wait(0);
        tab('Invoices')!.click();
        await wait(0);

        expect(invoices).toHaveBeenCalledTimes(2);
        expect(seen.mock.calls).toEqual([['invoices'], ['estimates'], ['invoices']]);
        expect(dots()).toEqual([]);
      });

      it("an event while the tab's list is read keeps its dot: no seen call, no kept rows, the rows still show", async () => {
        const pending = new Subject<InvoiceListResponse>();
        invoiceAnswers = [pending, of({ items: [...INVOICE_ROWS] })];
        await open(`${LIST_URL}?tab=invoices`);

        await event('invoices');
        pending.next({ items: [...INVOICE_ROWS] });
        pending.complete();
        await wait(0);

        expect(cards().length).toBeGreaterThan(0);
        expect(seen).not.toHaveBeenCalled();
        expect(dots()).toEqual(['Invoices']);

        tab('Estimates')!.click();
        await wait(0);
        tab('Invoices')!.click();
        await wait(0);
        expect(invoices, 'nothing was kept, so it reads again').toHaveBeenCalledTimes(2);
        expect(seen.mock.calls).toEqual([['estimates'], ['invoices']]);
        expect(dots()).toEqual([]);
      });

      it('an event while the first news read is on its way keeps its dot when news answers without it', async () => {
        const pending = new Subject<TabNewsResponse>();
        newsAnswer = pending;
        await open();

        await event('invoices');
        pending.next({ estimates: false, invoices: false });
        pending.complete();
        await wait(0);

        expect(dots()).toEqual(['Invoices']);
      });

      it('keeps the kept rows of the other tab', async () => {
        await open();
        tab('Invoices')!.click();
        await wait(0);
        await event('invoices');

        tab('Estimates')!.click();
        await wait(0);

        expect(list).toHaveBeenCalledTimes(1);
        expect(dots()).toEqual(['Invoices']);
      });

      it('reads GET …/news once more after a reconnect, and shows the dot of a tab with news, also one shown before', async () => {
        await open();
        tab('Invoices')!.click();
        await wait(0);
        newsAnswer = of({ estimates: true, invoices: false });

        realtime.catchUp$.next();
        await wait(0);

        expect(news).toHaveBeenCalledTimes(2);
        expect(dots()).toEqual(['Estimates']);
        expect(seen.mock.calls).toEqual([['estimates'], ['invoices']]);

        tab('Estimates')!.click();
        await wait(0);
        expect(list, 'its kept rows were dropped, so it reads again').toHaveBeenCalledTimes(2);
        expect(seen.mock.calls.at(-1)).toEqual(['estimates']);
        expect(dots()).toEqual([]);
      });

      it('news that comes while its list is read is read again after it: rows just shown get no dot', async () => {
        const pending = new Subject<InvoiceListResponse>();
        invoiceAnswers = [pending];
        await open(`${LIST_URL}?tab=invoices`);
        newsAnswer = of({ estimates: false, invoices: true });
        realtime.catchUp$.next();
        await wait(0);
        expect(news).toHaveBeenCalledTimes(2);

        // The list holds that answer, and marking it seen takes it out of the news.
        newsAnswer = of({ estimates: false, invoices: false });
        pending.next({ items: [...INVOICE_ROWS] });
        pending.complete();
        await wait(0);

        expect(news).toHaveBeenCalledTimes(3);
        expect(seen.mock.calls).toEqual([['invoices']]);
        expect(dots()).toEqual([]);
      });

      it('news read again after the list still gives the dot of an answer the list missed', async () => {
        const pending = new Subject<InvoiceListResponse>();
        invoiceAnswers = [pending];
        await open(`${LIST_URL}?tab=invoices`);
        newsAnswer = of({ estimates: false, invoices: true });
        realtime.catchUp$.next();
        await wait(0);

        pending.next({ items: [...INVOICE_ROWS] });
        pending.complete();
        await wait(0);

        expect(news).toHaveBeenCalledTimes(3);
        expect(dots()).toEqual(['Invoices']);
      });

      it('shows nothing when the news read after a reconnect fails', async () => {
        newsAnswer = of({ estimates: false, invoices: true });
        await open();
        newsAnswer = offline();

        realtime.catchUp$.next();
        await wait(0);

        expect(dots()).toEqual(['Invoices']);
        expect(page().querySelector('app-banner')).toBeNull();
      });
    });

    /** What "See all estimates & invoices" does: replaces the Notifications entry with this screen and `{ from: 'notifications' }`. */
    async function openFromNotifications(): Promise<void> {
      openingState = { from: 'notifications' };
      await open();
    }
  });

  describe('loading and error', () => {
    it('shows the shared skeleton after 300 ms while the Estimates load', async () => {
      await open(LIST_URL, new Subject<EstimateListResponse>());
      await wait(SKELETON_DELAY_MS);

      expect(page().querySelector('app-screen-state .skeleton')).not.toBeNull();
      expect(cards()).toEqual([]);
    });

    it('shows "Couldn\'t load." with Try again, which reads the Estimates again', async () => {
      await open(
        LIST_URL,
        throwError(() => new SwaggerException('x', 0, '', {}, null)),
        answer(),
      );

      expect(text(page())).toContain("Couldn't load.");
      expect(text(page())).toContain('Check your signal and try again.');
      expect(cards()).toEqual([]);

      const retry = [...page().querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => text(button) === 'Try again',
      );
      expect(retry, 'Try again').toBeTruthy();
      retry!.click();
      await wait(0);

      expect(list).toHaveBeenCalledTimes(2);
      expect(cards()).toHaveLength(6);
    });
  });
});
