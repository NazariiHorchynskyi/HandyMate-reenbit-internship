import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  WritableSignal,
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
import { CurrentUserService } from '../../../auth/current-user.service';
import { Banner } from '../../../shared/ui/banner/banner';
import { FieldError } from '../../../shared/ui/field-error/field-error';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { StickyActionBar } from '../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { errorMessages } from '../../../shared/validation/validation-messages';
import { OnboardingService } from '../onboarding.service';
import {
  ONBOARDING_ERROR,
  OnboardingModel,
  cleanBusinessName,
  onboardingSchema,
} from '../onboarding-validators';

/**
 * P-02 onboarding: "Set up your business" with the business name and the phone, Continue or Skip for now.
 * Outside the provider shell, so it provides its own `CurrentUserService` (the Provider id) and `OnboardingService`.
 */
@Component({
  selector: 'app-onboarding-page',
  imports: [Banner, FieldError, FormField, FormRoot, Spinner, StickyActionBar],
  providers: [CurrentUserService, OnboardingService],
  templateUrl: './onboarding-page.html',
  styleUrl: './onboarding-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OnboardingPage {
  private readonly onboardingService = inject(OnboardingService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly formMessage = viewChild<Banner>('formMessage');

  protected readonly businessNameErrorId = 'onboarding-business-name-error';
  protected readonly phoneErrorId = 'onboarding-phone-error';

  protected readonly submitting = this.onboardingService.submitting;
  /** A server answer for the whole form, such as "Cannot reach the server". */
  protected readonly formError = signal<string | null>(null);

  private readonly model = signal<OnboardingModel>({ businessName: '', phone: '' });

  /** Signal Forms: the client rules, read-only while sending, and what Continue does. */
  protected readonly form = form(
    this.model,
    (path) => {
      apply(path, onboardingSchema);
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

  /** Errors show after the first Continue; from then on they follow what is typed. Skip for now never sets it. */
  private readonly submitted = signal(false);

  protected readonly businessNameErrors = computed(() =>
    this.submitted() ? errorMessages(this.form.businessName().errors()) : [],
  );
  protected readonly phoneErrors = computed(() =>
    this.submitted() ? errorMessages(this.form.phone().errors()) : [],
  );

  /** Skip for now: no validation, no request. */
  protected skip(): void {
    void this.onboardingService.skip();
  }

  /**
   * Continue with a valid form: sends the save. Server errors for a field are returned to Signal Forms, which shows
   * them under the field until its value changes; a server error for the whole form is a danger banner that takes focus.
   */
  private async send(): Promise<TreeValidationResult> {
    this.prepare();
    const { businessName, phone } = this.model();
    const result = await this.onboardingService.complete(businessName, phone);
    if (this.destroyRef.destroyed) {
      return undefined;
    }
    switch (result.kind) {
      case 'fields': {
        const errors: ValidationError.WithFieldTree[] = [];
        if (result.businessName !== undefined) {
          errors.push({
            fieldTree: this.form.businessName,
            kind: ONBOARDING_ERROR.server,
            message: result.businessName,
          });
        }
        if (result.phone !== undefined) {
          errors.push({
            fieldTree: this.form.phone,
            kind: ONBOARDING_ERROR.server,
            message: result.phone,
          });
        }
        (result.businessName === undefined
          ? this.form.phone
          : this.form.businessName)().focusBoundControl();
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

  /** Each Continue: cleans the name and trims the phone, shows the errors from now on and clears the last form message. */
  private prepare(): void {
    const clean = (value: WritableSignal<string>, change: (value: string) => string) => {
      const cleaned = change(value());
      // Only when it changes: a new value drops an unedited server error.
      if (cleaned !== value()) {
        value.set(cleaned);
      }
    };
    clean(this.form.businessName().value, cleanBusinessName);
    clean(this.form.phone().value, (value) => value.trim());
    this.submitted.set(true);
    this.formError.set(null);
  }

  private focusFirstError(): void {
    (this.form.businessName().invalid()
      ? this.form.businessName
      : this.form.phone)().focusBoundControl();
  }
}
