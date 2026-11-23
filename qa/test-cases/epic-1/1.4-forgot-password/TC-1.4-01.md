# TC-1.4-01: A registered email gets the reset email

| Field | Value |
|---|---|
| **ID** | TC-1.4-01 |
| **Title** | A registered email gets the reset email |
| **User story** | #22 · 1.4 Reset a forgotten password · task #23, #24 |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed out, on **Sign in**. Account A exists and its email is confirmed |
| **Test data** | Email `qa+1@[domain]` (account A) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Forgot password?** | "Forgot your password?" opens with the **Email** field and **Send reset link** |
| 2 | Enter the test email, tap **Send reset link** | "Check your email" opens: "We've sent a link to reset your password." and "The link works for 60 minutes and can be used once." |
| 3 | Open the inbox on this phone | "Reset your password" arrives within 1 minute, in the inbox and not in spam |
| 4 | Open the link from the email app | "Set a new password" opens with **New password** and **Confirm password** |
| 5 | Look at the address bar | It shows no `userId` or `token` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
