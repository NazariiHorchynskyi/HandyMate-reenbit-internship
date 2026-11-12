import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterLink,
  TitleStrategy,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { Icon } from '../../../shared/ui/icon/icon';

interface HeaderState {
  /** The resolved `title` of the deepest active route: the same text as the browser tab. */
  readonly title: string;
  /**
   * One level up from a screen below a tab, as `routerLink` commands (`/more/account` → `['/', 'more']`);
   * `null` on a tab screen.
   */
  readonly backUrl: readonly string[] | null;
}

/**
 * The header of every signed-in screen (Story 1.6): the screen title as the only `<h1>`, and ← Back on a screen
 * below a tab. The title comes from the route `title`, so a new screen gets its header by setting `title` on its
 * route. Back goes one level up in the route tree, not back in the browser history: it stays in the app when the
 * screen was opened from a saved link or after sign-in.
 */
@Component({
  selector: 'app-screen-header',
  imports: [Icon, RouterLink],
  template: `
    <header class="header" [class.inner]="state().backUrl !== null">
      <div class="bar">
        @if (state().backUrl; as backUrl) {
          <a class="back" [routerLink]="backUrl" aria-label="Back">
            <app-icon name="chevron-left" />
          </a>
        }
        <h1 class="title">{{ state().title }}</h1>
      </div>
    </header>
  `,
  styleUrl: './screen-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreenHeader {
  private readonly router = inject(Router);
  private readonly titleStrategy = inject(TitleStrategy);

  protected readonly state = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.read()),
    ),
    { initialValue: this.read() },
  );

  private read(): HeaderState {
    const snapshot = this.router.routerState.snapshot;
    return {
      title: this.titleStrategy.buildTitle(snapshot) ?? '',
      backUrl: backUrlOf(snapshot.root),
    };
  }
}

/**
 * The URL one level up from the deepest route, when it is below a tab: the URL segments of the routes from the root
 * down, without those of the last route that has any. A route is the tab when its own config has `data.tab`
 * (`snapshot.data` would not do: an empty-path child inherits its parent's data).
 */
function backUrlOf(root: ActivatedRouteSnapshot): readonly string[] | null {
  const chain: ActivatedRouteSnapshot[] = [];
  for (let route: ActivatedRouteSnapshot | null = root; route; route = route.firstChild) {
    chain.push(route);
  }

  const tabIndex = chain.findIndex((route) => route.routeConfig?.data?.['tab']);
  if (tabIndex === -1) {
    return null;
  }

  const paths = chain
    .map((route) => route.url.map((segment) => segment.path))
    .filter((segments) => segments.length > 0);
  const tabLevel = chain.slice(0, tabIndex + 1).filter((route) => route.url.length > 0).length;
  if (paths.length <= tabLevel) {
    return null;
  }

  return ['/', ...paths.slice(0, -1).flat()];
}
