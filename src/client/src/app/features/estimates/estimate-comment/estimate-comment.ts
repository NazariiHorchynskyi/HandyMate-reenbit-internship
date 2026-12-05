import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The Customer's comment on a Rejected Estimate (Design Note 4.6-T2 tests, decision 4; layout `estimate_rejected`;
 * DESIGN.md "Quoted comment"): "Dana asked:" with the Customer's first name (the BA, 4 Dec), then the comment in
 * quotes, as plain text. On the Provider's screen only, between the status chip and the sheet.
 *
 * Stub until the build: shows nothing.
 */
@Component({
  selector: 'app-estimate-comment',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateComment {
  /** The Customer's name as the Estimate copied it. */
  readonly customerName = input.required<string>();
  readonly comment = input.required<string>();
}
