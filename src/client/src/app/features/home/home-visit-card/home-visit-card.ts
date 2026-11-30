import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { HomeVisitResponse } from '../../../api/generated/api-client';

/**
 * The Home Visit card (Story 3.8; `layouts/home/`): the day label and the window on the left, then the purpose,
 * "customer name · address" and the job name; the whole card is the tap target, with no ›.
 *
 * A stub until the build (3.8-T2, step 3): it draws nothing, so its tests fail.
 */
@Component({
  selector: 'app-home-visit-card',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeVisitCard {
  readonly visit = input.required<HomeVisitResponse>();
  /** The Provider's today, `yyyy-MM-dd` (the page gives `VISIT_NOW().date`): the day label is counted from it. */
  readonly today = input.required<string>();
}
