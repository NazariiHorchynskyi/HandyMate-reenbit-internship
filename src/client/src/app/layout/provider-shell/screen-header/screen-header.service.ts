import { Injectable, signal } from '@angular/core';

/** The id of the header's action button, so a screen can return the focus to it when its sheet closes. */
export const HEADER_ACTION_ID = 'screen-header-action';

/** A text button at the right end of the header, in place of the Notifications bell. */
export interface HeaderAction {
  readonly label: string;
  readonly run: () => void;
}

/** The **…** button at the right end of the header, in place of the bell. `label` is its accessible name. */
export interface HeaderMenu {
  readonly label: string;
  readonly run: () => void;
}

/**
 * A screen's own worded back in place of its tab's: a chevron and `label` ("‹ Home", accessible name "Back to Home"). It goes back
 * through the history, or to `url` when there is no in-app screen before (Design Note 3.8-T2 build, decision B1);
 * with `alwaysUrl` it always opens `url` ("‹ Jobs" always opens the Jobs tab, developer decision). With `run` it calls
 * `run` in place of going back, so the screen decides (the new Estimate form asks "Discard changes?" first, Design
 * Note 4.1-T2 build, decision 2). With `stacked` the worded back is on a row of its own at any width, with the title
 * centred under it (Tax & Time zone opened from the Estimate, Design Note 4.3-T2 build, decision 5). Without it the
 * header gives the same two rows only when the whole back doesn't fit beside the centred title (`wrapped`, BUG-018).
 */
export interface HeaderBack {
  readonly label: string;
  readonly url: string;
  readonly alwaysUrl?: boolean;
  readonly run?: () => void;
  readonly stacked?: boolean;
}

/**
 * Lets one screen put its own title and one action in the screen header (Design Note 2.1-T4: the Customer card shows
 * the name and **Edit**). Without a title and an action the header is as it always was: the route title and the bell.
 * The Job screen also gives a `menu` and turns the `bell` off, so the right side is empty where there is no **…**
 * (Design Note 3.4-T1c), and a worded `back` with a centred title ("‹ Home" or "‹ Jobs", Design Note 3.8-T2
 * build). The screen sets the values when its data is there and calls `clear` when it is left, so no other screen
 * shows them.
 */
@Injectable({ providedIn: 'root' })
export class ScreenHeaderService {
  private readonly currentTitle = signal<string | null>(null);
  private readonly currentAction = signal<HeaderAction | null>(null);
  private readonly currentMenu = signal<HeaderMenu | null>(null);
  private readonly currentBell = signal(true);
  private readonly currentBack = signal<HeaderBack | null>(null);
  private readonly currentActiveTab = signal<string | null>(null);

  readonly title = this.currentTitle.asReadonly();
  readonly action = this.currentAction.asReadonly();
  readonly menu = this.currentMenu.asReadonly();
  /** Whether the Notifications bell shows when there is no action and no menu; on by default. */
  readonly bell = this.currentBell.asReadonly();
  /** The screen's own worded back; `null` (the default) gives the tab's ("‹ More", BUG-019) below a tab. */
  readonly back = this.currentBack.asReadonly();
  /**
   * The path of the tab the bar marks in place of the URL's (`'more'` for the Estimate opened from Estimates &
   * Invoices, Design Note 4.13-T2, section 4.3 item 7); `null` (the default) leaves it to the URL.
   */
  readonly activeTab = this.currentActiveTab.asReadonly();

  set(title: string | null, action: HeaderAction | null): void {
    this.currentTitle.set(title);
    this.currentAction.set(action);
  }

  setMenu(menu: HeaderMenu | null): void {
    this.currentMenu.set(menu);
  }

  setBell(bell: boolean): void {
    this.currentBell.set(bell);
  }

  setBack(back: HeaderBack | null): void {
    this.currentBack.set(back);
  }

  setActiveTab(path: string | null): void {
    this.currentActiveTab.set(path);
  }

  clear(): void {
    this.set(null, null);
    this.setMenu(null);
    this.setBell(true);
    this.setBack(null);
    this.setActiveTab(null);
  }
}
