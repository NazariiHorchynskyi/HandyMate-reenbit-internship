# TC-1.2-08: Sign-up refuses an email in the wrong format

| Field | Value |
|---|---|
| **ID** | TC-1.2-08 |
| **Title** | Sign-up refuses an email in the wrong format |
| **User story** | #10 · 1.2 Sign up with email and password · task #98 (Confirm password) |
| **Covers** | AC1 (a valid email is required); test plan §3.3 equivalence partitioning: email without @, email without a domain |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Create your account** (Safari, private tab) |
| **Test data** | Run 1: email `qa+0111[domain]` (no @). Run 2: email `qa+0112@` (no domain after @). Password `Plumber26` in both (valid, so only the email is wrong) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email, the password and the same password in **Confirm password**, tap **Create account** | No account is created; you stay on **Create your account** |
| 2 | Look under the Email field | The error "Enter an email like name@example.com." shows in red, with an icon; the field has a red border |
| 3 | Look at where the cursor is | The cursor is in the Email field |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; earlier runs not recorded) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (Android) · 2026-11-14; QA-1 (iPhone, re-run) · 2026-11-23 |
