import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { API_BASE_URL } from './api/generated/api-client';
import { routes } from './app.routes';
import { authInterceptor } from './auth/auth.interceptor';
import { RuntimeConfig } from './config/runtime-config';

export function buildAppConfig(config: RuntimeConfig): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideRouter(routes),
      // The auth interceptor adds the access token and refreshes it (1.3-T2).
      provideHttpClient(withInterceptors([authInterceptor])),
      { provide: API_BASE_URL, useValue: config.apiBaseUrl },
      // Keeps only the app's own files on the device (ngsw-config.json has no data groups). Off in ng serve and tests,
      // so development works as before (Design Note 1.1-T12).
      provideServiceWorker('ngsw-worker.js', {
        enabled: !isDevMode(),
        registrationStrategy: 'registerWhenStable:30000',
      }),
    ],
  };
}
