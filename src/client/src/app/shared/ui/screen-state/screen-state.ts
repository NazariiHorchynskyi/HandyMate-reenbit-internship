import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  Injector,
  Resource,
  TemplateRef,
  afterNextRender,
  computed,
  contentChild,
  effect,
  inject,
  input,
  isDevMode,
  output,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { map, of, startWith, switchMap, timer } from 'rxjs';
import { Banner } from '../banner/banner';
import { Icon, IconName } from '../icon/icon';
import { LoadError } from '../load-error/load-error';

/** What a screen (or a part of it) shows: its load is running, has nothing to show, failed, or has data. */
export type ScreenLoadState = 'loading' | 'empty' | 'error' | 'content';

/** How long a load runs before its skeleton appears (UX-DR37: nothing for the first 300 ms). */
export const SKELETON_DELAY_MS = 300;

/** The error message when the screen gives none (each screen's own text comes from EXPERIENCE.md). */
export const DEFAULT_ERROR_TEXT = "Couldn't load. Check your connection.";

/** Marks the `<ng-template>` with the skeleton of the content, built from `<app-skeleton>` blocks. */
@Directive({ selector: '[appScreenSkeleton]' })
export class ScreenSkeleton {
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

/** Marks the `<ng-template>` with the content. It is created only in the `content` state, when the data is there. */
@Directive({ selector: '[appScreenContent]' })
export class ScreenContent {
  readonly template = inject<TemplateRef<unknown>>(TemplateRef);
}

/**
 * The loading, empty, error and content states of a screen, the same on every screen (Story 1.6, UX-DR37).
 * Presentational: the page computes `state` from its own load (`screenStateOf` for a `Resource`) and reloads on
 * `retry`.
 *
 * - `loading`: nothing for `SKELETON_DELAY_MS` of continuous loading, then the skeleton template, hidden from screen
 *   readers; the host is `aria-busy` the whole time.
 * - `empty` (layouts/state_empty_360.png): centred, the `emptyIcon` in a grey circle (required: see the input), an
 *   optional `emptyTitle`, the `emptyText` sentence, and the page's one action, if it projects an element with
 *   `appEmptyAction`.
 * - `error` (layouts/state_error_360.png): a `danger` banner, the same as every other error banner: the alert icon,
 *   `errorText` (announced, `role="alert"`) and a **Try again** text button that emits `retry`, in one row when there
 *   is room (desktop) and under the text when there is not (phone); under it, centred, the optional `errorHint`. Try again first moves the focus to the host (`tabindex="-1"`, no ring), so it does not fall to
 *   `<body>` when the button goes with the error.
 *   With `errorLook="centered"` the error is the centred `LoadError` instead (3.7-T2). When the error replaces what had
 *   the focus (a reload of content on screen failed), the host takes the focus, so it does not fall to `<body>`; focus
 *   anywhere else (the header, the tab bar) is left where it is.
 * - `content`: the content template.
 *
 * ```html
 * <app-screen-state
 *   [state]="state()"
 *   emptyIcon="jobs"
 *   emptyTitle="No open jobs yet"
 *   emptyText="Start with an estimate. Its job shows up here as soon as you create it."
 *   errorText="Couldn't load your jobs. Check your connection."
 *   errorHint="Your jobs will show here once they load."
 *   (retry)="jobs.reload()"
 * >
 *   <ng-template appScreenSkeleton><app-skeleton class="row" /></ng-template>
 *   <ng-template appScreenContent>…</ng-template>
 *   <button appEmptyAction type="button">Add customer</button>
 * </app-screen-state>
 * ```
 */
@Component({
  selector: 'app-screen-state',
  imports: [Banner, Icon, LoadError, NgTemplateOutlet],
  template: `
    @switch (state()) {
      @case ('loading') {
        @if (skeletonShown()) {
          <div class="skeleton" aria-hidden="true">
            <ng-container [ngTemplateOutlet]="skeleton()?.template ?? null" />
          </div>
        }
      }
      @case ('empty') {
        <div class="empty">
          @if (shownEmptyIcon(); as icon) {
            <span class="empty-icon"><app-icon [name]="icon" /></span>
          }
          @if (emptyTitle()) {
            <h2 class="empty-title">{{ emptyTitle() }}</h2>
          }
          @if (emptyText()) {
            <p class="empty-text">{{ emptyText() }}</p>
          }
          <ng-content select="[appEmptyAction]" />
        </div>
      }
      @case ('error') {
        @if (errorLook() === 'centered') {
          <app-load-error (retry)="tryAgain()" />
        } @else {
          <app-banner
            class="error"
            variant="danger"
            announce="alert"
            actionLabel="Try again"
            (action)="tryAgain()"
            >{{ errorText() }}</app-banner
          >
          @if (errorHint()) {
            <p class="error-hint">{{ errorHint() }}</p>
          }
        }
      }
      @case ('content') {
        <ng-container [ngTemplateOutlet]="content()?.template ?? null" />
      }
    }
  `,
  styleUrl: './screen-state.scss',
  host: { tabindex: '-1', '[attr.aria-busy]': "state() === 'loading' ? 'true' : null" },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreenState {
  readonly state = input.required<ScreenLoadState>();
  /**
   * The icon of the `empty` state, in a grey circle above the title. Required on every screen that can show `empty`
   * (DESIGN.md Empty state: the spacing of the state is drawn for it): in dev mode the `empty` state without it throws,
   * so a list that forgets it fails its spec. Production shows the state without an icon.
   */
  readonly emptyIcon = input<IconName>();
  /** The bold line of the `empty` state, such as "No open jobs yet"; none by default. */
  readonly emptyTitle = input('');
  /** The one sentence of the `empty` state; none when empty. */
  readonly emptyText = input('');
  /** The message in the `error` banner. */
  readonly errorText = input(DEFAULT_ERROR_TEXT);
  /** The centred line under the `error` banner, such as "Your jobs will show here once they load."; none by default. */
  readonly errorHint = input('');
  /**
   * How the `error` state looks: the `banner` (default, as every screen has it) or the `centered` message of
   * `LoadError` (layouts/jobs-list/jobs_error_360.png: "Couldn't load.", "Check your signal and try again." and an
   * outlined Try again). The `centered` look has its own words, so it ignores `errorText` and `errorHint`.
   */
  readonly errorLook = input<'banner' | 'centered'>('banner');
  /** Try again was tapped: the page loads again and sets `state` back to `loading`. */
  readonly retry = output();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  /** The `empty` state's icon, read only in that state; in dev mode a missing one throws (see `emptyIcon`). */
  protected readonly shownEmptyIcon = computed(() => {
    const icon = this.emptyIcon();
    if (icon === undefined && isDevMode()) {
      throw new Error(
        'ScreenState: the empty state needs an icon. Set emptyIcon on <app-screen-state> (DESIGN.md Empty state).',
      );
    }
    return icon;
  });

  protected readonly skeleton = contentChild(ScreenSkeleton);
  protected readonly content = contentChild(ScreenContent);

  /** `true` once the state has been `loading` for `SKELETON_DELAY_MS` without a break. */
  protected readonly skeletonShown = toSignal(
    toObservable(this.state).pipe(
      switchMap((state) =>
        state === 'loading'
          ? timer(SKELETON_DELAY_MS).pipe(
              map(() => true),
              startWith(false),
            )
          : of(false),
      ),
    ),
    { initialValue: false },
  );

  constructor() {
    // The error replaced the content (and its focused control): the focus stays in the screen, not on `<body>`.
    effect(() => {
      if (this.state() === 'error') {
        afterNextRender(() => this.keepFocus(), { injector: this.injector });
      }
    });
  }

  private keepFocus(): void {
    const active = this.document.activeElement;
    if (active === null || active === this.document.body || this.host.contains(active)) {
      this.host.focus();
    }
  }

  protected tryAgain(): void {
    this.host.focus();
    this.retry.emit();
  }
}

/**
 * The state of a screen that shows one `Resource`: `error` when it failed, `loading` while it has no value yet (idle,
 * loading, or reloading after an error), else `empty` or `content` by the page's `isEmpty` check. A reload of a
 * value already on screen keeps it (`content`).
 */
export function screenStateOf<T>(
  resource: Resource<T>,
  isEmpty: (value: T) => boolean = () => false,
): ScreenLoadState {
  switch (resource.status()) {
    case 'error':
      return 'error';
    case 'idle':
    case 'loading':
      return 'loading';
    case 'reloading':
      if (!resource.hasValue()) {
        return 'loading';
      }
      break;
  }
  return isEmpty(resource.value()) ? 'empty' : 'content';
}
