import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormField,
  FormRoot,
  TreeValidationResult,
  ValidationError,
  apply,
  form,
  readonly,
} from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { Banner } from '../../../../shared/ui/banner/banner';
import { FieldError } from '../../../../shared/ui/field-error/field-error';
import { PasswordField } from '../../../../shared/ui/password-field/password-field';
import { Spinner } from '../../../../shared/ui/spinner/spinner';
import { StickyActionBar } from '../../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { SIGN_IN_PATH } from '../../../../auth/auth.service';
import { normalizeEmail } from '../../../../shared/validation/contact-rules';
import { errorMessages } from '../../../../shared/validation/validation-messages';
import { SignUpService } from '../sign-up.service';
import { PASSWORD_HINT } from '../../../../shared/validation/password-rules';
import { SIGN_UP_ERROR, SignUpModel, signUpSchema } from '../sign-up-validators';

/** P-01 sign-up: "Create your account" with email and password, sent as one request. */
@Component({
  selector: 'app-sign-up-page',
  imports: [
    Banner,
    FieldError,
    FormField,
    FormRoot,
    PasswordField,
    RouterLink,
    Spinner,
    StickyActionBar,
  ],
  templateUrl: './sign-up-page.html',
  styleUrl: './sign-up-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignUpPage {
  private readonly signUpService = inject(SignUpService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formMessage = viewChild<Banner>('formMessage');

  protected readonly signInPath = SIGN_IN_PATH;
  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly emailErrorId = 'sign-up-email-error';
  protected readonly passwordHintId = 'sign-up-password-hint';
  protected readonly passwordErrorId = 'sign-up-password-error';
  protected readonly confirmPasswordErrorId = 'sign-up-confirm-password-error';

  protected readonly submitting = this.signUpService.submitting;
  /** A server answer for the whole form, such as "Too many attempts". */
  protected readonly formError = signal<string | null>(null);

  private readonly model = signal<SignUpModel>({ email: '', password: '', confirmPassword: '' });

  /** Signal Forms: the client rules, read-only while sending, and what Create account does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, signUpSchema);
      readonly(path, () => this.submitting());
    },
    {
      submission: {
        action: () => this.send(),
        onInvalid: () => {
          this.prepare();
          this.focusFirstError();
        },
      },
    },
  );

  /** Errors show after the first Create account; from then on they follow what is typed. */
  private readonly submitted = signal(false);

  /** The errors listed under each field: one per failed rule, shown from the first Create account on. */
  protected readonly emailErrors = computed(() =>
    this.submitted() ? errorMessages(this.form.email().errors()) : [],
  );
  protected readonly passwordErrors = computed(() =>
    this.submitted() ? errorMessages(this.form.password().errors()) : [],
  );
  protected readonly confirmPasswordErrors = computed(() =>
    this.submitted() ? errorMessages(this.form.confirmPassword().errors()) : [],
  );

  /**
   * Create account with a valid form: sends the request. Server errors for a field are returned to Signal Forms,
   * which shows them under the field until its value changes; a server error for the whole form is a danger banner that takes focus.
   */
  private async send(): Promise<TreeValidationResult> {
    this.prepare();
    const { email, password } = this.model();
    const result = await this.signUpService.signUp(email, password);
    if (this.destroyRef.destroyed) {
      return undefined;
    }
    switch (result.kind) {
      case 'fields': {
        const errors: ValidationError.WithFieldTree[] = [];
        if (result.email !== undefined) {
          errors.push({
            fieldTree: this.form.email,
            kind: SIGN_UP_ERROR.server,
            message: result.email,
          });
        }
        if (result.password !== undefined) {
          errors.push({
            fieldTree: this.form.password,
            kind: SIGN_UP_ERROR.server,
            message: result.password,
          });
        }
        (result.email === undefined ? this.form.password : this.form.email)().focusBoundControl();
        return errors;
      }
      case 'form':
        this.formError.set(result.message);
        afterNextRender(() => this.formMessage()?.focus(), { injector: this.injector });
        return undefined;
      case 'success':
      case 'busy':
        return undefined;
    }
  }

  /** Each Create account: trims the email, shows the errors from now on and clears the last form message. */
  private prepare(): void {
    const email = this.form.email().value;
    const trimmed = normalizeEmail(email());
    // Only when it changes: a new value drops an unedited server error.
    if (trimmed !== email()) {
      email.set(trimmed);
    }
    this.submitted.set(true);
    this.formError.set(null);
  }

  private focusFirstError(): void {
    const first = this.form.email().invalid()
      ? this.form.email
      : this.form.password().invalid()
        ? this.form.password
        : this.form.confirmPassword;
    first().focusBoundControl();
  }
}
