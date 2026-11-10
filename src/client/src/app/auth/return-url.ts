/** The longest return address accepted. A longer one is never a real screen of this app. */
export const MAX_RETURN_URL_LENGTH = 2000;

/** A fixed base for parsing: only the parsed origin is compared, so any valid origin works. */
const BASE_ORIGIN = 'http://return-url.invalid';

/** Pages that work without a session: returning to them after sign-in makes no sense (or loops). */
const SESSIONLESS_PAGES = ['sign-in', 'sign-up', 'reset-password'];

/** True when the text has a control character (U+0000 to U+001F, U+007F to U+009F): tab, newline, null, ... */
function hasControlCharacter(text: string): boolean {
  return [...text].some((character) => {
    const code = character.charCodeAt(0);
    return code <= 0x1f || (code >= 0x7f && code <= 0x9f);
  });
}

/**
 * The only validator of a "return here after sign-in" address (Design Note 1.3-T4). The address comes from the
 * URL, which anyone can edit, so it is checked when the sign-in link is built and again before navigating.
 *
 * Returns the address unchanged when it is an in-app path (one leading `/`, not `//`, no `\`, no control
 * characters, same origin when parsed, no outlet syntax `(` `)` in the path, at most 2000 characters, not the sign-in
 * or sign-up page, nor the reset password page of Story 1.4), otherwise null.
 */
export function toSafeReturnUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_RETURN_URL_LENGTH) {
    return null;
  }

  if (
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    hasControlCharacter(value)
  ) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(value, BASE_ORIGIN);
  } catch {
    return null;
  }

  if (parsed.origin !== BASE_ORIGIN) {
    return null;
  }

  // Parentheses in the path are the router's syntax for other outlets (`/(popup:x)`, `/more/(x:sign-in)`): navigating
  // to one that does not exist fails after sign-in, and `/sign-in(popup:x)` reads as the sign-in page. No page of this
  // app has them in its path (in the query or fragment they are harmless and allowed).
  if (/[()]/.test(parsed.pathname)) {
    return null;
  }

  return isSessionlessPage(parsed.pathname) ? null : value;
}

/** True for `/sign-in` and `/sign-up` and what the router reads as the same page (`/sign-in/`, `/sign-in;a=b`). */
function isSessionlessPage(pathname: string): boolean {
  const firstSegment = pathname.split('/').find((segment) => segment !== '') ?? '';
  let decoded: string;
  try {
    decoded = decodeURIComponent(firstSegment);
  } catch {
    return true;
  }

  return SESSIONLESS_PAGES.includes(decoded.split(';')[0]);
}
