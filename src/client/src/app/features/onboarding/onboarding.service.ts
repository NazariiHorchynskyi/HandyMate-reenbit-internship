import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { NETWORK_ERROR_MESSAGE } from '../../api/error-messages';
import { ProvidersClient } from '../../api/generated/api-client';
import { CurrentUserService } from '../../auth/current-user.service';
import { OnboardingError, toOnboardingError } from './onboarding-errors';

/** Where Continue and Skip for now go: `/`, which opens the first tab, Home, with "Welcome, {business name}." (Design Note 1.5-T2). */
export const AFTER_ONBOARDING_PATH = '/';

export type OnboardingResult =
  { readonly kind: 'success' } | { readonly kind: 'busy' } | OnboardingError;

/**
 * Saves P-02 or skips it (Design Note 1.5-T2). Not in root: the onboarding page provides it next to its own
 * `CurrentUserService`, which gives the Provider id from `GET /api/me`.
 */
@Injectable()
export class OnboardingService {
  private readonly providersClient = inject(ProvidersClient);
  private readonly currentUser = inject(CurrentUserService);
  private readonly router = inject(Router);

  private readonly sending = signal(false);

  /** True while the save is on its way, and until the page after it is shown. */
  readonly submitting = this.sending.asReadonly();

  /**
   * Sends `POST /api/providers/{id}/onboarding`. Only one request is sent at a time.
   * On success the app goes to `/`, replacing onboarding in the history. A failure is returned as field or form errors.
   */
  async complete(businessName: string, phone: string): Promise<OnboardingResult> {
    if (this.sending()) {
      return { kind: 'busy' };
    }

    this.sending.set(true);
    try {
      const providerId = await this.providerId();
      if (providerId === null) {
        return { kind: 'form', message: NETWORK_ERROR_MESSAGE };
      }

      try {
        await firstValueFrom(
          this.providersClient.completeOnboarding(providerId, { businessName, phone }),
        );
      } catch (error) {
        return toOnboardingError(error);
      }

      // The button stays busy until the new page is shown.
      await this.router.navigateByUrl(AFTER_ONBOARDING_PATH, { replaceUrl: true });
      return { kind: 'success' };
    } finally {
      this.sending.set(false);
    }
  }

  /** Skip for now: no request, the profile stays empty. Does nothing while a save is on its way. */
  async skip(): Promise<void> {
    if (this.sending()) {
      return;
    }
    await this.router.navigateByUrl(AFTER_ONBOARDING_PATH, { replaceUrl: true });
  }

  /** The id from `/api/me`; when it has not answered yet (or failed), asks once more. Null when there is still none. */
  private async providerId(): Promise<string | null> {
    const known = this.currentUser.user()?.providerId;
    if (known) {
      return known;
    }
    await this.currentUser.reload();
    return this.currentUser.user()?.providerId || null;
  }
}
