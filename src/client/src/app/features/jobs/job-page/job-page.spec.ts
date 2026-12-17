import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiProblemDetailsCode,
  JobResponse,
  JobStatus,
  SwaggerException,
  VisitResponse,
} from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../job.service';
import { JOBS_ROUTES } from '../jobs.routes';
import { accessibleName, text } from '../jobs.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';

/*
 * The Job screen (Design Note 3.4-T1b, section 4.1) at `/jobs/:id`, with the real screen header, the real Job card,
 * Customer part and Visits part (decision C1). The server is stubbed at `JobService`. "Now" is Wed, 11/25/2026,
 * 9:00 AM. Everything is found by role, accessible name and visible text only; the Visits by their Purpose, so the
 * tests hold for either Visit card. Colours, line clamp and 200% text are not testable in jsdom.
 *
 * The header is the shell's (Design Note 3.4-T1c, variant В; Design Note 3.8-T2 build): "‹ Jobs" ("‹ Home" when opened
 * from Home), the title "Job", no bell.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const LOAD_ERROR = "Couldn't load.";
const NOT_FOUND = 'This job no longer exists.';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

function visit(date: string, start: string, purpose: string): VisitResponse {
  const end = `${String((Number(start.slice(0, 2)) + 1) % 24).padStart(2, '0')}:00:00`;
  return { id: `v-${purpose}`, date, startTime: `${start}:00`, endTime: end, purpose, version: 0 };
}

function job(overrides: Partial<JobResponse> = {}): JobResponse {
  return {
    id: ID,
    status: JobStatus.Active,
    createdOn: '2026-11-18',
    canceledOn: undefined,
    paidOn: undefined,
    estimate: undefined,
    invoice: undefined,
    customer: {
      id: 'c-lena',
      name: 'Lena Park',
      email: 'lena.park@example.com',
      phone: '5552345678',
    },
    address: '48 Pine Ave, Austin, TX',
    description: 'Replace the kitchen faucet',
    visits: [visit('2026-11-26', '09:00', 'Visit Alpha')],
    version: 0,
    canBeDeleted: true,
    hasDraftDocuments: false,
    hasExpenses: false,
    expenses: [],
    expensesTotal: 0,
    ...overrides,
  };
}

/** The 404 of an id the Provider does not have: the problem body the generated client throws. */
function notFoundWithBody(): unknown {
  return { type: 't', title: 'x', status: 404, code: ApiProblemDetailsCode.Resource_not_found };
}

/** The 404 of an id that is not a GUID: an empty body, so a `SwaggerException`. */
function notFoundWithoutBody(): unknown {
  return new SwaggerException('Not Found', 404, '', {}, null);
}

/** Stands in for `ProviderShell`: the real header over the routed screen. */
@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [
    AppHistoryService,
    { provide: APP_HISTORY, useExisting: AppHistoryService },
    ToastService,
  ],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly history = inject(AppHistoryService);
}

