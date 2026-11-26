import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CreateVisitRequest } from '../../../api/generated/api-client';

/**
 * The Visit card (Story 3.3, BA documents of 25 Nov; one card for Home, the Job screen and New job): the day in blue
 * ("Today", "Tomorrow", "Mon, Nov 30", with the year when it isn't this year), the start time in bold and "–end" in
 * grey, "(next day)" when the end is earlier than the start, a thin line, the Purpose in bold (wraps, never cut off)
 * and ›. One button: a tap emits `pressed`.
 *
 * Stub for 3.3-T2b; 3.3-T2c builds it.
 */
@Component({
  selector: 'app-visit-card',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisitCard {
  readonly visit = input.required<CreateVisitRequest>();

  readonly pressed = output<void>();
}
