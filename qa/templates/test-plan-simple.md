# Test plan: Epic 1 — Account, onboarding and Company profile

## 1. Introduction

### 1.1 Product overview

A mobile web app for a one-person service business. The first client is the owner of an HVAC company in the US. Users open the app in the browser on their phone. In Epic 1 they create an account, sign in, and fill in their company details.

### 1.2 Team

2 QA/BA specialists and 3 developers. Each QA/BA works with the client, writes stories and AC, and tests them. Test cases are reviewed by the other QA/BA.

---

## 2. Scope

### 2.1 In scope

| Story | What we check | When |
|---|---|---|
| **1.1 The app is online** | Staging opens with the padlock (https); the first screen fits the phone with no sideways scrolling | Week 1 |
| **1.2 Sign up** | Create an account with email, password and **Confirm password**; password rules (a separate error for each broken rule); passwords don't match; email already used; the confirmation email arrives and its link works; **Resend** | Week 1 |
| **1.3 Sign in and sign out** | Correct password; no account for the email; wrong password; staying signed in; sign out (all tabs on this device; other devices stay signed in); user B can't open user A's pages | Week 1 |
| **1.4 Forgot password** | Email with an account: the reset email arrives. No account: the message and **Create an account**, no email is sent. The link works once and expires after 60 minutes; **Confirm password**; passwords don't match; the new password works and the old one doesn't | Week 1 |
| **1.5 First screen after sign-up** | Business name and phone, **Continue**, **Skip**; the welcome message | Week 1 |
| **1.6 App menu** | Bottom tabs (Jobs, More); **Back**; the More menu | Week 1, if there's time |
| **1.7 Company profile** | Edit the name, one or two phones, address and logo (JPG or PNG, up to 1 MB); the "Saved." message; saving with no phone is refused | Later |
| **1.8 Tax and time zone** | Tax name and rate (0–100%, up to 3 decimal places); tax options; the time zone is saved | Later |
| **1.9 Account** | Change the password; sign out | Later |

Rules not yet confirmed with the client are tested as written in the backlog.

### 2.2 Out of scope

- Features from later epics: customers, jobs, estimates, invoices, payments, calendar, subscription.
- Laptops, desktop computers and tablets.
- API, database, server, pipeline and automated tests (covered by developers).
- Load testing, penetration testing, measuring tools.
- Full accessibility audit and screen readers.
- Dark theme, other languages, offline mode, a native app.
- Changing the account email.

---

## 3. Test approach

### 3.1 Test types

| Type | Description | When |
|---|---|---|
| **Positive testing** | Valid input: the app does what the AC says | Each story, once the entry criteria are met |
| **Negative testing** | Wrong or empty input: the app refuses it with a clear message, and nothing is saved | Each story, once the entry criteria are met |
| **Smoke testing** | 15-minute check of the main path: open the app, sign up, sign in, sign out | Every new build on staging |
| **Regression testing** | High priority test cases of finished stories are run again | Weekly, before the demo |
| **Exploratory testing** | 60-minute session with one goal, e.g. "sign up as a 60-year-old user with large text" | Once per story |
| **Acceptance testing** | The client checks each story at the demo and accepts it or reports a problem | Weekly demo, led by the QA/BA |
| **UI and usability checks** | The checklist in 3.2 | Each story |

### 3.2 UI and usability checklist

- The screen fits the phone: no sideways scrolling.
- With large text or zoom, nothing is cut off.
- Buttons are easy to tap with a thumb.
- Every field has a label; errors are shown in words under the field.
- Error screens show a plain message, never technical text.
- The screen opens in about 3 seconds on mobile data.
- After **Sign out**, **Back** shows no personal data.
- Emails arrive within 1 minute, in the inbox and not in spam.

### 3.3 Test design techniques

- **Boundary value analysis:** test just below, at, and just above a limit. Password of at least 8 characters → 7, 8 and 9 characters.
- **Equivalence partitioning:** one value from each group. Email: valid, without @, empty, already registered.
- **One invalid value per negative test.**

---

## 4. Test environment

### 4.1 Environment

- **Staging:** [URL], updated after each merge.
- **Build version:** shown at [where on staging]; recorded in every test run and bug.
- **Emails:** sent only to the team's test inboxes.

### 4.2 Devices

| Device | Browser | Used for |
|---|---|---|
| iPhone [model], iOS [version] | Safari | Every story |
| Android phone [model], Android [version] | Chrome | Every story |
| Email apps: Gmail, Outlook, iPhone Mail | On the phones | Stories 1.2 and 1.4 |

Both phones are tested in parallel: one QA on the iPhone, the other on Android, running the same test cases. A test case passes only if it passes on both phones.

### 4.3 Test data

