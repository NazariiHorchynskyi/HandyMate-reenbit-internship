---
title: 'Test case template'
status: v2 (matches the Epic 1 test plan and the GitHub board)
updated: '2026-11-02'
---

# Test case template

## How it works

- **One Markdown file per user story:** `qa/test-cases/epic-<n>/story-<n.m>.md`, for example `qa/test-cases/epic-1/story-1.2.md`. Copy the [story file skeleton](#story-file-skeleton) below.
- **Written by the story's QA owner** while the devs build the story (test plan §10).
- **Added by pull request:** the other QA reviews it, the BA approves it, and the PR links the Feature issue. The cases must be merged before the Feature can move to **Ready for QA** (test plan §7.1).
- **The file holds the test design only.** Results go in a **test-run comment on the Feature issue** (test plan §8.6). A failed case gets a Bug issue, linked in that comment.

  This replaces the old Actual result, Status, Device, Tested by, Date and Bug ID fields. One case runs on several phones and builds, and a single "Actual result" field in the file would overwrite that history.
- **IDs never change:** `TC-<story>-<nn>`, for example `TC-1.2-07`. If a case is no longer needed, mark it **Retired** and don't reuse its number.

## Fields

| Field | What to write | Who needs it |
|---|---|---|
| **ID and title** | `TC-1.2-07 · Sign-up refuses a password with no uppercase letter`: what is checked, in plain words | Everyone |
| **Feature** | The user story issue: `#12 1.2 Sign up with email and password` | BA, devs |
| **Covers** | The rule it checks: an acceptance criterion (`AC2`), a backlog task rule (`1.2-T1`) or a test plan scenario (`§6 row 1.2`). At least one | BA: coverage |
| **Risk** | R1–R5 from test plan §5, if any | QA: what to run first |
| **Priority** | **⭐ Must:** in the regression set and needed for "done". **Should:** run every time the story is tested. **Could:** when time allows | QA, dev lead |
| **Type** | Positive · Negative · Boundary · Security · Usability | QA |
| **Level** | API · UI · E2E · Non-functional | QA, devs |
| **Run on** | The rows of test plan §4.2 it must pass on: `P1 phones`, `P1 email links`, `API`, `P2 desktop`, `P3` | QA |
| **Automation** | Manual · Automated (where: CI job or `qa/api/` file) · Candidate | Devs |
| **Preconditions** | The state before step 1: signed in or not, which account, which settings | QA, devs |
| **Test data** | The exact values, taken from test plan §4.4. Never a real person's data | QA, devs |
| **Steps and expected** | Numbered steps, each with its expected result. Name the screen or endpoint. Put the exact message text in quotes | QA, devs |
| **Notes** | Open questions (`waits for C-2`, `[ask]`), known limits | QA, BA |
| **Case status** | Draft · Ready · Blocked (by a decision, with the link) · Retired | QA |

**Writing rules:**
- One case checks one thing. A different expected result is a different case.
- Expected results are checkable: "the error 'Add your phone number' shows under the phone field". Not "an error appears".
- Steps start from a state anyone can set up with the test data. No "continue from the previous case".
- API cases give the method, path, body and the expected status code and error code.
- No passwords of real accounts, tokens or personal data. Use the test inboxes and the test data in the plan.

---

## Story file skeleton

Copy everything below into `qa/test-cases/epic-<n>/story-<n.m>.md`.

````markdown
# Test cases: <n.m> <story name>

**Feature:** #<issue> · **Epic label:** `Epic <n>` · **QA owner:** QA-<1/2> · **Peer review:** QA-<2/1> ☐ · **BA approval:** ☐
**Sources:** backlog tasks <n.m>-T1…Tn · `epics.md` story <n.m> · test plan §6 row <n.m> · decisions: <#issue or none>

## Coverage

| Rule | Source | Test cases | Covered |
|---|---|---|---|
| AC1: <short> | epics.md | TC-<n.m>-01, -02 | ☐ |
| <rule> | <n.m>-T1 | TC-<n.m>-03 | ☐ |

## Test cases

### TC-<n.m>-01 · <what is checked> ⭐

| Field | Value |
|---|---|
| Covers | <AC / task rule / §6 row> |
| Risk | <R1–R5 or —> |
| Priority | ⭐ Must / Should / Could |
| Type · Level | <Positive / Negative / Boundary / Security / Usability> · <API / UI / E2E / Non-functional> |
| Run on | <P1 phones / P1 email links / API / P2 desktop / P3> |
| Automation | <Manual / Automated: where / Candidate> |
| Preconditions | <state before step 1> |
| Test data | <exact values> |
| Case status | Draft / Ready / Blocked: <link> / Retired |

| # | Step | Expected result |
|---|---|---|
| 1 | <action> | <checkable result> |
| 2 | <action> | <checkable result> |

**Notes:** <open questions, limits, or —>

## Open questions affecting these cases

| Question | Cases | Status |
|---|---|---|
| <C-n / [ask]> | TC-<n.m>-.. | Open / Decided: <answer> |
````

---

## Example: three cases from story 1.2

### TC-1.2-01 · A new Provider signs up with a valid email and password ⭐

| Field | Value |
|---|---|
| Covers | AC1 (account created, verification email sent, signed in); 1.2-T1 |
| Risk | R1, R3 |
| Priority | ⭐ Must |
| Type · Level | Positive · UI |
| Run on | P1 phones; the email from P1 email links |
| Automation | Candidate (API part) |
| Preconditions | Signed out. The test email isn't registered |
| Test data | Email `qa+0102@[test domain]`; password `Plumber2026` |
| Case status | Ready |

| # | Step | Expected result |
|---|---|---|
| 1 | Open the staging URL and go to P-01 Sign up | Email and password fields with visible labels above them; full-width **Create account** button in the sticky action bar |
| 2 | Enter the test email and password, then tap **Create account** | Signed in and in the app; info banner "Confirm your email to send documents." with **Resend confirmation** |
| 3 | Open the test inbox | The verification email arrives within 1 minute; the sender name shows the product |
| 4 | Tap the link in the email | The email is marked verified; back in the app, the banner is gone |

**Notes:** Trial start and time zone storage are checked by TC-1.2-12 (database check with a dev).

### TC-1.2-05 · Sign-up refuses a password with no uppercase letter ⭐

| Field | Value |
|---|---|
| Covers | 1.2-T1 password rule; AC2 (error under the field, focus on the first error) |
| Risk | R1 |
| Priority | ⭐ Must |
| Type · Level | Boundary · UI |
| Run on | P1 phones |
| Automation | Manual |
| Preconditions | Signed out, on P-01 Sign up |
| Test data | Email `qa+0105@[test domain]`; password `plumber2026` (8+ characters, a digit, no uppercase) |
| Case status | Blocked: decision C-1 (#[issue]) |

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email and password, then tap **Create account** | No account is created. Under the password field: the error in words, with an icon and colour |
| 2 | Look at where the focus is | Focus is on the password field (the first field with an error) |

**Notes:** If C-1 drops the uppercase rule, this case is **Retired** and TC-1.2-04 (7 characters) covers the only rule left.

### TC-1.2-08 · The sign-up API refuses a password with no digit

| Field | Value |
|---|---|
| Covers | 1.2-T1 password rule; 1.1-T3 (ProblemDetails, no system details) |
| Risk | R1 |
| Priority | Should |
| Type · Level | Negative · API |
| Run on | API (staging) |
| Automation | Automated: `qa/api/auth/sign-up.http` |
| Preconditions | No token needed |
| Test data | `{"email": "qa+0108@[test domain]", "password": "Plumbers"}` |
| Case status | Ready |

| # | Step | Expected result |
|---|---|---|
| 1 | `POST /api/auth/sign-up` with the test data | `400`; ProblemDetails body with a stable error code [code from the OpenAPI spec]; no stack trace or server details |
| 2 | `POST /api/auth/sign-in` with the same email and password | `401` / `auth.invalid_credentials`: no account was created |
