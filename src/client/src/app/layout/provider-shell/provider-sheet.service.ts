import { Injectable, Type, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { OVERLAY_REPLACED_KEY } from '../../shared/history/history-position';
import { OverlayHistory } from '../../shared/history/overlay-history';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { ProviderSheet, ProviderSheetLoader } from './provider-routes';

/** The key the shell adds to `history.state` on the history entry of the sheet that is open over the screen. */
const SHEET_ENTRY_KEY = 'providerSheet';

/** Shown when the sheet's code could not be loaded (no signal): the sheet does not open. */
export const SHEET_OPEN_ERROR_MESSAGE = "Couldn't open. Check your signal and try again.";

/**
 * The sheet that opens over the live screen from the navigation (Add job → the New job sheet, Design Note 3.1-T2c):
 * it says whether the sheet is open, and `SheetHost` shows it. One at a time; a second tap while it is open (or
 * loading) does nothing.
 *
 * Provided by `ProviderShell` and injected when the shell starts, so a reload on the sheet's history entry is
 * stepped over at once (the sheet is not open after a reload) and Sign out leaves nothing for the next user.
 *
 * The sheet has one history entry (`OverlayHistory`, the same helper My Items uses): the same URL as the screen under
 * it, so Back closes the sheet and leaves the screen as it was. A sheet that is done with a screen to open
 * (`navigated`) gets that screen in place of its entry (`replaceUrl`), so Back returns to where it was opened.
 */
@Injectable()
export class ProviderSheetService {
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  private readonly openState = signal(false);
  private readonly sheetType = signal<Type<ProviderSheet> | null>(null);
  private sheet: ProviderSheet | null = null;

  private readonly history = new OverlayHistory({
    key: SHEET_ENTRY_KEY,
    isOpen: () => this.openState(),
    onBack: () => this.onBack(),
    // Back over several entries left the screen the sheet was open over: nothing to close in history, only to hide.
    onAway: () => this.hide(),
  });

  /** A sheet is open (or loading). */
  readonly isOpen = this.openState.asReadonly();
  /** The loaded component of the open sheet, for `SheetHost`. */
  readonly component = this.sheetType.asReadonly();

  /** A tap on a navigation button: opens its sheet over the current screen, with one history entry. */
  async open(load: ProviderSheetLoader): Promise<void> {
    if (this.openState()) {
      return;
    }
    this.openState.set(true);
    this.history.enter();
    try {
      const type = await load();
      // Closed (Back) while it was loading: nothing to show.
      if (this.openState()) {
        this.sheetType.set(type);
      }
    } catch {
      this.close();
      this.toast.show(SHEET_OPEN_ERROR_MESSAGE);
    }
  }

  /** `SheetHost` has created the sheet: its outputs are the shell's. */
  attach(sheet: ProviderSheet): void {
    this.sheet = sheet;
    sheet.closed.subscribe(() => this.close());
    sheet.navigated.subscribe((url) => this.navigate(url));
  }

  /** `SheetHost` has removed the sheet. */
  detach(): void {
    this.sheet = null;
  }

  /** The sheet goes (Cancel, ✕, Esc, Discard, or Back): its history entry goes with it. */
  close(): void {
    this.openState.set(false);
    this.sheetType.set(null);
    this.history.leave();
  }

  /**
   * The sheet is done: `url` opens in place of the sheet's history entry, so Back returns to where it was opened. The
   * navigation is marked (`OVERLAY_REPLACED_KEY`): the sheet's entry had no router navigation, so `AppHistoryService`
   * counts `url` as a new entry after the screen under the sheet.
   */
  private navigate(url: string): void {
    this.hide();
    this.history.release();
    void this.router.navigateByUrl(url, {
      replaceUrl: true,
      state: { [OVERLAY_REPLACED_KEY]: true },
    });
  }

  /** Back from the sheet's entry: closes what is on top of the sheet, and asks first when something would be lost. */
  private onBack(): void {
    if (this.sheet) {
      this.sheet.requestClose();
    } else {
      // Still loading: nothing to ask.
      this.hide();
    }
  }

  private hide(): void {
    this.openState.set(false);
    this.sheetType.set(null);
  }
}
