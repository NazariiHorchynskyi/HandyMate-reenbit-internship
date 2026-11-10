import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { BannerOutlet } from '../../shared/ui/banner/banner-outlet';
import { MainNav } from './main-nav/main-nav';
import { PROVIDER_ROUTES, tabsOf } from './provider-routes';

/** The layout of every signed-in Provider screen. The nav is first in the DOM for the desktop focus order. */
@Component({
  selector: 'app-provider-shell',
  imports: [BannerOutlet, MainNav, RouterOutlet],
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
