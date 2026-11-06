# Design Note: 1.2-T6. Deploy the web client (nginx) and the email service to staging

Story: [Deploy the web client (nginx) and the email service to staging](https://github.com/Reenbit/camp-2026-mmartsinko/issues/67)
Author: Andriy Kravchenko Date: 06/11/2026

## 1. What this touches

- **Client**: Dockerfile gets a production target `web` (Angular build on `nginx-unprivileged`, port 8080); the dev stage is named `dev` and Compose selects it with `target: dev`. `main.ts` loads `/config.json` before Angular starts.
- **Server**: `AcsEmailSender` signs in to ACS with the API's managed identity (new `Email:AcsEndpoint`, `DefaultAzureCredential`); the connection string still works locally. The API also gets forwarded headers (below).
- **CI/CD**: the smoke job builds and calls the `web` image; `publish-images` pushes it; `deploy` updates `ca-service-provider-web` instead of leaving the placeholder.
- **Bicep**: new `modules/communication.bicep` (Communication Services, Email Service, Azure-managed domain, role `Communication and Email Service Owner` for the API identity); API settings `Email__Provider`, `Email__AcsEndpoint`, `Email__FromAddress` (`DoNotReply@<managed domain>`), `Email__SenderName` (placeholder, OQ-23) and `Jwt__SigningKey`.

**Web image.** nginx serves `index.html` for deep links, with security headers and a CSP. `API_URL` is applied at start: nginx itself answers `GET /config.json` with `{"apiUrl":"<API_URL>"}`, so one image fits every environment. A start script stops the container if `API_URL` is missing or not a bare `https://host[:port]`.

**JWT key.** A Container Apps secret pointing to the Key Vault secret `jwt-signing-key`, created by a person (never in Bicep or git). Bicep adds the reference only when `jwtSigningKeySecretExists` is true.

**HTTPS and HSTS.** The ingress redirects HTTP to HTTPS and ends TLS, so containers get plain HTTP. The API's `UseHsts` and `UseHttpsRedirection` (1.1-T3) need the forwarded headers to see HTTPS; `max-age` is 5 minutes outside Production. nginx sends `Strict-Transport-Security` with `HSTS_MAX_AGE` (300 s on staging) and `absolute_redirect off`, so it never redirects to `http://host:8080`.

**Client IP behind the ingress.** The sign-up rate limit (20 per 15 minutes per IP, 1.2-T1) sees only the ingress IP, so all users would share it. Fix: `UseForwardedHeaders` first in the pipeline, reading `X-Forwarded-For` and `X-Forwarded-Proto`, trusting only the ingress network (`ForwardedHeaders__KnownNetworks__0`, set by Bicep); `ForwardLimit` stays 1, so a fake leading address is ignored. Not added yet: the sign-up developer writes the middleware, this task supplies the network (found at the first deployment from one logged `RemoteIpAddress`) and the setting.

## 2. Data flow

1. The browser loads `index.html` from nginx over HTTPS.
2. `main.ts` reads `apiUrl` from `/config.json` (a 404, as with `ng serve`, falls back to `environment.apiBaseUrl`).
3. Angular calls the API; the client address arrives in `X-Forwarded-For`, so the rate limiter counts each client separately.
4. To send mail, `AcsEmailSender` calls ACS with the API identity, from `DoNotReply@<id>.azurecomm.net`.

Order: Bicep -> a person sets `jwt-signing-key` in Key Vault -> CI deploys the images (the API validates the key on start, so without it the new revision is unhealthy).

## 3. Alternatives

- **`API_URL`:** A1 nginx answers `/config.json` from a template; A2 a script writes the file (needs a writable folder); A3 baked into the build (one image per environment).
- **ACS sign-in:** B1 managed identity and role (no secret, small code change, broad role); B2 connection string in Key Vault (long-lived key, manual step).
- **Domain:** C1 Azure-managed (no DNS; random sender, low limits, often spam); C2 own domain (needs a domain and DNS, OQ-23 open).
- **Trusting the ingress:** D1 `KnownNetworks` (clients cannot fake an address; the network must be found); D2 trust any sender (safe only while the ingress is the only path to the API).

## 4. Chosen approach and why

A1, B1, C1 (staging only, as in 1.2-T2), D1: one image for every environment, no stored keys, no DNS work, and a correct rate limit without trusting forged headers. Fallbacks: B2 if the deployer cannot assign the role, C2 if the managed domain is too limited for QA, D2 if the ingress address changes.

## 5. Risks and impact

- **Role assignment.** The developer group can assign only four roles, probably not this one: an administrator assigns it once, and until then sending fails with 401/403. ACS has no custom roles; assign the built-in role to the API identity on the ACS resource only.
- **Rate limit.** Without forwarded headers one tester's failed sign-ups block everyone for 15 minutes, so sign-up should not be published on staging before the middleware. If the ingress network changes, fall back to D2.
- **HSTS** is cached by browsers, hence the short `max-age` on staging.
- **Managed domain.** Sources disagree on limits (5 per minute and 10 per hour, or 30 and 100) and there is no higher quota; check before QA starts. Mail often lands in spam.
- **Redeploying Bicep resets images**: pass the current `webImage` tag. Changing the JWT key signs everyone out.
- **Blast radius.** The email settings are used by 1.2-T3, 1.4, 1.9 and Epic 4. Cost: cents (budget alert).
- **Verification.** `az bicep lint`, `build`, `what-if`; unit tests for options validation and forwarded headers (spoofed first address ignored); CI runs the `web` image (deep link 200, `/config.json`, stops without `API_URL`). After deployment: HTTP-to-HTTPS redirect, HSTS on both apps, a sign-up from the page, two IPs counted separately, one real email to a test mailbox with `spf` and `dkim` in its headers.

## 6. Technologies

Approved stack, plus nginx (`nginxinc/nginx-unprivileged`, pinned), Azure Communication Services (Email), Key Vault secret reference in Container Apps, and `Azure.Identity` for the identity-based ACS client (not needed with B2).

## 7. Questions for the BA/QA intern

None

## 8. Estimate

4 hours: web image 2 h; ACS module, role, secret 1.5 h; ACS sign-in in the sender and tests 1 h; forwarded headers and HSTS 1.5 h; CI 1 h; first deployment, README, checks 1 h.
