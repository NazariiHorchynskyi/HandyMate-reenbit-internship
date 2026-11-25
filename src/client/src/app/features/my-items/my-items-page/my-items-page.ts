import { Location, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Subscription, firstValueFrom } from 'rxjs';
import { HISTORY_POSITION_KEY } from '../../../layout/provider-shell/app-history.service';
import { compareItemNames, searchItems } from '../../../shared/items/item-search';
import { ItemRow } from '../../../shared/items/item-row/item-row';
import { Banner } from '../../../shared/ui/banner/banner';
import { ConfirmDialog } from '../../../shared/ui/confirm-dialog/confirm-dialog';
import { Icon } from '../../../shared/ui/icon/icon';
import {
  ScreenContent,
  ScreenLoadState,
  ScreenSkeleton,
  ScreenState,
} from '../../../shared/ui/screen-state/screen-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { CatalogItem } from '../../../shared/items/catalog-item';
import { CatalogItemService } from '../../../shared/items/catalog-item.service';
import {
  ITEM_DELETE_ERROR_MESSAGE,
  ITEM_LOAD_ERROR_MESSAGE,
} from '../../../shared/items/item-errors';
import { ItemForm } from '../../../shared/items/item-form/item-form';
import { ItemMenu } from '../item-menu/item-menu';

/**
 * The key the page adds to `history.state` on the history entry of what is open over the list: the item form, the ⋮
 * menu or the delete dialog. Its value is the one the form's entry had (2.4-T5c), so an old entry is still known.
 */
const OVERLAY_ENTRY_KEY = 'myItemsForm';

function isOverlayEntry(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    (state as Record<string, unknown>)[OVERLAY_ENTRY_KEY] === true
  );
}

/** The position `AppHistoryService` keeps in `history.state`; `undefined` when there is none. */
function positionOf(state: unknown): number | undefined {
  const position =
    typeof state === 'object' && state !== null
      ? (state as Record<string, unknown>)[HISTORY_POSITION_KEY]
      : undefined;
  return typeof position === 'number' ? position : undefined;
}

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
 * `deleting`. **Add new item** opens the Add form, `editing` the Edit form (2.4-T5c); the delete dialog (2.4-T6c)
 * shows from `deleting`. A saved item goes into the loaded list (no new load, no toast); a `404` loads the list again.
 *
 * **Back with something open over the list** (Design Note 2.4-T5c, decision 1; the menu and the dialog since 2.4-T7):
 * opening the form, the ⋮ menu or the delete dialog from the menu adds one history entry with the same URL, marked in
 * `history.state`; going from the menu to its form or dialog keeps that entry. Back pops it and closes what is on top:
 * a delete dialog is Keep item (nothing while its `DELETE` is on its way), the form is asked to close as Esc does, the
 * menu closes. When something stays open (a changed form, a dialog over the form, a request on its way) the entry is
 * added again. When the last of them closes another way, the page goes back
 * over its own entry and ignores that `popstate`. A marked entry with nothing open is stepped over in the direction of
 * travel, so the next Back reaches More and Forward still reaches what came after it: back when the page starts on one
 * (a reload, a restored tab, a return to My Items left with the form open) or reaches it by Back, forward when it is
 * reached by Forward (told by the shell's history position; back when that is unknown, or when the entry is the one
 * this page left last, which has nothing after it). A history move to another URL while something is open (Back over
 * several entries) only forgets the page's entry: the router leaves the page. Leaving My Items never writes history.
 *
 * Delete (Design Note 2.4-T6c): **Delete** sends `DELETE` once, with the dialog busy. A success, or a `404` (read from
 * `status`, which both error shapes of the generated client have), takes the item out of the loaded list with no new
 * `GET`, no toast and no message, and moves the focus to the search field (the row the dialog came from is gone). Any
 * other error closes the dialog, keeps the item, and shows the danger banner at the top with **Try again**, which
 * sends the same `DELETE` again for the remembered item. From the Edit form the dialog opens over the form; a success
 * closes the form too, a failure keeps it open with the same banner at its top (the form shows it from `deleteFailed`).
 */
