# TC-1.2-07: Sign-up with an email that already has an account is refused without saying the account exists

| Field | Value |
|---|---|
| **ID** | TC-1.2-07 |
| **Title** | Sign-up with an email that already has an account is refused without saying the account exists |
| **User story** | #10 · 1.2 Sign up with email and password · task #98 (Confirm password) |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed out, on **Create your account** (Safari, private tab). The test email already has an account |
| **Test data** | Email `qa+0107@[domain]` (registered in TC-1.2-01); password `Plumber26` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email, the password and the same password in **Confirm password**, tap **Create account** | No account is created; you stay on **Create your account** |
| 2 | Look under the Email field | The error "We couldn't create an account. If this is your email, sign in or reset your password." shows in red, with an icon; the message doesn't say outright that the account exists |
| 3 | Look at where the cursor is | The cursor is in the Email field |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; earlier runs not recorded) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — (the error text differs from task 1.2-T1; AC3 and 1.2-T1 will be updated: [AC updates](../../ac-updates-story-1.2.md)) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (Android) · 2026-11-14; QA-1 (iPhone, re-run) · 2026-11-23 |
