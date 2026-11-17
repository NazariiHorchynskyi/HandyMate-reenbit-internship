import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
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

let nextId = 1;

/**
 * The bottom sheet (Design Note 2.1-T3, drawn in 2.1-T1): a labelled `role="dialog"` over a scrim. Up to 90% of the
 * screen high on a phone, a centred 560 px dialog from 1024 px. A title with ✕, a scrolling body (the content) and a
 * footer that stays in view (content marked `appSheetFooter`). It knows nothing about what it holds.
 *
 * - **Focus** goes in when it opens (to the content marked `data-sheet-initial-focus`, else the first control of
 *   the body, else the dialog), wraps at both ends with Tab, cannot leave it, and returns to the element that had it
 *   before the sheet opened when the sheet is destroyed.
 * - **Esc**, **✕** and the **scrim** only emit `closeRequested`: the parent closes it, or asks first. With `dirty`
 *   the scrim does nothing, so a tap beside the sheet never loses what was typed.
 * - The page behind does not scroll while the sheet is open. With an on-screen keyboard the sheet follows the visual
 *   viewport, so the footer stays above the keyboard.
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
    >
      <div class="header">
        <h2 class="title" [id]="titleId">{{ heading() }}</h2>
        <button class="close" type="button" aria-label="Close" (click)="closeRequested.emit()">
          <app-icon name="close" />
        </button>
      </div>
      <div class="body"><ng-content /></div>
      <div class="footer"><ng-content select="[appSheetFooter]" /></div>
    </div>
  `,
  styleUrl: './sheet.scss',
  host: {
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

  /** Esc, ✕ or (without `dirty`) the scrim: the parent decides whether to close. */
  readonly closeRequested = output<void>();

  protected readonly titleId = `app-sheet-title-${nextId++}`;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private readonly opener = document.activeElement;

  constructor() {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const viewport = window.visualViewport;
    const follow = () => {
      if (viewport) {
        this.host.style.setProperty('--sheet-top', `${viewport.offsetTop}px`);
        this.host.style.setProperty('--sheet-height', `${viewport.height}px`);
      }
    };
    follow();
    viewport?.addEventListener('resize', follow);
    viewport?.addEventListener('scroll', follow);

    afterNextRender(() => this.focusInitial());

    inject(DestroyRef).onDestroy(() => {
      viewport?.removeEventListener('resize', follow);
      viewport?.removeEventListener('scroll', follow);
      document.body.style.overflow = previousOverflow;
      const opener = this.opener;
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
        opener.focus();
      }
    });
  }

  protected onScrim(): void {
    if (!this.dirty()) {
      this.closeRequested.emit();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closeRequested.emit();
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
