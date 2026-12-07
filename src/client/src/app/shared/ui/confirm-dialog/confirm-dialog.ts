import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterEveryRender,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../icon/icon';
import { Spinner } from '../spinner/spinner';

let nextId = 1;

/**
 * The confirm dialog (DESIGN.md "Confirm dialog", Design Note 2.3-T3): a centred panel over a scrim with a title, one
 * sentence, the action on top and **Keep it** under it (with `actionVariant="danger"` the other way round, Keep first,
 * and the label can change with `keepLabel`). A labelled and described `role="alertdialog"`, built like
 * `Sheet` rather than with the native `<dialog>`. It knows nothing about what it confirms: the parent removes it.
 *
 * - **Focus** goes to **Keep it** when it opens (the safe choice), wraps at both ends with Tab, is brought back when it
 *   lands outside, and returns to the element that had it before the dialog opened when the dialog is destroyed.
 *   That element is read at the dialog's first render, so a dialog that replaces another in the same render (the
 *   other one gives the focus back as it goes) returns to an element that is still there.
 * - **Everything else is `inert`** while it is open (each sibling on the way up to `<body>`), so a screen reader's
 *   cursor or a tap cannot reach the fields behind it; only the elements it made inert are freed again.
 * - **Keep it**, **Esc** and the **scrim** emit `cancelled`; the action emits `confirmed`.
 * - It can open inside an open `Sheet`: it stays in the sheet's element (so the sheet's focus guard leaves it alone)
 *   and stops its own Esc and Tab, so Esc never reaches the sheet and Tab never leaves the dialog.
 * - `busy`: a spinner on the action, `aria-busy`, and nothing can be tapped or closed. The buttons stay focusable
 *   (`aria-disabled`), so the focus never falls out of the dialog.
 * - **Content slot** (Design Note 4.8-T2): anything projected sits between the sentence and the buttons (the Approve
 *   dialog's number and bold Total). Optional: with nothing projected it is empty and takes no room, so other dialogs
 *   are as before.
 * - `closable` ("Set up tax rate", Design Note 4.3-T2 build, decision 3): one main button and ✕ "Close" on the title's
 *   row in place of the keep button; the focus goes to the main button (it takes Keep it's place above), and ✕ emits
 *   `cancelled` as Esc and the scrim do. Off by default, so other dialogs are as before.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [Icon, Spinner],
  template: `
    <div class="scrim" aria-hidden="true" (click)="cancel()"></div>
    <div
      #dialog
      class="dialog"
      role="alertdialog"
      aria-modal="true"
      tabindex="-1"
      [attr.aria-labelledby]="titleId"
      [attr.aria-describedby]="describedBy()"
    >
      @if (closable()) {
        <div class="title-row">
          <h2 class="title" [id]="titleId">{{ heading() }}</h2>
          <button
            class="close"
            type="button"
            aria-label="Close"
            [attr.aria-disabled]="busy() ? 'true' : null"
            (click)="cancel()"
          >
            <app-icon name="close" />
          </button>
        </div>
      } @else {
        <h2 class="title" [id]="titleId">{{ heading() }}</h2>
      }
      @if (text(); as sentence) {
        <p class="text" [id]="textId">{{ sentence }}</p>
      }
      <div #content class="content" [id]="contentId"><ng-content /></div>
      <div class="buttons">
        @for (kind of order(); track kind) {
          @if (kind === 'action') {
            <button
              #actionButton
              [class]="danger() ? 'danger' : 'primary'"
              type="button"
              [attr.aria-disabled]="busy() ? 'true' : null"
              [attr.aria-busy]="busy() ? 'true' : null"
              (click)="confirm()"
            >
              @if (busy()) {
                <app-spinner />
              }
              {{ actionLabel() }}
            </button>
          } @else {
            <button
              #keepButton
              [class]="danger() ? 'primary' : 'secondary'"
              type="button"
              [attr.aria-disabled]="busy() ? 'true' : null"
              (click)="cancel()"
            >
              {{ keepLabel() }}
            </button>
          }
        }
      </div>
    </div>
  `,
  styleUrl: './confirm-dialog.scss',
  host: { '(keydown)': 'onKeydown($event)', '(document:focusin)': 'onFocusIn($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  /** The question, such as "Archive Linda Carter?": it labels the dialog. */
  readonly heading = input.required<string>();
  /**
   * The one sentence that says what will happen: it describes the dialog. Optional (Design Note 3.6-T2, decision D1):
   * with none, or an empty one, the dialog has its title only and no description ("Delete this job?").
   */
  readonly text = input<string>();
  /** The verb on the action button, such as "Archive customer". */
  readonly actionLabel = input.required<string>();
  /** The words on the keep button; "Keep it" unless the parent says otherwise, such as "Keep item". */
  readonly keepLabel = input('Keep it');
  /**
   * `primary` (default): the action is the blue button on top and Keep it the white one under it. `danger`
   * (Delete item, Design Note 2.4-T6c): Keep is the filled blue button on top, in the DOM too, and the action is the
   * white button with the red border and text under it.
   */
  readonly actionVariant = input<'primary' | 'danger'>('primary');
  /** The action is on its way: a spinner, and nothing can be tapped or closed. */
  readonly busy = input(false);
  /**
   * One main button and ✕ "Close" in place of the keep button, with the focus on the main button ("Set up tax rate",
   * Design Note 4.3-T2 build, decision 3).
   */
  readonly closable = input(false);

  /** The action was tapped. */
  readonly confirmed = output<void>();
  /** Keep it, Esc or the scrim: the parent closes the dialog. */
  readonly cancelled = output<void>();

  protected readonly danger = computed(() => this.actionVariant() === 'danger');
  /** The buttons top to bottom, in the DOM and on screen: the safe choice comes first for a danger action. */
  protected readonly order = computed<('action' | 'keep')[]>(() => {
    if (this.closable()) {
      return ['action'];
    }
    return this.danger() ? ['keep', 'action'] : ['action', 'keep'];
  });

  protected readonly titleId = `app-confirm-dialog-title-${nextId}`;
  protected readonly textId = `app-confirm-dialog-text-${nextId++}`;
  protected readonly contentId = `app-confirm-dialog-content-${nextId - 1}`;

  /** Something is projected into the content slot (read after every render, so content that comes later counts too). */
  private readonly hasContent = signal(false);
  /** The sentence and the projected content describe the dialog; with neither there is no description. */
  protected readonly describedBy = computed(() => {
    const ids = [this.text() ? this.textId : null, this.hasContent() ? this.contentId : null];
    return ids.filter(Boolean).join(' ') || null;
  });

  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private readonly keepButton = viewChild<ElementRef<HTMLButtonElement>>('keepButton');
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  private readonly actionButton = viewChild<ElementRef<HTMLButtonElement>>('actionButton');
  /** The element that had the focus at the first render, before the dialog took it. */
  private opener: Element | null = null;
  /** The first render is done: until then there is no button to pull the focus back to. */
  private rendered = false;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** The elements this dialog made inert, and only those (one that was inert already stays so). */
  private readonly madeInert: HTMLElement[] = [];

  constructor() {
    // An element or some text in the slot; the empty anchor an `@if` leaves behind does not count.
    afterEveryRender(() => {
      const slot = this.content().nativeElement;
      this.hasContent.set(slot.childElementCount > 0 || (slot.textContent ?? '').trim() !== '');
    });

    afterNextRender(() => {
      this.opener = document.activeElement;
      this.rendered = true;
      this.makeOutsideInert();
      this.focusTarget().focus();
    });

    inject(DestroyRef).onDestroy(() => {
      for (const element of this.madeInert) {
        element.removeAttribute('inert');
      }
      const opener = this.opener;
      if (opener instanceof HTMLElement && opener !== document.body && opener.isConnected) {
        opener.focus();
      }
    });
  }

  protected confirm(): void {
    if (!this.busy()) {
      this.confirmed.emit();
    }
  }

  protected cancel(): void {
    if (!this.busy()) {
      this.cancelled.emit();
    }
  }

  /** Focus that lands outside the dialog (a script, a click that got through) is brought back to the focus target. */
  protected onFocusIn(event: FocusEvent): void {
    // A dialog that replaces another is created before the other goes and gives the focus back: not its business yet.
    if (!this.rendered) {
      return;
    }
    const target = event.target;
    if (target instanceof Node && !this.host.contains(target)) {
      this.focusTarget().focus();
    }
  }

  /**
   * Where the focus goes and is brought back to: Keep it, or the main button of a `closable` dialog; the dialog itself
   * if neither is there, so the focus never leaves it.
   */
  private focusTarget(): HTMLElement {
    const button = this.closable() ? this.actionButton() : this.keepButton();
    return button?.nativeElement ?? this.dialog().nativeElement;
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.cancel();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }

    event.stopPropagation();
    const dialog = this.dialog().nativeElement;
    const items = [...dialog.querySelectorAll<HTMLElement>('button')];
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !dialog.contains(active) || active === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  }

  private makeOutsideInert(): void {
    for (let node: HTMLElement = this.host; node.parentElement; node = node.parentElement) {
      if (node === document.body) {
        return;
      }
      for (const sibling of Array.from(node.parentElement.children)) {
        if (sibling !== node && sibling instanceof HTMLElement && !sibling.hasAttribute('inert')) {
          sibling.setAttribute('inert', '');
          this.madeInert.push(sibling);
        }
      }
    }
  }
}
