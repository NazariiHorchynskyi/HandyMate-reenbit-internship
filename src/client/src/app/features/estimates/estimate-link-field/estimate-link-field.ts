import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  viewChild,
} from '@angular/core';

/** Makes the ids of each field unique. */
let nextId = 1;

/**
 * After a refused Copy link (Design Note 4.6-T2 build, decision 3, and its QA fixes): the hint "Press and hold the link
 * to copy it." and the whole link in a read-only field, so the phone's own select and copy menu works on it. The page
 * places it right after the sheet, not in the sticky action bar: it scrolls with the page, so the bar is never taller
 * than the screen at 200% text (a difference from the layout `estimate_copy_failed`, which draws both in the bar).
 */
@Component({
  selector: 'app-estimate-link-field',
  template: `
    <p class="hint" [id]="hintId">Press and hold the link to copy it.</p>
    <textarea
      #field
      class="field"
      readonly
      rows="1"
      aria-label="Link"
      [attr.aria-describedby]="hintId"
      [value]="link()"
      (focus)="selectAll()"
      (click)="selectAll()"
    ></textarea>
  `,
  styleUrl: './estimate-link-field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstimateLinkField {
  readonly link = input.required<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly field = viewChild.required<ElementRef<HTMLTextAreaElement>>('field');

  protected readonly hintId = `app-estimate-link-field-hint-${nextId++}`;

  constructor() {
    // The field is as tall as the link: one row when it fits, more only when it wraps. CSS does it through
    // `field-sizing: content`; where the browser doesn't know it (Safari, Firefox) the height is set from the link's
    // own height, again whenever the field's width changes (the window or the text size).
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (
        globalThis.CSS?.supports?.('field-sizing', 'content') ||
        typeof ResizeObserver === 'undefined'
      ) {
        return;
      }
      const field = this.field().nativeElement;
      const observer = new ResizeObserver(() => fitToText(field));
      observer.observe(field);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /**
   * Moves the focus to the field with the whole link selected, and scrolls the hint and the field into view together
   * (above the sticky action bar and the tab bar).
   */
  focus(): void {
    this.field().nativeElement.focus({ preventScroll: true });
    this.selectAll();
    // jsdom has no scrolling.
    this.host.scrollIntoView?.({ block: 'nearest' });
  }

  /**
   * The focus or a tap on the field selects the whole link, ready for the phone's Copy (on a tap the caret would
   * otherwise undo the selection made on focus).
   */
  protected selectAll(): void {
    const field = this.field().nativeElement;
    field.setSelectionRange(0, field.value.length);
  }
}

/** Sets a `textarea`'s height to its text, with no empty row and no inner scroll. */
function fitToText(field: HTMLTextAreaElement): void {
  field.style.height = 'auto';
  const style = getComputedStyle(field);
  const borders = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
  field.style.height = `${field.scrollHeight + borders}px`;
}
