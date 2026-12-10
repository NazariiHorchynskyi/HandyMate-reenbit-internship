/** Spec helpers for the screen header: the worded back and the title, found by their visible text. */

function textOf(element: Element): string {
  return (element.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** The worded back of the header, found by its visible word (the ‹ is an icon). */
export function headerBack(scope: ParentNode, word: string): HTMLElement | null {
  const header = scope.querySelector('app-screen-header');
  return (
    [...(header?.querySelectorAll<HTMLElement>('a, button') ?? [])].find(
      (candidate) => textOf(candidate) === word,
    ) ?? null
  );
}

export function headerTitle(scope: ParentNode): string | null {
  const title = scope.querySelector('app-screen-header h1');
  return title ? textOf(title) : null;
}

/** The Notifications bell of the header, or `null` when the screen turned it off. */
export function headerBell(scope: ParentNode): HTMLElement | null {
  return scope.querySelector<HTMLElement>('app-screen-header button.bell');
}
