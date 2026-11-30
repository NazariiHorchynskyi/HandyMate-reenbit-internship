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
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, firstValueFrom, map } from 'rxjs';
import { ERROR_MESSAGES, SAVE_NETWORK_ERROR_MESSAGE } from '../../../api/error-messages';
import {
  AddVisitRequest,
  ApiProblemDetailsCode,
  JobResponse,
  JobStatus,
  SwaggerException,
  UpdateVisitRequest,
  VisitResponse,
} from '../../../api/generated/api-client';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
import { OverlayHistory } from '../../../shared/history/overlay-history';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
  screenStateOf,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { JobCard } from '../job-card/job-card';
import { JobCustomerPart } from '../job-customer-part/job-customer-part';
import { JobService } from '../job.service';
import { VisitError, toVisitError } from '../visit-errors';
import { provideVisitNow } from '../visit-now';
import { requestOf, visitViewOf } from '../visit-rules';
import { VisitSheet, VisitSheetError } from '../visit-sheet/visit-sheet';
import { VisitView } from '../visit-view';
import { MAX_VISITS, VisitsPart, compareVisits } from '../visits-part/visits-part';

/** The banner of a failed read, with Try again. */
export const JOB_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

/** A Job that is gone, or never was this Provider's (the API does not tell the two apart). */
export const JOB_NOT_FOUND_MESSAGE = 'This job no longer exists.';

/** The key the page adds to `history.state` on the history entry of the Visit sheet that is open over the Job. */
const OVERLAY_ENTRY_KEY = 'jobVisitSheet';

/** The request the Visit sheet sent last: what **Try again** sends once more. */
type Attempt =
  | { readonly kind: 'add'; readonly body: AddVisitRequest }
  | { readonly kind: 'update'; readonly visitId: string; readonly body: UpdateVisitRequest }
  | { readonly kind: 'delete'; readonly visitId: string };

/**
 * The Job screen at `/jobs/:id` (Design Note 3.4-T1c): the Job card, the Customer part and the Visits part of one Job.
 *
 * The header is the shell's: ← Back (the history, or the Jobs tab when opened directly) and the route title "Selected
 * job". There is no bell on this screen. **…** (`ScreenHeaderService.setMenu`) is given to the header only for a loaded
 * Active or Canceled Job, never while loading, on an error, when the Job is not found, or for a Completed Job; it does
 * nothing yet (the menu comes with 3.5-T2c and 3.6). The page clears what it gave the header when it is left.
 *
 * The Visits are `readOnly` for a Completed or Canceled Job. **…** is not connected until 3.5-T2c.
 *
 * **Add visit** and a Visit card open the Visit sheet over the screen (Design Note 3.3-T3): `canDelete` with more
 * than one Visit, `locked` for a Job that is not Active, never `unsaved`, so a Visit that is over is view only. The
 * page sends each Save and Delete through `JobService` (`addVisit`, `updateVisit` with the Visit's `version`,
 * `deleteVisit`) and applies the answer to the Job it shows: appends, replaces or removes the Visit, sorts, closes the
 * sheet; no second request, no toast. A failed request (`toVisitError`) stays in the sheet with what was typed: no
 * signal or a server error is the danger banner with **Try again** (a Save runs again with the fields as they are
 * now, a Delete sends the same request); `409` and the `400` codes of a changed Job or Visit the amber banner with
 * **Reload** (reads the Job, closes the sheet; a failed read keeps the sheet and says so); field codes show under
 * their field; a `404` on add or edit closes the sheet and reads the Job at once, on delete it is done. A result
 * after the page is left (or the Job changed) is ignored. Back with the sheet open acts
 * as ✕, with one history entry (`OverlayHistory`, as My Items).
 *
 * States, as on the Customer card: a skeleton after 300 ms, "Couldn't load. Check your signal and try again." with
 * **Try again**, and a `404` (a problem body or a bare `404`) as "This job no longer exists." with "Back to jobs".
 */
