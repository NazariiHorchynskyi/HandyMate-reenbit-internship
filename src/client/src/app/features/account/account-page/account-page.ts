import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../../auth/auth.service';
import { CurrentUserService } from '../../../auth/current-user.service';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { ChangePasswordForm } from '../change-password-form/change-password-form';

/**
 * P-26 Account (account_360): the sign-in email, read-only (changing it is out of the MVP, M30 D8), the Change password
 * card (Story 1.9) and Sign out. The title and Back are in the shell's screen header.
 */
@Component({
  selector: 'app-account-page',
  imports: [ChangePasswordForm, Spinner],
  templateUrl: './account-page.html',
  styleUrl: './account-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPage {
  private readonly auth = inject(AuthService);
  private readonly currentUser = inject(CurrentUserService);

  /** The sign-in email from `GET /api/me` (loaded by the shell); empty while it loads or when it could not be loaded. */
  protected readonly email = computed(() => this.currentUser.user()?.email ?? '');

  private readonly signingOutState = signal(false);

  /** True while the server is asked to end the session (at most 5 seconds), so the button is not clicked twice. */
  protected readonly signingOut = this.signingOutState.asReadonly();

  /**
   * Ends the session on this device: `AuthService.signOut()` revokes it, forgets the tokens and opens P-01 with no
   * message, which destroys the shell and with it the signed-in user and the banners (Design Note 1.3-T6).
   */
  protected async signOut(): Promise<void> {
    if (this.signingOutState()) {
      return;
    }
    this.signingOutState.set(true);
    try {
      await this.auth.signOut();
    } finally {
      // Normally the page is already gone (P-01 is open); this matters only if navigation was cancelled.
      this.signingOutState.set(false);
    }
  }
}
