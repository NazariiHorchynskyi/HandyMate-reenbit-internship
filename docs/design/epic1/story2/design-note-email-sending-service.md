# Design Note: 1.2-T2. Email sending service

Story: [Create the email sending service](https://github.com/Reenbit/camp-2026-mmartsinko/issues/12)
Author: Andriy Kravchenko Date: 04/11/2026

## 1. What this touches

Backend only, no tables or screens.
- Application: `IEmailSender`, `EmailMessage`, `EmailSendException`.
- Infrastructure: `AcsEmailSender`, `SmtpEmailSender`, `EmailOptions`, registration.
- Api: configuration, startup validation, and a development-only `POST /dev/test-email` (only when `Email:Provider` is `Smtp`, excluded from OpenAPI, so the client does not change).
- Docker Compose: new `mailpit` service; `.env.example` and README.
- Azure (outside the repo): Communication Services Email resource and a verified sending domain (SPF, DKIM, DMARC). Part of this task, delivered in phase 2 (see Estimate).

No use case calls the sender yet; the first is the verification email in Story 1.2.

## 2. Data flow

1. A use case builds an `EmailMessage` (to, subject, HTML and plain-text body) and calls `IEmailSender.SendAsync`.
2. `Email:Provider` picks the sender at startup: `AzureCommunicationServices` (Staging, Production) or `Smtp` (local).
3. The sender takes the From address and the sender name (the product name) from `EmailOptions` and submits the message: ACS with `WaitUntil.Started` (accepted, not delivered), SMTP to `mailpit:1025`.
4. If the provider refuses or is unreachable, the sender throws `EmailSendException` with a reason; the caller decides what the user sees (FR-28).
5. Locally the message appears in Mailpit at `http://localhost:8025`; `POST /dev/test-email` sends one without a use case.

Delivery status and bounces are out of scope (Epic 4).

## 3. Alternatives

### Option A: ACS Email (SDK) + SMTP to Mailpit locally
- Pros: fits the Azure hosting; no extra vendor; SPF and DKIM verification built in; SDK retries and operation id; bounces later via Event Grid.
- Cons: no local emulator, so two implementations; needs an Azure subscription and DNS access.

### Option B: SendGrid (SDK) + SMTP to Mailpit locally
- Pros: mature API, templates, bounce webhooks.
- Cons: separate vendor and billing; hosting is Azure-oriented.

### Option C: One SMTP sender for everything
- Pros: a single implementation and code path.
- Cons: no operation id or status; ACS SMTP needs a separate Entra app; weaker error details.

## 4. Chosen approach and why

Option A. ACS fits the Azure hosting and keeps the resource and the sending domain in one place. The port is in Application and the SDKs stay in Infrastructure, so changing provider touches one class. Local SMTP to Mailpit is a second real implementation of the same port, because ACS has no emulator.

Safeguards: options are validated on start; the `Smtp` provider is accepted only in Development, so local settings cannot send production mail to a test inbox; From address and sender name are configuration; logs hold only provider, operation id and recipient domain, and on a failure the provider's status or code, never its message, which often repeats the address; `EmailSendException` carries the same and does not wrap the provider's exception (verification links are secrets).

## 5. Risks and impact

- No deployment yet, so `AcsEmailSender` is not run against a real ACS resource in this task. Its code is verified locally (unit tests with a fake client, Mailpit for the SMTP sender, whose web inbox at `http://localhost:8025` shows what was sent). Checking the deployed setup (a real send, SPF, DKIM, DMARC, the secret in the pipeline) is done in the deployment and CI/CD tasks (phase 2).
- Product name and sending domain are undecided (OQ-23): placeholders in configuration until then; the domain must be verified for the final one. DMARC starts at `p=none`.
- To start, phase 2 can use the free Azure-managed domain (no DNS work, fixed sender address, lower limits, no own DMARC). It is enough for development and staging; moving to our own domain later is a configuration change plus the DNS records.
- The ACS connection string comes from environment variables or user secrets, never from git.
- "Accepted" is not "delivered", and there is no outbox: if ACS is down, the caller gets `EmailSendException`. Acceptable for now.
- Mailpit: pinned version, ports on `127.0.0.1`, not in Staging or Production.
- Blast radius: Stories 1.2, 1.4, 1.9, Epic 4 and Epic 9 use the port.
- Verification: unit tests (options validation, error mapping); integration test that sends to Mailpit and reads it back from its API (skipped when Mailpit is not running); the endpoint is absent outside Development and with the ACS provider; layering tests stay green. Phase 2: send to a real mailbox and check `spf`, `dkim`, `dmarc` pass and the sender name.

## 6. Technologies

Approved stack, plus the ones named in the task: `Azure.Communication.Email`, Mailpit (`axllent/mailpit`).
Also used, local development only: MailKit for the `Smtp` sender. Alternative: `System.Net.Mail.SmtpClient` (not recommended by Microsoft for new code). MailKit is maintained and handles encoding and TLS correctly.

## 7. Questions for the BA/QA intern

They do not block the code, only the domain verification and the final sender name.
1. Do we need our own sending domain, or is the free Azure-managed domain (`xxxx.azurecomm.net`) enough for now? The Azure domain needs no DNS work but has a fixed sender address, lower limits and no own DMARC.
2. No-reply From address, or one that accepts replies?

## 8. Estimate

4 hours: abstraction, two senders and options validation, Mailpit, `.env.example`, README; dev endpoint; tests, after the deployment to Azure and CI/CD, 1.5 h: Azure resource, pipeline secrets, domain verification, manual check.