@Component({
  selector: 'app-job-page',
  imports: [
    JobCard,
    JobCustomerPart,
    RouterLink,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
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
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly visitSheet = viewChild(VisitSheet);
  private readonly visitsPart = viewChild(VisitsPart);

  protected readonly loadErrorText = JOB_LOAD_ERROR_MESSAGE;
  protected readonly notFoundText = JOB_NOT_FOUND_MESSAGE;

  private readonly id = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  protected readonly job = rxResource({
    params: () => this.id() || undefined,
    stream: ({ params }) => this.jobs.get(params),
  });

  /** A read for Reload found the Job gone: the screen says so, as for a `404` of the first read. */
  private readonly gone = linkedSignal({ source: this.id, computation: () => false });

  protected readonly notFound = computed(
    () => this.gone() || (this.job.status() === 'error' && isNotFound(this.job.error())),
  );

  protected readonly state = computed<ScreenLoadState>(() => screenStateOf(this.job));

  /** Completed and Canceled Jobs cannot change their Visits. */
  protected readonly visitsReadOnly = computed(() => this.job.value()?.status !== JobStatus.Active);

  /** The Visit sheet shows over the screen. */
  protected readonly sheetOpen = linkedSignal({ source: this.id, computation: () => false });
  /** The index in the Job's `visits` of the Visit open in the sheet; `null` for Add visit. */
  private readonly editedIndex = signal<number | null>(null);
  /** The Visit open in the sheet; `null` for Add visit. */
  protected readonly editedVisit = computed<VisitView | null>(() => {
    const index = this.editedIndex();
    const visit = index === null ? undefined : this.job.value()?.visits[index];
    return visit === undefined ? null : visitViewOf(visit);
  });
  /** Delete visit shows: never on the only Visit. */
  protected readonly canDeleteVisit = computed(() => (this.job.value()?.visits.length ?? 0) > 1);

  /** A request of the sheet is on its way. */
  protected readonly saving = signal(false);
  /** Reload reads the Job again. */
  protected readonly reloading = signal(false);
  /** What the last request failed with, shown in the sheet. */
  protected readonly error = signal<VisitSheetError | null>(null);
  /** Set at once by `send`, so a double tap sends once. */
  private sending = false;
  /** The request sent last: Try again sends it once more. */
  private attempt: Attempt | null = null;

  /** The one history entry for the sheet that is open over the Job (the helper is shared with My Items). */
  private readonly history = new OverlayHistory({
    key: OVERLAY_ENTRY_KEY,
    isOpen: () => this.sheetOpen(),
    onBack: () => this.onBack(),
    onAway: () => this.closeSheet(),
  });

  constructor() {
    // No bell on this screen in any state; the right side is empty where there is no **…**.
    this.header.setBell(false);

    // **…** only for a loaded Active or Canceled Job.
    effect(() => {
      const job = this.state() === 'content' && !this.notFound() ? this.job.value() : undefined;
      this.header.setMenu(
        job && (job.status === JobStatus.Active || job.status === JobStatus.Canceled)
          ? { label: 'More actions', run: () => undefined }
          : null,
      );
    });
    this.destroyRef.onDestroy(() => this.header.clear());
  }

  protected addVisit(): void {
    if (this.saving() || this.reloading()) {
      return;
    }
    this.openSheet(null);
  }

  /** A Visit card was tapped: the sheet opens for the Visit at `index` in the Job's `visits`. */
  protected openVisit(index: number): void {
    if (this.saving() || this.reloading() || this.job.value()?.visits[index] === undefined) {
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
    if (!this.saving() && !this.reloading()) {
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
   * Back from the page's entry: what is on top closes, as ✕. What stays open (a changed form, a request) gets the
   * entry back.
   */
  private onBack(): void {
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
   * **Reload** of the amber banner: reads the Job again and closes the sheet. Typed values stay until the answer; a
   * failed read keeps the sheet with "Couldn't load…" and Try again.
   */
  protected async reload(): Promise<void> {
    if (this.sending || this.reloading()) {
      return;
    }
    const jobId = this.id();
    this.reloading.set(true);
    try {
      const fresh: JobResponse = await firstValueFrom(this.jobs.get(jobId));
      if (this.isCurrent(jobId)) {
        this.job.set(fresh);
        this.closeSheet(null);
      }
    } catch (failure) {
      if (this.isCurrent(jobId)) {
        if (isNotFound(failure)) {
          this.closeSheet(null);
          this.gone.set(true);
        } else {
          this.error.set({
            kind: 'banner',
            variant: 'danger',
            message: JOB_LOAD_ERROR_MESSAGE,
            action: 'reload-again',
          });
        }
      }
    } finally {
      if (!this.destroyRef.destroyed) {
        this.reloading.set(false);
      }
    }
  }
}

/** A `404` is the problem body `resource.not_found` (parsed by the generated client) or a bare `404`. */
function isNotFound(error: unknown): boolean {
  const cause = (error as { cause?: unknown } | undefined)?.cause ?? error;
  if (cause instanceof SwaggerException) {
    return cause.status === 404;
  }
  return (
    (cause as { code?: unknown } | undefined)?.code === ApiProblemDetailsCode.Resource_not_found
  );
}
