# Design Note: "Your password was changed" email (1.4-T3)
Story: [1.4-T3 Send "Your password was changed" after a password reset](https://github.com/Reenbit/camp-2026-mmartsinko/issues/92) (Story 1.4 "Reset a forgotten password")
Author: Roman Melnychuk   Date: 2026-11-11
Status: approved by Roman on 2026-11-11, with the decisions in section 4 as recommended; the email text is final; risk 2 extended.

Why: a reset done by someone else (for example, through a compromised mailbox) must not go unnoticed by the owner of the account. Deferred in 1.4-T1 (review finding 14, `deferred-work.md`); confirmed by the mentor on 2026-11-11.

## 1. What this touches
Server only, on top of `feature/1.4-password-reset` (`9aef248`). No client change, no migration, no API change (`openapi.json` stays the same).

```
ServiceProvider.Application/
  Auth/PasswordReset/ResetPasswordCommandHandler.cs   reads the stored address in the transaction, queues the notice after commit
  Auth/IClientLinkBuilder.cs                          + ForgotPasswordLink()
  Email/PasswordChangedEmail.cs                       new: subject, plain text, HTML (all the text in this file)
ServiceProvider.Infrastructure/
  Client/ClientLinkBuilder.cs                         + ForgotPasswordLink() = {Client:BaseUrl}/reset-password, same constant
  Email/PasswordResetEmailQueue.cs                    log text names the email by its subject
  Email/PasswordResetEmailWorker.cs                   log text names the email by its subject
```

## 2. Data flow
1. `POST /api/auth/reset-password` → `ResetPasswordCommandHandler`. A cut link or a weak password returns before the transaction: nothing is sent.
2. In the transaction (unchanged order): `FindProviderIdAsync` → `ResetPasswordAsync` → `RevokeAllAsync` → `IssueAsync`, **then** `FindEmailAsync(userId)`: the address stored on the account.
3. Any failure in the transaction (invalid, expired or used link, a database error) rolls everything back and nothing is queued.
4. After the commit, with success: `PasswordChangedEmail.Create(storedEmail, linkBuilder.ForgotPasswordLink())` → `IPasswordResetEmailQueue.Enqueue(userId, message)`. `Enqueue` never throws and does not wait for the send.
5. The response is `200` with the session, as before. The worker sends the notice in the background; a failed send is logged with the user id only.

In a normal reset the user gets two emails: first the reset link (requested earlier), then the notice.

## 3. Alternatives
- **Where to read the address.** A) after the commit: a database error at that moment would answer `500` although the password is already changed, and the client would show an error for a reset that worked. B) **inside the transaction** (chosen): the connection is open and the user was just found; if the read fails, the whole reset rolls back and the user simply tries again. The queue is still written only after the commit.
- **How to send.** In the request: simple, but the reset waits for SMTP or ACS, and a failed send would have to be hidden by hand. **Through the existing queue and worker** (chosen): already built and tested in 1.4-T1, off the request path, failures already logged with the user id only.
- **Log text.** Keep it as "Password reset email…" (misleading for the notice), or add a kind to the queued item (changes `IPasswordResetEmailQueue`). **Chosen:** add the subject to the log text. The subject is constant text, never personal data, so the interface stays the same.

## 4. Chosen approach and why
1. **When:** only after the reset transaction has committed with success. An invalid, expired or used link, a weak password or a rolled-back transaction sends nothing.
2. **To whom:** the address stored on the account (`FindEmailAsync`), never the one typed on the Forgot password page, so a look-alike address gets nothing. If the account has no address (not expected: the user was just found), nothing is sent and a warning is logged with the user id only; the reset still answers `200`.
3. **How:** through `IPasswordResetEmailQueue` and `PasswordResetEmailWorker`. The two log messages (queue full: event 2006 `PasswordResetEmailDropped`; send failed: event 2007 `PasswordResetEmailSendFailed`) get the subject in their text, for example "Email \"Your password was changed\" could not be sent to user {UserId} ({Failure})." The event ids and names stay the same: alerts and metrics use them.
4. **The link:** `IClientLinkBuilder.ForgotPasswordLink()` → `{Client:BaseUrl}/reset-password` with no query and no token. It uses the existing `ClientLinkBuilder.ResetPasswordPath` constant, so the route is still one line. Without `userId` and `token` the client page shows the "Forgot your password?" form (1.4-T2).
5. **The email:** `PasswordChangedEmail` in `Application/Email`, like `PasswordResetEmail`: all the text in one file, plain text and HTML (the link HTML-encoded). It does not mention "reset", so Story 1.9 (password change in Account settings) can reuse it as is. The text:
   - Subject: "Your password was changed"
   - Body: "The password for your account was just changed. If you did this, there's nothing else to do. If you didn't, reset your password now: {link}"
