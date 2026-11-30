import { InjectionToken, Provider, inject } from '@angular/core';
import { CurrentUserService } from '../../auth/current-user.service';
import { pad, wallClock } from '../../shared/formatting/date';

/** The date and time now where the Provider works: `date` as `yyyy-MM-dd`, `time` as `HH:mm`. */
export interface VisitNow {
  readonly date: string;
  readonly time: string;
}

/**
 * The date and time now in `timeZone` (an IANA zone such as "America/Chicago"); the browser's zone when there is none
 * or the browser does not know it.
 */
export function nowIn(timeZone?: string): VisitNow {
  const instant = new Date();
  let clock;
  try {
    clock = wallClock(instant, timeZone);
  } catch {
    clock = wallClock(instant);
  }
  const { year, month, day, hours, minutes } = clock;
  return {
    date: `${pad(year, 4)}-${pad(month)}-${pad(day)}`,
    time: `${pad(hours)}:${pad(minutes)}`,
  };
}

/**
 * "Now" for the Visits (Design Note 3.3-T2b, decision C1): a function, so it stays right across midnight. The Visit
 * sheet reads it for the first day it offers and for a Visit that is over (`JobRules.IsVisitLocked` on the server).
 * Tests give a fixed one.
 *
 * The factory is the fallback: the browser's local date and time. A page under the provider shell provides the one in
 * the Provider's time zone with `provideVisitNow()`.
 */
export const VISIT_NOW = new InjectionToken<() => VisitNow>('VISIT_NOW', {
  providedIn: 'root',
  factory: () => () => nowIn(),
});

/**
 * `VISIT_NOW` in the Provider's time zone (Design Note 3.3-T2c, decision A2), for a component's `providers`:
 * `CurrentUserService` lives in the provider shell, not in root, so the root factory cannot read it. The zone is read at
 * each call, so the browser's zone is used until `GET /api/me` answers (and when it fails), and a zone saved later
 * takes over. Without `CurrentUserService` (outside the shell, and in tests) it is the parent's `VISIT_NOW`, so a
 * fixed "now" a test provides still wins.
 */
export function provideVisitNow(): Provider {
  return {
    provide: VISIT_NOW,
    useFactory: (): (() => VisitNow) => {
      const currentUser = inject(CurrentUserService, { optional: true });
      if (currentUser === null) {
        return inject(VISIT_NOW, { skipSelf: true });
      }
      return () => nowIn(currentUser.timeZoneId() ?? undefined);
    },
  };
}
