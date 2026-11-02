---
title: 'Test plan: Epic 1 — Account, onboarding and Company profile'
status: draft v4 (Epic 1 backlog, GitHub board, 2 QA + 3 devs)
created: '2026-10-19'
updated: '2026-11-02'
sources:
  - '../../Backlog Epic 1 (2).pdf'                         # stories 1.1–1.9 and their tasks 1.x-Tn: the main test basis
  - '../epics.md'                                          # Epic 1 acceptance criteria (Given/When/Then)
  - '../prds/prd-camp-2026-mmartsinko-2026-10-27/prd.md'   # FR-1–FR-5, NFRs, §7 non-goals, §8 scope
  - '../ux-designs/ux-camp-2026-mmartsinko-2026-10-27/EXPERIENCE.md'
  - '../kickoff-meeting-script-2026-10-29.md'              # Week 1 scope, weekly demo, acceptance rules
---

# Test plan: Epic 1 — Account, onboarding and Company profile

> **How to use this plan.** It's filled in for Epic 1 and doubles as the template for later epics: copy it as `test-plan-epic-<n>.md` and replace §2, §5 and §6 with that epic's stories and tasks. Text in `[brackets]` is still to fill in. Where the backlog and the acceptance criteria in `epics.md` disagree, the conflict is listed in §2.3. Until the BA settles it, QA tests the backlog, because it's newer.
>
> **Who reads what.**
> - **Client:** §1, §2.1, §7.3.
> - **The whole team:** §8 (the GitHub board) and §10 (who does what).
> - **Developers:** §3, §4, §7.
> - **BA:** §2.3, §6, §9.

**Team:** QA-1 [GitHub handle] · QA-2 [handle] · Dev-1 [handle] · Dev-2 [handle] · Dev-3 [handle] (dev lead: [which]) · BA [handle] · **Client acceptor:** [client or operations assistant]
**Board:** GitHub Project [link] in `Reenbit/camp-2026-mmartsinko` · **Epic label:** `Epic 1` · **User stories:** issues of type **Feature**
**Build under test:** [version from `GET /api/status`] · **Date:** [YYYY-MM-DD] · **Status:** Draft / Agreed with the team / Signed off by the client

---

## 1. Summary for the client (one screen)

- **What we test:** the foundation of the app.
  - Signing up with email and password, confirming the email, signing in and out, and resetting a forgotten password.
  - The first screen that asks only for the business name and phone.
  - The main navigation.
  - The Company profile with logo, tax settings and time zone.
  - Changing the password.
- **Where:** on an iPhone and an Android phone first, then on a computer, on the staging link.
- **The five things that must not go wrong:**
  1. Someone gets into another person's account.
  2. A Provider sees another Provider's data.
  3. Confirmation and password-reset emails don't arrive, or their links don't open from the phone's email app.
  4. Business details or tax settings are saved wrongly or lost. Every future estimate and invoice is printed from them.
  5. The screens are hard to use on a phone for older users.

  How we check each one is in §5.
- **Week 1 demo:** you open the staging link on your phone, sign up and land in the app (stories 1.1–1.5).
- **How you accept:** after each weekly demo you have [2] business days on staging to accept each story or report a bug.
- **Epic 1 is done when:** every story passes on both test phones, there are no open Critical or Major bugs, and you've accepted every story (§7.3).

---

## 2. What we test and what we don't

### 2.1 In scope: stories and tasks

Week 1 is stories 1.1–1.5, with 1.6 as a stretch goal (kickoff, 29 Oct 2026).

