import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpInterceptorFn,
  HttpRequest,
  HttpStatusCode,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, from, of, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../api/generated/api-client';
import { AuthService } from './auth.service';

/**
 * API calls that never carry an access token: they are how a session starts, continues or ends, and the calls the
 * page of a confirmation link makes (it is opened without a session, often on another device): confirming and asking
 * for a new link. `resend-confirmation` is not listed: it is authorized and needs the token.
 */
const SESSION_PATHS = [
  '/api/auth/sign-up',
  '/api/auth/sign-in',
  '/api/auth/refresh',
  '/api/auth/sign-out',
  '/api/auth/confirm-email',
  '/api/auth/resend-confirmation-by-link',
];

/**
 * The Customer's calls (the page of an Estimate link, 4.7-T2): they never carry the access token, and never refresh or
 * open sign-in, so a Provider who opens their own link with an old session on the device still sees the Estimate.
 */
const PUBLIC_PATH_PREFIX = '/api/public/';

/**
 * Adds the access token to API requests and keeps it fresh (Design Note 1.3-T2):
 * - refreshes first when the token is known to be expired;
 * - on `401` refreshes once and repeats the request once; parallel requests share one refresh (`AuthService`);
 * - when the refresh token is rejected, clears the session and opens P-01.
 * Requests to other sites, the calls in `SESSION_PATHS` and the public calls under `/api/public/` pass through untouched.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const baseUrl = inject(API_BASE_URL, { optional: true }) ?? '';

  if (!needsAccessToken(request.url, baseUrl)) {
    return next(request);
  }

  const accessToken = auth.getValidAccessToken();
  const tokenToSend: Observable<string | null> =
    accessToken !== null
      ? of(accessToken)
      : auth.hasRefreshToken()
        ? from(tokenAfterRefresh(auth))
        : // Signed out: send as is; a protected endpoint answers 401 and the caller handles it.
          of(null);

  return tokenToSend.pipe(
    switchMap((token) =>
      send(request, next, token).pipe(
        catchError((error: unknown) =>
          // Only a 401 for a request that carried a token means "this token no longer works".
          token !== null && isUnauthorized(error)
            ? retryAfterRefresh(request, next, auth, error)
            : throwError(() => error),
        ),
      ),
    ),
  );
};

function needsAccessToken(url: string, baseUrl: string): boolean {
  const apiPrefix = `${baseUrl}/api/`;
  if (!url.startsWith(apiPrefix)) {
    return false;
  }

  const path = url.slice(baseUrl.length).split('?')[0];
  return !SESSION_PATHS.includes(path) && !path.startsWith(PUBLIC_PATH_PREFIX);
}

function send(
  request: HttpRequest<unknown>,
  next: HttpHandlerFn,
  token: string | null,
): Observable<HttpEvent<unknown>> {
  return next(
    token === null ? request : request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }),
  );
}

/** The token to send after a refresh, or null (and P-01 opened) when the session has ended. */
async function tokenAfterRefresh(auth: AuthService): Promise<string | null> {
  if (await auth.refresh()) {
    return auth.getLatestAccessToken();
  }

  await auth.redirectToSignIn();
  return null;
}

/** One refresh and one repeat; a second 401 is returned to the caller, so there is no loop. */
function retryAfterRefresh(
  request: HttpRequest<unknown>,
  next: HttpHandlerFn,
  auth: AuthService,
  unauthorized: unknown,
): Observable<HttpEvent<unknown>> {
  return from(auth.refresh()).pipe(
    switchMap((refreshed) => {
      if (!refreshed) {
        void auth.redirectToSignIn();
        return throwError(() => unauthorized);
      }

      return send(request, next, auth.getLatestAccessToken());
    }),
  );
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === HttpStatusCode.Unauthorized;
}
