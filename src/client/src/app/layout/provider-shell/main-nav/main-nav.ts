import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '../../../shared/ui/icon/icon';
import { ProviderAction, ProviderNavItem, ProviderTabLink, isTabLink } from '../provider-routes';

/**
 * The main navigation: a bottom tab bar, or a left rail from 1024 px. The active tab is blue, icon and label, with
 * nothing behind its icon on the bar; on the rail the whole active item is tinted. Its label keeps the normal weight.
 *
 * **Add job** is not a tab: it is a button, a blue pill with only its label, between Jobs and Customers. It
 * goes nowhere; a tap emits `activated` with the action, and the shell opens its sheet over the current screen.
 */
@Component({
  selector: 'app-main-nav',
  imports: [Icon, RouterLink, RouterLinkActive],
  template: `
    <nav class="nav" aria-label="Main">
      @for (item of items(); track item.label) {
        @if (linkOf(item); as tab) {
          <a
            class="tab"
            [routerLink]="['/', tab.path]"
            routerLinkActive="active"
            ariaCurrentWhenActive="page"
          >
            <app-icon [name]="tab.icon" />
            <span class="label">{{ tab.label }}</span>
          </a>
        } @else {
          <button class="action" type="button" (click)="activated.emit(actionOf(item))">
            <span class="label">{{ item.label }}</span>
          </button>
        }
      }
    </nav>
  `,
  styleUrl: './main-nav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MainNav {
  /** The links and the buttons, in the order they are shown. */
  readonly items = input.required<readonly ProviderNavItem[]>();

  /** A button was tapped. */
  readonly activated = output<ProviderAction>();

  protected linkOf(item: ProviderNavItem): ProviderTabLink | null {
    return isTabLink(item) ? item : null;
  }

  protected actionOf(item: ProviderNavItem): ProviderAction {
    return item as ProviderAction;
  }
}
