import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The Home screen (Story 3.8; layouts in `layouts/home/`): the date in the header, the greeting, the upcoming Visits
 * that fit with "N of M", and See all jobs.
 *
 * A stub until the build (3.8-T2, step 3): it draws nothing, so its tests fail.
 */
@Component({
  selector: 'app-home-page',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {}
