import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { buildAppConfig } from './app/app.config';
import { loadRuntimeConfig } from './app/config/runtime-config';

loadRuntimeConfig()
  .then((config) => bootstrapApplication(App, buildAppConfig(config)))
  .catch((err) => {
    console.error(err);
    // A message instead of a blank page.
    document.body.textContent = 'The app could not start. Please try again later.';
  });
