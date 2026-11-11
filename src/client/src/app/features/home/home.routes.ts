import { Routes } from '@angular/router';
import { HomePage } from './home-page/home-page';

/** The Home tab, lazy-loaded at `/home`: a placeholder for the full P-03 home screen (Epic 4). */
export const HOME_ROUTES: Routes = [{ path: '', title: 'Home', component: HomePage }];
