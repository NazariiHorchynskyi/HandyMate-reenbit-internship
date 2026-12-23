import { Location } from '@angular/common';
import { SpyLocation, provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, Routes, provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { ERROR_MESSAGES, SAVE_NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  AddVisitRequest,
  ApiFieldErrorCode,
  ApiProblemDetailsCode,
  DayVisitResponse,
  JobResponse,
  JobStatus,
  SwaggerException,
  UpdateVisitRequest,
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
  loadErrorTryAgain,
  shownLoadError,
  text,
  textOfIds,
} from '../jobs.testing';
import { VISIT_NOW, VisitNow } from '../../../shared/time/visit-now';
import { JobPage } from './job-page';
import { VisitSheet } from '../visit-sheet/visit-sheet';
import { forceDate, pickDate } from '../../../shared/ui/date-field/date-field.testing';
import { fieldValue } from '../../../shared/ui/picker-dialog/picker-dialog.testing';
import { forceTime, pickTime } from '../../../shared/ui/time-field/time-field.testing';

/*
 * Visits on the Job screen (Design Note 3.3-T3, issue 228): the real page with the real header, Visits part and Visit
 * sheet, the server stubbed at `JobService`. "Now" is Wed, 11/25/2026, 9:00 AM. Everything is found by role, accessible
 * name and visible text only; the Visits by their Purpose. Colours and phone focus are not testable in jsdom (manual
 * check).
 */

const NOW: VisitNow = { date: '2026-11-25', time: '09:00' };
const ID = 'job-1';
const TAB = { label: 'Jobs', icon: 'jobs', order: 2 };
const CHANGED = ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere];
const NOT_FOUND = 'This job no longer exists.';

function visit(
  date: string,
  start: string,
  purpose: string,
  overrides: Partial<VisitResponse> = {},
): VisitResponse {
  const end = `${String((Number(start.slice(0, 2)) + 1) % 24).padStart(2, '0')}:00:00`;
  return {
    id: `v-${purpose}`,
    date,
    startTime: `${start}:00`,
    endTime: end,
    purpose,
    version: 0,
    ...overrides,
  };
}

const ALPHA = visit('2026-11-26', '09:00', 'Visit Alpha', { version: 3 });
const BRAVO = visit('2026-11-27', '09:00', 'Visit Bravo');
const CHARLIE = visit('2026-11-28', '09:00', 'Visit Charlie');
const DELTA = visit('2026-11-29', '09:00', 'Visit Delta');
const ECHO = visit('2026-11-30', '09:00', 'Visit Echo');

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
    visits: [ALPHA, BRAVO],
    version: 0,
    canBeDeleted: true,
    hasDraftDocuments: false,
    hasExpenses: false,
    expenses: [],
    expensesTotal: 0,
    ...overrides,
  };
}

function problem(status: number, code: string, errors?: { field: string; code: string }[]) {
  return { type: 't', title: 'x', status, code, errors };
}

function validation(...errors: { field: string; code: string }[]) {
  return problem(400, ApiProblemDetailsCode.Validation_failed, errors);
}

const NO_SIGNAL = () => new SwaggerException('x', 0, '', {}, null);

