import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { JOB_STATUS_SAVE_ERROR_MESSAGE, errorMessageFor } from '../../../api/error-messages';
import {
  ApiFieldErrorCode,
  ApiProblemDetails,
  ApiProblemDetailsCode,
  JobStatus,
  SwaggerException,
} from '../../../api/generated/api-client';
import { ScreenHeaderService } from '../../../layout/provider-shell/screen-header/screen-header.service';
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
import { JobCard } from '../job-card/job-card';
import { JobCustomerPart } from '../job-customer-part/job-customer-part';
import { JobMenu } from '../job-menu/job-menu';
import { JobService } from '../job.service';
import { VisitsPart } from '../visits-part/visits-part';

/** The banner of a failed read, with Try again. */
export const JOB_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

/** A Job that is gone, or never was this Provider's (the API does not tell the two apart). */
export const JOB_NOT_FOUND_MESSAGE = 'This job no longer exists.';

/** The two status changes of the Job menu. */
type StatusAction = 'cancel' | 'moveToActive';

/** A status change that failed and shows a banner: "Couldn't save…" with Try again, or the conflict with Reload. */
interface StatusFailure {
  readonly kind: 'save' | 'conflict';
  readonly action: StatusAction;
}

/** The `400` codes of a status rule (Design Note 3.5-T1b): the Job is not in the status the screen showed. */
const STATUS_RULE_CODES: readonly ApiFieldErrorCode[] = [
  ApiFieldErrorCode.Job_completed_locked,
  ApiFieldErrorCode.Job_already_canceled,
  ApiFieldErrorCode.Job_not_canceled,
];

/**
 * The Job screen at `/jobs/:id` (Design Note 3.4-T1c): the Job card, the Customer part and the Visits part of one Job.
 *
 * The header is the shell's: ← Back (the history, or the Jobs tab when opened directly) and the route title "Selected
 * job". There is no bell on this screen. **…** (`ScreenHeaderService.setMenu`) is given to the header only for a loaded
 * Active or Canceled Job, never while loading, on an error, when the Job is not found, or for a Completed Job; it opens
 * the Job menu (3.5-T2c; 3.6 adds Edit and Delete job). The page clears what it gave the header when it is left.
 *
 * The Visits are `readOnly` for a Completed or Canceled Job. **Add visit** and the Visit cards are not connected until
 * 3.3-T3.
 *
 * Status changes (Design Note 3.5-T2c): **Cancel job** in the menu asks "Cancel this job?" first; **Move to Active**
 * runs at once. Each sends the `version` of the Job shown; the returned Job is set into the resource (no new read), so
 * the chip, **Add visit**, **…** and the next version follow it. No toast, no banner; the Provider stays here. While a
 * change or a read of the Job is on its way the dialog, Try again and Reload are busy and **…** does nothing, so a
 * second tap never sends a version that is about to change; an answer after the page is left changes nothing. A
 * failure keeps the Job as shown: a `409` shows the conflict banner with **Reload**; a status rule `400` or a `404`
 * reads the Job again with no banner (a `404` then shows "This job no longer exists."); no signal, a `500` or anything
 * else shows "Couldn't save…" with **Try again**, which sends the same action again.
 *
 * States, as on the Customer card: a skeleton after 300 ms, "Couldn't load. Check your signal and try again." with
 * **Try again**, and a `404` (a problem body or a bare `404`) as "This job no longer exists." with "Back to jobs".
 */
