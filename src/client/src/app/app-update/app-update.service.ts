import { DOCUMENT, DestroyRef, Injectable, InjectionToken, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { filter } from 'rxjs';

/** Reloads the page. A token, so tests can check the reload without reloading jsdom. */
export const RELOAD_PAGE = new InjectionToken<() => void>('RELOAD_PAGE', {
  providedIn: 'root',
  factory: () => {
    const document = inject(DOCUMENT);
    return () => document.location.reload();
  },
});

/**
 * Watches the service worker for a new version of the app (Design Note 1.1-T12). The worker checks on every page load;
 * this service also asks it to check when the page becomes visible again, so a Provider who comes back from another
 * app gets the check too. When the new version has been downloaded, `updateReady` turns true and stays true; the
 * "A new version is ready." banner in the signed-in shell reads it. Nothing reloads by itself.
 *
 * Created at start by `app.config.ts`, so a version found on a signed-out screen is not missed. Holds no user data,
 * so it can live in root across Sign out. With the worker off (`ng serve`, tests, a browser without service workers)
 * it does nothing and `updateReady` stays false.
 */
@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  private readonly swUpdate = inject(SwUpdate, { optional: true });
  private readonly reloadPage = inject(RELOAD_PAGE);

  private readonly ready = signal(false);

  /** True once a new version has been downloaded and waits for Reload. */
  readonly updateReady = this.ready.asReadonly();

  constructor() {
    const swUpdate = this.swUpdate;
    if (!swUpdate?.isEnabled) {
      return;
    }

    swUpdate.versionUpdates
      .pipe(
        filter((event) => event.type === 'VERSION_READY'),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.ready.set(true));

    const document = inject(DOCUMENT);
    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        void this.checkForUpdate(swUpdate);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    inject(DestroyRef).onDestroy(() =>
      document.removeEventListener('visibilitychange', onVisibilityChange),
    );
  }

  /**
   * Switches to the new version and reloads the page. The page is reloaded even if the switch fails: a reloaded page
   * gets the newest version the worker has, and the button must never do nothing.
   */
  async reload(): Promise<void> {
    try {
      await this.swUpdate?.activateUpdate();
    } catch {
      // Reload anyway, see above.
    }
    this.reloadPage();
  }

  private async checkForUpdate(swUpdate: SwUpdate): Promise<void> {
    try {
      await swUpdate.checkForUpdate();
    } catch {
      // No connection or the worker is busy: the next load or return checks again.
    }
  }
}
