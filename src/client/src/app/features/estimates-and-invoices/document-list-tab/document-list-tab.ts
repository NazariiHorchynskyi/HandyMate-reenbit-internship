import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Observable } from 'rxjs';
import { DocumentKind, DocumentRow } from '../document-kinds';

/**
 * One tab of Estimates & Invoices (Design Note 5.5-T2, decision 1): the search, the counter, the states and the
 * documents of `kind` grouped by the created day. A stub until the build: the final inputs and outputs, nothing read
 * and nothing drawn.
 */
@Component({
  selector: 'app-document-list-tab',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentListTab {
  /** Which list: the words, the route segment and the status look. */
  readonly kind = input.required<DocumentKind>();
  /** The read of the list, called on creation and on Try again. */
  readonly load = input.required<() => Observable<readonly DocumentRow[]>>();
  /** What is in the search field, as typed. */
  readonly text = input('');
  /** The search text without the spaces around it; empty when there is no search. */
  readonly search = input('');
  /** Where the worded back of an opened document returns to. */
  readonly returnUrl = input.required<string>();
  /** The Provider typed in the search field. */
  readonly typed = output<string>();
  /** A card was tapped. */
  readonly opened = output<void>();
  /** The counter's text for the page's status region, empty while loading and on error. */
  readonly counterChange = output<string>();
}
