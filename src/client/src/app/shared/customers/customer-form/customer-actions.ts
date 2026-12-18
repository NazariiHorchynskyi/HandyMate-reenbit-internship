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
import { ARCHIVE_CUSTOMER_LABEL, DELETE_CUSTOMER_LABEL } from '../customer-messages';

/**
 * What can be done with the whole Customer, at the end of the Edit customer sheet under a line: **Delete customer**
 * (Design Note 2.3-T6, delete_button_360), a red button drawn only while the Customer can be deleted, and under it
 * **Archive customer** (Design Note 2.3-T3), a secondary button with the archive icon. Each shows a spinner while its own
 * request is on its way. Presentational: the form asks and sends. Its own component so its styles stay out of the
 * form's style budget.
 */
@Component({
  selector: 'app-customer-actions',
  imports: [Icon, Spinner],
  template: `
    @if (canDelete()) {
      <button
        #deleteButton
        class="delete-button"
        type="button"
        [disabled]="disabled()"
        [attr.aria-busy]="deleting() ? 'true' : null"
        (click)="deletePressed.emit()"
      >
        @if (deleting()) {
          <app-spinner />
        }
        {{ deleteLabel }}
      </button>
    }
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
  /** The Customer can be deleted: **Delete customer** shows. Without it nothing takes its place, not even a reason. */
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

  protected readonly deleteLabel = DELETE_CUSTOMER_LABEL;
  protected readonly archiveLabel = ARCHIVE_CUSTOMER_LABEL;

  private readonly deleteButton = viewChild<ElementRef<HTMLButtonElement>>('deleteButton');
  private readonly archiveButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('archiveButton');

  /** Puts the focus back on **Delete customer** (after its confirm dialog closes). */
  focusDelete(): void {
    this.deleteButton()?.nativeElement.focus();
  }

  /** Puts the focus back on **Archive customer** (after its confirm dialog closes). */
  focusArchive(): void {
    this.archiveButton().nativeElement.focus();
  }
}
