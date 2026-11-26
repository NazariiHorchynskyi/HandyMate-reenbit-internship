import { InjectionToken } from '@angular/core';
import { pad, wallClock } from '../../shared/formatting/date';

/** The date and time now where the Provider works: `date` as `yyyy-MM-dd`, `time` as `HH:mm`. */
export interface VisitNow {
  readonly date: string;
  readonly time: string;
}

/**
 * "Now" for the Visits (Design Note 3.3-T2b, decision C1): a function, so it stays right across midnight. The Visit
 * card reads it for "Today" and "Tomorrow", and the Visit sheet for the first day it offers and for a Visit that is over
 * (`JobRules.IsVisitLocked` on the server). Tests give a fixed one.
 *
 * The factory is the fallback: the browser's local date and time. 3.3-T2c provides the one in the Provider's time
 * zone, read synchronously each time it is called (for example from a signal filled once the profile is loaded).
 */
export const VISIT_NOW = new InjectionToken<() => VisitNow>('VISIT_NOW', {
  providedIn: 'root',
  factory: () => () => {
    const { year, month, day, hours, minutes } = wallClock(new Date());
    return {
      date: `${pad(year, 4)}-${pad(month)}-${pad(day)}`,
      time: `${pad(hours)}:${pad(minutes)}`,
    };
  },
});
