import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Stub for 3.1-T2b; 3.1-T2c builds it, and 3.3-T2b extends it (it must not create another). The Visits part of the New
 * Job form: the Visits listed by date and start time, and Add visit until there are 5.
 */
@Component({
  selector: 'app-visits-part',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisitsPart {}
