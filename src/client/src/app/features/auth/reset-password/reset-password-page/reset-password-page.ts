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
import {
  FormField,
  FormRoot,
  TreeValidationResult,
  ValidationError,
  form,
  readonly,
  validate,
} from '@angular/forms/signals';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FALLBACK_ERROR_MESSAGE } from '../../../../api/error-messages';
import { SIGN_IN_PATH } from '../../../../auth/auth.service';
import { Banner } from '../../../../shared/ui/banner/banner';
import { FieldError } from '../../../../shared/ui/field-error/field-error';
import { Icon } from '../../../../shared/ui/icon/icon';
import { PasswordField } from '../../../../shared/ui/password-field/password-field';
import { Spinner } from '../../../../shared/ui/spinner/spinner';
import { StickyActionBar } from '../../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { emailErrors } from '../../shared/auth-validators';
import { normalizeEmail } from '../../../../shared/validation/contact-rules';
import { errorMessages } from '../../../../shared/validation/validation-messages';
import {
  PASSWORD_HINT,
  SERVER_ERROR,
  confirmPasswordErrors,
  passwordErrors,
} from '../../../../shared/validation/password-rules';
import { ResetPasswordService } from '../reset-password.service';

/**
 * Where the page is: asking for the email (`request`), the link is sent (`sent`), checking the link from the email
 * (`checking`), asking for the new password (`newPassword`), the link does not work (`invalid`), or the link check
 * could not be made (`failed`).
 */
type Phase = 'request' | 'sent' | 'checking' | 'newPassword' | 'invalid' | 'failed';

/** The sign-up page, linked from "We couldn't find an account with that email." (1.4-T5). */
const SIGN_UP_PATH = '/sign-up';

interface ResetLink {
  readonly userId: string;
  readonly token: string;
}

/**
 * P-01 "Reset password": one public page for both ways in. Opened from "Forgot password?" it asks for the email and
 * sends the link; opened from the link in the email (`?userId=…&token=…`) it checks the link and asks for the new
 * password. The token is read once from the address, which is then cleaned, and lives only in this page: it is never
 * logged, stored or shown.
 */
