import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { JobStatus } from '../../../api/generated/api-client';
import { formatDate } from '../../../shared/formatting/date';

/**
 * The Job card at the top of the Job screen (Design Note 3.4-T1c, layouts/job/): the whole description (never cut
 * off), a line, then "Created MM/DD/YYYY" from `createdOn` and the status as a plain styled word (Active light blue,
 * Completed green, Canceled red; the word always shows, so colour is never the only signal). The shared status chip
 * comes with 3.5-T2c.
 */
@Component({
  selector: 'app-job-card',
  templateUrl: './job-card.html',
  styleUrl: './job-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobCard {
  readonly description = input.required<string>();
  /** The day the Job was created, `yyyy-MM-dd`. */
  readonly createdOn = input.required<string>();
  readonly status = input.required<JobStatus>();

  protected readonly created = computed(() => formatDate(this.createdOn()));
  protected readonly statusClass = computed(() => `status-${this.status().toLowerCase()}`);
}
