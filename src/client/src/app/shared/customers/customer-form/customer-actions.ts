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
 * What can be done with the whole Customer, at the end of the Edit customer sheet under a line: **Archive customer**
 * (Design Note 2.3-T3, archive_button_360), a secondary button with the archive icon, or a spinner while the archive is
 * on its way. Presentational: the form asks and sends. Its own component so its styles stay out of the form's style
 * budget.
 *
 * A stub for **Delete customer** (2.3-T6): the button is not drawn yet.
 */
@Component({
  selector: 'app-customer-actions',
  imports: [Icon, Spinner],
  template: `
    <button
      #archiveButton
      class="archive-button"
      type="button"
      [disabled]="disabled()"
      [attr.aria-busy]="archiving() ? 'true' : null"
      (click)="archivePressed.emit()"
    >
      @if (archiving()) {
        <app-spinner />
      } @else {
        <app-icon name="archive" />
      }
      {{ archiveLabel }}
    </button>
  `,
  styleUrl: './customer-actions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerActions {
  /** The Customer can be deleted: **Delete customer** shows. */
  readonly canDelete = input(false);
  /** Another request is on its way: the buttons cannot be tapped. */
  readonly disabled = input(false);
  /** The archive is on its way: a spinner in place of the icon. */
  readonly archiving = input(false);
  /** The delete is on its way: a spinner on **Delete customer**. */
  readonly deleting = input(false);

  /** A tap on **Delete customer**. */
  readonly deletePressed = output<void>();
  /** A tap on **Archive customer**. */
  readonly archivePressed = output<void>();

  protected readonly archiveLabel = ARCHIVE_CUSTOMER_LABEL;

  private readonly archiveButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('archiveButton');

  /** Puts the focus back on **Archive customer** (after its confirm dialog closes). */
  focusArchive(): void {
    this.archiveButton().nativeElement.focus();
  }
}
