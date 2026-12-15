# Design Note: BUG-025. Sign out other devices at once after a password reset or change
**Task:** [BUG-025 After a password reset or change, other devices stay signed in for up to 1 hour](https://github.com/Reenbit/camp-2026-mmartsinko/issues/605) (Story 1.4: "Reset a forgotten password", and Story 1.9: "Account: change password")  
**Author:** Roman Melnychuk  
**Date:** 2026-12-15

## 1. What this touches
**Server only, tests first.** After a password reset or change, other devices must be signed out immediately (Story 1.4, Story 1.9, MVP Scope v1.1). Today only the refresh tokens are revoked. An access token is a JWT that lives 1 hour and nothing checks it against the database, so another phone keeps working with all the data until it expires. Both earlier design notes (password reset endpoints, change password) listed this as risk 2.

After this fix the access token carries the number of its session, and every request with an access token checks that the session is not revoked.

A **session** is one sign-in: all refresh tokens rotated from it share one `FamilyId`. It is active while at least one of its refresh tokens is not revoked.

Server code:
- **Application:** `ITokenService.IssueAccessToken` also takes the session id; `SessionIssuer` passes the `FamilyId` it already has; `IRefreshTokenStore` gets a method that tells whether a session of a user is active.
- **Infrastructure:** `JwtTokenService` writes the id into the standard `sid` claim; `RefreshTokenStore` implements the check.
- **Api:** `OnTokenValidated` in `JwtAuthenticationExtensions` rejects a token with no valid `sid`, or whose session is revoked.
- **Texts:** comments and remarks that say "at their next refresh" (`ChangePasswordCommandHandler`, `ResetPasswordCommandHandler`, `AuthController`) and the server README. The remark is part of `openapi.json`, so that file is rebuilt, and the generated client if its comments change.

**Not in this task:** a database migration, the logic of the reset and change handlers, client code, the public routes of the Customer's link, and signing a phone out with no request from it (decision 2).

## 2. Data flow
1. **Sign-up, sign-in, refresh, reset or change** issues a token pair. The access token gets `sid` = the `FamilyId` of its refresh token. A refresh keeps the same `sid`; a new sign-in, a reset and a change start a new one.
2. **Phone 1 resets or changes the password.** As today, in one transaction: the new password is saved, every refresh token of the user is revoked, and phone 1 gets a new session. Every older session is now revoked.
3. **Phone 2 sends any request** with its old access token. The signature and the expiry are still valid, so `OnTokenValidated` reads `sub` and `sid` and asks the database whether the session is active. It is not: `401 auth.unauthorized`, before any controller runs.
4. **The client on phone 2** does what it already does on a `401`: one refresh. The refresh token is revoked too, so it clears both tokens and opens **Sign in** with "Please sign in again. Your drafts are saved." The signed-in layout and its data are destroyed.
5. **Phone 1 goes on working** with the new pair. Another tab on phone 1 still holds the old access token: it gets one `401`, refreshes with the new refresh token from `localStorage`, and repeats the request.

## 3. Alternatives

### How the server knows that an access token is cancelled

#### Option A: Compare the Identity security stamp on every request
The stamp goes into a claim and is compared with the one in `AspNetUsers`.
- **Pros:**
  - No migration; a reset and a change already set a new stamp.
- **Cons:**
  - The stamp changes for other reasons too: every new confirmation link changes it. The refresh token stays valid then, so the client would refresh silently and nobody would be signed out, but the access token would be rejected for no reason.
  - Sessions would depend on when Identity decides to change the stamp.
  - One database query per request.

#### Option B: Our own session version on the user
A counter that only a reset and a change raise; a token with an older version is rejected.
- **Pros:**
  - Only a reset and a change affect it.
  - Tokens issued before the deploy can count as version 0 and keep working.
- **Cons:**
  - A new column and a migration.
  - A second record of "sessions revoked" next to the refresh tokens; the version has to reach every place that issues a token.
  - One database query per request.
  - A time (`SessionsRevokedAt`) instead of a counter would be wrong at the edge: `iat` is in whole seconds, so a token issued in the same second as the change could be judged either way.

#### Option C: A shorter access token
For example 5 minutes instead of 1 hour.
- **Pros:**
  - The smallest change; no extra query.
- **Cons:**
  - Not "immediately": the other phone still works for minutes.
  - Many more refreshes, and it changes the 1 hour agreed with the client.

#### Option D: The session id in the access token, checked against the refresh tokens
- **Pros:**
  - No migration: `FamilyId` and its index exist.
  - The revocation exists too (`RevokeAllAsync`), so the reset and change handlers don't change.
  - A new confirmation link doesn't affect it.
  - Sign-out and a detected reuse of a refresh token also cancel the access token at once, on that session only.
- **Cons:**
  - One database query per request.
  - Tokens issued before the deploy have no `sid` (risk 2).

### When the other phone leaves the screen

#### Option A: At its first request
- **Pros:**
  - No client code; the existing `401` handling does it.
- **Cons:**
  - What is already on the screen stays until the next request. **Account** sends none when it opens, so it still opens and shows the sign-in email.

#### Option B: By itself, for example with a check when the app is opened again
- **Pros:**
  - The data already on the screen goes away sooner.
- **Cons:**
  - New client code and one more request; more than the bug and its test case ask for.

### Caching the check

#### Option A: No cache
- **Pros:**
  - Always right, also while two versions of the API run side by side during a deploy.
- **Cons:**
  - A query on every request.

#### Option B: An in-memory cache for some seconds
- **Pros:**
  - Fewer queries.
- **Cons:**
  - The sign-out is late by the life of the cache, or every revocation has to clear it; a cache in one instance doesn't know what another one revoked.

## 4. Chosen approach and why
1. **How a token is cancelled: Option D.**  
   **Reason:** it meets "immediately" with the smallest change. The sessions and their revocation are already stored, so there is one source of truth, no migration and no change in the handlers. A depends on a value that changes for other reasons, B stores the same fact twice, and C doesn't meet the requirement.
2. **When the other phone leaves: Option A, at its first request.**  
   **Reason:** this is what the bug and TC-1.4-08 check (a tap on **Customers**), and the server gives out no data after the change.
3. **Cache: Option A, none.**  
   **Reason:** it is one short query through an index, next to the queries a request already makes, and a cache would bring back a delay.
4. **A token with no `sid` is rejected, not accepted.**  
   **Reason:** the client recovers by itself with one refresh (risk 2). Accepting it would leave the hole open for 1 hour after the deploy and would need code to be removed later.

## 5. Risks and impact
1. **A refresh at the same moment as the password change.** If another device's refresh is in progress while the change revokes the tokens, the refresh can add a token row that the revocation doesn't see. That session then stays active, for as long as the device keeps refreshing, until it signs out or the password is changed again. The window is the few milliseconds when both transactions run. The problem exists today and is recorded in `deferred-work.md`; this fix neither closes it nor makes it wider. Closing it needs a lock shared by the refresh and the revocation: a separate task.
2. **Access tokens issued before the deploy.** They have no `sid`, so their first request gets a `401`. The client refreshes once, gets a token with `sid` and repeats the request: nobody is signed out. The `401` comes before the controller, so nothing is saved twice. One exception: **Change password** doesn't go through that retry. If it is the first request after the deploy, it shows an error once and the second tap works. This lasts at most 1 hour after the deploy. A rollback is safe: the old version ignores `sid`.
3. **One more query per request with an access token.** It finds the session through the index on `FamilyId` and stops at the first row that is not revoked. Requests with no access token run no check.
4. **The database is not available.** The check throws, so the answer is `500`, not `401`: the server is at fault, and the token may be fine. A `401` would not sign the user out by itself, because the client refreshes first and keeps its tokens when the refresh fails with `500`; it would only add a useless refresh. Covered by a test.
5. **Public routes.** The client sends no access token to `/api/public`, so the Customer's links don't run the check.
6. **Sign-out is stricter.** The access token of that session stops working at once, also in other tabs of the device, which already go to **Sign in**. Other devices stay signed in.
7. **Tests that make a token by hand.** About 20 places call `IssueAccessToken` directly, and some of them run with no database. `ApiFactory` gets a stub that says "active" when a test has no database; tests with a database use the real check, so the stub can't hide the bug.
8. **Files of other developers.** `JwtAuthenticationExtensions` and `ApiFactory` (Andriy), `ChangePasswordCommandHandler` and `ChangePasswordTests` (Nazarii): tell them before the change.
9. **Logs.** No token is logged.
10. **Change password in a second tab of the same device.** After a password change in one tab, another tab still holds the access token of the old session. Other requests recover through the retry after a `401`, but **Change password** doesn't go through it: the first tap shows "Please sign in again.", the tab gets a new token, and the second tap works. Nobody is signed out. Accepted: two password changes in a row from two tabs are rare, and a fix needs client code.
11. **A deleted user.** Their sessions are deleted with them, so every request with their access token gets `401` before the controller. For `resend-confirmation` this is a change: it used to answer `202` and send nothing.

**Verified by.** Written first, must fail before the fix:
- An access token from before a reset gets `401`. This turns around `S2_access_token_issued_before_the_reset_still_works_until_it_expires`, which holds today's behaviour.
- After a change, the other device's access token gets `401`, and the new one of this device works.
- After sign-out, the access token of that session gets `401`, and another session of the user works.
- A correctly signed token with no `sid`, or with one that is not a GUID, gets `401`.

Must pass before and after the fix:
- A new confirmation link signs nobody out.
- A refresh token from before the reset is rejected (exists).
- A Customer's link opens with no access token (exists).
- With no database, a request with a valid token gets `500`, not `401`.

By hand: TC-1.4-08 on two phones, then the same after a change in **Account**.

## 6. Technologies
Nothing new.
- .NET – 10, ASP.NET Core JWT bearer (`Microsoft.AspNetCore.Authentication.JwtBearer`) – 10.0.16.
- EF Core (`Microsoft.EntityFrameworkCore.SqlServer`) – 10.0.16, SQL Server – 2022.
- xUnit – 2.9.3, NSubstitute – 6.2.0, Testcontainers.MsSql – 4.16.0.

## 7. Questions for the BA/QA intern
- **Acceptance criteria:** The other phone leaves at its first request. Until then the screen that is already open stays, and **Account** still opens with the sign-in email. Is this enough for "immediately"? Proposal: yes.
- **Testing:** TC-1.4-08 step 3 expects the **Jobs** tab after signing in again. The app returns to the screen where the session ended, so **Customers** opens. Step 1 expects **Jobs** too, but the first tab is now **Home**. Update the test case?

## 8. Estimate
**3 hours.**

- Failing tests and the updated token calls in the existing tests – 1 h;
- the fix, the texts, README and `openapi.json` – 0.5 h;
- the checks from `CLAUDE.md` and the review – 0.5 h;
- the manual check on two phones – 0.5 h;
- this design note – 0.5 h.

Compared with the actual time of similar tasks: sign-out, server and client, about 2.5 h; password reset endpoints about 4 h; the "password changed" email about 1 h 10 min. The change password task has no recorded actual time (estimate 5 h). This fix has no new endpoint, migration or screen, but many small test edits and a check on two phones.
