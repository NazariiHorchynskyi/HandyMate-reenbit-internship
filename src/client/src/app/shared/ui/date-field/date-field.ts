import 'cally';
import {
  CUSTOM_ELEMENTS_SCHEMA,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { formatDate, formatWeekdayDate } from '../../formatting/formatting';
import { Icon } from '../icon/icon';
import { PickerDialog } from '../picker-dialog/picker-dialog';

let nextId = 1;

/** `yyyy-MM-dd`, the only form the field takes, shows and gives. */
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A date field (BUG-014, Design Note "Visit form on iPhone: our own Date and time fields", decisions A1, D1 and E1;
 * layouts `add_visit_fields`, `date_dialog`, `date_dialog_next_month`): a Signal Forms control
 * (`<app-date-field [formField]="form.date" … />`) whose value is `yyyy-MM-dd`, or `''` while empty.
 *
 * - **The field** is a button with the input look: MM/DD/YYYY (`formatDate`, on every phone and in any region) and the
 *   calendar icon. Its accessible name is the page's label, "required" (`required`, from the form) and the date
 *   ("Date required 12/09/2026"); the page says when the border is red (`showError`) and which error list describes it.
 * - **A tap** opens the date dialog: "Select date", the chosen day as "Sat, Dec 12" (`formatWeekdayDate`), and Cally's
 *   `<calendar-date>` grid in US form (Sunday first, S M T W T F S, the days of the months around), on the month of the
 *   value; an empty field opens on the later of `minDate` and today, chosen, so OK always has a day. Days before
 *   `minDate` are inactive and ‹ is inactive on its month; `today` (the Provider's day, never the phone's clock) is
 *   ringed. A tap on a day only moves the choice; **OK** writes it, **Cancel**, Esc, the scrim and `cancelPicker()`
 *   (Back) change nothing. The dialog gives the focus back to the field either way.
 * - **Read-only** (`readonly`, from the form while saving): the field is `aria-disabled` and opens nothing.
 *
 * The only place that loads `cally` (with the Visit sheet's chunk) and the only one with `CUSTOM_ELEMENTS_SCHEMA`.
 * The earliest day is `minDate`, not `min`: Signal Forms binds a control's `min` from the form's own rules.
 */
@Component({
  selector: 'app-date-field',
  imports: [Icon, PickerDialog],
  templateUrl: './date-field.html',
  styleUrl: './date-field.scss',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateField implements FormValueControl<string> {
  /** `yyyy-MM-dd`, or `''` while empty. */
  readonly value = model('');
  /** Set by the form (while saving): the field opens nothing. */
  readonly readonly = input(false);
  /** Set by the form (the field's `REQUIRED` rule): "required" is read with the label (the page's `*` is hidden). */
  readonly required = input(false);
  /** The earliest day that can be picked (`yyyy-MM-dd`); `''` for none. */
  readonly minDate = input('');
  /** The Provider's today (`yyyy-MM-dd`, from `VISIT_NOW`): the ringed day. */
  readonly today = input.required<string>();
  /** The `id` of the button, for the page's `<label for>`. */
  readonly inputId = input.required<string>();
  /** The `id` of the page's label: the field is named by it and its text. */
  readonly labelId = input.required<string>();
  /** The page shows errors under the field: the border is red and the field is `aria-invalid`. */
  readonly showError = input(false);
  /** The ids of what describes the field (the page's error list), or `null`. */
  readonly describedBy = input<string | null>(null);

  /** One number for this field's ids, so they don't depend on the order of the fields. */
  private readonly uid = nextId++;
  protected readonly textId = `app-date-field-text-${this.uid}`;

  /** The date dialog is open. */
  protected readonly open = signal(false);
  /** The day chosen in the open dialog, written to the value on OK. */
  protected readonly choice = signal('');

  /** "12/09/2026", or `null` for an empty (or invalid) value. */
  protected readonly shown = computed(() => {
    const value = this.value();
    return DATE_PATTERN.test(value) ? formatDate(value) : null;
  });
  /** The heading of the dialog: the chosen day as "Sat, Dec 12". */
  protected readonly chosenText = computed(() => {
    const choice = this.choice();
    return DATE_PATTERN.test(choice) ? formatWeekdayDate(choice) : '';
  });
  /**
   * The day the calendar opens on and the keyboard starts from: the later of the choice and the earliest day (a Visit
   * that is over keeps its past date, which can't be reached), else today.
   */
  protected readonly focusedDate = computed(() => {
    const choice = this.choice();
    const min = this.minDate();
    return (choice > min ? choice : min) || this.today();
  });
  protected readonly requiredId = `app-date-field-required-${this.uid}`;
  /** The page's label, "required" when it is, and the date: "Date required 12/09/2026". */
  protected readonly labelledBy = computed(() =>
    [this.labelId(), this.required() ? this.requiredId : null, this.textId]
      .filter(Boolean)
      .join(' '),
  );

  private readonly button = viewChild.required<ElementRef<HTMLButtonElement>>('button');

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
    const value = this.value();
    // An empty field starts on a day, so the heading shows one and OK writes it: the later of the earliest day and
    // today.
    const min = this.minDate();
    const today = this.today();
    this.choice.set(DATE_PATTERN.test(value) ? value : min > today ? min : today);
    this.open.set(true);
  }

  /** A day was tapped (Cally's `change`, its `value` as `yyyy-MM-dd`): only the choice moves. */
  protected onCalendarChange(event: Event): void {
    const value = (event.target as HTMLElement & { value?: string }).value ?? '';
    if (DATE_PATTERN.test(value)) {
      this.choice.set(value);
    }
  }

  protected confirm(): void {
    const choice = this.choice();
    if (DATE_PATTERN.test(choice)) {
      this.value.set(choice);
    }
    this.close();
  }

  /** The dialog gives the focus back to the field's button as it goes (`returnFocus`). */
  protected close(): void {
    this.open.set(false);
  }
}
