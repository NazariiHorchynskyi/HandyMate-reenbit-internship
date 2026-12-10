import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { DocumentKind, DocumentRow } from '../document-kinds';

/**
 * One Estimate or Invoice on its tab (Design Note 5.5-T2, decision 3). A stub until the build: the final inputs and
 * output, and nothing drawn.
 */
@Component({
  selector: 'app-document-card',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentCard {
  readonly document = input.required<DocumentRow>();
  /** Which list the card is on: its route segment, return label and status look. */
  readonly kind = input.required<DocumentKind>();
  /** Where the worded back returns to: the list's URL with its tab and search. */
  readonly returnUrl = input.required<string>();
  /** The card was tapped. */
  readonly opened = output<void>();
}
