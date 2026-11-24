# TC-1.2-11: The "Confirm your email" banner shows until the email is confirmed and can't be dismissed

| Field | Value |
|---|---|
| **ID** | TC-1.2-11 |
| **Title** | The "Confirm your email" banner shows until the email is confirmed and can't be dismissed |
| **User story** | #10 · 1.2 Sign up with email and password |
| **Covers** | AC5 (1.2-T4: one sentence, at most one button, can't be dismissed while the problem lasts) |
| **Priority** | High |
| **Pre-conditions** | A new account, the email isn't confirmed; on the Jobs screen after **Skip for now** (Safari, private tab) |
| **Test data** | Email `qa+0114@[domain]`; password `Plumber26` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the top of the Jobs screen | The banner "Confirm your email to send documents." in one sentence |
| 2 | Look at the buttons in the banner | One button: **Resend confirmation** |
| 3 | Look for a close (×) button and swipe the banner | No close button; the banner stays |
| 4 | Open **More**, then go back to **Jobs** | The banner is still there |
| 5 | Refresh the page | The banner is still there |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (Android) · 2026-11-14 |
