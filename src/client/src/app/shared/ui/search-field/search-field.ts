import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Icon } from '../icon/icon';

/**
 * The search field of every list and picker, in one look (BUG-015, `styles/_search-field.scss`): the label (or one only
 * screen readers read, `labelHidden`), the magnifier inside on the left, and, while there is text, **Clear search** on
 * the right: a plain 24 px cross in the magnifier's grey, no disc, in a 48 px target the text never runs under. The
 * browser's own cross is hidden.
 *
 * The page keeps the text: it passes it in as `value` and gets each change from `typed`. Clear search emits `typed`
 * with an empty text and puts the focus back in the field. `focus()` and `isField()` are for pages that move the focus
 * to the field or read its keys.
 */
@Component({
  selector: 'app-search-field',
  imports: [Icon],
  templateUrl: './search-field.html',
  styleUrl: './search-field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchField {
  /** The field's name, shown above it unless `labelHidden`. */
  readonly label = input.required<string>();
  /** The input's id, unique on the page. */
  readonly fieldId = input.required<string>();
  readonly placeholder = input('');
  /** No visible label (the layouts draw none): the label is read by screen readers only. */
  readonly labelHidden = input(false);
  /** The text in the field, as the page keeps it. */
  readonly value = input('');
  /** The text changed: each key, and an empty text from Clear search. */
  readonly typed = output<string>();

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  focus(): void {
    this.field().nativeElement.focus();
  }

  /** `target` is the field itself (for a key the page handles, such as Esc). */
  isField(target: EventTarget | null): boolean {
    return target === this.field().nativeElement;
  }

  protected onInput(event: Event): void {
    this.typed.emit((event.target as HTMLInputElement).value);
  }

  /** Clear search: the field is emptied, and the focus goes back to it. */
  protected clear(): void {
    this.typed.emit('');
    this.focus();
  }
}
