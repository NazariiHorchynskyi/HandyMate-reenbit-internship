import { ChangeDetectionStrategy, Component, PendingTasks, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRouteSnapshot,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationSkipped,
  Router,
  TitleStrategy,
} from '@angular/router';
import { filter, map, take } from 'rxjs';
import { Icon } from '../../../shared/ui/icon/icon';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { AppHistoryService } from '../app-history.service';
import { HEADER_ACTION_ID, HeaderBack, ScreenHeaderService } from './screen-header.service';

/** What the bell says until notifications ship (Epic 4). */
export const NOTIFICATIONS_COMING_SOON = 'Coming soon';

interface HeaderState {
  /** The resolved `title` of the deepest active route: the same text as the browser tab. */
  readonly title: string;
  /** The URL of the tab the screen is below (`/more` for `/more/account`); `null` on a tab screen. */
  readonly tabUrl: string | null;
}

/**
 * The header of every signed-in screen (Story 1.6): the screen title as the only `<h1>`, ← Back on a screen below a
 * tab, and the Notifications bell at the right end. The title comes from the route `title`, so a new screen gets its
 * header by setting `title` on its route. The title has the same `title` size on every screen. A screen can put **…**
 * (`menu`) in the bell's place or turn the bell off (`ScreenHeaderService`), which leaves the right side empty.
 *
 * A screen can also give a worded back ("‹ Home", `ScreenHeaderService.setBack`): the title is then centred between
 * it and the right side. Until the navigation it starts has ended, the app is not stable (`PendingTasks`): a browser
 * Back arrives in a task of its own. With `alwaysUrl` it opens its URL in place of going back; with `run` it calls the
 * screen's `run` and does nothing else.
 *
 * Back goes to the previous screen through the browser history, or to the screen's tab when there is no in-app
 * screen before it (`AppHistoryService`). The bell shows "Coming soon" until Epic 4.
 */
@Component({
  selector: 'app-screen-header',
  imports: [Icon],
  template: `
    <header class="header">
      <div
        class="bar"
        [class.centred]="override.back() !== null"
        [class.stacked]="override.back()?.stacked === true"
      >
        @if (override.back(); as worded) {
          <button
            type="button"
            class="worded-back"
            [attr.aria-label]="'Back to ' + worded.label"
            (click)="backTo(worded)"
          >
            <app-icon name="chevron-left" />
            <span>{{ worded.label }}</span>
          </button>
        } @else if (state().tabUrl; as tabUrl) {
          <button type="button" class="icon-button back" aria-label="Back" (click)="back(tabUrl)">
            <app-icon name="chevron-left" />
          </button>
        }
        <!-- Each word in a box of its own, so a word breaks only when it alone is wider than the line. -->
        <h1 class="title">
          @for (word of titleWords(); track $index) {
            @if (!$first) {
              &ngsp;
            }
            <span class="word">{{ word }}</span>
          }
        </h1>
        @if (override.action(); as action) {
          <button [id]="actionId" type="button" class="action" (click)="action.run()">
            {{ action.label }}
          </button>
        } @else if (override.menu(); as menu) {
          <button
            type="button"
            class="icon-button menu"
            [attr.aria-label]="menu.label"
            (click)="menu.run()"
          >
            <app-icon name="more" />
          </button>
        } @else if (override.bell()) {
          <button
            type="button"
            class="icon-button bell"
            aria-label="Notifications"
            (click)="showNotifications()"
          >
            <app-icon name="bell" />
          </button>
        }
      </div>
    </header>
  `,
  styleUrl: './screen-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreenHeader {
  private readonly router = inject(Router);
  private readonly titleStrategy = inject(TitleStrategy);
  private readonly history = inject(AppHistoryService);
  private readonly toast = inject(ToastService);
  private readonly pendingTasks = inject(PendingTasks);

  protected readonly override = inject(ScreenHeaderService);
  protected readonly actionId = HEADER_ACTION_ID;

  protected readonly state = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.read()),
    ),
    { initialValue: this.read() },
  );

  /**
   * The words of the title. Each is drawn whole on its line ("Estimate" / "E-0001" at 200% text, never "E-" /
   * "0001"): the browser would otherwise break after a hyphen inside a word that fits.
   */
  protected readonly titleWords = computed(() =>
    (this.override.title() ?? this.state().title).split(' ').filter((word) => word !== ''),
  );

  protected back(fallbackUrl: string): void {
    this.history.back(fallbackUrl);
  }

  /**
   * The worded back: the screen's `run` when it gives one, its URL with `alwaysUrl`, else as ←, with the app kept
   * unstable until the navigation it starts has ended.
   */
  protected backTo({ url, alwaysUrl, run }: HeaderBack): void {
    if (run) {
      run();
      return;
    }
    if (alwaysUrl) {
      void this.router.navigateByUrl(url);
      return;
    }
    const done = this.pendingTasks.add();
    this.router.events
      .pipe(
        filter(
          (event) =>
            event instanceof NavigationEnd ||
            event instanceof NavigationCancel ||
            event instanceof NavigationError ||
            event instanceof NavigationSkipped,
        ),
        take(1),
      )
      .subscribe(() => done());
    this.back(url);
  }

  protected showNotifications(): void {
    this.toast.show(NOTIFICATIONS_COMING_SOON, { icon: false });
  }

  private read(): HeaderState {
    const snapshot = this.router.routerState.snapshot;
    const chain = chainOf(snapshot.root);
    return {
      title: this.titleStrategy.buildTitle(snapshot) ?? '',
      tabUrl: tabUrlOf(chain),
    };
  }
}

/** The active routes from the root down to the deepest one. */
function chainOf(root: ActivatedRouteSnapshot): readonly ActivatedRouteSnapshot[] {
  const chain: ActivatedRouteSnapshot[] = [];
  for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
    chain.push(route);
  }
  return chain;
}

/**
 * The URL of the tab when the deepest route is below it (at least one URL level under the tab), else `null`. A route
 * is the tab when its own config has `data.tab` (`snapshot.data` would not do: an empty-path child inherits its
 * parent's data).
 */
function tabUrlOf(chain: readonly ActivatedRouteSnapshot[]): string | null {
  const tabIndex = chain.findIndex((route) => route.routeConfig?.data?.['tab']);
  if (tabIndex === -1) {
    return null;
  }

  const segmentsOf = (routes: readonly ActivatedRouteSnapshot[]) =>
    routes.flatMap((route) => route.url.map((segment) => segment.path));
  const tabSegments = segmentsOf(chain.slice(0, tabIndex + 1));
  const belowTab = chain.slice(tabIndex + 1).some((route) => route.url.length > 0);
  return belowTab ? `/${tabSegments.join('/')}` : null;
}
