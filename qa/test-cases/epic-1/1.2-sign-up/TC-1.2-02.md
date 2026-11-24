# TC-1.2-02: The link in the verification email confirms the email and removes the banner

| Field | Value |
|---|---|
| **ID** | TC-1.2-02 |
| **Title** | The link in the verification email confirms the email and removes the banner |
| **User story** | #10 · 1.2 Sign up with email and password |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | A new account from TC-1.2-01, signed up less than 60 minutes ago; the email isn't confirmed; the banner "Confirm your email to send documents." shows |
| **Test data** | Email `qa+0107@[domain]`; password `Plumber26` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the email "Confirm your email" in the Mail app | The email has the link **Confirm email** |
| 2 | Tap **Confirm email** | The page "Your email is confirmed" opens in Safari, with **Continue** |
| 3 | Tap **Continue**. If **Sign in** opens (the link opened in a new tab), sign in with the test email and password | The Jobs screen opens |
| 4 | Look at the top of the Jobs screen | The banner "Confirm your email to send documents." is gone |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-23 (from `/api/status`, last migration 2026-11-17; earlier runs not recorded) · iPhone 12 Pro, iOS 27.0.1, Safari; link from the Mail app · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51; link from the Gmail app |
| **Status** | Passed |
| **Bug ID** | [BUG-005](../../../bugs/epic-1/1.2-sign-up/BUG-005.md) (Closed: not reproduced on 2026-11-23) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (Android) · 2026-11-14; QA-1 (iPhone Gmail app, retest) · 2026-11-23 |
