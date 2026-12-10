import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  model,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { formatTime } from '../../formatting/formatting';
import { Icon } from '../icon/icon';
import { PickerDialog } from '../picker-dialog/picker-dialog';
import {
  HOUR_ROWS,
  MINUTE_ROWS,
  PERIOD_ROWS,
  openingTime,
  timeParts,
  timeValue,
} from './time-wheel';
import { Wheel } from './wheel';

let nextId = 1;

/**
 * A time field (BUG-014, Design Note "Visit form on iPhone: our own Date and time fields", decisions B2, C2 and E1;
 * layouts `add_visit_fields`, `time_dialog_start`, `time_dialog_end`): a Signal Forms control
 * (`<app-time-field [formField]="form.start" … />`) whose value is `HH:mm`, or `''` while empty.
 *
 * - **The field** is a button with the input look: the 12-hour time ("6:13 PM", `formatTime`, on every phone and in any
 *   region) or the grey hint "Choose time", and the clock icon. Its accessible name is the page's label, "required"
 *   (`required`, from the form) and the text ("Start time required 6:13 PM"); the page says when the border is red
 *   (`showError`) and which error list describes it.
 * - **A tap** opens the time dialog: "Select time" and three wheels, Hour (1–12), Minute (00–59) and AM or PM, on the
 *   field's value; an empty field opens one hour after `after` (the Start time, for the End time), or on 8:00 AM.
 *   **OK** writes `HH:mm` (12 AM is `00`, 12 PM is `12`); **Cancel**, Esc, the scrim and `cancelPicker()` (Back)
 *   change nothing. The dialog gives the focus back to the field either way.
 * - **Read-only** (`readonly`, from the form while saving): the field is `aria-disabled` and opens nothing.
 */
@Component({
  selector: 'app-time-field',
  imports: [Icon, PickerDialog, Wheel],
  templateUrl: './time-field.html',
  styleUrl: './time-field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimeField implements FormValueControl<string> {
  /** `HH:mm` (or `HH:mm:ss` as loaded), or `''` while empty. */
  readonly value = model('');
  /** Set by the form (while saving): the field opens nothing. */
  readonly readonly = input(false);
  /** Set by the form (the field's `REQUIRED` rule): "required" is read with the label (the page's `*` is hidden). */
  readonly required = input(false);
  /** The time an empty field opens one hour after (the Start time, for the End time); `''` for none. */
  readonly after = input('');
  /** The `id` of the button, for the page's `<label for>`. */
  readonly inputId = input.required<string>();
  /** The `id` of the page's label: the field is named by it and its text. */
  readonly labelId = input.required<string>();
  /** The page shows errors under the field: the border is red and the field is `aria-invalid`. */
  readonly showError = input(false);
  /** The ids of what describes the field (the page's error list), or `null`. */
  readonly describedBy = input<string | null>(null);

  protected readonly hours = HOUR_ROWS;
  protected readonly minutes = MINUTE_ROWS;
  protected readonly periods = PERIOD_ROWS;
  /** One number for this field's ids, so they don't depend on the order of the fields. */
  private readonly uid = nextId++;
  protected readonly textId = `app-time-field-text-${this.uid}`;

  /** The time dialog is open. */
  protected readonly open = signal(false);
  /** The wheels' choice while the dialog is open: the indexes of the hour (0 is 1), minute and AM or PM. */
  protected readonly hour = signal(0);
  protected readonly minute = signal(0);
  protected readonly period = signal(0);

  /** "6:13 PM", or `null` for an empty (or invalid) value. */
  protected readonly shown = computed(() => {
    const value = this.value();
    return timeParts(value) === null ? null : formatTime(value);
  });
  protected readonly requiredId = `app-time-field-required-${this.uid}`;
  /** The page's label, "required" when it is, and the time: "Start time required 6:13 PM". */
  protected readonly labelledBy = computed(() =>
    [this.labelId(), this.required() ? this.requiredId : null, this.textId]
      .filter(Boolean)
      .join(' '),
  );

  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');
  private readonly wheels = viewChildren(Wheel);

  /** The page's Back: closes an open dialog as Cancel; `true` when there was one. */
  cancelPicker(): boolean {
    if (!this.open()) {
      return false;
    }
    this.close();
    return true;
  }

  /** Signal Forms focuses the field through this (the first field with an error). */
  focus(options?: FocusOptions): void {
    this.button().nativeElement.focus(options);
  }

  protected openPicker(): void {
    if (this.readonly() || this.open()) {
      return;
    }
    const parts = timeParts(openingTime(this.value(), this.after()))!;
    this.hour.set(parts.hour - 1);
    this.minute.set(parts.minute);
    this.period.set(PERIOD_ROWS.indexOf(parts.period));
    this.open.set(true);
  }

  protected confirm(): void {
    // A wheel still on its way takes its row now, before its scrollend: the row a tap or a key is scrolling to, else
    // the row on the band.
    for (const wheel of this.wheels()) {
      wheel.settle();
    }
    this.value.set(
      timeValue({
        hour: this.hour() + 1,
        minute: this.minute(),
        period: PERIOD_ROWS[this.period()],
      }),
    );
    this.close();
  }

  /** The dialog gives the focus back to the field's button as it goes (`returnFocus`). */
  protected close(): void {
    this.open.set(false);
  }
}
