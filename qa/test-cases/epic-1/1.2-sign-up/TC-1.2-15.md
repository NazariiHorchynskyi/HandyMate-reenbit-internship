# TC-1.2-15: A tampered verification link doesn't confirm the email and shows a plain message

| Field | Value |
|---|---|
| **ID** | TC-1.2-15 |
| **Title** | A tampered verification link doesn't confirm the email and shows a plain message |
| **User story** | #10 · 1.2 Sign up with email and password |
| **Covers** | AC6 (an invalid link doesn't verify the email); test plan §3.2 (error screens show a plain message, never technical text) |
| **Priority** | High |
| **Pre-conditions** | A new account whose email isn't confirmed; its verification email arrived less than 60 minutes ago and its link was never opened. Link previews in the Mail app are turned off (**Hide preview**) |
| **Test data** | Email `qa+0121@[domain]`; password `Plumber26` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In a Safari private tab, sign up with the test email and password | The Jobs screen with the banner "Confirm your email to send documents." |
| 2 | In the Mail app (Junk), touch and hold **Confirm email** in the verification email and choose **Copy Link** | Only the menu opens, no page preview; the link is copied |
| 3 | In a new Safari private tab, paste the link into the address bar, change its last 2–3 characters and tap **Go** | The page "This link doesn't work": "This link is invalid or has expired. Continue to the app and use Resend confirmation to get a new one." and **Continue**. No technical text |
| 4 | Tap **Continue** and sign in with the test email and password | The Jobs screen; the banner "Confirm your email to send documents." with **Resend confirmation** is still there: the email isn't confirmed |
| 5 | In the Mail app, tap the real **Confirm email** in the same email | "Your email is confirmed" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS 27.0.1, Safari; link from the Mail app · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-13; QA-1 (Android) · 2026-11-14 |
