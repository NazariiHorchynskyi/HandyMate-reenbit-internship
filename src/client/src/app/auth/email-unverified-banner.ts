import { Provider, computed, inject } from '@angular/core';
import { APP_BANNER_SOURCES, AppBanner } from '../shared/ui/banner/app-banner';
import { CurrentUserService } from './current-user.service';

/** The banner of a user whose email is not verified yet, with the action that asks for a new link. */
export const EMAIL_UNVERIFIED_BANNER_ID = 'email-unverified';

/**
 * The banner source for "Confirm your email" (UX: Banner). It shows while `GET /api/me` says `emailVerified: false`,
 * and not while the user is loading or when the call failed. Provided next to `CurrentUserService` by `ProviderShell`.
 */
export const EMAIL_UNVERIFIED_BANNER_SOURCE: Provider = {
  provide: APP_BANNER_SOURCES,
  multi: true,
  useFactory: () => {
    const currentUser = inject(CurrentUserService);
    const banner: AppBanner = {
      id: EMAIL_UNVERIFIED_BANNER_ID,
      variant: 'warning',
      message: 'Confirm your email to send documents.',
      priority: 10,
      action: { label: 'Resend confirmation', run: () => currentUser.resendConfirmation() },
    };

    return computed(() => (currentUser.emailUnverified() ? banner : null));
  },
};