- **Test emails:** [list]; for new accounts use `qa+1@[domain]`, `qa+2@[domain]`…; an email with no account
- **Accounts:** two test accounts, A and B, for data isolation checks.
- **Passwords:** valid `Plumber2026`; 7 characters `Plumb1A`; no digit `Plumbers`; no uppercase `plumber2026`; Confirm password that differs: `Plumber2027`.
- **Company:** a long name; a name with an apostrophe ("O'Brien & Sons"); 1 phone and 2 phones.
- **Logo:** small JPG and PNG; a file just over 1 MB; a PDF.
- **Tax:** 0, 8.25, 8.875, 100, 150; a fourth decimal place (`8.8755`); letters (`abc`).
- No real personal data or real passwords.

---

## 5. Risks and mitigation

| # | Risk | Mitigation |
|---|---|---|
| **R1** | **Unauthorized access to an account** | A wrong password is refused with "Email or password is incorrect.", which doesn't say which part is wrong. An unknown email shows "We couldn't find an account with that email." (agreed with the client on 2026-11-12). A reset link works only once. The old password stops working after a change. After sign out, **Back** shows nothing |
| **R2** | **User B sees user A's data** | Sign in as A and copy the Company profile link. Sign in as B on the other phone and open it → "not found" |
| **R3** | **Emails don't arrive, or their links don't open** | Sign up and reset the password with Gmail, Outlook and iCloud inboxes. The email arrives within 1 minute, not in spam. Open the link from the email app on both phones |
| **R4** | **Company details or tax are saved wrongly or lost** | Save → reopen → the same values, on both phones. The last phone can't be removed. The tax rate is saved exactly as typed. Airplane mode while saving → the typed text stays |
| **R5** | **Poor usability on a phone for older users** | Large text and zoom; small screen; easy-to-tap buttons; clear errors; the keyboard doesn't hide the button |

---

## 6. Entry and exit criteria

### 6.1 Entry criteria

- [ ] The story is finalized, documented and approved (not in review).
- [ ] Development is complete, and all the story's functionality is deployed to staging; the build version is known.
- [ ] Test cases are written and reviewed by the other QA/BA.
- [ ] Required test data and test accounts are available.
- [ ] No open question blocks the story.

### 6.2 Suspension criteria

Testing stops and the dev lead is informed if:

- Staging is down, the smoke test fails, or the main path is blocked.
- A change request is received that changes the whole implemented logic.

### 6.3 Exit criteria

For the current scope (Epic 1):

- [ ] 100% of planned test cases are executed; at least 95% of executed test cases passed, and all High priority test cases passed.
- [ ] Every AC has at least one passed test case.
- [ ] Passed on the iPhone and on Android.
- [ ] No open bugs with Critical or Major severity, or with High priority.
- [ ] Remaining bugs are filed, triaged, and the client agreed to fix them later.
- [ ] The final regression passed on both phones.
- [ ] A test summary report is shared with the team and the client.

---

## 7. Defect management

Bugs are reported with the bug report template, as GitHub issues of type **Bug** with the label `Epic 1`, added as a sub-issue of the story. Each bug is reproduced twice and checked for duplicates before filing.

Severity and priority are set separately. Severity is how much the bug breaks; priority is how soon it must be fixed for this release. A Minor bug can have High priority, e.g. a typo in the sign-up email.

### 7.1 Severity

| Severity | Meaning | Example |
|---|---|---|
| **Critical** | Security or data problem, or the main path is blocked with no workaround | User B sees A's profile; nobody can sign up; staging is down |
| **Major** | An AC isn't met, but there's a workaround | The email lands in spam; the layout breaks with large text |
| **Minor** | Cosmetic or wording issue | Wrong spacing; a typo |

### 7.2 Priority

| Priority | Fix |
|---|---|
| **High** | Immediately |
| **Medium** | This week |
| **Low** | Later |

### 7.3 Defect life cycle

| Status | Meaning |
|---|---|
| **New** | The bug is just created by QA |
| **Active** | A developer started working on it |
| **PR review** | The fix is in a pull request, waiting for code review |
| **QA testing** | The fix is on staging; QA retests it |
| **Closed** | QA verified the fix |

If the retest fails, the bug goes back to **Active** with a comment. When the app also has a production environment, **Resolved** is added before **Closed**: Resolved after the check on staging, Closed after the check on production.

---

## 8. Approval

The test plan is approved before testing of Epic 1 starts. Changes to scope, devices or exit criteria are approved the same way.

| Role | Responsibility | Name | Date | Approved |
|---|---|---|---|---|
| **QA/BA** | Prepared the test plan | [name] | [date] | ☐ |
| **QA/BA** | Reviewed the test plan | [name] | [date] | ☐ |
| **Dev lead** | Confirms the environment, builds and test accounts | [name] | [date] | ☐ |
| **Client** | Approves the scope and the exit criteria | [name] | [date] | ☐ |
