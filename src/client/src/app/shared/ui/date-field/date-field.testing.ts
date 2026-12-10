import { getDebugNode } from '@angular/core';
import {
  Settle,
  nextTurns,
  pickerButton,
  pickerDialogOf,
  pickerField,
} from '../picker-dialog/picker-dialog.testing';
import type { DateField } from './date-field';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** The month the open calendar shows, as its heading says it: "December 2026". */
export function shownMonth(calendar: Element): string {
  const heading = calendar.querySelector('calendar-heading');
  return (heading?.shadowRoot?.textContent ?? '').trim();
}

/** The day buttons of the month the open calendar shows (Cally draws them in a shadow root). */
export function dayButtons(calendar: Element): HTMLButtonElement[] {
  const month = calendar.querySelector('calendar-month');
  return [...(month?.shadowRoot?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
}

/** The button of day `day` of `month` (1–12) in the shown grid, a day of the month around included. */
export function dayButton(calendar: Element, month: number, day: number): HTMLButtonElement | null {
  const name = new RegExp(`^${MONTHS[month - 1]} ${day}(\\D|$)`);
  return (
    dayButtons(calendar).find((button) => name.test(button.getAttribute('aria-label') ?? '')) ??
    null
  );
}

/** Cally's ‹ or › (its own buttons, in its shadow root). */
export function monthButton(calendar: Element, which: 'previous' | 'next'): HTMLButtonElement {
  const found = calendar.shadowRoot?.querySelector<HTMLButtonElement>(`[part~="${which}"]`);
  if (!found) {
    throw new Error(`No ${which} month button`);
  }
  return found;
}

function monthNumber(shown: string): number {
  const [name, year] = shown.split(' ');
  return Number(year) * 12 + MONTHS.indexOf(name);
}

/**
 * Picks `value` (`yyyy-MM-dd`) in the Date field labelled `label` as a person does: taps the field, turns the months
 * with ‹ or ›, taps the day and taps OK. Throws when the day can't be picked (before the earliest day).
 */
export async function pickDate(
  container: ParentNode,
  label: string,
  value: string,
  settle: Settle = nextTurns,
): Promise<void> {
  const [year, month, day] = value.split('-').map(Number);
  const field = pickerField(container, label);
  field.click();
  await settle();
  const dialog = pickerDialogOf(field);
  const calendar = dialog.querySelector('calendar-date');
  if (!calendar) {
    throw new Error('No calendar in the date picker');
  }
  const target = year * 12 + month - 1;
  for (let turns = 0; turns < 240 && monthNumber(shownMonth(calendar)) !== target; turns++) {
    monthButton(calendar, monthNumber(shownMonth(calendar)) < target ? 'next' : 'previous').click();
    await settle();
  }
  const button = dayButton(calendar, month, day);
  if (monthNumber(shownMonth(calendar)) !== target || !button) {
    throw new Error(`The calendar can't show ${value} (it shows ${shownMonth(calendar)})`);
  }
  if (button.disabled) {
    throw new Error(`${value} can't be picked: it is before the earliest day`);
  }
  button.click();
  await settle();
  pickerButton(dialog, 'OK').click();
  await settle();
}

/**
 * Sets a value the calendar can't give (`''`, or a day before the earliest one: a sheet left open past midnight) on
 * the Date field labelled `label`, through the control as the form would.
 */
export async function forceDate(
  container: ParentNode,
  label: string,
  value: string,
  settle: Settle = nextTurns,
): Promise<void> {
  const host = pickerField(container, label).closest('app-date-field');
  const field = host ? (getDebugNode(host)?.componentInstance as DateField | undefined) : undefined;
  if (!field) {
    throw new Error(`No Date field "${label}"`);
  }
  field.value.set(value);
  await settle();
}
