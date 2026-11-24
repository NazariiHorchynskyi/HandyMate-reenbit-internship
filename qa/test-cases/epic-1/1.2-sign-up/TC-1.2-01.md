# TC-1.2-01: A new user signs up with a valid email and password

| Field | Value |
|---|---|
| **ID** | TC-1.2-01 |
| **Title** | A new user signs up with a valid email and password |
| **User story** | #10 · 1.2 Sign up with email and password · task #98 (Confirm password) |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed out. The test email isn't registered. Safari opened directly (a private tab), not from a link in Telegram or another app |
| **Test data** | Email `qa+0107@[domain]` (use a new number for every run); password `Plumber26` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the staging URL in Safari | **Create your account**: Email and Password fields with labels; **Create account** button |
| 2 | Enter the test email, the password and the same password in **Confirm password**, tap **Create account**. Note the time | The account is created; the **Set up your business** screen opens |
| 3 | Tap **Skip for now** | Jobs screen with the banner "Confirm your email to send documents." and **Resend confirmation** |
| 4 | Open the test inbox in the Mail app | The email "Confirm your email" arrives within 1 minute |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; earlier runs not recorded) · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | [BUG-005](../../../bugs/epic-1/1.2-sign-up/BUG-005.md) (Closed: the email now arrives in the Inbox) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (Android) · 2026-11-14; QA-1 (iPhone, re-run) · 2026-11-23 |
