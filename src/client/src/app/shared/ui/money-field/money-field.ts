import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  linkedSignal,
  model,
  output,
  viewChild,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import {
  MONEY_SEPARATOR,
  caretAfter,
  countBefore,
  dropLeadingZeros,
  formatMoney,
  groupThousands,
  insertedText,
  isDecimalComma,
  isInsertable,
  isMoneyText,
  parseMoney,
  stripSeparators,
} from './money-text-rules';

/**
 * The Unit price field (Story 2.4 §3.1; Design Notes 2.4-T3a and 2.4-T3b): a "$" inside a text input with the decimal
 * keypad, as a Signal Forms custom control: `<app-money-field [formField]="form.price" inputId="…" />`. The form value
 * is the amount as a number, or `null` when the field is empty; the shown text has thousands separators and gets 2
 * decimal places when the Provider leaves the field. Numbers are always shown in US format ("1,234.50"), whatever the
 * app's or the device's locale.
 *
 * Every change (a key, a paste, a drop, an autocorrection, a deletion) arrives as one `input` event. A change that
 * breaks a rule is put back with the caret where it was, so no error is ever shown for it.
 *
 * Like `PasswordField`, it owns the `<input>`: the page gives the input's `id` for its `<label for>`, the ids of
 * its helper text and of its `app-field-error` list, and whether the errors are shown.
 */
