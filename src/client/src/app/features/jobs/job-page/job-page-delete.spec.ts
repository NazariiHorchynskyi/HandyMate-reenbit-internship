import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  JobResponse,
  JobStatus,
  SwaggerException,
  UpdateJobRequest,
  VisitResponse,
} from '../../../api/generated/api-client';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { ScreenHeader } from '../../../layout/provider-shell/screen-header/screen-header';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { JobService } from '../job.service';
import { JOBS_ROUTES } from '../jobs.routes';
import {
  CENTRED_LOAD_ERROR,
  accessibleName,
  findDialogIn,
  loadErrorTryAgain,
  shownLoadError,
  text,
} from '../jobs.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';

/*
 * Delete job on the Job screen (Design Note 3.6-T2; `layouts/job-edit/job_menu_*`, `delete_job_*`, `job_deleted`), with
 * the real screen header, the real Job menu and the real confirm dialog, set up as `job-page-status.spec.ts`. The
 * server is stubbed at `JobService`; the history is the router's with `SpyLocation`, so where the Provider lands after a
 * delete (`AppHistoryService.backTo('/jobs')`) is read from the URL and the history moves.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const DESCRIPTION = 'Replace the kitchen faucet';
const ADDRESS = '48 Pine Ave, Austin, TX';
const DELETE_ERROR = "Couldn't delete. Check your signal and try again.";
const CONFLICT = 'This was changed on another device. Reload to see the latest.';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };

function visit(date: string, purpose: string): VisitResponse {
  return {
    id: `v-${purpose}`,
    date,
    startTime: '09:00:00',
    endTime: '10:00:00',
    purpose,
    version: 0,
  };
}

/** An Active Job, version 2, with a past and a future Visit. */
function activeJob(overrides: Partial<JobResponse> = {}): JobResponse {
  return {
    id: ID,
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
    address: ADDRESS,
    description: DESCRIPTION,
    visits: [visit('2026-11-24', 'Visit Alpha'), visit('2026-11-26', 'Visit Bravo')],
    version: 2,
    canBeDeleted: true,
    hasDraftDocuments: false,
    hasExpenses: false,
    expenses: [],
    expensesTotal: 0,
    estimate: undefined,
    invoice: undefined,
    ...overrides,
  };
}

function canceledJob(version: number): JobResponse {
  return activeJob({
    status: JobStatus.Canceled,
    canceledOn: '2026-11-25',
    version,
    canBeDeleted: false,
  });
}

/** No connection: the generated client throws a `SwaggerException` with status 0. */
function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

function problem(status: number, code: string, extra: Record<string, unknown> = {}): unknown {
  return { type: 't', title: 'x', status, code, ...extra };
}

function changedElsewhere(): unknown {
  return problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere);
}

function notFound(): unknown {
  return problem(404, ApiProblemDetailsCode.Resource_not_found);
}

/** A Job rule the server refused: `400 validation.failed` with the rule's code on `id`. */
function refused(code: ApiFieldErrorCode): unknown {
  return problem(400, ApiProblemDetailsCode.Validation_failed, { errors: [{ field: 'id', code }] });
}

/** Stands in for `ProviderShell`: the real header over the routed screen, and the shell's history service. */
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