@Component({
  selector: 'app-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Other {}

describe('JobPage', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;

  // The real routes of the Jobs tab, with the Jobs list replaced by a placeholder: ← opens `/jobs` when the Job was opened directly.
  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: Other } : route,
  );

  beforeEach(async () => {
    get = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: Host,
            children: [
              { path: 'jobs', data: { tab: TAB }, children: jobsRoutes },
              { path: 'customers', title: 'Customers', component: Other },
              { path: 'home', title: 'Home', component: Other },
            ],
          },
        ]),
        { provide: JobService, useValue: { get } },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
    location = TestBed.inject(Location) as SpyLocation;
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => vi.useRealTimers());

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function header(): HTMLElement {
    return root().querySelector<HTMLElement>('app-screen-header')!;
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  /** Lets the router handle a popstate (browser Back): it reacts to it in a `setTimeout`. */
  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  /** Opens the Job screen and lets the read finish; `wait: false` for a read that never answers. */
  async function open(wait = true): Promise<void> {
    await harness.navigateByUrl(`/jobs/${ID}`);
    if (wait) {
      await settle();
    } else {
      harness.detectChanges();
    }
  }

  /** The link or button named `name`. */
  function named(scope: ParentNode, name: string): HTMLElement | null {
    return (
      [...scope.querySelectorAll<HTMLElement>('a, button')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  function heading(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('h2, h3, [role="heading"]')].find(
        (candidate) => text(candidate) === name,
      ) ?? null
    );
  }

  /** **‹ Jobs** in the header: the worded back, found by its visible word (the ‹ is an icon). */
  function back(word = 'Jobs'): HTMLElement | null {
    return (
      [...header().querySelectorAll<HTMLElement>('a, button')].find(
        (candidate) => text(candidate) === word,
      ) ?? null
    );
  }

  function bell(): HTMLElement | null {
    return named(header(), 'Notifications');
  }

  function moreActions(): HTMLElement | null {
    return named(header(), 'More actions');
  }

  function addVisit(): HTMLElement | null {
    return named(root(), 'Add visit');
  }

  /** Whether any part of the Job is on screen: the description, the Customer or Visits heading. */
  function showsAnyPart(description = 'Replace the kitchen faucet'): boolean {
    return (
      text(root()).includes(description) ||
      heading('Customer') !== null ||
      heading('Visits') !== null
    );
  }

  /** The Purposes in the order the screen shows them. */
  function shownOrder(purposes: readonly string[]): string[] {
    const whole = text(root());
    return [...purposes]
      .filter((purpose) => whole.includes(purpose))
      .sort((a, b) => whole.indexOf(a) - whole.indexOf(b));
  }

  function precedes(first: Element, second: Element): boolean {
    return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
  }

  it('reads the Job of the URL once, and the browser title is "Job"', async () => {
    get.mockReturnValue(of(job()));

    await open();

    expect(get).toHaveBeenCalledOnce();
    expect(get).toHaveBeenCalledWith(ID);
    expect(TestBed.inject(Title).getTitle()).toBe('Job');
    expect(text(root())).toContain('Replace the kitchen faucet');
  });

  it('shows "‹ Jobs" and the title "Job", and "‹ Jobs" opens the Jobs tab, not the screen the Job was opened from', async () => {
    get.mockReturnValue(of(job()));
    await harness.navigateByUrl('/customers');

    await open();

    expect(header().querySelector('h1')?.textContent?.trim()).toBe('Job');
    const button = back()!;
    expect(button).not.toBeNull();
    const historyBack = vi.spyOn(location, 'back');

    button.click();
    await settle();

    expect(historyBack).not.toHaveBeenCalled();
    expect(url()).toBe('/jobs');
  });

  it('opened directly, "‹ Jobs" opens the Jobs tab', async () => {
    get.mockReturnValue(of(job()));

    await open();

    const historyBack = vi.spyOn(location, 'back');
    back()!.click();
    await settle();

    expect(historyBack).not.toHaveBeenCalled();
    expect(url()).toBe('/jobs');
  });

  it('shows "‹ Home" named "Back to Home" after a reload of a Job opened from Home, and it opens Home', async () => {
    get.mockReturnValue(of(job()));
    // A reload: the browser entry of the Job already holds the router state Home gave it, and the router reads that
    // entry as it does when the page loads.
    location.replaceState(`/jobs/${ID}`, '', { from: 'home' });
    TestBed.inject(Router).initialNavigation();
    await settleAfterBack();

    const button = back('Home');
    expect(button, '‹ Home').not.toBeNull();
    expect(accessibleName(button!)).toBe('Back to Home');
    expect(back('Jobs')).toBeNull();
    expect(header().querySelector('h1')?.textContent?.trim()).toBe('Job');

    // The reloaded Job is the first entry: no in-app screen before it, so Home opens in its place.
    const historyBack = vi.spyOn(location, 'back');
    button!.click();
    await settle();

    expect(historyBack).not.toHaveBeenCalled();
    expect(url()).toBe('/home');
  });

  it('shows "‹ Jobs" when a tap opens the Job from a screen whose history entry holds the Home state', async () => {
    get.mockReturnValue(of(job()));
    await harness.navigateByUrl('/customers');
    location.replaceState('/customers', '', { from: 'home' });

    await TestBed.inject(Router).navigateByUrl(`/jobs/${ID}`);
    await settle();

    expect(back('Jobs')).not.toBeNull();
    expect(back('Home')).toBeNull();
  });

  it('shows "‹ Home" when browser Back returns to a Job opened from Home', async () => {
    get.mockReturnValue(of(job()));
    await TestBed.inject(Router).navigateByUrl(`/jobs/${ID}`, { state: { from: 'home' } });
    await settle();
    await harness.navigateByUrl('/customers');
    await settle();

    location.back();
    await settleAfterBack();

    expect(url()).toBe(`/jobs/${ID}`);
    expect(back('Home')).not.toBeNull();
    expect(back('Jobs')).toBeNull();
  });

  it('shows **…** named "More actions" in the header for an Active and for a Canceled Job', async () => {
    for (const status of [JobStatus.Active, JobStatus.Canceled]) {
      get.mockReturnValue(
        of(job({ status, canceledOn: status === JobStatus.Canceled ? '2026-11-20' : undefined })),
      );

      await harness.navigateByUrl('/customers');
      await open();

      expect(moreActions(), status).not.toBeNull();
      expect(named(header(), 'Notifications'), status).toBeNull();
    }
  });

  it('shows no **…** for a Completed Job', async () => {
    get.mockReturnValue(of(job({ status: JobStatus.Completed, paidOn: '2026-11-22' })));

    await open();

    expect(text(root())).toContain('Completed');
    expect(moreActions()).toBeNull();
    expect(back()).not.toBeNull();
    expect(bell()).toBeNull();
  });

  it('while it loads is busy, shows no skeleton for the first 300 ms and a skeleton after, with "‹ Jobs", the title and no **…** or part', async () => {
    vi.useFakeTimers();
    get.mockReturnValue(new Subject<JobResponse>());

    await open(false);

    expect(root().querySelector('app-screen-state')?.getAttribute('aria-busy')).toBe('true');
    expect(back()).not.toBeNull();
    expect(bell()).toBeNull();
    expect(header().querySelector('h1')?.textContent?.trim()).toBe('Job');
    expect(moreActions()).toBeNull();
    expect(showsAnyPart()).toBe(false);

    vi.advanceTimersByTime(299);
    harness.detectChanges();
    expect(root().querySelector('.skeleton')).toBeNull();

    vi.advanceTimersByTime(1);
    harness.detectChanges();
    expect(root().querySelector('.skeleton')).not.toBeNull();
    expect(moreActions()).toBeNull();
    expect(showsAnyPart()).toBe(false);
  });

  it('on no connection and on a 500 says "Couldn\'t load" with Try again and no part or **…**, and Try again reads again and shows the Job', async () => {
    const failures: unknown[] = [
      new SwaggerException('x', 0, '', {}, null),
      { type: 't', title: 'x', status: 500, code: ApiProblemDetailsCode.Server_unexpected },
    ];

    for (const failure of failures) {
      await harness.navigateByUrl('/customers');
      get.mockReset();
      get.mockReturnValue(throwError(() => failure));
      await open();

      expect(text(root())).toContain(LOAD_ERROR);
      expect(text(root())).toContain('Check your signal and try again.');
      expect(root().querySelector('app-load-error')).not.toBeNull();
      expect(root().querySelector('app-banner')).toBeNull();
      expect(root().querySelectorAll('[role="alert"]')).toHaveLength(1);
      expect(showsAnyPart()).toBe(false);
      expect(moreActions()).toBeNull();
      expect(back()).not.toBeNull();
      expect(bell()).toBeNull();
      expect(header().querySelector('h1')?.textContent?.trim()).toBe('Job');

      get.mockReturnValue(of(job()));
      named(root(), 'Try again')!.click();
      await settle();

      expect(get).toHaveBeenCalledTimes(2);
      expect(text(root())).not.toContain(LOAD_ERROR);
      expect(text(root())).toContain('Replace the kitchen faucet');
    }
  });

  it('on a 404 with a problem body and on a 404 with an empty body says the Job no longer exists, with "Back to jobs" to /jobs and no part or **…**', async () => {
    for (const failure of [notFoundWithBody(), notFoundWithoutBody()]) {
      await harness.navigateByUrl('/customers');
      get.mockReset();
      get.mockReturnValue(throwError(() => failure));
      await open();

      expect(text(root())).toContain(NOT_FOUND);
      expect(text(root())).not.toContain(LOAD_ERROR);
      const toJobs = named(root(), 'Back to jobs');
      expect(toJobs, 'Back to jobs').not.toBeNull();
      expect(showsAnyPart()).toBe(false);
      expect(moreActions()).toBeNull();
      expect(back()).not.toBeNull();
      expect(bell()).toBeNull();

      toJobs!.click();
      await settle();

      expect(url()).toBe('/jobs');
    }
  });

  it('shows the Job card, Customer and Visits from top to bottom, with the Job address and Add visit, the Invoice part after them, then Expenses and Profit', async () => {
    get.mockReturnValue(of(job()));

    await open();

    const customer = heading('Customer')!;
    const visits = heading('Visits')!;
    expect(customer).not.toBeNull();
    expect(visits).not.toBeNull();
    const description = [...root().querySelectorAll('*')].find(
      (element) => text(element) === 'Replace the kitchen faucet',
    )!;
    expect(description).toBeDefined();
    expect(text(root())).toContain('Created 11/18/2026');
    expect(text(root())).toContain('Active');
    expect(precedes(description, customer)).toBe(true);
    expect(precedes(customer, visits)).toBe(true);

    const whole = text(root());
    expect(whole).toContain('Lena Park');
    expect(whole).toContain('(555) 234-5678');
    expect(whole).toContain('lena.park@example.com');
    // The address is the Job's own, under Customer and before Visits.
    expect(whole.indexOf('48 Pine Ave, Austin, TX')).toBeGreaterThan(whole.indexOf('Customer'));
    expect(whole.indexOf('48 Pine Ave, Austin, TX')).toBeLessThan(whole.indexOf('Visits'));

    const add = addVisit();
    expect(add, 'Add visit').not.toBeNull();
    expect(precedes(visits, add!)).toBe(true);
    // Design Note 5.2-T2: the Invoice part is always drawn, "No invoice yet." with no Invoice.
    const invoice = heading('Invoice');
    expect(invoice, 'Invoice').not.toBeNull();
    expect(precedes(visits, invoice!)).toBe(true);
    // Design Note 6.3/6.4/6.5-T1: the Profit part is the last one, after Expenses.
    const expenses = heading('Expenses');
    const profit = heading('Profit');
    expect(expenses, 'Expenses').not.toBeNull();
    expect(profit, 'Profit').not.toBeNull();
    expect(precedes(invoice!, expenses!)).toBe(true);
    expect(precedes(expenses!, profit!)).toBe(true);
  });

  it('shows the Visits that arrive out of order by date, then start time', async () => {
    get.mockReturnValue(
      of(
        job({
          visits: [
            visit('2026-11-27', '08:00', 'Visit Bravo'),
            visit('2026-11-26', '14:00', 'Visit Alpha'),
            visit('2026-11-26', '09:00', 'Visit Charlie'),
          ],
        }),
      ),
    );

    await open();

    expect(shownOrder(['Visit Alpha', 'Visit Bravo', 'Visit Charlie'])).toEqual([
      'Visit Charlie',
      'Visit Alpha',
      'Visit Bravo',
    ]);
  });

  it('hides Add visit for a Completed and for a Canceled Job, and still shows their Visits', async () => {
    for (const status of [JobStatus.Completed, JobStatus.Canceled]) {
      get.mockReturnValue(
        of(
          job({
            status,
            paidOn: status === JobStatus.Completed ? '2026-11-22' : undefined,
            canceledOn: status === JobStatus.Canceled ? '2026-11-22' : undefined,
            visits: [
              visit('2026-11-24', '09:00', 'Visit Alpha'),
              visit('2026-11-26', '09:00', 'Visit Bravo'),
            ],
          }),
        ),
      );
      await harness.navigateByUrl('/customers');

      await open();

      expect(text(root()), status).toContain('Visit Alpha');
      expect(text(root()), status).toContain('Visit Bravo');
      expect(text(root()), status).toContain(status);
      expect(addVisit(), status).toBeNull();
    }
  });

  it('reads the other Job when the URL changes from one Job to another', async () => {
    get.mockImplementation((id) => of(job({ id, description: `Description of ${id}` })));
    await open();
    expect(text(root())).toContain(`Description of ${ID}`);

    await harness.navigateByUrl('/jobs/job-2');
    await settle();

    expect(get).toHaveBeenLastCalledWith('job-2');
    expect(text(root())).toContain('Description of job-2');
    expect(text(root())).not.toContain(`Description of ${ID}`);
  });

  it('clears what it gave the header when it is left, and the bell comes back', async () => {
    get.mockReturnValue(of(job()));
    await open();
    const service = TestBed.inject(ScreenHeaderService);
    expect(service.menu()).not.toBeNull();
    expect(service.bell()).toBe(false);
    expect(bell()).toBeNull();

    await harness.navigateByUrl('/customers');
    await settle();

    expect(service.menu()).toBeNull();
    expect(service.bell()).toBe(true);
    expect(moreActions()).toBeNull();
    expect(bell()).not.toBeNull();
    expect(header().querySelector('h1')?.textContent?.trim()).toBe('Customers');

    // Also when it is left before the Job has arrived.
    get.mockReturnValue(new Subject<JobResponse>());
    await open(false);
    expect(service.bell()).toBe(false);
    expect(bell()).toBeNull();

    await harness.navigateByUrl('/customers');
    await settle();

    expect(service.menu()).toBeNull();
    expect(service.bell()).toBe(true);
    expect(bell()).not.toBeNull();
  });
});
