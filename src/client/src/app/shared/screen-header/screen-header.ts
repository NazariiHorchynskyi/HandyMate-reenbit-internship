import { InjectionToken } from '@angular/core';

/** The worded back of the header ("‹ Job"): its label, the URL it stands for, and `run` to let the screen handle it. */
export interface ScreenHeaderBack {
  readonly label: string;
  readonly url: string;
  readonly run?: () => void;
}

/**
 * What a screen in `shared/` may ask of the shell's screen header, without importing the shell (the dependency rule of
 * `client.md`: `shared/` never imports the shell). `ProviderShell` provides its `ScreenHeaderService` as
 * `SCREEN_HEADER`, as it provides `APP_HISTORY`. The shared document form uses it.
 */
export interface ScreenHeaderControl {
  /** The title; the form gives no header action. */
  set(title: string | null, action: null): void;
  setBell(bell: boolean): void;
  setBack(back: ScreenHeaderBack | null): void;
  /** Gives back everything the screen set, when it is left. */
  clear(): void;
}

export const SCREEN_HEADER = new InjectionToken<ScreenHeaderControl>('SCREEN_HEADER');
