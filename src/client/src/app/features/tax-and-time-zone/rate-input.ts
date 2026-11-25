import { DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';
import { isRateText } from './tax-rules';

/**
 * Keeps the Tax rate field within its rule (Design Note 1.8-T2, 4.3; 1.8-T3, section 2): a change that would make the
 * text break `isRateText` is ignored, with no error. It checks the resulting value of every `input` event, so a typed
 * key, a paste, a drop and a phone keyboard's autocorrection are all handled the same way.
 *
 * Bind the field's current model value: `<input [formField]="form.taxRate" [appRateInput]="form.taxRate().value()">`.
 * The listener runs in the capture phase, before the `FormField` listener on the same input: a refused change puts
 * the previous text and the caret back and stops the event, so the model never sees it.
 *
 * A decimal comma is taken as the decimal point (QA TC-1.8-02): every `,` in the new text is turned into `.` first, so
 * the model never holds a comma and `isRateText` stays as it is.
 */
@Directive({ selector: 'input[appRateInput]' })
export class RateInput {
  /** The text the field held before this change (the model value). */
  readonly previous = input.required<string>({ alias: 'appRateInput' });

  private readonly element = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  constructor() {
    const listener = (event: Event): void => this.check(event);
    this.element.addEventListener('input', listener, { capture: true });
    inject(DestroyRef).onDestroy(() =>
      this.element.removeEventListener('input', listener, { capture: true }),
    );
  }

  private check(event: Event): void {
    // Read first: writing `value` moves the caret to the end.
    const caret = this.element.selectionEnd ?? this.element.value.length;
    let next = this.element.value;
    if (next.includes(',')) {
      // A phone whose region uses a decimal comma has only `,` on the number keypad: take it as the decimal point.
      // The length does not change, so the caret stays where it was.
      next = next.replaceAll(',', '.');
      this.element.value = next;
      this.element.setSelectionRange(caret, caret);
    }
    if (isRateText(next)) {
      return;
    }
    event.stopImmediatePropagation();

    const previous = this.previous();
    // The caret goes back to where it was before the refused characters were added.
    const position = Math.min(
      previous.length,
      Math.max(0, caret - (next.length - previous.length)),
    );
    this.element.value = previous;
    this.element.setSelectionRange(position, position);
  }
}
