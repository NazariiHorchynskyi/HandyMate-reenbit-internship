import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import {
  ANSWER_SEND_ERROR_MESSAGE,
  REJECT_COMMENT_TOO_LONG_MESSAGE,
} from '../../../../api/error-messages';
import { FieldError } from '../../../ui/field-error/field-error';
import { Icon } from '../../../ui/icon/icon';
import { Sheet } from '../../../ui/sheet/sheet';
import { Spinner } from '../../../ui/spinner/spinner';
import { RejectSend, RejectSendResult } from './reject-send-result';

/**
 * The longest comment a rejection may have, after trimming (the server's `estimate.comment_too_long` and
 * `invoice.comment_too_long`).
 */
export const REJECT_COMMENT_MAX_LENGTH = 1000;

/**
 * The Reject sheet of a Customer's page (Design Notes 4.8-T2 and 5.10-T2, decision 1; layouts `reject_sheet`,
 * `reject_sheet_empty`, `reject_sheet_large_text`), shared by the Estimate and Invoice links: a compact sheet "What
 * would you like changed?" with ✕, the comment field, "Required · up to 1,000 characters" and **Send**. It owns the
 * sending cycle and knows neither document: the page passes its request as `send`.
 *
 * - **Send** is inactive while the trimmed comment is empty. Over 1,000 characters after trimming: "This is too long.
 *   Please shorten it." under the field, and nothing is sent. Typing takes the error (and "Couldn't send…") away.
 * - **Send** calls `send` with the trimmed comment, one call at a time (the spinner, `aria-busy`; a second tap does
 *   nothing). `done` → `finished`; `failed` (or a rejected promise) → "Couldn't send. Check your signal and try
 *   again." and **Try again** in place of **Send**; `invalid` → its message under the field.
 * - ✕, Esc and the scrim emit `closeRequested`, except while sending. The comment is the page's (`comment`, two-way),
 *   so it survives the sheet.
 *
 * The focus starts in the field; the shared `Sheet` gives it back to the button that opened it when it goes.
 */
@Component({
  selector: 'app-customer-reject-sheet',
  imports: [FieldError, FormField, Icon, Sheet, Spinner],
  template: `
    <app-sheet
      heading="What would you like changed?"
      [compact]="true"
      [titleAtStart]="true"
      (closeRequested)="close()"
    >
      <div class="field">
        <label class="visually-hidden" for="reject-comment">What would you like changed?</label>
        <textarea
          id="reject-comment"
          class="input comment"
          rows="4"
          data-sheet-initial-focus
          [formField]="commentForm"
          [attr.aria-invalid]="error() ? 'true' : null"
          [attr.aria-describedby]="error() ? hintId + ' ' + errorId : hintId"
          (input)="edited()"
        ></textarea>
        @if (error(); as message) {
          <app-field-error [errorId]="errorId" [messages]="[message]" />
        }
        <p class="hint" [id]="hintId">{{ hint }}</p>
      </div>
      <div appSheetFooter class="sheet-footer">
        @if (sendFailed()) {
          <p class="send-failed" role="alert">
            <app-icon name="alert" />
            <span>{{ sendFailedText }}</span>
          </p>
        }
        <button
          class="primary"
          type="button"
          [disabled]="!canSend()"
          [attr.aria-disabled]="sending() ? 'true' : null"
          [attr.aria-busy]="sending() ? 'true' : null"
          (click)="submit()"
        >
          @if (sending()) {
            <app-spinner />
          }
          {{ sendFailed() ? 'Try again' : 'Send' }}
        </button>
      </div>
    </app-sheet>
  `,
  styleUrl: './customer-reject-sheet.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CustomerRejectSheet {
  /** The page's request: it sends the trimmed comment and says what came of it. */
  readonly send = input.required<RejectSend>();
  /** The comment as typed: the page's, so closing and opening the sheet again keeps it. */
  readonly comment = model.required<string>();

  /** ✕, Esc or the scrim, never while sending: the page hides the sheet; nothing is sent. */
  readonly closeRequested = output<void>();
  /** `send` answered `done`: the page shows the outcome and hides the sheet. */
  readonly finished = output<void>();

  private readonly destroyRef = inject(DestroyRef);

  protected readonly commentForm = form(this.comment);

  /** A comment is on its way: no second one starts, and the sheet does not close. */
  private readonly sendingState = signal(false);
  protected readonly sending = this.sendingState.asReadonly();

  /** The last send found no signal: "Couldn't send…" and **Try again**. */
  private readonly sendFailedState = signal(false);
  protected readonly sendFailed = this.sendFailedState.asReadonly();

  /** The error under the field, if any. */
  private readonly errorState = signal<string | null>(null);
  protected readonly error = this.errorState.asReadonly();

  protected readonly sendFailedText = ANSWER_SEND_ERROR_MESSAGE;
  protected readonly errorId = 'reject-comment-error';
  protected readonly hintId = 'reject-comment-hint';
  protected readonly hint = `Required · up to ${REJECT_COMMENT_MAX_LENGTH.toLocaleString('en-US')} characters`;

  /** **Send** is inactive while the comment is empty or has only spaces. */
  protected readonly canSend = computed(() => this.comment().trim().length > 0);

  /** ✕, Esc or the scrim: ignored while sending. */
  protected close(): void {
    if (!this.sendingState()) {
      this.closeRequested.emit();
    }
  }

  /** Typing takes the error and "Couldn't send…" away: the button reads **Send**, and the next tap checks again. */
  protected edited(): void {
    this.errorState.set(null);
    this.sendFailedState.set(false);
  }

  /** **Send** (and **Try again**). */
  protected async submit(): Promise<void> {
    const comment = this.comment().trim();
    if (this.sendingState() || comment.length === 0) {
      return;
    }
    if (comment.length > REJECT_COMMENT_MAX_LENGTH) {
      this.errorState.set(REJECT_COMMENT_TOO_LONG_MESSAGE);
      return;
    }
    this.sendingState.set(true);
    this.sendFailedState.set(false);
    this.errorState.set(null);
    let result: RejectSendResult;
    try {
      result = await this.send()(comment);
    } catch {
      result = { kind: 'failed' };
    } finally {
      this.sendingState.set(false);
    }
    // The page may have hidden the sheet while showing the outcome.
    if (this.destroyRef.destroyed) {
      return;
    }
    switch (result.kind) {
      case 'done':
        this.finished.emit();
        break;
      case 'invalid':
        this.errorState.set(result.message);
        break;
      default:
        this.sendFailedState.set(true);
    }
  }
}
