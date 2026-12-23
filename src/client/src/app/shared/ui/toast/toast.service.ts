import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';

/** How long a toast stays on screen (EXPERIENCE.md: toasts last 6 s). */
export const TOAST_DURATION_MS = 6000;

/**
 * What happened, which sets the toast's icon (DESIGN.md › Toast; BUG-066): `done`, the action is done (the green check);
 * `changed`, it wasn't done because something changed on another device (the blue "i"); `no-signal`, there is no signal
 * (the amber "!"). Every toast has one.
 */
export type ToastKind = 'done' | 'changed' | 'no-signal';

/** The toast on screen. The id changes with every `show`, also for the same text. */
export interface Toast {
  readonly id: number;
  readonly message: string;
  readonly kind: ToastKind;
}

/**
 * Shows one short confirmation ("Saved.") for `TOAST_DURATION_MS`. A new `show` replaces the toast on screen and
 * restarts the timer, also for the same text. The user cannot dismiss it and it holds no action.
 *
 * Provided in `ProviderShell`, not in root: it lives and dies with the signed-in user, so a message never reaches
 * the next user. Calling `show` outside the shell (a signed-out page) throws `NullInjectorError`, by design.
 */
@Injectable()
export class ToastService {
  private readonly current = signal<Toast | null>(null);
  private nextId = 1;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** The toast on screen, or `null`. */
  readonly toast: Signal<Toast | null> = this.current.asReadonly();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearTimer());
  }

  /** Shows `message` with the icon of `kind`: the green check of a done action unless the call says otherwise. */
  show(message: string, kind: ToastKind = 'done'): void {
    this.clearTimer();
    this.current.set({ id: this.nextId++, message, kind });
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.current.set(null);
    }, TOAST_DURATION_MS);
  }

  private clearTimer(): void {
    if (this.timer !== undefined) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
  }
}
