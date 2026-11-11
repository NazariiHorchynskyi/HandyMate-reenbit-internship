---
inputDocuments:
  - 'docs/design/epic1/story3/design-note-session-token.md' # 1.3-T2: AuthService.setSession after sign-in or sign-up (data flow, step 1); TokenStorage, interceptor, guard
  - 'docs/design/epic1/story3/design-note-sign-out.md' # 1.3-T6: the guard requires a stored refresh token; actual time used for the estimate
  - 'docs/design/epic1/story2/design-note-sign-up-screen.md' # 1.2-T5: the sign-up screen and the SIGN_UP_SESSION stub it was built with
# Also used: issue #70 (scope and acceptance criteria, quoted below) and the task prompt for 1.3-T7;
# both are outside the repo, so the facts taken from them are quoted in this note.
---

# Design Note: the sign-up screen uses the real session (1.3-T7)
Story: [1.3-T7 bring 1.2 into 1.3 and connect sign-up to the session](https://github.com/Reenbit/camp-2026-mmartsinko/issues/70) (Story 1.3 "Sign in, sign out and session handling")
Author: Roman Melnychuk   Date: 2026-11-09
Status: approved by Roman on 2026-11-09 (approach, estimate and the answers in section 7). Branch `task/sign-up-session-#70` from `feature/1.3-sign-in` (86954b6, after part 1: the rebase onto `feature/1.2-sign-up`).
Progress: step 0 (one-line `<remarks>`, `openapi.json` without `\r\n`) and step 1 (`SignUpService` uses `AuthService`, stub deleted, tests) done. `npm run check`: 306 tests passed, none skipped. Deliberate breaks: without the `setSession` call, and with `setSession` after the navigation, both new tests fail (without the call the build also fails: `auth` is unused). Checks before the PR and the browser happy path done; results in section 5, actual time in section 8. In review.

Sources:
- Issue #70: "The sign-up screen still keeps the session in the in-memory `SIGN_UP_SESSION` stub, so after sign-up the session is lost on page reload and is never refreshed." Acceptance: "Given I sign up with a new email, when the account is created, then I land in the app signed in, and the session survives a page reload and is refreshed the same way as after sign-in." and "CI passes, including the `openapi.json` check."
- The 1.3-T2 Design Note: "After sign-in or sign-up: `AuthService.setSession(response)`: access token and its expiry in memory, refresh token in storage."
- Mentor decision of 2026-11-04 (D6 follow-up): auto sign-in after sign-up stays.

## 1. What this touches
Starting point (after part 1): `POST /api/auth/sign-up` already returns `AuthSessionResponse` (both tokens, through `SessionIssuer`). The client's `SignUpService` passes it to `SIGN_UP_SESSION`, whose default `InMemorySignUpSession` keeps it in a signal that nothing reads. The guard on `/` asks `AuthService`, finds no session and opens P-01, so the user who has just signed up lands on "Sign in". The `SignUpPage` test for this is skipped (86954b6).

Client (`src/client/src/app/`):
- `features/auth/sign-up/sign-up.service.ts`: injects `AuthService` instead of `SIGN_UP_SESSION` and calls `auth.setSession(response)` before navigating to `/`. Nothing else in the flow changes (single request, busy state until the next page is shown, errors).
- Deleted: `features/auth/sign-up/sign-up-session.ts` (`SignUpSession`, `InMemorySignUpSession`, `SIGN_UP_SESSION`) and `sign-up-session.spec.ts`.
- `features/auth/sign-up/sign-up.service.spec.ts`: a stub `AuthService` (`setSession: vi.fn()`) instead of the `SIGN_UP_SESSION` stub; the success test checks `setSession(RESPONSE)` before the navigation to `/`; the field and form error tests check it is not called.
- `features/auth/sign-up/sign-up-page/sign-up-page.spec.ts`: the redirect test is enabled again and runs with the real `AuthService` and `TokenStorage`: after sign-up the guard lets the user into `/` (the home page), the refresh token is in `localStorage` and the access token is in memory. The response's expiry times are computed from `Date.now()` (today the fixed `2026-11-05` would make the guard try a real refresh). `localStorage` is cleared after each test.

Server (`src/server/ServiceProvider.Api/`):
- `Controllers/AuthController.cs`: the `<remarks>` of sign-in, refresh and sign-out become one line each, like sign-up and the 1.2 email confirmation endpoints. Same text, no wording change.
- `openapi.json` and `api-client.ts` regenerated: the three descriptions lose `\r\n`, nothing else changes.

Not in scope:
- `canMatch: [authGuard]` on the provider shell from PR #75 (comes after #75 is merged into 1.2 and brought into 1.3).
- The onboarding screen after sign-up (1.5-T2): sign-up still goes to `/`.
- What a signed-in user sees when opening `/sign-up` or `/sign-in`: follow-up (section 7, question 2).

## 2. Data flow
1. The user submits the form; `SignUpService.signUp()` sends one `POST /api/auth/sign-up` (unchanged).
2. `201` with `AuthSessionResponse` → `AuthService.setSession(response)`: the access token and its expiry in memory, the refresh token in `localStorage` (`serviceProvider.refreshToken`), the same call as after a refresh (and as the future P-01 screen, 1.3-T3).
3. `router.navigateByUrl('/', { replaceUrl: true })` → `authGuard`: refresh token stored and access token valid → the home page opens. `replaceUrl` keeps Back from returning to the filled-in form.
4. Later requests carry the token through `authInterceptor`; when it expires, the interceptor refreshes it with the stored refresh token.
5. Page reload: the access token is gone from memory, the refresh token is still stored → the guard refreshes, then opens `/` (the same path as after sign-in, tested in `app.routes.spec.ts`).
6. An error answer (`400`, `429`, network): no session is stored, the form shows the error (unchanged).

## 3. Alternatives
### Decision 1: how `SignUpService` reaches the session
- **Inject `AuthService` and call `setSession` directly.** Pros: the one session for the whole app; no extra type; the same call the future P-01 screen will make. Cons: `SignUpService` depends on the concrete service (tests stub it with `{ provide: AuthService, useValue: … }`, which works the same).
- **Keep `SIGN_UP_SESSION` and point its factory at `AuthService`.** Pros: smaller diff in `SignUpService`. Cons: an extra token with one implementation, whose only reason was "until the real session exists"; the issue asks to remove it.
- **A shared `SESSION` interface for sign-up and sign-in.** Pros: both screens depend on an abstraction. Cons: no second implementation exists or is planned; `TokenStorage` is already the seam for changing where tokens live.

### Decision 2: how the page test proves "signed in"
- **Real `AuthService` + `TokenStorage`, router with the app routes:** proves the whole path (sign-up → `setSession` → guard → home page) and catches a regression like the one found in part 1. Needs expiry times relative to `Date.now()` and `localStorage` cleanup.
- **Stub `AuthService` in the page test too:** simpler, but the guard would then be stubbed or skipped, which is exactly the integration this task fixes.

### Decision 3: the `\r\n` in `openapi.json`
- **One-line `<remarks>`** (issue's choice): matches the 1.2 endpoints; no build or CI change. Cons: long lines in the controller; a future multi-line remark brings the problem back.
- **Normalize line endings when `openapi.json` is generated** (e.g. a step after the build, or `.gitattributes` on the file): fixes it for every future comment. Cons: `\r\n` sits inside JSON strings (`"…\r\n…"` as escaped text), which `.gitattributes` does not touch; a post-build rewrite is extra build code for one file. Left as a follow-up if it happens again.

## 4. Chosen approach and why
- **Decision 1: inject `AuthService`** and delete the stub, as the issue asks.
- **Decision 2: real `AuthService` in the page test**, stubbed `AuthService` in the `SignUpService` unit test.
- **Decision 3: one-line `<remarks>`**, then rebuild and check that `openapi.json` has no `\r\n`.

## 5. Risks and impact
1. **Storage blocked** (some private modes): `setSession` keeps the access token in memory, but the guard requires a stored refresh token (1.3-T6), so the user lands on P-01 right after sign-up. Same as after sign-in today; accepted in 1.3-T6, risk 5.
2. **The account is created but the session is lost** (e.g. the tab closes between the answer and `setSession`): the user signs in on P-01. No data is lost.
3. **Shared files:** `sign-up.service.ts` and its tests (1.2-T5 owner Nazarii), `AuthController.cs`, `openapi.json`, `api-client.ts`. **PR #75 also edits the same `SignUpPage` test:** it drops the `/` check and renames the test to "…, signs the user in" (its app shell changes where `/` leads), and it still reads `InMemorySignUpSession`. When #75 is brought into 1.3 after this task, that test conflicts: keep this task's `AuthService` assertions and take #75's decision about the URL. Told to the team in the PR.
4. **Stale text in the 1.3-T2 Design Note:** it mentioned `FixedWindowRateLimitSettings`, removed during the rebase in part 1 (the 1.2 interface `IIpRateLimitSettings` stayed). Updated with one line in this PR (section 7, question 3).

Blast radius: the sign-up service and its tests, two deleted files, three XML comments, two generated files.

How it will be verified:
- Vitest:
  - `SignUpService`: success → `setSession(RESPONSE)` and then `navigateByUrl('/', { replaceUrl: true })`, in this order; field errors and form errors (`429`, `500`) → `setSession` not called.
  - `SignUpPage`: the redirect test enabled: after sign-up the URL is `/`, the home page is shown, `localStorage` holds the refresh token, `getValidAccessToken()` returns the access token.
  - No test imports the removed stub (`grep`).
- Server: `openapi.json` after the build has no `\r\n` in any string (checked by parsing the JSON); `git diff` of the generated files shows only those three descriptions.
- Before the PR: `dotnet format --verify-no-changes`, `dotnet build`, `dotnet test` (with the Compose database), `dotnet list package --vulnerable --include-transitive`; `npm run check`, `npm audit --omit=dev`.
- Manual happy path in Docker Compose and the browser (Roman): sign up with a new email → the home page ("Jobs") → reload → still signed in (one `POST /api/auth/refresh` in DevTools) → Sign out → P-01 → sign in again (from the console, until 1.3-T3) → home page.

Results (2026-11-09):
- Checks before the PR:
  - `dotnet format --verify-no-changes`: no changes;
  - `dotnet build`: 0 warnings;
  - `dotnet test` (Release) with SQL Server and Mailpit from Compose (a throwaway Compose project, removed afterwards): all passed, none skipped (Domain 6, Application 121, Architecture 8, Infrastructure 135, Api 107);
  - `dotnet list package --vulnerable --include-transitive`: none;
  - `npm run check` (Prettier, lint, 306 tests, build): passed, none skipped; the two tests of the removed stub are gone, the `SignUpPage` redirect test runs again;
  - `npm audit --omit=dev`: 0 vulnerabilities.
- `openapi.json`: no string contains `\r` or `\n` (checked by parsing the JSON); only the three descriptions changed; `api-client.ts` did not change.
- Deliberate breaks: without the `setSession` call, and with `setSession` after the navigation, both new tests fail.
- Browser (private window, DevTools, `docker compose up --build`), done by Roman:
  1. Sign-up with a new email → `POST /api/auth/sign-up` `201` → "Jobs" opened at once; the refresh token is in Local Storage.
  2. Back → an empty tab: sign-up was the first page of the tab and `replaceUrl` replaced it, so the form did not come back.
  3. Reload (F5) → `POST /api/auth/refresh` `200` → "Jobs" again.
  4. Sign out → `POST /api/auth/sign-out` `204` → `/sign-in`; Local Storage empty.
  5. Sign-in from the console → `200` → refresh token stored → `/` → `POST /api/auth/refresh` `200` → "Jobs".
  6. The confirmation email arrived in Mailpit; its link opened "Your email is confirmed" (1.2 email confirmation still works on 1.3).

## 6. Technologies
Nothing new. Angular 22 (`inject()`, signals, router), Vitest, `RouterTestingHarness`. Server: XML doc comments only.

## 7. Questions for the BA/QA intern
1. (Marta) After sign-up the user lands on the temporary home page ("Jobs"), not on onboarding (1.5-T2). OK for testing row 1.2 until onboarding exists?
   **Answer (Roman, 2026-11-09):** yes, the temporary home page for now; 1.5-T2 changes the target to onboarding.
2. (Tanya) A signed-in user can still open `/sign-up` (and `/sign-in`) and see the form. Proposal: leave it for 1.3-T3 (P-01), which can send signed-in users to `/` from both pages.
   **Answer (Roman, 2026-11-09):** out of scope. **Follow-up:** send a signed-in user from `/sign-up` and `/sign-in` to `/` (candidate: 1.3-T3).
3. (Roman) Update the one stale line about `FixedWindowRateLimitSettings` in the 1.3-T2 Design Note in this PR, or leave the note as a record of 1.3-T2?
   **Answer (Roman, 2026-11-09):** update it with one line in this PR (done: rate limiting now uses `IIpRateLimitSettings` from 1.2).

## 8. Estimate
Comparison with my finished tasks (actual times):

| Task | Actual | Server | Client |
|---|---|---|---|
| 1.3-T2 session token | about 2.5 h of implementation (+ Design Note) | table, store, redeemer, issuer, 2 handlers, 2 endpoints, JwtBearer, tests | storage, service, interceptor, guard, routes, 44 tests |
| 1.3-T6 sign out | about 2.5 h incl. Design Note and browser check | 1 handler, 1 endpoint, tests | 1 service method, `storage` listener, guard line, button, ~20 tests |
| **1.3-T7 part 2** | — | 3 XML comments, regenerate | 1 injection + 1 call, 2 deleted files, ~4 changed tests |

The code is much smaller than 1.3-T6: no new logic, one call moves from a stub to the real service. What does not shrink: the Design Note, regenerating and checking `openapi.json`, the checks before the PR (with the Compose database), and the browser happy path, which in 1.3-T6 took a good part of the 2.5 h. That puts it at roughly 1 to 1.5 h.

Estimated: **1.5 hours** (Roman, 2026-11-09, from the comparison above).

Actual time: **about 1 hour** (2026-11-09, 21:05–21:50 Kyiv time, Design Note to the last check, including the browser check). Half an hour under the estimate: the code change was as small as expected, and the checks before the PR reused the throwaway Compose setup from part 1.

Part 1 of the task (rebasing `feature/1.3-sign-in` onto `feature/1.2-sign-up`, 8 conflict stops, regenerating the API files, the fixes after the rebase and the test run with the Compose database) took **about 2 hours**; it is not part of this estimate.
