import { Injectable, signal } from '@angular/core';

/** The info banner of Home and of Tax & Time zone when Eastern Time was set only because no US zone matched (M05 slide 10). */
export const DEFAULTED_TIME_ZONE_MESSAGE =
  'Eastern Time is set by default. Please select the correct Time zone in Settings.';

/**
 * Remembers that sign-up set Eastern Time by default, because the browser's time zone matches no US one, so Home can say
 * so (BUG-040). In memory only: a page reload forgets it.
 *
 * In root, not in `ProviderShell`: sign-up sets it before the shell exists. So `AuthService` clears it whenever the
 * session ends, and it never reaches the next user. A saved time zone clears it too.
 */
@Injectable({ providedIn: 'root' })
export class DefaultTimeZoneNoticeService {
  private readonly current = signal(false);

  /** True from a sign-up with no matching time zone until the time zone is saved or the session ends. */
  readonly shown = this.current.asReadonly();

  show(): void {
    this.current.set(true);
  }

  clear(): void {
    this.current.set(false);
  }
}
