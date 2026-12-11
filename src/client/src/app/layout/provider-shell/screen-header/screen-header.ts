import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PendingTasks,
  afterRenderEffect,
  computed,
  inject,
  viewChild,
} from '@angular/core';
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
 * When the whole worded back doesn't fit beside the centred title, the bar is `wrapped`: the back on a row of its own
 * and the title centred under it, the same look as a `stacked` back (BUG-018).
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
        #bar
        class="bar"
        [class.centred]="override.back() !== null"
        [class.stacked]="override.back()?.stacked === true"
      >
        @if (override.back(); as worded) {
          <button
            #wordedBack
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
        <h1 #heading class="title">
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

  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly wordedBack = viewChild<ElementRef<HTMLElement>>('wordedBack');

  constructor() {
    // After a render that changes the back, the title or the right side, before the paint: one row or two. All the
    // reads first, then the one write, so the header forces no layout between other components' writes.
    afterRenderEffect({
      earlyRead: () => {
        this.override.back();
        this.override.action();
        this.override.menu();
        this.override.bell();
        this.titleWords();
        // A new object every time, so the write below always runs: the observer may have set the class in between.
        return { wrap: this.mustWrap() };
      },
      write: (measured) => {
        this.bar().nativeElement.classList.toggle('wrapped', measured().wrap);
      },
    });

    // Again when the width or the text size changes. In the next frame, so the change of rows it may cause doesn't
    // reach the observer in the same frame (the browser's "ResizeObserver loop" error).
    afterRenderEffect((onCleanup) => {
      const back = this.wordedBack()?.nativeElement;
      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      let frame = 0;
      const observer = new ResizeObserver(() => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => this.fit());
      });
      observer.observe(this.bar().nativeElement);
      observer.observe(this.heading().nativeElement);
      if (back) {
        observer.observe(back);
      }
      onCleanup(() => {
        cancelAnimationFrame(frame);
        observer.disconnect();
      });
    });
  }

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

  /**
   * Marks the bar `wrapped` when a worded back doesn't fit whole beside the centred title. The class is set on the
   * element, not through a binding, so after a resize it is in place in the same frame as the measurement; no other
   * binding on `.bar` may replace its whole `class` (a `[class]` binding would drop it).
   */
  private fit(): void {
    this.bar().nativeElement.classList.toggle('wrapped', this.mustWrap());
  }

  /**
   * Whether the bar needs two rows that `stacked` doesn't already give: a worded back that doesn't fit whole beside
   * the centred title. The widths are the natural ones, the same on one row or two, so the header never goes back and
   * forth.
   */
  private mustWrap(): boolean {
    const back = this.wordedBack()?.nativeElement;
    if (!back || this.override.back()?.stacked) {
      return false;
    }
    return !fitsOneRow(this.bar().nativeElement, back, this.heading().nativeElement);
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

/**
 * Whether the bar has room for the whole worded back, the title on one line and the right side, with the two sides as
 * wide as each other (the centred row): `2 × max(back, right side) + title ≤ the bar's width − its padding − 2 column
 * gaps − 2 px`. The back's width is its box plus the part of its word the ellipsis hides, so it is the same whether it
 * is cut or not. An empty title counts as 0 px. A bar with no width (not laid out yet) fits; a title over more than
 * one line doesn't.
 */
function fitsOneRow(bar: HTMLElement, back: HTMLElement, heading: HTMLElement): boolean {
  if (bar.clientWidth === 0) {
    return true;
  }
  const style = getComputedStyle(bar);
  const free =
    bar.clientWidth - pixels(style.paddingLeft) - pixels(style.paddingRight) - 2 * oneRowGap(style);
  const word = back.querySelector('span');
  const backWidth = back.offsetWidth + (word ? word.scrollWidth - word.clientWidth : 0);
  const rightWidth = bar.querySelector<HTMLElement>('.bell, .menu, .action')?.offsetWidth ?? 0;
  const words = [...heading.querySelectorAll<HTMLElement>('.word')];
  const first = words.at(0);
  const last = words.at(-1);
  if (first && words.some((each) => each.offsetTop !== first.offsetTop)) {
    return false;
  }
  const titleWidth = first && last ? last.offsetLeft + last.offsetWidth - first.offsetLeft : 0;
  // Two pixels spare: the widths are rounded to whole pixels and the side counts twice, and a word cut by a fraction
  // of a pixel still shows "…".
  return 2 * Math.max(backWidth, rightWidth) + titleWidth <= free - 2;
}

function pixels(value: string): number {
  return Number.parseFloat(value) || 0;
}

/** The one-row gap when `--bar-column-gap` can't be read: `--spacing-2`, 0.5rem. */
const ONE_ROW_GAP_REM = 0.5;

/**
 * The column gap of the one-row bar (`--bar-column-gap`, which the styles set on `.bar` in both states), in px at the
 * current text size. Never the bar's own `column-gap`: the two-row bar has none, so measuring it there would make one
 * row look 16 px roomier than it is, and a back and title in that window would switch rows on every frame. A value in
 * another unit than rem or px, or none, falls back to 0.5rem.
 */
function oneRowGap(style: CSSStyleDeclaration): number {
  const value = style.getPropertyValue('--bar-column-gap').trim();
  if (value.endsWith('px')) {
    return pixels(value);
  }
  const rootFont = pixels(getComputedStyle(document.documentElement).fontSize);
  return (value.endsWith('rem') ? pixels(value) : ONE_ROW_GAP_REM) * rootFont;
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
