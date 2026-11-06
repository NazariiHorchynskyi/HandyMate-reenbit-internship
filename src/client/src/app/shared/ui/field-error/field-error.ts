import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from '../icon/icon';

/**
 * The errors under a field, as a list: one line per error, each with an icon, the words and the danger colour.
 * Give the field `aria-describedby` with the same `errorId` and `aria-invalid="true"`,
 * so a screen reader reads the errors when the field gets focus.
 */
@Component({
  selector: 'app-field-error',
  imports: [Icon],
  template: `
    <ul class="field-errors" [id]="errorId()">
      @for (message of messages(); track message) {
        <li class="field-error">
          <app-icon name="alert" />
          <span>{{ message }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
    }

    .field-errors {
      display: grid;
      gap: var(--spacing-1);
      margin: var(--spacing-2) 0 0;
      padding: 0;
      list-style: none;
    }

    .field-error {
      display: flex;
      gap: var(--spacing-2);
      align-items: flex-start;
      font-size: var(--typography-label-font-size);
      font-weight: var(--typography-label-font-weight);
      line-height: var(--typography-label-line-height);
      color: var(--color-danger);
    }

    app-icon {
      // One line tall, so the icon stays beside the first line of a long message.
      width: calc(var(--typography-label-font-size) * var(--typography-label-line-height));
      height: calc(var(--typography-label-font-size) * var(--typography-label-line-height));
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldError {
  /** The id the field points to with `aria-describedby`. */
  readonly errorId = input.required<string>();
  /** The errors to list, in the order they are shown. */
  readonly messages = input.required<readonly string[]>();
}
