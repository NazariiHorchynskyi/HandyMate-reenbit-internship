# TC-1.2-12: Resend confirmation sends a new email whose link confirms the email

| Field | Value |
|---|---|
| **ID** | TC-1.2-12 |
| **Title** | Resend confirmation sends a new email whose link confirms the email |
| **User story** | #10 · 1.2 Sign up with email and password |
| **Covers** | AC5 (1.2-T3: resending the confirmation) |
| **Priority** | High |
| **Pre-conditions** | A new account, the email isn't confirmed; on the Jobs screen with the "Confirm your email" banner (Safari, private tab) |
| **Test data** | Email `qa+0114@[domain]`; password `Plumber26` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Resend confirmation** in the banner | A loading spinner shows, then the same screen |
| 2 | Open the test inbox in the Mail app (Junk) | Two emails "Confirm your email" for this address: the first after sign-up and a new one after Resend |
| 3 | In the new email, tap **Confirm email** | The page "Your email is confirmed" opens in Safari |
| 4 | Tap **Continue**. If **Sign in** opens, sign in with the test email and password | The Jobs screen opens without the "Confirm your email to send documents." banner |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS 27.0.1, Safari; link from the Mail app · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-12; QA-1 (Android) · 2026-11-14 |
