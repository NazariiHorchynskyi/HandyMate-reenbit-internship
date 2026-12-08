import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { JobListItemResponse } from '../../../api/generated/api-client';

/** One Job in Choose job. Stub for the failing tests (Design Note 4.14-T1, step B): the build fills it in. */
@Component({
  selector: 'app-choose-job-card',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChooseJobCard {
  readonly job = input.required<JobListItemResponse>();
  readonly pressed = output<void>();
}
