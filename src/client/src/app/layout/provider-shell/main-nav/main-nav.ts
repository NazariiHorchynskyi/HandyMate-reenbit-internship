import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../../../shared/ui/icon/icon';
import { ProviderTabLink } from '../provider-routes';

/** The main navigation: a bottom tab bar, or a left rail from 1024 px. */
@Component({
  selector: 'app-main-nav',
  imports: [Icon, RouterLink, RouterLinkActive],
  template: `
    <nav class="nav" aria-label="Main">
      @for (tab of tabs(); track tab.path) {
        <a
          class="tab"
          [routerLink]="['/', tab.path]"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
        >
          <app-icon [name]="tab.icon" />
          <span class="label">{{ tab.label }}</span>
        </a>
      }
    </nav>
  `,
  styleUrl: './main-nav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MainNav {
  readonly tabs = input.required<readonly ProviderTabLink[]>();
}
