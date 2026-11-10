# Design Note: handle an expired session (1.3-T4)
Story: [1.3-T4 handle an expired session](https://github.com/Reenbit/camp-2026-mmartsinko/issues/19) (Story 1.3 "Sign in, sign out and session handling")
Author: Andriy Kravchenko   Date: 2026-11-10

## 1. What this touches
Client only, no server change. Today every way of finding an expired session ends in `/sign-in` with no message and no return address, and `SignInService` always goes to `/` after sign-in. A signed-out user who opens a page (a saved link) also loses it. After this task: an expired session shows the message and returns to the screen; a signed-out user returns to the page they opened, with no message.
- `auth/return-url.ts` (new): `toSafeReturnUrl(value)` returns an in-app path or null. Safe: one leading `/` (not `//`, no `\`, no control characters), same origin when parsed, no `(` or `)` in the path (router outlet syntax such as `/(popup:x)`), at most 2000 characters, not `/sign-in`, `/sign-up` or `/reset-password` (Story 1.4: a page that works without a session).
- `auth/auth.service.ts`: `signInUrlTree(...)` takes the screen and the reason; a "session ended" marker in `localStorage` for other tabs, read through `hasSessionEnded()`; `setSession` and `signOut` remove the marker. A refresh counts as rejected only on `401` (`isRejectedByServer`; before, any 4xx).
- `auth/auth.guard.ts`: reads the URL being opened first and passes it to sign-in. The message (`reason=expired`) only when the marker says the server rejected the refresh; with no token, or after a sign-out in another tab, the page is passed with no message. `auth/auth.interceptor.ts` needs no code change: it already calls `redirectToSignIn()`, which now adds the reason and the current URL (`router.url`).
- `features/auth/sign-in/`: the page shows the message for `reason=expired`; `SignInService` goes to the safe return address, else `/`.
- `auth.service.ts` also leaves `/` out of `returnUrl` (sign-in goes there anyway).
- Not changed: sign-up, `guestGuard`, the server, sign-out (no message, no `returnUrl`).

## 2. Data flow
1. Expired means the server rejected the refresh token with `401` (`refresh()` resolved `false` and the marker is set). No refresh token at all (never signed in, signed out, a saved link) is not expiry: no message. The guard still passes the page being opened, so `/sign-in?returnUrl=<page>` returns there after sign-in. `/` and `/reset-password` are not remembered, so `/reset-password` falling through `**` gives plain `/sign-in`.
2. On rejection `refresh()` writes the marker and clears the tokens; the caller opens `/sign-in?reason=expired&returnUrl=<screen>`. The screen is the current URL for the interceptor and the URL being opened for the guard, checked by `toSafeReturnUrl` when the link is built.
3. Other tab: its `storage` listener sees the token gone. Marker present: the same redirect with its own current URL. Marker absent (sign-out): plain `/sign-in`, as today. After a deliberate sign-out the user is not sent back to the old page.
4. `/sign-in` with `reason=expired` shows an info banner: "Please sign in again. Your drafts are saved." Any other value shows nothing.
5. Successful sign-in: `SignInService` checks `returnUrl` again with `toSafeReturnUrl` (the check that protects), then `navigateByUrl(url ?? '/', { replaceUrl: true })`. `/` leads to `/more`.
6. `setSession` and `signOut` remove the marker, so an old one never turns a later sign-out into "expired".

## 3. Alternatives
- Where the screen travels. Query parameters (chosen): survive a reload and work in a link. Router state is lost on reload; a field in `AuthService` is lost on reload and not shared between tabs. Cost: anyone can edit the URL, so it is checked twice.
- How other tabs tell expiry from sign-out. A marker key next to the token (chosen): the `storage` listener exists, no new mechanism. `BroadcastChannel`: clearer, but one more thing to send and test, and a frozen tab misses it (1.3-T6, decision 3). Cost: the marker needs cleaning (step 6); blocked storage means no message in other tabs, accepted.
- When to remember the screen, and when to show the message. First version: both only after the server rejects the refresh (agreed 2026-11-10); a user with no token got plain `/sign-in` and then `/`. Changed the same day (author's decision, after the QA plan for 1.3 expected "a saved link while signed out → sign in → that page"): the screen is remembered also with no token (the guard knows the page being opened), and only the message stays tied to a rejected refresh, so people who never had a session do not read "Please sign in again". Cost: the address of a signed-out user carries `returnUrl` (checked twice, as always); sign-out stays plain.

## 4. Chosen approach and why
The first option of each choice: query parameters, a storage marker, and the message only on a rejected refresh (the screen is remembered also for a signed-out user). All three reuse what exists (`redirectToSignIn()`, the `storage` listener, the sign-in banner) and add one small file.

## 5. Risks and impact
- Open redirect: the address is checked when the link is built and again after sign-in; the second check counts, because the URL can be edited at any time.
- Loop with `guestGuard`: the token must be cleared before the redirect (1.3-T3, risk 4). It is today; a test keeps the order.
- What counts as "rejected": only `401` from `/api/auth/refresh` (the server's answer for an unknown, expired, revoked or used token). `400`, `403`, `408`, `429`, status 0 and 5xx keep the tokens and show nothing, so a rate limit or a proxy cannot sign the user out.
- Sign-out in another tab while this tab waits for the refresh lock: `refresh()` resolves `false` with no marker; the guard checks the marker and opens `/sign-in?returnUrl=<page>` with no message.
- A signed-out user opening an unknown URL gets `/sign-in?returnUrl=%2Fno-such-page`; after sign-in `**` sends them home. "Forgot password?" (`/reset-password`, no route until 1.4) stays plain `/sign-in`, because the validator refuses that page.
- A crafted `returnUrl` with router outlet syntax (`/(popup:x)`) is refused by the validator; if a safe address still fails to open, sign-in falls back to `/`.
- A forged `reason=expired` shows one fixed sentence: harmless.
- The text promises saved drafts, but no drafts exist yet. It is the approved UX text; BA is asked (section 7).
- 1.3-T8 (#78) is merged (PR #82) and this branch is rebased onto it. No text conflicts. One effect on tests: the signed-in shell now sends `GET /api/me` when it starts, so the route tests that open the shell answer it (`answerMe`). T8 also gives a real Sign out button on More, so the manual check no longer needs the console.

Blast radius: the sign-in screen, the three detection paths, one new file.

## 6. How it will be verified
- Vitest: `toSafeReturnUrl` table (`/more`, `/more?x=1`, `//evil.com`, `https://evil.com`, `/\evil.com`, `javascript:`, `/sign-in`, empty, null, too long); `AuthService`: rejected refresh gives reason and screen, sign-out gives none, `/` is not remembered; interceptor (before the request and after a `401`) and guard pass the screen; no token gives the page with no reason; `storage` event with and without the marker; the page shows the banner only for `reason=expired`; `SignInService` returns to a safe address and falls back to `/` for an unsafe one. Deliberate breaks for each rule.
- Before the PR: `npm run check`, `npm audit --omit=dev`; `openapi.json` untouched.
- Manual check in Docker Compose, after the rebase onto 1.3-T8 (done 2026-11-10, rebuilt stack, test account): expiry by `ExpiresAt` in `RefreshTokens` (`sqlcmd`) on reload, and by a broken token on an API call (`GET /api/me` through the app's `HttpClient`); the Sign out button gives no message; two tabs, for expiry and for sign-out; `returnUrl` values `https://evil.com`, `//evil.com`, `/\evil.com`, `javascript:alert(1)`, `/(popup:x)`, `/more/(x:sign-in)`, `/sign-in` and `/sign-up` all land on `/more`, and `/more?ok=1` is kept. After the saved-link change, checked again: a signed-out user opening `/more?x=1` gets `/sign-in?returnUrl=%2Fmore%3Fx%3D1` with no banner and returns to `/more?x=1`; `/more/company?tab=a` is remembered; `/` and `/reset-password` stay plain `/sign-in`; the Sign out button still gives plain `/sign-in`; expiry on reload still shows the banner. Not run in a browser: `429`, `408` and `400` on refresh (unit tests only). Sign-in is limited to 20 attempts per 15 minutes per IP, so many test sign-ins end in `429`.

## 7. Technologies and questions for the BA/QA intern
Nothing new: Angular 22 router and signals, the shared banner, Vitest.

### Questions for the BA/QA intern
1. (Tanya, Marta) The message says drafts are saved, but drafts do not exist yet. Keep the approved text, or "Please sign in again." until autosave exists?

## 8. Estimate
**2 hours**  this task has no server part, but three detection paths, a validator and a two-tab browser check.


