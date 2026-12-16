import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { JobResponse } from '../../../api/generated/api-client';

/** The Profit part of the Job screen, after the Expenses part. Stub (Design Note 6.3/6.4/6.5-T1). */
@Component({
  selector: 'app-profit-part',
  templateUrl: './profit-part.html',
  styleUrl: './profit-part.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfitPart {
  /** The Job on screen. */
  readonly job = input.required<Pick<JobResponse, 'status' | 'invoice' | 'expensesTotal'>>();
}
