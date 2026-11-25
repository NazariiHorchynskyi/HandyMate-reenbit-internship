import { Routes } from '@angular/router';
import { JobsPage } from './jobs-page/jobs-page';

/**
 * The Jobs tab, lazy-loaded at `/jobs`: a placeholder for the full P-03 Jobs home (Epic 4), and the New Job form at
 * `/jobs/new` (3.1-T2b stub; 3.1-T2c builds it).
 */
export const JOBS_ROUTES: Routes = [
  { path: '', title: 'Jobs', component: JobsPage },
  {
    path: 'new',
    title: 'New Job',
    loadComponent: () => import('./new-job-page/new-job-page').then((m) => m.NewJobPage),
  },
];
