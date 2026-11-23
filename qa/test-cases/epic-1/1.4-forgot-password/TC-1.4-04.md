# TC-1.4-04: A new password from the link works, the "password changed" email arrives, and the link can't be used again

| Field | Value |
|---|---|
| **ID** | TC-1.4-04 |
| **Title** | A new password from the link works, the "password changed" email arrives, and the link can't be used again |
| **User story** | #22 · 1.4 Reset a forgotten password · task #23, #24, #92 |
| **Covers** | AC3, AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed out. A reset email for account A arrived less than 60 minutes ago, and its link isn't used |
| **Test data** | Email `qa+1@[domain]`; current password `Plumber2026`; new password `Gardener2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the link from the email app | "Set a new password" opens; the hint under **New password** reads "At least 8 characters, with a capital letter and a digit." |
| 2 | Enter the new password in **New password** and **Confirm password**, tap **Save password** | The **Jobs** tab opens; you are signed in |
| 3 | Go to **More › Account**, tap **Sign out** | **Sign in** opens |
| 4 | Sign in with the email and the current password | "Email or password is incorrect."; you aren't signed in |
| 5 | Sign in with the email and the new password | The **Jobs** tab opens |
| 6 | Open the inbox on this phone | Exactly one "Your password was changed" arrives within 1 minute, in the inbox and not in spam |
| 7 | Open the email | It reads "The password for your account was just changed. If you did this, there's nothing else to do. If you didn't, reset your password now:" followed by a link |
| 8 | Tap the link in the email | "Forgot your password?" opens, not "Set a new password" |
| 9 | Open the reset link from step 1 again | A red banner reads "This link has expired. Request a new one." with **Request a new link**; no password fields |
| 10 | Tap **Request a new link** | "Forgot your password?" opens |

If a step fails, write its number in the bug report, so the other steps' results stay clear.

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
