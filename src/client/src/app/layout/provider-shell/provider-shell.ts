import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { APP_UPDATE_BANNER_SOURCE } from '../../app-update/app-update-banner';
import { CurrentUserService } from '../../auth/current-user.service';
import { EMAIL_UNVERIFIED_BANNER_SOURCE } from '../../auth/email-unverified-banner';
import { BannerOutlet } from '../../shared/ui/banner/banner-outlet';
import { ToastOutlet } from '../../shared/ui/toast/toast-outlet';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { CompanyProfileDraftService } from '../../features/company-profile/company-profile-draft.service';
import { TaxAndTimeZoneService } from '../../features/tax-and-time-zone/tax-and-time-zone.service';
import { AppHistoryService } from './app-history.service';
import { MainNav } from './main-nav/main-nav';
import { PROVIDER_ROUTES, tabsOf } from './provider-routes';
import { ScreenHeader } from './screen-header/screen-header';
import { ViewportService } from './viewport.service';

/**
 * The layout of every signed-in Provider screen. The navigation follows the reading order, so the focus order does
 * too: from 1024 px the rail is before `<main>` (read first), below 1024 px the tab bar is after it (read last). The
 * CSS draws the rail on the left and the bar at the bottom. In `<main>`, a column that fills the viewport height:
 * the screen header (title, Back, bell), the banners, the toast live region, then the screen. A screen puts its
 * `<app-sticky-action-bar>` last, so it sits at the bottom and, below 1024 px, sticks above the tab bar.
 *
 * The signed-in user and the banner sources that depend on it are provided here, not in root: they are created
 * with the shell, load `GET /api/me` on every shell start, and are destroyed with it, so nothing is left for the
 * next user after Sign out. A banner source added to `providers` joins the multi provider of this shell only.
 * `ToastService` is provided here for the same reason: a toast shown just before Sign out never reaches the next
 * user, and `show` works on signed-in screens only. `<app-toast-outlet>` is its live region. `AppHistoryService`
 * (positions for ← Back) is created with the shell, inside its first navigation, so it sees that navigation end.
 * `CompanyProfileDraftService` (the unsaved Company profile form, so ← Back keeps what was typed) is provided here for
 * the same reason as the toast: it dies with the shell, so Sign out clears it.
 */
@Component({
  selector: 'app-provider-shell',
  imports: [BannerOutlet, MainNav, RouterOutlet, ScreenHeader, ToastOutlet],
  providers: [
    // "A new version is ready." with Reload; reads the root AppUpdateService (Design Note 1.1-T12).
    APP_UPDATE_BANNER_SOURCE,
    AppHistoryService,
    CompanyProfileDraftService,
    CurrentUserService,
    EMAIL_UNVERIFIED_BANNER_SOURCE,
    // P-23 keeps unsaved values after Back; destroyed with the shell on Sign out (Design Note 1.8-T3).
    TaxAndTimeZoneService,
    ToastService,
  ],
  template: `
    @if (isDesktop()) {
      <app-main-nav [tabs]="tabs" />
    }
    <main class="content">
      <app-screen-header />
      <app-banner-outlet />
      <app-toast-outlet />
      <router-outlet />
    </main>
    @if (!isDesktop()) {
      <app-main-nav [tabs]="tabs" />
    }
  `,
  styleUrl: './provider-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderShell {
  protected readonly tabs = tabsOf(PROVIDER_ROUTES);
  protected readonly isDesktop = inject(ViewportService).isDesktop;

  constructor() {
    inject(AppHistoryService);
  }
}
