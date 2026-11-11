import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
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
    ],
  };
}
