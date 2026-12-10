/*
 * For specs of the Date and time fields (BUG-014): what a person sees and taps, found by role, accessible name and
 * visible text only.
 */

import { getDebugNode } from '@angular/core';

/** What a spec awaits after each tap so the page draws again: the spec's own `settle`, or a few turns of the loop. */
export type Settle = () => Promise<void>;

/** A few turns of the event loop: Angular and Cally draw on their own after a tap. */
export async function nextTurns(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve));
  }
}

function textOf(element: Element): string {
  return (element.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** The accessible name of a picker field: the texts its `aria-labelledby` lists (the page's label, then the value). */
function nameOf(field: Element): string {
  return (field.getAttribute('aria-labelledby') ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id))
    .map((element) => (element ? textOf(element) : ''))
    .join(' ')
    .trim();
}

/** The Date or time field under `container` whose accessible name starts with `label` ("Date", "Start time"). */
export function pickerField(container: ParentNode, label: string): HTMLButtonElement {
  const found = [
    ...container.querySelectorAll<HTMLButtonElement>('button[aria-haspopup="dialog"]'),
  ].find((candidate) => nameOf(candidate).startsWith(label));
  if (!found) {
    throw new Error(`No picker field "${label}"`);
  }
  return found;
}

/** The open picker dialog of `field` ("Select date", "Select time"). */
export function pickerDialogOf(field: HTMLElement): HTMLElement {
  const dialog = field.parentElement?.querySelector<HTMLElement>('[role="dialog"]');
  if (!dialog) {
    throw new Error(`The picker of "${nameOf(field)}" is not open`);
  }
  return dialog;
}

/** The dialog's own text button: Cancel or OK. */
export function pickerButton(dialog: HTMLElement, name: 'Cancel' | 'OK'): HTMLButtonElement {
  const found = [...dialog.querySelectorAll('button')].find((button) => textOf(button) === name);
  if (!found) {
    throw new Error(`No ${name} in the picker`);
  }
  return found;
}

/** The value the Date or time field `field` (its button) holds: `yyyy-MM-dd` or `HH:mm`, read from the control. */
export function fieldValue(field: HTMLElement): string {
  const host = field.parentElement;
  const control = host
    ? (getDebugNode(host)?.componentInstance as { value?: () => string } | undefined)
    : undefined;
  if (typeof control?.value !== 'function') {
    throw new Error(`"${nameOf(field)}" is not a Date or time field`);
  }
  return control.value();
}
