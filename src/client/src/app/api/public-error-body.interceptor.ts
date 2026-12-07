import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from './generated/api-client';

/** The public routes the Customer's page reads (4.7-T1). */
const PUBLIC_PATH_PREFIX = '/api/public/';

/**
 * Keeps the status of a failed public call whose body is not JSON (Design Note 4.7-T2, review fix): a 404 or 410 from a
 * proxy or gateway with an HTML page. The generated client parses the body of a 404 or 410 as JSON, so such a page
 * would fail as a `SyntaxError` with no status, and the Customer would see "Couldn't load." instead of "This link has
 * expired." or "This estimate was canceled.". The body is dropped instead, so the client throws a `SwaggerException`
 * with the status. JSON bodies, other routes and status 0 pass through untouched.
 */
export const publicErrorBodyInterceptor: HttpInterceptorFn = (request, next) => {
  const baseUrl = inject(API_BASE_URL, { optional: true }) ?? '';
  if (!request.url.startsWith(`${baseUrl}${PUBLIC_PATH_PREFIX}`)) {
    return next(request);
  }
  return next(request).pipe(
    catchError((error: unknown) => throwError(() => withoutForeignBody(error))),
  );
};

function withoutForeignBody(error: unknown): unknown {
  if (!(error instanceof HttpErrorResponse) || error.status === 0) {
    return error;
  }
  const type = error.headers.get('Content-Type') ?? '';
  if (/json/i.test(type)) {
    return error;
  }
  return new HttpErrorResponse({
    error: null,
    headers: error.headers,
    status: error.status,
    statusText: error.statusText,
    url: error.url ?? undefined,
  });
}
