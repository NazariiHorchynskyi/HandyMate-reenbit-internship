import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { compareItemNames, searchItems } from '../../../shared/items/item-search';
import { ItemRow } from '../../../shared/items/item-row/item-row';
import { Icon } from '../../../shared/ui/icon/icon';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { CatalogItem } from '../catalog-item';
import { CatalogItemService } from '../catalog-item.service';
import { ItemMenu } from '../item-menu/item-menu';

/**
 * My Items (More → My Items, Design Notes 2.4-T4b and 2.4-T4c): the Provider's catalog items in My Items order, the
 * search, the ⋮ item menu and **Add new item** in the sticky action bar. The title "My Items" is in the shell's screen
 * header. Layouts: `layouts/my-items/*_360.png`.
 *
 * The list is loaded on every visit; nothing is cached. It is read with a plain subscription, not an `rxResource`: a
 * resource keeps the app "unstable" while it loads, and the More test that opens this screen with no server behind it
 * waits for stability (2.4-T4b). **Try again** loads it again. The rows are `searchItems` over the sorted items, filtered in
 * the browser on every key, with no delay and no `?q=`. The search field and **Add new item** show in every state
 * (loading, error, empty, no match).
 *
 * A tap on a row sets `editing`; ⋮ opens the item menu, whose **Edit** sets `editing` and **Delete item** sets
 * `deleting`. The Edit form (2.4-T5c) and the delete dialog (2.4-T6c) show from these two signals.
 */
@Component({
  selector: 'app-my-items-page',
  imports: [
    Icon,
    ItemMenu,
    ItemRow,
    ScreenContent,
    ScreenSkeleton,
    ScreenState,
    Skeleton,
    StickyActionBar,
  ],
  templateUrl: './my-items-page.html',
  styleUrl: './my-items-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyItemsPage {
  private readonly service = inject(CatalogItemService);

  protected readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  /** The loaded items; `null` until they arrive (or after a failure). */
  private readonly items = signal<CatalogItem[] | null>(null);
  private readonly failed = signal(false);
  private subscription: Subscription | undefined;

  protected readonly state = computed<ScreenLoadState>(() => {
    const items = this.items();
    if (this.failed()) {
      return 'error';
    }
    if (items === null) {
      return 'loading';
    }
    return items.length ? 'content' : 'empty';
  });

  /** What is in the search field, as typed. */
  protected readonly text = signal('');

  private readonly sorted = computed(() => [...(this.items() ?? [])].sort(compareItemNames));
  protected readonly rows = computed(() => searchItems(this.sorted(), this.text()));

  private readonly editingItem = signal<CatalogItem | null>(null);
  private readonly deletingItem = signal<CatalogItem | null>(null);
  /** The item whose ⋮ menu is open. */
  protected readonly menuItem = signal<CatalogItem | null>(null);

  /** The item whose Edit form is open (2.4-T5c shows the form from it), or `null`. */
  readonly editing = this.editingItem.asReadonly();
  /** The item whose delete flow has started (2.4-T6c shows the confirm dialog from it), or `null`. */
  readonly deleting = this.deletingItem.asReadonly();

  constructor() {
    this.load();
    inject(DestroyRef).onDestroy(() => this.subscription?.unsubscribe());
  }

  protected onInput(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value);
  }

  protected reload(): void {
    this.load();
  }

  protected edit(item: CatalogItem): void {
    this.menuItem.set(null);
    this.editingItem.set(item);
  }

  protected delete(item: CatalogItem): void {
    this.menuItem.set(null);
    this.deletingItem.set(item);
  }

  private load(): void {
    this.subscription?.unsubscribe();
    this.items.set(null);
    this.failed.set(false);
    this.subscription = this.service.list().subscribe({
      next: (items) => this.items.set(items),
      error: () => this.failed.set(true),
    });
  }
}