describe('JobPage: Delete job', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let update: ReturnType<
    typeof vi.fn<(id: string, body: UpdateJobRequest) => Observable<JobResponse>>
  >;
  let deleteJob: ReturnType<typeof vi.fn<(id: string) => Observable<void>>>;
  let cancel: ReturnType<typeof vi.fn<(id: string, version: number) => Observable<JobResponse>>>;
  let moveToActive: ReturnType<
    typeof vi.fn<(id: string, version: number) => Observable<JobResponse>>
  >;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: Other } : route,
  );

  beforeEach(async () => {
    get = vi.fn();
    update = vi.fn();
    deleteJob = vi.fn();
    cancel = vi.fn();
    moveToActive = vi.fn();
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
            ],
          },
        ]),
        {
          provide: JobService,
          useValue: {
            get,
            update,
            delete: deleteJob,
            cancel,
            moveToActive,
            visitsOn: () => of([]),
          },
        },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
    location = TestBed.inject(Location) as SpyLocation;
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
  });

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

  /** Lets the router handle a popstate: it reacts to it in a `setTimeout`. */
  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  /** Opens the Job screen with `job` from `from`, and lets the read finish. */
  async function open(job: JobResponse, from = '/customers'): Promise<void> {
    await harness.navigateByUrl(from);
    get.mockReset();
    update.mockReset();
    deleteJob.mockReset();
    cancel.mockReset();
    get.mockReturnValue(of(job));
    await harness.navigateByUrl(`/jobs/${ID}`);
    await settle();
  }

  function named(scope: ParentNode | null, name: string): HTMLElement | null {
    return (
      [...(scope?.querySelectorAll<HTMLElement>('a, button') ?? [])].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  /** Taps the control; a missing one fails here, by name, not with a TypeError. */
  async function tap(element: HTMLElement | null, name: string): Promise<void> {
    expect(element, name).not.toBeNull();
    element!.click();
    await settle();
  }

  function moreActions(): HTMLElement | null {
    return named(header(), 'More actions');
  }

  /** The Job menu: the sheet named by the Job description shown. */
  function menu(description = DESCRIPTION): HTMLElement | null {
    return findDialogIn(document, description);
  }

  async function openMenu(description = DESCRIPTION): Promise<void> {
    await tap(moreActions(), 'More actions');
    expect(menu(description), 'Job menu').not.toBeNull();
  }

  /** The menu's own buttons, top to bottom, without the sheet's ✕. */
  function menuActions(description = DESCRIPTION): string[] {
    return [...(menu(description)?.querySelectorAll<HTMLElement>('button') ?? [])]
      .map(accessibleName)
      .filter((name) => name !== 'Close');
  }

  function toasts(): ToastService {
    return harness.routeDebugElement!.injector.get(ToastService);
  }

  function showsNoBanner(): void {
    const whole = text(root());
    expect(whole).not.toContain(DELETE_ERROR);
    expect(whole).not.toContain(CONFLICT);
    expect(named(root(), 'Try again')).toBeNull();
    expect(named(root(), 'Reload')).toBeNull();
  }

  const DELETE_TITLE = 'Delete this job?';

  function deleteDialog(): HTMLElement | null {
    return (
      [...document.querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === DELETE_TITLE,
      ) ?? null
    );
  }

  function anyConfirmDialog(): boolean {
    return document.querySelector('[role="alertdialog"]') !== null;
  }

  /** **…** › Delete job: the dialog asks. */
  async function askToDelete(): Promise<void> {
    await openMenu();
    await tap(named(menu(), 'Delete job'), 'Delete job in the menu');
    expect(deleteDialog(), DELETE_TITLE).not.toBeNull();
  }

  /** **…** › Delete job › Delete job in the dialog. */
  async function deleteTheJob(): Promise<void> {
    await askToDelete();
    await tap(named(deleteDialog(), 'Delete job'), 'Delete job in the dialog');
  }

  it('the menu of an Active Job has Edit, Delete job, Cancel job and Back to job; Delete job is left out when the Job cannot be deleted', async () => {
    await open(activeJob());
    await openMenu();
    expect(menuActions()).toEqual(['Edit', 'Delete job', 'Cancel job', 'Back to job']);

    await open(activeJob({ canBeDeleted: false }));
    await openMenu();
    expect(menuActions()).toEqual(['Edit', 'Cancel job', 'Back to job']);

    await open(canceledJob(2));
    await openMenu();
    expect(menuActions()).toEqual(['Move to Active', 'Back to job']);
  });

  it('Delete job in the menu closes it and asks "Delete this job?" with Keep job first and focused, sending nothing yet', async () => {
    await open(activeJob());

    await askToDelete();

    expect(menu()).toBeNull();
    const dialog = deleteDialog()!;
    expect([...dialog.querySelectorAll('button')].map(accessibleName)).toEqual([
      'Keep job',
      'Delete job',
    ]);
    expect(document.activeElement).toBe(named(dialog, 'Keep job'));
    expect(deleteJob).not.toHaveBeenCalled();
  });

  it.each([
    ['neither drafts nor expenses', false, false, null],
    ['drafts only', true, false, 'Its draft documents will be deleted too.'],
    ['expenses only', false, true, 'Its expenses will be deleted too.'],
    ['drafts and expenses', true, true, 'Its draft documents and expenses will be deleted too.'],
  ])(
    'for a Job with %s the dialog has the title and the matching sentence, or none',
    async (_, hasDraftDocuments, hasExpenses, sentence) => {
      await open(activeJob({ hasDraftDocuments, hasExpenses }));

      await askToDelete();

      const dialog = deleteDialog()!;
      const described = dialog.getAttribute('aria-describedby');
      if (sentence === null) {
        expect(described).toBeNull();
        expect(text(dialog)).toBe(`${DELETE_TITLE} Keep job Delete job`);
      } else {
        expect(text(document.getElementById(described!)!)).toBe(sentence);
      }
    },
  );

  it('Keep job, Esc and a tap outside close the dialog with nothing sent', async () => {
    const ways: [string, () => void][] = [
      ['Keep job', () => named(deleteDialog(), 'Keep job')!.click()],
      [
        'Esc',
        () =>
          deleteDialog()!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
          ),
      ],
      [
        'a tap outside',
        () =>
          deleteDialog()!
            .closest('app-confirm-dialog')!
            .querySelector<HTMLElement>('.scrim')!
            .click(),
      ],
    ];

    for (const [way, close] of ways) {
      await open(activeJob());
      await askToDelete();

      close();
      await settle();

      expect(anyConfirmDialog(), way).toBe(false);
      expect(deleteJob, way).not.toHaveBeenCalled();
      expect(url(), way).toBe(`/jobs/${ID}`);
    }
  });

  it('Delete job sends the delete once, with no version; coming from the Jobs list it goes back to it, with no toast', async () => {
    await open(activeJob(), '/jobs');
    deleteJob.mockReturnValue(of(undefined));
    const toast = vi.spyOn(toasts(), 'show');
    const back = vi.spyOn(location, 'back');

    await deleteTheJob();
    await settleAfterBack();

    expect(deleteJob).toHaveBeenCalledExactlyOnceWith(ID);
    expect(back).toHaveBeenCalledOnce();
    expect(url()).toBe('/jobs');
    expect(text(root())).toContain('Other screen');
    expect(anyConfirmDialog()).toBe(false);
    expect(toast).not.toHaveBeenCalled();

    // The deleted Job is not behind the Jobs list.
    location.back();
    await settleAfterBack();
    expect(url()).not.toBe(`/jobs/${ID}`);
  });

  it('coming from anywhere else, Delete job opens the Jobs list in place of the Job, so Back never returns to it', async () => {
    await open(activeJob(), '/customers');
    deleteJob.mockReturnValue(of(undefined));
    const back = vi.spyOn(location, 'back');

    await deleteTheJob();
    await settleAfterBack();

    expect(back).not.toHaveBeenCalled();
    expect(url()).toBe('/jobs');
    expect(location.urlChanges.at(-1)).toBe('replace: /jobs');

    location.back();
    await settleAfterBack();

    expect(url()).toBe('/customers');
  });

  it('a Job already gone (404) counts as deleted: the Jobs list opens', async () => {
    for (const gone of [notFound, () => new SwaggerException('x', 404, '', {}, null)]) {
      await open(activeJob(), '/jobs');
      deleteJob.mockReturnValue(throwError(gone));

      await deleteTheJob();
      await settleAfterBack();

      expect(url()).toBe('/jobs');
      expect(get).toHaveBeenCalledOnce();
    }
  });

  it.each([
    ['no signal', offline],
    ['a 500', () => problem(500, ApiProblemDetailsCode.Server_unexpected)],
  ])(
    'with %s the dialog closes and "Couldn\'t delete" shows with Try again, which sends the same delete with no dialog',
    async (_, error) => {
      await open(activeJob(), '/jobs');
      deleteJob.mockReturnValueOnce(throwError(error)).mockReturnValueOnce(of(undefined));

      await deleteTheJob();

      expect(anyConfirmDialog()).toBe(false);
      expect(url()).toBe(`/jobs/${ID}`);
      const banner = document.activeElement?.closest('app-banner');
      expect(banner ? text(banner) : '').toContain(DELETE_ERROR);
      expect(text(root())).not.toContain('Nothing you typed is lost.');

      await tap(named(root(), 'Try again'), 'Try again');
      await settleAfterBack();

      expect(anyConfirmDialog()).toBe(false);
      expect(deleteJob).toHaveBeenCalledTimes(2);
      expect(deleteJob).toHaveBeenLastCalledWith(ID);
      expect(url()).toBe('/jobs');
    },
  );

  it('when the Job was changed on another device (409, also bare) the dialog closes and the conflict banner shows with Reload, which reads the Job again', async () => {
    const cases: [string, () => unknown][] = [
      ['a 409', changedElsewhere],
      ['a bare 409', () => new SwaggerException('x', 409, '', {}, null)],
    ];

    for (const [name, error] of cases) {
      await open(activeJob());
      deleteJob.mockReturnValue(throwError(error));

      await deleteTheJob();

      expect(anyConfirmDialog(), name).toBe(false);
      expect(url(), name).toBe(`/jobs/${ID}`);
      expect(text(root()), name).toContain(CONFLICT);
      expect(named(root(), 'Try again'), name).toBeNull();
      expect(get, name).toHaveBeenCalledOnce();

      get.mockReturnValue(of(canceledJob(3)));
      await tap(named(root(), 'Reload'), 'Reload');

      expect(get, name).toHaveBeenCalledTimes(2);
      expect(text(root()), name).toContain('Canceled');
      showsNoBanner();
    }
  });

  // Design Note 3.7-T3 (load error on all screens): a failed read after Reload is a failed load of the screen.
  it('when Reload after a conflict fails to read the Job, the centred load error shows, with no banner; Try again reads it again', async () => {
    await open(activeJob());
    deleteJob.mockReturnValue(throwError(changedElsewhere));
    await deleteTheJob();
    get.mockReturnValue(throwError(() => new SwaggerException('x', 0, '', {}, null)));

    await tap(named(root(), 'Reload'), 'Reload');

    expect(shownLoadError(root())).toEqual(CENTRED_LOAD_ERROR);
    // The error replaced what had the focus: the screen keeps it, not `<body>`.
    expect(document.activeElement).toBe(root().querySelector('app-screen-state'));
    expect(url()).toBe(`/jobs/${ID}`);

    get.mockReturnValue(of(canceledJob(3)));
    await tap(loadErrorTryAgain(root()), 'Try again');

    expect(get).toHaveBeenCalledTimes(3);
    expect(root().querySelector('app-load-error')).toBeNull();
    expect(text(root())).toContain('Canceled');
    showsNoBanner();
  });

  it('when the server refuses the delete (job.cannot_be_deleted, job.locked, job.completed_locked) the Job is read again and an amber banner says why', async () => {
    const cases: [ApiFieldErrorCode, string][] = [
      [ApiFieldErrorCode.Job_cannot_be_deleted, "This job can't be deleted anymore."],
      [ApiFieldErrorCode.Job_locked, "This job can't be changed now."],
      [ApiFieldErrorCode.Job_completed_locked, "This job is completed and can't be changed."],
    ];

    for (const [code, reason] of cases) {
      await open(activeJob());
      deleteJob.mockReturnValue(throwError(refused(code)));
      get.mockReturnValue(of(canceledJob(3)));

      await deleteTheJob();

      expect(anyConfirmDialog(), code).toBe(false);
      expect(get, code).toHaveBeenCalledTimes(2);
      expect(url(), code).toBe(`/jobs/${ID}`);
      expect(text(root()), code).toContain('Canceled');
      const banner = root().querySelector('app-banner');
      expect(banner?.classList.contains('banner-warning'), code).toBe(true);
      expect(banner ? text(banner) : '', code).toContain(reason);
      expect(named(root(), 'Try again'), code).toBeNull();
      expect(named(root(), 'Reload'), code).toBeNull();

      // The menu shows what is allowed now.
      await openMenu();
      expect(menuActions(), code).toEqual(['Move to Active', 'Back to job']);
    }
  });

  it('when the Jobs list does not open after the delete, the screen says the Job no longer exists, with no second back', async () => {
    await open(activeJob());
    deleteJob.mockReturnValue(of(undefined));
    const history = harness.routeDebugElement!.injector.get(AppHistoryService);
    const backTo = vi.spyOn(history, 'backTo').mockResolvedValue(false);

    await deleteTheJob();
    await settle();

    expect(backTo).toHaveBeenCalledWith('/jobs');
    expect(url()).toBe(`/jobs/${ID}`);
    expect(text(root())).toContain('This job no longer exists.');
    expect(named(root(), 'Back to jobs')).toBeNull();
    expect(moreActions()).toBeNull();
  });

  it('while the delete is on its way, a second tap on Delete job or on **…** sends nothing', async () => {
    await open(activeJob(), '/jobs');
    const answer = new Subject<void>();
    deleteJob.mockReturnValue(answer);

    await deleteTheJob();
    // The dialog stays, busy, until the answer is in.
    expect(deleteDialog()).not.toBeNull();
    await tap(named(deleteDialog(), 'Delete job'), 'Delete job again');
    await tap(moreActions(), 'More actions while deleting');

    expect(deleteJob).toHaveBeenCalledOnce();
    expect(menu()).toBeNull();

    answer.next();
    answer.complete();
    await settleAfterBack();

    expect(deleteJob).toHaveBeenCalledOnce();
    expect(url()).toBe('/jobs');
  });

  it('an answer that comes after the Job screen is left changes nothing', async () => {
    for (const late of [
      (answer: Subject<void>) => answer.error(offline()),
      (answer: Subject<void>) => {
        answer.next();
        answer.complete();
      },
    ]) {
      await open(activeJob());
      const answer = new Subject<void>();
      deleteJob.mockReturnValue(answer);
      await deleteTheJob();

      await harness.navigateByUrl('/customers');
      const before = location.urlChanges.length;
      late(answer);
      await settleAfterBack();

      expect(url()).toBe('/customers');
      expect(location.urlChanges.length).toBe(before);
      expect(text(root())).toContain('Other screen');
      showsNoBanner();
    }
  });
});
