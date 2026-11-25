import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Icon } from '../../../shared/ui/icon/icon';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { ARCHIVE_CUSTOMER_LABEL } from '../customer-messages';

/**
 * **Archive customer** at the end of the Edit customer sheet, under a line (Design Note 2.3-T3, archive_button_360): a
 * secondary button with the archive icon, or a spinner while the archive is on its way. Presentational: the form asks
 * and sends. Its own component so its styles stay out of the form's style budget.
 */
@Component({
  selector: 'app-archive-customer-button',
  imports: [Icon, Spinner],
  template: `
    <button
      #button
      class="archive-button"
      type="button"
      [disabled]="disabled()"
      [attr.aria-busy]="busy() ? 'true' : null"
      (click)="pressed.emit()"
    >
      @if (busy()) {
        <app-spinner />
      } @else {
        <app-icon name="archive" />
      }
      {{ label }}
    </button>
  `,
  styleUrl: './archive-customer-button.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArchiveCustomerButton {
  /** Another request is on its way: the button cannot be tapped. */
  readonly disabled = input(false);
  /** The archive is on its way: a spinner in place of the icon. */
  readonly busy = input(false);

  /** A tap. */
  readonly pressed = output<void>();

  protected readonly label = ARCHIVE_CUSTOMER_LABEL;

  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');

  /** Puts the focus back on the button (after its confirm dialog closes). */
  focus(): void {
    this.button().nativeElement.focus();
  }
}
