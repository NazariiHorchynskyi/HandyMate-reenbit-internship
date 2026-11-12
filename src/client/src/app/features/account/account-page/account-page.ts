import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AuthService } from '../../../auth/auth.service';
import { Spinner } from '../../../shared/ui/spinner/spinner';

/**
 * P-26 Account. For now only Sign out; Email and Change password come with Story 1.9.
 * The title and Back are in the shell's screen header.
 */
@Component({
  selector: 'app-account-page',
  imports: [Spinner],
  templateUrl: './account-page.html',
  styleUrl: './account-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountPage {
  private readonly auth = inject(AuthService);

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
