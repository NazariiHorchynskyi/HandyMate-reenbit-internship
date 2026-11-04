import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Icon } from '../icon/icon';

/**
 * The error line under a field: an icon, the words and the danger colour.
 * Give the field `aria-describedby` with the same `errorId` and `aria-invalid="true"`,
 * so a screen reader reads the error when the field gets focus.
 */
@Component({
  selector: 'app-field-error',
  imports: [Icon],
  template: `
    <p class="field-error" [id]="errorId()">
      <app-icon name="alert" />
      <span>{{ message() }}</span>
    </p>
  `,
  styles: `
    :host {
      display: block;
    }

    .field-error {
      display: flex;
      gap: var(--spacing-2);
      align-items: flex-start;
      margin-block: var(--spacing-2) 0;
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
  readonly message = input.required<string>();
}
