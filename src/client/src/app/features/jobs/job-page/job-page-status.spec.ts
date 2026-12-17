import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import {
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  EstimateStatus,
  EstimateSummaryResponse,
  InvoiceStatus,
  InvoiceSummaryResponse,
  JobResponse,
  JobStatus,
  SwaggerException,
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
import { forceDate, pickDate } from '../../../shared/ui/date-field/date-field.testing';
import { forceTime, pickTime } from '../../../shared/ui/time-field/time-field.testing';

/*
 * Cancel job and Move to Active on the Job screen (Design Note 3.5-T2b, section 4.1; `layouts/job-status/`), with the
 * real screen header and the real parts, as `job-page.spec.ts` of 3.4-T1b, whose setup is copied here so that spec is
 * left as it is. The server is stubbed at `JobService` (`get`, `cancel`, `moveToActive`). These tests pin the change of
 * status only: what a Job loaded as Completed or Canceled shows is pinned by `job-page.spec.ts`. The status word is read
 * right of "Created MM/DD/YYYY", never from a colour. "Now" is Wed, 11/25/2026, 9:00 AM.
 *
 * Red by design until 3.5-T2c (and 3.4-T1c, which builds the page).
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const DESCRIPTION = 'Replace the kitchen faucet';
const SAVE_ERROR = "Couldn't save. Check your signal and try again.";
const CONFLICT = 'This was changed on another device. Reload to see the latest.';
const CONFIRM_TITLE = 'Cancel this job?';
const CONFIRM_TEXT = 'Its estimate and invoice will be canceled too.';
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
    estimate: undefined,
    invoice: undefined,
    customer: {
      id: 'c-oak-lane',
      name: 'Oak Lane Rentals',
      email: 'office@oaklane.example.com',
      phone: '5552345678',
    },
    address: '48 Pine Ave, Austin, TX',
    description: DESCRIPTION,
    visits: [visit('2026-11-24', 'Visit Alpha'), visit('2026-11-26', 'Visit Bravo')],
    version: 2,
    canBeDeleted: true,
    hasDraftDocuments: false,
    hasExpenses: false,
    expenses: [],
    expensesTotal: 0,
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

function completedJob(version: number): JobResponse {
  return activeJob({
    status: JobStatus.Completed,
    paidOn: '2026-11-24',
    version,
    canBeDeleted: false,
  });
}

/** No connection: the generated client throws a `SwaggerException` with status 0. */
function offline(): unknown {
  return new SwaggerException('x', 0, '', {}, null);
}

function changedElsewhere(): unknown {
  return {
    type: 't',
    title: 'x',
    status: 409,
    code: ApiProblemDetailsCode.Resource_changed_elsewhere,
  };
}

/** A status rule the server refused: `400 validation.failed` with the rule's code on `id` (Design Note 3.5-T1b). */
function refused(code: ApiFieldErrorCode): unknown {
  return {
    type: 't',
    title: 'x',
    status: 400,
    code: ApiProblemDetailsCode.Validation_failed,
    errors: [{ field: 'id', code }],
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

type JobCall = (id: string, version: number) => Observable<JobResponse>;

describe('JobPage: Cancel job and Move to Active', () => {
  let harness: RouterTestingHarness;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let cancel: ReturnType<typeof vi.fn<JobCall>>;
  let moveToActive: ReturnType<typeof vi.fn<JobCall>>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: Other } : route,
  );

  beforeEach(async () => {
    get = vi.fn();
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
        { provide: JobService, useValue: { get, cancel, moveToActive } },
        { provide: VISIT_NOW, useValue: () => NOW },
      ],
    });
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

  /** Opens the Job screen with `job` and lets the read finish; leaves the screen first, so each loop starts fresh. */
  async function open(job: JobResponse): Promise<void> {
    await harness.navigateByUrl('/customers');
    get.mockReset();
    cancel.mockReset();
    moveToActive.mockReset();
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

  /** The Job menu: the sheet named by the Job description. */
  function menu(): HTMLElement | null {
    return findDialogIn(document, DESCRIPTION);
  }

  function confirmDialog(): HTMLElement | null {
    return (
      [...document.querySelectorAll<HTMLElement>('[role="alertdialog"]')].find(
        (candidate) => accessibleName(candidate) === CONFIRM_TITLE,
      ) ?? null
    );
  }

  function anyConfirmDialog(): boolean {
    return document.querySelector('[role="alertdialog"]') !== null;
  }

  /** The status word right of "Created 11/18/2026" on the Job card. */
  function shownStatus(): string | undefined {
    return /Created 11\/18\/2026\W*(Active|Completed|Canceled)/.exec(text(root()))?.[1];
  }

  /** The accessible name of the Estimate row: number, Created date, Total and status word. */
  function estimateRow(): string | undefined {
    const row = [...root().querySelectorAll<HTMLElement>('a, button')].find((candidate) =>
      accessibleName(candidate).startsWith('Estimate E-0001'),
    );
    return row ? accessibleName(row) : undefined;
  }

  function invoiceRow(): string | undefined {
    const row = [...root().querySelectorAll<HTMLElement>('a, button')].find((candidate) =>
      accessibleName(candidate).startsWith('Invoice I-0001'),
    );
    return row ? accessibleName(row) : undefined;
  }

  function addVisit(): HTMLElement | null {
    return named(root(), 'Add visit');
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

  async function openMenu(): Promise<void> {
    await tap(moreActions(), 'More actions');
    expect(menu(), 'Job menu').not.toBeNull();
  }

  /** **…** › Cancel job › Cancel job in the dialog. */
  async function cancelJob(): Promise<void> {
    await openMenu();
    await tap(named(menu(), 'Cancel job'), 'Cancel job in the menu');
    await tap(named(confirmDialog(), 'Cancel job'), 'Cancel job in the dialog');
  }

  /** **…** › Move to Active. */
  async function moveJobToActive(): Promise<void> {
    await openMenu();
    await tap(named(menu(), 'Move to Active'), 'Move to Active');
  }

  interface StatusAction {
    readonly name: string;
    readonly from: JobResponse;
    readonly to: JobResponse;
    readonly call: () => ReturnType<typeof vi.fn<JobCall>>;
    readonly run: () => Promise<void>;
  }

  const ACTIONS: readonly StatusAction[] = [
    {
      name: 'Cancel job',
      from: activeJob(),
      to: canceledJob(3),
      call: () => cancel,
      run: cancelJob,
    },
    {
      name: 'Move to Active',
      from: canceledJob(2),
      to: activeJob({ version: 3 }),
      call: () => moveToActive,
      run: moveJobToActive,
    },
  ];

  it('**…** opens the Job menu named by the description, and Back to job closes it with nothing sent', async () => {
    await open(activeJob());

    await openMenu();
    await tap(named(menu(), 'Back to job'), 'Back to job');

    expect(menu()).toBeNull();
    expect(cancel).not.toHaveBeenCalled();
    expect(moveToActive).not.toHaveBeenCalled();
    expect(shownStatus()).toBe('Active');
  });

  it('Cancel job in the menu closes it and asks "Cancel this job?" with Keep job first, sending nothing yet', async () => {
    await open(activeJob());

    await openMenu();
    await tap(named(menu(), 'Cancel job'), 'Cancel job in the menu');

    expect(menu()).toBeNull();
    const dialog = confirmDialog();
    expect(dialog, CONFIRM_TITLE).not.toBeNull();
    expect(text(dialog!)).toContain(CONFIRM_TEXT);
    expect([...dialog!.querySelectorAll('button')].map(accessibleName)).toEqual([
      'Keep job',
      'Cancel job',
    ]);
    expect(cancel).not.toHaveBeenCalled();
  });

  it('Keep job closes the dialog: nothing is sent and the Job stays Active with Add visit', async () => {
    await open(activeJob());
    await openMenu();
    await tap(named(menu(), 'Cancel job'), 'Cancel job in the menu');

    await tap(named(confirmDialog(), 'Keep job'), 'Keep job');

    expect(anyConfirmDialog()).toBe(false);
    expect(cancel).not.toHaveBeenCalled();
    expect(shownStatus()).toBe('Active');
    expect(addVisit()).not.toBeNull();
  });

  it('Cancel job in the dialog sends the cancel with the version; then the chip is Canceled, Add visit is gone and the Visits still show, with no toast or banner', async () => {
    await open(activeJob());
    cancel.mockReturnValue(of(canceledJob(3)));
    const toast = vi.spyOn(toasts(), 'show');

    await cancelJob();

    expect(cancel).toHaveBeenCalledOnce();
    expect(cancel).toHaveBeenCalledWith(ID, 2);
    expect(anyConfirmDialog()).toBe(false);
    expect(shownStatus()).toBe('Canceled');
    expect(text(root())).toContain('Visit Alpha');
    expect(text(root())).toContain('Visit Bravo');
    expect(addVisit()).toBeNull();
    expect(moreActions()).not.toBeNull();
    expect(toast).not.toHaveBeenCalled();
    showsNoBanner();
    expect(url()).toBe(`/jobs/${ID}`);
    expect(get).toHaveBeenCalledOnce();
  });

  it('Move to Active sends the move at once with no dialog; then the chip is Active and Add visit is back, with no toast or banner', async () => {
    await open(canceledJob(2));
    moveToActive.mockReturnValue(of(activeJob({ version: 3 })));
    const toast = vi.spyOn(toasts(), 'show');
    expect(addVisit()).toBeNull();

    await moveJobToActive();

    expect(moveToActive).toHaveBeenCalledOnce();
    expect(moveToActive).toHaveBeenCalledWith(ID, 2);
    expect(anyConfirmDialog()).toBe(false);
    expect(menu()).toBeNull();
    expect(shownStatus()).toBe('Active');
    expect(addVisit()).not.toBeNull();
    expect(toast).not.toHaveBeenCalled();
    showsNoBanner();
    expect(get).toHaveBeenCalledOnce();
    expect(url()).toBe(`/jobs/${ID}`);
  });

  it('after a cancel, Move to Active sends the version the cancel returned', async () => {
    await open(activeJob());
    cancel.mockReturnValue(of(canceledJob(3)));
    moveToActive.mockReturnValue(of(activeJob({ version: 4 })));

    await cancelJob();
    await moveJobToActive();

    expect(moveToActive).toHaveBeenCalledWith(ID, 3);
    expect(shownStatus()).toBe('Active');
  });

  // Story 4.12 (Design Note 4.12-T1): the Estimate row follows the status from the action's answer, with no other read.
  it('the Estimate row shows Canceled after Cancel job and Pending after Move to Active, with no read of the Job beyond the first', async () => {
    const estimate = (status: EstimateStatus, version: number): EstimateSummaryResponse => ({
      id: 'e-1',
      number: 'E-0001',
      status,
      createdOn: '2026-11-20',
      total: 275,
      version,
    });
    await open(activeJob({ estimate: estimate(EstimateStatus.Approved, 1) }));
    cancel.mockReturnValue(
      of({ ...canceledJob(3), estimate: estimate(EstimateStatus.Canceled, 2) }),
    );
    moveToActive.mockReturnValue(
      of(activeJob({ version: 4, estimate: estimate(EstimateStatus.Draft, 3) })),
    );
    expect(estimateRow()).toBe('Estimate E-0001, Created 11/20/2026, $275.00, Approved');

    await cancelJob();
    expect(estimateRow()).toBe('Estimate E-0001, Created 11/20/2026, $275.00, Canceled');

    await moveJobToActive();
    expect(estimateRow()).toBe('Estimate E-0001, Created 11/20/2026, $275.00, Pending');
    expect(get).toHaveBeenCalledOnce();
  });

  // Story 5.4 (Design Note 5.4-T1): the Invoice row follows the status from the action's answer, with no other read.
  it('the Invoice row shows Canceled after Cancel job and Pending after Move to Active, with no read of the Job beyond the first', async () => {
    const invoice = (status: InvoiceStatus, version: number): InvoiceSummaryResponse => ({
      id: 'i-1',
      number: 'I-0001',
      status,
      createdOn: '2026-11-20',
      subtotal: 275,
      total: 275,
      version,
    });
    await open(activeJob({ invoice: invoice(InvoiceStatus.Pending, 0) }));
    cancel.mockReturnValue(of({ ...canceledJob(3), invoice: invoice(InvoiceStatus.Canceled, 1) }));
    moveToActive.mockReturnValue(
      of(activeJob({ version: 4, invoice: invoice(InvoiceStatus.Pending, 2) })),
    );
    expect(invoiceRow()).toBe('Invoice I-0001, Created 11/20/2026, $275.00, Pending');

    await cancelJob();
    expect(invoiceRow()).toBe('Invoice I-0001, Created 11/20/2026, $275.00, Canceled');

    await moveJobToActive();
    expect(invoiceRow()).toBe('Invoice I-0001, Created 11/20/2026, $275.00, Pending');
    expect(get).toHaveBeenCalledOnce();
  });

  it('with no signal shows "Couldn\'t save" with Try again and keeps the status; Try again sends the same action with no dialog', async () => {
    for (const action of ACTIONS) {
      await open(action.from);
      const call = action.call();
      call.mockReturnValueOnce(throwError(() => offline())).mockReturnValueOnce(of(action.to));
      const before = shownStatus();
      const hadAddVisit = addVisit() !== null;

      expect(before, action.name).toBe(action.from.status);

      await action.run();

      expect(anyConfirmDialog(), action.name).toBe(false);
      expect(menu(), action.name).toBeNull();
      expect(text(root()), action.name).toContain(SAVE_ERROR);
      expect(text(root()), action.name).not.toContain('Nothing you typed is lost.');
      expect(shownStatus(), action.name).toBe(before);
      expect(addVisit() !== null, action.name).toBe(hadAddVisit);

      await tap(named(root(), 'Try again'), `Try again after ${action.name}`);

      expect(anyConfirmDialog(), action.name).toBe(false);
      expect(call, action.name).toHaveBeenCalledTimes(2);
      expect(call.mock.calls[1], action.name).toEqual([ID, 2]);
      expect(shownStatus(), action.name).toBe(action.to.status);
      expect(text(root()), action.name).not.toContain(SAVE_ERROR);
    }
  });

  it('when another device changed the Job shows the conflict banner with Reload and keeps the status; Reload reads the Job again and shows it, even Completed by another device', async () => {
    for (const action of ACTIONS) {
      await open(action.from);
      action.call().mockReturnValue(throwError(() => changedElsewhere()));
      const before = shownStatus();
      // Another device left the Job in the same status with a newer version: the next try sends that version.
      const latest: JobResponse = { ...action.from, version: 7 };

      const hadAddVisit = addVisit() !== null;
      expect(before, action.name).toBe(action.from.status);

      await action.run();

      expect(anyConfirmDialog(), action.name).toBe(false);
      expect(menu(), action.name).toBeNull();
      expect(text(root()), action.name).toContain(CONFLICT);
      expect(shownStatus(), action.name).toBe(before);
      expect(addVisit() !== null, action.name).toBe(hadAddVisit);
      expect(get, action.name).toHaveBeenCalledOnce();

      get.mockReturnValue(of(latest));
      await tap(named(root(), 'Reload'), `Reload after ${action.name}`);

      expect(get, action.name).toHaveBeenCalledTimes(2);
      expect(get, action.name).toHaveBeenLastCalledWith(ID);
      expect(shownStatus(), action.name).toBe(action.from.status);
      expect(text(root()), action.name).not.toContain(CONFLICT);

      action.call().mockReturnValue(of(action.to));
      await action.run();

      expect(action.call(), action.name).toHaveBeenLastCalledWith(ID, 7);
      expect(shownStatus(), action.name).toBe(action.to.status);

      // Another device paid the Job: after Reload it is Completed, and its status can't be changed any more.
      await open(action.from);
      action.call().mockReturnValue(throwError(() => changedElsewhere()));

      await action.run();

      expect(text(root()), action.name).toContain(CONFLICT);

      get.mockReturnValue(of(completedJob(8)));
      await tap(named(root(), 'Reload'), `Reload after ${action.name} on a Job paid elsewhere`);

      expect(get, action.name).toHaveBeenCalledTimes(2);
      expect(shownStatus(), action.name).toBe(JobStatus.Completed);
      expect(moreActions(), action.name).toBeNull();
      expect(addVisit(), action.name).toBeNull();
      showsNoBanner();
    }
  });

  it('when the server refuses the status change (job.completed_locked, job.already_canceled, job.not_canceled) reads the Job again and shows it, with no banner', async () => {
    const cases: [StatusAction, ApiFieldErrorCode, JobResponse][] = [
      [ACTIONS[0], ApiFieldErrorCode.Job_completed_locked, completedJob(5)],
      [ACTIONS[0], ApiFieldErrorCode.Job_already_canceled, canceledJob(5)],
      [ACTIONS[1], ApiFieldErrorCode.Job_not_canceled, activeJob({ version: 5 })],
    ];
    // The server checks the version before the status rule (3.5-T1b), so these three codes come only when the version
    // sent matches: a screen left stale by another device gets the `409` instead. The reload here is a safety net.

    for (const [action, code, latest] of cases) {
      await open(action.from);
      action.call().mockReturnValue(throwError(() => refused(code)));
      // `open` has read the Job; from here a read answers with the latest one, and only the reload reads.
      get.mockReset();
      get.mockReturnValue(of(latest));

      await action.run();

      expect(anyConfirmDialog(), code).toBe(false);
      expect(menu(), code).toBeNull();
      expect(get, code).toHaveBeenCalledOnce();
      expect(get, code).toHaveBeenCalledWith(ID);
      expect(shownStatus(), code).toBe(latest.status);
      expect(moreActions() === null, code).toBe(latest.status === JobStatus.Completed);
      showsNoBanner();
    }
  });

  // Design Note 3.5-T2c, decision 4 (option B1): while a status change is on its way a second tap sends nothing.
  it('while a status change is on its way, a second tap on Cancel job or on **…** sends nothing', async () => {
    for (const action of ACTIONS) {
      await open(action.from);
      const answer = new Subject<JobResponse>();
      action.call().mockReturnValue(answer);

      await action.run();
      if (action.name === 'Cancel job') {
        // The dialog stays, busy, until the answer is in.
        await tap(named(confirmDialog(), 'Cancel job'), 'Cancel job again');
      }
      await tap(moreActions(), 'More actions while saving');

      expect(action.call(), action.name).toHaveBeenCalledOnce();
      expect(menu(), action.name).toBeNull();

      answer.next(action.to);
      answer.complete();
      await settle();

      expect(anyConfirmDialog(), action.name).toBe(false);
      expect(shownStatus(), action.name).toBe(action.to.status);
      expect(action.call(), action.name).toHaveBeenCalledOnce();
    }
  });

  // Design Note 3.5-T2c, decision 4 (option C2, agreed with the developer): a 404 means the Job is gone.
  it('when the Job is gone (404) reads it again and shows "This job no longer exists.", with no banner', async () => {
    const gone = {
      type: 't',
      title: 'x',
      status: 404,
      code: ApiProblemDetailsCode.Resource_not_found,
    };
    for (const action of ACTIONS) {
      await open(action.from);
      action.call().mockReturnValue(throwError(() => gone));
      get.mockReset();
      get.mockReturnValue(throwError(() => gone));

      await action.run();

      expect(get, action.name).toHaveBeenCalledOnce();
      expect(get, action.name).toHaveBeenCalledWith(ID);
      expect(text(root()), action.name).toContain('This job no longer exists.');
      expect(moreActions(), action.name).toBeNull();
      showsNoBanner();
    }
  });

  // Design Note 3.5-T2c, decision 4 (from its code review): only the three status rules reload; the banner the last
  // action caused takes the focus, so a screen reader reads it.
  it(`a 400 that is not a status rule shows "Couldn't save" with no new read, and each banner takes the focus`, async () => {
    const other = {
      type: 't',
      title: 'x',
      status: 400,
      code: ApiProblemDetailsCode.Validation_failed,
      errors: [{ field: 'version', code: ApiFieldErrorCode.Job_locked }],
    };
    // A status rule code on another field is not a status rule either.
    const ruleOnOtherField = {
      ...other,
      errors: [{ field: 'version', code: ApiFieldErrorCode.Job_already_canceled }],
    };
    const failures: [string, () => unknown, string][] = [
      ['another 400', () => other, SAVE_ERROR],
      ['a status rule code on another field', () => ruleOnOtherField, SAVE_ERROR],
      ['no signal', offline, SAVE_ERROR],
      ['a 409', changedElsewhere, CONFLICT],
      ['a bare 409', () => new SwaggerException('x', 409, '', {}, null), CONFLICT],
    ];

    for (const action of ACTIONS) {
      for (const [failure, error, message] of failures) {
        const name = `${action.name}, ${failure}`;
        await open(action.from);
        action.call().mockReturnValue(throwError(error));

        await action.run();

        expect(get, name).toHaveBeenCalledOnce();
        expect(shownStatus(), name).toBe(action.from.status);
        const banner = document.activeElement?.closest('app-banner');
        expect(banner ? text(banner) : '', name).toContain(message);
      }
    }
  });

  // Design Note 3.7-T3 (load error on all screens): a failed read after Reload is a failed load of the screen.
  it('when Reload after a conflict fails to read the Job, the centred load error shows, with no banner; Try again reads it again', async () => {
    await open(activeJob());
    cancel.mockReturnValue(throwError(changedElsewhere));
    await cancelJob();
    get.mockReturnValue(throwError(offline));

    await tap(named(root(), 'Reload'), 'Reload');

    expect(shownLoadError(root())).toEqual(CENTRED_LOAD_ERROR);
    // The error replaced what had the focus: the screen keeps it, not `<body>`.
    expect(document.activeElement).toBe(root().querySelector('app-screen-state'));

    get.mockReturnValue(of(activeJob({ version: 7 })));
    await tap(loadErrorTryAgain(root()), 'Try again');

    expect(get).toHaveBeenCalledTimes(3);
    expect(root().querySelector('app-load-error')).toBeNull();
    expect(shownStatus()).toBe(JobStatus.Active);
    showsNoBanner();
  });

  // Design Note 3.5-T2c, decision 4 (from its review): while the Job is read again, nothing is sent with its old version.
  it('while Reload reads the Job again, **…** and Reload do nothing until the Job is in', async () => {
    await open(activeJob());
    cancel.mockReturnValue(throwError(changedElsewhere));
    await cancelJob();
    const latest = new Subject<JobResponse>();
    get.mockReturnValue(latest);

    // A read on its way keeps the app unstable, so these taps only render (no `whenStable`).
    named(root(), 'Reload')!.click();
    harness.detectChanges();
    expect(named(root(), 'Reload')).toBeNull();
    moreActions()!.click();
    harness.detectChanges();

    expect(menu()).toBeNull();
    expect(get).toHaveBeenCalledTimes(2);

    latest.next(activeJob({ version: 7 }));
    latest.complete();
    await settle();
    await openMenu();

    expect(menu()).not.toBeNull();
  });

  // Design Note 3.5-T2c, decision 4 (from its review): an answer after the Job screen is left changes nothing.
  it('an answer that comes after the Job screen is left shows nothing and throws nothing', async () => {
    for (const late of [
      (answer: Subject<JobResponse>) => answer.error(offline()),
      (answer: Subject<JobResponse>) => answer.next(canceledJob(3)),
    ]) {
      await open(activeJob());
      const answer = new Subject<JobResponse>();
      cancel.mockReturnValue(answer);
      await cancelJob();

      await harness.navigateByUrl('/customers');
      late(answer);
      await settle();

      expect(text(root())).toContain('Other screen');
      showsNoBanner();
    }
  });

  /*
   * Status changes and Visit saves on one screen (3.5-T2c, merged with 3.3-T3). The Visit calls are added to the same
   * `JobService` stub here, so the setup above stays as it is. The Job is Active, version 2, with the past Visit Alpha
   * and the future Visit Bravo; "now" is 11/25/2026, 9:00 AM.
   */
  describe('with the Visit sheet', () => {
    let addVisitCall: ReturnType<typeof vi.fn<JobService['addVisit']>>;
    let updateVisitCall: ReturnType<typeof vi.fn<JobService['updateVisit']>>;
    let deleteVisitCall: ReturnType<typeof vi.fn<JobService['deleteVisit']>>;

    beforeEach(() => {
      addVisitCall = vi.fn();
      updateVisitCall = vi.fn();
      deleteVisitCall = vi.fn();
      Object.assign(TestBed.inject(JobService), {
        addVisit: addVisitCall,
        updateVisit: updateVisitCall,
        deleteVisit: deleteVisitCall,
      });
    });

    /** The Visit sheet (`role="dialog"`), or `null` when it is closed. */
    function visitSheet(): HTMLElement | null {
      return root().querySelector<HTMLElement>('app-visit-sheet [role="dialog"]');
    }

    async function type(name: string, value: string): Promise<void> {
      // Date and the times are our pickers (BUG-014): picked in their dialogs; an empty one is set through the control.
      if (name === 'Date') {
        await (value === '' ? forceDate : pickDate)(visitSheet()!, name, value, settle);
        return;
      }
      if (name === 'Start time' || name === 'End time') {
        await (value === '' ? forceTime : pickTime)(visitSheet()!, name, value, settle);
        return;
      }
      const input = [
        ...(visitSheet()?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
          'input, textarea',
        ) ?? []),
      ].find((candidate) => accessibleName(candidate).startsWith(name));
      expect(input, name).toBeDefined();
      input!.value = value;
      input!.dispatchEvent(new Event('input', { bubbles: true }));
      await settle();
    }

    /** **Add visit**, filled with a Visit today at 10:00 AM, and Save. */
    async function addAVisit(): Promise<void> {
      await tap(addVisit(), 'Add visit');
      await type('Date', '2026-11-25');
      await type('Start time', '10:00');
      await type('End time', '11:00');
      await type('Purpose', 'Visit New');
      await tap(named(visitSheet(), 'Save'), 'Save');
    }

    /** Opens the card of the future Visit Bravo. */
    async function openBravo(): Promise<void> {
      const card =
        [...root().querySelectorAll<HTMLElement>('app-visits-part app-visit-card button')].find(
          (candidate) => text(candidate).includes('Visit Bravo'),
        ) ?? null;
      await tap(card, 'the card of Visit Bravo');
      expect(visitSheet(), 'Visit sheet').not.toBeNull();
    }

    const NEW_VISIT: VisitResponse = {
      ...visit('2026-11-25', 'Visit New'),
      startTime: '10:00:00',
      endTime: '11:00:00',
    };

    it('after Add visit is saved, Cancel job sends the version of the Job raised by 1', async () => {
      await open(activeJob());
      addVisitCall.mockReturnValue(of(NEW_VISIT));
      cancel.mockReturnValue(of(canceledJob(4)));

      await addAVisit();
      expect(visitSheet()).toBeNull();
      await cancelJob();

      expect(cancel).toHaveBeenCalledExactlyOnceWith(ID, 3);
      expect(shownStatus()).toBe('Canceled');
    });

    it('after a Visit is deleted, Cancel job sends the version of the Job raised by 1', async () => {
      await open(activeJob());
      deleteVisitCall.mockReturnValue(of(undefined));
      cancel.mockReturnValue(of(canceledJob(4)));

      await openBravo();
      await tap(named(visitSheet(), 'Delete visit'), 'Delete visit');
      await tap(
        named(root().querySelector<HTMLElement>('[role="alertdialog"]'), 'Delete'),
        'Delete in "Delete this visit?"',
      );
      expect(visitSheet()).toBeNull();
      await cancelJob();

      expect(cancel).toHaveBeenCalledExactlyOnceWith(ID, 3);
    });

    it('after a Visit is edited, Cancel job sends the same version of the Job', async () => {
      await open(activeJob());
      updateVisitCall.mockReturnValue(
        of({ ...visit('2026-11-26', 'Visit Bravo moved'), version: 1 }),
      );
      cancel.mockReturnValue(of(canceledJob(3)));

      await openBravo();
      await type('Purpose', 'Visit Bravo moved');
      await tap(named(visitSheet(), 'Save'), 'Save');
      expect(visitSheet()).toBeNull();
      await cancelJob();

      expect(cancel).toHaveBeenCalledExactlyOnceWith(ID, 2);
    });

    // Design Note 3.7-T3: Reload of the Visit sheet clears the banner of a failed status change, as Edit job's does.
    it('Reload in the Visit sheet clears the banner of an earlier failed status change', async () => {
      await open(activeJob());
      cancel.mockReturnValue(throwError(offline));
      await cancelJob();
      expect(text(root())).toContain(SAVE_ERROR);
      updateVisitCall.mockReturnValue(throwError(changedElsewhere));

      await openBravo();
      await type('Purpose', 'Visit Bravo moved');
      await tap(named(visitSheet(), 'Save'), 'Save');
      get.mockReturnValue(of(activeJob({ version: 5 })));
      await tap(named(visitSheet(), 'Reload'), 'Reload in the Visit sheet');

      expect(visitSheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      showsNoBanner();
    });

    it('**…** does nothing while a Visit save is on its way', async () => {
      await open(activeJob());
      const answer = new Subject<VisitResponse>();
      addVisitCall.mockReturnValue(answer);

      await addAVisit();
      await tap(moreActions(), 'More actions while a Visit is saved');

      expect(menu()).toBeNull();

      answer.next(NEW_VISIT);
      answer.complete();
      await settle();
      expect(visitSheet()).toBeNull();
      await openMenu();

      expect(menu()).not.toBeNull();
    });
  });

  // An older cached client meets a Job status that a newer server added: the screen still opens and shows the neutral
  // chip. The status is neither Active nor Canceled, so the screen offers nothing that depends on a status it does not
  // know: the Visits are read-only, there is no **…** menu and no Add estimate.
  it('with a Job status the client does not know, opens with "Status unavailable" and offers no menu, Add visit or Add estimate', async () => {
    await open(activeJob({ status: 'OnHold' as JobStatus }));

    expect(text(root())).toContain(DESCRIPTION);
    expect(text(root())).toMatch(/Created 11\/18\/2026\W*Status unavailable/);
    expect(text(root())).toContain('Visit Alpha');
    expect(moreActions()).toBeNull();
    expect(addVisit()).toBeNull();
    expect(named(root(), 'Add estimate')).toBeNull();
  });
});
