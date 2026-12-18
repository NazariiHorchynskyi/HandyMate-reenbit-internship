import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRouteSnapshot, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { APP_UPDATE_BANNER_SOURCE } from '../../app-update/app-update-banner';
import { CurrentUserService } from '../../auth/current-user.service';
import { EMAIL_UNVERIFIED_BANNER_SOURCE } from '../../auth/email-unverified-banner';
import { BannerOutlet } from '../../shared/ui/banner/banner-outlet';
import { ToastOutlet } from '../../shared/ui/toast/toast-outlet';
import { ToastService } from '../../shared/ui/toast/toast.service';
import { CompanyProfileDraftService } from '../../features/company-profile/company-profile-draft.service';
import { DocumentDraftService } from '../../shared/documents/document-draft.service';
import { NotificationDotService } from '../../shared/notifications/notification-dot.service';
import { RealtimeService } from '../../shared/realtime/realtime.service';
import { TaxAndTimeZoneService } from '../../features/tax-and-time-zone/tax-and-time-zone.service';
import { AppHistoryService } from './app-history.service';
import { APP_HISTORY } from '../../shared/history/app-history';
import { MainNav } from './main-nav/main-nav';
import { PROVIDER_ROUTES, ProviderAction, navItemsOf } from './provider-routes';
import { ProviderSheetService } from './provider-sheet.service';
import { ScreenHeader } from './screen-header/screen-header';
import { ScreenHeaderService } from './screen-header/screen-header.service';
import { SCREEN_HEADER } from '../../shared/screen-header/screen-header';
import { SheetHost } from './sheet-host/sheet-host';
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
 * `NotificationDotService` (the bell's red dot) is provided here for the same reason: it reads `has-new` only for a signed-in
 * Provider and dies with the shell on Sign out. `RealtimeService` (the live updates connection to the Provider hub, Design
 * Note live updates T2) is provided here for the same reason: it connects only for a signed-in Provider, and Sign out stops
 * it. `CompanyProfileDraftService` (the unsaved Company profile form, so ← Back keeps what was typed) is provided here for
 * the same reason as the toast: it dies with the shell, so Sign out clears it. `ProviderSheetService` (the sheet that
 * the navigation opens over the live screen, with its history entry) is created with the shell for the same reason, and
 * `<ng-container appSheetHost>` shows that sheet after the navigation, over everything.
 *
 * A screen whose deepest route has `data.fullScreen` (the new Estimate form, Design Note 4.1-T2 build, decision 1)
 * shows no tab bar and no rail, read on each `NavigationEnd`; its sticky action bar then sits on the bottom edge.
 */
@Component({
  selector: 'app-provider-shell',
  imports: [BannerOutlet, MainNav, RouterOutlet, ScreenHeader, SheetHost, ToastOutlet],
  providers: [
    // "A new version is ready." with Reload; reads the root AppUpdateService (Design Note 1.1-T12).
    APP_UPDATE_BANNER_SOURCE,
    AppHistoryService,
    // What features see of it (Design Note 3.6-T2): they never import the shell.
    { provide: APP_HISTORY, useExisting: AppHistoryService },
    // What the shared document form sees of the header: `shared/` never imports the shell.
    { provide: SCREEN_HEADER, useExisting: ScreenHeaderService },
    CompanyProfileDraftService,
    CurrentUserService,
    EMAIL_UNVERIFIED_BANNER_SOURCE,
    // Whether the bell shows a red dot, read on each navigation, on return to the app and every 60 s while it is visible;
    // the header and the Notifications screen share this one, and it dies with the shell (Design Note 6.7-T2).
    NotificationDotService,
    // The live updates connection (the bell, the tab dots and Notifications listen to it); stopped when the shell dies on
    // Sign out (Design Note live updates T2).
    RealtimeService,
    // The new Estimate's Line items kept over the trip to Tax & Time zone; destroyed with the shell (Design Note
    // 4.3-T2 build, decision 4).
    DocumentDraftService,
    // The sheet over the live screen (New job) and its history entry; destroyed with the shell (Design Note 3.1-T2c).
    ProviderSheetService,
    // P-23 keeps unsaved values after Back; destroyed with the shell on Sign out (Design Note 1.8-T3).
    TaxAndTimeZoneService,
    ToastService,
  ],
  template: `
    @if (isDesktop() && !fullScreen()) {
      <app-main-nav [items]="items" (activated)="openSheet($event)" />
    }
    <main class="content" [class.full-screen]="fullScreen()">
      <app-screen-header />
      <app-banner-outlet />
      <app-toast-outlet />
      <router-outlet />
    </main>
    @if (!isDesktop() && !fullScreen()) {
      <app-main-nav [items]="items" (activated)="openSheet($event)" />
    }
    <ng-container appSheetHost />
  `,
  styleUrl: './provider-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderShell {
  protected readonly items = navItemsOf(PROVIDER_ROUTES);
  protected readonly isDesktop = inject(ViewportService).isDesktop;
  private readonly sheets = inject(ProviderSheetService);
  private readonly router = inject(Router);

  /** The deepest route asks for the whole screen: no tab bar and no rail. */
  protected readonly fullScreen = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => isFullScreen(this.router.routerState.snapshot.root)),
    ),
    { initialValue: isFullScreen(this.router.routerState.snapshot.root) },
  );

  constructor() {
    inject(AppHistoryService);
    // Created with the shell, inside its first navigation, so it reads when that navigation ends.
    inject(NotificationDotService);
    // Connects as the shell starts (while the app is visible).
    inject(RealtimeService);
  }

  /** A tap on Add job: its sheet opens over the current screen. */
  protected openSheet(action: ProviderAction): void {
    void this.sheets.open(action.loadSheet);
  }
}

/** The deepest active route has `data.fullScreen`. */
function isFullScreen(root: ActivatedRouteSnapshot): boolean {
  let route = root;
  while (route.firstChild) {
    route = route.firstChild;
  }
  return route.data['fullScreen'] === true;
}
