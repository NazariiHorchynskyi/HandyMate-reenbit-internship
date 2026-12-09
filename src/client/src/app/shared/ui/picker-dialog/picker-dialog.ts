import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

let nextId = 1;

/** What can take the focus with Tab, before the disabled, hidden and `tabindex="-1"` ones are left out. */
const FOCUSABLE =
  'a[href], button, input:not([type="hidden"]), select, textarea, [contenteditable]:not([contenteditable="false"]), [tabindex]';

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

/**
 * The frame of the date and time dialogs (BUG-014, Design Note "Visit form on iPhone: our own Date and time fields",
 * decision D1; layouts `date_dialog` and `time_dialog_start`): a centred white panel over a scrim with a grey title
 * ("Select date", "Select time"), the picker projected under it, and the text buttons **Cancel** and **OK** at the
 * bottom right. A `role="dialog"` labelled by its title, built like `ConfirmDialog`. It knows nothing about what is
 * picked: the field keeps the choice, writes it on `confirmed` and removes the dialog on either output.
 *
 * - **Focus** goes to the projected element marked `data-picker-focus` when it opens (the calendar's chosen day, the
 *   Hour wheel), else to the first thing Tab reaches. Tab wraps at both ends, through the shadow roots of a web
 *   component inside (Cally's calendar) too; focus that lands outside is brought back. When the dialog goes, the focus
 *   returns to `returnFocus` (the field's button: after a tap on an iPhone nothing had the focus before), else to
 *   the element that had it before the dialog opened. The dialog is the only one that gives the focus back.
 * - **Everything else is `inert`** while it is open (each sibling on the way up to `<body>`, and any element added
 *   beside them while it is open, such as a banner or a toast); only the elements it made inert are freed again.
 * - **Cancel**, **Esc** and the **scrim** emit `cancelled`; **OK** emits `confirmed`.
 * - It opens inside the open Visit `Sheet`: it stays in the sheet's element and stops its own Esc and Tab, so Esc
 *   never reaches the sheet and Tab never leaves the dialog.
 */
@Component({
  selector: 'app-picker-dialog',
  template: `
    <div class="scrim" aria-hidden="true" (click)="cancel()"></div>
    <div
      #dialog
      class="dialog"
      role="dialog"
      aria-modal="true"
      tabindex="-1"
      [attr.aria-labelledby]="titleId"
    >
      <h2 class="title" [id]="titleId">{{ heading() }}</h2>
      <ng-content />
      <div class="buttons">
        <button class="text-button" type="button" (click)="cancel()">Cancel</button>
        <button class="text-button" type="button" (click)="confirm()">OK</button>
      </div>
    </div>
  `,
  styleUrl: './picker-dialog.scss',
  host: { '(keydown)': 'onKeydown($event)', '(document:focusin)': 'onFocusIn($event)' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PickerDialog {
  /** The grey title, such as "Select date": it labels the dialog. */
  readonly heading = input.required<string>();
  /** Where the focus goes when the dialog closes (the field's button); `null`: the element that had it before. */
  readonly returnFocus = input<HTMLElement | null>(null);

  /** OK was tapped: the field writes the choice. */
  readonly confirmed = output<void>();
  /** Cancel, Esc or the scrim: the field closes the dialog and keeps its value. */
  readonly cancelled = output<void>();

  protected readonly titleId = `app-picker-dialog-title-${nextId++}`;

  private readonly dialog = viewChild.required<ElementRef<HTMLElement>>('dialog');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** The element that had the focus at the first render, before the dialog took it. */
  private opener: Element | null = null;
  /** The first render is done: until then there is nothing to pull the focus back to. */
  private rendered = false;
  /** The elements this dialog made inert, and only those (one that was inert already stays so). */
  private readonly madeInert: HTMLElement[] = [];
  /** Watches the elements around the dialog, so one added while it is open is made inert too. */
  private outsideObserver: MutationObserver | undefined;
  /** A second try at the opening focus, for a web component that draws itself after the dialog. */
  private focusRetry: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => {
      this.opener = document.activeElement;
      this.rendered = true;
      this.makeOutsideInert();
      this.focusStart();
      if (!this.focusIsInside() || document.activeElement === this.dialog().nativeElement) {
        this.focusRetry = setTimeout(() => this.focusStart());
      }
    });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.focusRetry);
      this.outsideObserver?.disconnect();
      for (const element of this.madeInert) {
        element.removeAttribute('inert');
      }
      const target = this.returnFocus() ?? this.opener;
      if (target instanceof HTMLElement && target !== document.body && target.isConnected) {
        target.focus();
      }
    });
  }

  protected confirm(): void {
    this.confirmed.emit();
  }

  protected cancel(): void {
    this.cancelled.emit();
  }

  /** Focus that lands outside the dialog (a script, a click that got through) is brought back. */
  protected onFocusIn(event: FocusEvent): void {
    if (!this.rendered) {
      return;
    }
    const target = event.target;
    if (target instanceof Node && !this.host.contains(target)) {
      this.focusStart();
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.cancel();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }

    event.stopPropagation();
    const items = tabbables(this.dialog().nativeElement);
    if (items.length === 0) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = deepActiveElement();
    const outside = !this.focusIsInside() || active === this.dialog().nativeElement;
    if (event.shiftKey && (active === first || outside)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || outside)) {
      event.preventDefault();
      first.focus();
    }
  }

  /** The element marked `data-picker-focus`, else the first thing Tab reaches, else the dialog itself. */
  private focusStart(): void {
    const dialog = this.dialog().nativeElement;
    const target =
      dialog.querySelector<HTMLElement>('[data-picker-focus]') ?? tabbables(dialog)[0] ?? dialog;
    target.focus();
    if (!this.focusIsInside()) {
      dialog.focus();
    }
  }

  private focusIsInside(): boolean {
    const active = document.activeElement;
    return active !== null && this.host.contains(active);
  }

  private makeOutsideInert(): void {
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
    // An element added beside the dialog or one of its ancestors while it is open (a banner, a toast) is outside too.
    this.outsideObserver = new MutationObserver((records) => {
      for (const record of records) {
        record.addedNodes.forEach((added) => this.makeInert(added));
      }
    });
    for (const parent of parents) {
      this.outsideObserver.observe(parent, { childList: true });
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

/** The element with the focus, looked for inside open shadow roots (a day of Cally's calendar). */
function deepActiveElement(): Element | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}

/**
 * What Tab reaches under `root`, in the order it reaches it: through open shadow roots, and through a slot to the
 * elements put in it (Cally's ‹ and › come before the month put in its `months` slot).
 */
function tabbables(root: Element): HTMLElement[] {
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