@Component({
  selector: 'app-my-items-page',
  imports: [
    Banner,
    ConfirmDialog,
    Icon,
    ItemForm,
    ItemMenu,
    ItemRow,
    NgTemplateOutlet,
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
  private readonly location = inject(Location);
  private readonly itemForm = viewChild(ItemForm);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly skeletonRows = [1, 2, 3, 4, 5, 6];
  protected readonly loadErrorText = ITEM_LOAD_ERROR_MESSAGE;
  protected readonly deleteErrorText = ITEM_DELETE_ERROR_MESSAGE;

  private readonly searchField = viewChild<ElementRef<HTMLInputElement>>('searchField');
  private readonly failureBanner = viewChild(Banner);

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

  private readonly adding = signal(false);
  private readonly editingItem = signal<CatalogItem | null>(null);
  private readonly deletingItem = signal<CatalogItem | null>(null);
  /** The item whose ⋮ menu is open. */
  protected readonly menuItem = signal<CatalogItem | null>(null);
  /** A `DELETE` is on its way (the dialog's Delete, or Try again in the banner). */
  protected readonly deleteBusy = signal(false);
  /** The delete that started from the Edit form (its dialog opened over the form), not from the ⋮ menu. */
  protected readonly deletingFromForm = signal(false);
  /** The item whose last delete failed and where it started: the banner shows, and Try again deletes this item. */
  private readonly failedDeleteOf = signal<{ item: CatalogItem; inForm: boolean } | null>(null);
  /** The failure banner on the list: the delete started from the ⋮ menu. */
  protected readonly listDeleteFailed = computed(() => {
    const failed = this.failedDeleteOf();
    return failed !== null && !failed.inForm;
  });
  /** The failure banner at the top of the open form: the delete started from the form. */
  protected readonly formDeleteFailed = computed(() => {
    const failed = this.failedDeleteOf();
    return failed?.inForm === true && this.editingItem()?.id === failed.item.id;
  });

  /** The item whose Edit form is open (2.4-T5c shows the form from it), or `null`. */
  readonly editing = this.editingItem.asReadonly();
  /** The item whose delete flow has started (2.4-T6c shows the confirm dialog from it), or `null`. */
  readonly deleting = this.deletingItem.asReadonly();

  /** The Add or Edit form is open. */
  protected readonly formOpen = computed(() => this.adding() || this.editingItem() !== null);
  /**
   * Something is open over the list: the form, the ⋮ menu, or the delete dialog from the menu (a dialog from the form
   * shows only with the form).
   */
  private readonly overlayOpen = computed(
    () =>
      this.formOpen() ||
      this.menuItem() !== null ||
      (this.deletingItem() !== null && !this.deletingFromForm()),
  );

  /** The history entry of what is open over the list is the current one. */
  private overlayEntry = false;
  /** The URL of that history entry. */
  private overlayEntryUrl = '';
  /** This page's last overlay entry is right after the current one, with nothing after it (the page left it). */
  private trailingOverlayEntry = false;
  /** The shell's history position of the current entry, when known. */
  private position: number | undefined;
  /** The next `popstate` is the page's own `back()` or `forward()`. */
  private ownMove = false;

  constructor() {
    this.load();
    this.position = positionOf(this.location.getState());
    const history = this.location.subscribe((event) => this.onPopState(event.state));
    // The page starts on a form's entry (a reload with the form open): no form, so it steps over it.
    if (isOverlayEntry(this.location.getState())) {
      this.stepBack();
    }
    this.destroyRef.onDestroy(() => {
      this.subscription?.unsubscribe();
      history.unsubscribe();
    });
  }

  protected onInput(event: Event): void {
    this.text.set((event.target as HTMLInputElement).value);
  }

  protected reload(): void {
    this.load();
  }

  protected add(): void {
    if (!this.formOpen()) {
      this.adding.set(true);
      this.enterOverlay();
    }
  }

  /** A tap on a row, or **Edit** in the ⋮ menu (whose entry the form takes over). */
  protected edit(item: CatalogItem): void {
    this.menuItem.set(null);
    if (!this.formOpen()) {
      this.editingItem.set(item);
      this.enterOverlay();
    }
  }

  /** ⋮ on a row. */
  protected openMenu(item: CatalogItem): void {
    this.menuItem.set(item);
    this.enterOverlay();
  }

  /** The menu's scrim, Esc, ✕ or swipe. */
  protected closeMenu(): void {
    this.menuItem.set(null);
    this.leaveOverlay();
  }

  /**
   * The form saved: the server's item replaces the loaded one (Edit) or joins the list (Add), in My Items order. With no
   * list yet (still loading, or failed), the list is loaded again. A search that would hide the item is cleared.
   */
  protected onSaved(item: CatalogItem): void {
    const items = this.items();
    this.closeForm();
    // An item the search would hide: the search is cleared, so the Provider sees what was saved.
    if (searchItems([item], this.text()).length === 0) {
      this.text.set('');
    }
    if (items === null) {
      // The list has not arrived (or failed): only a new load can show the saved item.
      this.load();
      return;
    }
    this.items.set(
      items.some((known) => known.id === item.id)
        ? items.map((known) => (known.id === item.id ? item : known))
        : [...items, item],
    );
  }

  /** The item of the Edit form no longer exists: the form closes and the list is loaded again. */
  protected onGone(): void {
    this.closeForm();
    this.load();
  }

  /** The form closed (Cancel, ✕, Esc, Discard, or after a save): its history entry is taken away. */
  protected closeForm(): void {
    this.adding.set(false);
    this.editingItem.set(null);
    // A failed delete from the form has nowhere to show once the form is gone.
    if (this.failedDeleteOf()?.inForm) {
      this.failedDeleteOf.set(null);
    }
    // So has its dialog (Back with the dialog open): it must not come back in the next form. One whose DELETE is on its
    // way stays: its answer ends it.
    if (this.deletingFromForm() && !this.deleteBusy()) {
      this.deletingItem.set(null);
      this.deletingFromForm.set(false);
    }
    this.leaveOverlay();
  }

  protected delete(item: CatalogItem): void {
    this.menuItem.set(null);
    this.failedDeleteOf.set(null);
    this.deletingFromForm.set(false);
    this.deletingItem.set(item);
  }

  /** **Delete item** in the Edit form: the same dialog opens over the form, which stays open behind it. */
  protected deleteFromForm(): void {
    const item = this.editingItem();
    if (item) {
      this.delete(item);
      this.deletingFromForm.set(true);
    }
  }

  /** Something opens over the list: it gets a history entry, unless what it replaces (the menu) has one. */
  private enterOverlay(): void {
    if (!this.overlayEntry) {
      this.pushOverlayEntry();
    }
  }

  /** Something over the list closed: when nothing is left open, the page goes back over its entry. */
  private leaveOverlay(): void {
    if (this.overlayEntry && !this.overlayOpen()) {
      this.overlayEntry = false;
      this.trailingOverlayEntry = true;
      this.stepBack();
    }
  }

  /** A history entry for what is open over the list: the same URL, the router's state kept, the marker added. */
  private pushOverlayEntry(): void {
    const state = this.location.getState();
    this.position = positionOf(state);
    this.overlayEntryUrl = this.location.path(true);
    this.location.go(this.location.path(), '', {
      ...(typeof state === 'object' && state !== null ? state : {}),
      [OVERLAY_ENTRY_KEY]: true,
    });
    this.overlayEntry = true;
    // The new entry has replaced any entries after the current one.
    this.trailingOverlayEntry = false;
  }

  private stepBack(): void {
    this.ownMove = true;
    this.location.back();
  }

  private stepForward(): void {
    this.ownMove = true;
    this.location.forward();
  }

  private onPopState(state: unknown): void {
    const from = this.position;
    this.position = positionOf(state);
    if (this.ownMove) {
      this.ownMove = false;
      return;
    }
    if (this.overlayEntry && this.location.path(true) !== this.overlayEntryUrl) {
      // A move to another URL (Back over several entries): the router leaves the page; nothing to write.
      this.overlayEntry = false;
      return;
    }
    const marked = isOverlayEntry(state);
    if (this.overlayEntry && !marked) {
      // Back from the page's entry: what is on top closes, as Esc. What stays open gets the entry back.
      this.overlayEntry = false;
      const form = this.itemForm();
      const dialogShows = this.deletingItem() !== null && (!this.deletingFromForm() || !!form);
      if (dialogShows) {
        // A delete dialog is on top (of the form or the list): Back is Keep item (nothing while its DELETE is on its way).
        if (!this.deleteBusy()) {
          this.deletingItem.set(null);
        }
      } else if (form) {
        form.requestClose();
      } else if (this.menuItem()) {
        this.menuItem.set(null);
      } else {
        this.closeForm();
      }
      if (this.overlayOpen()) {
        this.pushOverlayEntry();
      } else {
        this.trailingOverlayEntry = true;
      }
    } else if (!this.overlayEntry && marked) {
      // A form's entry with no form open: nothing to show there, so on in the direction of travel. The marked entry
      // has the position of the entry before it, so Forward arrives from the same or a lower position.
      const forward =
        !this.trailingOverlayEntry && from !== undefined && this.position !== undefined
          ? from <= this.position
          : false;
      if (forward) {
        this.stepForward();
      } else {
        this.stepBack();
      }
    }
  }

  /** Keep item, Esc or the scrim: nothing is sent. */
  protected cancelDelete(): void {
    this.deletingItem.set(null);
    this.leaveOverlay();
  }

  /** **Delete** in the dialog. */
  protected async confirmDelete(): Promise<void> {
    const item = this.deletingItem();
    if (item) {
      await this.remove(item);
    }
  }

  /** **Try again** in the failure banner: the same `DELETE` once more. */
  protected async retryDelete(): Promise<void> {
    const failed = this.failedDeleteOf();
    if (failed) {
      await this.remove(failed.item, failed.inForm);
    }
  }

  private async remove(item: CatalogItem, inForm = this.deletingFromForm()): Promise<void> {
    if (this.deleteBusy()) {
      return;
    }
    this.deleteBusy.set(true);
    let removed = true;
    try {
      await firstValueFrom(this.service.delete(item.id), { defaultValue: undefined });
    } catch (error) {
      // A 404 means the item is already gone (deleted on another device, or the first DELETE got through).
      removed = (error as { status?: number } | null)?.status === 404;
    }
    // The page was left while the DELETE was on its way: nothing to show, and no injector to focus with.
    if (this.destroyRef.destroyed) {
      return;
    }
    this.deleteBusy.set(false);
    this.deletingItem.set(null);

    if (removed) {
      this.failedDeleteOf.set(null);
      this.items.update((items) => items && items.filter((i) => i.id !== item.id));
      // The Edit form it started from goes too, with its history entry.
      if (inForm) {
        this.closeForm();
      }
      // The dialog from the menu has gone: its history entry too.
      this.leaveOverlay();
      afterNextRender(() => this.searchField()?.nativeElement.focus(), { injector: this.injector });
    } else {
      // The form may have closed while the DELETE was on its way (Back): then the banner is the list's.
      const inOpenForm = inForm && this.formOpen();
      this.failedDeleteOf.set({ item, inForm: inOpenForm });
      // The dialog from the menu has gone: its history entry too (the banner is on the list).
      this.leaveOverlay();
      // The form focuses its own banner; the list's is focused here.
      if (!inOpenForm) {
        afterNextRender(() => this.failureBanner()?.focus(), { injector: this.injector });
      }
    }
  }

  private load(): void {
    this.subscription?.unsubscribe();
    this.items.set(null);
    this.failed.set(false);
    this.failedDeleteOf.set(null);
    this.subscription = this.service.list().subscribe({
      next: (items) => this.items.set(items),
      error: () => this.failed.set(true),
    });
  }
}
