import { TestBed } from '@angular/core/testing';
import { InMemorySignUpSession, SIGN_UP_SESSION } from './sign-up-session';

describe('SIGN_UP_SESSION', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('keeps the response in memory by default', () => {
    const response = {
      accessToken: 'token',
      accessTokenExpiresAt: '2026-11-05T13:00:00Z',
      refreshToken: 'refresh-token',
      refreshTokenExpiresAt: '2026-11-12T12:00:00Z',
    };

    TestBed.inject(SIGN_UP_SESSION).setSession(response);

    expect(TestBed.inject(InMemorySignUpSession).session()).toEqual(response);
  });

  it('writes nothing to browser storage', () => {
    TestBed.inject(SIGN_UP_SESSION).setSession({
      accessToken: 'token',
      accessTokenExpiresAt: '2026-11-05T13:00:00Z',
      refreshToken: 'refresh-token',
      refreshTokenExpiresAt: '2026-11-12T12:00:00Z',
    });

    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });
});
