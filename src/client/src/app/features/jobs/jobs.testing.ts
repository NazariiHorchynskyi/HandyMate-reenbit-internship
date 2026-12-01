/*
 * For the Jobs specs: what a person sees and what a screen reader names, found by role, accessible name and visible
 * text only.
 */

import {
  JobListItemResponse,
  JobListVisitResponse,
  JobStatus,
} from '../../api/generated/api-client';

/** A Jobs list row for specs: Active with no Visit, no address and no phone, unless `more` says otherwise. */
export function jobListItem(
  description: string,
  more: Partial<JobListItemResponse> = {},
): JobListItemResponse {
  return {
    id: `id-${description}`,
    description,
    status: JobStatus.Active,
    address: undefined,
    customerName: 'Oakridge Apartments',
    customerPhones: [],
    nextVisit: undefined,
    lastVisit: undefined,
    paidOn: undefined,
    canceledOn: undefined,
    ...more,
  };
}

/** A Visit of the Jobs list for specs: `date` as `2026-11-30`, 8:00 to 9:00 AM. */
export function jobListVisit(date: string, purpose = 'Look at it'): JobListVisitResponse {
  return { date, startTime: '08:00:00', endTime: '09:00:00', purpose };
}

/** Visible text with runs of whitespace as one space. */
export function text(element: Element): string {
  return (element.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** The text of the elements whose ids `attribute` lists (`aria-labelledby`, `aria-describedby`), joined by spaces. */
export function textOfIds(attribute: string | null): string {
  return (attribute ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .map((id) => document.getElementById(id))
    .map((element) => (element ? text(element) : ''))
    .join(' ')
    .trim();
}

/** The accessible name: `aria-labelledby`, else a non-empty `aria-label`, else the `<label>`s, else the text. */
export function accessibleName(element: Element): string {
  const labelled = textOfIds(element.getAttribute('aria-labelledby'));
  if (labelled) {
    return labelled;
  }
  const aria = element.getAttribute('aria-label');
  if (aria) {
    return aria;
  }
  const labels = (element as HTMLInputElement).labels;
  if (labels?.length) {
    return [...labels].map(text).join(' ');
  }
  return text(element);
}

/** Every dialog under `root`: `role="dialog"` or a native `<dialog>`. */
export const DIALOG_SELECTOR = '[role="dialog"], dialog';

/** The dialog under `root` named `name` (`role="dialog"` or a native `<dialog>`), or `null`. */
export function findDialogIn(root: ParentNode, name: string): HTMLElement | null {
  return (
    [...root.querySelectorAll<HTMLElement>(DIALOG_SELECTOR)].find(
      (candidate) => accessibleName(candidate) === name,
    ) ?? null
  );
}
