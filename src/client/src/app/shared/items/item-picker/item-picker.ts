import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Icon } from '../../ui/icon/icon';
import { ScreenContent, ScreenLoadState, ScreenState } from '../../ui/screen-state/screen-state';
import { Sheet } from '../../ui/sheet/sheet';
import { CatalogItem, NewCatalogItem } from '../catalog-item';
import { ItemForm } from '../item-form/item-form';
import { ItemRow } from '../item-row/item-row';
import { compareItemNames, searchItems } from '../item-search';
import { ItemPickerResult, PickerItem } from './item-picker-result';

/**
 * The Item picker sheet (Design Note 2.5-T1b, sections 4.1 and 4.7; Story 2.5; layouts `layouts/item-picker/`): the
 * shared sheet "Add item" where the Provider selects one or several items from My Items and adds them to an estimate or
 * an invoice.
 *
 * - The field "Search items" filters the rows with `searchItems`; the rows come in My Items order (`compareItemNames`).
 *   The field does not take the focus on open, so the phone keyboard stays closed and the rows stay in view (E2).
 * - Each row is a checkbox (`aria-checked`); a tap on the row or on its mark selects or unselects it. The selection
 *   keeps its tap order (a row selected again goes to the end) and survives a search.
 * - The footer button reads **Add new item** with nothing selected, **Add 1 item** or **Add N items** otherwise.
 * - **Add N items** emits `done` with `added`; ✕, Esc and the scrim emit `closed`. The caller removes the picker on
 *   either, so the next open starts with nothing selected.
 * - "No items found." for a search with no match; "No items yet" and "Add your first item." for an empty list.
 * - **Add new item** (Design Note 2.5-T2c) replaces the sheet with the empty Add new item form, with **Save to My
 *   Items** checked: one sheet at a time. Its Save returns the one item with `added` (the server's answer when the box
 *   is checked, the typed item when not); closing it brings the sheet back with the search as it was. The picker
 *   stays mounted meanwhile, and returns one result at most.
 * - When it goes away, the focus goes back to the caller's control that had it when the picker opened, if nothing
 *   else has taken it (after the form, the picker's new sheet doesn't know that control).
 */
@Component({
  selector: 'app-item-picker',
  imports: [Icon, ItemForm, ItemRow, ScreenContent, ScreenState, Sheet],
  templateUrl: './item-picker.html',
  styleUrl: './item-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemPicker {
  /** The Provider's items, in any order; the caller loads them. */
  readonly items = input.required<readonly PickerItem[]>();

  /** The selected items were added, or the picker was closed. The caller removes the picker on either. */
  readonly done = output<ItemPickerResult>();

  /** What is in the search field, as typed. */
  private readonly text = signal('');
  /** The ids of the selected items, in the order they were tapped. */
  private readonly selection = signal<readonly string[]>([]);
  /** The Add new item form shows in place of the sheet. */
  protected readonly adding = signal(false);
  /** A result was returned: any later one is ignored. */
  private readonly finished = signal(false);
  /** What had the focus when the picker opened: the caller's button. */
  private readonly opener = document.activeElement;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      const opener = this.opener;
      const active = document.activeElement;
      const lost = active === null || active === document.body || !active.isConnected;
      if (lost && opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
        opener.focus();
      }
    });
  }

  protected readonly state = computed<ScreenLoadState>(() =>
    this.items().length ? 'content' : 'empty',
  );

  private readonly sorted = computed(() => [...this.items()].sort(compareItemNames));
  private readonly selected = computed(() => new Set(this.selection()));

  /** The rows the search shows, in My Items order, each with whether it is selected. */
  protected readonly rows = computed(() =>
    searchItems(this.sorted(), this.text()).map((item) => ({
      item,
      selected: this.selected().has(item.id),
    })),
  );

  protected readonly count = computed(() => this.selection().length);

  protected readonly buttonText = computed(() => {
    const count = this.count();
    if (count === 0) {
      return 'Add new item';
    }
    return count === 1 ? 'Add 1 item' : `Add ${count} items`;
  });

  protected onInput(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value);
  }

  /** A tap on a row: selects it (at the end of the order) or unselects it. */
  protected toggle(id: string): void {
    this.selection.update((ids) =>
      ids.includes(id) ? ids.filter((selectedId) => selectedId !== id) : [...ids, id],
    );
  }

  /** The footer button: **Add N items** returns the selection, **Add new item** opens the form (2.5-T2c). */
  protected onAction(): void {
    if (this.count() === 0) {
      this.addNew();
      return;
    }
    const byId = new Map(this.items().map((item) => [item.id, item]));
    const items = this.selection()
      .map((id) => byId.get(id))
      .filter((item): item is PickerItem => item !== undefined)
      .map(({ name, unitPrice, type, taxStatus }) => ({ name, unitPrice, type, taxStatus }));
    this.finish({ kind: 'added', items });
  }

  /** ✕, Esc or the scrim. */
  protected close(): void {
    this.finish({ kind: 'closed' });
  }

  /** The form saved the item (`saved`, box checked) or returned it unsaved (`entered`, box unchecked). */
  protected onItemAdded({ name, unitPrice, type, taxStatus }: CatalogItem | NewCatalogItem): void {
    this.finish({ kind: 'added', items: [{ name, unitPrice, type, taxStatus }] });
  }

  /** The form closed with nothing returned: the sheet shows again. */
  protected onFormClosed(): void {
    this.adding.set(false);
  }

  /** Add new item: the form replaces the sheet. */
  private addNew(): void {
    this.adding.set(true);
  }

  /** Returns one result; a second one (a fast double Save or Go) is ignored. */
  private finish(result: ItemPickerResult): void {
    if (this.finished()) {
      return;
    }
    this.finished.set(true);
    this.done.emit(result);
  }
}
