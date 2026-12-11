/*
 * For specs: what a person sees and what a screen reader names, found by visible text and accessible name only.
 */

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
