# Design Note: "We couldn't find an account with that email" on Forgot password and Sign in (1.4-T5)
Story: [1.4-T5 Tell the user when an email has no account](https://github.com/Reenbit/camp-2026-mmartsinko/issues/97) (Story 1.4 "Reset a forgotten password"; also the Story 1.3 sign-in screen)
Author: Roman Melnychuk   Date: 2026-11-12
Status: approved by Roman on 2026-11-12. Changed after the manual check on 2026-11-12: the text of `auth.account_not_found` is "We couldn't find an account with that email." (the BA's wording, 2026-11-13), and Sign in shows it without a link (the page already has "New here? Create an account" below the form).

Why: at the client meeting on 2026-11-12 the client asked to tell the user when an email has no account, on any screen where an email is entered: people have several mailboxes and forget which one they used. This replaces D6 ("never reveal whether an email is registered") for Forgot password and Sign in; the client accepted the trade-off.

## 1. What this touches
Server, client, tests and the 1.4-T1 Design Note, on top of `main` (`dcf8aa7`). No migration.

```
server/
  Application/Auth/AuthErrorCodes.cs                       + AccountNotFound = "auth.account_not_found"; D6 wording in the summaries
  Application/Auth/IAccountService.cs                      FindByCredentialsAsync -> a result: Found(ids) | UnknownEmail | WrongPassword
  Infrastructure/Identity/AccountService.cs                the same; the dummy password hash for unknown emails is removed
  Application/Auth/SignIn/SignInCommandHandler.cs          UnknownEmail -> auth.account_not_found
  Application/Auth/PasswordReset/RequestPasswordResetCommandHandler.cs
                                                           returns Accepted | AccountNotFound; the per-address throttle moves after the lookup
  Api/Controllers/AuthController.cs                        sign-in: auth.account_not_found as 400; doc comment
  Api/Controllers/PasswordResetController.cs               forgot-password: 202 or 400 auth.account_not_found; doc comment
  Api/Errors/ErrorCodes.cs                                 + AccountNotFound
  openapi.json                                             regenerated (new code, two doc comments)
client/src/app/
  api/error-messages.ts                                    + auth.account_not_found; new text for auth.invalid_credentials
  api/generated/api-client.ts                              npm run api:generate
  auth/auth.service.ts                                     the requestPasswordReset comment (no longer "the same for any email")
  features/auth/sign-in/                                   comments only (the new texts come from error-messages.ts)
  features/auth/reset-password/                            service result + request phase: the same message and link;
                                                           "Check your email" text: "We've sent a link to reset your password."
docs/design/epic1/story4/
  design-note-password-reset-endpoints.md                  one short line where D6 is the reason (sections 2, 3, 4.6, 5.5)
```

## 2. Data flow
**Forgot password** (`POST /api/auth/forgot-password`, rate limit per IP unchanged):
1. The email is trimmed. Empty, too long or not an email → `400 auth.account_not_found` without a database call (no account can have it; the screen checks the format first).
2. `CreatePasswordResetTokenAsync(email)` (unchanged method): no account → `400 auth.account_not_found`, nothing queued, nothing sent.
3. Account found → the per-address throttle (one email per address per 60 seconds). Inside that minute: `202`, no second email (as now). Otherwise the email is queued → `202` (as now).

**Sign in** (`POST /api/auth/sign-in`, rate limit per IP unchanged):
1. Empty or too long email or password → `401 auth.invalid_credentials` without a database call (as now).
2. `FindByCredentialsAsync`: unknown email → `400 auth.account_not_found`; wrong password → `401 auth.invalid_credentials`; found → `200` with a session (as now).

**Client:** the code `auth.account_not_found` shows "We couldn't find an account with that email." (on Forgot password with a **Create an account** link to `/sign-up`); `auth.invalid_credentials` shows "Email or password is incorrect.". After a `202` the "Check your email" phase says "We've sent a link to reset your password." (only a registered email gets there now).

| Endpoint | Unknown email | Registered email |
|---|---|---|
| forgot-password | `400 auth.account_not_found` | `202`, email sent (one per address per minute) |
| sign-in | `400 auth.account_not_found` | `200`, or `401 auth.invalid_credentials` for a wrong password |

The email is never logged (no new log lines; the existing ones log only the user id).

## 3. Alternatives
### Status for an unknown email
- **A) `400` with `auth.account_not_found` on both endpoints.** Pros: the same status and code on both; the endpoint exists, the request just cannot be completed for this email, like `auth.sign_up_failed` and `auth.reset_link_invalid` (`ApiProblems.BadRequest(code)`); the client reads the code, not the status. Cons: none important.
- **B) `404`.** Pros: reads as "not found". Cons: a `404` on an endpoint that exists looks like a missing route in logs and monitoring; it means "the URL is not found" (RFC 9110).
- **C) `401` on sign-in, `400` on forgot-password.** Cons: two statuses for one code.
### Forgot password: where the per-address throttle sits
- **A) After the lookup (only registered addresses use it).** Pros: an unknown email always gets the answer "no account", also when typed twice in a minute. Cons: none now; it was before the lookup only to hide which emails exist.
- **B) Before the lookup (as now).** Cons: a second try with an unknown email inside a minute would get `202` ("sent") although nothing was sent.
### Sign-in with empty or malformed input
- **A) Keep the generic `auth.invalid_credentials` without a database call.** Pros: no change; the screen already blocks empty fields and a bad email format, so a user never sees it. Cons: a direct API call with an empty email gets "Email or password is incorrect".
- **B) Validate the fields and return `validation.failed`.** Cons: more code and tests; not asked in #97.