@Component({
  selector: 'app-job-page',
  imports: [
    Banner,
    ConfirmDialog,
    JobCard,
    JobCustomerPart,
    JobMenu,
    RouterLink,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    VisitsPart,
  ],
  templateUrl: './job-page.html',
  styleUrl: './job-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobPage {
  private readonly jobs = inject(JobService);
  private readonly route = inject(ActivatedRoute);
  private readonly header = inject(ScreenHeaderService);
  private readonly injector = inject(Injector);

  protected readonly loadErrorText = JOB_LOAD_ERROR_MESSAGE;
  protected readonly notFoundText = JOB_NOT_FOUND_MESSAGE;
  protected readonly saveErrorText = JOB_STATUS_SAVE_ERROR_MESSAGE;
  protected readonly conflictText = errorMessageFor(
    ApiProblemDetailsCode.Resource_changed_elsewhere,
  );

  /** The Job menu is open. */
  protected readonly menuOpen = signal(false);
  /** "Cancel this job?" is open. */
  protected readonly confirming = signal(false);
  /** A status change is on its way. */
  protected readonly saving = signal(false);
  /**
   * A status change or a read of the Job is on its way: **…**, Try again and Reload do nothing, so nothing is sent
   * with the version of a Job that is about to change.
   */
  protected readonly busy = computed(() => this.saving() || this.job.isLoading());
  /** The page is gone: a late answer changes nothing. */
  private destroyed = false;
  /** The last status change failed and shows a banner. */
  protected readonly failure = signal<StatusFailure | null>(null);
  private readonly failureBanner = viewChild<Banner>('failureBanner');

  private readonly id = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id') ?? '')),
    { initialValue: this.route.snapshot.paramMap.get('id') ?? '' },
  );

  protected readonly job = rxResource({
    params: () => this.id() || undefined,
    stream: ({ params }) => this.jobs.get(params),
  });

  protected readonly notFound = computed(
    () => this.job.status() === 'error' && isNotFound(this.job.error()),
  );

  protected readonly state = computed<ScreenLoadState>(() => screenStateOf(this.job));

  /** Completed and Canceled Jobs cannot change their Visits. */
  protected readonly visitsReadOnly = computed(() => this.job.value()?.status !== JobStatus.Active);

  constructor() {
    // No bell on this screen in any state; the right side is empty where there is no **…**.
    this.header.setBell(false);

    // **…** only for a loaded Active or Canceled Job.
    effect(() => {
      const job = this.state() === 'content' && !this.notFound() ? this.job.value() : undefined;
      this.header.setMenu(
        job && (job.status === JobStatus.Active || job.status === JobStatus.Canceled)
          ? { label: 'More actions', run: () => this.openMenu() }
          : null,
      );
    });
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.header.clear();
    });
  }

  /** **Back to job**, the scrim, Esc, ✕ or a swipe down. */
  protected closeMenu(): void {
    this.menuOpen.set(false);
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
    void this.send('moveToActive');
  }

  /** **Try again** in the "Couldn't save…" banner: the same action, with the version of the Job shown. */
  protected retry(): void {
    const failure = this.failure();
    if (failure) {
      void this.send(failure.action);
    }
  }

  /** **Reload** in the conflict banner. */
  protected reload(): void {
    if (this.busy()) {
      return;
    }
    this.failure.set(null);
    this.job.reload();
  }

  /** Sends `action` with the version of the Job shown; the dialog closes when the answer is in. */
  protected async send(action: StatusAction): Promise<void> {
    const job = this.job.value();
    if (!job || this.busy()) {
      return;
    }
    this.saving.set(true);
    try {
      const changed = await firstValueFrom(
        action === 'cancel'
          ? this.jobs.cancel(job.id, job.version)
          : this.jobs.moveToActive(job.id, job.version),
      );
      if (!this.destroyed) {
        this.failure.set(null);
        this.job.set(changed);
      }
    } catch (error: unknown) {
      if (!this.destroyed) {
        this.onFailed(action, error);
      }
    } finally {
      this.saving.set(false);
      this.confirming.set(false);
    }
  }

  /** **…** in the header; nothing while a status change or a read is on its way. */
  private openMenu(): void {
    if (!this.busy()) {
      this.menuOpen.set(true);
    }
  }

  private onFailed(action: StatusAction, error: unknown): void {
    if (isStatusRuleRefusal(error) || isNotFound(error)) {
      // The Job is not what the screen showed, or is gone: it is read again and shown as it is, with no banner.
      this.failure.set(null);
      this.job.reload();
      return;
    }
    const conflict =
      (error as Partial<ApiProblemDetails> | undefined)?.code ===
      ApiProblemDetailsCode.Resource_changed_elsewhere;
    this.failure.set({ kind: conflict ? 'conflict' : 'save', action });
    afterNextRender(() => this.failureBanner()?.focus(), { injector: this.injector });
  }
}

/** A `400 validation.failed` with a status rule code on `id` (Design Note 3.5-T1b, `JobStatusRuleErrors`). */
function isStatusRuleRefusal(error: unknown): boolean {
  const problem = error as Partial<ApiProblemDetails> | undefined;
  return (
    problem?.code === ApiProblemDetailsCode.Validation_failed &&
    (problem.errors ?? []).some(
      (fieldError) => fieldError.field === 'id' && STATUS_RULE_CODES.includes(fieldError.code),
    )
  );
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
