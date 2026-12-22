import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthClient, AuthSessionResponse } from '../../../api/generated/api-client';
import { AuthService } from '../../../auth/auth.service';
import { DefaultTimeZoneNoticeService } from '../../../shared/time/default-time-zone-notice.service';
import { matchTimeZone } from '../../../shared/time/us-time-zones';
import { SignUpError, toSignUpError } from './sign-up-errors';

/** P-02 onboarding, right after sign-up only (Design Note 1.5-T2); sign-in goes to `/`. */
export const AFTER_SIGN_UP_PATH = '/onboarding';

export type SignUpResult = { readonly kind: 'success' } | { readonly kind: 'busy' } | SignUpError;

/** The browser's IANA time zone, e.g. `America/Chicago`, or undefined when it cannot tell. */
export function browserTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** Sends the one sign-up request and signs the new user in. */
@Injectable({ providedIn: 'root' })
export class SignUpService {
  private readonly authClient = inject(AuthClient);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly timeZoneNotice = inject(DefaultTimeZoneNoticeService);

  private readonly sending = signal(false);

  /** True while the sign-up request is on its way, and until the page after it is shown. */
  readonly submitting = this.sending.asReadonly();

  /**
   * Sends `POST /api/auth/sign-up` with the browser's time zone. Only one request is sent at a time.
   * On success the session is stored through `AuthService` (as after sign-in) and the app goes to P-02 onboarding, replacing
   * sign-up in the history.
   * The server stores Eastern Time when the zone matches no US one; Home then says so (BUG-040).
   * A failure is returned as field or form errors.
   */
  async signUp(email: string, password: string): Promise<SignUpResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    this.sending.set(true);
    const timeZoneId = browserTimeZone();
    let response: AuthSessionResponse;
    try {
      response = await firstValueFrom(this.authClient.signUp({ email, password, timeZoneId }));
    } catch (error) {
      this.sending.set(false);
      return toSignUpError(error);
    }

    this.auth.setSession(response);
    if (matchTimeZone(timeZoneId ?? '').defaulted) {
      this.timeZoneNotice.show();
    }
    try {
      // The button stays busy until the new page is shown.
      await this.router.navigateByUrl(AFTER_SIGN_UP_PATH, { replaceUrl: true });
    } finally {
      this.sending.set(false);
    }
    return { kind: 'success' };
  }
}
