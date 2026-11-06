import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';

/**
 * Placeholder for the app home (P-03 Jobs) behind the auth guard. Story 1.6 builds the app shell.
 * The Sign out button lives here only until the P-26 Account screen exists (Story 1.9, Design Note 1.3-T6).
 */
@Component({
  selector: 'app-home-page',
  template: `
    <main>
      <h1>Jobs</h1>
      <p>You are signed in.</p>
      <button type="button" [disabled]="signingOut()" (click)="signOut()">Sign out</button>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  private readonly auth = inject(AuthService);

  /** True while the server is asked to end the session (at most 5 seconds), so the button is not clicked twice. */
  protected readonly signingOut = signal(false);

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
