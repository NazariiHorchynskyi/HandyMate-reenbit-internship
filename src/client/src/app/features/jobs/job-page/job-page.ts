import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, firstValueFrom, map, switchMap } from 'rxjs';
import { isBadRequest, isNotFound } from '../../../api/api-errors';
import {
  ERROR_MESSAGES,
  JOB_STATUS_SAVE_ERROR_MESSAGE,
  SAVE_NETWORK_ERROR_MESSAGE,
  errorMessageFor,
} from '../../../api/error-messages';
import {
  AddVisitRequest,
  ApiFieldErrorCode,
  ApiProblemDetails,
  ApiProblemDetailsCode,
  ExpenseResponse,
  JobResponse,
  JobStatus,
  UpdateVisitRequest,
  VisitResponse,
} from '../../../api/generated/api-client';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { canAddEstimate } from '../../../shared/estimates/estimate-rules';
import { canAddInvoice } from '../../../shared/invoices/invoice-rules';
import { APP_HISTORY } from '../../../shared/history/app-history';
import { openingStateOf } from '../../../shared/history/opening-state';
import { OverlayHistory } from '../../../shared/history/overlay-history';
import { liveRefresh } from '../../../shared/realtime/live-refresh';
import { DocumentChangedEvent } from '../../../shared/realtime/realtime-contract';
import { RealtimeService } from '../../../shared/realtime/realtime.service';
import { ReturnTarget, returnStateOf } from '../../../shared/history/return-target';
import { JOB_NOT_FOUND_MESSAGE } from '../../../shared/jobs/job-messages';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Banner } from '../../../shared/ui/banner/banner';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { EstimatePart } from '../estimate-part/estimate-part';
import { addAmount, subtractAmount } from '../expense-rules';
import { ExpenseSheet } from '../expense-sheet/expense-sheet';
import { ExpensesPart } from '../expenses-part/expenses-part';
import { InvoicePart } from '../invoice-part/invoice-part';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { JobCard } from '../job-card/job-card';
import { JobCustomerPart } from '../job-customer-part/job-customer-part';
import { jobDeleteText } from '../job-delete-text';
import { JobForm } from '../job-form/job-form';
import { JobMenu } from '../job-menu/job-menu';
import { JobService } from '../job.service';
import { ProfitPart } from '../profit-part/profit-part';
import { VisitError, toVisitError } from '../visit-errors';
import { provideVisitNow } from '../../../shared/time/visit-now';
import { requestOf, visitViewOf } from '../visit-rules';
import { VisitSheet, VisitSheetError } from '../visit-sheet/visit-sheet';
import { VisitView } from '../visit-view';
import { MAX_VISITS, VisitsPart, compareVisits } from '../visits-part/visits-part';

/** The actions of the Job menu that the page sends itself: the two status changes and Delete job. */
type JobAction = 'cancel' | 'moveToActive' | 'delete';

/**
 * A Job action that failed and shows a banner: "Couldn't save…" with Try again, the conflict with Reload, or a delete
 * the server refused, with the reason (the Job is read again at the same time). `addInvoice` is Add invoice again
 * (`from-estimate`, Design Note 5.7/5.8-T2) with no signal: "Couldn't save…" with Try again, as the status actions.
 */
type JobFailure =
  | { readonly kind: 'save' | 'conflict'; readonly action: JobAction | 'addInvoice' }
  | { readonly kind: 'refused'; readonly message: string };

/** The `400` codes of a status rule (Design Note 3.5-T1b): the Job is not in the status the screen showed. */
const STATUS_RULE_CODES: readonly ApiFieldErrorCode[] = [
  ApiFieldErrorCode.Job_completed_locked,
  ApiFieldErrorCode.Job_already_canceled,
  ApiFieldErrorCode.Job_not_canceled,
];

/**
 * The `400` codes that refuse a delete (Design Note 3.6-T1): the Job can't be deleted now (no longer Active, or locked by
 * a document). The Job is read again and the menu shows what is allowed.
 */
const DELETE_RULE_CODES: readonly ApiFieldErrorCode[] = [
  ApiFieldErrorCode.Job_cannot_be_deleted,
  ApiFieldErrorCode.Job_locked,
  ApiFieldErrorCode.Job_completed_locked,
];

/** The Jobs list, where the Provider lands after a delete. */
const JOBS_URL = '/jobs';

/**
 * The key the page adds to `history.state` on the history entry of the Visit sheet or the Edit job sheet that is open
 * over the Job.
 */
const OVERLAY_ENTRY_KEY = 'jobVisitSheet';

/** The request the Visit sheet sent last: what **Try again** sends once more. */
type Attempt =
  | { readonly kind: 'add'; readonly body: AddVisitRequest }
  | { readonly kind: 'update'; readonly visitId: string; readonly body: UpdateVisitRequest }
  | { readonly kind: 'delete'; readonly visitId: string };

