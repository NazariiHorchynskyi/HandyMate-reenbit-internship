import { provideHttpClient } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from './api/generated/api-client';
import { routes } from './app.routes';
import { RuntimeConfig } from './config/runtime-config';

export function buildAppConfig(config: RuntimeConfig): ApplicationConfig {
  return {
    providers: [
      provideBrowserGlobalErrorListeners(),
      provideRouter(routes),
      provideHttpClient(),
      { provide: API_BASE_URL, useValue: config.apiBaseUrl },
    ],
  };
}
