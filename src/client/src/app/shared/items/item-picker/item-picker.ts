import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Icon } from '../../ui/icon/icon';
import { ScreenContent, ScreenLoadState, ScreenState } from '../../ui/screen-state/screen-state';
import { Sheet } from '../../ui/sheet/sheet';
import { ToastService } from '../../ui/toast/toast.service';
import { CatalogItem, NewCatalogItem } from '../catalog-item';
import { ItemForm } from '../item-form/item-form';
import { ItemRow } from '../item-row/item-row';
import { compareItemNames, searchItems } from '../item-search';
import { ItemPickerResult, PickerItem } from './item-picker-result';

/**
 * The Item picker sheet "Choose items" (Design Notes 2.5-T1b and 4.2-T2 build, section 4.1; layouts
 * `layouts/estimate-line-items/`): the shared sheet where the Provider ticks one or several items from My Items and
 * adds them to an estimate or an invoice.
 *
 * - The field "Search items" (no visible label, placeholder "Search") filters the rows with `searchItems`; the rows
 *   come in My Items order (`compareItemNames`). The field does not take the focus on open, so the phone keyboard
 *   stays closed and the rows stay in view (E2).
 * - **Add new item**, under the search, is always shown.
 * - Each row is a checkbox (`aria-checked`) with a square box at the end; a tap anywhere on the row ticks or unticks
 *   it. The ticks keep their tap order (a row ticked again goes to the end) and survive a search.
 * - At most `roomLeft` ticks: a tick past it is not made and "You can add N more items." shows above the buttons
 *   until the next untick.
 * - **Save** (inactive with nothing ticked: `aria-disabled`, the tap ignored) emits `done` with `added`; **Cancel**,
 *   ✕, Esc and the scrim emit `closed` at once. The caller removes the picker on either, so the next open starts with
 *   nothing ticked.
 * - "No items found." for a search with no match; "No items yet" and "Add your first item." for an empty list.
 * - **Add new item** (Design Note 2.5-T2c) replaces the sheet with the empty Add new item form, with **Save to My
 *   Items** ticked on its card. Its Save returns the one item with `added` (the server's answer when the box is
 *   ticked, then also the toast "Saved to My Items."; the typed item when not); closing it brings the sheet back with
 *   the search as it was. The picker stays mounted meanwhile, and returns one result at most. It needs the shell's
 *   `ToastService`.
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
  /**
   * How many more items the caller can take (20 minus the Line items on the Estimate form): a tick past it is not made
   * and "You can add N more items." shows.
   */
  readonly roomLeft = input.required<number>();

  /** The selected items were added, or the picker was closed. The caller removes the picker on either. */
  readonly done = output<ItemPickerResult>();

  /** What is in the search field, as typed. */
  private readonly text = signal('');
  /** The ids of the selected items, in the order they were tapped. */
  private readonly selection = signal<readonly string[]>([]);
  /** A tick was refused at the limit; the next untick clears it. */
  protected readonly limitReached = signal(false);
  /** Refused ticks since the last untick: each one re-creates the limit text, so it is announced again. */
  protected readonly refusals = signal(0);
  /** The Add new item form shows in place of the sheet. */
  protected readonly adding = signal(false);
  /** A result was returned: any later one is ignored. */
  private readonly finished = signal(false);

  private readonly toast = inject(ToastService);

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

  protected onInput(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value);
  }

  /** A tap on a row: unticks it, or ticks it (at the end of the order) while there is room left. */
  protected toggle(id: string): void {
    const ids = this.selection();
    if (ids.includes(id)) {
      this.selection.set(ids.filter((selectedId) => selectedId !== id));
      this.limitReached.set(false);
      this.refusals.set(0);
      return;
    }
    if (ids.length >= this.roomLeft()) {
      this.limitReached.set(true);
      this.refusals.update((count) => count + 1);
      return;
    }
    this.selection.set([...ids, id]);
  }

  /** Save returns the ticked items in tap order; inactive (nothing ticked), the tap is ignored. */
  protected save(): void {
    if (this.count() === 0) {
      return;
    }
    const byId = new Map(this.items().map((item) => [item.id, item]));
    const items = this.selection()
      .map((id) => byId.get(id))
      .filter((item): item is PickerItem => item !== undefined)
      .map(({ name, unitPrice, type, taxStatus }) => ({ name, unitPrice, type, taxStatus }));
    this.finish({ kind: 'added', items });
  }

  /** Add new item: the form replaces the sheet. */
  protected addNew(): void {
    this.adding.set(true);
  }

  /** Cancel, ✕, Esc or the scrim. */
  protected close(): void {
    this.finish({ kind: 'closed' });
  }

  /** The form saved the item to My Items (box ticked): the toast, then the item, once. */
  protected onItemSaved(item: CatalogItem): void {
    if (this.finished()) {
      return;
    }
    this.toast.show('Saved to My Items.');
    this.onItemAdded(item);
  }

  /** The form saved the item (`saved`, box checked) or returned it unsaved (`entered`, box unchecked). */
  protected onItemAdded({ name, unitPrice, type, taxStatus }: CatalogItem | NewCatalogItem): void {
    this.finish({ kind: 'added', items: [{ name, unitPrice, type, taxStatus }] });
  }

  /** The form closed with nothing returned: the sheet shows again. */
  protected onFormClosed(): void {
    this.adding.set(false);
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
