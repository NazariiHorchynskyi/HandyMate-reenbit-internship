import { Routes } from '@angular/router';
import { OnboardingPage } from './onboarding-page/onboarding-page';

/** P-02 onboarding, lazy-loaded at `/onboarding`: the business name and the phone, or Skip for now. */
export const ONBOARDING_ROUTES: Routes = [
  { path: '', title: 'Set up your business', component: OnboardingPage },
];
