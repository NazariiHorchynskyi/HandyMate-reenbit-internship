import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CatalogItem } from '../catalog-item';

/**
 * The ⋮ menu of a catalog item (Design Note 2.4-T4b, section 4.1): a sheet titled with the Item name, with **Edit** and
 * **Delete item**. The scrim, Esc and ✕ emit `closed`.
 *
 * Stub for 2.4-T4b; 2.4-T4c builds it.
 */
@Component({
  selector: 'app-item-menu',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemMenu {
  readonly item = input.required<CatalogItem>();
  readonly editRequested = output<void>();
  readonly deleteRequested = output<void>();
  readonly closed = output<void>();
}
