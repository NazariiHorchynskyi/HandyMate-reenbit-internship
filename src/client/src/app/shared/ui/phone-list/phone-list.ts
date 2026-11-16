import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
  viewChildren,
} from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { FieldError } from '../field-error/field-error';

/**
 * Cuts a leading `+1` (the US country code) from a pasted phone number and the space after it:
 * `+1 (555) 234-5678` becomes `(555) 234-5678`. Anything else is returned as it is.
 */
export function cutCountryCode(pasted: string): string {
  const text = pasted.trim();
  return text.startsWith('+1') ? text.slice(2).trimStart() : pasted;
}

/**
 * Handles a `paste` event on a phone input: a pasted leading `+1` is cut. The text is put in at the cursor (over a
 * selection) by hand and an `input` event tells the form; any other paste is left to the browser.
 * For `(paste)` on every phone input, in and out of `<app-phone-list>`.
 */
export function cutPastedCountryCode(event: ClipboardEvent): void {
  const pasted = event.clipboardData?.getData('text') ?? '';
  const cut = cutCountryCode(pasted);
  if (cut === pasted) {
    return;
  }
  const target = event.target as HTMLInputElement;
  // A read-only or disabled input (the form is saving) takes no paste: nothing is rewritten.
  if (target.readOnly || target.disabled) {
    return;
  }
  event.preventDefault();
  const start = target.selectionStart ?? target.value.length;
  const end = target.selectionEnd ?? target.value.length;
  target.value = target.value.slice(0, start) + cut + target.value.slice(end);
  const caret = start + cut.length;
  target.setSelectionRange(caret, caret);
  target.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * The phone numbers of a form, one row each (Design Note 2.1-T3): a labelled `type="tel"` input with the phone
 * keypad, **Remove** on every row but the first, and **+ Add phone** while there are fewer than `max` rows.
 *
 * It knows nothing about the form's model: the parent gives the rows as `FieldTree<string>[]` and changes its own
 * model on `add` and `remove(index)`. The texts under each row come from the parent (`errors`), which decides when
 * they show. A pasted leading `+1` is cut. Focus goes to the new row after **+ Add phone** and to **+ Add phone**
 * after **Remove**.
 *
 * The ids are `{idPrefix}-1`, `{idPrefix}-2`, … for the inputs and `{idPrefix}-1-error`, … for the texts.
 */
@Component({
  selector: 'app-phone-list',
  imports: [FieldError, FormField],
  template: `
    @for (field of fields(); track $index) {
      <div class="field">
        <label class="label" [for]="inputId($index)">
          {{ labelOf($index) }}
          @if ($index === 0 && requiredFirst()) {
            <span aria-hidden="true">*</span>
          }
        </label>
        <div class="row">
          <input
            #phoneInput
            [id]="inputId($index)"
            class="input"
            type="tel"
            [formField]="field"
            [attr.autocomplete]="autocomplete()"
            inputmode="tel"
            placeholder="(555) 234-5678"
            [attr.aria-invalid]="errorsOf($index).length > 0 ? 'true' : null"
            [attr.aria-describedby]="errorsOf($index).length > 0 ? errorId($index) : null"
            (paste)="onPaste($event)"
          />
          @if ($index > 0) {
            <button
              class="text"
              type="button"
              [attr.aria-label]="'Remove ' + labelOf($index).toLowerCase()"
              [disabled]="disabled()"
              (click)="removeRow($index)"
            >
              Remove
            </button>
          }
        </div>
        @if (errorsOf($index).length > 0) {
          <app-field-error [errorId]="errorId($index)" [messages]="errorsOf($index)" />
        }
      </div>
    }
    @if (fields().length < max()) {
      <button
        #addButton
        class="text add-phone"
        type="button"
        [disabled]="disabled()"
        (click)="addRow()"
      >
        + Add phone
      </button>
    }
  `,
  styleUrl: './phone-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhoneList {
  /** The rows, in screen order. The parent adds and removes them in its model. */
  readonly fields = input.required<readonly FieldTree<string>[]>();
  /** The texts to show under each row (same order as `fields`); a missing entry is no text. */
  readonly errors = input<readonly (readonly string[])[]>([]);
  /** The most rows there can be: **+ Add phone** goes away at this number. */
  readonly max = input.required<number>();
  /** The first row is required: its label gets a `*` hidden from screen readers. */
  readonly requiredFirst = input(false);
  /** The label of each row, by position ("Phone", "Second phone"); the last one is used for more rows. */
  readonly labels = input<readonly string[]>(['Phone']);
  /** The start of the ids of the inputs and of their texts. */
  readonly idPrefix = input.required<string>();
  /** The browser's autofill hint. The default is the user's own number; a form of other people's numbers says `off`. */
  readonly autocomplete = input('tel-national');
  /** Disables **Remove** and **+ Add phone**, for a form that is saving. */
  readonly disabled = input(false);

  /** **+ Add phone** was tapped: the parent adds an empty row to its model. */
  readonly add = output<void>();
  /** **Remove** was tapped on the row with this index: the parent drops it from its model. */
  readonly remove = output<number>();

  private readonly injector = inject(Injector);
  private readonly inputs = viewChildren<ElementRef<HTMLInputElement>>('phoneInput');
  private readonly addButton = viewChild<ElementRef<HTMLButtonElement>>('addButton');

  protected inputId(index: number): string {
    return `${this.idPrefix()}-${index + 1}`;
  }

  protected errorId(index: number): string {
    return `${this.inputId(index)}-error`;
  }

  protected labelOf(index: number): string {
    const labels = this.labels();
    return labels[Math.min(index, labels.length - 1)] ?? 'Phone';
  }

  protected errorsOf(index: number): readonly string[] {
    return this.errors()[index] ?? [];
  }

  protected addRow(): void {
    this.add.emit();
    afterNextRender(() => this.inputs().at(-1)?.nativeElement.focus(), { injector: this.injector });
  }

  protected removeRow(index: number): void {
    this.remove.emit(index);
    afterNextRender(() => this.addButton()?.nativeElement.focus(), { injector: this.injector });
  }

  protected onPaste(event: ClipboardEvent): void {
    cutPastedCountryCode(event);
  }
}
