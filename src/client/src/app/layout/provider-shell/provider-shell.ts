import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CurrentUserService } from '../../auth/current-user.service';
import { EMAIL_UNVERIFIED_BANNER_SOURCE } from '../../auth/email-unverified-banner';
import { BannerOutlet } from '../../shared/ui/banner/banner-outlet';
import { MainNav } from './main-nav/main-nav';
import { PROVIDER_ROUTES, tabsOf } from './provider-routes';

/**
 * The layout of every signed-in Provider screen. The nav is first in the DOM for the desktop focus order.
 *
 * The signed-in user and the banner sources that depend on it are provided here, not in root: they are created
 * with the shell, load `GET /api/me` on every shell start, and are destroyed with it, so nothing is left for the
 * next user after Sign out. A banner source added to `providers` joins the multi provider of this shell only.
 */
@Component({
  selector: 'app-provider-shell',
  imports: [BannerOutlet, MainNav, RouterOutlet],
  providers: [CurrentUserService, EMAIL_UNVERIFIED_BANNER_SOURCE],
  template: `
    <app-main-nav [tabs]="tabs" />
    <main class="content">
      <app-banner-outlet />
      <router-outlet />
    </main>
  `,
  styleUrl: './provider-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderShell {
  protected readonly tabs = tabsOf(PROVIDER_ROUTES);
}
