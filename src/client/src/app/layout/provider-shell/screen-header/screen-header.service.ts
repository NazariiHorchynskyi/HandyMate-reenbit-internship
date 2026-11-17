import { Injectable, signal } from '@angular/core';

/** The id of the header's action button, so a screen can return the focus to it when its sheet closes. */
export const HEADER_ACTION_ID = 'screen-header-action';

/** A text button at the right end of the header, in place of the Notifications bell. */
export interface HeaderAction {
  readonly label: string;
  readonly run: () => void;
}

/**
 * Lets one screen put its own title and one action in the screen header (Design Note 2.1-T4: the Customer card shows
 * the name and **Edit**). Without a title and an action the header is as it always was: the route title and the bell.
 * The screen sets the values when its data is there and calls `clear` when it is left, so no other screen shows them.
 */
@Injectable({ providedIn: 'root' })
export class ScreenHeaderService {
  private readonly currentTitle = signal<string | null>(null);
  private readonly currentAction = signal<HeaderAction | null>(null);

  readonly title = this.currentTitle.asReadonly();
  readonly action = this.currentAction.asReadonly();

  set(title: string | null, action: HeaderAction | null): void {
    this.currentTitle.set(title);
    this.currentAction.set(action);
  }

  clear(): void {
    this.set(null, null);
  }
}
