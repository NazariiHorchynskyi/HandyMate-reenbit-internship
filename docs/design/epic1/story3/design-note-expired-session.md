# Design Note: handle an expired session (1.3-T4)
Story: [1.3-T4 handle an expired session](https://github.com/Reenbit/camp-2026-mmartsinko/issues/19) (Story 1.3 "Sign in, sign out and session handling")
Author: Andriy Kravchenko   Date: 2026-11-10

## 1. What this touches
Client only, no server change. Today every way of finding an expired session ends in `/sign-in` with no message and no return address, and `SignInService` always goes to `/` after sign-in.
- `auth/return-url.ts` (new): `toSafeReturnUrl(value)` returns an in-app path or null. Safe: one leading `/` (not `//`, no `\`, no control characters), same origin when parsed, at most 2000 characters, not `/sign-in` or `/sign-up`.
- `auth/auth.service.ts`: `signInUrlTree(...)` takes the screen and the reason; a "session ended" marker in `localStorage` for other tabs; `setSession` and `signOut` remove the marker.
- `auth/auth.guard.ts`: passes the URL being opened when a refresh is rejected. `auth/auth.interceptor.ts` needs no code change: it already calls `redirectToSignIn()`, which now adds the reason and the current URL (`router.url`).
- `features/auth/sign-in/`: the page shows the message for `reason=expired`; `SignInService` goes to the safe return address, else `/`.
- Not changed: sign-up, `guestGuard`, the server, sign-out (no message).

## 2. Data flow
1. Expired means the server rejected the refresh token (`refresh()` resolved `false`). No refresh token at all (never signed in, signed out, `/reset-password` falling through `**`) is not expiry: plain `/sign-in`, as today.
2. On rejection `refresh()` writes the marker and clears the tokens; the caller opens `/sign-in?reason=expired&returnUrl=<screen>`. The screen is the current URL for the interceptor and the URL being opened for the guard, checked by `toSafeReturnUrl` when the link is built.
3. Other tab: its `storage` listener sees the token gone. Marker present: the same redirect with its own current URL. Marker absent (sign-out): plain `/sign-in`, as today.
4. `/sign-in` with `reason=expired` shows an info banner: "Please sign in again. Your drafts are saved." Any other value shows nothing.
5. Successful sign-in: `SignInService` checks `returnUrl` again with `toSafeReturnUrl` (the check that protects), then `navigateByUrl(url ?? '/', { replaceUrl: true })`. `/` leads to `/more`.
6. `setSession` and `signOut` remove the marker, so an old one never turns a later sign-out into "expired".

## 3. Alternatives
- Where the screen travels. Query parameters (chosen): survive a reload and work in a link. Router state is lost on reload; a field in `AuthService` is lost on reload and not shared between tabs. Cost: anyone can edit the URL, so it is checked twice.
- How other tabs tell expiry from sign-out. A marker key next to the token (chosen): the `storage` listener exists, no new mechanism. `BroadcastChannel`: clearer, but one more thing to send and test, and a frozen tab misses it (1.3-T6, decision 3). Cost: the marker needs cleaning (step 6); blocked storage means no message in other tabs, accepted.
- When to remember the screen. Only after the server rejects the refresh (chosen, agreed 2026-11-10). Also without a token: people who never had a session would read "Please sign in again", and `/reset-password` would show it.

## 4. Chosen approach and why
The first option of each choice: query parameters, a storage marker, and expiry only on a rejected refresh. All three reuse what exists (`redirectToSignIn()`, the `storage` listener, the sign-in banner) and add one small file.

## 5. Risks and impact
- Open redirect: the address is checked when the link is built and again after sign-in; the second check counts, because the URL can be edited at any time.
- Loop with `guestGuard`: the token must be cleared before the redirect (1.3-T3, risk 4). It is today; a test keeps the order.
- What counts as "rejected": only `401` from `/api/auth/refresh` (the server's answer for an unknown, expired, revoked or used token). `400`, `403`, `408`, `429`, status 0 and 5xx keep the tokens and show nothing, so a rate limit or a proxy cannot sign the user out.
- Sign-out in another tab while this tab waits for the refresh lock: `refresh()` resolves `false` with no marker; the guard checks the marker and opens plain `/sign-in`.
- A crafted `returnUrl` with router outlet syntax (`/(popup:x)`) is refused by the validator; if a safe address still fails to open, sign-in falls back to `/`.
- A forged `reason=expired` shows one fixed sentence: harmless.
- The text promises saved drafts, but no drafts exist yet. It is the approved UX text; BA is asked (section 7).
- Shared files with 1.3-T8 (#78, not merged): `auth.service.ts`, the More page. Small conflicts; rebase after it lands.

Blast radius: the sign-in screen, the three detection paths, one new file.

## 6. How it will be verified
- Vitest: `toSafeReturnUrl` table (`/more`, `/more?x=1`, `//evil.com`, `https://evil.com`, `/\evil.com`, `javascript:`, `/sign-in`, empty, null, too long); `AuthService`: rejected refresh gives reason and screen, sign-out gives none; interceptor (before the request and after a `401`) and guard pass the screen; no token gives plain `/sign-in`; `storage` event with and without the marker; the page shows the banner only for `reason=expired`; `SignInService` returns to a safe address and falls back to `/` for an unsafe one. Deliberate breaks for each rule.
- Before the PR: `npm run check`, `npm audit --omit=dev`; `openapi.json` untouched.
- Manual check in Docker Compose (until 1.3-T8, sign-out and actions are called from the console): expiry by a broken refresh token and by `ExpiresAt` in `RefreshTokens` (`sqlcmd`), on reload and on `getProvider` from the console; sign out gives no message; two tabs; `/sign-in?returnUrl=https://evil.com` and `//evil.com` land on `/more`.

## 7. Technologies and questions for the BA/QA intern
Nothing new: Angular 22 router and signals, the shared banner, Vitest.

### Questions for the BA/QA intern
1. (Tanya, Marta) The message says drafts are saved, but drafts do not exist yet. Keep the approved text, or "Please sign in again." until autosave exists?

## 8. Estimate
**2 hours**  this task has no server part, but three detection paths, a validator and a two-tab browser check.


