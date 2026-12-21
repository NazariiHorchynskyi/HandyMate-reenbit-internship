import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { JOB_NOUN, counterText } from '../../customers/customer-search';
import { JobListItemResponse } from '../../../api/generated/api-client';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
} from '../../ui/screen-state/screen-state';
import { JobListService } from '../../jobs/job-list.service';
import { Sheet } from '../../ui/sheet/sheet';
import { Skeleton } from '../../ui/skeleton/skeleton';
import { ChooseJobCard } from '../choose-job-card/choose-job-card';
import { DocumentKind } from '../document-views';
import { JobChoice, jobChoiceOf, jobsToChoose } from '../job-choice';
import { searchJobs } from '../../jobs/job-search';
import { NoMatch } from '../../ui/no-match/no-match';
import { SearchField } from '../../ui/search-field/search-field';

/** The second line of the no-match state: why a Job may be missing. */
export const CHOOSE_JOB_HINT = "Jobs that already have an estimate or an invoice aren't shown.";

/**
 * Choose job (Design Note 4.14-T1, data flow 3 to 5; layouts/estimate-from-list/choose_job_*): the shared bottom sheet
 * over the new Estimate form opened from the Estimates list, or the new Invoice form opened from the Invoices list
 * (Design Note 5.6-T1), as the Item picker over the same form.
 *
 * - It reads `GET /api/jobs` each time it opens (it is made on each opening), so a Job taken on another device is gone
 *   the next time. While it loads the skeleton shows; a failed read shows the centred "Couldn't load…" with Try again.
 * - It lists the Active Jobs with no Estimate and no Invoice that take a new document of its `kind` ('estimate' by
 *   default, 'invoice' from the Invoices list, Design Note 5.6-T1; `jobsToChoose`), in the server's order (newest
 *   first), each as a `ChooseJobCard`.
 * - "Search jobs" (hint "Job, customer or address", ✕ "Clear search") filters in the browser: every word in the title,
 *   the Customer's name or the address (`searchJobs`). No match shows "No jobs found for '{text}'." and the hint.
 * - A tap on a card emits `chosen` with the Job as the form keeps it; ✕, Esc, the scrim and Back (`requestClose`) emit
 *   `closed`. One result at most; the caller removes the sheet on either.
 * - The focus goes to the content on open, not to the search field, so the phone keyboard stays closed.
 */
@Component({
  selector: 'app-choose-job',
  imports: [
    ChooseJobCard,
    NoMatch,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    SearchField,
    Sheet,
    Skeleton,
  ],
  templateUrl: './choose-job.html',
  styleUrl: './choose-job.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChooseJob {
  private readonly jobList = inject(JobListService);

  /** The document the Job is for: Choose job lists the Jobs that take it. */
  readonly kind = input<DocumentKind>('estimate');
  /** A Job was tapped. */
  readonly chosen = output<JobChoice>();
  /** ✕, Esc, the scrim or Back: nothing chosen. */
  readonly closed = output<void>();

  protected readonly skeletonCards = [1, 2, 3];

  /** The read of the Jobs: on its way, failed, or its rows. */
  private readonly read = signal<
    | { readonly kind: 'loading' | 'error' }
    | { readonly kind: 'loaded'; readonly items: readonly JobListItemResponse[] }
  >({ kind: 'loading' });
  private subscription: Subscription | undefined;
  /** A result was returned: any later one is ignored. */
  private finished = false;

  /** What is in the search field, as typed. */
  protected readonly text = signal('');

  /** The Jobs that take a new document of `kind`, in the server's order. */
  protected readonly jobs = computed(() => {
    const read = this.read();
    return read.kind === 'loaded' ? jobsToChoose(read.items, this.kind()) : [];
  });
  protected readonly found = computed(() => searchJobs(this.jobs(), this.text()));

  /** "5 jobs"; while searching "1 job found". */
  protected readonly counter = computed(() =>
    counterText(this.found().length, this.text().trim() !== '', JOB_NOUN, JOB_NOUN),
  );

  protected readonly state = computed<ScreenLoadState>(() => {
    const kind = this.read().kind;
    if (kind !== 'loaded') {
      return kind;
    }
    // A search with no match is `content`: the template shows the shared no-match line.
    return this.jobs().length === 0 ? 'empty' : 'content';
  });

  /** No Job at all to choose from. */
  protected readonly empty = {
    title: 'No jobs without an estimate or an invoice.',
    text: 'Create a new job first.',
  };

  /** The grey line under "No jobs found for '…'.". */
  protected readonly noMatchHint = CHOOSE_JOB_HINT;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.subscription?.unsubscribe());
    this.load();
  }

  /** Back: closes the sheet as ✕ does. */
  requestClose(): void {
    this.close();
  }

  protected close(): void {
    if (!this.finished) {
      this.finished = true;
      this.closed.emit();
    }
  }

  protected choose(job: JobListItemResponse): void {
    if (!this.finished) {
      this.finished = true;
      this.chosen.emit(jobChoiceOf(job));
    }
  }

  protected onSearch(value: string): void {
    this.text.set(value);
  }

  protected load(): void {
    this.subscription?.unsubscribe();
    this.read.set({ kind: 'loading' });
    this.subscription = this.jobList.list().subscribe({
      next: (list) => this.read.set({ kind: 'loaded', items: list.items }),
      error: () => this.read.set({ kind: 'error' }),
    });
  }
}
