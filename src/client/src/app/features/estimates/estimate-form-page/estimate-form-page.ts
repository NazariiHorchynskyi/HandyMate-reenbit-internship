import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PendingTasks,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  Router,
} from '@angular/router';
import { catchError, filter, firstValueFrom, forkJoin, of } from 'rxjs';
import {
  ERROR_MESSAGES,
  SAVE_NETWORK_ERROR_MESSAGE,
  errorMessageFor,
} from '../../../api/error-messages';
import {
  ApiFieldErrorCode,
  ApiProblemDetails,
  ApiProblemDetailsCode,
  JobResponse,
  JobStatus,
} from '../../../api/generated/api-client';
import { ESTIMATE_ITEMS_MAX } from '../../../api/generated/api-limits';
import { CurrentUserService } from '../../../auth/current-user.service';
import { AppHistoryService } from '../../../layout/provider-shell/app-history.service';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { OverlayHistory } from '../../../shared/history/overlay-history';
import { CatalogItemService } from '../../../shared/items/catalog-item.service';
import { ItemPicker } from '../../../shared/items/item-picker/item-picker';
import { ItemPickerResult, PickerItem } from '../../../shared/items/item-picker/item-picker-result';
import { Banner } from '../../../shared/ui/banner/banner';
import { FormFooter } from '../../../shared/ui/form-footer/form-footer';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { EstimateService } from '../estimate.service';
import {
  EstimateSheet,
  EstimateSheetCompany,
  EstimateSheetCustomer,
} from '../estimate-sheet/estimate-sheet';
import {
  ESTIMATE_LOAD_ERROR_MESSAGE,
  EstimateLineItem,
  estimateUrlOf,
  jobUrlOf,
  isRowOf,
  lineItemOf,
  newRowId,
  requestItemsOf,
  routeParam,
} from '../estimate-views';

/**
 * The key the page adds to `history.state` on its Back entry, held while the form has Line items or the picker is
 * open over it.
 */
const OVERLAY_ENTRY_KEY = 'estimateFormChanges';

/** The `400` codes on `jobId` that mean the Job takes no Estimate now: the form closes and the Job reads itself. */
const LOCKED_CODES: readonly ApiFieldErrorCode[] = [
  ApiFieldErrorCode.Job_locked,
  ApiFieldErrorCode.Job_completed_locked,
];

/**
 * A failed Save that shows a banner: "Couldn't save…" with Try again, the conflict with Reload, or a refusal of the
 * rows (`400` with an `estimate.*` code) with its text and no action (Design Note 4.2-T3, decision F).
 */
type SaveFailure = 'save' | 'conflict' | 'refused';

/** Where the form goes when the Job it was opened on takes no new Estimate. */
type AwayTarget = { readonly kind: 'job' } | { readonly kind: 'estimate'; readonly id: string };

/**
 * The new Estimate form at `/jobs/:jobId/estimates/new` (Design Note 4.1-T2 build; layouts `estimate_new_empty`,
 * `estimate_new_with_items`, `estimate_discard`, `estimate_save_error`): a full screen over the Job (route
 * `data.fullScreen`, no tab bar), "‹ Job" and "New estimate" centred, no bell, the Estimate sheet filled from the Job
 * and the Company profile (both read when the form opens), and Cancel and Save fixed at the bottom.
 *
 * "Changed" means the form has Line items (they come through the sheet's `items`; the picker of 4.2 writes them). Save
 * is inactive with none and while a request is on its way. While changed, the page holds one `OverlayHistory` entry,
 * so Back asks "Discard changes?" (Keep editing first) and the URL stays; Cancel and "‹ Job" (`HeaderBack.run`) ask
 * the same through `FormFooter.requestClose`. Every way out first gives that entry back (`exit()`), then goes back to
 * the Job (`AppHistoryService.back`, or the Job in place of the form when it was opened directly), or opens the
 * Estimate in place of the form (`replaceUrl`), so the history ends as Job → Estimate.
 *
 * Save sends `POST /api/jobs/{jobId}/estimates` once (`sending` stops a double tap); the answer opens the read-only
 * Estimate. Failures (Design Note 4.1-T2 build, decision 4):
 * - `400` with `job.locked` or `job.completed_locked` on `jobId`: no banner, back to the Job, which reads itself;
 * - `409 estimate.already_exists`: no banner, the Job is read again and its Estimate opened; when that read fails or
 *   shows none, the save banner;
 * - `409 resource.changed_elsewhere` (the Provider's version: the profile, the tax or another new Estimate changed
 *   elsewhere): the amber banner with **Reload**, which reads the Job and the profile again: the Job's Estimate opens
 *   when it has one, else the sheet shows both as read, the banner closes and the items stay, so Save can be tapped
 *   again; a failed read keeps it;
 * - anything else (no signal, a `500`, another `400`, such as an `estimate.item_*` code until 4.2): "Couldn't save.
 *   Check your signal and try again. Nothing you typed is lost." with **Try again**, which sends the same items.
 *
 * A failed read of the Job or the profile shows "Couldn't load. Check your signal and try again." with Try again,
 * which reads both again; Save stays inactive.
 *
 * A Job that takes no new Estimate (a stale or direct URL) is sent away as soon as it is read, before the sheet
 * shows, the way Save leaves for the same cases (mentor's review of PR #369): a Canceled or Completed Job back to the
 * Job with no banner, a Job that has an Estimate to that Estimate in place of the form. When that navigation does
 * not happen, "Couldn't load…" shows, and Try again reads both again.
 */
