import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';

/** How long a toast stays on screen (EXPERIENCE.md: toasts last 6 s). */
export const TOAST_DURATION_MS = 6000;

/** The toast on screen. The id changes with every `show`, also for the same text. */
export interface Toast {
  readonly id: number;
  readonly message: string;
  /** The green check before the text: true for a success, false for a failure or a notice (Design Note 4.2-T2, D2). */
  readonly icon: boolean;
}

/** How a toast shows. */
export interface ToastOptions {
  /** The green check before the text; `false` for a failure or a notice ("Couldn't load…", "Coming soon"). */
  readonly icon?: boolean;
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

  /** Shows `message`, with the green check unless `options.icon` is `false`. */
  show(message: string, options?: ToastOptions): void {
    this.clearTimer();
    this.current.set({ id: this.nextId++, message, icon: options?.icon ?? true });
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
