import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ITEM_NOUN, counterText } from '../../customers/customer-search';
import { compareNames } from '../../formatting/name-order';
import { NoMatch } from '../../ui/no-match/no-match';
import { ScreenContent, ScreenLoadState, ScreenState } from '../../ui/screen-state/screen-state';
import { Sheet } from '../../ui/sheet/sheet';
import { ToastService } from '../../ui/toast/toast.service';
import { CatalogItem, NewCatalogItem } from '../catalog-item';
import { ItemForm } from '../item-form/item-form';
import { ItemRow } from '../item-row/item-row';
import { searchItems } from '../item-search';
import { ItemPickerResult, PickerItem } from './item-picker-result';
import { SearchField } from '../../../shared/ui/search-field/search-field';

/**
 * The Item picker sheet "Choose items" (Design Notes 2.5-T1b and 4.2-T2 build, section 4.1; layouts
 * `layouts/estimate-line-items/`): the shared sheet where the Provider ticks one or several items from My Items and
 * adds them to an estimate or an invoice.
 *
 * - The field "Search items" (no visible label, placeholder "Search") filters the rows with `searchItems`; the rows
 *   come in My Items order (`compareNames`). The field does not take the focus on open, so the phone keyboard
 *   stays closed and the rows stay in view (E2).
 * - **Add new item**, under the search, is always shown; at the limit it is inactive (below).
 * - Each row is a checkbox (`aria-checked`) with a square box at the end; a tap anywhere on the row ticks or unticks
 *   it. The ticks keep their tap order (a row ticked again goes to the end) and survive a search.
 * - At most `roomLeft` ticks (0 when it is 0 or below), new items included: a tick past it is not made and the
 *   caller's `limitText` ("An estimate can have up to 20 items.", BUG-022) shows above the buttons until the next
 *   untick. At the limit **Add new item** is inactive
 *   (`aria-disabled`, the look of the inactive Save); its tap is refused the same way and opens nothing.
 * - **Save** (inactive with nothing ticked: `aria-disabled`, the tap ignored) emits `done` with `added`; **Cancel**,
 *   ✕, Esc and the scrim emit `closed` at once. The caller removes the picker on either, so the next open starts with
 *   nothing ticked.
 * - "No items found for '<search>'." for a search with no match; "No items yet." and "Add your first item." for an
 *   empty list, with no search field (BUG-045).
 * - **Add new item** (Design Note 2.5-T2c) replaces the sheet with the empty New item form, with **Save to My
 *   Items** ticked on its card. After its Save the sheet comes back (the BA's answer of 2 Dec; Design Note 4.2-T2
 *   build, review fixes): the new item (the server's answer when the box is ticked, then also the toast "Saved to My
 *   Items."; the typed item when not) is the first row, right under Add new item, ticked as the last tap; the search
 *   is cleared and the earlier ticks stay. A newer one goes above it. A new item is in the list only while the picker
 *   is open. Closing the form without saving brings the sheet back with the ticks and the search as they were. The
 *   picker returns one result at most. It needs the shell's `ToastService`.
 */
