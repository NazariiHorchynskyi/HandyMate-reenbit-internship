# TC-1.2-10: A second tap on Create account while the first is processing doesn't create a second account

| Field | Value |
|---|---|
| **ID** | TC-1.2-10 |
| **Title** | A second tap on Create account while the first is processing doesn't create a second account |
| **User story** | #10 · 1.2 Sign up with email and password · task #98 (Confirm password) |
| **Covers** | AC1 (one account is created) |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Create your account** (Safari, private tab). The test email isn't registered |
| **Test data** | Email `qa+0113@[domain]`; password `Plumber26` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email, the password and the same password in **Confirm password**, tap **Create account** twice quickly, the second time while the first is still processing | No error; **Set up your business** opens |
| 2 | Open the test inbox in the Mail app (Junk) | Exactly one email "Confirm your email" for this address |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; earlier runs not recorded) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (Android) · 2026-11-14; QA-1 (iPhone, re-run) · 2026-11-23 |
