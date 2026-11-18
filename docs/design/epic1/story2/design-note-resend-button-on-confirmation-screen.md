# Design Note: 1.2-T8. Add resend email button to confirmation screen
**Task:** [1.2-T8 Add resend email button to confirmation screen](https://github.com/Reenbit/camp-2026-mmartsinko/issues/142) (Story 1.2: "Sign up with email and password")  
**Author:** Andriy Kravchenko  
**Date:** 2026-11-18

## 1. What this touches
The `/verify-email` page shows only **Continue** when a link has expired or does not work. A user who opens the link on another device is not signed in, so the "Resend confirmation" banner is out of reach. This task adds **Resend confirmation** to that page.
- Api: new anonymous `POST /api/auth/resend-confirmation-by-link` with `{ userId }`, `openapi.json`. The signed-in `resend-confirmation` (banner) stays.
- Application: no new handler; `ResendConfirmationCommandHandler` already works from a user id.
- Client: regenerated client, a method in `VerifyEmailService`, the button, the new path in the interceptor's `SESSION_PATHS`.
- Docs: the 1.2-T3 note and the code comment of `VerifyEmailPage`, which say there is no Resend here.

## 2. Data flow
1. `confirm-email` answers `400 auth.confirmation_link_invalid`; the page shows "This link doesn't work".
2. If the link has a `userId`, the page also shows **Resend confirmation** (without one: only **Continue**, as now).
3. The user taps it; the client sends `{ userId }` without a token.
4. The server applies the per-IP limit (`resend-confirmation`); over it: `429`.
5. The existing handler loads the account and, if it exists and is unconfirmed, sends a new link to the address stored on it (one per address per 60 seconds).
6. The answer is always `202`; the page shows "If your email needs confirming, we've sent a new link."

## 3. Alternatives

### Where the new link is requested from
#### Option A: Anonymous endpoint with the `userId` from the link
- **Pros:** one tap, no sign-in; no new data in the URL; the existing handler is reused.
- **Cons:** a new anonymous endpoint to protect.

#### Option B: Send the user to sign-in and use the banner
- **Pros:** nothing new on the server.
- **Cons:** several steps on another device.

#### Option C: Field for the email and an anonymous `{ email }` endpoint
- **Pros:** works for a link without a `userId`.
- **Cons:** typing on a phone; an open endpoint that takes any email.

## 4. Chosen approach and why
1. **Option A.**  
   **Reason:** it is the only one-tap option; the message can go only to the address stored on the account, so the caller cannot choose a recipient.
2. **Keep the signed-in endpoint and reuse the policy `resend-confirmation`.**  
   **Reason:** the banner stays unchanged, and the per-IP limit already exists (10 per 15 minutes).
3. **The request has only a nullable `userId`; the answer is always `202`.**  
   **Reason:** a missing, malformed or unknown value looks the same as a valid one (D6).

## 5. Risks and impact
1. **Anonymous endpoint:** misuse costs one email to the account owner, at most once a minute per address and 10 requests per IP per 15 minutes.
2. **Security stamp:** a resend cancels older confirmation links and an unused reset link. Someone who knows a `userId` can do it once a minute; accepted, the risk is small.
3. **Interceptor:** without the path in `SESSION_PATHS`, a rejected token would clear the session of a signed-in user; covered by a test.
4. **Limits:** the throttle is in memory per instance (staging runs one) and silent, so the page must not promise that a mail was sent. The IP counter is shared with the banner's resend.

## 6. Technologies
- .NET 10 (SDK 10.0.403), ASP.NET Core Identity 10.0.14.
- Angular 22.2.4, NSwag 14.7.1.
- xUnit 2.9.3, Vitest 5.0.5.

## 7. Questions for the BA/QA intern
- **Requirements:** is the text "If your email needs confirming, we've sent a new link." approved?
- **Acceptance criteria:** should the button be disabled for 60 seconds after a tap? The note assumes it stays enabled.
- **Testing:** only the critical cases are automated: the mail goes only to the stored address; an unknown, malformed or confirmed account gives the same `202` and no mail; the new path is in `SESSION_PATHS`; the button is shown only for a link with a `userId`. The rest is checked by hand: an expired link opened in another browser gets a new mail.

## 8. Estimate
2.25 hours.

- Api – 0.5;
- Server tests (critical cases only) – 0.5;
- Client – 0.5;
- Client test (critical case only) – 0.25;
- Docs – 0.5.
