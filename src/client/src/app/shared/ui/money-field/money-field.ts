import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';

/**
 * The Unit price field (Story 2.4 §3.1; Design Note 2.4-T3a): a "$" before a text input with the decimal keypad, as a
 * Signal Forms custom control: `<app-money-field [formField]="form.price" inputId="…" />`. The form value is the amount
 * as a number, or `null` when the field is empty; the shown text has thousands separators and gets 2 decimal places
 * when the Provider leaves the field.
 *
 * Like `PasswordField`, it owns the `<input>`: the page gives the input's `id` for its `<label for>`, the ids of
 * its helper text and of its `app-field-error` list, and whether the errors are shown.
 *
 * Numbers are always shown in US format ("1,234.50"), whatever the app's or the device's locale.
 *
 * Stub for 2.4-T3a: inputs and outputs, and a bare `<input>` so each test fails on its own check. 2.4-T3b builds the
 * field.
 */
@Component({
  selector: 'app-money-field',
  template: `<input [id]="inputId()" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MoneyField implements FormValueControl<number | null> {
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

  focus(options?: FocusOptions): void {
    void options;
  }
}
