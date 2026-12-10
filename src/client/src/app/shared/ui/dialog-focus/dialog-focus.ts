/** What can take the focus with Tab, before the disabled, hidden and `tabindex="-1"` ones are left out. */
const FOCUSABLE =
  'a[href], button, input:not([type="hidden"]), select, textarea, [contenteditable]:not([contenteditable="false"]), [tabindex]';

/**
 * The focus and the background of a modal dialog, shared by `ConfirmDialog` and `PickerDialog` (BUG-014 review), so the
 * two behave the same. The dialog creates one with its host element and calls it at the right moments:
 *
 * - `open()` at the dialog's first render: remembers the element that has the focus (before the dialog takes it) and
 *   makes everything outside the dialog `inert`: each sibling on the way up to `<body>`, and any element added beside
 *   them while it is open, such as a banner or a toast. An element that was inert already is left alone.
 * - `close(returnTo)` when the dialog is destroyed: frees only what it made inert and gives the focus to `returnTo`,
 *   else to the element that had it at `open()` (when it is still on the page).
 * - `wrapTab(event, dialog)` on Tab: wraps at both ends of `dialog`, through the open shadow roots and slots of a web
 *   component inside (Cally's calendar), and stops the event, so the page under the dialog (an open `Sheet`) never
 *   sees it. Focus that is outside the dialog, or on the dialog itself, goes to the first (Shift+Tab: the last) element.
 * - `isOutside(event)` on `document:focusin`: the focus landed outside the dialog after its first render, so the
 *   dialog brings it back. Before `open()` it is false: a dialog that replaces another lets the other one give the focus
 *   back first.
 */
export class DialogFocus {
  private readonly host: HTMLElement;
  /** The element that had the focus at `open()`. */
  private opener: Element | null = null;
  private opened = false;
  /** The elements this dialog made inert, and only those. */
  private readonly madeInert: HTMLElement[] = [];
  /** Watches the elements around the dialog, so one added while it is open is made inert too. */
  private observer: MutationObserver | undefined;

  constructor(host: HTMLElement) {
    this.host = host;
  }

  open(): void {
    this.opener = document.activeElement;
    this.opened = true;
    const parents: HTMLElement[] = [];
    for (let node: HTMLElement = this.host; node.parentElement; node = node.parentElement) {
      if (node === document.body) {
        break;
      }
      parents.push(node.parentElement);
      for (const sibling of Array.from(node.parentElement.children)) {
        this.makeInert(sibling);
      }
    }
    this.observer = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((added) => this.makeInert(added));
      }
    });
    for (const parent of parents) {
      this.observer.observe(parent, { childList: true });
    }
  }

  close(returnTo: HTMLElement | null = null): void {
    this.observer?.disconnect();
    for (const element of this.madeInert.splice(0)) {
      element.removeAttribute('inert');
    }
    const target = returnTo ?? this.opener;
    if (target instanceof HTMLElement && target !== document.body && target.isConnected) {
      target.focus();
    }
  }

  /** The focus is in the dialog (its host, with what is projected into it). */
  containsFocus(): boolean {
    const active = document.activeElement;
    return active !== null && this.host.contains(active);
  }

  isOutside(event: FocusEvent): boolean {
    const target = event.target;
    return this.opened && target instanceof Node && !this.host.contains(target);
  }

  wrapTab(event: KeyboardEvent, dialog: HTMLElement): void {
    event.stopPropagation();
    const items = tabbables(dialog);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = deepActiveElement();
    const outside = !this.containsFocus() || active === dialog;
    if (event.shiftKey && (active === first || outside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || outside)) {
      event.preventDefault();
      first.focus();
    }
  }

  /** Makes `node` inert when it is outside the dialog and not inert already, and remembers it. */
  private makeInert(node: Node): void {
    if (
      node instanceof HTMLElement &&
      !node.contains(this.host) &&
      !this.host.contains(node) &&
      !node.hasAttribute('inert')
    ) {
      node.setAttribute('inert', '');
      this.madeInert.push(node);
    }
  }
}

/**
 * What Tab reaches under `root`, in the order it reaches it: through open shadow roots, and through a slot to the
 * elements put in it (Cally's ‹ and › come before the month put in its `months` slot).
 */
export function tabbables(root: Element): HTMLElement[] {
  const found: HTMLElement[] = [];
  const visit = (element: Element): void => {
    if (isTabbable(element)) {
      found.push(element);
    }
    // A web component draws its own children through its slots, so its light children are reached from there.
    if (element.shadowRoot) {
      Array.from(element.shadowRoot.children).forEach(visit);
      return;
    }
    if (element instanceof HTMLSlotElement) {
      const assigned = element.assignedElements({ flatten: true });
      (assigned.length > 0 ? assigned : Array.from(element.children)).forEach(visit);
      return;
    }
    Array.from(element.children).forEach(visit);
  };
  Array.from(root.children).forEach(visit);
  return found;
}

/** Tab reaches it: focusable, not disabled, not taken out of the tab order (Cally's other days), and shown. */
function isTabbable(element: Element): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element.matches(FOCUSABLE) &&
    !element.matches(':disabled') &&
    element.getAttribute('tabindex') !== '-1' &&
    isShown(element)
  );
}

/** Drawn on the page: `checkVisibility()` where there is one, else no `hidden` and no `display: none` on the way up. */
function isShown(element: HTMLElement): boolean {
  if (typeof element.checkVisibility === 'function') {
    return element.checkVisibility();
  }
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    if (node.hidden || getComputedStyle(node).display === 'none') {
      return false;
    }
  }
  return true;
}

/** The element with the focus, looked for inside open shadow roots (a day of Cally's calendar). */
function deepActiveElement(): Element | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}
