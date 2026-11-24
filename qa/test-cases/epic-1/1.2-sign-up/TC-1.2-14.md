# TC-1.2-14: An expired verification link doesn't confirm the email and points to Resend confirmation

| Field | Value |
|---|---|
| **ID** | TC-1.2-14 |
| **Title** | An expired verification link doesn't confirm the email and points to Resend confirmation |
| **User story** | #10 · 1.2 Sign up with email and password · PR #143 (Resend confirmation on the expired-link page) |
| **Covers** | AC6 (1.2-T3: the link expires after 60 minutes) |
| **Priority** | High |
| **Pre-conditions** | An account whose email isn't confirmed; its verification email arrived more than 60 minutes ago and its link was never opened |
| **Test data** | Email `qa+0109@[domain]` (email received 20:02); password `Plumber26!` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | More than 60 minutes after the email arrived, open it in the Mail app and tap **Confirm email** | "Confirming your email…" with a spinner, then the page "This link doesn't work": "This link is invalid or has expired. Continue to the app and use Resend confirmation to get a new one." and **Continue**. No technical text |
| 2 | Tap **Continue**. If **Sign in** opens, sign in with the test email and password | The Jobs screen opens |
| 3 | Look at the top of the Jobs screen | The banner "Confirm your email to send documents." with **Resend confirmation** is still there: the email isn't confirmed |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; earlier runs not recorded) · iPhone 12 Pro, iOS 27.0.1, Safari; link from the Mail app, opened at 21:07 · Android not tested yet |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (iPhone, Android, retest) · 2026-11-23 |
