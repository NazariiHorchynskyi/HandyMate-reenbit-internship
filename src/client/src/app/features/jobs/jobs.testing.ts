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
    hasEstimate: false,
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

/** What the centred load error under `root` shows (Design Note 3.7-T3), for one `toEqual` in a spec. */
export interface ShownLoadError {
  readonly title: string;
  readonly text: string;
  /** The banners still on the screen: none, the error replaces them. */
  readonly banners: number;
  /** The live alerts on the screen: the error's own, once. */
  readonly alerts: number;
}

/** The centred load error as a spec expects it after a failed read: `toEqual(CENTRED_LOAD_ERROR)`. */
export const CENTRED_LOAD_ERROR: ShownLoadError = {
  title: "Couldn't load.",
  text: 'Check your signal and try again.',
  banners: 0,
  alerts: 1,
};

/** The centred load error under `root`, or `null` when the screen shows none. */
export function shownLoadError(root: ParentNode): ShownLoadError | null {
  const error = root.querySelector('app-load-error');
  if (!error) {
    return null;
  }
  return {
    title: text(error.querySelector('h2') ?? error),
    text: text(error.querySelector('p') ?? error),
    banners: root.querySelectorAll('app-banner').length,
    alerts: root.querySelectorAll('[role="alert"]').length,
  };
}

/** **Try again** of the centred load error under `root` (never another Try again on the screen), or `null`. */
export function loadErrorTryAgain(root: ParentNode): HTMLButtonElement | null {
  return root.querySelector<HTMLButtonElement>('app-load-error button');
}