@Component({
  selector: 'app-money-field',
  template: `
    <div class="money">
      <span class="prefix" aria-hidden="true">$</span>
      <input
        #input
        class="input"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        [id]="inputId()"
        [value]="text()"
        [readOnly]="readonly()"
        [disabled]="disabled()"
        [attr.aria-invalid]="errorShown() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        (beforeinput)="remember()"
        (input)="change($event)"
        (blur)="leave()"
      />
    </div>
  `,
  styleUrl: './money-field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoneyField implements FormValueControl<number | null> {
  private readonly inputElement = viewChild.required<ElementRef<HTMLInputElement>>('input');

  /** The amount, or `null` when the field is empty. */
  readonly value = model<number | null>(null);
  readonly readonly = input(false);
  readonly disabled = input(false);
  /** Kept in sync by the form; the field shows nothing for it. */
  readonly touched = input(false);
  /** The Provider left the field. */
  readonly touch = output<void>();

  /** The `id` of the `<input>`, for the page's `<label for>`. */
  readonly inputId = input.required<string>();
  /** The id of the page's helper text under the field, listed in `aria-describedby`. */
  readonly hintId = input<string>();
  /** The id of the page's error list under the field. */
  readonly errorId = input<string>();
  /** True while the page shows errors under the field: the input points to them and is marked invalid. */
  readonly errorShown = input(false);

  /**
   * The text in the input. It follows the form value (a loaded or reset price is shown as "1,234.50"), but keeps what
   * the Provider typed while it still stands for that value, so "12.0" and "80." are not rewritten as they are typed.
   */
  protected readonly text = linkedSignal<number | null, string>({
    source: this.value,
    computation: (value, previous) => {
      if (previous !== undefined && parseMoney(stripSeparators(previous.value)) === value) {
        return previous.value;
      }
      return value === null ? '' : formatMoney(value);
    },
  });

  protected readonly describedBy = computed(() => {
    const ids = [this.hintId(), this.errorShown() ? this.errorId() : undefined].filter(
      (id): id is string => id !== undefined && id !== '',
    );
    return ids.length > 0 ? ids.join(' ') : null;
  });

  focus(options?: FocusOptions): void {
    this.inputElement().nativeElement.focus(options);
  }

  /**
   * The selection and text just before a change, from `beforeinput` (not cancelled). The `input` event only shows the
   * result, so this is how the field knows where the caret was, what was selected and exactly what went in.
   */
  private before: { text: string; start: number; end: number } | undefined;

  protected remember(): void {
    const element = this.inputElement().nativeElement;
    const end = element.selectionEnd ?? element.value.length;
    this.before = { text: element.value, start: element.selectionStart ?? end, end };
  }

  protected change(event: Event): void {
    const element = this.inputElement().nativeElement;
    const previous = this.text();
    const typed = element.value;
    const inputType = (event as InputEvent).inputType ?? '';
    // Without a matching `beforeinput` (some autofill), the caret before the change is worked out from the lengths.
    const before =
      this.before?.text === previous ? this.before : estimateBefore(previous, typed, element);
    this.before = undefined;
    // The end of any selection the browser left: a drop selects the dropped text, and the caret goes after it.
    let caret = element.selectionEnd ?? typed.length;
    let next = typed;

    // Backspace or Delete with no selection that removed only a separator: remove the digit before it (Backspace) or
    // after it (Delete).
    if (
      before.start === before.end &&
      previous[caret] === MONEY_SEPARATOR &&
      next === previous.slice(0, caret) + previous.slice(caret + 1)
    ) {
      if (inputType === 'deleteContentBackward' && caret > 0) {
        next = next.slice(0, caret - 1) + next.slice(caret);
        caret -= 1;
      } else if (inputType === 'deleteContentForward') {
        next = next.slice(0, caret) + next.slice(caret + 1);
      }
    }

    let inserted = inputType.startsWith('delete') ? '' : insertedBetween(previous, typed, before);
    // A phone whose region uses a decimal comma has only "," on the decimal keypad: take a typed comma as the decimal
    // point. Only the comma that went in at the caret becomes ".", never the field's own separators. The length does
    // not change, so the caret stays where it was.
    const kept = [previous.slice(0, before.start), previous.slice(before.end)];
    if (isDecimalComma(inserted) && typed === kept.join(',')) {
      next = kept.join('.');
      inserted = '.';
    }
    const plain = stripSeparators(next);
    if (!isInsertable(inserted) || !isMoneyText(plain)) {
      // Refused: the previous text, with the caret or selection where it was.
      element.value = previous;
      element.setSelectionRange(before.start, before.end);
      return;
    }

    const { text: trimmed, dropped } = dropLeadingZeros(plain);
    const shown = groupThousands(trimmed);
    const position = caretAfter(shown, Math.max(0, countBefore(next, caret) - dropped));
    element.value = shown;
    element.setSelectionRange(position, position);
    // The text first, so the value change finds it and keeps it (see `text`).
    this.text.set(shown);
    this.value.set(parseMoney(trimmed));
  }

  protected leave(): void {
    const plain = stripSeparators(this.text());
    if (plain === '.') {
      // A lone point stands for no amount: the field is emptied, and the value stays null.
      this.text.set('');
    } else if (plain !== '') {
      const amount = parseMoney(plain) ?? 0;
      this.text.set(formatMoney(amount));
      this.value.set(amount);
    }
    this.touch.emit();
  }
}

/**
 * The selection before a change when no `beforeinput` came: a collapsed caret, worked out from how much the text grew
 * or shrank. Right for a key, a paste or a deletion with no selection.
 */
function estimateBefore(
  previous: string,
  typed: string,
  element: HTMLInputElement,
): { start: number; end: number } {
  const caret = element.selectionStart ?? typed.length;
  const position = Math.min(previous.length, Math.max(0, caret - (typed.length - previous.length)));
  return { start: position, end: position };
}

/**
 * What a change put in, from the selection it replaced: the part of the new text between the text kept before the
 * selection and the text kept after it. So a comma that the Provider pastes is seen even where the field already
 * shows one. Without a known selection, the common start and end of the two texts are cut off instead.
 */
function insertedBetween(
  previous: string,
  typed: string,
  before: { start: number; end: number },
): string {
  const keptAfter = previous.length - before.end;
  const end = typed.length - keptAfter;
  if (
    end >= before.start &&
    typed.startsWith(previous.slice(0, before.start)) &&
    typed.endsWith(previous.slice(before.end))
  ) {
    return typed.slice(before.start, end);
  }
  return insertedText(previous, typed);
}