@Component({
  selector: 'app-reset-password-page',
  imports: [
    Banner,
    FieldError,
    FormField,
    FormRoot,
    Icon,
    PasswordField,
    RouterLink,
    Spinner,
    StickyActionBar,
  ],
  templateUrl: './reset-password-page.html',
  styleUrl: './reset-password-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResetPasswordPage {
  private readonly service = inject(ResetPasswordService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formMessage = viewChild<Banner>('formMessage');
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly signInPath = SIGN_IN_PATH;
  protected readonly signUpPath = SIGN_UP_PATH;
  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly emailErrorId = 'reset-email-error';
  protected readonly passwordHintId = 'reset-password-hint';
  protected readonly passwordErrorId = 'reset-password-error';
  protected readonly confirmPasswordErrorId = 'reset-confirm-password-error';

  protected readonly submitting = this.service.submitting;
  protected readonly phase = signal<Phase>('request');
  /** The server's answer for the whole form, such as "Too many attempts…". */
  protected readonly formError = signal<string | null>(null);
  /** The email has no account: the form message gets a "Create an account" link (1.4-T5). */
  protected readonly accountNotFound = signal(false);
  /** Why the link check could not be made (phase `failed`). */
  protected readonly failureMessage = signal('');

  /** What the link in the address held, kept for the check and the save. It is dropped when the link is dead. */
  private link: ResetLink | null = null;

  private readonly requestModel = signal({ email: '' });
  /** `confirmPassword` is checked against `newPassword` on the client only, never sent. */
  private readonly passwordModel = signal({ newPassword: '', confirmPassword: '' });

  /** Signal Forms for "Send reset link": the shared email rule, read-only while sending. */
  protected readonly requestForm = form(
    this.requestModel,
    (path) => {
      validate(path.email, ({ value }) => emailErrors(value()));
      readonly(path, () => this.submitting());
    },
    {
      submission: {
        action: () => this.sendRequest(),
        onInvalid: () => {
          this.prepareRequest();
          this.requestForm.email().focusBoundControl();
        },
      },
    },
  );

  /**
   * Signal Forms for "Save password": the sign-up password rules, one error per unmet rule, and the confirmation must
   * equal the new password.
   */
  protected readonly passwordForm = form(
    this.passwordModel,
    (path) => {
      validate(path.newPassword, ({ value }) => passwordErrors(value()));
      validate(path.confirmPassword, ({ value, valueOf }) =>
        confirmPasswordErrors(value(), valueOf(path.newPassword)),
      );
      readonly(path, () => this.submitting());
    },
    {
      submission: {
        action: () => this.savePassword(),
        onInvalid: () => {
          this.preparePassword();
          (this.passwordForm.newPassword().invalid()
            ? this.passwordForm.newPassword
            : this.passwordForm.confirmPassword)().focusBoundControl();
        },
      },
    },
  );

  /** Errors show after the first submit of each form; from then on they follow what is typed. */
  private readonly requestSubmitted = signal(false);
  private readonly passwordSubmitted = signal(false);

  protected readonly emailErrors = computed(() =>
    this.requestSubmitted() ? errorMessages(this.requestForm.email().errors()) : [],
  );
  protected readonly passwordErrors = computed(() =>
    this.passwordSubmitted() ? errorMessages(this.passwordForm.newPassword().errors()) : [],
  );
  protected readonly confirmPasswordErrors = computed(() =>
    this.passwordSubmitted() ? errorMessages(this.passwordForm.confirmPassword().errors()) : [],
  );

  constructor() {
    // Read once: the page needs no later change of the address, and this keeps the token out of any signal.
    const params = this.route.snapshot.queryParamMap;
    if (!params.has('userId') && !params.has('token')) {
      return;
    }

    const userId = params.get('userId')?.trim() ?? '';
    const token = params.get('token') ?? '';
    // A link without its two values cannot work: no request, the same screen as a link the server refuses.
    if (userId === '' || token.trim() === '') {
      this.phase.set('invalid');
    } else {
      this.link = { userId, token };
      this.phase.set('checking');
      void this.checkLink();
    }

    // The same page instance stays: only the query goes, so a reload or Back shows the request form, never the token.
    afterNextRender(() => void this.router.navigate([], { replaceUrl: true }));
  }

  /** "Request a new link" and "Use a different email": an empty request form. */
  protected startOver(): void {
    this.link = null;
    this.requestModel.set({ email: '' });
    this.passwordModel.set({ newPassword: '', confirmPassword: '' });
    this.requestSubmitted.set(false);
    this.passwordSubmitted.set(false);
    this.show('request');
  }

  /** "Try again": checks the link again after a failure that was not the link's fault. */
  protected retry(): void {
    void this.checkLink();
  }

  /** "Send reset link" with a valid email. An email with no account stays on the form with a message (1.4-T5). */
  private async sendRequest(): Promise<undefined> {
    this.prepareRequest();
    const result = await this.service.request(this.requestModel().email);
    if (this.destroyRef.destroyed) {
      return undefined;
    }
    switch (result.kind) {
      case 'sent':
        this.show('sent');
        return undefined;
      case 'failed':
        this.showFormError(result.message);
        this.accountNotFound.set(result.accountNotFound === true);
        return undefined;
      case 'busy':
        return undefined;
    }
  }

  private async checkLink(): Promise<void> {
    const link = this.link;
    if (link === null) {
      return;
    }

    this.show('checking');
    const result = await this.service.check(link.userId, link.token);
    if (this.destroyRef.destroyed) {
      return;
    }
    switch (result.kind) {
      case 'valid':
        this.show('newPassword');
        return;
      case 'invalid':
        this.showInvalid();
        return;
      case 'failed':
        this.failureMessage.set(result.message);
        this.show('failed');
        return;
      case 'busy':
        // Another call of this app is still on its way: say so, and let the user try again.
        this.failureMessage.set(FALLBACK_ERROR_MESSAGE);
        this.show('failed');
        return;
    }
  }

  /**
   * "Save password" with a valid password. A server error for the field is returned to Signal Forms, which shows it
   * under the field until its value changes; a dead link is the "expired" screen; any other failure is a danger
   * banner that takes focus. The password is kept for every failure except a dead link.
   */
  private async savePassword(): Promise<TreeValidationResult> {
    this.preparePassword();
    const link = this.link;
    if (link === null) {
      this.showInvalid();
      return undefined;
    }

    const result = await this.service.reset(
      link.userId,
      link.token,
      this.passwordModel().newPassword,
    );
    if (this.destroyRef.destroyed) {
      return undefined;
    }
    switch (result.kind) {
      case 'fields': {
        const errors: ValidationError.WithFieldTree[] = [
          {
            fieldTree: this.passwordForm.newPassword,
            kind: SERVER_ERROR,
            message: result.newPassword,
          },
        ];
        this.passwordForm.newPassword().focusBoundControl();
        return errors;
      }
      case 'invalid':
        this.showInvalid();
        return undefined;
      case 'form':
        this.showFormError(result.message);
        return undefined;
      case 'success':
        // The password is changed and the user signed in: the page leaves now. If the navigation was refused it is
        // still here, and the used link and the typed password must not stay for a second "Save password", which
        // would show "link expired" although the password is already changed.
        this.link = null;
        this.passwordModel.set({ newPassword: '', confirmPassword: '' });
        this.passwordSubmitted.set(false);
        return undefined;
      case 'busy':
        return undefined;
    }
  }

  /** The link does not work: the typed password and the link's values are dropped. */
  private showInvalid(): void {
    this.link = null;
    this.passwordModel.set({ newPassword: '', confirmPassword: '' });
    this.passwordSubmitted.set(false);
    this.show('invalid');
  }

  /** A danger banner for the whole form, caused by the user's last action, so it takes focus. */
  private showFormError(message: string): void {
    this.formError.set(message);
    afterNextRender(() => this.formMessage()?.focus(), { injector: this.injector });
  }

  /** Shows another screen and puts focus on its heading, so the change is announced and the keyboard is not lost. */
  private show(phase: Phase): void {
    this.formError.set(null);
    this.accountNotFound.set(false);
    this.phase.set(phase);
    afterNextRender(() => this.heading()?.nativeElement.focus(), { injector: this.injector });
  }

  /** Each "Send reset link": trims the email, shows the errors from now on and clears the last form message. */
  private prepareRequest(): void {
    const email = this.requestForm.email().value;
    const trimmed = normalizeEmail(email());
    if (trimmed !== email()) {
      email.set(trimmed);
    }
    this.requestSubmitted.set(true);
    this.formError.set(null);
    this.accountNotFound.set(false);
  }

  /** Each "Save password": shows the errors from now on and clears the last form message. */
  private preparePassword(): void {
    this.passwordSubmitted.set(true);
    this.formError.set(null);
  }
}
