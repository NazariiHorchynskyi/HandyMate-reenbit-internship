import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { CatalogItem } from '../../../shared/items/catalog-item';

/**
 * The ⋮ menu of a catalog item (Design Note 2.4-T4b, section 4.1; built in 2.4-T4c after
 * `layouts/my-items/my_items_menu_360.png`): a compact sheet titled with the Item name, with **Edit** and
 * **Delete item**. The scrim, Esc, ✕ and a swipe down on the title bar emit `closed`; the page closes the menu.
 */
@Component({
  selector: 'app-item-menu',
  imports: [Sheet],
  template: `
    <app-sheet [compact]="true" [heading]="item().name" (closeRequested)="closed.emit()">
      <div class="actions">
        <button class="edit" type="button" (click)="editRequested.emit()">Edit</button>
        <button class="delete" type="button" (click)="deleteRequested.emit()">Delete item</button>
      </div>
    </app-sheet>
  `,
  styleUrl: './item-menu.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemMenu {
  readonly item = input.required<CatalogItem>();
  readonly editRequested = output<void>();
  readonly deleteRequested = output<void>();
  readonly closed = output<void>();
}
