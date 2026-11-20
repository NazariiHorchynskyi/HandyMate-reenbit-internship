import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CatalogItem } from '../catalog-item';

/**
 * The Add new item and Edit item form (Design Note 2.4-T5b, section 4.1; layouts of 2.4-T5a): one form in the shared
 * bottom sheet with Cancel / Save. Without `item` it is Add; with `item` it is Edit, filled with the item's values.
 *
 * - Fields in order: Item name, Unit price, Type (Service / Material), Tax status (Taxable / Not taxable).
 * - Save is always enabled; invalid fields show their errors and the first one takes the focus. Add sends `create`,
 *   Edit sends `update` with the item's `version`. No toast.
 * - Cancel, ✕, Esc and Back close an unchanged form at once and ask "Discard changes?" on a changed one.
 * - A network error shows "Couldn't save…" with Try again; a `409` shows Reload; a `404` on Edit emits `gone`.
 *
 * Stub for 2.4-T5b; 2.4-T5c builds it.
 */
@Component({
  selector: 'app-item-form',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemForm {
  /** The item to edit; none is Add. */
  readonly item = input<CatalogItem>();

  /** The item was saved: the server's answer. The page closes the form and puts the item into the list. */
  readonly saved = output<CatalogItem>();
  /** The form is to close: Cancel, ✕, Esc or Back with nothing to lose, or Discard. */
  readonly closed = output<void>();
  /** Edit only: the item no longer exists (`404`). The page closes the form and loads the list again. */
  readonly gone = output<void>();
  /** Edit only: **Delete item** was tapped (the delete flow is 2.4-T6). */
  readonly deleteRequested = output<void>();
}
