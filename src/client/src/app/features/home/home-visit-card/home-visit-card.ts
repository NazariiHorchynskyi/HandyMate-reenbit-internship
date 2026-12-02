import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { HomeVisitResponse } from '../../../api/generated/api-client';
import { formatTimeRange, formatVisitDay } from '../../../shared/formatting/formatting';

/**
 * The Home Visit card (Story 3.8; `layouts/home/`; Design Note 3.8-T2 build, decision 4): one button, the whole card is
 * the tap target, with no ›. On the left the day label in blue and the window on one line ("10:00 PM–1:00 AM" past
 * midnight, with no next-day mark); a thin line; on the right the purpose, "customer name · address" (only the name
 * without an address) and the job name. The day label is counted from `today`; Home keeps only Visits that are not
 * over, so a Visit dated yesterday is one going on past midnight: "Overnight" (BA, 30 Nov). When the card is narrow
 * (large text) the day and window go on top, over a horizontal line. A tap emits `opened`.
 */
@Component({
  selector: 'app-home-visit-card',
  templateUrl: './home-visit-card.html',
  styleUrl: './home-visit-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeVisitCard {
  readonly visit = input.required<HomeVisitResponse>();
  /** The Provider's today, `yyyy-MM-dd` (the page gives `VISIT_NOW().date`): the day label is counted from it. */
  readonly today = input.required<string>();

  readonly opened = output<void>();

  /** "Today", "Tomorrow", "Wed, Nov 25", or "Overnight" for a Visit dated yesterday. */
  protected readonly day = computed(() => {
    const label = formatVisitDay(this.visit().date, this.today());
    return label === 'Yesterday' ? 'Overnight' : label;
  });
  protected readonly window = computed(() =>
    formatTimeRange(this.visit().startTime, this.visit().endTime),
  );
  /** "Oak Lane Rentals · 48 Pine Ave, Austin, TX", or the name alone. */
  protected readonly customer = computed(() => {
    const { customerName, address } = this.visit();
    return address ? `${customerName} · ${address}` : customerName;
  });
}
