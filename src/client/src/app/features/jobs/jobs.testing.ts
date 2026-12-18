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

/**
 * Whether `element` is drawn as a card: a solid border on all four sides, as the empty line of a Job screen part
 * (DESIGN.md "Empty part (Job screen)"; Design Note BUG-032 and BUG-033). The element must be in the document, so its
 * component styles apply.
 */
export function drawnAsCard(element: Element): boolean {
  const style = getComputedStyle(element);
  return [
    style.borderTopStyle,
    style.borderRightStyle,
    style.borderBottomStyle,
    style.borderLeftStyle,
  ].every((side) => side === 'solid');
}

/** **Try again** of the centred load error under `root` (never another Try again on the screen), or `null`. */
export function loadErrorTryAgain(root: ParentNode): HTMLButtonElement | null {
  return root.querySelector<HTMLButtonElement>('app-load-error button');
}
