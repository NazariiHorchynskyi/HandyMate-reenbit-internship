import { ChangeDetectionStrategy, Component } from '@angular/core';

/** P-01 placeholder: the route the session handling sends signed-out users to. 1.3-T3 builds the screen. */
@Component({
  selector: 'app-sign-in-page',
  template: `
    <main>
      <h1>Sign in</h1>
      <p>The sign-in screen is coming soon.</p>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignInPage {}
