import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  afterRenderEffect,
  inject,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import type { SheetCloseReason } from '../sheet/sheet';
import { Spinner } from '../spinner/spinner';

/**
 * The footer of a form in the bottom sheet (Design Note 2.4-T5c, taken from the Customer form of 2.1-T3): Cancel and
 * Save, and the "Discard changes?" confirm dialog (Design Note 2.4-T7) with **Keep editing** first and **Discard** in
 * the danger style. Put it in the sheet's footer slot inside the `<form>`:
 * `<app-form-footer appSheetFooter [dirty] [busy] [saving] (closed) />`, and pass the sheet's `closeRequested` to
 * `requestClose($event)`. Save is the form's submit button. The dialog is rendered here, so it sits inside the sheet
 * as `ConfirmDialog` needs.
 *
 * `requestClose()` takes Cancel here, the sheet's Esc, ✕ and scrim, and browser Back (the page calls it):
 * - busy (a request on its way): nothing;
 * - the dialog showing: as Keep editing. Only Back gets here: while the dialog shows, the dialog itself takes Esc and
 *   its scrim, and everything else is `inert`;
 * - changed: open the dialog, with the focus on Keep editing;
 * - else `closed`.
 *
 * Keep editing, and the dialog's Esc and scrim, close the dialog (`cancelled`). The focus then goes back to the field
 * Esc was pressed in, and to Cancel after anything else (Cancel and ✕ do not take the focus when tapped on every
 * phone, and Back gives none, so the field would get it back and open the keyboard). Discard closes the dialog first
 * and emits `closed` after that render, so the page is no longer `inert` when the sheet gives the focus back to its
 * opener. When a request starts (`busy`), the dialog goes away by itself and the focus goes to the sheet.
 */
@Component({
  selector: 'app-form-footer',
  imports: [ConfirmDialog, Spinner],
  template: `
    <div class="buttons">
      <button
        #cancelButton
        class="secondary"
        type="button"
        [disabled]="busy()"
        (click)="requestClose()"
      >
        Cancel
      </button>
      <button
        class="primary"
        type="submit"
        [class.inactive]="!canSave()"
        [disabled]="busy() || !canSave()"
        [attr.aria-busy]="saving() ? 'true' : null"
      >
        @if (saving()) {
          <app-spinner />
        }
        Save
      </button>
    </div>

    @if (confirming()) {
      <app-confirm-dialog
        heading="Discard changes?"
        text="Your changes will be lost."
        actionLabel="Discard"
        keepLabel="Keep editing"
        actionVariant="danger"
        (confirmed)="discard()"
        (cancelled)="keepEditing()"
      />
    }
  `,
  styleUrl: './form-footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormFooter {
  /** Something is typed that is not saved: closing asks first. */
  readonly dirty = input(false);
  /** A request is on its way: Cancel and Save are disabled and nothing closes. */
  readonly busy = input(false);
  /** The request on its way is a Save: a spinner and `aria-busy` on Save. */
  readonly saving = input(false);
  /** Save can be tapped; `false` makes it inactive (the new Estimate form with no Line items). On by default. */
  readonly canSave = input(true);

  /** The form is to close: nothing to lose, or Discard. */
  readonly closed = output<void>();

  /** The "Discard changes?" dialog shows. A request starting (busy) takes it away. */
  protected readonly confirming = linkedSignal({ source: this.busy, computation: () => false });

  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly cancelButton = viewChild.required<ElementRef<HTMLButtonElement>>('cancelButton');
  /** The dialog showed at the last render. */
  private dialogShown = false;

  constructor() {
    // However the dialog went (Keep editing, Esc, its scrim, Back, busy, `reset()`), the focus must not be left on
    // nothing: the dialog gives it back to its opener, which a request may have disabled.
    afterRenderEffect(() => {
      const shown = this.confirming();
      if (this.dialogShown && !shown) {
        this.catchFocus();
      }
      this.dialogShown = shown;
    });
  }

  /**
   * Cancel, the sheet's Esc, ✕ and scrim (`reason` from the sheet) and Back (no reason): close, or ask first when
   * something would be lost.
   */
  requestClose(reason?: SheetCloseReason): void {
    if (this.busy()) {
      return;
    }
    if (this.confirming()) {
      this.keepEditing();
    } else if (this.dirty()) {
      if (reason !== 'escape') {
        // The dialog gives the focus back to the element that had it: Cancel, unless Esc was pressed in a field.
        this.cancelButton().nativeElement.focus();
      }
      // The dialog puts the focus on Keep editing itself.
      this.confirming.set(true);
    } else {
      this.closed.emit();
    }
  }

  /**
   * Closes the dialog, for another action that takes over with no request on its way (a request closes it by
   * itself). The dialog gives the focus back to its opener (Cancel or the field), as Keep editing does.
   */
  reset(): void {
    this.confirming.set(false);
  }

  protected discard(): void {
    this.confirming.set(false);
    afterNextRender(() => this.closed.emit(), { injector: this.injector });
  }

  protected keepEditing(): void {
    this.confirming.set(false);
  }

  /** The focus is on nothing: Cancel takes it, or the sheet around the footer while Cancel is disabled. */
  private catchFocus(): void {
    const active = document.activeElement;
    if (active && active !== document.body) {
      return;
    }
    const cancel = this.cancelButton().nativeElement;
    if (!cancel.disabled) {
      cancel.focus();
    } else {
      this.host.closest<HTMLElement>('[role="dialog"]')?.focus();
    }
  }
}
