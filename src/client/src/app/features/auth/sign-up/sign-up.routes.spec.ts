import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { AccessTokenResponse, AuthClient } from '../../../api/generated/api-client';
import { routes } from '../../../app.routes';
import { SignUpShell } from './sign-up-shell/sign-up-shell';

describe('sign-up routes', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        // The app's own routes, so the lazy /sign-up route is covered too.
        provideRouter(routes),
        provideLocationMocks(),
        { provide: AuthClient, useValue: { signUp: () => new Subject<AccessTokenResponse>() } },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function continueWith(email: string) {
    const input = document.querySelector<HTMLInputElement>('#sign-up-email')!;
    input.value = email;
    input.dispatchEvent(new Event('input'));
    document.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await harness.fixture.whenStable();
  }

  it('opens the email step at /sign-up', async () => {
    await harness.navigateByUrl('/sign-up', SignUpShell);

    expect(url()).toBe('/sign-up');
  });

  it('redirects a direct /sign-up/password to /sign-up, as there is no email yet', async () => {
    await harness.navigateByUrl('/sign-up/password');

    expect(url()).toBe('/sign-up');
    expect(document.querySelector('#sign-up-email')).not.toBeNull();
  });

  it('opens the password step once an email is given', async () => {
    await harness.navigateByUrl('/sign-up', SignUpShell);
    await continueWith('frank@x.com');

    expect(url()).toBe('/sign-up/password');
    expect(document.querySelector('#sign-up-password')).not.toBeNull();
  });

  it('titles the page after each step', async () => {
    await harness.navigateByUrl('/sign-up', SignUpShell);
    expect(TestBed.inject(Title).getTitle()).toBe('Sign up');

    await continueWith('frank@x.com');
    expect(TestBed.inject(Title).getTitle()).toBe('Create a password');
  });

  it('forgets the email when the user leaves sign-up', async () => {
    await harness.navigateByUrl('/sign-up', SignUpShell);
    await continueWith('frank@x.com');

    await harness.navigateByUrl('/');
    await harness.navigateByUrl('/sign-up/password');

    expect(url()).toBe('/sign-up');
    expect(document.querySelector<HTMLInputElement>('#sign-up-email')?.value).toBe('');
  });

  it('keeps the email for the browser Back button', async () => {
    // Listens to the browser history as the app does on start.
    TestBed.inject(Router).initialNavigation();
    await harness.navigateByUrl('/sign-up', SignUpShell);
    await continueWith('frank@x.com');
    expect(url()).toBe('/sign-up/password');

    TestBed.inject(Location).back();
    await new Promise((resolve) => setTimeout(resolve));
    await harness.fixture.whenStable();

    expect(url()).toBe('/sign-up');
    expect(document.querySelector<HTMLInputElement>('#sign-up-email')?.value).toBe('frank@x.com');
  });
});