6. **Never logged:** the email address, the link and the password. Logs contain only the user id, the event name, the subject and the failure kind.

## 5. Risks and impact
1. **The notice can be lost:** the queue is in memory (1.4-T1, risk 8). Accepted: the reset itself is saved, and the notice is informational.
2. **The attacker controls the mailbox.** If the reset was done through a compromised mailbox, the notice goes to the same mailbox, and the attacker can delete it there, so it is not guaranteed to help. It still helps the owner who reads mail on another device before it is deleted; a second channel is out of scope.
3. **Existing tests that count emails.** The QA tests select reset and confirmation emails by a link with `userId` and `token`, and `PasswordResetTests` by `PasswordResetEmail.Subject`, so the notice (no token) is not counted as either. Checked again by running all tests; any test changed will be listed in the PR.
4. **Verified by:** unit tests (the handler queues the notice to the stored address after a successful reset, not after an invalid link or a weak password, and not when the transaction fails; nothing is queued when the address is missing; the email text and HTML with the link encoded; `ForgotPasswordLink`); integration tests (after a reset the stored address receives the reset email and then the notice; after a failed reset no notice); a manual check in Compose with Mailpit.

## 6. Technologies
The existing `IPasswordResetEmailQueue` (`System.Threading.Channels`) and `BackgroundService`, `IEmailSender`, `IUnitOfWork`, `WebUtility.HtmlEncode`, xUnit, NSubstitute.

## 7. Questions for the BA/QA intern (Tanya) and the designer (Marta)
None.

## 8. Estimate
**2 hours** (Roman's estimate, 2026-11-11), including the manual run in Compose and the handoff.

| Task | Actual | Similar to this task in |
|---|---|---|
| 1.4-T1 password reset endpoints | about 4 h | Same handler, queue and worker; but there it was three endpoints, a token provider and the queue itself |
| 1.3-T7 part 2 | about 1 h | A small server change with tests on an existing flow |

This task reuses the queue, the worker and the link builder from 1.4-T1, so it is much smaller than 1.4-T1. It is more than 1.3-T7 part 2 because of the integration tests, the log text change and the manual check of both emails in Mailpit.

**Actual:** about 1 h 10 min (2026-11-11 22:55 – 2026-11-12 00:05), including the task card, the Design Note, the manual check and QA.

## 9. Progress
- **2026-11-11, implemented** (`255a69c`), as in sections 1–4. The worker's failed-send log is now `Email "{Subject}" could not be sent to user {UserId} ({Failure})`, so `PasswordResetTests.Failed_send_still_returns_202_and_is_logged_without_the_address` waits for the new text; `Look_alike_of_a_registered_email…` also checks that the notice goes to the stored address. No other existing test changed: the QA tests select emails by a link with `userId` and `token`, and the notice has none.
- **Checks:** `dotnet format --verify-no-changes` passes; `dotnet build` with 0 warnings; `dotnet test` with Docker passes (Domain 6, Application 173, Architecture 8, Infrastructure 212 + 1 skipped, Api 182 + 3 skipped; the skipped tests are the same as on the base branch); `openapi.json` unchanged; no vulnerable packages.
- **API run, 2026-11-11 (Docker Compose project `camp14`, Mailpit):** sign-up `201`; `forgot-password` `202`; weak password `400`; reset `200`; the same link again `400`. Mailpit received, in order, "Confirm your email", "Reset your password" and exactly one "Your password was changed", with the link `http://localhost:4300/reset-password` and no token. The API log has only the user id. Mailpit's SMTP port on the host was moved to 2025 (`MAILPIT_SMTP_PORT`), because Windows had reserved ports 1025–1124; the API reaches Mailpit inside Docker, so the check is not affected.
- **Manual check in the browser, 2026-11-11 (Roman, `roman.t3@example.com`, http://localhost:4300): passed.** Sign-up and the confirmation email; Forgot password shows "If an account exists…"; the link from the email opens "Set a new password" and `userId` and `token` disappear from the address bar; a weak password shows an error and sends no email; `NewPassword2` signs the user in; exactly one "Your password was changed" arrives, with the right text in HTML and Text, and its link (no token) opens the "Forgot your password?" form; the used link shows "This link has expired. Request a new one." and sends no notice.