@Component({
  selector: 'app-estimate-form-page',
  imports: [
    Banner,
    EstimateSheet,
    FormFooter,
    ItemPicker,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    StickyActionBar,
  ],
  templateUrl: './estimate-form-page.html',
  styleUrl: './estimate-form-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateFormPage {
  private readonly estimates = inject(EstimateService);
  private readonly currentUser = inject(CurrentUserService);
  private readonly header = inject(ScreenHeaderService);
  private readonly appHistory = inject(AppHistoryService);
  private readonly router = inject(Router);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly destroyRef = inject(DestroyRef);
  private readonly footer = viewChild(FormFooter);
  private readonly picker = viewChild(ItemPicker);
  private readonly catalogItems = inject(CatalogItemService);

  protected readonly loadErrorText = ESTIMATE_LOAD_ERROR_MESSAGE;
  protected readonly saveErrorText = SAVE_NETWORK_ERROR_MESSAGE;
  protected readonly conflictText =
    ERROR_MESSAGES[ApiProblemDetailsCode.Resource_changed_elsewhere];

  /** The Job of the URL; the page is not reused for another Job. */
  private readonly jobId = routeParam(inject(ActivatedRoute).snapshot, 'jobId');

  /** The Line items on the form. */
  protected readonly items = signal<readonly EstimateLineItem[]>([]);
  /** My Items for the open picker; `null` while it is closed. Read again on each tap of Choose items. */
  protected readonly pickerItems = signal<readonly PickerItem[] | null>(null);
  /** My Items is being read for the picker: Choose items is busy and a second tap is ignored. */
  protected readonly choosing = signal(false);
  /** The read of My Items failed: the banner above Choose items, with Try again. */
  protected readonly chooseFailed = signal(false);
  /** The text of a refused Save (`failure() === 'refused'`). */
  protected readonly refusedText = signal('');
  /** The ids of My Items already on the form: the picker shows them grey and does not take them again. */
  protected readonly addedIds = computed(() => {
    const rows = this.items();
    return (this.pickerItems() ?? [])
      .filter((item) => rows.some((row) => isRowOf(row, item)))
      .map((item) => item.id);
  });
  /** How many more rows the form takes: the picker's `roomLeft`. */
  protected readonly roomLeft = computed(() => ESTIMATE_ITEMS_MAX - this.items().length);
  /** Save is on its way (with the reads that follow a failure). */
  protected readonly saving = signal(false);
  /** Reload of the conflict banner reads the Job and the profile. */
  protected readonly reloading = signal(false);
  /** The last Save failed and shows a banner. */
  protected readonly failure = signal<SaveFailure | null>(null);
  /** Set at once by `save`, so a double tap sends once. */
  private sending = false;
  /** The page is leaving by a navigation of its own: nothing else starts. */
  private leaving = false;

  /** The navigation away from a Job that takes no new Estimate did not happen. */
  private readonly awayFailed = signal(false);

  private readonly providerId = computed(() => this.currentUser.user()?.providerId);

  /** The Job and the Company profile, read together when the Provider id is known. */
  protected readonly data = rxResource({
    params: () => {
      const providerId = this.providerId();
      return providerId ? { jobId: this.jobId, providerId } : undefined;
    },
    stream: ({ params }) =>
      forkJoin({
        job: this.estimates.job(params.jobId),
        profile: this.estimates.profile(params.providerId),
      }),
  });

  /** Where the form goes instead of showing, when the Job as read takes no new Estimate. */
  private readonly awayTarget = computed<AwayTarget | null>(() =>
    this.data.hasValue() ? awayTargetOf(this.data.value().job) : null,
  );

  /**
   * `/api/me` answered with no Provider id (or failed): nothing can be read, so it is a failed load. A Job that takes
   * no new Estimate keeps the skeleton while the form leaves, or the failed load when it could not.
   */
  protected readonly state = computed<ScreenLoadState>(() => {
    if ((this.currentUser.loaded() && !this.providerId()) || this.awayFailed()) {
      return 'error';
    }
    return this.awayTarget() ? 'loading' : screenStateOf(this.data);
  });

  /** What the sheet shows, from the Job and the profile. */
  protected readonly view = computed(() => {
    const data = this.data.hasValue() ? this.data.value() : undefined;
    if (!data) {
      return null;
    }
    const { job, profile } = data;
    const company: EstimateSheetCompany = {
      logoUrl: profile.logoUrl ?? undefined,
      businessName: profile.businessName ?? undefined,
      phones: profile.phones ?? [],
      address: profile.address ?? undefined,
    };
    const customer: EstimateSheetCustomer = {
      name: job.customer.name,
      address: job.address ?? undefined,
      phone: job.customer.phone ?? undefined,
    };
    return { company, customer, title: job.description };
  });

  protected readonly dirty = computed(() => this.items().length > 0);
  protected readonly busy = computed(() => this.saving() || this.reloading());
  protected readonly canSave = computed(() => this.state() === 'content' && this.dirty());

  /**
   * The Back entry, held while the form has Line items or the picker is open over it (the helper is shared with My
   * Items and the Job screen; Design Note 4.2-T3, decision D).
   */
  private readonly history = new OverlayHistory({
    key: OVERLAY_ENTRY_KEY,
    isOpen: () => this.dirty() || this.pickerItems() !== null,
    onBack: () => this.requestClose(),
  });

  constructor() {
    this.header.setBell(false);
    this.header.setBack({
      label: 'Job',
      url: jobUrlOf(this.jobId),
      run: () => this.requestClose(),
    });
    this.destroyRef.onDestroy(() => this.header.clear());
    // A Job that takes no new Estimate: the form leaves as soon as the Job is read (a navigation, out of the signals).
    effect(() => {
      const target = this.awayTarget();
      if (target) {
        void this.goAway(target);
      }
    });
  }

  /**
   * The sheet changed a quantity or removed a row: the Back entry is held while there are rows or the picker is open,
   * and a refused Save's banner closes (the rows are no longer the ones that were refused).
   */
  protected onItemsChange(items: readonly EstimateLineItem[]): void {
    this.items.set(items);
    this.closeRefusal();
    this.chooseFailed.set(false);
    this.syncHistory();
  }

  private closeRefusal(): void {
    if (this.failure() === 'refused') {
      this.failure.set(null);
    }
  }

  private syncHistory(): void {
    if (this.dirty() || this.pickerItems() !== null) {
      this.history.enter();
    } else {
      this.history.leave();
    }
  }

  /**
   * **Choose items**: My Items is read on each tap (an item saved in the picker shows next time), then the picker opens
   * with the room left. A failed read shows its banner with Try again, which taps again. A second tap while a read is
   * on the way is ignored, and an answer that comes after the page has left opens nothing.
   */
  protected async chooseItems(): Promise<void> {
    if (
      this.choosing() ||
      this.pickerItems() !== null ||
      this.leaving ||
      this.sending ||
      this.roomLeft() <= 0
    ) {
      return;
    }
    this.choosing.set(true);
    this.chooseFailed.set(false);
    let list: readonly PickerItem[];
    try {
      list = await firstValueFrom(this.catalogItems.list());
    } catch {
      if (!this.destroyRef.destroyed) {
        this.chooseFailed.set(true);
        this.choosing.set(false);
      }
      return;
    }
    if (this.destroyRef.destroyed) {
      return;
    }
    this.choosing.set(false);
    if (this.leaving || this.sending || this.roomLeft() <= 0) {
      return;
    }
    this.pickerItems.set(list);
    this.history.enter();
  }

  /** The picker's answer: Save adds a row for each item at the end; Cancel, ✕, Esc and the scrim add nothing. */
  protected onPicked(result: ItemPickerResult): void {
    this.pickerItems.set(null);
    if (result.kind === 'added' && result.items.length > 0) {
      const rows = result.items.map((item) => lineItemOf(item, newRowId()));
      this.items.update((items) => [...items, ...rows]);
      this.closeRefusal();
    }
    // The entry of the open picker stays for the rows; with none it is given back. Never `enter()` here: on Back the
    // helper adds the entry again itself while the form has rows.
    this.history.leave();
  }

  /** Try again of a failed load: `/api/me` again when it gave no Provider id, else the Job and the profile. */
  protected retryLoad(): void {
    if (!this.providerId()) {
      void this.currentUser.reload();
    } else {
      this.awayFailed.set(false);
      this.data.reload();
    }
  }

  /**
   * "‹ Job" and Back: with the picker open, close it as its ✕ does (or ask "Discard changes?" in its Add new item
   * form); else close the form, or ask "Discard changes?" first when there are Line items.
   */
  private requestClose(): void {
    // `pickerItems` is the truth, not the view child: that one updates with the next change detection.
    if (this.pickerItems() !== null) {
      const picker = this.picker();
      if (picker) {
        picker.requestClose();
      } else {
        this.onPicked({ kind: 'closed' });
      }
      return;
    }
    this.footer()?.requestClose();
  }

  /** Cancel with no changes, "‹ Job" with none, Discard: back to the Job. */
  protected close(): void {
    if (this.leaving) {
      return;
    }
    this.leaving = true;
    void this.leave(() => this.backToJob());
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    void this.save();
  }

  /** Save, and Try again of the save banner: sends the Line items as they are now. */
  protected async save(): Promise<void> {
    if (this.sending || this.leaving || this.reloading() || !this.canSave()) {
      return;
    }
    this.sending = true;
    this.saving.set(true);
    this.closeRefusal();
    // Only the request is in the try: a navigation that fails after the Estimate is saved is no failed Save.
    let savedId: string;
    try {
      savedId = (
        await firstValueFrom(this.estimates.create(this.jobId, requestItemsOf(this.items())))
      ).id;
    } catch (failure: unknown) {
      if (!this.destroyRef.destroyed) {
        await this.onSaveFailed(failure);
      }
      this.endSave();
      return;
    }
    if (!this.destroyRef.destroyed) {
      await this.openEstimate(savedId);
    }
    this.endSave();
  }

  private endSave(): void {
    if (!this.destroyRef.destroyed) {
      this.sending = false;
      this.saving.set(false);
    }
  }

  /**
   * **Reload** of the conflict banner: the Job and the profile are read again, as when the form opens (the conflict may
   * come from either). A Job that takes no new Estimate now is left as on open (its Estimate, or back to a Canceled or
   * Completed Job, with no banner, as Save does), even when the profile could not be read; else the sheet shows both
   * and the banner closes. A failed read of either keeps the banner.
   */
  protected async reload(): Promise<void> {
    const providerId = this.providerId();
    if (this.sending || this.leaving || this.reloading() || !providerId) {
      return;
    }
    this.reloading.set(true);
    try {
      const fresh = await firstValueFrom(
        forkJoin({
          job: this.estimates.job(this.jobId),
          // The Job alone decides whether the form is left: a failed profile read does not block that.
          profile: this.estimates.profile(providerId).pipe(catchError(() => of(null))),
        }),
      );
      if (this.destroyRef.destroyed) {
        return;
      }
      const target = awayTargetOf(fresh.job);
      if (target) {
        await this.leaveFor(target);
        return;
      }
      if (!fresh.profile) {
        return;
      }
      this.data.set({ job: fresh.job, profile: fresh.profile });
      this.failure.set(null);
    } catch {
      // The read failed: the banner stays, and Reload can be tapped again.
    } finally {
      if (!this.destroyRef.destroyed) {
        this.reloading.set(false);
      }
    }
  }

  private async onSaveFailed(failure: unknown): Promise<void> {
    const problem = failure as Partial<ApiProblemDetails> | undefined;
    if (isLocked(problem)) {
      this.failure.set(null);
      this.leaving = true;
      await this.leave(() => this.backToJob());
      return;
    }
    if (problem?.code === ApiProblemDetailsCode.Estimate_already_exists) {
      await this.openExisting();
      return;
    }
    const refusal = refusalOf(problem);
    if (refusal) {
      this.refusedText.set(errorMessageFor(refusal));
      this.failure.set('refused');
      return;
    }
    this.failure.set(
      problem?.code === ApiProblemDetailsCode.Resource_changed_elsewhere ? 'conflict' : 'save',
    );
  }

  /** `estimate.already_exists`: the Job is read again and its Estimate opened; else the save banner. */
  private async openExisting(): Promise<void> {
    try {
      const job = await firstValueFrom(this.estimates.job(this.jobId));
      if (this.destroyRef.destroyed) {
        return;
      }
      if (job.estimate) {
        this.failure.set(null);
        await this.openEstimate(job.estimate.id);
        return;
      }
    } catch {
      // Shown as a failed save below.
    }
    if (!this.destroyRef.destroyed) {
      this.failure.set('save');
    }
  }

  /**
   * The Job as read takes no new Estimate: back to the Job, or its Estimate in place of the form. When the navigation
   * does not happen, the failed load shows.
   */
  private async goAway(target: AwayTarget): Promise<void> {
    if (this.leaving) {
      return;
    }
    await this.leaveFor(target);
    if (!this.leaving && !this.destroyRef.destroyed) {
      this.awayFailed.set(true);
    }
  }

  /** Back to the Job, or its Estimate in place of the form; `leaving` is reset when the navigation does not happen. */
  private async leaveFor(target: AwayTarget): Promise<void> {
    if (target.kind === 'estimate') {
      await this.openEstimate(target.id);
    } else {
      this.leaving = true;
      await this.leave(() => this.backToJob());
    }
  }

  /** Opens the Estimate `id` in place of the form, after the Back entry is given back. */
  private async openEstimate(id: string): Promise<void> {
    this.leaving = true;
    await this.leave(() =>
      this.router.navigateByUrl(estimateUrlOf(this.jobId, id), { replaceUrl: true }),
    );
  }

  /**
   * Gives the Back entry back, then runs `go` (a navigation), with the app kept unstable until it has ended: the router
   * answers a history step in a task of its own. When the navigation does not happen (it fails, or resolves `false`),
   * the form works again: `leaving` is reset and the Back entry is held again while there are Line items.
   */
  private async leave(go: () => Promise<boolean>): Promise<void> {
    const done = this.pendingTasks.add();
    try {
      await this.history.exit();
      const went = await go().catch(() => false);
      if (!went && !this.destroyRef.destroyed) {
        this.leaving = false;
        if (this.dirty()) {
          this.history.enter();
        }
      }
    } finally {
      done();
    }
  }

  /**
   * Back to the Job's own entry, or the Job in place of the form when it was opened directly; resolves with the router,
   * `true` when the navigation ended.
   */
  private async backToJob(): Promise<boolean> {
    const ended = firstValueFrom(
      this.router.events.pipe(
        filter(
          (event) =>
            event instanceof NavigationEnd ||
            event instanceof NavigationCancel ||
            event instanceof NavigationError ||
            event instanceof NavigationSkipped,
        ),
      ),
    );
    this.appHistory.back(jobUrlOf(this.jobId));
    return (await ended) instanceof NavigationEnd;
  }
}

/** A Canceled or Completed Job goes back to itself; a Job with an Estimate opens it; an Active one takes the form. */
function awayTargetOf(job: JobResponse): AwayTarget | null {
  if (job.status === JobStatus.Canceled || job.status === JobStatus.Completed) {
    return { kind: 'job' };
  }
  return job.estimate ? { kind: 'estimate', id: job.estimate.id } : null;
}

/**
 * The first Line item code of a refused Save (`400 validation.failed`): `estimate.too_many_items` or
 * `estimate.items_required` on `items`, or an `estimate.item_*` code on `items[i]`; `undefined` for any other failure,
 * so a code of another story (such as the tax rate) is not shown as a Line item problem.
 */
function refusalOf(problem: Partial<ApiProblemDetails> | undefined): string | undefined {
  if (problem?.code !== ApiProblemDetailsCode.Validation_failed) {
    return undefined;
  }
  const errors = Array.isArray(problem.errors) ? problem.errors : [];
  return errors
    .map((fieldError) => fieldError?.code as unknown)
    .find(
      (code): code is string =>
        typeof code === 'string' &&
        (code === ApiProblemDetailsCode.Estimate_items_required ||
          code === ApiProblemDetailsCode.Estimate_too_many_items ||
          code.startsWith('estimate.item_')),
    );
}

/** A `400 validation.failed` with `job.locked` or `job.completed_locked` on `jobId`. */
function isLocked(problem: Partial<ApiProblemDetails> | undefined): boolean {
  return (
    problem?.code === ApiProblemDetailsCode.Validation_failed &&
    (Array.isArray(problem.errors) ? problem.errors : []).some(
      (fieldError) => fieldError?.field === 'jobId' && LOCKED_CODES.includes(fieldError.code),
    )
  );
}
