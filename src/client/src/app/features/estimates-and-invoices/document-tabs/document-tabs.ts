import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChildren,
} from '@angular/core';

/** The tabs of Estimates & Invoices. */
export type DocumentTab = 'estimates' | 'invoices';

export const DOCUMENT_TABS: readonly { readonly tab: DocumentTab; readonly label: string }[] = [
  { tab: 'estimates', label: 'Estimates' },
  { tab: 'invoices', label: 'Invoices' },
];

/** Which tabs show a red dot (Story 6.7, Design Note 6.7-T2): an answer the Provider has not seen yet. */
export type TabNews = Readonly<Record<DocumentTab, boolean>>;

/** The open tab for the `?tab=` value: Invoices for `invoices`, else Estimates. */
export function documentTabOf(value: string | null): DocumentTab {
  return value === 'invoices' ? 'invoices' : 'estimates';
}

/** The `?tab=` value of `tab`: `invoices`, or `null` (no parameter) for Estimates, the default tab. */
export function tabParamOf(tab: DocumentTab): string | null {
  return tab === 'estimates' ? null : tab;
}

/**
 * The tabs of Estimates & Invoices: **Estimates** and **Invoices** (layouts/estimates-list/, Design Note 4.13-T2,
 * section 4.3 item 2), with the look and keyboard rules of the Jobs tabs (3.7): underlined, equal in width, at least
 * 48 px high; a `tablist` whose selected tab has `aria-selected` and is the only tab stop, with ← → Home End moving
 * between the tabs. When the band is 18em wide or less (text at 125% or more on a 360 px phone) they stack.
 *
 * A tab with news (`news`, Story 6.7, Design Note 6.7-T2) has a red dot at the top right of its word, `aria-hidden`, with no
 * number; its accessible name is then "Estimates, new" or "Invoices, new".
 *
 * `panelId` is the id of the element that holds the tab's content (`role="tabpanel"`); each tab has the id
 * `document-tab-<tab>` for that panel's `aria-labelledby`.
 */
@Component({
  selector: 'app-document-tabs',
  templateUrl: './document-tabs.html',
  styleUrl: './document-tabs.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentTabs {
  readonly selected = input.required<DocumentTab>();
  readonly panelId = input('documents-panel');
  /** The tabs with a red dot (an answer the Provider has not seen); none by default. */
  readonly news = input<TabNews>({ estimates: false, invoices: false });
  /** A tab was chosen (tapped, or reached with the arrow keys). */
  readonly changed = output<DocumentTab>();

  protected readonly tabs = DOCUMENT_TABS;
  private readonly buttons = viewChildren<ElementRef<HTMLButtonElement>>('tab');

  protected onKeydown(event: KeyboardEvent, index: number): void {
    // Alt+← is the browser's Back, Ctrl/Meta/Shift+key belong to the browser or the system.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    const last = this.tabs.length - 1;
    const target = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    this.buttons()[target].nativeElement.focus();
    this.changed.emit(this.tabs[target].tab);
  }
}
