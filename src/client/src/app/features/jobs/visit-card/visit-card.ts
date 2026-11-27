import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatDate, formatTimeRange } from '../../../shared/formatting/formatting';
import { Icon } from '../../../shared/ui/icon/icon';
import { VisitView } from '../visit-view';

/**
 * The Visit card (Story 3.3; Design Note 3.3-T2c, section 1, developer decision of 27 Nov; one card for the Job screen
 * and New job): one button, at least 64 px high. The first line in bold is the date and the window
 * ("11/19/2026, 9:00 AM–10:00 AM"; an end earlier than the start is the next day, with no mark); the second line is the
 * Purpose in grey (wraps, never cut off); › on the right. The accessible name is the same text. A tap emits `pressed`.
 */
@Component({
  selector: 'app-visit-card',
  imports: [Icon],
  templateUrl: './visit-card.html',
  styleUrl: './visit-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisitCard {
  readonly visit = input.required<VisitView>();

  readonly pressed = output<void>();

  /** "11/19/2026, 9:00 AM–10:00 AM". */
  protected readonly when = computed(() => {
    const { date, startTime, endTime } = this.visit();
    return `${formatDate(date)}, ${formatTimeRange(startTime, endTime)}`;
  });
  /** "11/19/2026, 9:00 AM–10:00 AM, Fix the gate": the card's whole content, read as one. */
  protected readonly label = computed(() => `${this.when()}, ${this.visit().purpose}`);
}
