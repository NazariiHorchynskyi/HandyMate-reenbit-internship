import { AuthService } from './auth.service';

/**
 * The token to send after a refresh, or null (and P-01 opened) when the session has ended. The HTTP interceptor uses it
 * for a token known to be expired, and the live updates connection for each token it asks for (Design Note live updates
 * T2, decision 8): both share `AuthService`'s one refresh.
 */
export async function tokenAfterRefresh(auth: AuthService): Promise<string | null> {
  if (await auth.refresh()) {
    return auth.getLatestAccessToken();
  }

  await auth.redirectToSignIn();
  return null;
}
