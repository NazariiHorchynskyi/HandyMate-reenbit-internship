import { ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';
import { Icon } from '../../../../shared/ui/icon/icon';

/**
 * A server answer for the whole sign-up form, in words + icon + danger colour. It is announced (`role="alert"`)
 * and can take focus. Feature-local until the shared banner of 1.2-T4 exists; then it can switch to `banner-danger`.
 */
@Component({
  selector: 'app-sign-up-form-message',
  imports: [Icon],
  template: `
    <app-icon name="alert" />
    <p class="text">{{ message() }}</p>
  `,
  styles: `
    :host {
      display: flex;
      gap: var(--spacing-3);
      align-items: flex-start;
      margin-block-start: var(--spacing-5);
      padding: var(--spacing-4);
      border-radius: var(--rounded-md);
      color: var(--color-ink-primary);
      background-color: var(--color-danger-tint);
    }

    app-icon {
      color: var(--color-danger);
    }

    .text {
      margin: 0;
    }
  `,
  host: { role: 'alert', tabindex: '-1' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignUpFormMessage {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly message = input.required<string>();

  focus(): void {
    this.element.nativeElement.focus();
  }
}