| Story | Tasks (backlog) | What QA tests | How |
|---|---|---|---|
| **1.1 Project skeleton, deployed** | T1 solution and repo · T2 PostgreSQL in Docker Compose, EF Core, separate migrator · T3 `GET /api/status`, `/health/live`, `/health/ready`, OpenAPI + NSwag client, ProblemDetails error codes, HTTPS + HSTS · T4 design tokens from DESIGN.md · T5 placeholder screen · T6 US formatting helpers · T7 Azure staging as code (Bicep) · T8 CI/CD pipeline | Staging opens over HTTPS only; the placeholder screen at 360 px with no horizontal scroll; tokens match DESIGN.md; large text and 200% zoom; light theme only; the status and health endpoints; error responses carry a code and no stack trace; the pipeline fails on red tests and smoke-tests `/api/status` after deploy | UI, API, review of the pipeline runs |
| **1.2 Sign up** | T1 Identity + `POST /api/auth/sign-up` · T2 email sending (IEmailSender; Mailpit locally) · T3 verification link (60 min) + `POST /api/auth/resend-confirmation` · T4 banner component · T5 P-01 Sign up screen | Account created and signed in; password rules; email already in use; verification email arrives and its link works for 60 min; Resend; banner until verified; Trial start and time zone stored; form layout and error behaviour | UI, API, email inboxes |
| **1.3 Sign in, sign out, session** | T1 sign-in page design · T2 JWT access token (1–2 h) + refresh token (≤ 7 days), interceptor, route guards · T3 P-01 sign-in with one error message · T4 expired session → sign in → same screen · T5 data isolation (global query filter; another Provider's record → not-found) · T6 sign out | Sign in; one message for a wrong email or password; silent token refresh; expired session returns to the same screen; sign out ends the session; **isolation between two Providers** | UI, API (two accounts) |
| **1.4 Reset a forgotten password** | T1 `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` (60 min, single use) · T2 recovery screens | The same response for known and unknown emails; the link works once, within 60 min; the new password follows the sign-up rules; the old password stops working | UI, API, email inboxes |
| **1.5 Minimal onboarding** | T1 Company profile model + onboarding endpoint; tax 0%, time zone from the browser; "ready to send" check · T2 onboarding screen with **Skip** | Two fields + Continue; phone required; Skip goes to Jobs without saving; "ready to send" stays not ready while the name or phone is missing; welcome message; no tour | UI, API |
| **1.6 App shell** (stretch) | T1 layouts per screen size · T2 tab bar and nav rail · T3 header with Back and bell slot · T4 More menu · T5 shared screen states | Bottom tab bar below 1024 px, 96 px nav rail from 1024 px; only Jobs and More tabs for now; header title, ← Back, bell slot; no hamburger menu; More lists Company profile, Tax and time zone, Account; Back keeps typed data; visible focus; empty, loading and error states | UI on the device matrix |
| **1.7 Company profile** | T1 edit endpoint (≥ 1 phone; no license number; 409 on an outdated save) · T2 form design · T3 Azure Blob Storage for the logo · T4 toast component · T5 screen · T6 save failures and edits from another device | Edit the name, phones, address and logo; last phone can't be removed; logo type and size rules; "Saved." toast; Documents preview block; network failure keeps the typed data; edit on two devices → "changed on another device"; skeleton after 300 ms | UI, API, two devices |
| **1.8 Tax settings and time zone** | T1 endpoint: tax name, rate, on the total or per item, added or included; time zone as an IANA identifier; times stored in UTC · T2 form design · T3 form connected to the database | Every tax option saves and reloads; rate limits; time zone saves as IANA and the Provider's local time is shown correctly | UI, API |
| **1.9 Account: change password** | T3 Account screen: change password and sign out; **no email change** | Current password required; wrong current password; the new password follows the sign-up rules; Sign out from the Account screen | UI, API |

**Tasks QA doesn't test directly.** Developers prove these in code review and CI; QA checks the evidence:
- 1.1-T1 (repo files);
- 1.1-T2 (migrations run as a separate step);
- 1.1-T7 (Bicep: managed identity, Key Vault);
- 1.1-T8 (no stored secrets; OIDC);
- the dependency scans.

**Design tasks** (1.3-T1, 1.6-T1, 1.7-T2, 1.8-T2): QA reviews the designs against the acceptance criteria before the screens are built, to catch gaps early.

### 2.2 Out of scope for Epic 1

| Item | Why |
|---|---|
| Customers, Catalog, Jobs, Estimates, Invoices, Payments, Calendar, Profit, Notifications | Later epics (2–8). The Jobs tab only shows the welcome screen; the bell is a placeholder |
| Trial countdown, Subscription, Read-only mode | Epic 9. The Trial is treated as always on (PRD §8.1); QA only checks that the Trial start is stored |
| Changing the account email | Removed from 1.9 in the backlog (see §2.3, C-6) |
| Sending documents and the "ready to send" effect on Send buttons | Epic 4. In Epic 1, QA tests only the check itself (1.5-T1) |
| Customer links, sending limits, Admin | Epics 4 and 10 |
| Dark theme | Light theme only (1.1-T4) |
| Full WCAG audit, screen-reader testing | The client decided full WCAG compliance isn't required (users are 30–70 years old; backlog 1.1-T4). QA still checks large text, zoom, tap targets and visible focus |
| Load testing for 1,500 Providers, penetration testing | Not in the MVP test budget. QA runs the security basics in §3.5 |
| Production environment | Not provisioned in Epic 1. The backlog provisions staging only (1.1-T7) |
| Native app, PWA install, offline mode, other languages | PRD §7 and NFR-2 |

### 2.3 Differences between the backlog and `epics.md` to settle before testing

The BA decides each one and updates either the backlog or the acceptance criteria. Until then, QA tests the backlog version.

| # | Topic | Backlog says | `epics.md` / PRD says | Tested as | Decision |
|---|---|---|---|---|---|
| C-1 | Password rules (1.2-T1, 1.4-T1) | ≥ 8 characters, **at least one uppercase letter and one digit**; special characters allowed | ≥ 8 characters only (FR-1) | Backlog | [ ] |
| C-2 | Email already in use at sign-up (1.2-T1) | Field error "Incorrect email or password" | An error under the field. Text not set | Backlog. QA asks whether this wording is intended, since it reads like a sign-in error | [ ] |
| C-3 | Session length (1.3-T2, T4) | Access token 1–2 h; refresh token **at most 7 days** | Sign in again after **30 days** of inactivity (NFR-7; story 1.3) | Backlog (7 days) | [ ] |
| C-4 | Onboarding (1.5-T2) | **Skip** button, which goes to Jobs without saving | Continue only; no Skip | Backlog | [ ] |
| C-5 | Verification link (1.2-T3) | Expires after **60 min**; expired link shows a message with Resend confirmation | No expiry set | Backlog | [ ] |
| C-6 | Change email (1.9) | **No email change** | Story 1.9 includes changing the email (FR-1, OQ-14) | Not tested | [ ] |
| C-7 | Tax options (1.8-T1) | Name, rate, on the total or per item, added or included | Also a "deducted" option `[OQ-21]` and the 0–25% limit (BR-13) | Backlog options + the 0–25% limit from the acceptance criteria | [ ] |
| C-8 | Story 1.9 tasks | Only T3 is listed | — | Ask whether T1 and T2 (endpoint, design) are missing or merged into T3 | [ ] |

---

## 3. Test levels and types

| Level or type | What | When | Who | Output |
|---|---|---|---|---|
| Unit and integration | .NET and Angular tests, formatting helpers (1.1-T6), the isolation test (1.3-T5) | Every pull request and merge, in CI (1.1-T8) | Dev-1, Dev-2, Dev-3 | A green pipeline on the PR. This is an entry criterion (§7.1) |
| **API testing** | Every endpoint in §2.1, through the OpenAPI spec | When a task gets the `qa:api-ready` label, before its screen exists | The story's QA owner (§10) | `qa:api-passed` label, or bug issues |
| **Functional system testing (UI)** | Each story's acceptance criteria + backlog rules + the negative cases in §6 | When the story is in **Ready for QA** | The story's QA owner; the other QA runs the second P1 phone | Test-run comment on the story (§8.6), bug issues |
| **End-to-end** | Sign up → confirm email → onboarding → Jobs → More → Company profile → Tax → sign out → sign in → reset password | When 1.5 is done (Week 1), then when Epic 1 is done | QA-1 on iPhone, QA-2 on Android, in parallel | Test-run comment on the E2E issue (§8.1) |
| **Regression** | The smoke run + the Epic 1 regression set | Every staging deploy / weekly / at the end of the epic | Smoke: the QA on duty that week (rotates). Regression: each QA runs their own stories | Comment on the weekly status issue |
| **Exploratory** | Time-boxed charters (§3.4) | Once per story group | Both QA in pairs for X2, X3, X5; BA invited | Session notes as an issue comment, bug issues |
| **Acceptance with the client** | Weekly demo on a phone, then [2] business days on staging | Weekly | Client or operations assistant; BA moves the card | Accepted / Bug / Change request per story |
| **Light non-functional** | Responsiveness, large text, performance, security basics, email delivery | Per story, plus a full pass at the end of the epic | QA-2: devices and performance. QA-1: security and email | Checklist results in the epic's test report |

### 3.1 API testing

- **Tool:** a request collection committed to the repo in `qa/api/` (`.http` files or Bruno) [agree]. It's built from the OpenAPI spec (1.1-T3), so it stays in step with the API, and the 2 QA and 3 devs all run the same requests. Changes go through a PR like code.
- **Why first:** sign-up, sign-in, reset, onboarding, profile and tax endpoints can be tested the day they're merged. Rule bugs are found before the screen work starts.
- **Every endpoint is checked for:**
  - the success response;
  - each validation error, with its stable error code (for example `auth.invalid_credentials`);
  - **401 with no token or an expired token**;
  - **not-found for another Provider's record** (1.3-T5);
  - no stack traces or system details in any error response (1.1-T3).

### 3.2 Functional system testing (UI)

- **Test basis:** the backlog task rules plus the Given/When/Then criteria for stories 1.1–1.9 in `epics.md`, with §2.3 decisions applied.
- **Test cases:** one Markdown file per story in `qa/test-cases/epic-1/story-1.<n>.md`, using [test-case-template.md](test-case-template.md).
  - IDs are `TC-1.<story>-<nn>`, and each case names its task, for example "1.2-T1".
  - They're added by PR, which the other QA reviews (peer review) and the BA approves. The PR links the Feature issue.
- **Techniques:**

| Technique | Where |
|---|---|
| **Boundary values** | Password length 7 / 8 / 9; uppercase and digit present or missing; link age 59 / 61 min; tax rate −0.01 / 0 / 25 / 25.01; logo 5 MB / 5 MB + 1 byte; screen width 1023 / 1024 px; save shown after 299 / 301 ms (skeleton) |
| **Equivalence classes** | Email: valid, invalid format, upper or lower case, leading or trailing spaces, already in use. Logo: JPG, PNG, GIF, HEIC, PDF, a renamed file |
| **State-based** | Account states: unverified → verified; signed in → access token expired → refresh token expired → signed out. Link states: fresh → used → expired |
| **Expected output tables** | The helpers (1.1-T6): 1234.5 → "$1,234.50"; −45 → "−$45.00" (true minus sign); 2026-11-06 → "11/06/2026"; 08:00–12:00 → "8:00 AM–12:00 PM" |

### 3.3 Regression

| Set | Contents | When | Time box |
|---|---|---|---|
| **Smoke** (about 8 cases) | `GET /api/status` shows the expected build and migration → sign up → verification email arrives → onboarding → Jobs → sign out → sign in → open Company profile | Every staging deploy (the pipeline also checks `/api/status`, 1.1-T8) | 15 min, one phone |
| **Epic 1 regression** | Every ⭐ case of the accepted stories, plus every fixed Critical or Major bug | Weekly before the demo, and after any change to authentication, tokens or the Company profile model | [n] h on P1 devices |
| **Full Epic 1 regression** | Regression + E2E + light non-functional checks on the full §4.2 matrix | When all of Epic 1 is done | [n] days |

**Automate first** (in the CI pipeline). With 3 devs and 2 QA, automation is what keeps the regression from eating QA's week:
- the isolation check, required by story 1.3 (Dev-1 builds it, QA-1 reviews the cases);
- the sign-up, sign-in and reset API flows from `qa/api/` (QA-1 with Dev-1);
- the `/api/status` smoke test, already in the pipeline (1.1-T8);
- the formatting helpers, already unit-tested.

### 3.4 Exploratory charters

Sessions last 60 to 90 minutes and each has one charter.

| # | Charter: explore… | To discover… |
|---|---|---|
| X1 | …sign-up and onboarding as a 60-year-old on a phone: large text, one thumb, a phone call halfway through | Lost typing, unclear errors, focus that doesn't move to the error, buttons hidden by the keyboard |
| X2 | …confirmation and reset links from the Gmail, Outlook and iPhone Mail apps: opened twice, opened on a computer after signing up on the phone, opened after signing out | Links that fail in in-app browsers, a confusing "already used" state, being signed into the wrong session |
| X3 | …sessions over time: leave the app open, come back after the access token expires, after the refresh token expires, after a password reset on another device | Silent sign-outs, lost typed data, staying signed in after a password change |
| X4 | …the profile on two devices at once, and with the network dropping mid-save | Lost edits, a missing 409 message, a duplicated logo |
| X5 | …the API directly with tampered tokens, another account's IDs and unexpected fields | Data leaks, stack traces, mass assignment (for example sending `providerId` in a profile update) |

### 3.5 Light non-functional checks

| Area | Check | Pass when | Tool |
|---|---|---|---|
| Responsive (NFR-1; 1.6-T1) | 360, 390, 768, 1023, 1024 and 1440 px | No horizontal scroll; tab bar below 1024 px, nav rail from 1024 px | DevTools + real phones |
| Large text (NFR-18; 1.1-T4) | Phone large-text setting; 200% browser zoom | Text scales (rem); no cut-off labels or buttons; controls 56 px; tap targets ≥ 48 × 48 px | Real phones |
| Focus and errors (UX-DR5, UX-DR47) | Keyboard on desktop; a form with errors | Focus is visible on every control (two-tone ring); after a failed submit, focus moves to the first error | Desktop browsers |
| Performance (NFR-13) | P-01, onboarding and Company profile on throttled 4G | Usable ≤ 3 s at p75 of [5] runs | Lighthouse / DevTools throttling |
| Email (1.2-T2) | Verification and reset emails to Gmail, Outlook and iCloud | Arrive ≤ 1 min; in the inbox, not spam; SPF, DKIM and DMARC pass in the headers; sender name shows the product | Test inboxes ("Show original") |
| Security basics (1.1-T3, 1.2, 1.3, 1.4) | HTTP request → redirect to HTTPS + HSTS header; passwords stored only as salted hashes (checked by a developer, evidence attached); errors without stack traces; the same response for a known or unknown email on reset; reset and verification links single-use; tokens rejected after sign out [if revocation is in scope]; one Provider can't read another's data | All true | Browser DevTools, API client, two accounts |
| Network failure (NFR-16; 1.7-T6) | Turn data off while saving the profile | Typed data stays; the danger banner with **Try again** shows | Airplane mode |
| Concurrency (NFR-21; 1.7-T1, T6) | Save the profile on device A, then on device B with old data | B gets 409 → "This was changed on another device. Reload to see the latest." | Two devices |
| Monitoring (1.1-T3, T7) | `/health/live`, `/health/ready`; requests show up in Application Insights | Both healthy; a test request is traceable | Browser, Azure portal (dev shows) |

---

## 4. Environments, devices and browsers

### 4.1 What the client said

| Client answer | Source | Testing consequence |
|---|---|---|
| A web app in the browser, not a native app; mobile-first; PWA optional | T 39:18, T 1:41:20 | Browser testing only |
| The phone is the main device; a desktop only sometimes | T 1:39:53 | Phones first (P1), desktop second (P2) |
| Users are around 60 (PRD), 30–70 years old (backlog, client decision); full WCAG compliance not required | T 1:21:49; backlog 1.1-T4 | Large text, zoom, tap targets and visible focus; no screen-reader testing |
| No offline mode | T 1:06:34 | Test save failures only, not offline work |
| English (US); nationwide US | T 1:26:50, T 13:20 | US formats; time zones from Eastern to Hawaii |

> **The client didn't name phone models or browser versions.** The matrix below is the team's NFR-3 proposal `[ASSUMPTION — OQ-16]`. Confirm it with the client and devs, and record the answer here: [date, who].

### 4.2 Device and browser matrix for Epic 1

**Priority levels:**
- **P1:** every story, the smoke run and the regression.
- **P2:** E2E and the end-of-epic regression.
- **P3:** once at the end of the epic.

| What | Device and OS | Browser | Priority | Real or emulated |
|---|---|---|---|---|
| App screens | iPhone, iOS [latest] and [latest − 1] | Safari | **P1** | Real: [model] |
| App screens | Android phone, for example a Samsung Galaxy, Android [latest] and [latest − 1] | Chrome | **P1** | Real: [model] |
| App screens | Small phone, 360 px wide | Chrome | **P1** | Real or emulated |
| App screens | Windows laptop | Chrome, Edge (2 latest) | P2 | Real |
| App screens | Mac | Safari (2 latest) | P2 | Real or [cloud service] |
| App screens | Tablet, 600–1023 px | Safari or Chrome | P3 | Emulated |
| **Email links** (verification, reset) | iPhone: Gmail app, Outlook app, Mail app | In-app browser / Safari | **P1** | Real |
| **Email links** | Android: Gmail app, Outlook app | In-app browser / Chrome | **P1** | Real |
| Email links | Desktop: Gmail and Outlook on the web | Chrome, Edge | P2 | Real |
| App screens | Android | Samsung Internet | P3, proposed for OQ-16 | Real or [cloud service] |

**Not supported:** browsers older than the two latest major versions, Internet Explorer, Firefox (unless OQ-16 adds it).

### 4.3 Environments

| Environment | What runs there (backlog) | Purpose | Email | Who |
|---|---|---|---|---|
| **Local** | Docker Compose: `postgres`, one-off `migrator`, `api`, `web`, each with a healthcheck; `.env.example` (1.1-T2) | Development; QA can reproduce bugs locally | **Mailpit** test inbox, nothing really sent (1.2-T2) | Developers, QA |
| **CI** | Pull request: build, `dotnet format`, analyzers, ESLint, .NET and Angular tests, dependency scans (1.1-T8) | Developer quality gate | — | Developers |
| **Staging (Azure)** | API and Angular hosting, Azure Database for PostgreSQL, Key Vault, Application Insights, Blob Storage; HTTPS only; managed identity (1.1-T7). Deployed on every merge to `main`, after migrations and the `/api/status` smoke test (1.1-T8) | All QA testing; the client's weekly acceptance | Real sending (Azure Communication Services Email or SendGrid), **only to team test inboxes** | QA, BA, client |
| Production | Not provisioned in Epic 1 | — | — | — |

- **Build identification:** `GET /api/status` returns the version, environment and last migration (1.1-T3). Every bug and test run records it.
- **Deploys:** on every merge to `main`. When the last task of a story is merged and the deploy is green, the dev lead moves the story to **Ready for QA** and comments the build version. The story's QA owner sees it in the QA queue view (§8.5). Testing waits until the pipeline's smoke step is green.
- **Requests to developers, to make Epic 1 testable:**
  1. **Shorter lifetimes on staging,** through configuration: the access token, refresh token, verification link and reset link. Then expiry can be tested in minutes, not hours or days. Without this, QA tests expiry only once per epic, by waiting.
  2. **OpenAPI / Swagger UI on staging,** or the spec file, for API testing: [yes / no].
  3. **Read access for QA to the staging database,** or a developer who checks it on request. It's needed to confirm the Trial start, time zone, password hash and UTC times.
  4. **A way to delete or reset test accounts,** so the same test emails can sign up again.

### 4.4 Test data

| Data | Variants |
|---|---|
| Test inboxes | [n] Gmail, Outlook and iCloud addresses; plus-addressing (`qa+1@…`) for many sign-ups; one address that bounces |
| Provider accounts | New and unverified; verified without onboarding (Skip); onboarded; two accounts A and B for isolation; an account signed in on two devices |
| Passwords | 7 characters; 8 with no uppercase; 8 with no digit; 8 with an uppercase and a digit; with special characters; 128 characters; with spaces |
| Company profile | Long business name; name with an apostrophe or accents ("O'Brien & Sons", "José's"); 1 and 3 phones; with and without an address |
| Logos | JPG and PNG under 5 MB; exactly 5 MB; 5 MB + 1 byte; GIF; HEIC from an iPhone; PDF; a `.exe` renamed to `.png` |
| Tax | 0%; 8.25% on the total, added; 8.25% per item, included; 25%; −1%; 25.01% |
| Time zones | America/New_York, America/Chicago, America/Denver, America/Phoenix (no daylight saving time), America/Los_Angeles, Pacific/Honolulu |

---

## 5. Top 5 quality risks for Epic 1, and how each is checked

| # | Risk and impact | Why it's likely | How we check it | Tasks |
|---|---|---|---|---|
| **R1** | **Someone gets into an account that isn't theirs.** The Provider's business data, and later their Customers and money, are exposed. | Sign-up, verification, sign-in, refresh tokens, reset and change password are all new code in one epic, and the backlog and acceptance criteria disagree on several rules (§2.3) | Negative cases for every auth endpoint; one message for a wrong email or password; the same reset response for known and unknown emails; reset and verification links work once and expire after 60 min; the old password fails after a reset or change; tampered and expired JWTs → 401; HTTPS + HSTS; no stack traces | 1.2-T1, T3; 1.3-T2–T4, T6; 1.4-T1; 1.9-T3; 1.1-T3 |
| **R2** | **One Provider sees or changes another Provider's data.** This is the most serious leak in a product where every Provider shares one database, and every later epic relies on this filter. | A global query filter is easy to bypass: raw queries, new entities, IDs taken from the request body | Two accounts, A and B. B's IDs are tried in every Epic 1 endpoint (Company profile, Tax settings, onboarding, account), in the URL and in the body → not-found. Send `providerId` in a request body → ignored. The automated isolation test exists, runs in CI and fails when the filter is removed (dev demo) | 1.3-T5; 1.5-T1; 1.7-T1; 1.8-T1 |
| **R3** | **Confirmation or reset emails don't arrive, land in spam, or their links don't open** from the phone's email app. The Provider can't confirm their email (needed to send documents later) or get back into the account. Sign-up drops off (SM-3). | A new sending domain; Mailpit hides delivery problems locally; Gmail and Outlook in-app browsers handle links and sessions differently | Real inboxes on staging (Gmail, Outlook, iCloud); arrival ≤ 1 min; SPF, DKIM and DMARC pass; inbox, not spam; links opened from the P1 email-app rows of §4.2; expired link → message + **Resend confirmation** works; the banner disappears after confirming | 1.2-T2, T3, T4; 1.4-T1, T2 |
| **R4** | **Business details, tax or time zone are saved wrongly or lost.** From Epic 4 on, every Estimate and Invoice is printed and calculated from them, so a wrong phone or tax setting reaches every Customer. | Several phones, optional address, logo in Blob Storage, four tax options, IANA time zones and UTC storage; edits from two devices; poor signal on site | Save → reload → same values, on both phones; the last phone can't be removed; logo type and size rules; tax limits 0–25%; every tax option combination saves and reloads; IANA time zone stored, times in UTC (database check); network failure keeps the typed data; 409 on an outdated save; the preview block matches the saved data; onboarding Skip → "ready to send" not ready | 1.5-T1, T2; 1.7-T1–T6; 1.8-T1–T3 |
| **R5** | **The screens are hard to use on a phone** for users aged 30–70, many not comfortable with technology. A first bad experience at sign-up loses the user (the product's main promise is simplicity). | Breakpoints, sticky action bars and the phone keyboard interact differently on iOS and Android; large-text settings can break layouts | P1 phones at 360 and 390 px; large text and 200% zoom; tap targets ≥ 48 px; labels above fields; errors in words with focus on the first error; the tab bar ↔ nav rail switch at 1023/1024 px; Back keeps typed data; charter X1 | 1.1-T4, T5; 1.2-T5; 1.5-T2; 1.6-T1–T5; 1.7-T2, T5 |

**Also watched:**
- **An unstable staging pipeline.** Failed migrations or flaky deploys block all testing. The smoke test runs after every deploy, and a failure is logged as a Critical bug for the team.
- **Wrong US formats.** The helpers from 1.1-T6 are used by every later epic.
- **Dependency vulnerabilities.** The CI scans report them; QA checks there are no open high findings at the end of the epic.

---

## 6. Scenarios that must be covered: positive and negative

These are the minimum. Each row becomes at least one test case, marked ⭐ (Must).

| Story | Positive (must work) | Negative and edge cases (must be handled) |
|---|---|---|
| **1.1** | Staging URL opens over HTTPS; placeholder screen at 360 px with no horizontal scroll; `GET /api/status` returns the version, environment and last migration; `/health/live` and `/health/ready` are healthy; tokens match DESIGN.md (colours, type, spacing, radii, focus ring); text scales with large text and 200% zoom; helpers give "$1,234.50", "−$45.00", "11/06/2026", "8:00 AM–12:00 PM" | An `http://` URL → redirected to HTTPS, with an HSTS header; unknown route, malformed JSON or server error → ProblemDetails with a code and no stack trace; phone in dark mode → the app stays light; a pull request with a failing test can't merge; a failed `/api/status` smoke test fails the deploy |
| **1.2** | Valid email + password with an uppercase letter and a digit → account created, signed in, verification email arrives; the link confirms the email and removes the banner; **Resend confirmation** sends a new link; Trial start and browser time zone stored; labels, 56 px controls, sticky full-width button | Password with 7 characters / no uppercase / no digit → error under the field, focus on the first error; special characters accepted; invalid email format; email already in use, including in different letter case and with spaces → field error (C-2); empty form; verification link after 60 min → expired message + Resend; link used twice; tampered token; the old link after a Resend [valid or not: ask]; double tap on **Create account** → one account |
| **1.3** | Correct email and password → land on the app home; the access token refreshes silently while working; after the refresh token expires, the next action opens sign-in and then returns to the same screen; Sign out → P-01 | Wrong password and unknown email → the same single message; a protected page opened while signed out → sign in → that page; browser Back after sign out shows no data; an expired or tampered JWT → 401; **Provider B's IDs on A's session → not-found** on every endpoint |
| **1.4** | "Forgot password" for a known email → link arrives; within 60 min, set a new valid password → signed in; the old password no longer works | Unknown email → the same message, "If an account exists for that email, we've sent a link"; link after 60 min or used twice → "This link has expired. Request a new one."; new password breaks the rules (C-1); several reset requests → [only the latest link works: ask]; reset while signed in on another device → [other sessions end: ask] |
| **1.5** | After sign-up, one screen with "Your business name", "Your phone" and Continue; save → Jobs with "Welcome, {name}."; tax 0% and time zone preset; no tour or pop-up | Phone empty → "Add your phone number"; business name empty → [error or allowed: ask, since the acceptance criteria only cover the phone]; phone in odd formats ("(555) 123-4567", "+1 555…", letters) → [format rule: ask]; **Skip** → Jobs, nothing saved, "ready to send" = not ready (C-4); network failure on Continue → typed data kept |
| **1.6** | Below 1024 px a 64 px bottom tab bar with labelled Jobs and More; from 1024 px a 96 px nav rail; header with title, ← Back below a tab level, bell slot; More → Settings: Company profile, Tax and time zone, Account | At 1023 and 1024 px the right layout shows; no hamburger or drawer; Customers and Calendar tabs not shown yet; browser Back and header ← keep typed data; keyboard: focus visible and in reading order; bell slot has an accessible name; empty, loading and error states shown as in EXPERIENCE.md |
| **1.7** | Edit the name, add a second and third phone, an address and a logo → "Saved." toast for 6 s; preview shows the logo or the initials monogram, the name, all phones and the address; values reload correctly on the other phone | Remove the last phone → "Add at least one phone number"; logo of 5 MB + 1 byte, GIF, HEIC, PDF or a renamed `.exe` → refused with the reason; no license number field; network failure → danger banner, typed data kept, **Try again** works; outdated save from a second device → 409 → "changed on another device" + **Reload**; slow load → skeleton only after 300 ms |
| **1.8** | Set the tax name and rate; on the total or per item; added or included (segmented controls) → saved and reloaded; change the time zone → stored as IANA; times stored in UTC and shown in local time | Rate −0.01% or 25.01% → "Tax must be between 0% and 25%"; 0% and 25% accepted; rate with 3 decimals (8.375%) → [allowed or rounded: ask]; tax name empty with a rate > 0 → [ask]; "deducted" option present or not (C-7); time zone with no daylight saving (Phoenix) and Hawaii |
| **1.9** | Change password with the correct current password and a valid new one → saved; next sign-in uses the new password; Sign out from Account | Wrong current password → "Wrong current password"; new password breaks the rules (C-1); new password the same as the current one → [allowed: ask]; other devices after a password change → [signed out: ask]; no email-change field (C-6) |

---

## 7. Entry and exit criteria

### 7.1 Testing of a task or story can start when

- [ ] **API testing of an endpoint task:** the task issue is closed by its merged PR, deployed to staging, in the OpenAPI spec, and labelled `qa:api-ready`.
- [ ] **UI testing of a story:** every Task sub-issue is closed by a merged PR (Sub-issues progress shows 100%), and the story is in **Ready for QA** on the board.
- [ ] The pipeline is green: build, format, analyzers, ESLint, .NET and Angular tests, dependency scans, migrations and the `/api/status` smoke test (1.1-T8).
- [ ] The build version from `/api/status` is in a comment on the Feature issue.
- [ ] The story has no `needs-decision` label: every §2.3 conflict it depends on is decided, or the team agreed to test the backlog version.
- [ ] Test inboxes, test accounts and (for expiry tests) the shortened staging lifetimes from §4.3 are ready.
- [ ] The story's test cases are merged in `qa/test-cases/epic-1/`, reviewed by the other QA and approved by the BA (done during development).

**Testing stops and the story goes back when:** the smoke run fails, staging is down, or a Critical bug blocks the story's main path. Restart from the entry criteria.

### 7.2 A story is done from the testing side when

- [ ] Every acceptance criterion and every backlog rule for the story has at least one test case **passed on both P1 phones** (iPhone Safari, Android Chrome). For 1.2 and 1.4 the email links also pass from the P1 email-app rows.
- [ ] Its negative cases from §6 pass, and its endpoints pass the API checks in §3.1.
- [ ] **No open Critical or Major bugs** on the story. Minor bugs are logged and the BA agreed to defer them.
- [ ] For 1.2, 1.3 and 1.4 (risk R1) one exploratory session is done and its notes are saved. For 1.3 the automated isolation test runs in CI.
- [ ] The smoke run passes on the same build.
- [ ] A test-run comment is posted on the Feature issue (§8.6). Every bug found is a sub-issue of the story, and the acceptance-criteria checklist in the story is ticked.
- [ ] The QA owner moves the story to **QA passed**. The BA moves it to **Done** and closes it after the client accepts it at the demo, or after [2] business days on staging with no response.

### 7.3 Epic 1 is done when

- [ ] Stories 1.1–1.9 are Done (§7.2), and every §2.3 conflict is decided and reflected in `epics.md` or the backlog.
- [ ] The full Epic 1 regression and the E2E flow pass on the P1 and P2 matrix.
- [ ] The light non-functional checks (§3.5) are run and their results recorded. Failures are fixed or accepted by the client.
- [ ] **0 open Critical and 0 open Major bugs.** Open Minor bugs are listed in the epic report.
- [ ] No open high-severity findings from the dependency scans.

### 7.4 Bug severity

The reporter proposes a severity in the bug issue form (`.github/ISSUE_TEMPLATE/bug_report.yml`). Triage confirms it in the board's **Severity** field.

| Severity | Meaning | Epic 1 examples | Fix target |
|---|---|---|---|
| **Critical** | Security or data problem, or the main path is blocked with no workaround | Provider B sees A's profile; sign-up or sign-in broken; a reset link works twice; staging deploy broken; stack trace in a response | A dev picks it up the same day, before any new task |
| **Major** | A story doesn't meet its criteria, but there's a workaround or it affects a minority | Verification email lands in spam in Outlook; the 409 message doesn't show; layout breaks at 200% zoom; Skip saves data | Fixed in the current iteration, before new tasks |
| **Minor** | Cosmetic, wording, or a rare edge case with no security or data impact | Toast shows for 4 s instead of 6; misaligned icon; typo | Backlog; the BA sets the iteration |

---

## 8. Working on the GitHub board

All planning, development, testing and acceptance status lives in **one GitHub Project** linked to `Reenbit/camp-2026-mmartsinko`. Nothing is tracked in chat or in side spreadsheets. If it isn't on the board, it isn't happening.

### 8.1 What goes where

| Thing | In GitHub | Created by |
|---|---|---|
**The epic is a label, and a user story is an issue of type Feature.** Every item in Epic 1 (Features, Tasks and Bugs) carries the epic label, so any view can be narrowed to one epic.

| Thing | In GitHub | Created by |
|---|---|---|
| **Epic** (1–10) | A **label**: `Epic 1`, `Epic 2`… [use the exact names already created] | Already created |
| **User story** (1.1–1.9) | An issue of type **Feature** (User story form), label `Epic 1`. Title: `1.2 Sign up with email and password`. The body holds the acceptance criteria as a checklist and the QA done-checklist from §7.2 | BA |
| **Backlog task** (1.x-Tn) | An issue of type **Task** (Task form), label `Epic 1`, added as a **sub-issue** of its Feature. Title: `1.2-T1 Connect ASP.NET Core Identity and create the sign-up endpoint`. Assigned to one dev | BA or dev lead, at planning |
| **Pull request** | Its description says `Closes #<task>`, so merging closes the task. It links the Feature too. Uses `.github/pull_request_template.md` | Dev |
| **Bug** | An issue of type **Bug** (Bug form), label `Epic 1`, added as a **sub-issue of the Feature it breaks** | Whoever finds it (usually QA) |
| **Decision** (§2.3 C-1 to C-8) | An issue of type **Task** with labels `decision` and `needs-decision`, linked from every Feature it blocks. Those Features also get `needs-decision` until it's closed | BA |
| **Test cases** | Markdown files in `qa/test-cases/epic-1/story-1.<n>.md`, added by PR | Story's QA owner |
| **API requests** | `qa/api/` in the repo (§3.1) | QA, devs |
| **Test results** | A **test-run comment** on the Feature (§8.6) | QA |
| **E2E and end-of-epic regression** | One issue of type **Task** per run, `E2E – Epic 1 – Week 1`, labels `Epic 1` and `test-run` | QA |
| **Weekly status** | One issue of type **Task** per week, `QA status – Week <n>`, label `report` (§8.8) | QA on duty |
| **Week** | The board's **Iteration** field: Week 1, Week 2… (1 week each) | Dev lead |

The issue forms and the PR template are in the repo. Each form sets the issue type, but **the epic label is added by hand** (a form can't choose it from the story number):
- `.github/ISSUE_TEMPLATE/story.yml` (type Feature)
- `.github/ISSUE_TEMPLATE/task.yml` (type Task)
- `.github/ISSUE_TEMPLATE/bug_report.yml` (type Bug)
- `.github/pull_request_template.md`

They take effect once they're merged to `main`.

### 8.2 Board fields

| Field | Type | Values | Set on | Set by |
|---|---|---|---|---|
| **Status** | Single select | Backlog · To do · In progress · In review · Ready for QA · In QA · QA passed · Client review · Done | All items | See §8.3 |
| **Type** | Built-in (issue type) | Feature · Task · Bug | All issues | The issue form |
| **Labels** | Built-in | `Epic 1` … plus the labels in §8.4 | All issues | Creator (epic label); see §8.4 |
| **Parent issue** | Built-in | The Feature a Task or Bug belongs to | Tasks, bugs | Automatic once added as a sub-issue. It's what lets views group by user story |
| **Sub-issues progress** | Built-in | Sub-issues closed / total | Features | Automatic |
| **QA owner** | Single select | QA-1 · QA-2 | Features and bugs | BA at planning (§10). Assignees stay the devs |
| **Severity** | Single select | Critical · Major · Minor | Bugs | Triage (§7.4) |
| **Iteration** | Iteration | Week 1, Week 2… | Features, tasks | Dev lead at planning |
| **Build** | Text | Version from `/api/status` | Bugs (found in / fixed in) | QA, dev |

### 8.3 Status flow, and who moves the card

**Features (user stories):**

```
Backlog → To do → In progress → Ready for QA → In QA ─┬─→ QA passed → Client review → Done
                      ↑                               │                     └─→ change request = new Feature
                      └──── Bug sub-issue opened ─────┘
```

**Tasks:** To do → In progress → In review (PR open) → Done (PR merged, closed automatically).

**Bugs:** To do (triaged) → In progress → In review → Ready for QA (retest) → Done (QA closes it).

| Status | Means | Who moves it here | Limit |
|---|---|---|---|
| Backlog | Not planned yet | BA | — |
| To do | Planned for this iteration | Dev lead, at planning | — |
| In progress | Feature: at least one Task started. Task or Bug: a dev is coding it | Dev | **≤ 2 Tasks or Bugs per dev** |
| In review | A PR is open (Tasks and Bugs only) | Dev, by opening the PR | — |
| Ready for QA | Feature: every Task closed, deploy green, build commented. Bug: fix merged and deployed, build in the **Build** field | Dev lead (Feature); fixing dev (Bug) | If more than 3 Features wait here, a dev helps with automation or the smoke run instead of starting a new Task |
| In QA | The QA owner is testing it | QA owner | **≤ 2 Features per QA** |
| QA passed | §7.2 met | QA owner | — |
| Client review | Shown at the demo; waiting [2] business days | BA | — |
| Done | Accepted. The issue is closed | BA (Features); QA (Bugs); automatic (Tasks) | — |

**Rules:**
- **Only QA closes Bugs,** after a retest on the build named in the fix.
- **Only the BA closes Features.**
- **Tasks close only by merging their PR.**
- A dev finishes Critical and Major Bugs before starting a new Task.
- When QA finds a bug in a Feature that's In QA, the Feature goes back to **In progress** and the Bug is added as its sub-issue. When every Bug sub-issue is closed, the Feature returns to **Ready for QA**, and QA re-runs only the failed cases plus the smoke run.

### 8.4 Labels

| Label | Meaning | Added by |
|---|---|---|
| `Epic 1` … `Epic 10` [exact names as created] | The epic. Put it on every Feature, Task and Bug of that epic | Whoever creates the issue |
| `decision` | A §2.3 decision issue | BA |
| `needs-decision` | Blocked by an open §2.3 conflict | BA |
| `test-run` · `report` | E2E or regression run issues; weekly status issues | QA |
| `qa:api-ready` | Endpoint task merged and in the OpenAPI spec; QA can test it before the screen exists | Dev, after the merge |
| `qa:api-passed` | QA's API checks (§3.1) passed for this task | QA |
| `blocked` | Can't move. The reason is in the last comment | Anyone |
| `found:qa` · `found:exploratory` · `found:regression` · `found:client` | Where a bug was found | Reporter |
| `platform:ios` · `platform:android` · `platform:desktop` · `platform:email-link` · `platform:api` | Where a bug shows up | Reporter |
| `change-request` | The client wants it different from the criteria. The BA turns it into a new Feature | BA |

The issue type (Feature, Task, Bug) replaces any `type:` labels. Don't add both.

### 8.5 Board views

GitHub Project views, with filters in the board's own syntax. Add `label:"Epic 1"` to any filter to see one epic only.

| View | Layout | Filter | Group by | Used by, and when |
|---|---|---|---|---|
| **Board** | Board, columns = Status | `iteration:@current type:Feature,Bug` | — | Everyone, at the daily standup |
| **User stories** | Table | `type:Feature` | Iteration; columns Status, Labels, Sub-issues progress, QA owner | Dev lead and BA, at planning |
| **Dev tasks** | Board | `type:Task iteration:@current -label:decision,test-run,report` | Assignees | The 3 devs |
| **QA queue** | Table | `status:"Ready for QA","In QA"` | QA owner | The 2 QA, every morning |
| **API ready** | Table | `type:Task label:"qa:api-ready" -label:"qa:api-passed"` | Parent issue | The 2 QA, between Features |
| **Bugs** | Table | `type:Bug is:open` | Severity; column Parent issue | Triage |
| **Decisions** | Table | `label:"needs-decision" is:open` | — | BA |
| **Epic 1 tree** | Table | `label:"Epic 1"` | Parent issue | Everyone: one row group per user story with its Tasks and Bugs |

**Built-in workflows to switch on** (Project → Workflows):
- **Auto-add to project:** issues and PRs from this repo.
- **Item added to project:** Status → Backlog.
- **Item reopened:** Status → In progress.
- **Item closed:** Status → Done.
- **Pull request merged:** Status → Done.
- **Auto-archive items:** Done for more than 14 days.

### 8.6 Test-run comment (paste on the Feature issue)

```markdown
### Test run: story 1.2 · build [version] · [YYYY-MM-DD]
Tester: [QA-1 / QA-2] · Second phone: [QA-2 / QA-1]
Devices: [iPhone model, iOS x, Safari] · [Android model, Android x, Chrome] · email links from [apps]

| Result | Count | Cases |
|---|---|---|
| Passed | 18 | TC-1.2-01…18 |
| Failed | 2 | TC-1.2-07 → #[bug], TC-1.2-11 → #[bug] |
| Blocked | 0 | |

Not run, and why: [none / TC-1.2-15 waits for C-2]
Verdict: QA passed / back to In progress
```

### 8.7 Weekly rhythm for 2 QA and 3 devs

| When | What | Who | View |
|---|---|---|---|
| Daily, 15 min | Standup. Walk the board **right to left**: Client review → QA passed → In QA → Ready for QA → In progress. Finishing comes before starting | Everyone | Board |
| Monday | Iteration planning. Devs estimate the tasks; QA estimates test effort per story and takes ownership (§10) | BA, devs, QA | Stories |
| Monday–Tuesday | QA writes the test cases for the week's stories while devs build them | QA | — |
| Tuesday and Thursday, 20 min | Bug triage: confirm the Severity, set the Iteration, assign a dev | QA on duty, dev lead, BA | Bugs |
| Thursday [14:00] | **Demo cut-off:** later merges go to next week's demo, so the demo build is stable | Devs | — |
| Thursday–Friday | Weekly regression on the demo build: each QA runs their own stories, then swaps phones | Both QA | QA queue |
| Friday | Client demo; weekly status issue posted | BA, QA on duty | Board |

**How 2 QA keep up with 3 devs:**
- **Test early.** Test cases are written during development, and endpoints are tested as soon as they're labelled `qa:api-ready`. QA work spreads across the week instead of piling up at the end.
- **Devs check first.** The PR template asks for a 360 px screenshot and "How to test" notes. That catches layout and obvious bugs before QA.
- **Automate the repeats.** The smoke run, isolation and auth API flows go into CI (§3.3), so manual regression stays small.
- **Finish before starting.** WIP limits (§8.3): when QA is the bottleneck, devs fix bugs or help with automation rather than start new tasks.

### 8.8 Weekly status issue

Title it `QA status – Week <n> – build <version>` and paste in:

| Story | QA owner | Status | Tasks closed / total | Test cases: planned / run / passed / failed / blocked | Open bugs: Critical / Major / Minor |
|---|---|---|---|---|---|
| 1.1 Skeleton | QA-2 | | / 8 | / / / / | / / |
| 1.2 Sign up | QA-1 | | / 5 | / / / / | / / |
| 1.3 Sign in, session | QA-1 | | / 6 | / / / / | / / |
| 1.4 Reset password | QA-1 | | / 2 | / / / / | / / |
| 1.5 Onboarding | QA-2 | | / 2 | / / / / | / / |
| 1.6 App shell | QA-2 | | / 5 | / / / / | / / |
| 1.7 Company profile | QA-2 | | / 6 | / / / / | / / |
| 1.8 Tax, time zone | QA-2 | | / 3 | / / / / | / / |
| 1.9 Account | QA-1 | | / [1–3, C-8] | / / / / | / / |

Below the table:
- Open decisions (link the issues).
- Risks R1–R5: any change.
- Smoke results this week.
- Red pipeline runs on `main`.
- Stories in Ready for QA for more than [2] days.
- The bug trend: Critical and Major bugs opened vs closed.

---

## 9. Traceability

Traceability comes from the issue hierarchy, not from a separate table:

```
Label "Epic 1"
└─ Feature #12  "1.2 Sign up…"        ← acceptance criteria checklist, test-run comments
   ├─ Task #13  "1.2-T1 …"            ← closed by PR #40 ("Closes #13")
   ├─ Task #14  "1.2-T2 …"
   ├─ Bug  #51  "Sign-up accepts a password with no digit"   ← sub-issue of #12, found in build x
   └─ (test cases)  qa/test-cases/epic-1/story-1.2.md   ← each TC names its task and acceptance criterion
```

- **From a requirement to its tests:** the Feature's acceptance criteria checklist → the TC IDs in `story-1.2.md`.
- **From a bug to its rule:** the bug form's "Expected" field names the acceptance criterion, backlog task or TC.
- **From code to a task:** the `Closes #` link on the PR.

---

## 10. Who does what (2 QA, 3 devs, BA)

### 10.1 QA ownership

Each story has one QA owner, who writes its test cases, tests it, files its bugs and posts the test runs. The other QA peer-reviews the cases and runs the second P1 phone.

| | QA-1: auth and security | QA-2: foundation, UI and data |
|---|---|---|
| Stories | 1.2, 1.3, 1.4, 1.9 | 1.1, 1.5, 1.6, 1.7, 1.8 |
| Risks (§5) | R1 accounts, R2 isolation, R3 email links | R4 profile and tax data, R5 phones and readability |
| Also owns | The `qa/api/` collection; the isolation and auth automation, with Dev-1; email inbox setup; the security basics in §3.5 | The device matrix; the responsive, large-text and performance checks in §3.5; the smoke run checklist |
| Main devices | iPhone (P1) + iPhone email apps; Mac Safari (P2) | Android (P1) + Android email apps; Windows Chrome and Edge (P2) |
| Week 1 load | 1.2, 1.3, 1.4 | 1.1, 1.5 (+ 1.6 stretch) |

**Shared:**
- The smoke run on duty rotates weekly (QA-1 in odd weeks, QA-2 in even weeks).
- Exploratory charters X2, X3 and X5 are done in pairs.
- E2E runs in parallel, one phone each.
- When one QA is out, the other takes their In QA stories first, then Ready for QA.

### 10.2 Dev split (proposal; the dev lead decides)

| Dev | Area | Epic 1 tasks | Count |
|---|---|---|---|
| Dev-1 | Auth, full stack | 1.2-T1, T3, T5 · 1.3-T1–T6 · 1.4-T1, T2 · 1.9-T3 | 12 |
| Dev-2 | UI foundation and app shell | 1.1-T4, T5, T6 · 1.2-T4 · 1.6-T1–T5 · 1.7-T4 · 1.8-T1–T3 | 13 |
| Dev-3 | Platform, pipeline, Company profile | 1.1-T1, T2, T3, T7, T8 · 1.2-T2 · 1.5-T1, T2 · 1.7-T1, T2, T3, T5, T6 | 13 |

- **Order matters in Week 1:** Dev-3 starts with 1.1-T1 to T3 and T8. Everyone else builds on them, and QA can't start until staging deploys.
- **Pairing with QA:** Dev-1 pairs with QA-1, and Dev-2 and Dev-3 pair with QA-2. They're each other's first contact for "how do I test this" and "can't reproduce".

### 10.3 Schedule

| What | Who | When |
|---|---|---|
| Board, fields, views, labels and workflows set up (§8); issue forms merged | Dev lead + QA-1 | Before Week 1 planning: [date] |
| Stories and task sub-issues created from the backlog | BA | Before Week 1 planning: [date] |
| §2.3 decision issues opened, then decided | BA (with the client where needed) | Opened now; decided before the affected story is Ready for QA |
| Test plan agreed | QA-1, QA-2, dev lead, BA; client signs §1, §2.1, §7.3 | [date] |
| Design review (1.3-T1, 1.6-T1, 1.7-T2, 1.8-T2) | Story's QA owner + BA | When the design task is In review |
| Week 1 demo (1.1–1.5; stretch 1.6) | BA demos; client accepts | [date] |
| Full Epic 1 regression and test report | QA-1 + QA-2 | End of Epic 1: [date] |

---

## Change log

| Date | Change | By |
|---|---|---|
| 2026-10-19 | First one-screen draft | QA |
| 2026-11-02 | v2: whole-MVP plan from PRD v3 and the epics | QA |
| 2026-11-02 | v3: rebuilt for Epic 1 from the backlog (stories 1.1–1.9, tasks 1.x-Tn): the stack, environments and endpoints; the backlog vs `epics.md` conflicts (§2.3); Epic 1 risks, scenarios, entry and exit criteria, and tracking per task | QA |
| 2026-11-02 | v4: set up for the GitHub board and a team of 2 QA + 3 devs. §8 now covers board fields, statuses and who moves them, labels, views, workflows, the test-run comment, the weekly rhythm and the weekly status issue. §9 traceability now comes from the issue hierarchy. §10 adds QA ownership and the dev split. Entry and exit criteria, severity fix targets and test levels updated to match. Issue forms and PR template added in `.github/` | QA |
| 2026-11-02 | v4.1: matched to the board as set up: the epic is a label (`Epic 1`) and a user story is an issue of type Feature; tasks and bugs use the Task and Bug issue types. `type:*` labels and the milestone and Story field removed; views filter by type and group by Parent issue. Issue forms now set the issue type | QA |
