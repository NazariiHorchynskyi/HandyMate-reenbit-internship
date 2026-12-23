import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from '../../../ui/icon/icon';

/**
 * The answer on top of a Customer's page, above the sheet (Design Notes 4.7-T2 and 4.8-T2; shared in 5.9-T2): the
 * green block with a check ("You approved this estimate on MM/DD/YYYY.", "You paid this invoice (in cash) on
 * MM/DD/YYYY.") or, `rejected`, the amber one with no icon ("You rejected this … on MM/DD/YYYY."). Read out as a
 * status.
 */
@Component({
  selector: 'app-customer-answer-line',
  imports: [Icon],
  template: `
    <p class="answer" [class.rejected]="rejected()" role="status">
      @if (!rejected()) {
        <app-icon class="answer-icon" name="check" />
      }
      <span>{{ text() }}</span>
    </p>
  `,
  styleUrl: './customer-answer-line.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerAnswerLine {
  readonly text = input.required<string>();
  /** The amber line of a rejection, else the green one with the check. */
  readonly rejected = input(false);
}
