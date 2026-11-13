import { Routes } from '@angular/router';
import { TaxAndTimeZonePage } from './tax-and-time-zone-page/tax-and-time-zone-page';

/**
 * P-23 Tax and time zone, opened from More at `/more/tax-and-time-zone`; its `title` is set on the
 * `tax-and-time-zone` route in `more.routes.ts` (the shell's header shows it, with Back).
 */
export const TAX_AND_TIME_ZONE_ROUTES: Routes = [{ path: '', component: TaxAndTimeZonePage }];
