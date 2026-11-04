# Design Note: 1.2-T3. Email verification and resending
Story: [1.2-T3 Add email verification and resending](https://github.com/Reenbit/camp-2026-mmartsinko/issues/47)
Author: Andriy Kravchenko Date: 04/11/2026
## 1. What this touches
Backend only. The verification page and the banner are client tasks (1.2-T4).
- Application: `IEmailConfirmationService`, `ConfirmEmail` and `ResendConfirmation` handlers, the email text, error code `auth.confirmation_link_invalid`.
- Infrastructure: Identity token provider with a 60-minute lifespan (team decision), `Client:BaseUrl` setting, in-memory resend throttle. No migration.
- Api: `POST /api/auth/confirm-email` and `POST /api/auth/resend-confirmation`, rate limits, `openapi.json`.
## 2. Data flow
Confirm: the link `{Client:BaseUrl}/verify-email?userId=…&token=…` opens a client page, which calls `confirm-email`. Success (also if already confirmed) is `204`; anything else is `400 auth.confirmation_link_invalid`, and the screen offers **Resend confirmation**.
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
Sending the link from sign-up waits for the mentor's decision on sign-up (stay signed in, or confirm first). If sign-up keeps the token (1.2-T1, Option 1), it only sends the link after the account is saved; a failed send is logged and does not fail sign-up (+0.5 h). If the mentor chooses to confirm first, sign-up returns `202` without a token, `confirm-email` returns the token, and the acceptance criteria change (+2 h). The documents disagree here: the Story 1.2 criteria assume an unconfirmed user already works in the app, while Flow 1 says the user "comes back, signed in".
## 5. Risks and impact
- Data Protection keys are on the container's disk, so links break after a redeploy until Azure persists them (1.1-T7).
- Mail-bombing: the same `202` for every email. Limits: 10 per IP per 15 minutes for resend, 20 for confirm, and one email per address per minute (in memory, per instance). A resend inside that minute still returns `202`, so the screen must not promise that a mail was sent.
- Old links keep working after a resend, because the token is not single-use. They expire after 60 minutes.
- The link base comes from configuration, never from the request. The token is never logged.
- Verified by unit tests for both handlers and the email text; token tests (valid, other user, changed, expired with a 1-second lifespan); integration tests with a fake sender; a manual check in Compose with Mailpit, including a link that stops working after the container is recreated.
## 6. Technologies
ASP.NET Core Identity, Data Protection, the built-in rate limiter, `IEmailSender`, xUnit.
## 7. Questions for the BA/QA intern
1. Resend text: "If your email needs confirming, we've sent a new link."
2. Final email text and sender name (OQ-23).
3. For the mentor: after sign-up, stay signed in or confirm first?
## 8. Estimate
6 hours: service 1, handlers and email 1.5, endpoints and limits 1, tests 1.5, Compose and Mailpit check 1. Sign-up changes: +0.5 to 2 hours.