## 4. Chosen approach and why
1. **Code and status: `400 auth.account_not_found`** on both endpoints (Alternative A). A wrong password on sign-in stays **`401 auth.invalid_credentials`**; only its text changes to "Email or password is incorrect.".
2. **Forgot password, decision 6 of 1.4-T1:** the email is still sent in the background, so the response does not depend on the mail server (a slow or failing SMTP or ACS call neither slows nor fails the request). Equal response time for known and unknown emails no longer matters, so the throttle moves after the lookup (Alternative A). The token is created before the throttle check and simply dropped when throttled: creating it changes nothing (no write, no stamp change), so no new `IAccountService` method is needed.
3. **Sign-in input: keep the generic error** for empty or too long input (Alternative A), the smallest change that meets #97. The dummy password hash for unknown emails (timing parity, D6) is removed: it no longer hides anything and costs a PBKDF2 hash per unknown email.
4. **Client:** on both pages the message is the existing danger banner for the whole form (as today's sign-in error); on Forgot password it has a **Create an account** link as the banner's own action (`actionLabel` + `actionLink`, as "Resend confirmation"), under the sentence; on Sign in it has none, because "New here? Create an account" is already below the form. It takes focus, and the typed email (and password on sign-in) is kept. Forgot password stays in the request phase. Registered emails behave as before (the "Check your email" phase, now with the text "We've sent a link to reset your password."; sign-in goes home). Texts end with a full stop, like every other banner text.
5. **Security trade-off:** the client's decision at the meeting on 2026-11-12. Anyone can now check whether an email is registered. The limits per IP stay and are now the main protection against checking many emails: sign-in 20 requests per 15 minutes, forgot-password 10 per 15 minutes (each configurable, `RateLimiting:SignIn` and `RateLimiting:ForgotPassword`); plus one reset email per address per minute. No account lockout (unchanged, Design Note 1.3-T2 decision 5).
6. **Tests** (section 5, risk 3).

## 5. Risks and impact
1. **Email enumeration:** accepted by the client (section 4.5). A distributed attack from many IPs is not stopped by per-IP limits; not in scope.
2. **Follow-up (sign-up):** the client asked for this on any screen with an email, but sign-up still hides a registered email (`auth.sign_up_failed`, D6). A separate task, "Show that an account with this email already exists" on sign-up; Roman creates it.
3. **Tests that checked D6 change:**
   - Server: `AuthControllerSessionTests.Wrong_password_and_unknown_email_return_the_same_body` → two tests (unknown email → `400 auth.account_not_found`; wrong password → `401 auth.invalid_credentials`); `PasswordResetTests.Known_and_unknown_emails_get_the_same_202…` and `Forgot_password_with_an_invalid_email_returns_202…` → `400 auth.account_not_found`, no email; `PasswordResetQaTests` F2, F3, F4 → the same; `SignInCommandHandlerTests.Wrong_email_or_password…` → one test per result; `RequestPasswordResetCommandHandlerTests.Unknown_email_queues_nothing`, `Invalid_email…`, `Missing_email…` → return `AccountNotFound`; `Throttle_is_taken_before_the_lookup…` → replaced by "unknown email does not use the throttle"; `AccountServiceTests` → unknown email and wrong password give different results.
   - Client: `sign-in.service.spec.ts` (old text; the test that the text never says "no account" is replaced by an `auth.account_not_found` test), `sign-in-page.spec.ts`, `reset-password.service.spec.ts`, `reset-password-page.spec.ts` (`sent` only for a registered email, with the new text), `error-messages.spec.ts`.
   - New: integration on Testcontainers SQL Server: unknown email on forgot-password → `400 auth.account_not_found` and no email, also a second time inside a minute; registered → `202` and one email (unchanged tests); sign-in unknown email → `400 auth.account_not_found`, wrong password → `401 auth.invalid_credentials`. Client: both pages show the message and keep the typed values; Forgot password has the link to `/sign-up` in it, Sign in has none; the new texts.

## 6. Technologies
No new ones: ASP.NET Core Identity, xUnit, Testcontainers, NSwag, Angular, Vitest.

## 7. Questions for the BA/QA intern
1. The "Check your email" screen after a reset request said "If an account exists for that email, we've sent a link." After this task only a registered email gets there, so the text is no longer true. Proposed: "We've sent a link to reset your password." Is this wording OK? Until answered, the proposed text is used.

## 8. Estimate
**2 hours** (Roman's estimate, 2026-11-12).

| Task | Estimate | Actual | Similar to this task in |
|---|---|---|---|
| 1.4-T4 "Your password was changed" email | 2 h | about 1 h 10 min | A small change to the existing reset flow, with integration tests and a manual check in Mailpit |

This task is somewhat larger than 1.4-T4: two endpoints instead of one, a client change on two pages and more existing tests to rewrite. So about 1.5–2 h is expected from the comparison.

**Actual:** about 2 h (2026-11-12 20:08 – 22:10), including the Design Note, the manual check and QA.

## 9. Progress
- **2026-11-12, implemented** as in sections 1–4: server `f067360`, client `a9d0061`. After the manual check: the text of `auth.account_not_found` changed to "There's no account with that email." and Sign in shows it without a link (`8716d48`); on Forgot password "Create an account" is the banner's own action, on its own line (`2c40897`).
- **2026-11-13, the BA's wording:** the text of `auth.account_not_found` changed to "We couldn't find an account with that email." (agreed by the team).
- **Checks:** `dotnet format --verify-no-changes` passes before every commit; `dotnet build` with 0 warnings; `dotnet test` with Docker passes (Domain 115, Application 236, Architecture 8, Infrastructure 226 + 1 skipped, Api 262 + 4 skipped; the skipped tests were skipped before this task); `openapi.json` regenerated (the new code and two doc comments) and the client regenerated with `npm run api:generate`; `npm run check` passes (774 tests); `npm audit --omit=dev`: 0 vulnerabilities; no vulnerable NuGet packages.
- **API run, 2026-11-12 (Docker Compose project `camp16`, Mailpit):** forgot-password and sign-in with an unknown email `400 auth.account_not_found`; sign-up `201`; sign-in with a wrong password `401 auth.invalid_credentials`; forgot-password with the registered email `202`, and "Reset your password" arrived in Mailpit.
- **Manual check in the browser, 2026-11-12 (Roman, `camp16`, http://localhost:4300): passed.** Sign in with an unknown email, a wrong password and the right password; Forgot password with an unknown email, with "Create an account" as a separate line under the message, and with a registered email: the email arrived in Mailpit and its link opens "Set a new password"; checked at 360 px.
- **QA, 2026-11-12: passed.** `AccountNotFoundQaTests.cs` (`ef0b2be`): 18 passed, 0 failed, 5 manual cases (M1–M5, checked in the browser by Roman); the whole `ServiceProvider.Api.Tests` project: 280 passed, 0 failed, 9 skipped. Report: `D:\Reenbit-Docs\qa-report-1.4-T5.md`.
