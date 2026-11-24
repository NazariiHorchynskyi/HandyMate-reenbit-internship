# TC-1.2-04: Sign-up refuses a password without a capital letter

| Field | Value |
|---|---|
| **ID** | TC-1.2-04 |
| **Title** | Sign-up refuses a password without a capital letter |
| **User story** | #10 · 1.2 Sign up with email and password · task #98 (Confirm password) |
| **Covers** | AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed out, on **Create your account** (Safari, private tab) |
| **Test data** | Email `qa+0108@[domain]`; password `plumber26` (9 characters, a digit, no capital letter) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email, the password and the same password in **Confirm password**, tap **Create account** | No account is created; you stay on **Create your account** |
| 2 | Look under the password field | The error "Add a capital letter (A–Z)." shows in red, with an icon; the field has a red border |
| 3 | Look at where the cursor is | The cursor is in the password field |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; earlier runs not recorded) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — (the error text differs from the current AC2; AC2 will be updated: [AC updates](../../ac-updates-story-1.2.md)) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (Android) · 2026-11-14; QA-1 (iPhone, re-run) · 2026-11-23 |
