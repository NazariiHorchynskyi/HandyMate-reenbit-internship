import { Routes } from '@angular/router';
import { JobsPage } from './jobs-page/jobs-page';

/**
 * The Jobs tab, lazy-loaded at `/jobs`: the Jobs list with its tabs, groups and search (Story 3.7), and the Job screen at
 * `/jobs/:id` (Story 3.4). The New job form has no route: it is a sheet over the live screen, opened by Add job in the
 * navigation (3.1-T2c).
 */
export const JOBS_ROUTES: Routes = [
  { path: '', title: 'Jobs', component: JobsPage },
  {
    path: ':id',
    title: 'Selected job',
    loadComponent: () => import('./job-page/job-page').then((m) => m.JobPage),
  },
];
