import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { JobStatus } from '../../../api/generated/api-client';
import { formatDate } from '../../../shared/formatting/date';
import { jobStatusLook } from '../../../shared/jobs/job-statuses';
import { StatusChip } from '../../../shared/ui/status-chip/status-chip';

/**
 * The Job card at the top of the Job screen (Design Note 3.4-T1c, layouts/job/): the whole description (never cut
 * off), a line, then "Created MM/DD/YYYY" from `createdOn` and the status chip right of it (3.5-T2c): the word and
 * family from the Job status registry (Active light blue, Completed green, Canceled red; the word always shows, so
 * colour is never the only signal). A Completed Job with `paidOn` adds "Paid MM/DD/YYYY" under "Created" (Design Note
 * 5.10-T2, decision 5; layout `job_completed_paid`), in the words of the Jobs list row; it comes after the chip in the
 * DOM, so "Created …" is still read right before the status.
 */
@Component({
  selector: 'app-job-card',
  imports: [StatusChip],
  templateUrl: './job-card.html',
  styleUrl: './job-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobCard {
  readonly description = input.required<string>();
  /** The day the Job was created, `yyyy-MM-dd`. */
  readonly createdOn = input.required<string>();
  readonly status = input.required<JobStatus>();
  /** The day the Job's Invoice was paid, `yyyy-MM-dd`, or `null`: shown only for a Completed Job. */
  readonly paidOn = input<string | null | undefined>(null);

  protected readonly created = computed(() => formatDate(this.createdOn()));
  /** "Paid MM/DD/YYYY" of a Completed Job, or `null`. */
  protected readonly paid = computed(() => {
    const paidOn = this.paidOn();
    return this.status() === JobStatus.Completed && paidOn ? `Paid ${formatDate(paidOn)}` : null;
  });
  protected readonly look = computed(() => jobStatusLook(this.status()));
}
