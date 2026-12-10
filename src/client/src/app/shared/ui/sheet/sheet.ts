import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../icon/icon';

/** What Tab can reach inside the sheet. */
const FOCUSABLE = [
  'a[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  '[tabindex]',
].join(',');

/** The desktop layout, from 1024 px: no handle and no swipe. Keep equal to `$desktop-min` in `styles/_breakpoints.scss`. */
const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

/** A swipe closes the sheet from this share of its height. */
const SWIPE_CLOSE_SHARE = 1 / 3;
/** A flick: at least this fast (px per ms) over the whole gesture, and at least `FLICK_MIN_PX` down. */
const FLICK_SPEED = 0.5;
const FLICK_MIN_PX = 24;

let nextId = 1;

/**
 * The CSS variable on `<html>` that holds how far the top of the open sheet's footer is from the bottom of the screen
 * (the bottom of the dialog when the footer is empty), so the toast can sit above the footer's buttons.
 */
const SHEET_CLEARANCE = '--sheet-clearance';

/** The open sheets, the topmost last: only the topmost one writes `--sheet-clearance`. */
const openSheets: Sheet[] = [];

/** What asked the sheet to close: Esc, ✕, the scrim or a swipe down. */
export type SheetCloseReason = 'escape' | 'close' | 'scrim' | 'swipe';

/**
 * The bottom sheet (Design Note 2.1-T3, drawn in 2.1-T1): a labelled `role="dialog"` over a scrim. Up to 90% of the
 * screen high on a phone, a centred 560 px dialog from 1024 px. A title with ✕, a scrolling body (the content) and a
 * footer that stays in view (content marked `appSheetFooter`). It knows nothing about what it holds.
 *
 * - **Focus** goes in when it opens (to the content marked `data-sheet-initial-focus`, else the first control of
 *   the body, else the dialog), wraps at both ends with Tab, cannot leave it, and returns to the element that had it
 *   before the sheet opened when the sheet is destroyed.
 * - **Esc**, **✕** and the **scrim** only emit `closeRequested` with what asked (`SheetCloseReason`): the parent
 *   closes it, or asks first. With `dirty` the scrim does nothing, so a tap beside the sheet never loses what was typed.
 * - The page behind does not scroll while the sheet is open. With an on-screen keyboard the sheet follows the visual
 *   viewport, so the footer stays above the keyboard.
 * - While it is open the topmost sheet publishes the distance from the bottom of the screen to the top of its footer
 *   in `--sheet-clearance` on `<html>`, so the toast sits above the footer's buttons; the variable goes with the last
 *   sheet.
 * - **`compact`** (Design Note 2.4-T4c, for the item menu; off by default): as high as its content, a grab handle on
 *   top and a centred title. A touch or pen swipe down from the handle or the title bar (never from a button or the
 *   body) drags the sheet with the finger; past a third of its height, or as a fast flick, it emits `closeRequested`,
 *   else it slides back. From 1024 px there is no handle and no swipe. The scrim, Esc and ✕ stay.
 */
