import { InjectionToken } from '@angular/core';

/**
 * What a screen may ask of the shell's browser history, without importing the shell (Design Note 3.6-T2; the
 * dependency rule of `client.md`: `features/` → `shared/`). `ProviderShell` provides its `AppHistoryService` as
 * `APP_HISTORY`, so a feature injects this token, never `layout/provider-shell/`.
 */
export interface AppHistory {
  /**
   * Opens the screen at `url` (a path such as `/jobs`) when the current screen can't stay: back to it when it is the
   * entry before, else in place of the current entry. Resolves `true` once that navigation has ended, `false` when
   * none happened (a Back already on its way, a navigation that was cancelled, failed or skipped). With `steps` (more
   * than 1) it goes back that many entries when the recorded entry there is `url`, else opens `url` in place.
   */
  backTo(url: string, steps?: number): Promise<boolean>;
}

export const APP_HISTORY = new InjectionToken<AppHistory>('APP_HISTORY');
