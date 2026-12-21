/*
 * For the Jobs specs: what a person sees and what a screen reader names, found by role, accessible name and visible
 * text only.
 */

import { accessibleName, text } from '../../shared/testing/dom.testing';

export { jobListItem, jobListVisit } from '../../shared/jobs/jobs.testing';
export { accessibleName, text, textOfIds } from '../../shared/testing/dom.testing';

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

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
const CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'] as const;

/** Whether a computed length is set and not zero: jsdom leaves a `var()` as written, a browser gives the length. */
function isSet(value: string): boolean {
  return value !== '' && !/^0(px)?$/.test(value);
}

/**
 * Whether `element` is drawn as the white card of an empty part (DESIGN.md "Empty part (Job screen)"; Design Note
 * BUG-032 and BUG-033): a 1 px solid border on all four sides, rounded corners, a background and side padding. Only
 * literal values are compared, or "set", so it holds in jsdom and in a browser alike.
 */
export function drawnAsCard(element: Element): boolean {
  const style = getComputedStyle(element);
  return (
    SIDES.every(
      (side) =>
        style.getPropertyValue(`border-${side}-style`) === 'solid' &&
        style.getPropertyValue(`border-${side}-width`) === '1px',
    ) &&
    CORNERS.every((corner) => isSet(style.getPropertyValue(`border-${corner}-radius`))) &&
    !['', 'transparent', 'rgba(0, 0, 0, 0)'].includes(style.backgroundColor) &&
    isSet(style.paddingLeft) &&
    isSet(style.paddingRight)
  );
}

/**
 * Whether a divider is drawn on the `edge` of `element`: its physical border, or the logical one (`border-block-start`
 * or `border-block-end`), which jsdom keeps only as written.
 */
export function hasDivider(element: Element, edge: 'top' | 'bottom'): boolean {
  const style = getComputedStyle(element);
  const logical = edge === 'top' ? 'border-block-start' : 'border-block-end';
  return (
    style.getPropertyValue(`border-${edge}-style`) === 'solid' ||
    /\bsolid\b/.test(style.getPropertyValue(logical))
  );
}

/** Whether `element` has no padding and no border: a caption, not a row of a card. */
export function plainLine(element: Element): boolean {
  const style = getComputedStyle(element);
  return SIDES.every(
    (side) =>
      !isSet(style.getPropertyValue(`padding-${side}`)) &&
      style.getPropertyValue(`border-${side}-style`) !== 'solid',
  );
}

/** **Try again** of the centred load error under `root` (never another Try again on the screen), or `null`. */
export function loadErrorTryAgain(root: ParentNode): HTMLButtonElement | null {
  return root.querySelector<HTMLButtonElement>('app-load-error button');
}
