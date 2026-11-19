import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { CatalogItem } from '../catalog-item';

/**
 * My Items (More → My Items, Design Note 2.4-T4b): the Provider's catalog items in My Items order, the search, the ⋮
 * item menu and **Add new item** in the sticky action bar. The title "My Items" is in the shell's screen header.
 *
 * Stub for 2.4-T4b; 2.4-T4c builds it.
 */
@Component({
  selector: 'app-my-items-page',
  templateUrl: './my-items-page.html',
  styleUrl: './my-items-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyItemsPage {
  private readonly editingItem = signal<CatalogItem | null>(null);
  private readonly deletingItem = signal<CatalogItem | null>(null);

  /** The item whose Edit form is open (2.4-T5c shows the form from it), or `null`. */
  readonly editing = this.editingItem.asReadonly();
  /** The item whose delete flow has started (2.4-T6c shows the confirm dialog from it), or `null`. */
  readonly deleting = this.deletingItem.asReadonly();
}
