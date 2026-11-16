import { Routes } from '@angular/router';
import { CompanyProfilePage } from './company-profile-page/company-profile-page';

/** P-21 Company profile, opened from More at `/more/company-profile`; its `title` is set on the route in `more.routes.ts`. */
export const COMPANY_PROFILE_ROUTES: Routes = [{ path: '', component: CompanyProfilePage }];
