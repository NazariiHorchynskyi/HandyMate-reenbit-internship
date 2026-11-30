import { Routes } from '@angular/router';
import { JobsPage } from './jobs-page/jobs-page';

/**
 * The Jobs tab, lazy-loaded at `/jobs`: a placeholder for the full P-03 Jobs home (Epic 4), and the Job screen at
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