@Component({
  selector: 'app-sheet',
  imports: [Icon],
  template: `
    <div class="scrim" aria-hidden="true" (click)="onScrim()"></div>
    <div
      #dialog
      class="dialog"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      [attr.aria-labelledby]="titleId"
      [style.transform]="offset() > 0 ? 'translateY(' + offset() + 'px)' : null"
      [class.dragging]="dragging()"
    >
      <div class="top" (pointerdown)="onGrab($event)">
        @if (compact()) {
          <span class="handle" aria-hidden="true"></span>
        }
        <div class="header">
          <h2 class="title" [id]="titleId">{{ heading() }}</h2>
          <button
            class="close"
            type="button"
            aria-label="Close"
            (click)="closeRequested.emit('close')"
          >
            <app-icon name="close" />
          </button>
        </div>
      </div>
      <div class="body"><ng-content /></div>
      <div class="footer"><ng-content select="[appSheetFooter]" /></div>
    </div>
  `,
  styleUrl: './sheet.scss',
  host: {
    '[class.compact]': 'compact()',
    '[class.title-at-start]': 'compact() && titleAtStart()',
    '(keydown)': 'onKeydown($event)',
    '(document:focusin)': 'onFocusIn($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sheet {
  /** The title: it labels the dialog. */
  readonly heading = input.required<string>();
  /** Something is typed that is not saved: the scrim does nothing. */
  readonly dirty = input(false);
  /** The item menu's look and swipe (see above); off, the sheet is the 90% high one with no gesture. */
  readonly compact = input(false);
  /**
   * With `compact`: the title on the left, not centred (Design Note 4.8-T2, "What would you like changed?"). Off by
   * default, so the item menu keeps its centred title.
   */
  readonly titleAtStart = input(false);

  /** Esc, ✕, a swipe or (without `dirty`) the scrim: the parent decides whether to close. */
  readonly closeRequested = output<SheetCloseReason>();

  protected readonly titleId = `app-sheet-title-${nextId++}`;
  /** How far the finger has dragged the sheet down, in px. */
  protected readonly offset = signal(0);
  protected readonly dragging = signal(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private readonly opener = document.activeElement;
  /** The dialog is drawn: only then can the sheet measure its footer. */
  private rendered = false;
  /** Ends a swipe in progress (removes its listeners). */
  private endSwipe: (() => void) | null = null;

  constructor() {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    openSheets.push(this);
    let observer: ResizeObserver | undefined;

    const viewport = window.visualViewport;
    const follow = () => {
      if (viewport) {
        this.host.style.setProperty('--sheet-top', `${viewport.offsetTop}px`);
        this.host.style.setProperty('--sheet-height', `${viewport.height}px`);
      }
      this.publishClearance();
    };
    follow();
    viewport?.addEventListener('resize', follow);
    viewport?.addEventListener('scroll', follow);

    afterNextRender(() => {
      this.rendered = true;
      this.focusInitial();
      this.publishClearance();
      if (typeof ResizeObserver !== 'undefined') {
        // The dialog moves (a compact sheet's height, the keyboard) and the footer grows (a limit text) on its own.
        const dialog = this.dialog().nativeElement;
        observer = new ResizeObserver(() => this.publishClearance());
        observer.observe(dialog);
        const footer = dialog.querySelector('.footer');
        if (footer) {
          observer.observe(footer);
        }
      }
    });

    inject(DestroyRef).onDestroy(() => {
      observer?.disconnect();
      openSheets.splice(openSheets.indexOf(this), 1);
      const below = openSheets.at(-1);
      if (below) {
        below.publishClearance();
      } else {
        document.documentElement.style.removeProperty(SHEET_CLEARANCE);
      }
      this.endSwipe?.();
      viewport?.removeEventListener('resize', follow);
      viewport?.removeEventListener('scroll', follow);
      document.body.style.overflow = previousOverflow;
      const opener = this.opener;
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
        opener.focus();
      }
    });
  }

  /** A touch or pen goes down on the handle or the title bar of a compact sheet: the swipe starts. */
  protected onGrab(event: PointerEvent): void {
    const target = event.target;
    if (
      !this.compact() ||
      (event.pointerType !== 'touch' && event.pointerType !== 'pen') ||
      (target instanceof Element && target.closest('button')) ||
      window.matchMedia?.(DESKTOP_MEDIA_QUERY).matches
    ) {
      return;
    }

    // A swipe whose end never reached the document (lost pointer events) must not block the next one.
    this.endSwipe?.();

    const pointerId = event.pointerId;
    const startY = event.clientY;
    const startTime = Date.now();
    const dialog = this.dialog().nativeElement;

    const distanceOf = (e: PointerEvent) => Math.max(0, e.clientY - startY);
    const stop = () => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', cancel);
      this.endSwipe = null;
      this.dragging.set(false);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId === pointerId) {
        this.offset.set(distanceOf(e));
      }
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) {
        return;
      }
      const distance = distanceOf(e);
      const elapsed = Math.max(1, Date.now() - startTime);
      const flick = distance >= FLICK_MIN_PX && distance / elapsed >= FLICK_SPEED;
      stop();
      if ((distance > 0 && distance >= dialog.offsetHeight * SWIPE_CLOSE_SHARE) || flick) {
        this.closeRequested.emit('swipe');
        // The parent closes the sheet in its next render, so it never springs back first. A parent that does not
        // close it gets the slide back after that render.
        afterNextRender(() => this.offset.set(0), { injector: this.injector });
        return;
      }
      // Slides back.
      this.offset.set(0);
    };
    const cancel = (e: PointerEvent) => {
      if (e.pointerId === pointerId) {
        stop();
        this.offset.set(0);
      }
    };

    this.endSwipe = stop;
    this.dragging.set(true);
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', cancel);
  }

  protected onScrim(): void {
    if (!this.dirty()) {
      this.closeRequested.emit('scrim');
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeRequested.emit('escape');
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }

    const dialog = this.dialog().nativeElement;
    const items = this.focusable();
    if (items.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  /** Focus that lands outside the sheet (a click on the page behind, a script) is brought back in. */
  protected onFocusIn(event: FocusEvent): void {
    const target = event.target;
    if (target instanceof Node && !this.host.contains(target)) {
      this.focusInitial();
    }
  }

  /** The topmost sheet writes how far the top of its footer (else the dialog's bottom) is from the screen's bottom. */
  private publishClearance(): void {
    if (!this.rendered || openSheets.at(-1) !== this) {
      return;
    }
    const dialog = this.dialog().nativeElement;
    const footer = dialog.querySelector<HTMLElement>('.footer');
    const edge =
      footer && footer.offsetHeight > 0
        ? footer.getBoundingClientRect().top
        : dialog.getBoundingClientRect().bottom;
    const clearance = Math.max(0, Math.round(window.innerHeight - edge));
    document.documentElement.style.setProperty(SHEET_CLEARANCE, `${clearance}px`);
  }

  private focusInitial(): void {
    const dialog = this.dialog().nativeElement;
    const marked = dialog.querySelector<HTMLElement>('[data-sheet-initial-focus]');
    const body = dialog.querySelector<HTMLElement>('.body');
    const first = body ? this.focusable(body)[0] : undefined;
    (marked ?? first ?? dialog).focus();
  }

  /** The controls Tab can reach, in order: the title bar, the body, the footer. */
  private focusable(within: HTMLElement = this.dialog().nativeElement): HTMLElement[] {
    return [...within.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (element) =>
        !element.hasAttribute('disabled') &&
        !element.hasAttribute('hidden') &&
        element.getAttribute('tabindex') !== '-1' &&
        !element.closest('[inert]'),
    );
  }
}
