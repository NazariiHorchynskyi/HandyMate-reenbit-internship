import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of } from 'rxjs';
import {
  EstimateStatus,
  EstimateSummaryResponse,
  JobResponse,
  JobStatus,
} from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { EstimatePart } from '../estimate-part/estimate-part';
import { JobService } from '../job.service';
import { JobPage } from './job-page';
import { JOBS_ROUTES } from '../jobs.routes';
import { accessibleName, text } from '../jobs.testing';

/*
 * The Estimate part on the Job screen (Design Note 4.1-T2 tests, section 4.1; layouts `job_no_estimate` and
 * `job_with_estimate`), with the real screen header and parts, as `job-page.spec.ts`, whose setup is copied here so
 * that spec is left as it is. The server is stubbed at `JobService.get`. The Estimate screens are placeholders at
 * `/jobs/:jobId/estimates/…`: these tests pin only where the part sends the Provider. "Now" is Wed, 11/25/2026, 9:00 AM.
 *
 * Red by design until the build (4.1-T2, step 3).
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

const ESTIMATE: EstimateSummaryResponse = {
  id: 'e-1',
  number: 'E-0001',
  status: EstimateStatus.Draft,
  createdOn: '2026-12-01',
  total: 275,
  version: 0,
};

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
      id: 'c-maple',
      name: 'Maple Grove Townhomes',
      email: 'office@maplegrove.example.com',
      phone: '5550134472',
    },
    address: '418 Cedar Lane, Springfield, IL 62704',
    description: 'Spring cleanup, mulch beds and weekly mowing',
    visits: [
      {
        id: 'v-1',
        date: '2026-11-26',
        startTime: '08:00:00',
        endTime: '11:00:00',
        purpose: 'Spring cleanup and mulch beds',
        version: 0,
      },
    ],
    version: 0,
    canBeDeleted: true,
    hasDraftDocuments: false,
    hasExpenses: false,
    expenses: [],
    expensesTotal: 0,
    ...overrides,
  };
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
class Host {}

@Component({
  selector: 'app-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Other {}

describe('JobPage: the Estimate part', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;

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
              {
                path: 'jobs/:jobId/estimates',
                children: [{ path: '**', title: 'Estimate screen', component: Other }],
              },
              { path: 'jobs', data: { tab: TAB }, children: jobsRoutes },
            ],
          },
        ]),
        { provide: JobService, useValue: { get } },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

  function root(): HTMLElement {
    return harness.routeNativeElement!;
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

  async function open(shown: JobResponse): Promise<void> {
    get.mockReturnValue(of(shown));
    await harness.navigateByUrl(`/jobs/${ID}`);
    await settle();
  }

  /** The links and buttons whose accessible name starts with `name`. */
  function controls(name: string): HTMLElement[] {
    return [...root().querySelectorAll<HTMLElement>('a, button')].filter((candidate) =>
      accessibleName(candidate).startsWith(name),
    );
  }

  function heading(name: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('h2, h3, [role="heading"]')].find(
        (candidate) => text(candidate) === name,
      ) ?? null
    );
  }

  it('shows the Estimate part after Visits', async () => {
    await open(job());

    const visits = heading('Visits');
    const estimate = heading('Estimate');
    expect(visits).not.toBeNull();
    expect(estimate).not.toBeNull();
    expect(
      visits!.compareDocumentPosition(estimate!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('with no Estimate, Add estimate opens the new Estimate form of this Job', async () => {
    await open(job());

    expect(text(root())).toContain('No estimate yet.');
    const add = controls('Add estimate');
    expect(add).toHaveLength(1);

    add[0].click();
    await settle();

    expect(url()).toBe(`/jobs/${ID}/estimates/new`);
  });

  it('Add estimate does nothing while the Job is being read again', async () => {
    await open(job());
    const page = harness.fixture.debugElement.query(By.directive(JobPage));
    expect(page, 'the Job screen').not.toBeNull();
    // A Reload of the Job (as after the Visit sheet's conflict) that has not answered yet.
    const answer = new Subject<JobResponse>();
    get.mockReturnValue(answer);
    (page.componentInstance as unknown as { reload(): void }).reload();
    harness.detectChanges();

    const add = controls('Add estimate');
    expect(add).toHaveLength(1);
    add[0].click();
    // No settle while the read is on its way: the app is not stable until it answers.
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    expect(url()).toBe(`/jobs/${ID}`);

    answer.next(job());
    answer.complete();
    await settle();
    expect(url()).toBe(`/jobs/${ID}`);
  });

  it("with an Estimate, a tap on its row opens that Estimate's screen", async () => {
    await open(job({ estimate: ESTIMATE }));

    const rows = controls('Estimate E-0001');
    expect(rows).toHaveLength(1);

    rows[0].click();
    await settle();

    expect(url()).toBe(`/jobs/${ID}/estimates/e-1`);
    expect(TestBed.inject(Router).lastSuccessfulNavigation()?.extras.state).toEqual({
      returnTarget: { label: 'Job', url: `/jobs/${ID}` },
    });
  });

  // Design Note 4.5-T1: Add estimate follows canAddEstimate(job), an Active Job with no Estimate.
  it('an Active Job with an Estimate shows its row and no Add estimate', async () => {
    await open(job({ estimate: ESTIMATE }));

    expect(controls('Estimate E-0001')).toHaveLength(1);
    expect(text(root())).not.toContain('No estimate yet.');
    expect(controls('Add estimate')).toHaveLength(0);
  });

  // The part hides Add estimate behind any Estimate, so only its input shows that the screen asks canAddEstimate.
  it('passes canAdd false to the Estimate part for an Active Job with an Estimate', async () => {
    await open(job({ estimate: ESTIMATE }));

    const part = harness.fixture.debugElement.query(By.directive(EstimatePart));
    expect(part).not.toBeNull();
    expect((part.componentInstance as EstimatePart).canAdd()).toBe(false);
  });

  it('a Job opened with no Estimate after one with an Estimate shows "No estimate yet." with Add estimate again', async () => {
    await open(job({ estimate: ESTIMATE }));
    expect(controls('Add estimate')).toHaveLength(0);
    await harness.navigateByUrl('/jobs');
    await settle();

    await open(job());

    expect(controls('Estimate E-0001')).toHaveLength(0);
    expect(text(root())).toContain('No estimate yet.');
    expect(controls('Add estimate')).toHaveLength(1);
  });

  it('a Completed and a Canceled Job with no Estimate show "No estimate yet." with no Add estimate', async () => {
    for (const shown of [
      job({ status: JobStatus.Completed, paidOn: '2026-11-24' }),
      job({ status: JobStatus.Canceled, canceledOn: '2026-11-24' }),
    ]) {
      await open(shown);

      expect(text(root()), shown.status).toContain('No estimate yet.');
      expect(controls('Add estimate'), shown.status).toHaveLength(0);

      await harness.navigateByUrl('/jobs');
      await settle();
    }
  });
});
