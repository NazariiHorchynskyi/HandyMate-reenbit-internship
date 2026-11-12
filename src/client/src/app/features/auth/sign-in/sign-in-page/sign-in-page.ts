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
import { toSignal } from '@angular/core/rxjs-interop';
import { FormField, FormRoot, apply, form, readonly } from '@angular/forms/signals';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Banner } from '../../../../shared/ui/banner/banner';
import { FieldError } from '../../../../shared/ui/field-error/field-error';
import { PasswordField } from '../../../../shared/ui/password-field/password-field';
import { Spinner } from '../../../../shared/ui/spinner/spinner';
import { StickyActionBar } from '../../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { errorMessages, normalizeEmail } from '../../shared/auth-validators';
import { SignInService } from '../sign-in.service';
import { SignInModel, signInSchema } from '../sign-in-validators';

/** The sign-up page, linked from "New here? Create an account". */
export const SIGN_UP_PATH = '/sign-up';

/** The reset password page (Story 1.4), linked from "Forgot password?". */
export const RESET_PASSWORD_PATH = '/reset-password';

/** P-01 sign-in: email and password, sent as one request. */
@Component({
  selector: 'app-sign-in-page',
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
  templateUrl: './sign-in-page.html',
  styleUrl: './sign-in-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPage {
  private readonly signInService = inject(SignInService);
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formMessage = viewChild<Banner>('formMessage');

  protected readonly signUpPath = SIGN_UP_PATH;
  protected readonly resetPasswordPath = RESET_PASSWORD_PATH;
  protected readonly emailErrorId = 'sign-in-email-error';
  protected readonly passwordErrorId = 'sign-in-password-error';

  private readonly queryParams = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });

  /** `?reason=expired`: the session ended, so say so (Design Note 1.3-T4). Any other value shows nothing. */
  protected readonly expired = computed(() => this.queryParams().get('reason') === 'expired');

  protected readonly submitting = this.signInService.submitting;
  /** The server's answer for the whole form, such as "Email or password is incorrect.". */
  protected readonly formError = signal<string | null>(null);
  /** The email has no account: the form message gets a "Create an account" link (1.4-T5). */
  protected readonly accountNotFound = signal(false);

  private readonly model = signal<SignInModel>({ email: '', password: '' });

  /** Signal Forms: the client rules, read-only while sending, and what Sign in does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, signInSchema);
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

  /** Errors show after the first Sign in; from then on they follow what is typed. */
  private readonly submitted = signal(false);

  protected readonly emailErrors = computed(() =>
    this.submitted() ? errorMessages(this.form.email().errors()) : [],
  );
  protected readonly passwordErrors = computed(() =>
    this.submitted() ? errorMessages(this.form.password().errors()) : [],
  );

  /**
   * Sign in with a valid form: sends the request. Every failure is one danger banner for the whole form that takes
   * focus; the fields are not marked. An email with no account adds a "Create an account" link to it (1.4-T5).
   */
  private async send(): Promise<undefined> {
    this.prepare();
    const { email, password } = this.model();
    const result = await this.signInService.signIn(
      email,
      password,
      this.queryParams().get('returnUrl'),
    );
    if (this.destroyRef.destroyed || result.kind !== 'failed') {
      return undefined;
    }

    this.formError.set(result.message);
    this.accountNotFound.set(result.accountNotFound === true);
    afterNextRender(() => this.formMessage()?.focus(), { injector: this.injector });
    return undefined;
  }

  /** Each Sign in: trims the email, shows the errors from now on and clears the last form message. */
  private prepare(): void {
    const email = this.form.email().value;
    const trimmed = normalizeEmail(email());
    if (trimmed !== email()) {
      email.set(trimmed);
    }
    this.submitted.set(true);
    this.formError.set(null);
    this.accountNotFound.set(false);
  }

  private focusFirstError(): void {
    (this.form.email().invalid() ? this.form.email : this.form.password)().focusBoundControl();
  }
}
