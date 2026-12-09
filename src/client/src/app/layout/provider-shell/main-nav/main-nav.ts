import { ChangeDetectionStrategy, Component, Signal, inject, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink, RouterLinkActive, isActive } from '@angular/router';
import { Icon } from '../../../shared/ui/icon/icon';
import { ProviderAction, ProviderNavItem, ProviderTabLink, isTabLink } from '../provider-routes';
import { ScreenHeaderService } from '../screen-header/screen-header.service';

/**
 * The main navigation: a bottom tab bar, or a left rail from 1024 px. The active tab is blue, icon and label, with
 * nothing behind its icon on the bar; on the rail the whole active item is tinted. Its label keeps the normal weight.
 *
 * **Add job** is not a tab: it is a button, a blue pill with only its label, between Jobs and Customers. It
 * goes nowhere; a tap emits `activated` with the action, and the shell opens its sheet over the current screen.
 *
 * The active tab is the URL's, unless a screen asks for another through `ScreenHeaderService.activeTab` (the
 * Estimate opened from Estimates & Invoices shows More, Design Note 4.13-T2, section 4.3 item 7): then only that tab
 * is marked. Without the request the links mark themselves (`routerLinkActive`), and their bindings follow the URL
 * too, so a link drawn again when the request ends is marked at once.
 */
@Component({
  selector: 'app-main-nav',
  imports: [Icon, NgTemplateOutlet, RouterLink, RouterLinkActive],
  template: `
    <nav class="nav" aria-label="Main">
      @for (item of items(); track item.label) {
        @if (linkOf(item); as tab) {
          <ng-template #body>
            <app-icon [name]="tab.icon" />
            <span class="label">{{ tab.label }}</span>
          </ng-template>
          @if (activeTab(); as active) {
            <a
              class="tab"
              [routerLink]="['/', tab.path]"
              [class.active]="tab.path === active"
              [attr.aria-current]="tab.path === active ? 'page' : null"
            >
              <ng-container [ngTemplateOutlet]="body" />
            </a>
          } @else {
            <!-- routerLinkActive follows each navigation at once, before change detection; the bindings mark a link
                 drawn again when a request ends, which routerLinkActive only marks a microtask later. -->
            <a
              class="tab"
              [routerLink]="['/', tab.path]"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              [class.active]="isUrlTab(tab.path)"
              [attr.aria-current]="isUrlTab(tab.path) ? 'page' : null"
            >
              <ng-container [ngTemplateOutlet]="body" />
            </a>
          }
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

  private readonly router = inject(Router);
  /** The tab a screen asks for in place of the URL's; `null` leaves it to the URL. */
  protected readonly activeTab = inject(ScreenHeaderService).activeTab;
  /** Whether the URL is in each tab, by path, as `routerLinkActive` decides it (not exact). */
  private readonly urlTabs = new Map<string, Signal<boolean>>();

  protected isUrlTab(path: string): boolean {
    let active = this.urlTabs.get(path);
    if (active === undefined) {
      active = isActive(this.router.createUrlTree(['/', path]), this.router, {
        paths: 'subset',
        queryParams: 'subset',
        fragment: 'ignored',
        matrixParams: 'ignored',
      });
      this.urlTabs.set(path, active);
    }
    return active();
  }

  protected linkOf(item: ProviderNavItem): ProviderTabLink | null {
    return isTabLink(item) ? item : null;
  }

  protected actionOf(item: ProviderNavItem): ProviderAction {
    return item as ProviderAction;
  }
}
