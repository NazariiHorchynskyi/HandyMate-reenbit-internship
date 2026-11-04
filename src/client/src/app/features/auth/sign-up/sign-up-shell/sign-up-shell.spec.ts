import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { AccessTokenResponse, AuthClient } from '../../../../api/generated/api-client';
import { SignUpFlow } from '../sign-up-flow';
import { SIGN_UP_ROUTES } from '../sign-up.routes';
import { SignUpShell } from './sign-up-shell';

describe('SignUpShell', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'sign-up', children: SIGN_UP_ROUTES }]),
        { provide: AuthClient, useValue: { signUp: () => new Subject<AccessTokenResponse>() } },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  function shell(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  it('shows step 1 with half of the progress bar and Back to sign-in', async () => {
    await harness.navigateByUrl('/sign-up', SignUpShell);

    expect(shell().querySelector('.step')?.textContent).toBe('Step 1 of 2');
    expect(shell().querySelectorAll('.segment.filled').length).toBe(1);
    expect(shell().querySelector('a[aria-label="Back"]')?.getAttribute('href')).toBe('/sign-in');
  });

  it('shows step 2 with the full progress bar and Back to step 1', async () => {
    await harness.navigateByUrl('/sign-up', SignUpShell);
    harness.routeDebugElement!.injector.get(SignUpFlow).setEmail('frank@x.com');
    await harness.navigateByUrl('/sign-up/password');
    await harness.fixture.whenStable();

    expect(shell().querySelector('.step')?.textContent).toBe('Step 2 of 2');
    expect(shell().querySelectorAll('.segment.filled').length).toBe(2);
    expect(shell().querySelector('a[aria-label="Back"]')?.getAttribute('href')).toBe('/sign-up');
  });

  it('keeps the progress bar away from screen readers', async () => {
    await harness.navigateByUrl('/sign-up', SignUpShell);

    expect(shell().querySelector('.progress')?.getAttribute('aria-hidden')).toBe('true');
  });
});
