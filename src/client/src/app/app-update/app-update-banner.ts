import { Provider, computed, inject } from '@angular/core';
import { APP_BANNER_SOURCES, AppBanner } from '../shared/ui/banner/app-banner';
import { AppUpdateService } from './app-update.service';

/** The banner shown when a new version of the app is ready. */
export const APP_UPDATE_BANNER_ID = 'app-update';

/**
 * The banner source for "A new version is ready." with Reload (Design Note 1.1-T12). It shows while
 * `AppUpdateService.updateReady` is true; Reload switches to the new version and reloads the page. Provided by
 * `ProviderShell`: signed-out screens show no banner and get the new version on their next load. Priority 5, below
 * "Confirm your email" (10).
 */
export const APP_UPDATE_BANNER_SOURCE: Provider = {
  provide: APP_BANNER_SOURCES,
  multi: true,
  useFactory: () => {
    const updates = inject(AppUpdateService);
    const banner: AppBanner = {
      id: APP_UPDATE_BANNER_ID,
      variant: 'info',
      message: 'A new version is ready.',
      priority: 5,
      action: { label: 'Reload', run: () => updates.reload() },
    };

    return computed(() => (updates.updateReady() ? banner : null));
  },
};
