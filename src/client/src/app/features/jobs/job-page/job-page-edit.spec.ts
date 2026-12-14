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
 * Edit job on the Job screen (Design Note 3.6-T2; `layouts/job-edit/edit_job*`, `job_edited`), with the real screen
 * header, the real Job menu and the real Edit job sheet (`JobForm` with `job`), set up as `job-page-status.spec.ts`.
 * The server is stubbed at `JobService`. The sheet's own rules (fields, errors, banners) are pinned by
 * `job-form-edit.spec.ts`; these tests pin what the page does with it: one history entry, the returned Job, the reads.
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const DESCRIPTION = 'Replace the kitchen faucet';
const ADDRESS = '48 Pine Ave, Austin, TX';
const SAVE_ERROR = "Couldn't save. Check your signal and try again.";
const CONFLICT = 'This was changed on another device. Reload to see the latest.';
const NOT_FOUND = 'This job no longer exists.';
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

describe('JobPage: Edit job', () => {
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

  function toasts(): ToastService {
    return harness.routeDebugElement!.injector.get(ToastService);
  }

  function showsNoBanner(): void {
    const whole = text(root());
    expect(whole).not.toContain(SAVE_ERROR);
    expect(whole).not.toContain(CONFLICT);
    expect(named(root(), 'Try again')).toBeNull();
    expect(named(root(), 'Reload')).toBeNull();
  }

  /** The Edit job sheet, or `null` when it is closed. */
  function editSheet(): HTMLElement | null {
    return findDialogIn(document, 'Edit job');
  }

  function field(name: string): HTMLInputElement | HTMLTextAreaElement {
    const found = [
      ...(editSheet()?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        'input, textarea',
      ) ?? []),
    ].find((candidate) => accessibleName(candidate).startsWith(name));
    if (!found) {
      throw new Error(`No field "${name}"`);
    }
    return found;
  }

  async function type(name: string, value: string): Promise<void> {
    const input = field(name);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  /** **…** › Edit. */
  async function openEdit(): Promise<void> {
    await openMenu();
    await tap(named(menu(), 'Edit'), 'Edit');
    expect(editSheet(), 'Edit job').not.toBeNull();
  }

  /** The Job card: the description and "Created …" with the status. */
  function card(): string {
    return text(root().querySelector('app-job-card')!);
  }

  it('Edit in the menu closes it and opens "Edit job" over the Job, filled from the Job shown, with no Customer or Visits part', async () => {
    await open(activeJob());

    await openEdit();

    expect(menu()).toBeNull();
    expect(url()).toBe(`/jobs/${ID}`);
    expect(field('Address').value).toBe(ADDRESS);
    expect(field('Job description').value).toBe(DESCRIPTION);
    expect(text(editSheet()!)).not.toContain('Visit Alpha');
    expect(text(editSheet()!)).not.toContain('Oak Lane Rentals');
    expect(named(editSheet(), 'Add visit')).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });

  it('Save sends the update once with the version shown; the sheet closes and the screen shows the returned Job, with no toast or new read', async () => {
    await open(activeJob());
    const edited = activeJob({
      description: 'Replace the bathroom faucet',
      address: '9 Elm Ave, Austin, TX',
      version: 3,
    });
    update.mockReturnValue(of(edited));
    const toast = vi.spyOn(toasts(), 'show');

    await openEdit();
    await type('Address', '9 Elm Ave, Austin, TX');
    await type('Job description', 'Replace the bathroom faucet');
    await tap(named(editSheet(), 'Save'), 'Save');

    expect(update).toHaveBeenCalledExactlyOnceWith(ID, {
      description: 'Replace the bathroom faucet',
      address: '9 Elm Ave, Austin, TX',
      version: 2,
    });
    expect(editSheet()).toBeNull();
    expect(card()).toContain('Replace the bathroom faucet');
    expect(text(root())).toContain('9 Elm Ave, Austin, TX');
    expect(text(root())).not.toContain(ADDRESS);
    expect(text(root())).toContain('Visit Alpha');
    expect(toast).not.toHaveBeenCalled();
    expect(get).toHaveBeenCalledOnce();
    showsNoBanner();
    expect(url()).toBe(`/jobs/${ID}`);
  });

  it('after an edit, the menu is named by the new description and Cancel job sends the version the edit returned', async () => {
    await open(activeJob());
    update.mockReturnValue(
      of(activeJob({ description: 'Replace the bathroom faucet', version: 3 })),
    );
    cancel.mockReturnValue(of(canceledJob(4)));

    await openEdit();
    await type('Job description', 'Replace the bathroom faucet');
    await tap(named(editSheet(), 'Save'), 'Save');
    await openMenu('Replace the bathroom faucet');
    await tap(named(menu('Replace the bathroom faucet'), 'Cancel job'), 'Cancel job in the menu');
    await tap(
      named(document.querySelector<HTMLElement>('[role="alertdialog"]'), 'Cancel job'),
      'Cancel job in the dialog',
    );

    expect(cancel).toHaveBeenCalledExactlyOnceWith(ID, 3);
  });

  it('Save with nothing changed closes the sheet and sends nothing', async () => {
    await open(activeJob());

    await openEdit();
    await tap(named(editSheet(), 'Save'), 'Save');

    expect(editSheet()).toBeNull();
    expect(update).not.toHaveBeenCalled();
    expect(card()).toContain(DESCRIPTION);
  });

  it('when another device changed the Job, Reload in the sheet reads the Job again, closes the sheet and shows it', async () => {
    await open(activeJob());
    update.mockReturnValue(throwError(changedElsewhere));

    await openEdit();
    await type('Job description', 'Replace the bathroom faucet');
    await tap(named(editSheet(), 'Save'), 'Save');

    expect(text(editSheet()!)).toContain(CONFLICT);
    expect(get).toHaveBeenCalledOnce();

    get.mockReturnValue(of(activeJob({ description: 'Changed on the other phone', version: 5 })));
    await tap(named(editSheet(), 'Reload'), 'Reload');

    expect(get).toHaveBeenCalledTimes(2);
    expect(editSheet()).toBeNull();
    expect(card()).toContain('Changed on the other phone');
    showsNoBanner();
  });

  // Design Note 3.7-T3 (load error on all screens): a failed read after Reload is a failed load of the screen.
  it('when Reload in the sheet fails to read the Job, the sheet closes and the centred load error shows, with no banner; Try again reads it again', async () => {
    await open(activeJob());
    update.mockReturnValue(throwError(changedElsewhere));
    await openEdit();
    await type('Job description', 'Replace the bathroom faucet');
    await tap(named(editSheet(), 'Save'), 'Save');
    get.mockReturnValue(throwError(() => new SwaggerException('x', 0, '', {}, null)));

    await tap(named(editSheet(), 'Reload'), 'Reload');

    expect(editSheet()).toBeNull();
    expect(shownLoadError(root())).toEqual(CENTRED_LOAD_ERROR);
    // The error replaced what had the focus: the screen keeps it, not `<body>`.
    expect(document.activeElement).toBe(root().querySelector('app-screen-state'));

    get.mockReturnValue(of(activeJob({ description: 'Changed on the other phone', version: 5 })));
    await tap(loadErrorTryAgain(root()), 'Try again');

    expect(get).toHaveBeenCalledTimes(3);
    expect(root().querySelector('app-load-error')).toBeNull();
    expect(card()).toContain('Changed on the other phone');
    showsNoBanner();
  });

  it('when the Job is locked (job.locked, job.completed_locked) the sheet closes and the Job is read again, with no banner', async () => {
    for (const code of [ApiFieldErrorCode.Job_locked, ApiFieldErrorCode.Job_completed_locked]) {
      await open(activeJob());
      update.mockReturnValue(throwError(() => refused(code)));
      await openEdit();
      get.mockReturnValue(of(canceledJob(5)));

      await type('Job description', 'Replace the bathroom faucet');
      await tap(named(editSheet(), 'Save'), 'Save');

      expect(editSheet(), code).toBeNull();
      expect(get, code).toHaveBeenCalledTimes(2);
      expect(card(), code).toContain('Canceled');
      showsNoBanner();
    }
  });

  it('when the Job is gone (404) the sheet closes and the screen says "This job no longer exists."', async () => {
    await open(activeJob());
    update.mockReturnValue(throwError(notFound));
    await openEdit();
    get.mockReturnValue(throwError(notFound));

    await type('Job description', 'Replace the bathroom faucet');
    await tap(named(editSheet(), 'Save'), 'Save');

    expect(editSheet()).toBeNull();
    expect(text(root())).toContain(NOT_FOUND);
    expect(moreActions()).toBeNull();
  });

  /** **…** › Cancel job › Cancel job, answered by a server error: "Couldn't save…" with Try again on the screen. */
  async function failCancel(): Promise<void> {
    cancel.mockReturnValue(throwError(() => problem(500, ApiProblemDetailsCode.Server_unexpected)));
    await openMenu();
    await tap(named(menu(), 'Cancel job'), 'Cancel job in the menu');
    await tap(
      named(document.querySelector<HTMLElement>('[role="alertdialog"]'), 'Cancel job'),
      'Cancel job in the dialog',
    );
    expect(text(root())).toContain(SAVE_ERROR);
    expect(named(root(), 'Try again')).not.toBeNull();
  }

  it('a saved edit clears the banner of an earlier failed status change', async () => {
    await open(activeJob());
    await failCancel();
    update.mockReturnValue(
      of(activeJob({ description: 'Replace the bathroom faucet', version: 3 })),
    );

    await openEdit();
    await type('Job description', 'Replace the bathroom faucet');
    await tap(named(editSheet(), 'Save'), 'Save');

    expect(editSheet()).toBeNull();
    expect(card()).toContain('Replace the bathroom faucet');
    showsNoBanner();
  });

  it('Reload in the sheet clears the banner of an earlier failed status change', async () => {
    await open(activeJob());
    await failCancel();
    update.mockReturnValue(throwError(changedElsewhere));

    await openEdit();
    await type('Job description', 'Replace the bathroom faucet');
    await tap(named(editSheet(), 'Save'), 'Save');
    expect(text(editSheet()!)).toContain(CONFLICT);
    get.mockReturnValue(of(activeJob({ description: 'Changed on the other phone', version: 5 })));
    await tap(named(editSheet(), 'Reload'), 'Reload');

    expect(editSheet()).toBeNull();
    expect(card()).toContain('Changed on the other phone');
    showsNoBanner();
  });

  it('Back with the sheet open closes it and stays on the Job, and the next Back leaves the Job', async () => {
    await open(activeJob());
    await openEdit();

    location.back();
    await settleAfterBack();

    expect(editSheet()).toBeNull();
    expect(url()).toBe(`/jobs/${ID}`);
    expect(card()).toContain(DESCRIPTION);

    location.back();
    await settleAfterBack();

    expect(url()).toBe('/customers');
  });

  it('Back after typing asks "Discard changes?" first and keeps the sheet and what was typed', async () => {
    await open(activeJob());
    await openEdit();
    await type('Job description', 'Typed');

    location.back();
    await settleAfterBack();

    expect(editSheet()).not.toBeNull();
    expect(editSheet()!.querySelector('[role="alertdialog"]')).not.toBeNull();
    expect(url()).toBe(`/jobs/${ID}`);
    expect(field('Job description').value).toBe('Typed');
  });

  it('closing the sheet with ✕ gives its history entry back: the next Back leaves the Job', async () => {
    await open(activeJob());
    await openEdit();

    await tap(named(editSheet(), 'Close'), 'Close');
    await settleAfterBack();
    expect(editSheet()).toBeNull();

    location.back();
    await settleAfterBack();

    expect(url()).toBe('/customers');
  });

  it('an edit answer that comes after the Job screen is left changes nothing', async () => {
    await open(activeJob());
    const answer = new Subject<JobResponse>();
    update.mockReturnValue(answer);

    await openEdit();
    await type('Job description', 'Replace the bathroom faucet');
    await tap(named(editSheet(), 'Save'), 'Save');
    expect(update).toHaveBeenCalledOnce();

    await harness.navigateByUrl('/customers');
    answer.next(activeJob({ description: 'Replace the bathroom faucet', version: 3 }));
    answer.complete();
    await settle();

    expect(text(root())).toContain('Other screen');
    expect(editSheet()).toBeNull();
  });
});
