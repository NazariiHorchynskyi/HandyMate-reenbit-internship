import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { FieldError } from '../../../../shared/ui/field-error/field-error';
import { StickyActionBar } from '../../../../shared/ui/sticky-action-bar/sticky-action-bar';
import { SIGN_IN_PATH, SIGN_UP_PASSWORD_PATH, SignUpFlow } from '../sign-up-flow';
import { emailValidator, fieldErrorMessage, normalizeEmail } from '../sign-up-validators';

/** Step 1 of sign-up: "What's your email?" */
@Component({
  selector: 'app-email-step',
  imports: [FieldError, ReactiveFormsModule, RouterLink, StickyActionBar],
  templateUrl: './email-step.html',
  styleUrl: './email-step.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmailStep {
  private readonly flow = inject(SignUpFlow);
  private readonly router = inject(Router);
  private readonly emailInput = viewChild.required<ElementRef<HTMLInputElement>>('emailInput');

  protected readonly signInPath = SIGN_IN_PATH;
  protected readonly errorId = 'sign-up-email-error';

  protected readonly form = new FormGroup({
    email: new FormControl(this.flow.email(), {
      nonNullable: true,
      validators: [emailValidator],
    }),
  });

  /** Errors show after the first Continue; from then on they follow what is typed. */
  private readonly submitted = signal(false);
  private readonly errors = signal<ValidationErrors | null>(null);
  protected readonly error = computed(() =>
    this.submitted() ? fieldErrorMessage(this.errors()) : null,
  );

  constructor() {
    const email = this.form.controls.email;
    email.statusChanges.pipe(takeUntilDestroyed()).subscribe(() => this.errors.set(email.errors));

    this.errors.set(email.errors);

    const serverError = this.flow.takeEmailError();
    if (serverError !== null) {
      this.submitted.set(true);
    }

    // Coming back from step 2 (Back, Change or a server error): continue in the email field.
    if (this.flow.hasEmail()) {
      afterNextRender(() => {
        // After the field is bound: binding re-runs the validators, which would drop an earlier server error.
        if (serverError !== null) {
          email.setErrors({ server: serverError });
        }
        this.focusEmail();
      });
    }
  }

  protected submit(): void {
    const email = this.form.controls.email;
    const trimmed = normalizeEmail(email.value);
    // Only when it changes: setValue re-runs the validators and would drop an unedited server error.
    if (trimmed !== email.value) {
      email.setValue(trimmed);
    }
    this.submitted.set(true);

    if (email.invalid) {
      this.focusEmail();
      return;
    }

    this.flow.setEmail(email.value);
    void this.router.navigateByUrl(SIGN_UP_PASSWORD_PATH);
  }

  private focusEmail(): void {
    this.emailInput().nativeElement.focus();
  }
}