/**
 * The Job screen at `/jobs/:id` (Design Note 3.4-T1c): the Job card, the Customer part and the Visits part of one Job.
 *
 * The header is the shell's, with the route title "Job" centred and a worded back (Design Note 3.8-T2 build, A1 and
 * B1): "‹ Home" when the Job was opened from a Home card (router state `{ from: 'home' }`, kept in `history.state`, so
 * it survives a reload), which goes back through the history or to `/home`; else "‹ Jobs", which always opens `/jobs`
 * (developer decision). It is set again for each Job the page shows. There is no bell on this screen. **…**
 * (`ScreenHeaderService.setMenu`) is given to the header only for a loaded Active or Canceled Job, never while
 * loading, on an error, when the Job is not found, or for a Completed Job; it opens the Job menu (3.5-T2c; 3.6 adds
 * Edit and Delete job). The page clears what it gave the header when it is left.
 *
 * The Visits are `readOnly` for a Completed or Canceled Job.
 *
 * The Estimate part comes after Visits (Design Note 4.1-T2 build, decision 6): **Add estimate** (only when
 * `canAddEstimate`: an Active Job with no Estimate and no Invoice, Design Notes 4.5-T1 and 5.2-T2) opens
 * `estimates/new` of this Job, the Estimate's row opens `estimates/{id}`, both as new history entries. The Invoice
 * part follows it (Design Note 5.2-T2): **Add invoice** (only when `canAddInvoice`: an Active Job with no Estimate and
 * no Invoice) opens `invoices/new`, the Invoice's row `invoices/{id}`.
 *
 * **Add visit** and a Visit card open the Visit sheet over the screen (Design Note 3.3-T3): `canDelete` with more
 * than one Visit, `locked` for a Job that is not Active, never `unsaved`, so a Visit that is over is view only. The
 * page sends each Save and Delete through `JobService` (`addVisit`, `updateVisit` with the Visit's `version`,
 * `deleteVisit`) and applies the answer to the Job it shows: appends, replaces or removes the Visit, sorts, closes the
 * sheet; no second request, no toast. A failed request (`toVisitError`) stays in the sheet with what was typed: no
 * signal or a server error is the danger banner with **Try again** (a Save runs again with the fields as they are
 * now, a Delete sends the same request); `409` and the `400` codes of a changed Job or Visit the amber banner with
 * **Reload** (closes the sheet and reads the Job again, as Edit job does; a failed read is the screen's load error,
 * Design Note 3.7-T3); field codes show under
 * their field; a `404` on add or edit closes the sheet and reads the Job at once, on delete it is done. A result
 * after the page is left (or the Job changed) is ignored. Back with the sheet open acts
 * as ✕, with one history entry (`OverlayHistory`, as My Items).
 *
 * Status changes (Design Note 3.5-T2c): **Cancel job** in the menu asks "Cancel this job?" first; **Move to Active**
 * runs at once. Each sends the `version` of the Job shown; the returned Job is set into the resource (no new read), so
 * the chip, **Add visit**, **…** and the next version follow it. No toast, no banner; the Provider stays here. While a
 * change, a Visit request or a read of the Job is on its way the dialog, Try again and Reload are busy and **…** does
 * nothing, and while a status change is on its way **Add visit** and the Visit cards open nothing, so a second tap
 * never sends a version that is about to change; an answer after the page is left changes nothing. A
 * failure keeps the Job as shown: a `409` shows the conflict banner with **Reload**; a status rule `400` or a `404`
 * reads the Job again with no banner (a `404` then shows "This job no longer exists."); no signal, a `500` or anything
 * else shows "Couldn't save…" with **Try again**, which sends the same action again.
 *
 * Edit and Delete job (Design Note 3.6-T2; `layouts/job-edit/`): **Edit** in the menu opens the Edit job sheet
 * (`JobForm` with `job`, loaded only then with `@defer`) over the screen, with one history entry (Back acts as its ✕).
 * It sends its own Save; its `saved` Job is set into the resource (no new read) and the sheet closes;
 * `reloadRequested` closes it and reads the Job again. **Delete job** (only when `canBeDeleted`) asks "Delete this
 * job?" with the text of `jobDeleteText` (danger, Keep job first); the delete is sent once with no version. A `204` or
 * a `404` opens the Jobs list with `APP_HISTORY.backTo('/jobs')` (the menu and the dialog hold no history entry); no
 * toast. When the Jobs list could not open (no signal for its code, a Back already on its way) the screen shows "This
 * job no longer exists.". No signal or a `500` shows "Couldn't save…" with **Try again** in the status
 * banner's place, which sends the delete again with no dialog; a `409` shows the conflict banner with **Reload**, as for
 * Cancel job; a delete rule `400` reads the Job again and says why in an amber banner (the text of its code).
 *
 * Expenses and Profit come last (Design Note 6.3/6.4/6.5-T1). More than 3 expenses are folded to the 3 newest; "Show
 * all" (`expensesExpanded`) stays open while the Provider is on this Job and folds each time the screen opens. The
 * Profit part follows the Job on screen, so it changes with every answer put into it, with no read of its own.
 *
 * States, as on the Customer card: a skeleton after 300 ms, the centred load error ("Couldn't load." and "Check your
 * signal and try again." with **Try again**; also when a Reload fails to read the Job), and a `404` (a problem body or a
 * bare `404`) as "This job no longer exists.". While the Job on screen is read again (a Reload, or
 * the read after Edit job or a refused action) it stays, dimmed and `aria-busy`, under "Loading the latest…" with a
 * spinner (a `role="status"` region), and taps on it do nothing until the answer (Design Note 3.7-T3, section 9), except
 * "Show all" and "Show fewer", which send nothing.
 */
