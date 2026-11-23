# TC-1.2-06: Sign-up accepts a password with a special character

| Field | Value |
|---|---|
| **ID** | TC-1.2-06 |
| **Title** | Sign-up accepts a password with a special character |
| **User story** | #10 · 1.2 Sign up with email and password · task #98 (Confirm password) |
| **Covers** | AC1 (1.2-T1: special characters are allowed but not required) |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Create your account** (Safari, private tab). The test email isn't registered |
| **Test data** | Run 1: email `qa+0109@[domain]`, password `Plumber26!` (`!` at the end). Run 2: email `qa+0110@[domain]`, password `Pl#mber26` (`#` in the middle) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email, the password and the same password in **Confirm password**, tap **Create account** | No error under the password field; the account is created and **Set up your business** opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; earlier runs not recorded) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (Android) · 2026-11-14; QA-1 (iPhone, re-run) · 2026-11-23 |
