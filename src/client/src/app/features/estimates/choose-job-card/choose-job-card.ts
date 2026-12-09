import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { JobListItemResponse } from '../../../api/generated/api-client';
import { formatDate } from '../../../shared/formatting/date';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * One Job of Choose job (Design Note 4.14-T1, data flow 3; layouts/estimate-from-list/choose_job_360): one tap target
 * with the title in bold, the Customer's name, the address (no line when there is none), "Next visit 12/01/2026 ·
 * Clean the ducts" when the Job has a Visit not yet over (no line otherwise), and ›.
 */
@Component({
  selector: 'app-choose-job-card',
  imports: [Icon],
  template: `
    <button class="card" type="button" (click)="pressed.emit()">
      <span class="text">
        <span class="title">{{ job().description }}</span>
        <span class="customer">{{ job().customerName }}</span>
        @if (job().address) {
          <span class="line">{{ job().address }}</span>
        }
        @if (visit(); as shown) {
          <span class="line">Next visit {{ shown.date }}&nbsp;· {{ shown.purpose }}</span>
        }
      </span>
      <app-icon class="chevron" name="chevron-right" />
    </button>
  `,
  styleUrl: './choose-job-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChooseJobCard {
  readonly job = input.required<JobListItemResponse>();

  /** The card was tapped. */
  readonly pressed = output<void>();

  /**
   * The next Visit's date (MM/DD/YYYY) and purpose, or `null` when the Job has no Visit that is not over. The template
   * joins the date and " ·" with a no-break space, so they stay on one line at 200% text (choose_job_large_text_360).
   */
  protected readonly visit = computed(() => {
    const next = this.job().nextVisit;
    return next ? { date: formatDate(next.date), purpose: next.purpose } : null;
  });
}
