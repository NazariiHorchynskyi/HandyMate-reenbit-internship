import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  output,
  signal,
  viewChild,
  ElementRef,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { Icon } from '../icon/icon';

/**
 * A password input with a Show/Hide button inside its right end, as a Signal Forms custom control:
 * `<app-password-field [formField]="form.password" inputId="…" />`. The form keeps `value`, `readonly`, `disabled`
 * and `touched` in sync, and `focusBoundControl()` reaches `focus()`.
 *
 * It owns the `<input>`, so native attributes set on the host (`id`, `aria-*`) do not reach it: the page passes the
 * input's `id`, the id of the errors under it and whether they are shown (`errorShown`, so the page decides when
 * errors appear, for example only after the first submit). The page sets the input's `autocomplete`:
 * `new-password` (the default) where the user chooses a password, `current-password` where they enter the one they have.
 */
@Component({
  selector: 'app-password-field',
  imports: [Icon],
  template: `
    <div class="password">
      <input
        #input
        class="input"
        [id]="inputId()"
        [type]="visible() ? 'text' : 'password'"
        [value]="value()"
        [readOnly]="readonly()"
        [disabled]="disabled()"
        [attr.autocomplete]="autocomplete()"
        autocapitalize="none"
        spellcheck="false"
        placeholder="************"
        [attr.aria-invalid]="errorShown() ? 'true' : null"
        [attr.aria-describedby]="describedBy()"
        (input)="value.set(input.value)"
        (blur)="touch.emit()"
      />
      <button class="toggle" type="button" [attr.aria-controls]="inputId()" (click)="toggle()">
        <app-icon [name]="visible() ? 'eye-off' : 'eye'" />
        {{ visible() ? 'Hide' : 'Show' }}<span class="visually-hidden"> password</span>
      </button>
    </div>
  `,
  styleUrl: './password-field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordField implements FormValueControl<string> {
  private readonly inputElement = viewChild.required<ElementRef<HTMLInputElement>>('input');

  /** What the user typed. */
  readonly value = model('');
  readonly readonly = input(false);
  readonly disabled = input(false);
  /** Kept in sync by the form; the field shows nothing for it. */
  readonly touched = input(false);
  /** The user left the field. */
  readonly touch = output<void>();

  /** The `id` of the `<input>`, for the page's `<label for>`. */
  readonly inputId = input.required<string>();
  /** The id of the page's hint under the field, listed in `aria-describedby`. */
  readonly hintId = input<string>();
  /** The id of the page's error list under the field. */
  readonly errorId = input<string>();
  /** What a password manager does with the field: offer a new password, or fill the saved one. */
  readonly autocomplete = input<'new-password' | 'current-password'>('new-password');
  /** True while the page shows errors under the field: the border turns red and the input points to them. */
  readonly errorShown = input(false);

  protected readonly visible = signal(false);

  protected readonly describedBy = computed(() => {
    const ids = [this.hintId(), this.errorShown() ? this.errorId() : undefined].filter(
      (id): id is string => id !== undefined && id !== '',
    );
    return ids.length > 0 ? ids.join(' ') : null;
  });

  focus(options?: FocusOptions): void {
    this.inputElement().nativeElement.focus(options);
  }

  protected toggle(): void {
    this.visible.update((visible) => !visible);
  }
}
