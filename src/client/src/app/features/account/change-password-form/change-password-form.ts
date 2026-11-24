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
  FieldTree,
  FormField,
  FormRoot,
  TreeValidationResult,
  ValidationError,
  apply,
  form,
  readonly,
} from '@angular/forms/signals';
import { Banner } from '../../../shared/ui/banner/banner';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import { PasswordField } from '../../../shared/ui/password-field/password-field';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { CurrentUserService } from '../../../auth/current-user.service';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { PASSWORD_HINT } from '../../../shared/validation/password-rules';
import { errorMessages } from '../../../shared/validation/validation-messages';
import { ChangePasswordField } from '../change-password-errors';
import {
  CHANGE_PASSWORD_ERROR,
  ChangePasswordModel,
  EMPTY_CHANGE_PASSWORD,
  changePasswordSchema,
} from '../change-password-validators';
import { ChangePasswordService } from '../change-password.service';

/** The text of the toast after a change (EXPERIENCE.md P-26). */
export const PASSWORD_CHANGED_MESSAGE = 'Saved.';

/**
 * The Change password card of P-26 (Story 1.9, Design Note 1.9-T1): current password, new password, new password
 * again, then **Change password**.
 *
 * - Errors show after the first tap and then follow typing; the first field with an error takes the focus and no
 *   request is sent. The confirmation is checked here only and never sent.
 * - The server's field errors (a wrong current password) show under their field until it is edited.
 * - On success the new session is already stored (this device stays signed in): the fields are cleared and "Saved."
 *   is shown with the shell's toast.
 */
@Component({
  selector: 'app-change-password-form',
  imports: [Banner, FieldError, FormField, FormRoot, PasswordField, Spinner],
  providers: [ChangePasswordService],
  templateUrl: './change-password-form.html',
  styleUrl: './change-password-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePasswordForm {
  private readonly service = inject(ChangePasswordService);
  private readonly toast = inject(ToastService);
  private readonly currentUser = inject(CurrentUserService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formMessage = viewChild<Banner>('formMessage');

  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly titleId = 'change-password-title';
  protected readonly hintId = 'change-password-hint';
  protected readonly currentErrorId = 'change-password-current-error';
  protected readonly newErrorId = 'change-password-new-error';
  protected readonly confirmErrorId = 'change-password-confirm-error';

  protected readonly submitting = this.service.submitting;

  /**
   * The sign-in email, for the hidden username field: it lets a password manager tie the new password to the account.
   * Empty while it loads.
   */
  protected readonly username = computed(() => this.currentUser.user()?.email ?? '');

  /** The server's answer for the whole form, such as "Too many attempts…". */
  protected readonly formError = signal<string | null>(null);

  private readonly model = signal<ChangePasswordModel>(EMPTY_CHANGE_PASSWORD);

  /** Signal Forms: the client rules, read-only while sending, and what the button does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, changePasswordSchema);
      readonly(path, () => this.submitting());
    },
    {
      submission: {
        action: () => this.send(),
        onInvalid: () => {
          this.prepare();
          this.firstInvalid()?.().focusBoundControl();
        },
      },
    },
  );

  /** Errors show after the first tap; from then on they follow what is typed. */
  private readonly submitted = signal(false);

  protected readonly currentErrors = computed(() => this.visible(this.form.currentPassword));
  protected readonly newErrors = computed(() => this.visible(this.form.newPassword));
  protected readonly confirmErrors = computed(() => this.visible(this.form.confirmPassword));

  /** "Change password" with valid fields. Server errors for a field are returned to Signal Forms, which shows them. */
  private async send(): Promise<TreeValidationResult> {
    this.prepare();
    const { currentPassword, newPassword } = this.model();
    const result = await this.service.change(currentPassword, newPassword);
    if (result.kind === 'changed') {
      // The toast lives in the shell, which outlives this page: "Saved." shows also when the user has left meanwhile.
      this.toast.show(PASSWORD_CHANGED_MESSAGE);
    }
    if (this.destroyRef.destroyed) {
      return undefined;
    }
    switch (result.kind) {
      case 'changed':
        this.model.set(EMPTY_CHANGE_PASSWORD);
        this.submitted.set(false);
        return undefined;
      case 'fields': {
        const trees: Record<ChangePasswordField, FieldTree<string>> = {
          currentPassword: this.form.currentPassword,
          newPassword: this.form.newPassword,
        };
        const order: readonly ChangePasswordField[] = ['currentPassword', 'newPassword'];
        const errors: ValidationError.WithFieldTree[] = order.flatMap((field) => {
          const message = result.fields[field];
          return message === undefined
            ? []
            : [{ fieldTree: trees[field], kind: CHANGE_PASSWORD_ERROR.server, message }];
        });
        const first = order.find((field) => result.fields[field] !== undefined);
        if (first !== undefined) {
          trees[first]().focusBoundControl();
        }
        return errors;
      }
      case 'form':
        this.formError.set(result.message);
        afterNextRender(() => this.formMessage()?.focus(), { injector: this.injector });
        return undefined;
      case 'busy':
        return undefined;
    }
  }

  /** Each tap: shows the errors from now on and clears the last form message. */
  private prepare(): void {
    this.submitted.set(true);
    this.formError.set(null);
  }

  private firstInvalid(): FieldTree<string> | undefined {
    return [this.form.currentPassword, this.form.newPassword, this.form.confirmPassword].find(
      (field) => field().invalid(),
    );
  }

  private visible(field: FieldTree<string>): string[] {
    return this.submitted() ? errorMessages(field().errors()) : [];
  }
}
