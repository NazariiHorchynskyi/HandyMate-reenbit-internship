---
inputDocuments:
  - '_bmad-output/planning-artifacts/epics.md' # Story 1.3, last criterion: Sign out on P-26 → session ends → P-01 (FR1); read from origin/main
  - '_bmad-output/planning-artifacts/ux-designs/ux-camp-2026-mmartsinko-2026-10-27/EXPERIENCE.md' # P-26 Account: "Password, sign out"
  - '_bmad-output/planning-artifacts/qa-templates/test-plan-template.md' # rows 1.3 and 1.9, "Security basics", risk R1: after sign out, Back shows no data
  - '_bmad-output/planning-artifacts/#2_Client meeting notes_2026.11.05.md' # 00:04:35–00:05:48 Andriy Sova: revoking refresh tokens is crucial; 00:24:47 Tetiana Novik: sign out leaves "the session on the device" (decision 2)
  - '_bmad-output/planning-artifacts/Decisions_meeting_2026.10.30.md' # D4: access token 1–2 hours, refresh token one week at most (risk 1)
  - 'docs/design/epic1/story3/design-note-session-token.md' # 1.3-T2: refresh token table, families, rotation; lists sign-out as a follow-up
# Also used: the task prompt for 1.3-T6 (scope and the six decisions to call out) and
# 'Epic 1 changes_2026.11.03.pdf' (Story 1.9: the Account screen keeps password change and sign out);
# both are in the camp folder outside the repo, so the facts taken from them are quoted above and in this note.
---