@Component({
  selector: 'app-job-page',
  imports: [
    Banner,
    ConfirmDialog,
    EstimatePart,
    ExpenseSheet,
    ExpensesPart,
    InvoicePart,
    JobCard,
    JobCustomerPart,
    JobForm,
    JobMenu,
    ProfitPart,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    Spinner,
    VisitSheet,
    VisitsPart,
  ],
  providers: [provideVisitNow()],
  templateUrl: './job-page.html',
  styleUrl: './job-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobPage {
  private readonly jobs = inject(JobService);
  private readonly route = inject(ActivatedRoute);
  private readonly header = inject(ScreenHeaderService);
  private readonly appHistory = inject(APP_HISTORY);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  /** The live updates connection of the shell; `null` (no connection) leaves the screen as it was before. */
  private readonly realtime = inject(RealtimeService, { optional: true });
  private readonly visitSheet = viewChild(VisitSheet);
  private readonly visitsPart = viewChild(VisitsPart);
  private readonly expenseSheet = viewChild(ExpenseSheet);
  private readonly expensesPart = viewChild(ExpensesPart);
  /** The Edit job sheet, once its `@defer` block has loaded it. */
  private readonly jobForm = viewChild<JobForm>('jobForm');

  protected readonly canAddEstimate = canAddEstimate;
  protected readonly canAddInvoice = canAddInvoice;
  protected readonly notFoundText = JOB_NOT_FOUND_MESSAGE;
  protected readonly saveErrorText = JOB_STATUS_SAVE_ERROR_MESSAGE;
  protected readonly conflictText = errorMessageFor(
    ApiProblemDetailsCode.Resource_changed_elsewhere,
  );

  /** The Job menu is open. */
  protected readonly menuOpen = signal(false);
  /** "Cancel this job?" is open. */
  protected readonly confirming = signal(false);
  /** "Delete this job?" is open. */
  protected readonly confirmingDelete = signal(false);
  /** A status change or a delete is on its way (and stays so once the Job is deleted: the page is about to go). */
  protected readonly actionSaving = signal(false);
  /**
   * Add invoice again is on its way (`from-estimate`, then the opening of the new Invoice): only this shows Add
   * invoice's spinner and `aria-busy`, so another Job action on its way (Try again of Cancel job) does not.
   */
  protected readonly addingInvoice = signal(false);
  /**
   * The Job on screen is being read again (a Reload, or the read after Edit job or a refused action): it stays on
   * screen, dimmed under "Loading the latest…", and taps on it do nothing until the answer, except "Show all" and "Show
   * fewer".
   */
  protected readonly reading = computed(
    () => this.job.status() === 'reloading' && this.job.hasValue(),
  );
  /**
   * A Job action, a request of the Visit sheet or a read of the Job (the status Reload or the sheet's) is on its
   * way: **…**, the dialogs, Try again and Reload do nothing, so nothing is sent with the version of a Job that is
   * about to change.
   */
  protected readonly busy = computed(
    () => this.actionSaving() || this.addingInvoice() || this.saving() || this.job.isLoading(),
  );
  /** The last Job action failed and shows a banner. */
  protected readonly failure = signal<JobFailure | null>(null);
  private readonly failureBanner = viewChild<Banner>('failureBanner');

  private readonly id = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  protected readonly job = rxResource({
    params: () => this.id() || undefined,
    stream: ({ params }) => this.jobs.get(params),
  });

  /** The Job was deleted but the Jobs list did not open: the screen says it is gone, as for a `404` of a read. */
  private readonly gone = linkedSignal({ source: this.id, computation: () => false });

  protected readonly notFound = computed(
    () => this.gone() || (this.job.status() === 'error' && isNotFound(this.job.error())),
  );

  protected readonly state = computed<ScreenLoadState>(() => screenStateOf(this.job));

  /** Completed and Canceled Jobs cannot change their Visits. */
  protected readonly visitsReadOnly = computed(() => this.job.value()?.status !== JobStatus.Active);

  /** The second sentence of "Delete this job?", if any. */
  protected readonly deleteText = computed(() => {
    const job = this.job.hasValue() ? this.job.value() : undefined;
    return (job && jobDeleteText(job)) ?? undefined;
  });

  /** The Visit sheet shows over the screen. */
  protected readonly sheetOpen = linkedSignal({ source: this.id, computation: () => false });
  /** The Edit job sheet shows over the screen. */
  protected readonly editOpen = linkedSignal({ source: this.id, computation: () => false });
  /**
   * The expense sheet shows over the screen (Design Note 6.1-T2, 6.2-T2): `'add'` for Add expense, the Expense being
   * edited for Edit expense, `null` when it is closed.
   */
  protected readonly expenseOpen = linkedSignal<string, ExpenseResponse | 'add' | null>({
    source: this.id,
    computation: () => null,
  });
  /** "Show all N expenses" was tapped: the whole list shows until the screen is left or another Job opens. */
  protected readonly expensesExpanded = linkedSignal({
    source: this.id,
    computation: () => false,
  });
  /** The index in the Job's `visits` of the Visit open in the sheet; `null` for Add visit. */
  private readonly editedIndex = signal<number | null>(null);
  /** The Visit open in the sheet; `null` for Add visit. */
  protected readonly editedVisit = computed<VisitView | null>(() => {
    const index = this.editedIndex();
    const visit = index === null ? undefined : this.job.value()?.visits[index];
    return visit === undefined ? null : visitViewOf(visit);
  });
  /**
   * The id of the Visit open in Edit visit, `null` for Add visit: the overlap warning leaves it out of the day's Visits
   * the server returns, so a Visit never overlaps itself (Design Note 3.3-T4).
   */
  protected readonly editedVisitId = computed<string | null>(() => {
    const index = this.editedIndex();
    return (index === null ? undefined : this.job.value()?.visits[index]?.id) ?? null;
  });
  /** Delete visit shows: never on the only Visit. */
  protected readonly canDeleteVisit = computed(() => (this.job.value()?.visits.length ?? 0) > 1);

  /** A request of the sheet is on its way. */
  protected readonly saving = signal(false);
  /** What the last request failed with, shown in the sheet. */
  protected readonly error = signal<VisitSheetError | null>(null);
  /**
   * A sheet closed for a new read of the Job (Reload of the Visit sheet, or any new read of the expense sheet): when the
   * answer is in, the focus goes back to this part if what had it went away (Add visit of a Job that became Canceled,
   * Completed or full; Add expense of a Job that now has 20 expenses).
   */
  private focusAfterRead: 'visits' | 'expenses' | null = null;
  /** Set at once by `send`, so a double tap sends once. */
  private sending = false;
  /** The request sent last: Try again sends it once more. */
  private attempt: Attempt | null = null;

  /**
   * The one history entry for the sheet that is open over the Job, the Visit sheet, Edit job or Add expense (the helper
   * is shared with My Items). The menu and the dialogs have none.
   */
  private readonly history = new OverlayHistory({
    key: OVERLAY_ENTRY_KEY,
    isOpen: () => this.sheetOpen() || this.editOpen() || this.expenseOpen() !== null,
    onBack: () => this.onBack(),
    onAway: () => {
      this.closeSheet();
      this.closeEdit();
      this.closeExpense(false);
    },
  });

  constructor() {
    // No bell on this screen in any state; the right side is empty where there is no **…**.
    this.header.setBell(false);
    // The back word of each Job shown: the page is reused from one `/jobs/:id` to another.
    this.route.paramMap
      .pipe(takeUntilDestroyed())
      .subscribe(() =>
        this.header.setBack(
          this.openedFromHome()
            ? { label: 'Home', url: '/home' }
            : { label: 'Jobs', url: '/jobs', alwaysUrl: true },
        ),
      );

    // **…** only for a loaded Active or Canceled Job.
    effect(() => {
      const job = this.state() === 'content' && !this.notFound() ? this.job.value() : undefined;
      this.header.setMenu(
        job && (job.status === JobStatus.Active || job.status === JobStatus.Canceled)
          ? { label: 'More actions', run: () => this.openMenu() }
          : null,
      );
    });
    this.destroyRef.onDestroy(() => this.header.clear());

    this.listenLive();

    // After a sheet closed for a new read: a failed read is the screen's load error, which keeps the focus itself.
    effect(() => {
      const status = this.job.status();
      const part = this.focusAfterRead;
      if (part === null || status === 'reloading' || status === 'loading') {
        return;
      }
      this.focusAfterRead = null;
      if (status !== 'error') {
        afterNextRender(() => this.refocus(part), { injector: this.injector });
      }
    });
  }

  /**
   * Live updates (Story 6.7, live updates T3, decision 6): a change of one of this Job's documents, or a (re)connect,
   * reads the Job again quietly. The events wait while the screen's own request is on its way (`busy`) or a menu,
   * confirm or sheet is open, which is never closed; then an event whose document the Job shows at that version or above
   * is skipped (`Deleted`: once the Job no longer shows it).
   */
  private listenLive(): void {
    const realtime = this.realtime;
    if (realtime === null) {
      return;
    }
    liveRefresh<DocumentChangedEvent>({
      events: this.route.paramMap.pipe(
        switchMap((params) => realtime.jobChanges(params.get('id') ?? '')),
      ),
      catchUp: realtime.catchUp$,
      held: () =>
        this.busy() ||
        this.menuOpen() ||
        this.confirming() ||
        this.confirmingDelete() ||
        this.sheetOpen() ||
        this.editOpen() ||
        this.expenseOpen() !== null,
      counts: (event) => this.counts(event),
      run: () => this.readQuietly(),
    });
  }

  /** The Job on screen, if any (`value()` throws after a failed read). */
  private shownJob(): JobResponse | undefined {
    return this.job.hasValue() ? this.job.value() : undefined;
  }

  /** The own-change rule: the event tells of a document change the Job on screen does not show yet. */
  private counts(event: DocumentChangedEvent): boolean {
    const job = this.shownJob();
    if (job === undefined || event.jobId !== job.id) {
      return false;
    }
    const shown = event.kind === 'estimate' ? job.estimate : job.invoice;
    if (shown?.id !== event.documentId) {
      // A document the Job does not show: a new one counts, a delete of one it no longer shows does not.
      return event.change !== 'Deleted';
    }
    return event.change === 'Deleted' || event.version === null || event.version > shown.version;
  }

  /**
   * Reads the Job again with no "Loading the latest…" and puts it in place, as an action's answer is. A `404` says the Job
   * no longer exists; any other failure leaves the screen as it is. An answer is dropped when the Job on screen changed
   * meanwhile (an own action's answer, which is newer) or the page moved on.
   */
  private async readQuietly(): Promise<void> {
    const jobId = this.id();
    const before = this.shownJob();
    if (before === undefined || this.gone()) {
      return;
    }
    try {
      const job = await firstValueFrom(this.jobs.get(jobId));
      if (this.isCurrent(jobId) && !this.gone() && this.shownJob() === before) {
        this.job.set(job);
      }
    } catch (error: unknown) {
      if (this.isCurrent(jobId) && isNotFound(error)) {
        this.gone.set(true);
      }
    }
  }

  /**
   * Whether a Home card opened this Job. An in-app navigation (a tap, not the first navigation) carries its own state
   * only: the browser entry is still the previous screen's. The first navigation (a reload), a Back or Forward, or no
   * navigation at all also read the state of the browser entry.
   */
  private openedFromHome(): boolean {
    const state = openingStateOf(this.router, this.location);
    return isObject(state) && state['from'] === 'home';
  }

  protected addVisit(): void {
    if (this.busy()) {
      return;
    }
    this.openSheet(null);
  }

  /** A Visit card was tapped: the sheet opens for the Visit at `index` in the Job's `visits`. */
  protected openVisit(index: number): void {
    if (this.busy() || this.job.value()?.visits[index] === undefined) {
      return;
    }
    this.openSheet(index);
  }

  private openSheet(index: number | null): void {
    this.editedIndex.set(index);
    this.error.set(null);
    this.sheetOpen.set(true);
    this.history.enter();
  }

  /** The sheet closed (✕, Cancel, Esc, Discard or Close). Not while a request is on its way. */
  protected onSheetClosed(): void {
    if (!this.saving()) {
      this.closeSheet();
    }
  }

  /**
   * Closes the sheet and gives its history entry back. The focus goes to the card of the Visit at `visitIndex` in
   * `visits` (back from Edit visit), else to Add visit, or the first card when Add visit is not shown.
   */
  private closeSheet(visitIndex: number | null = this.editedIndex()): void {
    if (!this.sheetOpen()) {
      return;
    }
    this.sheetOpen.set(false);
    this.editedIndex.set(null);
    this.error.set(null);
    this.history.leave();
    afterNextRender(() => this.visitsPart()?.focus(visitIndex ?? undefined), {
      injector: this.injector,
    });
  }

  /**
   * The focus went to `<body>` (its control is gone): it goes to Add visit, or the first card; or to Add expense, or
   * "Show all" with 20 expenses.
   */
  private refocus(part: 'visits' | 'expenses'): void {
    const active = document.activeElement;
    if (active === null || active === document.body) {
      (part === 'visits' ? this.visitsPart() : this.expensesPart())?.focus();
    }
  }

  /**
   * Back from the page's entry: what is on top closes, as ✕. What stays open (a changed form, a request) gets the
   * entry back.
   */
  private onBack(): void {
    if (this.expenseOpen() !== null) {
      // Its ✕: closes an empty sheet, asks "Discard changes?" when something is typed, nothing while it saves.
      const sheet = this.expenseSheet();
      if (sheet) {
        sheet.requestClose();
      } else {
        this.closeExpense();
      }
      return;
    }
    if (this.editOpen()) {
      // Its ✕: closes an unchanged form, asks "Discard changes?" on a changed one, nothing while it saves.
      const form = this.jobForm();
      if (form) {
        form.requestClose();
      } else {
        this.closeEdit();
      }
      return;
    }
    const sheet = this.visitSheet();
    if (sheet) {
      sheet.requestClose();
    } else {
      this.closeSheet();
    }
  }

  /** Save in the sheet: adds the Visit, or replaces the edited one with the `version` it was read with. */
  protected onVisitSaved(visit: VisitView): void {
    if (!this.sheetOpen() || this.sending) {
      return;
    }
    const index = this.editedIndex();
    const body = requestOf(visit);
    // Try again after a failed Save runs the sheet's Save again: its banner stays, busy, until the answer.
    const error = this.error();
    const again = error?.kind === 'banner' && error.action === 'retry-save';
    if (index === null) {
      void this.send({ kind: 'add', body }, again);
      return;
    }
    const old = this.job.value()?.visits[index];
    if (old !== undefined) {
      void this.send(
        { kind: 'update', visitId: old.id, body: { ...body, version: old.version } },
        again,
      );
    }
  }

  /** Delete in "Delete this visit?". */
  protected onVisitDeleted(): void {
    const index = this.editedIndex();
    const old = index === null ? undefined : this.job.value()?.visits[index];
    if (this.sheetOpen() && !this.sending && old !== undefined) {
      void this.send({ kind: 'delete', visitId: old.id }, false);
    }
  }

  /** **Try again** of a failed Delete: the same request once more (a failed Save is saved again by the sheet). */
  protected onRetried(): void {
    if (this.attempt !== null && !this.sending) {
      void this.send(this.attempt, true);
    }
  }

  /**
   * Sends one request and applies the answer to the Job on screen. `again` keeps the banner (it shows busy) until the
   * answer; a new Save drops it at once.
   */
  private async send(attempt: Attempt, again: boolean): Promise<void> {
    const jobId = this.id();
    this.attempt = attempt;
    this.sending = true;
    this.saving.set(true);
    if (!again) {
      this.error.set(null);
    }
    try {
      const answer = await firstValueFrom(this.request(jobId, attempt));
      if (this.isCurrent(jobId)) {
        this.apply(attempt, answer);
      }
    } catch (failure) {
      if (this.isCurrent(jobId)) {
        this.onFailed(attempt, toVisitError(failure));
      }
    } finally {
      if (!this.destroyRef.destroyed) {
        this.sending = false;
        this.saving.set(false);
      }
    }
  }

  private request(jobId: string, attempt: Attempt): Observable<VisitResponse | void> {
    switch (attempt.kind) {
      case 'add':
        return this.jobs.addVisit(jobId, attempt.body);
      case 'update':
        return this.jobs.updateVisit(jobId, attempt.visitId, attempt.body);
      case 'delete':
        return this.jobs.deleteVisit(jobId, attempt.visitId);
    }
  }

  /** The page is still on the Job the request was sent for. */
  private isCurrent(jobId: string): boolean {
    return !this.destroyRef.destroyed && this.id() === jobId;
  }

  /**
   * The request worked (or a delete found the Visit already gone): the Visit is added, replaced or removed in the Job
   * on screen, the Visits are sorted, and the sheet closes. The server raises the Job's `version` by one for an add and
   * a delete, not for an edit, so the Job on screen is raised the same way (`done` is false for a delete that found the
   * Visit gone: that request changed nothing). The Job actions send this `version`, so a stale one gives a false 409.
   */
  private apply(attempt: Attempt, answer: VisitResponse | void, done = true): void {
    const current = this.job.value();
    if (current === undefined) {
      this.closeSheet(null);
      return;
    }
    const saved = answer ?? undefined;
    let visits: VisitResponse[] = [...current.visits];
    switch (attempt.kind) {
      case 'add':
        if (saved !== undefined && visits.length < MAX_VISITS) {
          visits.push(saved);
        }
        break;
      case 'update':
        if (saved !== undefined) {
          visits = visits.map((old) => (old.id === attempt.visitId ? saved : old));
        }
        break;
      case 'delete':
        visits = visits.filter((old) => old.id !== attempt.visitId);
        break;
    }
    visits.sort(compareVisits);
    const raised = done && attempt.kind !== 'update';
    this.job.set({ ...current, visits, version: raised ? current.version + 1 : current.version });
    // Edit visit: back to the saved Visit's card, at its new place in the sorted list. Add and Delete: Add visit.
    const index =
      attempt.kind === 'update' && saved !== undefined
        ? visits.findIndex((visit) => visit.id === saved.id)
        : -1;
    this.closeSheet(index >= 0 ? index : null);
  }

  /** The request failed: the sheet stays open with what was typed, and shows where `toVisitError` says. */
  private onFailed(attempt: Attempt, error: VisitError): void {
    switch (error.kind) {
      case 'network':
        this.error.set({
          kind: 'banner',
          variant: 'danger',
          message: SAVE_NETWORK_ERROR_MESSAGE,
          action: attempt.kind === 'delete' ? 'retry' : 'retry-save',
        });
        break;
      case 'conflict':
        this.error.set({
          kind: 'banner',
          variant: 'warning',
          message: ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere],
          action: 'reload',
        });
        break;
      case 'gone':
        if (attempt.kind === 'delete') {
          // Already gone: what Delete wanted.
          this.apply(attempt, undefined, false);
        } else {
          this.closeSheet(null);
          this.job.reload();
        }
        break;
      case 'fields':
        // A delete has no fields: whatever the server says is a plain banner.
        this.error.set(
          attempt.kind === 'delete'
            ? {
                kind: 'banner',
                variant: 'danger',
                message: ERROR_MESSAGES[ApiProblemDetailsCode.Validation_failed],
              }
            : error,
        );
        break;
      case 'banner':
        this.error.set({ kind: 'banner', variant: 'danger', message: error.message });
        break;
    }
  }

  /**
   * **Reload** of the amber banner in the Visit sheet: the sheet closes and the Job is read again, as after Edit job
   * (Design Note 3.7-T3). The Job stays on screen until the answer; a failed read is the screen's centred load error
   * with **Try again**, and a `404` is "This job no longer exists.".
   */
  protected reload(): void {
    if (this.sending || this.job.isLoading()) {
      return;
    }
    this.closeSheet(null);
    this.failure.set(null);
    // Only a read that started ends: a flag left on would move the focus after some later read.
    this.focusAfterRead = this.job.reload() ? 'visits' : null;
  }

  /**
   * **Add expense** (Design Note 6.1-T2): the Add expense sheet opens over the Job, with its history entry. Nothing while
   * the Job is read again or an action is on its way (`busy`), as **Add visit**.
   */
  protected addExpense(): void {
    if (this.busy() || !this.job.hasValue() || this.expenseOpen() !== null) {
      return;
    }
    this.expenseOpen.set('add');
    this.history.enter();
  }

  /**
   * A tap on an expense row (Design Note 6.2-T2): Edit expense opens over the Job with its history entry. Nothing while
   * the Job is read again or an action is on its way (`busy`), or while a sheet is open.
   */
  protected openExpense(expense: ExpenseResponse): void {
    if (this.busy() || !this.job.hasValue() || this.expenseOpen() !== null) {
      return;
    }
    this.expenseOpen.set(expense);
    this.history.enter();
  }

  /**
   * Closes the expense sheet and gives its history entry back. The focus goes back to the row that opened Edit expense,
   * or to **Add expense** (which opened Add expense, and stays after a Delete or a new read, when the row may be gone:
   * `toAdd`), or "Show all" when the Job has 20 expenses; not when the page is left (`focus` false).
   */
  protected closeExpense(focus = true, toAdd = false): void {
    const open = this.expenseOpen();
    if (open === null) {
      return;
    }
    this.expenseOpen.set(null);
    this.history.leave();
    if (focus) {
      const rowId = open === 'add' || toAdd ? null : open.id;
      afterNextRender(
        () =>
          rowId === null ? this.expensesPart()?.focus() : this.expensesPart()?.focusRow(rowId),
        { injector: this.injector },
      );
    }
  }

  /**
   * The Expense was saved (decision 1): it goes at the end of the Job's `expenses`, the Total is added in whole cents,
   * `hasExpenses` becomes true and `version` goes up by 1, as the server raises it for an add. No second read, no
   * toast; the sheet closes. On the next read the Total comes from the server's `expensesTotal`.
   */
  protected onExpenseSaved(expense: ExpenseResponse): void {
    const current = this.job.value();
    const open = this.expenseOpen();
    if (open === null) {
      return;
    }
    if (current !== undefined && open === 'add') {
      this.job.set({
        ...current,
        expenses: [...current.expenses, expense],
        expensesTotal: addAmount(current.expensesTotal, expense.amount),
        hasExpenses: true,
        version: current.version + 1,
      });
    } else if (current !== undefined) {
      // Edit (Design Note 6.2-T2): the row is replaced in place, the Total moves by the difference in whole cents.
      const old = current.expenses.find((e) => e.id === expense.id);
      if (old === undefined) {
        // The row is not in the Job on screen: nothing to merge into, so the Job is read again (as Reload).
        this.readAgainAfterExpense();
        return;
      }
      this.job.set({
        ...current,
        expenses: current.expenses.map((e) => (e.id === expense.id ? expense : e)),
        expensesTotal: addAmount(subtractAmount(current.expensesTotal, old.amount), expense.amount),
        version: current.version + 1,
      });
    }
    this.closeExpense();
  }

  /**
   * The Expense was deleted (Design Note 6.2-T2): the row goes, the Total drops by its amount in whole cents,
   * `hasExpenses` is whether any is left and `version` goes up by 1. No second read, no toast; the sheet closes and the
   * focus goes to **Add expense**.
   */
  protected onExpenseDeleted(id: string): void {
    const current = this.job.value();
    if (this.expenseOpen() === null) {
      return;
    }
    if (current !== undefined) {
      const gone = current.expenses.find((e) => e.id === id);
      if (gone === undefined) {
        // The row is not in the Job on screen: the Job is read again rather than given a `version` it never had.
        this.readAgainAfterExpense();
        return;
      }
      const left = current.expenses.filter((e) => e.id !== id);
      this.job.set({
        ...current,
        expenses: left,
        expensesTotal: subtractAmount(current.expensesTotal, gone.amount),
        hasExpenses: left.length > 0,
        version: current.version + 1,
      });
    }
    this.closeExpense(true, true);
  }

  /**
   * The expense sheet (Add or Edit expense) asks for a new read (Reload of its amber banner, a `404`, `expense.too_many`;
   * decisions 3 and 4): the sheet closes and the Job is read again. A `404` then shows "This job no longer exists.".
   */
  protected onExpenseReload(): void {
    if (this.expenseOpen() === null) {
      return;
    }
    this.readAgainAfterExpense();
  }

  /**
   * Closes the expense sheet (the focus to **Add expense**) and reads the Job again. When that read takes **Add expense**
   * away (the 20th expense came from another device), the focus goes on to "Show all".
   */
  private readAgainAfterExpense(): void {
    this.closeExpense(true, true);
    this.failure.set(null);
    // As `reload`: only a read that started ends.
    this.focusAfterRead = this.job.reload() ? 'expenses' : null;
  }

  /** "Show all N expenses" or "Show fewer": only what is drawn changes, so it also works while the Job is read again. */
  protected toggleExpenses(): void {
    this.expensesExpanded.update((expanded) => !expanded);
  }

  /**
   * **Add estimate**: the new Estimate form of this Job. Nothing while the Job is read again or an action is on its way
   * (`busy`), as **Add invoice** and the Job menu: the form would open on a Job that is about to change.
   */
  protected addEstimate(): void {
    if (this.busy()) {
      return;
    }
    void this.router.navigate(['estimates', 'new'], { relativeTo: this.route });
  }

  /**
   * **Add invoice**: the new Invoice form of a Job with no Estimate; for a Job with an Approved Estimate (its Invoice
   * was deleted, Design Note 5.7/5.8-T2, decision 4) `from-estimate` once, with nothing to type, then the new Invoice's
   * screen with "‹ Job" and no toast. A refusal of that call (any `400`, such as `invoice.estimate_not_approved`,
   * `job.locked` or one with no body; any `409`, such as `invoice.already_exists`; a `404`) reads the Job again, so it shows what is true now, with
   * no banner. Any other failure (no signal, a `500`) shows "Couldn't save…" with **Try again**, which taps Add invoice
   * again, as Cancel job and Move to Active do. Nothing while the Job is read again or an action is on its way (`busy`), as the Job menu: the Job is about to
   * change.
   */
  protected async addInvoice(): Promise<void> {
    const job = this.job.value();
    if (
      this.busy() ||
      !job ||
      !canAddInvoice(job.status, !!job.estimate, !!job.invoice, job.estimate?.status)
    ) {
      return;
    }
    if (!job.estimate) {
      void this.router.navigate(['invoices', 'new'], { relativeTo: this.route });
      return;
    }
    this.addingInvoice.set(true);
    let invoiceId: string;
    try {
      invoiceId = (await firstValueFrom(this.jobs.addInvoiceFromEstimate(job.id))).id;
    } catch (error: unknown) {
      if (!this.destroyRef.destroyed) {
        this.addingInvoice.set(false);
        this.onAddInvoiceFailed(error);
      }
      return;
    }
    if (this.destroyRef.destroyed) {
      return;
    }
    this.failure.set(null);
    // Busy until the Invoice's screen has opened: the Job on screen still shows Add invoice, and a second tap would
    // only be refused (`invoice.already_exists`). When that navigation does not happen, the Job is read again.
    const went = await this.openDocument('invoices', invoiceId).catch(() => false);
    if (!went && !this.destroyRef.destroyed) {
      this.addingInvoice.set(false);
      this.job.reload();
    }
  }

  /** The Estimate's row: its screen. */
  protected openEstimate(): void {
    const estimate = this.job.value()?.estimate;
    if (estimate) {
      void this.openDocument('estimates', estimate.id);
    }
  }

  /** The Invoice's row: its screen, which returns here. */
  protected openInvoice(): void {
    const invoice = this.job.value()?.invoice;
    if (invoice) {
      void this.openDocument('invoices', invoice.id);
    }
  }

  /**
   * The screen of a document of this Job (`estimates/{id}` or `invoices/{id}`), as a new history entry. It passes on
   * the return target "‹ Job" (this URL), which the Estimate screen hands on to its edit form, where Delete returns to.
   */
  private openDocument(segment: 'estimates' | 'invoices', id: string): Promise<boolean> {
    const target: ReturnTarget = { label: 'Job', url: this.router.url.split(/[?#]/, 1)[0] };
    return this.router.navigate([segment, id], {
      relativeTo: this.route,
      state: returnStateOf(target),
    });
  }

  /** **Back to job**, the scrim, Esc, ✕ or a swipe down. */
  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  /** **Edit** in the menu: the menu closes and the Edit job sheet opens over the Job, with its history entry. */
  protected openEdit(): void {
    this.menuOpen.set(false);
    if (this.busy() || !this.job.hasValue()) {
      return;
    }
    this.editOpen.set(true);
    this.history.enter();
  }

  /** The Edit job sheet closed (✕, Cancel, Esc, Discard, or Save with nothing changed); its history entry is given back. */
  protected closeEdit(): void {
    if (!this.editOpen()) {
      return;
    }
    this.editOpen.set(false);
    this.history.leave();
  }

  /** Edit job saved the Job: the screen shows the returned Job (and its next `version`), and the sheet closes. */
  protected onEdited(job: JobResponse): void {
    if (!this.editOpen()) {
      return;
    }
    this.failure.set(null);
    this.job.set(job);
    this.closeEdit();
  }

  /** Edit job asks for a new read (Reload, a locked Job, a `404`): the sheet closes and the Job is read again. */
  protected reloadAfterEdit(): void {
    if (!this.editOpen()) {
      return;
    }
    this.closeEdit();
    this.failure.set(null);
    this.job.reload();
  }

  /** **Delete job** in the menu: the menu closes and the dialog asks first. */
  protected askToDelete(): void {
    this.menuOpen.set(false);
    this.confirmingDelete.set(true);
  }

  /** **Keep job**, Esc or the scrim of "Delete this job?" (the dialog ignores them while busy). */
  protected keepJobFromDelete(): void {
    this.confirmingDelete.set(false);
  }

  /** **Cancel job** in the menu: the menu closes and the dialog asks first. */
  protected askToCancel(): void {
    this.menuOpen.set(false);
    this.confirming.set(true);
  }

  /** **Keep job**, Esc or the scrim of the dialog (the dialog ignores them while busy). */
  protected keepJob(): void {
    this.confirming.set(false);
  }

  /** **Move to Active** in the menu: the menu closes and the move is sent at once. */
  protected moveToActive(): void {
    this.menuOpen.set(false);
    void this.sendAction('moveToActive');
  }

  /**
   * **Try again** in the "Couldn't save…" banner: the same action, with the version of the Job shown. For Add invoice
   * again, a Job read meanwhile that no longer takes it from its Estimate (it has an Invoice, its Estimate is gone, it
   * is not Active) sends nothing: the banner goes and the Job is read again, so the screen shows what is true now.
   */
  protected retry(): void {
    const failure = this.failure();
    if (!failure || failure.kind === 'refused' || this.busy()) {
      return;
    }
    if (failure.action !== 'addInvoice') {
      void this.sendAction(failure.action);
      return;
    }
    const job = this.job.value();
    if (job?.estimate && canAddInvoice(job.status, true, !!job.invoice, job.estimate.status)) {
      void this.addInvoice();
      return;
    }
    this.failure.set(null);
    this.job.reload();
  }

  /**
   * A failed Add invoice again: the server refused it (the Job changed meanwhile), so the Job is read again with no
   * banner; else (no signal, a `500`) "Couldn't save…" with Try again, and the Job stays as shown.
   */
  private onAddInvoiceFailed(error: unknown): void {
    if (isBadRequest(error) || isConflict(error) || isNotFound(error)) {
      this.failure.set(null);
      this.job.reload();
      return;
    }
    this.failure.set({ kind: 'save', action: 'addInvoice' });
    afterNextRender(() => this.failureBanner()?.focus(), { injector: this.injector });
  }

  /** **Reload** in the conflict banner of a status change. */
  protected reloadAfterStatusFailure(): void {
    if (this.busy()) {
      return;
    }
    this.failure.set(null);
    this.job.reload();
  }

  /**
   * Sends `action`: a status change with the version of the Job shown, a delete with none. The dialog closes when the
   * answer is in.
   */
  protected async sendAction(action: JobAction): Promise<void> {
    const job = this.job.value();
    if (!job || this.busy()) {
      return;
    }
    this.actionSaving.set(true);
    let deleted = false;
    try {
      if (action === 'delete') {
        await this.deleteJob(job.id);
        deleted = true;
      } else {
        const changed = await firstValueFrom(
          action === 'cancel'
            ? this.jobs.cancel(job.id, job.version)
            : this.jobs.moveToActive(job.id, job.version),
        );
        if (!this.destroyRef.destroyed) {
          this.failure.set(null);
          this.job.set(changed);
        }
      }
    } catch (error: unknown) {
      if (!this.destroyRef.destroyed) {
        this.onActionFailed(action, error);
      }
    } finally {
      // A deleted Job keeps the page busy: it is about to go, and nothing may be sent for it.
      if (!deleted) {
        this.actionSaving.set(false);
      }
      this.confirming.set(false);
      this.confirmingDelete.set(false);
    }
    if (deleted && !this.destroyRef.destroyed) {
      this.failure.set(null);
      // The menu and the dialog hold no history entry, so the Job's own entry is the current one.
      const left = await this.appHistory.backTo(JOBS_URL);
      if (!left && !this.destroyRef.destroyed) {
        // The Jobs list did not open: the Job is gone, so the screen says so, and is usable again.
        this.actionSaving.set(false);
        this.gone.set(true);
      }
    }
  }

  /** `DELETE` of the Job; a Job already gone (`404`) is deleted too. */
  private async deleteJob(id: string): Promise<void> {
    try {
      await firstValueFrom(this.jobs.delete(id), { defaultValue: undefined });
    } catch (error: unknown) {
      if (!isNotFound(error)) {
        throw error;
      }
    }
  }

  /** **…** in the header; nothing while a status change, a Visit request or a read is on its way. */
  private openMenu(): void {
    if (!this.busy()) {
      this.menuOpen.set(true);
    }
  }

  private onActionFailed(action: JobAction, error: unknown): void {
    if (action === 'delete') {
      const code = refusalCode(error, DELETE_RULE_CODES);
      if (code !== undefined) {
        // The Job can't be deleted now: it is read again, so the menu shows what is allowed, and the banner says why.
        this.failure.set({ kind: 'refused', message: errorMessageFor(code) });
        this.job.reload();
        afterNextRender(() => this.failureBanner()?.focus(), { injector: this.injector });
        return;
      }
    } else if (refusalCode(error, STATUS_RULE_CODES) !== undefined || isNotFound(error)) {
      // The Job is not what the screen showed, or is gone: it is read again and shown as it is, with no banner.
      this.failure.set(null);
      this.job.reload();
      return;
    }
    this.failure.set({ kind: isConflict(error) ? 'conflict' : 'save', action });
    afterNextRender(() => this.failureBanner()?.focus(), { injector: this.injector });
  }
}

/**
 * The code of a `400 validation.failed` with one of `codes` on `id`: a status rule (Design Note 3.5-T1b,
 * `JobStatusRuleErrors`) or a delete rule (Design Note 3.6-T1); `undefined` for any other answer.
 */
function refusalCode(
  error: unknown,
  codes: readonly ApiFieldErrorCode[],
): ApiFieldErrorCode | undefined {
  const problem = error as Partial<ApiProblemDetails> | undefined;
  if (problem?.code !== ApiProblemDetailsCode.Validation_failed) {
    return undefined;
  }
  return (problem.errors ?? []).find(
    (fieldError) => fieldError.field === 'id' && codes.includes(fieldError.code),
  )?.code;
}

/**
 * `409 resource.changed_elsewhere` (or a bare `409`, as `toJobError` reads it): the Job was changed on another
 * device.
 */
function isConflict(error: unknown): boolean {
  const problem = error as { code?: unknown; status?: unknown } | undefined;
  return (
    problem?.code === ApiProblemDetailsCode.Resource_changed_elsewhere || problem?.status === 409
  );
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
