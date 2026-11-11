import { Routes } from '@angular/router';
import { JobsPage } from './jobs-page/jobs-page';

/** The Jobs tab, lazy-loaded at `/jobs`: a placeholder for the full P-03 Jobs home (Epic 4). */
export const JOBS_ROUTES: Routes = [{ path: '', title: 'Jobs', component: JobsPage }];
