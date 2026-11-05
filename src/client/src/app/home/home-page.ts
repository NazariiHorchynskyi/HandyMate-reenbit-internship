import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Placeholder for the app home (P-03 Jobs) behind the auth guard. Story 1.6 builds the app shell. */
@Component({
  selector: 'app-home-page',
  template: `
    <main>
      <h1>Jobs</h1>
      <p>You are signed in.</p>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {}
