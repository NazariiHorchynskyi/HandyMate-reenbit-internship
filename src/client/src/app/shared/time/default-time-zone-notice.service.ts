import { Injectable, signal } from '@angular/core';
import { DEFAULT_TIME_ZONE_ID, matchTimeZone } from './us-time-zones';

/** The info banner of Home and of Tax & Time zone when Eastern Time was only set by default (M05 slide 10). */
export const DEFAULTED_TIME_ZONE_MESSAGE =
  'Eastern Time is set by default. Please select the correct Time zone in Settings.';

/**
 * Knows whether Eastern Time was only set by default at sign-up, so Home and Tax & Time zone can say so (BUG-040): the
 * browser was not in Eastern Time, but the server stores it. What is stored decides, not the client's guess, so a zone only
 * the client can match shows the banner too, and a zone saved on another device ends it.
 *
 * In memory only: a page reload forgets it. In root, not in `ProviderShell`: sign-up sets it before the shell exists. So
 * `AuthService` clears it whenever the session ends, and it never reaches the next user. A saved time zone clears it too.
 */
@Injectable({ providedIn: 'root' })
export class DefaultTimeZoneNoticeService {
  private readonly signedUpOutsideEastern = signal(false);

  /** Keeps what a successful sign-up sent: the browser's time zone, undefined when it could not tell. */
  signedUp(browserTimeZoneId: string | undefined): void {
    const match = matchTimeZone(browserTimeZoneId ?? '');
    this.signedUpOutsideEastern.set(match.defaulted || match.id !== DEFAULT_TIME_ZONE_ID);
  }

  /** Whether the Provider's stored time zone is Eastern only by default. Reads a signal, so it fits in a `computed`. */
  isDefault(storedTimeZoneId: string | null | undefined): boolean {
    return this.signedUpOutsideEastern() && storedTimeZoneId === DEFAULT_TIME_ZONE_ID;
  }

  clear(): void {
    this.signedUpOutsideEastern.set(false);
  }
}