# Design Note: sign out (1.3-T6)
Story: [1.3-T6 sign out](https://github.com/Reenbit/camp-2026-mmartsinko/issues/21) (Story 1.3 "Sign in, sign out and session handling")
Author: Roman Melnychuk   Date: 2026-11-06
Status: approved by Roman on 2026-11-06 (all six decisions, including the guard change in risk 5). Implemented on branch `task/sign-out-#21` from `feature/1.3-sign-in` (1.3-T2 merged there: PR #60 server, PR #61 client); in review.
Progress: all four steps done: step 1 (`SignOutCommandHandler`, the revocation reason on `RevokeFamilyAsync`, unit tests), step 2 (`POST /api/auth/sign-out`, integration tests, regenerated `openapi.json` and client), step 3 (client: `AuthService.signOut()`, the `storage` listener, guard, interceptor, Vitest), step 4 (the Sign out button on the home placeholder page). Results of the checks are in section 5.

Issue text: the issue has no description yet. Scope taken from Story 1.3 and from the task prompt (below).

Sources:
- Story 1.3 in `epics.md`: "**Given** I am signed in **When** I tap **Sign out** on P-26 Account **Then** my session ends and I see P-01 (FR1)".
- P-26 Account in `EXPERIENCE.md`: "Password, sign out".
- `qa-templates/test-plan-template.md`: row 1.3 ("Sign out → P-01"; "browser Back after sign out shows no data"), "Security basics" and risk R1 ("after sign out, Back shows no data").
- `#2_Client meeting notes_2026.11.05.md` (Andriy Sova, 00:04:35–00:05:48): revoking refresh tokens is "a really crucial part"; a refresh token that is still valid must not keep working; keep track of all refresh tokens in a table. Tetiana Novik presenting the Account screen (00:24:47): "the button sign out, to leave the session on the device and to return to the sign-in screen".
- The 1.3-T2 Design Note (`design-note-session-token.md`), which lists sign-out as a follow-up, and its code.

## 1. What this touches
Starting point (after 1.3-T2): the server stores refresh tokens (SHA-256 hash, `FamilyId` = one sign-in) and has `IRefreshTokenStore.RevokeFamilyAsync` (called only on reuse detection) and `RevokeAllAsync` (no caller). The client has `AuthService.clear()` (forgets both tokens in this tab) and `redirectToSignIn()`, but nothing calls the server, and other tabs keep their access token in memory.

Server:
- `ServiceProvider.Application`:
  - `Auth/SignOut/SignOutCommand` (`RefreshToken`, `ToString` without the token) + `SignOutCommandHandler`: finds the token with `IRefreshTokenStore.FindAsync` and revokes its family. Returns nothing: every input ends the same way (decision 1). Registered in `DependencyInjection` like the other handlers (no MediatR).
  - `IRefreshTokenStore.RevokeFamilyAsync` gets a reason (`RefreshTokenRevocationReason.ReuseDetected` / `SignOut`), because today it always logs the warning "A used refresh token was presented again", which would be wrong for a normal sign-out. The redeemer passes `ReuseDetected`; nothing else changes for it.
- `ServiceProvider.Infrastructure`:
  - `RefreshTokenStore.RevokeFamilyAsync`: logs the warning only for `ReuseDetected`; for `SignOut` an information message with the family id and the count (ids only, never a token).
  - No new table or migration: `RevokedAt` already exists.
- `ServiceProvider.Api`:
  - `AuthController`: `POST /api/auth/sign-out`, `[AllowAnonymous]`, body `Dto/SignOutRequest` (`refreshToken`, `ToString` without the token, like `RefreshRequest`), always `204 No Content`.
  - `AuthenticationTests`: `api/auth/sign-out` added to the anonymous endpoints list and to the "answers without a token" theory.
  - No new error code. `openapi.json` and the NSwag client regenerated.

Client (`src/client/src/app/`):
- `auth/auth.service.ts`: `signOut()`: sends the stored refresh token to `/api/auth/sign-out` (through the `HttpBackend` client, like refresh, so the interceptor never tries to refresh it), with a 5-second timeout; then, whatever the answer, `clear()` and navigate to `/sign-in` with `replaceUrl: true`. It first waits for a refresh already running in this tab and then works inside the refresh Web Lock (section 2). Also listens to the `storage` event: when the shared refresh token is gone, a tab that was signed in forgets its access token and opens `/sign-in` (decision 3).
- `auth/auth.interceptor.ts`: `/api/auth/sign-out` added to `SESSION_PATHS` (it never carries an access token).
- `auth/auth.guard.ts`: also requires a stored refresh token. Today a valid access token in memory is enough, so a tab that missed the `storage` event could still open pages for up to an hour after sign-out in another tab.
- `home/home-page.ts`: a **Sign out** button on the placeholder home page (disabled while signing out). P-26 Account comes with Story 1.9 (next week); the button moves there then. Told to the team in the PR.
- `api/generated/api-client.ts` regenerated.

Not in scope:
- Signing out other devices (`RevokeAllAsync`): after a password change (Story 1.9) and after a password reset (Story 1.4).
- The P-26 Account screen (1.9) and the real P-01 sign-in screen (1.3-T3, #18).
- Making the access token itself stop working before its 1 hour ends (section 5, risk 1).

## 2. Data flow
**Sign-out on the server** (`POST /api/auth/sign-out` `{ refreshToken }`, anonymous, not rate limited):
1. `SignOutCommandHandler`: an empty or too long token (`RefreshTokenRedeemer.IsWellFormed`) → done, no database call.
2. `IRefreshTokenStore.FindAsync(token)` (SHA-256, unique index). Not found → done.
3. Found, **in any state** (valid, used, expired or already revoked) → `RevokeFamilyAsync(familyId, now, SignOut)`: one `UPDATE RefreshTokens SET RevokedAt = @now WHERE FamilyId = @f AND RevokedAt IS NULL`. Every token of that sign-in, including ones rotated from the sent token, stops working. Already revoked → 0 rows, nothing changes.
4. Always `204 No Content`. No body, so there is nothing to compare between cases.

Why "any state": if another tab refreshed a second ago, the token this tab sends is already used; revoking by family still kills the new one. And a used token can only come from this sign-in, so revoking its family never touches another device.

**Sign-out on the client** (button on the home page):
1. `AuthService.signOut()`; a second click while it runs reuses the same promise.
2. Wait for a refresh already running in this tab, then take the refresh Web Lock (`serviceProvider.refresh`, from 1.3-T2) for steps 3–4. Found while writing the client: without this, a refresh that answers after `clear()` stores a new token and signs the user back in. Inside the lock no tab can refresh, and the token read in step 3 is the newest one. Without Web Locks (old browsers) the server still revokes the whole family, so a token stored by such a late refresh no longer works.
3. Read the refresh token. If there is one, `POST /api/auth/sign-out` with it; wait at most 5 seconds. Any answer, error or timeout → go on (decision 4).
4. `clear()`: access token out of memory, refresh token out of `localStorage`.
5. `router.navigateByUrl('/sign-in', { replaceUrl: true })`.

**Other tabs** (same browser, same origin):
1. Step 4 removes `serviceProvider.refreshToken`; the browser fires a `storage` event in every other tab (`key` = that key, `newValue` = null).
2. Each tab checks storage itself: if the refresh token is gone and the tab was signed in, it forgets the access token and navigates to `/sign-in` with `replaceUrl: true`. A refreshed token or another key leaves the token in place, so nothing happens; a tab already on P-01 stays. The event's key is not checked: storage decides, which also covers another tab clearing all of storage.
3. A tab that was frozen or in the background and missed the event: its next navigation goes through the guard, which now finds no refresh token → `/sign-in`; its next API request gets `401` when the access token expires, the refresh finds no token → `/sign-in`.

**Back after sign-out**: Back is a router navigation inside the app, so the guard runs again for `''`: no refresh token → `/sign-in`. The home component was destroyed, and the access token is gone from memory, so no data is left to show. `replaceUrl` keeps the history short (Back from P-01 does not land on the protected page first).

| Case | Status | Body |
|---|---|---|
| Valid token | 204 | none |
| Unknown, expired, used or revoked token | 204 | none |
| Empty, missing or too long token | 204 | none |
| Unreadable JSON | 400 | `validation.failed` (existing handler) |

## 3. Alternatives
### Decision 1: what the endpoint takes, and whether it needs a valid access token
#### Option A: anonymous, refresh token in the body (like `/refresh`)
- Pros: works when the access token has just expired (no refresh first, which would rotate and then revoke); the refresh token is exactly what must be revoked; it proves the caller had this session (256 bits, cannot be guessed); same shape as `/refresh`, so the client code is the same.
- Cons: one more anonymous endpoint (added to the anonymous test on purpose).

#### Option B: access token required, plus the refresh token in the body
- Pros: also checks that the refresh token belongs to the user in the access token.
- Cons: with an expired access token the client must refresh first and then sign out; a user offline for over an hour has a harder sign-out; adds nothing a 256-bit token does not already prove.

#### Option C: access token only, server revokes every refresh token of the user
- Pros: no token in the body.
- Cons: signs out every device (decision 2); fails with an expired access token.

Same answer for every input (`204`): it does not reveal whether a token exists or was valid, and signing out twice is fine. `404`/`401` for an unknown token would add nothing for the client, which signs out locally anyway.

### Decision 2: revoke this device's family or every session of the user
- **Family (this sign-in):** matches Tanya's presentation of the Account screen at the client meeting on 2026-11-05 (00:24:47: "to leave the session on the device") and Story 1.3 ("my session ends"). One family = one browser, because all tabs share the refresh token in `localStorage`. The phone stays signed in when the Provider signs out on a shared office computer.
- **All sessions (`RevokeAllAsync`):** safer after a password leak, but that is the password change (1.9) and reset (1.4) flow. On a normal sign-out it would sign the phone out too, which the user does not expect.

### Decision 3: how other tabs learn about the sign-out
- **`storage` event on the refresh token key:** the browser sends it already when `clear()` removes the key; no extra message to send; supported everywhere, including older Safari; it also fires when a tab's refresh is rejected and it clears the token, which is also "signed out". Cons: does not fire in the same tab (not needed) and only for `localStorage` (where the token is today).
- **`BroadcastChannel('auth')`:** an explicit `signed-out` message. Pros: clearer intent; works if the token later moves to an HttpOnly cookie (decision 1 of 1.3-T2), where there is no storage event. Cons: one more thing to send and test now; Safari 15.4+.
- **Polling storage:** simple, but wasteful and late.

### Decision 4: the server cannot be reached
- **Clear locally anyway, with a 5-second timeout:** the user is always signed out on this device at once; the button never hangs on a bad phone connection. Cost: the refresh token stays valid on the server until it expires (at most 7 days) or is reused (reuse detection revokes it). Nobody can use it without a copy: it is gone from this browser.
- **Block sign-out until the server answers:** the token is surely revoked, but on a bad connection the user cannot sign out at all, which is worse on a shared device.
- **Keep a "to revoke" token and retry on the next app start:** revokes later, but keeps the very token we want gone in storage, and adds a queue for a rare case. Possible follow-up if QA finds it matters.

### Decision 5: rate limiting
- **No limit, like `/refresh`:** the token cannot be guessed (256 bits); a call costs one indexed read and at most one `UPDATE`; it answers `204` either way, so there is nothing to learn by repeating it.
- **The `sign-in` policy:** sign-out calls would use up the same counter, so signing out and in a few times on a shared office IP could block sign-in.
- **Its own policy:** possible, but protects nothing specific. A general per-IP limit for all endpoints is a separate hosting topic (1.1-T7).

### Decision 6: making sure Back shows no data
- **Guard plus `replaceUrl`, no reload:** the guard already runs on Back; requiring a stored refresh token in the guard closes the gap where an access token was still in memory. No data endpoint exists yet; when Story 1.5+ adds them, their stores must be cleared in `signOut()` (noted in section 5).
- **Full page reload to `/sign-in` (`location.assign`):** wipes every in-memory state for sure, including future data stores. Cons: slower, the whole app reloads, and the browser's back/forward cache could still show the old page on some browsers.
- **`Cache-Control: no-store` on all API responses:** keeps API data out of the browser cache. Useful when data endpoints arrive; today only token responses exist and they already send it. Proposed as a follow-up for the first data endpoint, not here.

## 4. Chosen approach and why
- **Decision 1: Option A**, anonymous `POST /api/auth/sign-out` with the refresh token, always `204`.
- **Decision 2: revoke the family** (this device); other devices stay signed in.
- **Decision 3: the `storage` event**, because the key is already removed and it needs no new mechanism; if the token moves to a cookie, this changes to `BroadcastChannel` together with `TokenStorage`.
- **Decision 4: clear locally anyway**, after at most 5 seconds of waiting.
- **Decision 5: no rate limit**, same as `/refresh`.
- **Decision 6: guard plus `replaceUrl`**; the guard also requires a stored refresh token.
- **Button on the home placeholder page** until P-26 Account exists (Story 1.9).

## 5. Risks and impact
1. **The access token works up to 1 hour after sign-out.** JWTs are checked without a database call, so revoking the refresh token does not stop an access token that was copied before sign-out. The client forgets it at once. Making it stop earlier needs a deny list of `jti` values checked on every request; not in this task (D4 allows 1–2 hours; 1.3-T2 chose 1 hour and already noted that sign-out cannot cancel it earlier).
2. **Server unreachable during sign-out:** the refresh token stays valid on the server up to 7 days (decision 4). Only a copy made earlier could use it, and reuse detection kills the family when both are used.
3. **Someone with an old (used) token can sign the user out** by sending it to `/sign-out`. The same person can already do this through `/refresh` (reuse detection revokes the family), so nothing new is exposed.
4. **Future data stores keep data in memory after sign-out** unless they are cleared. Today there are none. Note for Stories 1.5+: clear them in `AuthService.signOut()` (or listen to it).
5. **The guard change** (refresh token required): if storage is blocked (private mode in some browsers), the tab worked until now with the access token in memory only; with this change it goes to `/sign-in` on the next navigation. `TokenStorage` already treats blocked storage as "no token", so the user signs in again after a reload anyway; the change makes it earlier. Accepted; tested.
6. **Changing `RevokeFamilyAsync`** (new reason parameter): the redeemer and its tests change one line each.
7. **Shared files:** `AuthController`, `DependencyInjection`, `auth.service.ts`, `api-client.ts`, `openapi.json` are also changed by 1.3-T3/T4. Small conflicts possible.

Blast radius: one new anonymous endpoint, a log message change, the client's auth service and guard, the home placeholder page.

How it will be verified:
- Unit tests (xUnit, NSubstitute):
  - `SignOutCommandHandler`: a found token (valid, used, expired, revoked) → `RevokeFamilyAsync(familyId, now, SignOut)`; unknown → no revoke; empty or too long → no store call; `ToString` hides the token.
  - `RefreshTokenRedeemer`: reuse still revokes with `ReuseDetected`.
- Integration tests (`ApiFactory`):
  - No database: `/api/auth/sign-out` answers without a token (no challenge) and is in the anonymous list; empty body → `204`.
  - `[RequiresDatabaseFact]`: sign in → sign out → refresh with that token → `401 auth.refresh_token_invalid`; sign in → refresh (rotate) → sign out with the **old** token → the new token also fails; signing out twice → `204` both times; an unknown token → `204`; another sign-in of the same user still refreshes (`200`); `RefreshTokenStore` logs the warning only for reuse.
- Vitest (client):
  - `signOut()`: sends the stored token; clears and navigates to `/sign-in` with `replaceUrl` on `204`, on a network error, on a `500` and after the 5-second timeout; without a stored token does not call the server; two clicks → one request; waits for a refresh in progress and revokes the token it stored; with Web Locks, runs inside the refresh lock; does not pass through the interceptors.
  - `storage` event: token removed (or all of storage cleared) → access token forgotten and `/sign-in`; a new value or another key → nothing; a tab without a session does not navigate; the listener is removed when the service is destroyed.
  - Guard: valid access token but no refresh token → `/sign-in`.
  - Interceptor: `/api/auth/sign-out` passes without a token.
  - Home page: the button calls `signOut()` and is disabled while it runs.
- Before the PR: `dotnet format --verify-no-changes`, `dotnet build`, `dotnet test` (with `TEST_CONNECTION_STRING`), `dotnet list package --vulnerable --include-transitive`; `npm run check`, `npm audit --omit=dev`.
- Manual check in Docker Compose and the browser: sign in (from the console, until 1.3-T3), two tabs on "Jobs"; Sign out in tab 1 → P-01, tab 2 goes to P-01 by itself; Back in tab 1 → P-01, no "Jobs"; Local Storage empty; `sqlcmd`: every token of that family has `RevokedAt`, other families untouched; the old refresh token sent by `curl` to `/refresh` → `401`. With the API stopped: Sign out still leads to P-01 within 5 seconds.

Results (2026-11-06):
- Checks before the PR:
  - `dotnet format --verify-no-changes`: no changes;
  - `dotnet build`: 0 warnings;
  - `dotnet test` with the Compose database: all passed, none skipped (Domain 6, Application 79, Architecture 5, Infrastructure 58, Api 70; 18 new);
  - `dotnet list package --vulnerable --include-transitive`: none;
  - `npm run check` (Prettier, lint, 148 tests, build): passed (20 new tests);
  - `npm audit --omit=dev`: 0 vulnerabilities.
- Deliberate breaks: each of these made at least one test fail:
  - not waiting for the refresh in progress;
  - no lock;
  - no timeout;
  - no single flight;
  - no `replaceUrl`;
  - keeping the session after a server error;
  - not removing the `storage` listener;
  - navigating a tab that was not signed in;
  - the old guard order;
  - the button without `disabled`, without the click binding, or without `signingOut.set(true)`.

  One condition (the `storage` event's key) was caught by no test because it was redundant, so it was removed: the listener checks storage only.
- `curl` against the Compose API:
  - sign-out with a valid token → `204` with an empty body; refresh with that token afterwards → `401 auth.refresh_token_invalid`;
  - sign-out again, and with an unknown token → `204`;
  - another sign-in of the same user still refreshes → `200`;
  - CORS preflight from `http://localhost:4200` → `204`, origin allowed;
  - API log: one information line per sign-out ("revoked 1", then "revoked 0"), no reuse warning.
- Browser (private window, DevTools), done by Roman:
  1. Sign-up from the console → `201`; the refresh token put in Local Storage.
  2. Two tabs on `/`: both show "Jobs" and the Sign out button.
  3. Sign out in tab 1: `POST /api/auth/sign-out` `204`, `/sign-in` opens, Local Storage empty.
  4. Tab 2 switched to "Sign in" by itself, without any API call.
  5. Back in tab 1: "Jobs" did not appear, no new refresh request.
  6. API stopped (`docker compose stop api`), new sign-in, Sign out: "Sign in" appeared within 5 seconds, the sign-out request is red (network error), Local Storage empty.
- `sqlcmd`:
  - The account from step 1 has one family of 4 tokens. Tokens 1–3 were each used once (refreshes while opening the tabs); token 4, the one sent by Sign out, is unused. All 4 have the same `RevokedAt` (one `UPDATE`).
  - No other family was revoked by it; the only other revoked family in that hour belongs to the `curl` account.
  - The API log has "Signed out; revoked 4 tokens of family …" and no reuse warning.
  - The account from step 6: its sign-in family (2 tokens, one used by the refresh) has no `RevokedAt`; the newest token stays valid until it expires on 2026-11-13, as decision 4 and risk 2 accept.

## 6. Technologies
Nothing new. ASP.NET Core controllers, EF Core 10 `ExecuteUpdateAsync`, `[LoggerMessage]`; Angular 22 signals, router, `HttpBackend`, RxJS `timeout`; the browser `storage` event. Tests: xUnit, NSubstitute, `Microsoft.AspNetCore.Mvc.Testing`, Vitest.

## 7. Questions for the BA/QA intern
1. (Tanya, Marta) Sign-out ends the session **on this device only**; the phone stays signed in after signing out on a computer. OK? Signing out everywhere comes with password change (1.9) and reset (1.4).
2. (Tanya) For one week the Sign out button is on the temporary home page, not on P-26 Account. OK for testing row 1.3 T6? The "Sign out from Account" check stays in row 1.9.
3. (Marta) No confirmation dialog ("Are you sure?") and no message on P-01 after sign-out. EXPERIENCE.md does not mention either; proposal: none.
4. (Marta) Without a connection, sign-out still happens on the device after at most 5 seconds. OK?

## 8. Estimate
Comparison with my finished tasks (actual times):

| Task | Actual | Server | Client |
|---|---|---|---|
| 1.2-T1 sign-up endpoint | 4.5 h | Identity, entity, handler, endpoint, rate limiter, error codes, tests | none |
| 1.3-T2 session token | about 2.5 h of implementation (+ Design Note) | 1 table + migration, store, redeemer, issuer, 2 handlers, 2 endpoints, JwtBearer, fallback policy, tests | storage, service, interceptor, guard, routes, 44 tests |
| **1.3-T6 sign out** | about 2.5 h | 1 handler, 1 endpoint, a parameter on one store method, tests; no table, no migration | 1 service method, a `storage` listener, a guard line, a button, tests |

The server part is about the size of one of the two 1.3-T2 endpoints (refresh) and reuses its store; the client part is smaller than 1.3-T2's `AuthService` step. By size it is roughly a quarter to a third of 1.3-T2, plus the fixed parts that do not shrink: the Design Note, the checks before the PR and the browser check with two tabs. That puts it between about 1.5 h and 2.5 h.

Estimated: **2 hours** (Roman, 2026-11-06, from the comparison above).

Actual time: **about 2.5 hours** (2026-11-06, 13:53–16:30 Kyiv time, Design Note to the last check, including the browser check). Half an hour over the estimate. Where it went:
- the refresh/sign-out race found in step 3 (wait for the refresh, then the Web Lock, with its tests);
- the second browser session with the API stopped.

For the next similar task: a client change that touches the refresh flow needs extra time for races between tabs.
