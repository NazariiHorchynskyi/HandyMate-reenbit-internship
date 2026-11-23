import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { Spinner } from '../spinner/spinner';

/**
 * The footer of a form in the bottom sheet (Design Note 2.4-T5c, taken from the Customer form of 2.1-T3): Cancel and
 * Save, or "Discard changes?" with **Discard** and **Keep editing**. Put it in the sheet's footer slot inside the
 * `<form>`: `<app-form-footer appSheetFooter [dirty] [busy] [saving] (closed) />`. Save is the form's submit button.
 *
 * The close rules, for Cancel here and for the sheet's Esc, ✕ and scrim through `requestClose()`:
 * - busy (a request on its way): nothing;
 * - the question showing: as Keep editing (Esc takes the Provider back to the form);
 * - changed: ask, with the focus on Keep editing;
 * - else `closed`.
 *
 * Keep editing puts the focus back on Cancel. Discard emits `closed`. When a request starts (`busy`), the question goes
 * away by itself.
 */
@Component({
  selector: 'app-form-footer',
  imports: [Spinner],
  template: `
    @if (confirming()) {
      <p class="discard" role="alert">Discard changes?</p>
      <div class="buttons">
        <button class="danger" type="button" (click)="discard()">Discard</button>
        <button #keepEditingButton class="primary" type="button" (click)="keepEditing()">
          Keep editing
        </button>
      </div>
    } @else {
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
          [disabled]="busy()"
          [attr.aria-busy]="saving() ? 'true' : null"
        >
          @if (saving()) {
            <app-spinner />
          }
          Save
        </button>
      </div>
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

  /** The form is to close: nothing to lose, or Discard. */
  readonly closed = output<void>();

  /** The footer asks "Discard changes?". A request starting (busy) takes the question away. */
  protected readonly confirming = linkedSignal({ source: this.busy, computation: () => false });

  private readonly injector = inject(Injector);
  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');
  private readonly keepEditingButton =
    viewChild<ElementRef<HTMLButtonElement>>('keepEditingButton');

  /** Cancel, and the sheet's Esc, ✕ and scrim: close, or ask first when something would be lost. */
  requestClose(): void {
    if (this.busy()) {
      return;
    }
    if (this.confirming()) {
      this.keepEditing();
    } else if (this.dirty()) {
      this.confirming.set(true);
      afterNextRender(() => this.keepEditingButton()?.nativeElement.focus(), {
        injector: this.injector,
      });
    } else {
      this.closed.emit();
    }
  }

  /**
   * Back to Cancel and Save without moving the focus, for another action that takes over with no request on its way (a
   * request clears the question by itself).
   */
  reset(): void {
    this.confirming.set(false);
  }

  protected discard(): void {
    this.closed.emit();
  }

  protected keepEditing(): void {
    this.confirming.set(false);
    afterNextRender(() => this.cancelButton()?.nativeElement.focus(), { injector: this.injector });
  }
}
