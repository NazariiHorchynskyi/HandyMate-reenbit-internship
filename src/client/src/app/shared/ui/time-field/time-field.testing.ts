import { getDebugNode } from '@angular/core';
import {
  Settle,
  nextTurns,
  pickerButton,
  pickerDialogOf,
  pickerField,
} from '../picker-dialog/picker-dialog.testing';
import type { TimeField } from './time-field';
import { timeParts } from './time-wheel';

/** The wheel named `name` ("Hour", "Minute", "AM or PM") of an open time dialog. */
export function wheel(dialog: HTMLElement, name: string): HTMLElement {
  const found = [...dialog.querySelectorAll<HTMLElement>('[role="listbox"]')].find(
    (candidate) => candidate.getAttribute('aria-label') === name,
  );
  if (!found) {
    throw new Error(`No wheel "${name}"`);
  }
  return found;
}

/** The option of a wheel a screen reader reads (one per value) showing `text`. */
export function wheelOption(list: HTMLElement, text: string): HTMLElement {
  const found = [...list.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (option) => (option.textContent ?? '').trim() === text,
  );
  if (!found) {
    throw new Error(`No option "${text}" on the wheel "${list.getAttribute('aria-label')}"`);
  }
  return found;
}

/** The text of the chosen (`aria-selected`) option of a wheel. */
export function wheelValue(list: HTMLElement): string {
  return (list.querySelector('[aria-selected="true"]')?.textContent ?? '').trim();
}

/**
 * Picks `value` (`HH:mm`) in the time field labelled `label` as a person does: taps the field, taps the hour, the
 * minute and AM or PM on the wheels, and taps OK.
 */
export async function pickTime(
  container: ParentNode,
  label: string,
  value: string,
  settle: Settle = nextTurns,
): Promise<void> {
  const parts = timeParts(value);
  if (parts === null) {
    throw new Error(`${value} is not a time: use forceTime for an empty one`);
  }
  const field = pickerField(container, label);
  field.click();
  await settle();
  const dialog = pickerDialogOf(field);
  const rows: [string, string][] = [
    ['Hour', String(parts.hour)],
    ['Minute', String(parts.minute).padStart(2, '0')],
    ['AM or PM', parts.period],
  ];
  for (const [name, text] of rows) {
    wheelOption(wheel(dialog, name), text).click();
    await settle();
  }
  pickerButton(dialog, 'OK').click();
  await settle();
}

/** Sets a value the wheels can't give (`''`) on the time field labelled `label`, through the control as the form would. */
export async function forceTime(
  container: ParentNode,
  label: string,
  value: string,
  settle: Settle = nextTurns,
): Promise<void> {
  const host = pickerField(container, label).closest('app-time-field');
  const field = host ? (getDebugNode(host)?.componentInstance as TimeField | undefined) : undefined;
  if (!field) {
    throw new Error(`No time field "${label}"`);
  }
  field.value.set(value);
  await settle();
}

/** What `stubWheelLayout` recorded: the `scrollTo` calls of each wheel, by its name. */
export type WheelScrolls = Map<string, ScrollToOptions[]>;

/**
 * Lays the wheels out as a phone does, for jsdom (which lays nothing out): every row `rowHeight` high, and each list a
 * `scrollTop` it keeps and a `scrollTo` that records the call. An `instant` scroll lands at once; a smooth one
 * (`auto`) lands only with `smoothLands`, else it is still on its way and `scrollTop` stays where it was. Install it
 * before the wheels render; the returned function puts everything back.
 */
export function stubWheelLayout(
  rowHeight = 44,
  { smoothLands = true } = {},
): { scrolls: WheelScrolls; restore: () => void } {
  const scrolls: WheelScrolls = new Map();
  const tops = new WeakMap<Element, number>();
  const list = HTMLUListElement.prototype;
  const row = HTMLLIElement.prototype;
  const rowRect = Object.getOwnPropertyDescriptor(row, 'getBoundingClientRect');
  const scrollTo = Object.getOwnPropertyDescriptor(list, 'scrollTo');
  Object.defineProperty(row, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({ height: rowHeight }) as DOMRect,
  });
  Object.defineProperty(list, 'scrollTop', {
    configurable: true,
    get(this: Element) {
      return tops.get(this) ?? 0;
    },
    set(this: Element, value: number) {
      tops.set(this, value);
    },
  });
  Object.defineProperty(list, 'scrollTo', {
    configurable: true,
    value(this: Element, options: ScrollToOptions) {
      const name = this.getAttribute('aria-label') ?? '';
      scrolls.set(name, [...(scrolls.get(name) ?? []), options]);
      if (options.behavior === 'instant' || smoothLands) {
        tops.set(this, options.top ?? 0);
      }
    },
  });
  return {
    scrolls,
    restore: () => {
      delete (row as unknown as Record<string, unknown>)['getBoundingClientRect'];
      delete (list as unknown as Record<string, unknown>)['scrollTop'];
      delete (list as unknown as Record<string, unknown>)['scrollTo'];
      if (rowRect) {
        Object.defineProperty(row, 'getBoundingClientRect', rowRect);
      }
      if (scrollTo) {
        Object.defineProperty(list, 'scrollTo', scrollTo);
      }
    },
  };
}
