import { Routes } from '@angular/router';
import { MyItemsPage } from './my-items-page/my-items-page';

/**
 * My Items, opened from More at `/more/my-items`; its `title` is set on the route in `more.routes.ts` (Design Note
 * 2.4-T4b, section 4.1).
 *
 * Stub for 2.4-T4b; 2.4-T4c builds it.
 */
export const MY_ITEMS_ROUTES: Routes = [{ path: '', component: MyItemsPage }];
