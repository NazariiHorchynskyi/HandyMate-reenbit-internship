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
import { DialogFocus, tabbables } from '../dialog-focus/dialog-focus';

let nextId = 1;

/**
 * The frame of the date and time dialogs (BUG-014, Design Note "Visit form on iPhone: our own Date and time fields",
 * decision D1; layouts `date_dialog` and `time_dialog_start`): a centred white panel over a scrim with a grey title
 * ("Select date", "Select time"), the picker projected under it, and the text buttons **Cancel** and **OK** at the
 * bottom right. A `role="dialog"` labelled by its title. The focus and the inert background come from `DialogFocus`,
 * shared with `ConfirmDialog`. It knows nothing about what is picked: the field keeps the choice, writes it on
 * `confirmed` and removes the dialog on either output.
 *
 * - **Focus** goes to the projected element marked `data-picker-focus` when it opens (the calendar's chosen day, the
 *   Hour wheel), else to the first thing Tab reaches. Tab wraps at both ends, through the shadow roots of a web
 *   component inside (Cally's calendar) too; focus that lands outside is brought back. When the dialog goes, the focus
 *   returns to `returnFocus` (the field's button: after a tap on an iPhone nothing had the focus before), else to
 *   the element that had it before the dialog opened. The dialog is the only one that gives the focus back.
 * - **Everything else is `inert`** while it is open (each sibling on the way up to `<body>`, and any element added
 *   beside them while it is open, such as a banner or a toast); only the elements it made inert are freed again.
 * - **Cancel**, **Esc** and the **scrim** emit `cancelled`; **OK** emits `confirmed`.
 * - It opens inside the open Visit `Sheet`: it stays in the sheet's element and stops its own Esc and Tab, so Esc
 *   never reaches the sheet and Tab never leaves the dialog.
 */
@Component({
  selector: 'app-picker-dialog',
  template: `
    <div class="scrim" aria-hidden="true" (click)="cancel()"></div>
    <div
      #dialog
      class="dialog"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      [attr.aria-labelledby]="titleId"
    >
      <h2 class="title" [id]="titleId">{{ heading() }}</h2>
      <ng-content />
      <div class="buttons">
        <button class="text-button" type="button" (click)="cancel()">Cancel</button>
        <button class="text-button" type="button" (click)="confirm()">OK</button>
      </div>
    </div>
  `,
  styleUrl: './picker-dialog.scss',
  host: { '(keydown)': 'onKeydown($event)', '(document:focusin)': 'onFocusIn($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PickerDialog {
  /** The grey title, such as "Select date": it labels the dialog. */
  readonly heading = input.required<string>();
  /** Where the focus goes when the dialog closes (the field's button); `null`: the element that had it before. */
  readonly returnFocus = input<HTMLElement | null>(null);

  /** OK was tapped: the field writes the choice. */
  readonly confirmed = output<void>();
  /** Cancel, Esc or the scrim: the field closes the dialog and keeps its value. */
  readonly cancelled = output<void>();

  protected readonly titleId = `app-picker-dialog-title-${nextId++}`;

  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  /** The inert background, the Tab wrap and the focus given back, as in `ConfirmDialog`. */
  private readonly dialogFocus = new DialogFocus(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
  );
  /** A second try at the opening focus, for a web component that draws itself after the dialog. */
  private focusRetry: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => {
      this.dialogFocus.open();
      this.focusStart();
      if (
        !this.dialogFocus.containsFocus() ||
        document.activeElement === this.dialog().nativeElement
      ) {
        this.focusRetry = setTimeout(() => this.focusStart());
      }
    });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.focusRetry);
      this.dialogFocus.close(this.returnFocus());
    });
  }

  protected confirm(): void {
    this.confirmed.emit();
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  /** Focus that lands outside the dialog (a script, a click that got through) is brought back. */
  protected onFocusIn(event: FocusEvent): void {
    if (this.dialogFocus.isOutside(event)) {
      this.focusStart();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.cancel();
    } else if (event.key === 'Tab') {
      this.dialogFocus.wrapTab(event, this.dialog().nativeElement);
    }
  }

  /** The element marked `data-picker-focus`, else the first thing Tab reaches, else the dialog itself. */
  private focusStart(): void {
    const dialog = this.dialog().nativeElement;
    const target =
      dialog.querySelector<HTMLElement>('[data-picker-focus]') ?? tabbables(dialog)[0] ?? dialog;
    target.focus();
    if (!this.dialogFocus.containsFocus()) {
      dialog.focus();
    }
  }
}
