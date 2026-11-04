import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FieldError } from '../../../../shared/ui/field-error/field-error';
import { Icon } from '../../../../shared/ui/icon/icon';
import { Spinner } from '../../../../shared/ui/spinner/spinner';
import { StickyActionBar } from '../../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { SignUpFormMessage } from '../form-message/form-message';
import { SIGN_UP_PATH, SignUpFlow } from '../sign-up-flow';
import { PASSWORD_HINT, fieldErrorMessage, passwordValidator } from '../sign-up-validators';

/** Step 2 of sign-up: "Create a password", then the sign-up request. */
@Component({
  selector: 'app-password-step',
  imports: [
    FieldError,
    Icon,
    ReactiveFormsModule,
    RouterLink,
    SignUpFormMessage,
    Spinner,
    StickyActionBar,
  ],
  templateUrl: './password-step.html',
  styleUrl: './password-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordStep {
  private readonly flow = inject(SignUpFlow);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly passwordInput =
    viewChild.required<ElementRef<HTMLInputElement>>('passwordInput');
  private readonly formMessage = viewChild(SignUpFormMessage);

  protected readonly signUpPath = SIGN_UP_PATH;
  protected readonly hint = PASSWORD_HINT;
  protected readonly hintId = 'sign-up-password-hint';
  protected readonly errorId = 'sign-up-password-error';

  protected readonly email = this.flow.email;
  protected readonly submitting = this.flow.submitting;
  protected readonly visible = signal(false);
  /** A server answer that belongs to the whole form, such as the D6 message or "Too many attempts". */
  protected readonly formError = signal<string | null>(null);

  protected readonly form = new FormGroup({
    password: new FormControl(this.flow.passwordDraft, {
      nonNullable: true,
      validators: [passwordValidator],
    }),
  });

  /** Errors show after the first Create account; from then on they follow what is typed. */
  private readonly submitted = signal(false);
  private readonly errors = signal<ValidationErrors | null>(this.form.controls.password.errors);
  protected readonly error = computed(() =>
    this.submitted() ? fieldErrorMessage(this.errors()) : null,
  );
  protected readonly describedBy = computed(() =>
    this.error() ? `${this.hintId} ${this.errorId}` : this.hintId,
  );

  constructor() {
    const password = this.form.controls.password;
    password.statusChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.errors.set(password.errors));
    password.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((value) => (this.flow.passwordDraft = value));

    afterNextRender(() => this.focusPassword());
  }

  protected toggleVisible(): void {
    this.visible.update((visible) => !visible);
  }

  protected async submit(): Promise<void> {
    if (this.submitting()) {
      return;
    }

    const password = this.form.controls.password;
    this.submitted.set(true);
    this.formError.set(null);

    if (password.invalid) {
      this.focusPassword();
      return;
    }

    const result = await this.flow.submit(password.value);
    // Success and an email error leave this step; its view is gone.
    if (this.destroyRef.destroyed) {
      return;
    }
    switch (result.kind) {
      case 'fields':
        // An email error has already taken the user back to step 1.
        if (result.email === undefined && result.password !== undefined) {
          password.setErrors({ server: result.password });
          this.focusPassword();
        }
        break;
      case 'form':
        this.formError.set(result.message);
        afterNextRender(() => this.formMessage()?.focus(), {
          injector: this.injector,
        });
        break;
      case 'success':
      case 'busy':
        break;
    }
  }

  private focusPassword(): void {
    this.passwordInput().nativeElement.focus();
  }
}
