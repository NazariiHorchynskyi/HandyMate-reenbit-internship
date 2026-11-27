import { Injectable, signal } from '@angular/core';

/** The id of the header's action button, so a screen can return the focus to it when its sheet closes. */
export const HEADER_ACTION_ID = 'screen-header-action';

/** A text button at the right end of the header, in place of the Notifications bell. */
export interface HeaderAction {
  readonly label: string;
  readonly run: () => void;
}

/** A worded link at the left end of the header, "‹ Jobs", in place of the ← Back icon button. It always opens `url`. */
export interface HeaderBack {
  readonly label: string;
  readonly url: string;
}

/** The **…** button at the right end of the header, in place of the bell. `label` is its accessible name. */
export interface HeaderMenu {
  readonly label: string;
  readonly run: () => void;
}

/**
 * Lets one screen put its own title and one action in the screen header (Design Note 2.1-T4: the Customer card shows
 * the name and **Edit**). Without a title and an action the header is as it always was: the route title and the bell.
 * The Job screen also gives a worded `back` and a `menu` (Design Note 3.4-T1b, decision A1). The screen sets the values
 * when its data is there and calls `clear` when it is left, so no other screen shows them.
 *
 * `back` and `menu` are a stub for 3.4-T1b: `ScreenHeader` does not draw them until 3.4-T1c.
 */
@Injectable({ providedIn: 'root' })
export class ScreenHeaderService {
  private readonly currentTitle = signal<string | null>(null);
  private readonly currentAction = signal<HeaderAction | null>(null);
  private readonly currentBack = signal<HeaderBack | null>(null);
  private readonly currentMenu = signal<HeaderMenu | null>(null);

  readonly title = this.currentTitle.asReadonly();
  readonly action = this.currentAction.asReadonly();
  readonly back = this.currentBack.asReadonly();
  readonly menu = this.currentMenu.asReadonly();

  set(title: string | null, action: HeaderAction | null): void {
    this.currentTitle.set(title);
    this.currentAction.set(action);
  }

  setBack(back: HeaderBack | null): void {
    this.currentBack.set(back);
  }

  setMenu(menu: HeaderMenu | null): void {
    this.currentMenu.set(menu);
  }

  clear(): void {
    this.set(null, null);
    this.setBack(null);
    this.setMenu(null);
  }
}
