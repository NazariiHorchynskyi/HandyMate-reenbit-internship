import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { JobListItemResponse, JobStatus } from '../../../api/generated/api-client';
import { formatDate } from '../../../shared/formatting/date';
import { jobStatusLook } from '../../../shared/jobs/job-statuses';
import { Icon } from '../../../shared/ui/icon/icon';
import { StatusChip } from '../../../shared/ui/status-chip/status-chip';

/**
 * One Job of the Jobs list (layouts/jobs-list/, Design Note 3.7-T2, data flow 6): the description in bold, the
 * Customer, the address (left out when there is none), then the date of the Visit with a calendar icon and its
 * purpose on one line ending with "…", and › on the right. A Job whose Visits are over (Visits done) shows its last Visit.
 * A Completed or Canceled Job shows a chip with the word and the date instead of the date and the purpose. At least
 * 64 px high and highlighted while pressed; only the purpose is cut, everything else wraps.
 *
 * The whole row is the link to `/jobs/{id}`. `opened` fires on the tap, before the navigation, so the page can save a
 * search text still waiting for the URL.
 */
@Component({
  selector: 'app-job-row',
  imports: [Icon, RouterLink, StatusChip],
  templateUrl: './job-row.html',
  styleUrl: './job-row.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JobRow {
  readonly job = input.required<JobListItemResponse>();
  /** The row was tapped. */
  readonly opened = output();

  /** The Visit the row shows: the next one, else the last (every Visit is over). */
  protected readonly visit = computed(() => this.job().nextVisit ?? this.job().lastVisit);

  protected readonly date = computed(() => {
    const visit = this.visit();
    return visit ? formatDate(visit.date) : undefined;
  });

  /**
   * The chip of a Completed or Canceled Job: "Paid 11/28/2026" (green) or "Canceled 11/24/2026" (red). The colour is
   * the family of the status in the shared registry; the word is the row's own, with the date.
   */
  protected readonly chip = computed(() => {
    const { status, paidOn, canceledOn } = this.job();
    if (status === JobStatus.Completed) {
      return {
        family: jobStatusLook(status).family,
        text: paidOn ? `Paid ${formatDate(paidOn)}` : 'Paid',
      };
    }
    if (status === JobStatus.Canceled) {
      return {
        family: jobStatusLook(status).family,
        text: canceledOn ? `Canceled ${formatDate(canceledOn)}` : 'Canceled',
      };
    }
    return undefined;
  });
}
