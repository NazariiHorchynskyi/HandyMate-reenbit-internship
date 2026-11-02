---
title: 'Bug report template'
status: v2 (matches the GitHub Bug form and the Epic 1 test plan)
updated: '2026-11-02'
---

# Bug report template

## How it works

- **Every bug is a GitHub issue of type Bug,** filed with the **Bug** form (`.github/ISSUE_TEMPLATE/bug_report.yml`). This page explains each field of that form and what happens to the bug afterwards.
- **One bug per issue.** Two problems are two issues, even on the same screen.
- **Before filing:**
  - Reproduce it twice.
  - Check the Feature's Bug sub-issues for a duplicate. If you find one, comment on it with your build and device instead.
- **Who files:**
  - Usually QA.
  - A dev who finds a bug outside their current task also files one.
  - When the client reports something at the demo or on staging, the BA or the QA owner files it with **Found during: Client review**.

## Fields (in the order of the form)

| Field | What to write | Example |
|---|---|---|
| **Title** | What is wrong, and when. The symptom, not the guess at the cause. Under about 80 characters | `Sign-up accepts a password with no digit` |
| **User story (Feature) issue** | The Feature this bug breaks | `#12 (1.2 Sign up with email and password)` |
| **Severity** (proposed) | Critical, Major or Minor, using the table below. Triage confirms it | Major |
| **Where** | App screen · Email link (verification or password reset) · API · Pipeline or staging | App screen |
| **Environment** | Staging, or Local (Docker Compose) | Staging |
| **Build** | The version from `GET /api/status` at the time of the bug | `0.1.23` |
| **Device, OS and browser** | Model, OS version, browser and version. For email links, the email app as well | `Galaxy S23, Android 15, Chrome 130` |
| **Steps to reproduce** | Numbered, from a state anyone can set up. Include the test data. Only the steps that matter | see the example |
| **Expected** | What should happen, and **the rule that says so**: an acceptance criterion, a backlog task (`1.2-T1`) or a test case (`TC-1.2-08`) | `Refused: the password needs at least one digit (1.2-T1, TC-1.2-06)` |
| **Actual** | What happened instead. Exact messages in quotes | `Account created and signed in` |
| **Evidence** | Screenshot, screen recording, or the API request and response. Never passwords, tokens or real personal data | screenshot |
| **Found during** | QA testing · Exploratory session · Regression or smoke · Client review · Development | QA testing |

## Severity

| Severity | Meaning | Epic 1 examples | Fix target |
|---|---|---|---|
| **Critical** | Security or data problem, or the main path is blocked with no workaround | Provider B sees A's profile; sign-up or sign-in broken; a reset link works twice; staging deploy broken; stack trace in a response | A dev picks it up the same day, before any new task |
| **Major** | Doesn't meet its criteria, but there's a workaround or it affects a minority | Verification email lands in spam in Outlook; the 409 message doesn't show; layout breaks at 200% zoom; Skip saves data | Fixed in the current iteration, before new tasks |
| **Minor** | Cosmetic, wording, or a rare edge case with no security or data impact | Toast shows for 4 s instead of 6; misaligned icon; typo | Backlog; the BA sets the iteration |

**When unsure between two levels:** pick the higher one and say why in a comment. Triage settles it.

**"It works as written, but the client wants it different"** is not a bug. It's a **change request**: the BA adds the `change-request` label and turns it into a new Feature.

## After filing (on the board)

| Step | Who |
|---|---|
| Add the **epic label** (`Epic 1`) | Reporter |
| Add the bug as a **sub-issue of the Feature** it breaks. If the Feature is In QA, move the Feature back to **In progress** | Reporter |
| Add labels: `platform:ios` / `platform:android` / `platform:desktop` / `platform:email-link` / `platform:api`, and `found:qa` / `found:exploratory` / `found:regression` / `found:client` | Reporter |
| Set the board fields: **Build** (found in), **QA owner** (the Feature's QA owner) | Reporter |
| Confirm **Severity**, set **Iteration**, assign a dev | Triage (Tuesday and Thursday; Critical bugs at once) |

## Bug lifecycle

```
To do (triaged) → In progress → In review (PR: "Refs #bug") → Ready for QA (retest) → Done
                       ↑                                             │
                       └─────────── retest fails: back ──────────────┘
```

- **The fixing dev** links the PR with `Refs #<bug>`, **not** `Closes` or `Fixes`. Those keywords would close the bug at merge, and only QA closes bugs. After the merge and deploy, the dev sets the board's **Build** field to the version that contains the fix and moves the bug to **Ready for QA**.
- **The QA owner retests** on the fix build, on the same device as the report and on the other P1 phone, and comments:

  ```markdown
  Retest: build 0.1.24 · Galaxy S23, Android 15, Chrome · iPhone 15, iOS 18.1, Safari
  Result: fixed / not fixed. <what was seen>
  ```
- **If it's fixed,** QA closes the bug. **If not,** QA moves it back to **In progress** with the retest comment.
- **When the Feature's last open bug closes,** the Feature returns to **Ready for QA**.

---

## Example

**Title:** `Sign-up accepts a password with no digit`

| Field | Value |
|---|---|
| User story (Feature) issue | #12 (1.2 Sign up with email and password) |
| Severity (proposed) | Major |
| Where | App screen |
| Environment | Staging |
| Build | 0.1.23 |
| Device, OS and browser | Galaxy S23, Android 15, Chrome 130 |
| Found during | QA testing |

**Steps to reproduce**
1. Signed out, open the staging URL and go to P-01 Sign up.
2. Enter email `qa+0106@[test domain]` and password `Plumbers` (8 letters, one uppercase, no digit).
3. Tap **Create account**.

**Expected:** Sign-up is refused, with an error under the password field and focus on it. The password needs at least one uppercase letter and one digit (1.2-T1; TC-1.2-06).

**Actual:** The account is created and the app opens with the "Confirm your email to send documents." banner. `POST /api/auth/sign-up` with the same data also returns a success response.

**Evidence:** screenshot of the app after sign-up; the API request and response (password replaced with `***`).

**On the board:** label `Epic 1`, `platform:android`, `platform:api`, `found:qa` · sub-issue of #12 · Build 0.1.23 · QA owner QA-1.
