import { ChangeDetectionStrategy, Component } from '@angular/core';

/** How often the page asks whether the Estimate changed. */
export const VERSION_CHECK_INTERVAL_MS = 60_000;

/** A stub until the build of 4.7-T2: the failing tests compile against it. */
@Component({
  selector: 'app-customer-estimate-page',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerEstimatePage {}
