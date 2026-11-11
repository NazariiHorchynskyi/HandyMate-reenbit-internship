import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../auth/auth.service';
import { Icon } from '../../../shared/ui/icon/icon';
import { Spinner } from '../../../shared/ui/spinner/spinner';

export interface MoreRow {
  readonly label: string;
  readonly path: string;
}

export interface MoreSection {
  readonly heading: string;
  readonly rows: readonly MoreRow[];
}

/** Empty for now: Company profile, Tax and time zone and Account (1.7–1.9) add their rows. */
export const MORE_SECTIONS: readonly MoreSection[] = [];

@Component({
  selector: 'app-more-page',
  imports: [Icon, RouterLink, Spinner],
  templateUrl: './more-page.html',
  styleUrl: './more-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MorePage {
  private readonly auth = inject(AuthService);

  readonly sections = input<readonly MoreSection[]>(MORE_SECTIONS);

  /** True while the server is asked to end the session (at most 5 seconds), so the button is not clicked twice. */
  protected readonly signingOut = signal(false);

  /**
   * Ends the session: `AuthService.signOut()` revokes it, forgets the tokens and opens P-01, which destroys the shell
   * and with it the signed-in user and the banners.
   * The button lives here only until the P-26 Account screen exists (Story 1.9, Design Note 1.3-T6).
   */
  protected async signOut(): Promise<void> {
    this.signingOut.set(true);
    try {
      await this.auth.signOut();
    } finally {
      // Normally the page is already gone (P-01 is open); this matters only if navigation was cancelled.
      this.signingOut.set(false);
    }
  }
}