@Component({
  selector: 'app-item-picker',
  imports: [ItemForm, ItemRow, NoMatch, ScreenContent, ScreenState, SearchField, Sheet],
  templateUrl: './item-picker.html',
  styleUrl: './item-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ItemPicker {
  /** The Provider's items, in any order; the caller loads them. */
  readonly items = input.required<readonly PickerItem[]>();
  /**
   * How many more items the caller can take (20 minus the Line items on the Estimate form): a tick past it is not made
   * and `limitText` shows. Below 0 it counts as 0.
   */
  readonly roomLeft = input.required<number>();
  /**
   * Why a tap past `roomLeft` did nothing, in the caller's words (BUG-022, BA decision of 10 Dec 2026): the document
   * form gives "An estimate can have up to 20 items." or "An invoice can have up to 20 items.". The picker shows it
   * as it is, so it stays free of Estimates and Invoices.
   */
  readonly limitText = input.required<string>();

  /**
   * The ids of the items already on the Estimate (BA decision, 2 Dec 2026): they stay in the list, grey, and can't be
   * ticked, so the same item is not added twice. A tap on one does nothing.
   */
  readonly unavailableIds = input<readonly string[]>([]);

  /** The selected items were added, or the picker was closed. The caller removes the picker on either. */
  readonly done = output<ItemPickerResult>();

  /** What is in the search field, as typed. */
  private readonly text = signal('');
  /** The ids of the selected items, in the order they were tapped. */
  private readonly selection = signal<readonly string[]>([]);
  /** The items made with Add new item while the picker is open, newest first, each with a picker-only id. */
  private readonly added = signal<readonly PickerItem[]>([]);
  /**
   * Refused taps (a tick or Add new item) since the last untick: each one re-creates the limit text, so it is
   * announced again.
   */
  protected readonly refusals = signal(0);
  /** A tap was refused at the limit; the next untick clears it. */
  protected readonly limitReached = computed(() => this.refusals() > 0);
  /** The New item form shows in place of the sheet. */
  protected readonly adding = signal(false);
  /** A result was returned: any later one is ignored. */
  private readonly finished = signal(false);

  private readonly toast = inject(ToastService);
  private readonly itemForm = viewChild(ItemForm);

  protected readonly state = computed<ScreenLoadState>(() =>
    this.items().length || this.added().length ? 'content' : 'empty',
  );

  /** The new items first (newest on top), then the Provider's items in My Items order. */
  private readonly listed = computed(() => [
    ...this.added(),
    ...[...this.items()].sort(compareNames),
  ]);
  private readonly selected = computed(() => new Set(this.selection()));
  private readonly unavailable = computed(() => new Set(this.unavailableIds()));

  /** The search text without the spaces around it; empty when there is no search. */
  protected readonly search = computed(() => this.text().trim());

  /** The rows the search shows, each with whether it is selected. */
  protected readonly rows = computed(() =>
    searchItems(this.listed(), this.text()).map((item) => ({
      item,
      selected: this.selected().has(item.id) && !this.unavailable().has(item.id),
      disabled: this.unavailable().has(item.id),
    })),
  );

  /** "12 items"; while searching "2 items found". */
  protected readonly counter = computed(() =>
    counterText(this.rows().length, this.search() !== '', ITEM_NOUN, ITEM_NOUN),
  );

  protected readonly count = computed(() => this.selection().length);
  /** The room left: `roomLeft`, or 0 when it is 0 or below. */
  protected readonly room = computed(() => Math.max(0, this.roomLeft()));
  /** The ticks reached the room left: no more ticks and no new item. */
  protected readonly full = computed(() => this.count() >= this.room());

  protected onSearch(value: string): void {
    this.text.set(value);
  }

  /** A tap on a row: unticks it, or ticks it (at the end of the order) while there is room left. */
  protected toggle(id: string): void {
    if (this.unavailable().has(id)) {
      return;
    }
    const ids = this.selection();
    if (ids.includes(id)) {
      this.selection.set(ids.filter((selectedId) => selectedId !== id));
      this.refusals.set(0);
      return;
    }
    if (this.full()) {
      this.refuse();
      return;
    }
    this.selection.set([...ids, id]);
  }

  /** Save returns the ticked items in tap order; inactive (nothing ticked), the tap is ignored. */
  protected save(): void {
    if (this.count() === 0) {
      return;
    }
    const byId = new Map(this.listed().map((item) => [item.id, item]));
    const items = this.selection()
      .filter((id) => !this.unavailable().has(id))
      .map((id) => byId.get(id))
      .filter((item): item is PickerItem => item !== undefined)
      .map(({ name, unitPrice, type, taxStatus }) => ({ name, unitPrice, type, taxStatus }));
    this.finish({ kind: 'added', items });
  }

  /** Add new item: the form replaces the sheet; at the limit the tap is refused as a tick past it is. */
  protected addNew(): void {
    if (this.full()) {
      this.refuse();
      return;
    }
    this.adding.set(true);
  }

  /**
   * Browser Back (Design Note 4.2-T3, decision D): closes the picker as ✕ does, or, in the New item form, as the
   * form's ✕ does (it asks "Discard changes?" only when something is typed, and Back again is Keep editing).
   */
  requestClose(): void {
    if (this.adding()) {
      this.itemForm()?.requestClose();
    } else {
      this.close();
    }
  }

  /** Cancel, ✕, Esc or the scrim. */
  protected close(): void {
    this.finish({ kind: 'closed' });
  }

  /** The form saved the item to My Items (box ticked): the toast, then the item, once. */
  protected onItemSaved(item: CatalogItem): void {
    if (!this.adding()) {
      return;
    }
    this.toast.show('Saved to My Items.');
    this.onItemAdded(item);
  }

  /**
   * The form saved the item (`saved`, box checked) or returned it unsaved (`entered`, box unchecked): the sheet comes
   * back with the item on top, ticked as the last tap, and the search cleared. A second report from the same form,
   * before the sheet shows again, is ignored.
   */
  protected onItemAdded({ name, unitPrice, type, taxStatus }: CatalogItem | NewCatalogItem): void {
    if (!this.adding()) {
      return;
    }
    // `new-1`, `new-2`, …: the list of new items only grows, and a catalog id is a GUID, so they never match.
    const id = `new-${this.added().length + 1}`;
    this.added.update((items) => [{ id, name, unitPrice, type, taxStatus }, ...items]);
    // The form opens only below the limit; checked again in case the caller lowered `roomLeft` meanwhile: then the
    // item is listed unticked and the limit text says why.
    if (this.full()) {
      this.refuse();
    } else {
      this.selection.update((ids) => [...ids, id]);
    }
    this.text.set('');
    this.adding.set(false);
  }

  /** The form closed with nothing returned: the sheet shows again. */
  protected onFormClosed(): void {
    this.adding.set(false);
  }

  /** A tap past the limit: the limit text shows, or is made again so it is announced again. */
  private refuse(): void {
    this.refusals.update((count) => count + 1);
  }

  /** Returns one result; a second one (a fast double Save, or Save and Cancel) is ignored. */
  private finish(result: ItemPickerResult): void {
    if (this.finished()) {
      return;
    }
    this.finished.set(true);
    this.done.emit(result);
  }
}
