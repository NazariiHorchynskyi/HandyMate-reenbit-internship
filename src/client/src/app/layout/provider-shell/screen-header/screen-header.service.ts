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
 * Lets one screen put its own title and one action in the screen header (Design Note 2.1-T4: the Customer card shows
 * the name and **Edit**). Without a title and an action the header is as it always was: the route title and the bell.
 * The Job screen also gives a `menu` and turns the `bell` off, so the right side is empty where there is no **…**
 * (Design Note 3.4-T1c). The screen sets the values when its data is there and calls `clear` when it is left, so no
 * other screen shows them.
 */
@Injectable({ providedIn: 'root' })
export class ScreenHeaderService {
  private readonly currentTitle = signal<string | null>(null);
  private readonly currentAction = signal<HeaderAction | null>(null);
  private readonly currentMenu = signal<HeaderMenu | null>(null);
  private readonly currentBell = signal(true);

  readonly title = this.currentTitle.asReadonly();
  readonly action = this.currentAction.asReadonly();
  readonly menu = this.currentMenu.asReadonly();
  /** Whether the Notifications bell shows when there is no action and no menu; on by default. */
  readonly bell = this.currentBell.asReadonly();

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

  clear(): void {
    this.set(null, null);
    this.setMenu(null);
    this.setBell(true);
  }
}
