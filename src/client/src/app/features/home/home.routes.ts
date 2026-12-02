import { Routes } from '@angular/router';
import { HomePage } from './home-page/home-page';

/** The Home tab, lazy-loaded at `/home` (Story 3.8): the first tab, where `/` and the sign-in redirects land. */
export const HOME_ROUTES: Routes = [{ path: '', title: 'Home', component: HomePage }];