/** Stands in for `ProviderShell`: the real header over the routed screen. */
@Component({
  selector: 'app-visits-host',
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
  selector: 'app-visits-other',
  template: '<p>Other screen</p>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Other {}

describe('JobPage: Visits', () => {
  let harness: RouterTestingHarness;
  let location: SpyLocation;
  let get: ReturnType<typeof vi.fn<(id: string) => Observable<JobResponse>>>;
  let addVisit: ReturnType<
    typeof vi.fn<(id: string, body: AddVisitRequest) => Observable<VisitResponse>>
  >;
  let updateVisit: ReturnType<
    typeof vi.fn<
      (id: string, visitId: string, body: UpdateVisitRequest) => Observable<VisitResponse>
    >
  >;
  let deleteVisit: ReturnType<typeof vi.fn<(id: string, visitId: string) => Observable<void>>>;
  let visitsOn: ReturnType<typeof vi.fn<(date: string) => Observable<DayVisitResponse[]>>>;

  const jobsRoutes: Routes = JOBS_ROUTES.map((route) =>
    route.path === '' ? { path: '', title: 'Jobs', component: Other } : route,
  );

  beforeEach(async () => {
    get = vi.fn();
    addVisit = vi.fn();
    updateVisit = vi.fn();
    deleteVisit = vi.fn();
    // The Provider's Visits around a date, for the overlap warning: none unless a test says so.
    visitsOn = vi.fn(() => of([]));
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
          useValue: { get, addVisit, updateVisit, deleteVisit, visitsOn },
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

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function settle(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      harness.detectChanges();
      await harness.fixture.whenStable();
    }
  }

  async function settleAfterBack(): Promise<void> {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    await settle();
  }

  /** Opens the Job screen with `loaded` as the Job. */
  async function open(loaded: JobResponse = job()): Promise<void> {
    get.mockReturnValue(of(loaded));
    await harness.navigateByUrl(`/jobs/${ID}`);
    await settle();
  }

  function named(scope: ParentNode, name: string): HTMLElement | null {
    return (
      [...scope.querySelectorAll<HTMLElement>('a, button')].find(
        (candidate) => accessibleName(candidate) === name,
      ) ?? null
    );
  }

  async function tap(scope: ParentNode, name: string): Promise<void> {
    const found = named(scope, name);
    if (!found) {
      throw new Error(`No "${name}" in ${text(scope as Element).slice(0, 100)}`);
    }
    found.click();
    await settle();
  }

  /** The Visit sheet (`role="dialog"`), or `null` when it is closed. */
  function sheet(): HTMLElement | null {
    return root().querySelector<HTMLElement>('app-visit-sheet [role="dialog"]');
  }

  function openSheet(): HTMLElement {
    const found = sheet();
    if (!found) {
      throw new Error('The Visit sheet is not open');
    }
    return found;
  }

  function title(): string {
    return text(openSheet().querySelector('h2')!);
  }

  /** The card of the Visit with `purpose`, in the Visits part. */
  function card(purpose: string): HTMLElement | null {
    return (
      [...root().querySelectorAll<HTMLElement>('app-visits-part app-visit-card button')].find(
        (candidate) => text(candidate).includes(purpose),
      ) ?? null
    );
  }

  async function openCard(purpose: string): Promise<void> {
    const found = card(purpose);
    if (!found) {
      throw new Error(`No card "${purpose}"`);
    }
    found.click();
    await settle();
  }

  function addVisitButton(): HTMLElement | null {
    return named(root(), 'Add visit');
  }

  /** A spy on the toast the host provides: a saved Visit shows no toast. */
  function toastSpy() {
    return vi.spyOn(harness.routeDebugElement!.injector.get(ToastService), 'show');
  }

  function field(name: string): HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement {
    const found = [
      ...openSheet().querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement>(
        'input, textarea, button[aria-haspopup="dialog"]',
      ),
    ].find((candidate) => accessibleName(candidate).startsWith(name));
    if (!found) {
      throw new Error(`No field "${name}"`);
    }
    return found;
  }

  async function type(name: string, value: string): Promise<void> {
    // Date and the times are our pickers (BUG-014): picked in their dialogs; an empty one is set through the control.
    if (name === 'Date') {
      await (value === '' ? forceDate : pickDate)(openSheet(), name, value, settle);
      return;
    }
    if (name === 'Start time' || name === 'End time') {
      await (value === '' ? forceTime : pickTime)(openSheet(), name, value, settle);
      return;
    }
    const input = field(name);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  }

  async function fill(values: { date?: string; start: string; end: string; purpose: string }) {
    if (values.date !== undefined) {
      await type('Date', values.date);
    }
    await type('Start time', values.start);
    await type('End time', values.end);
    await type('Purpose', values.purpose);
  }

  async function save(): Promise<void> {
    await tap(openSheet(), 'Save');
  }

  /** The Purposes in the order the screen shows them. */
  function shownOrder(purposes: readonly string[]): string[] {
    const whole = text(root().querySelector('app-visits-part')!);
    return [...purposes]
      .filter((purpose) => whole.includes(purpose))
      .sort((a, b) => whole.indexOf(a) - whole.indexOf(b));
  }

  function occurrences(purpose: string): number {
    return text(root().querySelector('app-visits-part')!).split(purpose).length - 1;
  }

  /** The banner of the sheet that holds `message`. */
  function banner(message: string): HTMLElement | null {
    return (
      [...openSheet().querySelectorAll<HTMLElement>('app-banner')].find((candidate) =>
        text(candidate).includes(message),
      ) ?? null
    );
  }

  function description(element: Element): string {
    return textOfIds(element.getAttribute('aria-describedby'));
  }

  /** The `version` of the Job the page holds (nothing shows it; the Job actions of 3.5 will send it). */
  function heldJobVersion(): number | undefined {
    const page = harness.fixture.debugElement.query(By.directive(JobPage)).componentInstance as {
      job: { value(): JobResponse | undefined };
    };
    return page.job.value()?.version;
  }

  /** Opens Add visit and fills it with a Visit named `purpose` on today. */
  async function addNew(purpose = 'Visit New'): Promise<void> {
    await tap(root(), 'Add visit');
    await fill({ start: '10:00', end: '11:00', purpose });
  }

  describe('Add', () => {
    it('opens Add visit, sends the Visit once, adds the answer sorted, closes the sheet, reads nothing', async () => {
      await open();
      const added = visit('2026-11-25', '10:00', 'Visit New', { id: 'v-new' });
      addVisit.mockReturnValue(of(added));
      const toast = toastSpy();

      await tap(root(), 'Add visit');
      expect(title()).toBe('New visit');
      await fill({ start: '10:00', end: '11:00', purpose: 'Visit New' });
      await save();

      expect(addVisit).toHaveBeenCalledOnce();
      expect(addVisit).toHaveBeenCalledWith(ID, {
        date: '2026-11-25',
        startTime: '10:00:00',
        endTime: '11:00:00',
        purpose: 'Visit New',
      });
      expect(sheet()).toBeNull();
      expect(shownOrder(['Visit Alpha', 'Visit Bravo', 'Visit New'])).toEqual([
        'Visit New',
        'Visit Alpha',
        'Visit Bravo',
      ]);
      expect(get).toHaveBeenCalledOnce();
      expect(toast).not.toHaveBeenCalled();
      // The focus goes back to Add visit, which opened the sheet.
      expect(document.activeElement).toBe(addVisitButton());
    });

    it('raises the version of the Job on screen by one, as the server does', async () => {
      await open(job({ version: 4 }));
      addVisit.mockReturnValue(of(visit('2026-11-25', '10:00', 'Visit New', { id: 'v-new' })));

      await addNew();
      await save();

      expect(heldJobVersion()).toBe(5);
    });

    it('keeps the version of the Job when the Add fails', async () => {
      await open(job({ version: 4 }));
      addVisit.mockReturnValue(throwError(NO_SIGNAL));

      await addNew();
      await save();

      expect(heldJobVersion()).toBe(4);
    });

    it('hides Add visit once the Job has 5 Visits', async () => {
      await open(job({ visits: [ALPHA, BRAVO, CHARLIE, DELTA] }));
      addVisit.mockReturnValue(of(visit('2026-11-30', '10:00', 'Visit Echo')));
      expect(addVisitButton()).not.toBeNull();

      await tap(root(), 'Add visit');
      await fill({ date: '2026-11-30', start: '10:00', end: '11:00', purpose: 'Visit Echo' });
      await save();

      expect(sheet()).toBeNull();
      expect(occurrences('Visit Echo')).toBe(1);
      expect(addVisitButton()).toBeNull();
      // Add visit is gone at 5: the focus goes to the first card.
      expect(document.activeElement).toBe(card('Visit Alpha'));
    });

    it('never has Delete visit on Add visit', async () => {
      await open();

      await tap(root(), 'Add visit');

      expect(named(openSheet(), 'Delete visit')).toBeNull();
    });
  });

  describe('Edit', () => {
    it('opens Edit visit for the tapped card, sends the Visit with its version, shows the change', async () => {
      await open();
      const changed = visit('2026-11-28', '09:00', 'Visit Alpha moved', {
        id: ALPHA.id,
        version: 4,
      });
      updateVisit.mockReturnValue(of(changed));
      const toast = toastSpy();

      await openCard('Visit Alpha');
      expect(title()).toBe('Edit visit');
      expect(field('Purpose').value).toBe('Visit Alpha');
      await type('Date', '2026-11-28');
      await type('Purpose', 'Visit Alpha moved');
      await save();

      expect(updateVisit).toHaveBeenCalledOnce();
      expect(updateVisit).toHaveBeenCalledWith(ID, ALPHA.id, {
        date: '2026-11-28',
        startTime: '09:00:00',
        endTime: '10:00:00',
        purpose: 'Visit Alpha moved',
        version: 3,
      });
      expect(sheet()).toBeNull();
      expect(shownOrder(['Visit Alpha moved', 'Visit Bravo'])).toEqual([
        'Visit Bravo',
        'Visit Alpha moved',
      ]);
      expect(get).toHaveBeenCalledOnce();
      // The focus goes to the saved Visit's card at its new place (second, after Visit Bravo).
      expect(document.activeElement).toBe(card('Visit Alpha moved'));
      expect(document.activeElement).not.toBe(card('Visit Bravo'));
      expect(toast).not.toHaveBeenCalled();
    });

    it('leaves the version of the Job as it is, because an edit does not raise it on the server', async () => {
      await open(job({ version: 4 }));
      updateVisit.mockReturnValue(of({ ...ALPHA, purpose: 'Visit Alpha 2', version: 4 }));

      await openCard('Visit Alpha');
      await type('Purpose', 'Visit Alpha 2');
      await save();

      expect(heldJobVersion()).toBe(4);
    });

    it('sends the version of the answer on the next edit of the same Visit', async () => {
      await open();
      updateVisit.mockReturnValueOnce(of({ ...ALPHA, purpose: 'Visit Alpha 2', version: 4 }));
      await openCard('Visit Alpha');
      await type('Purpose', 'Visit Alpha 2');
      await save();
      updateVisit.mockReturnValueOnce(of({ ...ALPHA, purpose: 'Visit Alpha 3', version: 5 }));

      await openCard('Visit Alpha 2');
      await type('Purpose', 'Visit Alpha 3');
      await save();

      expect(updateVisit).toHaveBeenLastCalledWith(
        ID,
        ALPHA.id,
        expect.objectContaining({ version: 4 }),
      );
    });

    it('shows Delete visit with more than one Visit and not on the only Visit', async () => {
      await open();
      await openCard('Visit Alpha');
      expect(named(openSheet(), 'Delete visit')).not.toBeNull();
      await tap(openSheet(), 'Close');

      await open(job({ visits: [ALPHA] }));
      await harness.navigateByUrl('/customers');
      await open(job({ visits: [ALPHA] }));
      await openCard('Visit Alpha');

      expect(title()).toBe('Edit visit');
      expect(named(openSheet(), 'Delete visit')).toBeNull();
    });
  });

  describe('Delete', () => {
    it('sends a single DELETE, removes the Visit, brings Add visit back below 5, and reads nothing again', async () => {
      await open(job({ visits: [ALPHA, BRAVO, CHARLIE, DELTA, ECHO] }));
      deleteVisit.mockReturnValue(of(undefined));
      const toast = toastSpy();
      expect(addVisitButton()).toBeNull();

      await openCard('Visit Echo');
      await tap(openSheet(), 'Delete visit');
      const dialog = root().querySelector<HTMLElement>('[role="alertdialog"]')!;
      expect(accessibleName(dialog)).toBe('Delete this visit?');
      await tap(dialog, 'Delete');

      expect(deleteVisit).toHaveBeenCalledOnce();
      expect(deleteVisit).toHaveBeenCalledWith(ID, ECHO.id);
      expect(sheet()).toBeNull();
      expect(card('Visit Echo')).toBeNull();
      expect(card('Visit Delta')).not.toBeNull();
      expect(addVisitButton()).not.toBeNull();
      expect(get).toHaveBeenCalledOnce();
      expect(document.activeElement).toBe(addVisitButton());
      expect(toast).not.toHaveBeenCalled();
    });

    it('takes a 404 as done and leaves the version of the Job as it is', async () => {
      await open(job({ version: 4 }));
      deleteVisit.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );

      await openCard('Visit Bravo');
      await tap(openSheet(), 'Delete visit');
      await tap(root().querySelector<HTMLElement>('[role="alertdialog"]')!, 'Delete');

      expect(sheet()).toBeNull();
      expect(card('Visit Bravo')).toBeNull();
      expect(card('Visit Alpha')).not.toBeNull();
      // This delete changed nothing on the server, so the Job was not raised by it.
      expect(heldJobVersion()).toBe(4);
    });

    it('raises the version of the Job on screen by one, as the server does', async () => {
      await open(job({ version: 4 }));
      deleteVisit.mockReturnValue(of(undefined));

      await openCard('Visit Bravo');
      await tap(openSheet(), 'Delete visit');
      await tap(root().querySelector<HTMLElement>('[role="alertdialog"]')!, 'Delete');

      expect(heldJobVersion()).toBe(5);
    });

    it('closes the dialog first, then shows the sheet busy while the DELETE is on its way', async () => {
      await open();
      const answer = new Subject<void>();
      deleteVisit.mockReturnValue(answer);

      await openCard('Visit Bravo');
      await tap(openSheet(), 'Delete visit');
      await tap(root().querySelector<HTMLElement>('[role="alertdialog"]')!, 'Delete');

      expect(root().querySelector('[role="alertdialog"]')).toBeNull();
      expect(sheet()).not.toBeNull();
      expect((named(openSheet(), 'Save') as HTMLButtonElement).disabled).toBe(true);
      expect((named(openSheet(), 'Cancel') as HTMLButtonElement).disabled).toBe(true);

      answer.next();
      answer.complete();
      await settle();

      expect(sheet()).toBeNull();
      expect(card('Visit Bravo')).toBeNull();
    });

    it('on no signal shows the danger banner, and Try again sends the DELETE again and removes the Visit', async () => {
      await open();
      deleteVisit.mockReturnValueOnce(throwError(NO_SIGNAL));
      deleteVisit.mockReturnValueOnce(of(undefined));

      await openCard('Visit Bravo');
      await tap(openSheet(), 'Delete visit');
      await tap(root().querySelector<HTMLElement>('[role="alertdialog"]')!, 'Delete');

      const failure = banner("Couldn't delete. Check your signal and try again.")!;
      expect(failure).not.toBeNull();
      expect(failure.classList.contains('banner-danger')).toBe(true);
      expect(sheet()).not.toBeNull();
      expect(card('Visit Bravo')).not.toBeNull();

      await tap(failure, 'Try again');

      expect(deleteVisit).toHaveBeenCalledTimes(2);
      expect(deleteVisit.mock.calls[1]).toEqual([ID, BRAVO.id]);
      expect(sheet()).toBeNull();
      expect(card('Visit Bravo')).toBeNull();
      expect(card('Visit Alpha')).not.toBeNull();
    });

    it('shows a plain danger banner for a validation.failed with a field error, no text under a field', async () => {
      await open();
      deleteVisit.mockReturnValue(
        throwError(() => validation({ field: 'date', code: ApiFieldErrorCode.Visit_date_in_past })),
      );

      await openCard('Visit Bravo');
      await tap(openSheet(), 'Delete visit');
      await tap(root().querySelector<HTMLElement>('[role="alertdialog"]')!, 'Delete');

      const failure = banner(ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed])!;
      expect(failure).not.toBeNull();
      expect(failure.classList.contains('banner-danger')).toBe(true);
      expect(failure.querySelector('button')).toBeNull();
      for (const name of ['Date', 'Start time', 'End time', 'Purpose']) {
        expect(description(field(name)), name).toBe('');
      }
      expect(sheet()).not.toBeNull();
      expect(card('Visit Bravo')).not.toBeNull();
    });

    it('shows the amber banner on job.visits_required, and Reload reads the Job and closes the sheet', async () => {
      await open();
      deleteVisit.mockReturnValue(
        throwError(() =>
          validation({ field: 'visits', code: ApiFieldErrorCode.Job_visits_required }),
        ),
      );

      await openCard('Visit Bravo');
      await tap(openSheet(), 'Delete visit');
      await tap(root().querySelector<HTMLElement>('[role="alertdialog"]')!, 'Delete');

      const amber = banner(CHANGED)!;
      expect(amber).not.toBeNull();
      expect(amber.classList.contains('banner-warning')).toBe(true);

      get.mockReturnValue(of(job({ visits: [ALPHA] })));
      await tap(amber, 'Reload');

      expect(sheet()).toBeNull();
      expect(card('Visit Bravo')).toBeNull();
    });
  });

  describe('Read only', () => {
    it('opens a Visit that is over as view only, with no Save and no Delete visit', async () => {
      await open(job({ visits: [visit('2026-11-24', '09:00', 'Visit Past'), BRAVO] }));

      await openCard('Visit Past');

      expect(title()).toBe('Visit');
      expect(named(openSheet(), 'Save')).toBeNull();
      expect(named(openSheet(), 'Delete visit')).toBeNull();
      expect(named(openSheet(), 'Close')).not.toBeNull();
      expect(text(openSheet())).toContain("This visit is over. It can't be changed.");
    });

    it('opens every Visit of a Completed and of a Canceled Job as view only', async () => {
      for (const status of [JobStatus.Completed, JobStatus.Canceled]) {
        await harness.navigateByUrl('/customers');
        await open(
          job({
            status,
            paidOn: status === JobStatus.Completed ? '2026-11-22' : undefined,
            canceledOn: status === JobStatus.Canceled ? '2026-11-22' : undefined,
          }),
        );

        await openCard('Visit Alpha');

        expect(title(), status).toBe('Visit');
        expect(named(openSheet(), 'Save'), status).toBeNull();
        expect(named(openSheet(), 'Delete visit'), status).toBeNull();
        expect(text(openSheet()), status).toContain(
          status === JobStatus.Completed
            ? "This job is completed. Its visits can't be changed."
            : "This job is canceled. Its visits can't be changed.",
        );

        await tap(openSheet(), 'Close');
        expect(sheet(), status).toBeNull();
      }
    });
  });

  describe('Failures', () => {
    it('on no signal shows the danger banner, keeps the values, and Try again adds the Visit once', async () => {
      await open();
      addVisit.mockReturnValueOnce(throwError(NO_SIGNAL));
      addVisit.mockReturnValueOnce(of(visit('2026-11-25', '10:00', 'Visit New', { id: 'v-new' })));

      await addNew();
      await save();

      const failure = banner(SAVE_NETWORK_ERROR_MESSAGE)!;
      expect(failure).not.toBeNull();
      expect(failure.classList.contains('banner-danger')).toBe(true);
      expect(sheet()).not.toBeNull();
      expect(field('Purpose').value).toBe('Visit New');
      expect(fieldValue(field('Start time'))).toBe('10:00');
      expect(card('Visit New')).toBeNull();

      await tap(failure, 'Try again');

      expect(addVisit).toHaveBeenCalledTimes(2);
      expect(addVisit.mock.calls[1]).toEqual(addVisit.mock.calls[0]);
      expect(sheet()).toBeNull();
      expect(occurrences('Visit New')).toBe(1);
    });

    it('Try again after a failed Edit saves what is on screen now, with the same version', async () => {
      await open();
      updateVisit.mockReturnValueOnce(throwError(NO_SIGNAL));
      updateVisit.mockReturnValueOnce(of({ ...ALPHA, purpose: 'Visit Alpha fixed', version: 4 }));
      await openCard('Visit Alpha');
      await type('Purpose', 'Visit Alpha first');
      await save();
      const failure = banner(SAVE_NETWORK_ERROR_MESSAGE)!;
      expect(failure).not.toBeNull();

      await type('Purpose', 'Visit Alpha fixed');
      await tap(failure, 'Try again');

      expect(updateVisit).toHaveBeenCalledTimes(2);
      expect(updateVisit.mock.calls[0][2].purpose).toBe('Visit Alpha first');
      expect(updateVisit.mock.calls[1]).toEqual([
        ID,
        ALPHA.id,
        {
          date: '2026-11-26',
          startTime: '09:00:00',
          endTime: '10:00:00',
          purpose: 'Visit Alpha fixed',
          version: 3,
        },
      ]);
      expect(sheet()).toBeNull();
      expect(card('Visit Alpha fixed')).not.toBeNull();
      expect(card('Visit Alpha first')).toBeNull();
    });

    it('Try again after a failed Add adds the Visit as fixed in the meantime, once', async () => {
      await open();
      addVisit.mockReturnValueOnce(throwError(NO_SIGNAL));
      addVisit.mockImplementationOnce((_id, body) =>
        of({ id: 'v-new', version: 0, ...body } as VisitResponse),
      );
      await addNew();
      await save();
      const failure = banner(SAVE_NETWORK_ERROR_MESSAGE)!;

      await type('End time', '12:00');
      await tap(failure, 'Try again');

      expect(addVisit).toHaveBeenCalledTimes(2);
      expect(addVisit.mock.calls[0][1].endTime).toBe('11:00:00');
      expect(addVisit.mock.calls[1][1]).toEqual({
        date: '2026-11-25',
        startTime: '10:00:00',
        endTime: '12:00:00',
        purpose: 'Visit New',
      });
      expect(sheet()).toBeNull();
      expect(occurrences('Visit New')).toBe(1);
    });

    it('Try again checks the fields again: a field emptied since sends nothing and shows its message', async () => {
      await open();
      addVisit.mockReturnValue(throwError(NO_SIGNAL));
      await addNew();
      await save();
      const failure = banner(SAVE_NETWORK_ERROR_MESSAGE)!;

      await type('Purpose', '');
      await tap(failure, 'Try again');

      expect(addVisit).toHaveBeenCalledOnce();
      expect(description(field('Purpose'))).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Visit_purpose_required],
      );
      expect(sheet()).not.toBeNull();
    });

    // Design Note 3.7-T3: Reload closes the sheet at once, as Edit job does; the Job stays on screen until the answer,
    // dimmed under "Loading the latest…", and nothing on it opens.
    it('closes the sheet at once on Reload, shows "Loading the latest…" and opens nothing while the Job is read, then shows the answer', async () => {
      await harness.navigateByUrl('/customers');
      await open();
      updateVisit.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openCard('Visit Alpha');
      await type('Purpose', 'Visit Alpha mine');
      await save();
      const answer = new Subject<JobResponse>();
      get.mockReturnValue(answer);

      // A read on its way keeps the app unstable, so these taps only render (no `whenStable`).
      named(banner(CHANGED)!, 'Reload')!.click();
      harness.detectChanges();

      expect(get).toHaveBeenCalledTimes(2);
      expect(sheet()).toBeNull();
      expect(card('Visit Alpha')).not.toBeNull();
      expect(text(root().querySelector('[role="status"]')!)).toBe('Loading the latest…');
      expect(root().querySelector('.parts')!.getAttribute('aria-busy')).toBe('true');
      card('Visit Bravo')!.click();
      harness.detectChanges();
      expect(sheet()).toBeNull();
      addVisitButton()!.click();
      harness.detectChanges();
      expect(sheet()).toBeNull();

      answer.next(
        job({ visits: [{ ...ALPHA, purpose: 'Visit Alpha theirs', version: 9 }, BRAVO] }),
      );
      answer.complete();
      await settle();

      expect(get).toHaveBeenCalledTimes(2);
      expect(sheet()).toBeNull();
      expect(card('Visit Alpha theirs')).not.toBeNull();
      expect(text(root().querySelector('[role="status"]')!)).toBe('');
      expect(root().querySelector('.parts')!.getAttribute('aria-busy')).toBeNull();
      expect(document.activeElement).toBe(addVisitButton());

      // The sheet gave its history entry back: one Back leaves the Job.
      location.back();
      await settleAfterBack();
      expect(url()).toBe('/customers');
    });

    // Add visit had the focus when the sheet closed; a Job that comes back Canceled has none, so the first card takes it.
    it('moves the focus to the first card when the Job read after Reload has no Add visit', async () => {
      await open();
      updateVisit.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openCard('Visit Alpha');
      await type('Purpose', 'Visit Alpha mine');
      await save();
      const answer = new Subject<JobResponse>();
      get.mockReturnValue(answer);

      // A read on its way keeps the app unstable, so this tap only renders (no `whenStable`).
      named(banner(CHANGED)!, 'Reload')!.click();
      harness.detectChanges();
      expect(document.activeElement).toBe(addVisitButton());

      answer.next(
        job({ status: JobStatus.Canceled, canceledOn: '2026-11-25', canBeDeleted: false }),
      );
      answer.complete();
      await settle();

      expect(sheet()).toBeNull();
      expect(addVisitButton()).toBeNull();
      expect(document.activeElement).not.toBe(document.body);
      expect(root().querySelector('app-visits-part')!.contains(document.activeElement)).toBe(true);
    });

    it('shows a field code of an Edit under its field, keeps the values, and a fix then Save sends again', async () => {
      await open();
      updateVisit.mockReturnValueOnce(
        throwError(() =>
          validation({ field: 'purpose', code: ApiFieldErrorCode.Visit_purpose_invalid }),
        ),
      );
      updateVisit.mockReturnValueOnce(of({ ...ALPHA, purpose: 'Visit Alpha fixed', version: 4 }));
      await openCard('Visit Alpha');
      await type('Purpose', 'Visit Alpha one line');
      await type('Start time', '08:30');
      await save();

      expect(description(field('Purpose'))).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Visit_purpose_invalid],
      );
      expect(description(field('Start time'))).toBe('');
      expect(field('Purpose').value).toBe('Visit Alpha one line');
      expect(fieldValue(field('Start time'))).toBe('08:30');
      expect(openSheet().querySelector('app-banner')).toBeNull();

      await type('Purpose', 'Visit Alpha fixed');
      await save();

      expect(updateVisit).toHaveBeenCalledTimes(2);
      expect(updateVisit.mock.calls[1]).toEqual([
        ID,
        ALPHA.id,
        {
          date: '2026-11-26',
          startTime: '08:30:00',
          endTime: '10:00:00',
          purpose: 'Visit Alpha fixed',
          version: 3,
        },
      ]);
      expect(sheet()).toBeNull();
    });

    it('treats a 500 as no signal, and Try again that fails again shows the banner once', async () => {
      await open();
      addVisit.mockReturnValue(
        throwError(() => problem(500, ApiProblemDetailsCode.Server_unexpected)),
      );

      await addNew();
      await save();
      await tap(banner(SAVE_NETWORK_ERROR_MESSAGE)!, 'Try again');

      expect(addVisit).toHaveBeenCalledTimes(2);
      expect(openSheet().querySelectorAll('app-banner')).toHaveLength(1);
      expect(banner(SAVE_NETWORK_ERROR_MESSAGE)).not.toBeNull();
    });

    it('on a 409 shows the amber banner, and Reload reads the Job, closes the sheet and shows it', async () => {
      await open();
      updateVisit.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );

      await openCard('Visit Alpha');
      await type('Purpose', 'Visit Alpha mine');
      await save();

      const amber = banner(CHANGED)!;
      expect(amber).not.toBeNull();
      expect(amber.classList.contains('banner-warning')).toBe(true);
      expect(field('Purpose').value).toBe('Visit Alpha mine');
      expect(get).toHaveBeenCalledOnce();

      get.mockReturnValue(
        of(job({ visits: [{ ...ALPHA, purpose: 'Visit Alpha theirs', version: 9 }, BRAVO] })),
      );
      await tap(amber, 'Reload');

      expect(get).toHaveBeenCalledTimes(2);
      expect(sheet()).toBeNull();
      expect(card('Visit Alpha theirs')).not.toBeNull();
      expect(card('Visit Alpha mine')).toBeNull();
    });

    it('shows the amber banner as a 409 does for the three 400 codes of a changed Job or Visit', async () => {
      for (const [field, code] of [
        ['visits', ApiFieldErrorCode.Job_visits_required],
        ['visitId', ApiFieldErrorCode.Visit_past_locked],
        ['visits', ApiFieldErrorCode.Job_too_many_visits],
      ] as const) {
        await harness.navigateByUrl('/customers');
        await open();
        updateVisit.mockReturnValue(throwError(() => validation({ field, code })));

        await openCard('Visit Alpha');
        await type('Purpose', 'Visit Alpha mine');
        await save();

        const amber = banner(CHANGED);
        expect(amber, code).not.toBeNull();
        expect(amber!.classList.contains('banner-warning'), code).toBe(true);
        expect(named(amber!, 'Reload'), code).not.toBeNull();
        expect(sheet(), code).not.toBeNull();
      }
    });

    // Design Note 3.7-T3 (load error on all screens): a failed read after Reload is a failed load of the screen.
    it('closes the sheet and shows the centred load error when Reload fails, with no banner; Try again reads the Job and shows it', async () => {
      await open();
      updateVisit.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await openCard('Visit Alpha');
      await type('Purpose', 'Visit Alpha mine');
      await save();

      get.mockReturnValueOnce(throwError(NO_SIGNAL));
      await tap(banner(CHANGED)!, 'Reload');

      expect(sheet()).toBeNull();
      expect(text(root())).not.toContain(NOT_FOUND);
      expect(shownLoadError(root())).toEqual(CENTRED_LOAD_ERROR);
      // The error replaced what had the focus: the screen keeps it, not `<body>`.
      expect(document.activeElement).toBe(root().querySelector('app-screen-state'));

      get.mockReturnValueOnce(of(job({ visits: [{ ...ALPHA, purpose: 'Visit Alpha theirs' }] })));
      loadErrorTryAgain(root())!.click();
      await settle();

      expect(get).toHaveBeenCalledTimes(3);
      expect(root().querySelector('app-load-error')).toBeNull();
      expect(card('Visit Alpha theirs')).not.toBeNull();
    });

    it('says the Job no longer exists when Reload finds it gone', async () => {
      await open();
      addVisit.mockReturnValue(
        throwError(() => problem(409, ApiProblemDetailsCode.Resource_changed_elsewhere)),
      );
      await addNew();
      await save();

      get.mockReturnValue(throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)));
      await tap(banner(CHANGED)!, 'Reload');

      expect(sheet()).toBeNull();
      expect(text(root())).toContain(NOT_FOUND);
    });

    it('shows each field code under its field, keeps the values, and sends again after a fix', async () => {
      await open();
      addVisit.mockReturnValueOnce(
        throwError(() =>
          validation(
            { field: 'date', code: ApiFieldErrorCode.Visit_date_in_past },
            { field: 'endTime', code: ApiFieldErrorCode.Visit_end_not_after_start },
            { field: 'purpose', code: ApiFieldErrorCode.Visit_purpose_invalid },
          ),
        ),
      );
      addVisit.mockReturnValueOnce(of(visit('2026-11-25', '10:00', 'Visit New', { id: 'v-new' })));

      await addNew();
      await save();

      expect(description(field('Date'))).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Visit_date_in_past],
      );
      expect(description(field('End time'))).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Visit_end_not_after_start],
      );
      expect(description(field('Purpose'))).toContain(
        ERROR_MESSAGES[ApiProblemDetailsCode.Visit_purpose_invalid],
      );
      expect(description(field('Start time'))).toBe('');
      expect(openSheet().querySelector('app-banner')).toBeNull();
      expect(field('Purpose').value).toBe('Visit New');

      await type('Purpose', 'Visit New fixed');
      await save();

      expect(addVisit).toHaveBeenCalledTimes(2);
      expect(sheet()).toBeNull();
    });

    it('on a 404 of an add or an edit closes the sheet and reads the Job at once', async () => {
      await open();
      addVisit.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      await addNew();
      get.mockReturnValue(of(job({ visits: [BRAVO] })));

      await save();

      expect(sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(2);
      expect(card('Visit Alpha')).toBeNull();
      expect(card('Visit Bravo')).not.toBeNull();

      updateVisit.mockReturnValue(throwError(() => new SwaggerException('x', 404, '', {}, null)));
      await openCard('Visit Bravo');
      await type('Purpose', 'Visit Bravo mine');
      get.mockReturnValue(of(job({ visits: [CHARLIE] })));
      await save();

      expect(sheet()).toBeNull();
      expect(get).toHaveBeenCalledTimes(3);
      expect(card('Visit Charlie')).not.toBeNull();
    });

    it('says the Job no longer exists when the read after a 404 finds it gone', async () => {
      await open();
      addVisit.mockReturnValue(
        throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)),
      );
      await addNew();
      get.mockReturnValue(throwError(() => problem(404, ApiProblemDetailsCode.Resource_not_found)));

      await save();

      expect(sheet()).toBeNull();
      expect(text(root())).toContain(NOT_FOUND);
    });

    it('shows the text of any other code in the danger banner, with no action', async () => {
      await open();
      addVisit.mockReturnValue(
        throwError(() => problem(429, ApiProblemDetailsCode.Rate_limit_exceeded)),
      );

      await addNew();
      await save();

      const failure = banner(ERROR_MESSAGES[ApiProblemDetailsCode.Rate_limit_exceeded])!;
      expect(failure).not.toBeNull();
      expect(failure.classList.contains('banner-danger')).toBe(true);
      expect(failure.querySelector('button')).toBeNull();
      expect(sheet()).not.toBeNull();
    });
  });

  describe('A request on its way', () => {
    it('shows the footer busy and closes nothing, then the answer adds the Visit and closes the sheet', async () => {
      await open();
      const answer = new Subject<VisitResponse>();
      addVisit.mockReturnValue(answer);
      await addNew();

      await save();

      const saveButton = named(openSheet(), 'Save') as HTMLButtonElement;
      expect(saveButton.disabled).toBe(true);
      expect(saveButton.getAttribute('aria-busy')).toBe('true');
      expect((named(openSheet(), 'Cancel') as HTMLButtonElement).disabled).toBe(true);
      await tap(openSheet(), 'Close');
      openSheet().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await settle();
      expect(sheet()).not.toBeNull();
      expect(root().querySelector('[role="alertdialog"]')).toBeNull();

      answer.next(visit('2026-11-25', '10:00', 'Visit New', { id: 'v-new' }));
      answer.complete();
      await settle();

      expect(sheet()).toBeNull();
      expect(occurrences('Visit New')).toBe(1);
      expect(addVisit).toHaveBeenCalledOnce();
    });

    it('sends one request when Save is emitted twice before the answer', async () => {
      await open();
      addVisit.mockReturnValue(new Subject<VisitResponse>());
      await addNew();
      const visitSheet = harness.routeDebugElement!.query(By.directive(VisitSheet))
        .componentInstance as VisitSheet;
      const view = {
        date: '2026-11-25',
        startTime: '10:00:00',
        endTime: '11:00:00',
        purpose: 'Visit New',
      };

      visitSheet.saved.emit(view);
      visitSheet.saved.emit(view);
      await settle();

      expect(addVisit).toHaveBeenCalledOnce();
    });

    it('ignores the answer for the first Job after the page moves to another Job, and is not left busy', async () => {
      await open();
      const answer = new Subject<VisitResponse>();
      addVisit.mockReturnValue(answer);
      await addNew();
      await save();
      expect((named(openSheet(), 'Save') as HTMLButtonElement).disabled).toBe(true);

      // The same page instance now shows /jobs/job-2.
      get.mockImplementation((id) =>
        of(job({ id, visits: [visit('2026-12-01', '09:00', 'Visit Other')] })),
      );
      await harness.navigateByUrl('/jobs/job-2');
      await settle();
      answer.next(visit('2026-11-25', '10:00', 'Visit New', { id: 'v-new' }));
      answer.complete();
      await settle();

      expect(url()).toBe('/jobs/job-2');
      expect(card('Visit Other')).not.toBeNull();
      expect(text(root())).not.toContain('Visit New');
      expect(sheet()).toBeNull();

      // Nothing is left busy: Add visit opens a sheet whose Save works.
      await tap(root(), 'Add visit');
      expect((named(openSheet(), 'Save') as HTMLButtonElement).disabled).toBe(false);
    });

    it('ignores the answer when the Job is left, and throws nothing', async () => {
      await open();
      const answer = new Subject<VisitResponse>();
      addVisit.mockReturnValue(answer);
      await addNew();
      await save();

      await harness.navigateByUrl('/customers');
      await settle();
      answer.next(visit('2026-11-25', '10:00', 'Visit New', { id: 'v-new' }));
      answer.complete();
      await settle();

      expect(url()).toBe('/customers');
      expect(text(harness.fixture.nativeElement as HTMLElement)).toContain('Other screen');
      expect(text(harness.fixture.nativeElement as HTMLElement)).not.toContain('Visit New');
    });

    it('ignores a failure when the Job is left, and throws nothing', async () => {
      await open();
      const answer = new Subject<VisitResponse>();
      addVisit.mockReturnValue(answer);
      await addNew();
      await save();

      await harness.navigateByUrl('/customers');
      answer.error(NO_SIGNAL());
      await settle();

      expect(url()).toBe('/customers');
    });
  });

  // Design Note 3.3-T4 (deferred-work: "the Job screen must pass the edited Visit's id"): the server returns the Visit
  // being edited among the day's Visits, and it is no overlap with itself.
  describe('Overlap warning', () => {
    /** A Visit of the Provider's day as `GET /api/visits` returns it. */
    function dayVisit(saved: VisitResponse, jobId = ID): DayVisitResponse {
      return {
        visitId: saved.id,
        jobId,
        date: saved.date,
        startTime: saved.startTime,
        endTime: saved.endTime,
      };
    }

    it('does not warn about the edited Visit itself', async () => {
      visitsOn.mockReturnValue(of([dayVisit(ALPHA)]));
      await open();

      await openCard('Visit Alpha');

      expect(visitsOn).toHaveBeenCalledWith(ALPHA.date);
      expect(text(openSheet())).not.toContain('You have another visit');
    });

    it('still warns about another Visit at the same time, also while editing', async () => {
      const other = visit(ALPHA.date, '09:00', 'Visit Other', { id: 'v-other' });
      visitsOn.mockReturnValue(of([dayVisit(ALPHA), dayVisit(other, 'job-other')]));
      await open();

      await openCard('Visit Alpha');

      expect(text(openSheet())).toContain('You have another visit');
    });
  });

  describe('Close and Back', () => {
    it('asks "Discard changes?" after typing and closes at once with no changes, as on the New job form', async () => {
      await open();

      await openCard('Visit Alpha');
      await tap(openSheet(), 'Close');
      expect(sheet()).toBeNull();

      await openCard('Visit Alpha');
      await type('Purpose', 'Typed');
      await tap(openSheet(), 'Close');

      const dialog = openSheet().querySelector<HTMLElement>('[role="alertdialog"]')!;
      expect(accessibleName(dialog)).toBe('Discard changes?');
      expect(sheet()).not.toBeNull();

      await tap(dialog, 'Discard');
      await settle();

      expect(sheet()).toBeNull();
      expect(updateVisit).not.toHaveBeenCalled();
      expect(card('Visit Alpha')).not.toBeNull();
    });

    it('Back with the sheet open closes it and stays on the Job, and the next Back leaves the Job', async () => {
      await harness.navigateByUrl('/customers');
      await open();
      await tap(root(), 'Add visit');
      expect(sheet()).not.toBeNull();

      location.back();
      await settleAfterBack();

      expect(sheet()).toBeNull();
      expect(url()).toBe(`/jobs/${ID}`);
      expect(text(root())).toContain('Replace the kitchen faucet');

      location.back();
      await settleAfterBack();

      expect(url()).toBe('/customers');
    });

    it('Back after typing asks "Discard changes?" first and keeps the sheet', async () => {
      await open();
      await openCard('Visit Alpha');
      await type('Purpose', 'Typed');

      location.back();
      await settleAfterBack();

      expect(sheet()).not.toBeNull();
      expect(openSheet().querySelector('[role="alertdialog"]')).not.toBeNull();
      expect(url()).toBe(`/jobs/${ID}`);
      expect(field('Purpose').value).toBe('Typed');
    });

    it('Back while a request is on its way keeps the sheet open', async () => {
      await open();
      addVisit.mockReturnValue(new Subject<VisitResponse>());
      await addNew();
      await save();

      location.back();
      await settleAfterBack();

      expect(sheet()).not.toBeNull();
      expect(url()).toBe(`/jobs/${ID}`);
    });
  });
});
