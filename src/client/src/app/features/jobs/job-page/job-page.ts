import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import {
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
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { JobCard } from '../job-card/job-card';
import { JobCustomerPart } from '../job-customer-part/job-customer-part';
import { JobService } from '../job.service';
import { VisitsPart } from '../visits-part/visits-part';

/** The banner of a failed read, with Try again. */
export const JOB_LOAD_ERROR_MESSAGE = "Couldn't load. Check your signal and try again.";

/** A Job that is gone, or never was this Provider's (the API does not tell the two apart). */
export const JOB_NOT_FOUND_MESSAGE = 'This job no longer exists.';

/**
 * The Job screen at `/jobs/:id` (Design Note 3.4-T1c): the Job card, the Customer part and the Visits part of one Job.
 *
 * The header is the shell's: ← Back (the history, or the Jobs tab when opened directly) and the route title "Selected
 * job". There is no bell on this screen. **…** (`ScreenHeaderService.setMenu`) is given to the header only for a loaded
 * Active or Canceled Job, never while loading, on an error, when the Job is not found, or for a Completed Job; it does
 * nothing yet (the menu comes with 3.5-T2c and 3.6). The page clears what it gave the header when it is left.
 *
 * The Visits are `readOnly` for a Completed or Canceled Job. **Add visit**, the Visit cards and **…** are not
 * connected until 3.3-T3 and 3.5-T2c.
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
          ? { label: 'More actions', run: () => undefined }
          : null,
      );
    });
    inject(DestroyRef).onDestroy(() => this.header.clear());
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
