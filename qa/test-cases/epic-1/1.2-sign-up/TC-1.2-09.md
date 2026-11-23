# TC-1.2-09: Sign-up refuses an empty form

| Field | Value |
|---|---|
| **ID** | TC-1.2-09 |
| **Title** | Sign-up refuses an empty form |
| **User story** | #10 · 1.2 Sign up with email and password · task #98 (Confirm password) |
| **Covers** | AC2; test plan §3.3 equivalence partitioning: empty email |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Create your account** (Safari, private tab) |
| **Test data** | Email, Password and Confirm password: empty |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Leave all three fields (Email, Password, Confirm password) empty, tap **Create account** | No account is created; you stay on **Create your account** |
| 2 | Look under the Email field | The error "Enter an email like name@example.com." shows in red, with an icon; the field has a red border |
| 3 | Look under the Password field | Three errors, one per line, in red with an icon: "Use at least 8 characters.", "Add a capital letter (A–Z).", "Add a digit (0–9)."; the field has a red border |
| 4 | Look at where the cursor is | The cursor is in the Email field (the first field with an error) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; earlier runs not recorded) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (Android) · 2026-11-14; QA-1 (iPhone, re-run) · 2026-11-23 |
