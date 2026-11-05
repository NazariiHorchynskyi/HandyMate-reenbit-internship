# Design Note: 1.2-T3. Email verification and resending
Story: [1.2-T3 Add email verification and resending](https://github.com/Reenbit/camp-2026-mmartsinko/issues/47)
Author: Andriy Kravchenko Date: 04/11/2026
## 1. What this touches
First step: backend only, no frontend. The verification page and the banner are client tasks (1.2-T4), and the API client is not regenerated.
- Application: `IEmailConfirmationService`, `IConfirmationEmailDispatcher` (one place that sends the link: used by sign-up and by resend), `ConfirmEmail` and `ResendConfirmation` handlers, the email text, error code `auth.confirmation_link_invalid`.
- Infrastructure: a separate Identity token provider for email confirmation only, with a 60-minute lifespan (team decision; a constant in code, not a setting, so configuration cannot make it longer; other tokens, such as password reset, keep Identity's default provider and its lifespan), `Client:BaseUrl` setting, in-memory resend throttle. No migration.
- Api: `POST /api/auth/confirm-email` and `POST /api/auth/resend-confirmation`, rate limits, `openapi.json`. Defaults, agreed 2026-11-05 and changeable per environment through settings: `RateLimiting:ResendConfirmation` 10 per IP per 15 minutes, `RateLimiting:ConfirmEmail` 20 per IP per 15 minutes, and one email per address per 60 seconds.
- Removed: the development-only test endpoint `POST /dev/test-email` from 1.2-T2 (`DevEmailController`, `DevEmailControllerFeatureProvider`, its registration in `DependencyInjection`, `DevEmailControllerTests` and the README row). Its own comment says it exists only until a real email is sent through `IEmailSender`; the confirmation email is that first real use, and Mailpit stays for checking it.
- Sign-up sends the link right after the account is saved (section 4); a failed send is logged and does not fail sign-up. Nothing is sent for a taken email.
## 2. Data flow
Confirm: the link `{Client:BaseUrl}/verify-email?userId=…&token=…` opens a client page (not built yet; until then `confirm-email` is called from Swagger), which calls `confirm-email`. Success (also if already confirmed) is `204`; anything else is `400 auth.confirmation_link_invalid`, and the screen offers **Resend confirmation**.
Resend: `{ email }`, rate limit, then one email per address per 60 seconds. The link is sent only if the account exists and is unconfirmed. The response is always `202`, so it never says whether an email is registered (D6).
## 3. Alternatives
### Option A: Identity's built-in token
- Pros: nothing stored, no migration, reused by password reset (1.4).
- Cons: not single-use; needs persistent Data Protection keys.
### Option B: own token table
- Pros: single-use; a resend cancels the old link.
- Cons: new table, hand-written security code.
## 4. Chosen approach and why
Option A: the smallest change. The link opens a client page that sends a POST, so mail scanners cannot confirm it. Resend takes the email in the body, because JWT checks arrive in Story 1.3.
A backend `GET` link was rejected: it changes state on `GET`, and mail scanners would confirm the address without the person.
Sending the link from sign-up (decided 2026-11-05, in this step): after the account is saved, `SignUpCommandHandler` asks `IConfirmationEmailDispatcher` to send the link, the same code path as `resend-confirmation`, so the throttle, the log entry and the D6 behaviour are the same. A failed send is logged (`ConfirmationEmailSendFailed`) and does not fail sign-up: the account exists, the user is signed in and can use **Resend confirmation**. Nothing is sent for a taken email: that would show that the address is registered (D6). The send uses the same one-email-per-minute slot, so a **Resend** click right after sign-up returns `202` and sends no second email. The frontend does not call `resend-confirmation` after sign-up. Verifying the email at sign-up is still a team assumption (FR-1, OQ-14): if the client says no, remove the one call in `SignUpCommandHandler`.
The mentor's answer (2026-11-05) allows this: the user stays signed in right after sign-up, a taken email still shows as a different response (accepted), and limiting an unconfirmed user to a preview is a later improvement. Flow 1 in EXPERIENCE.md ("comes back, signed in") is not followed and can be corrected later.
The link path `/verify-email` is implemented in the first step, because email sending already works (1.2-T2). It is kept in one constant, so if the client page task names the route differently, it is a one-line change.
Not implemented yet:
- The final email text, the sender name (OQ-23) and the text shown after resend: until then the email uses a placeholder text and name, kept in one place so it is a one-file change.
## 5. Risks and impact
- Data Protection keys are on the container's disk, so links break after a redeploy until Azure persists them (1.1-T7).
- Mail-bombing: the same `202` for every email. Limits: 10 per IP per 15 minutes for resend, 20 for confirm, and one email per address per minute (in memory, per instance). A resend inside that minute still returns `202`, so the screen must not promise that a mail was sent.
- Gap for the banner (1.2-T4): the frontend cannot tell whether the email is confirmed. The access token has only `sub`, `provider_id` and `jti`, and the sign-up response has no such field. T4 must add it, either as an `email_verified` claim in the token (stale for up to an hour after confirming) or as `GET /api/me`. Not part of this step.
- Old links keep working after a resend, because the token is not single-use. They expire after 60 minutes.
- The link base comes from configuration, never from the request. The token is never logged.
- `DataProtectorTokenProvider` is part of the ASP.NET Core shared framework, so Infrastructure now has a `FrameworkReference` to it. The migration bundle contains Infrastructure and no longer starts on the plain `dotnet/runtime` image, so the `migrator` image is now based on `dotnet/aspnet` (a pipeline that builds its own migrator image must do the same).
- After the merge, Staging and Production may not start. Without `Client:BaseUrl` in the Azure settings the API fails on start (the setting is validated on start). The setting must be added to the deployment (`Client__BaseUrl`, the real https address of the client) before the release. It is also noted in the server README.
- A failed send is logged as an `Error` with the event name `ConfirmationEmailSendFailed`, the user id (not the email or the token) and the failure kind, and the response is still `202`; the user sees nothing, so an alert or a metric on that event name is needed (not set up in this step): an error only for registered, unconfirmed emails would show which emails are registered. The one-email-per-address limit is atomic and uses Identity's email normalization, so two parallel requests, or `User@x.com` and `user@x.com`, cannot both send.
- Sign-up now waits for the email provider before it answers (one SMTP or ACS call, a few hundred milliseconds). A slow or down provider makes sign-up slower, never failing it. If a send fails, the address keeps its one-per-minute slot, so a **Resend** inside that minute sends nothing: the user waits a minute (the log entry above is how it is noticed).
- `confirm-email` checks "already confirmed" before the token, so a known user id shows whether that account is confirmed. User ids are random GUIDs and are not shown anywhere except in the link; accepted.
- Verified by unit tests for both handlers and the email text; token tests (valid, other user, changed, expired with a 1-second lifespan); integration tests with a fake sender; a manual check in Compose with Swagger and Mailpit (sign up, resend, confirm), including a link that stops working after the container is recreated.
## 6. Technologies
ASP.NET Core Identity, Data Protection, the built-in rate limiter, `IEmailSender`, xUnit.
## 7. Questions for the BA/QA intern
1. Resend text: "If your email needs confirming, we've sent a new link."
2. Final email text and sender name (OQ-23).
3. Is email verification in v1 (OQ-14)? Sign-up already sends the link; if the client says no, that one call is removed. Today it is an assumption, not confirmed by the client.
## 8. Estimate
7 hours: service 1, handlers and email 1.5, endpoints and limits 1, removing the test endpoint 0.5, sending the link from sign-up 0.5, tests 1.5, Compose and Mailpit check 1.
