import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { API_BASE_URL } from './api/generated/api-client';
import { AppUpdateService } from './app-update/app-update.service';
import { routes } from './app.routes';
import { publicErrorBodyInterceptor } from './api/public-error-body.interceptor';
import { authInterceptor } from './auth/auth.interceptor';
import { RuntimeConfig } from './config/runtime-config';

/**
 * The app was opened on a Customer's page (`/e/{token}`, an Estimate link; `/i/{token}` or `/i/{token}/pay`, an Invoice
 * link): the service worker is not registered there, so the Customer's phone doesn't download and keep every app file
 * for one page (Design Note 4.7-T2, decision 5; 5.9-T2, decision 8).
 */
export function isCustomerPath(pathname: string): boolean {
  return pathname.startsWith('/e/') || pathname.startsWith('/i/');
}

/** The service worker runs in a production build, and never when the app starts on a Customer's page. */
export function serviceWorkerEnabled(devMode: boolean, pathname: string): boolean {
  return !devMode && !isCustomerPath(pathname);
}

export function buildAppConfig(config: RuntimeConfig): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideRouter(routes),
      // The auth interceptor adds the access token and refreshes it (1.3-T2).
      // The public-error interceptor keeps the status of a 404 or 410 on /api/public/ that has no JSON body (4.7-T2).
      provideHttpClient(withInterceptors([authInterceptor, publicErrorBodyInterceptor])),
      { provide: API_BASE_URL, useValue: config.apiBaseUrl },
      // Keeps only the app's own files on the device (ngsw-config.json has no data groups). Off in ng serve and tests,
      // so development works as before (Design Note 1.1-T12), and off when the app starts on a Customer's page (4.7-T2).
      provideServiceWorker('ngsw-worker.js', {
        enabled: serviceWorkerEnabled(isDevMode(), location.pathname),
        registrationStrategy: 'registerWhenStable:30000',
      }),
      // Starts watching for a new version at once, so one found on a signed-out screen is not missed; the signed-in
      // shell shows the banner.
      provideAppInitializer(() => {
        inject(AppUpdateService);
      }),
    ],
  };
}
