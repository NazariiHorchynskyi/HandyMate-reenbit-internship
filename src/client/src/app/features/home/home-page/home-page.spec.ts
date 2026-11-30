import { provideLocationMocks } from '@angular/common/testing';
import {
  ChangeDetectionStrategy,
  Component,
  WritableSignal,
  computed,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import {
  HomeResponse,
  HomeVisitResponse,
  JobResponse,
  JobStatus,
  MeResponse,
  SwaggerException,
} from '../../../api/generated/api-client';
import { CurrentUserService } from '../../../auth/current-user.service';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../../jobs/job.service';
import { JOBS_ROUTES } from '../../jobs/jobs.routes';
import { accessibleName, text } from '../../jobs/jobs.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { FIT_CARDS } from '../fit-cards';
import { HomeService } from '../home.service';
import { HomePage } from './home-page';

/*
 * The Home screen (Design Note 3.8-T2 tests, section 4.1; `layouts/home/`), with the real screen header and the real
 * Job screen behind it, as `job-page-status.spec.ts`. The server is stubbed at `HomeService.get` and `JobService.get`,
 * `/api/me` at a `CurrentUserService` stub, and the fitting at `FIT_CARDS` (jsdom has no layout). "Now" is
 * Mon, 11/23/2026, 9:00 AM, given to the page itself, as its own `provideVisitNow()` would read the clock. Everything is
 * found by role, accessible name and visible text, never by class.
 *
 * Red by design until the build (3.8-T2, step 3).
 */

const TODAY = '2026-11-23';
const HEADING = 'Visits in the next 3 days';
const HOME_TAB = { label: 'Home', icon: 'home', order: 1 };
const JOBS_TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const ME: MeResponse = {
  email: 'owner@example.com',
  emailVerified: true,
  providerId: 'p-1',
  timeZoneId: 'America/Chicago',
};

function visit(
  id: string,
  date: string,
  startTime: string,
  endTime: string,
  purpose: string,
): HomeVisitResponse {
  return {
    visitId: `v-${id}`,
    jobId: `job-${id}`,
    date,
    startTime,
    endTime,
    purpose,
    customerName: 'Oak Lane Rentals',
    address: '48 Pine Ave, Austin, TX',
    jobDescription: `Job ${id}`,
  };
}

/** Five Visits, by date and start time, as the server sends them; the first is going on at 9:00 AM. */
const FIVE: readonly HomeVisitResponse[] = [
  visit('1', '2026-11-23', '08:00:00', '10:00:00', 'Visit Alpha'),
  visit('2', '2026-11-23', '13:00:00', '14:00:00', 'Visit Bravo'),
  visit('3', '2026-11-24', '09:00:00', '11:00:00', 'Visit Charlie'),
  visit('4', '2026-11-25', '08:00:00', '09:00:00', 'Visit Delta'),
  visit('5', '2026-11-25', '13:00:00', '15:00:00', 'Visit Echo'),
];

function home(overrides: Partial<HomeResponse> = {}): HomeResponse {
  return {
    today: TODAY,
    businessName: 'Green Lawn Care',
    hasJobs: true,
    visits: [...FIVE],
    ...overrides,
  };
}

function job(id: string): JobResponse {
  return {
    id,
    status: JobStatus.Active,
    createdOn: '2026-11-18',
    canceledOn: undefined,
    paidOn: undefined,
    customer: {
      id: 'c-oak-lane',
      name: 'Oak Lane Rentals',
      email: 'office@oaklane.example.com',
      phone: '5552345678',
    },
    address: '48 Pine Ave, Austin, TX',
    description: `Job ${id}`,
    visits: [],
    version: 0,
    canBeDeleted: true,
    hasDraftDocuments: false,
    hasExpenses: false,
  };
}

/** No connection: the generated client throws a `SwaggerException` with status 0. */
function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

/** Stands in for `ProviderShell`: the real header over the routed screen. */
@Component({
  selector: 'app-host',
  imports: [RouterOutlet, ScreenHeader],
  providers: [AppHistoryService, ToastService],
  template: '<app-screen-header /><router-outlet />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {}

@Component({
  selector: 'app-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Other {}

/** A stand-in for the browser's ResizeObserver: tests fire its callback by hand. */
class FakeResizeObserver {
  static instances: FakeResizeObserver[] = [];

  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }

  observe(): void {
    // Nothing to watch in jsdom: `fire` stands in for a size change.
  }

  unobserve(): void {
    // As above.
  }

  disconnect(): void {
    // As above.
  }

  fire(): void {
    this.callback([], this as unknown as ResizeObserver);
  }
}

describe('HomePage', () => {
  let harness: RouterTestingHarness;
  let now: VisitNow;
  let user: WritableSignal<MeResponse | null>;
  let loaded: WritableSignal<boolean>;
  let getHome: Mock<() => Observable<HomeResponse>>;
  let getJob: Mock<(id: string) => Observable<JobResponse>>;
  let fit: Mock<(height: number, cards: readonly number[], gap: number) => number>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: Other } : route,
  );

  beforeEach(async () => {
    now = { date: TODAY, time: '09:00' };
    user = signal<MeResponse | null>(ME);
    loaded = signal(true);
    getHome = vi.fn(() => of(home()));
    getJob = vi.fn((id: string) => of(job(id)));
    fit = vi.fn(() => 3);
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          {
            path: '',
            component: Host,
            children: [
              { path: 'home', title: 'Home', data: { tab: HOME_TAB }, component: HomePage },
              { path: 'jobs', data: { tab: JOBS_TAB }, children: jobsRoutes },
              { path: 'customers', title: 'Customers', component: Other },
            ],
          },
        ]),
        // A stub: the shell provides the real one, which has its own tests.
        {
          provide: CurrentUserService,
          useValue: {
            user,
            loaded,
            timeZoneId: computed(() => user()?.timeZoneId || null),
            reload: vi.fn(() => Promise.resolve()),
          },
        },
        { provide: HomeService, useValue: { get: getHome } },
        { provide: JobService, useValue: { get: getJob } },
        { provide: FIT_CARDS, useValue: fit },
      ],
    });
    // Added after the page's own `provideVisitNow()`, so it wins there (a root `VISIT_NOW` would not).
    TestBed.overrideComponent(HomePage, {
      add: { providers: [{ provide: VISIT_NOW, useValue: () => now }] },
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    FakeResizeObserver.instances = [];
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
  }

  function header(): HTMLElement {
    return root().querySelector<HTMLElement>('app-screen-header')!;
  }

  function title(): string {
    return text(header().querySelector('h1')!);
  }

  function page(): HTMLElement {
    return root().querySelector<HTMLElement>('app-home-page')!;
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

  async function open(): Promise<void> {
    await harness.navigateByUrl('/home');
    await settle();
  }

  /** The visible texts in reading order, one per text node, so the markup around them is free. */
  function texts(scope: Element = page()): string[] {
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    const found: string[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const value = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (value) {
        found.push(value);
      }
    }
    return found;
  }

  /** The greeting: what the page shows above the heading. */
  function greeting(): string {
    const all = texts();
    const end = all.indexOf(HEADING);
    return (end === -1 ? all : all.slice(0, end)).join(' ');
  }

  /** "N of M", or `null` when no element shows a count. */
  function count(): string | null {
    const found = [...page().querySelectorAll('*')]
      .map(text)
      .find((value) => /^\d+ of \d+$/.test(value));
    return found ?? null;
  }

  function cards(): HTMLElement[] {
    return [...page().querySelectorAll<HTMLElement>('app-home-visit-card')];
  }

  function named(scope: ParentNode | null, name: string): HTMLElement | null {
    return (
      [...(scope?.querySelectorAll<HTMLElement>('a, button') ?? [])].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  /** The control of the header whose visible text is `word` ("‹ Home", "‹ Jobs": the ‹ is an icon). */
  function backTo(word: string): HTMLElement | null {
    return (
      [...header().querySelectorAll<HTMLElement>('a, button')].find(
        (candidate) => text(candidate) === word,
      ) ?? null
    );
  }

  /** Taps the control; a missing one fails here, by name, not with a TypeError. */
  async function tap(element: HTMLElement | null, name: string): Promise<void> {
    expect(element, name).not.toBeNull();
    element!.click();
    await settle();
  }

  it('shows the date from VISIT_NOW as the header title, and no bell', async () => {
    await open();

    expect(title()).toBe('Mon, Nov 23');
    expect(named(header(), 'Notifications')).toBeNull();
  });

  it.each(['/api/me first', '/api/home first'])(
    'draws nothing until both /api/me and /api/home have answered (%s)',
    async (order) => {
      const answer = new Subject<HomeResponse>();
      getHome.mockReturnValue(answer);
      user.set(null);
      loaded.set(false);
      const answerMe = () => {
        user.set(ME);
        loaded.set(true);
      };
      const answerHome = () => {
        answer.next(home());
        answer.complete();
      };
      const [first, second] =
        order === '/api/me first' ? [answerMe, answerHome] : [answerHome, answerMe];

      await open();
      expect(text(page())).toBe('');
      first();
      await settle();
      expect(text(page())).toBe('');
      second();
      await settle();

      expect(greeting()).toBe("Here's what's next, Green Lawn Care");
    },
  );

  it.each([
    ['Green Lawn Care', true, "Here's what's next, Green Lawn Care"],
    [undefined, true, "Here's what's next"],
    ['Green Lawn Care', false, 'Welcome, Green Lawn Care'],
    [undefined, false, 'Welcome'],
  ])('greets with the business name %s and Jobs %s as "%s"', async (name, hasJobs, expected) => {
    getHome.mockReturnValue(
      of(home({ businessName: name, hasJobs, visits: hasJobs ? [...FIVE] : [] })),
    );

    await open();

    expect(greeting()).toBe(expected);
  });

  it.each([
    [5, '3 of 5'],
    [3, '3 of 3'],
  ])(
    'with %s Visits and 3 that fit, shows "Visits in the next 3 days", 3 cards in order and "%s"',
    async (total, expected) => {
      getHome.mockReturnValue(of(home({ visits: FIVE.slice(0, total) })));

      await open();

      expect(texts()).toContain(HEADING);
      expect(count()).toBe(expected);
      expect(cards().map((card) => texts(card)[0])).toEqual(['Today', 'Today', 'Tomorrow']);
      expect(cards().map((card) => texts(card)[2])).toEqual([
        'Visit Alpha',
        'Visit Bravo',
        'Visit Charlie',
      ]);
    },
  );

  it('with Jobs and no Visits, shows the heading with no count, the empty texts and See all jobs', async () => {
    getHome.mockReturnValue(of(home({ visits: [] })));

    await open();

    expect(texts()).toContain(HEADING);
    expect(count()).toBeNull();
    expect(cards()).toHaveLength(0);
    expect(texts()).toContain('No visits in the next 3 days.');
    expect(texts()).toContain('Tap Add job below to plan one.');
    expect(named(page(), 'See all jobs')).not.toBeNull();
  });

  it('with no Jobs, shows the heading with no count and the first-run texts, and no See all jobs', async () => {
    getHome.mockReturnValue(of(home({ hasJobs: false, visits: [] })));

    await open();

    expect(texts()).toContain(HEADING);
    expect(count()).toBeNull();
    expect(texts()).toContain('No jobs yet.');
    expect(texts()).toContain('Tap Add job below to create your first one.');
    expect(named(page(), 'See all jobs')).toBeNull();
  });

  it('drops a Visit that ends while Home is open, and the count changes', async () => {
    vi.useFakeTimers();
    getHome.mockReturnValue(of(home({ visits: FIVE.slice(0, 4) })));
    const settleFake = async () => {
      for (let i = 0; i < 3; i++) {
        harness.detectChanges();
        await vi.advanceTimersByTimeAsync(0);
      }
    };
    await harness.navigateByUrl('/home');
    await settleFake();
    expect(count()).toBe('3 of 4');

    now = { date: TODAY, time: '10:00' };
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    await settleFake();

    expect(count()).toBe('3 of 3');
    expect(cards().map((card) => texts(card)[2])).toEqual([
      'Visit Bravo',
      'Visit Charlie',
      'Visit Delta',
    ]);
  });

  it('opens the Job of a card, whose header shows "‹ Home" and the title "Job", and "‹ Home" returns to Home', async () => {
    await open();

    await tap(cards()[1]?.querySelector<HTMLElement>('a, button') ?? null, 'the second card');

    expect(url()).toBe('/jobs/job-2');
    expect(getJob).toHaveBeenCalledWith('job-2');
    expect(title()).toBe('Job');
    await tap(backTo('Home'), '‹ Home');
    expect(url()).toBe('/home');
    expect(greeting()).toBe("Here's what's next, Green Lawn Care");
  });

  it('shows "‹ Jobs", not "‹ Home", on a Job screen that was not opened from Home', async () => {
    await harness.navigateByUrl('/jobs/job-2');
    await settle();

    expect(backTo('Jobs')).not.toBeNull();
    expect(backTo('Home')).toBeNull();
  });

  it('opens the Jobs screen on the Active tab from See all jobs', async () => {
    await open();

    await tap(named(page(), 'See all jobs'), 'See all jobs');

    expect(url()).toBe('/jobs');
  });

  it('on a failed read shows only the date, "Couldn\'t load." and Try again, which reads again and shows Home', async () => {
    getHome.mockReturnValueOnce(throwError(offline)).mockReturnValue(of(home()));

    await open();

    expect(title()).toBe('Mon, Nov 23');
    expect(texts()).toEqual(["Couldn't load.", 'Check your signal and try again.', 'Try again']);
    await tap(named(page(), 'Try again'), 'Try again');
    expect(getHome).toHaveBeenCalledTimes(2);
    expect(greeting()).toBe("Here's what's next, Green Lawn Care");
  });

  it('works the count out again when the screen size changes', async () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    await open();
    expect(count()).toBe('3 of 5');
    const calls = fit.mock.calls.length;

    fit.mockReturnValue(2);
    FakeResizeObserver.instances.forEach((observer) => observer.fire());
    window.dispatchEvent(new Event('resize'));
    await settle();

    expect(fit.mock.calls.length).toBeGreaterThan(calls);
    expect(count()).toBe('2 of 5');
    expect(cards()).toHaveLength(2);
  });

  it('has no button or link that creates a Job', async () => {
    await open();

    expect(named(page(), 'See all jobs')).not.toBeNull();
    const controls = [...page().querySelectorAll<HTMLElement>('a, button')].map(accessibleName);
    expect(controls.filter((name) => /add job|new job|create/i.test(name))).toEqual([]);
  });

  it('reads Home again when the app comes back to the foreground', async () => {
    await open();
    expect(greeting()).toBe("Here's what's next, Green Lawn Care");
    expect(getHome).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      await settle();
    } finally {
      delete (document as { visibilityState?: unknown }).visibilityState;
    }

    expect(getHome).toHaveBeenCalledTimes(2);
  });
});
