# TC-1.4-09: A reset confirms an email that wasn't confirmed yet

| Field | Value |
|---|---|
| **ID** | TC-1.4-09 |
| **Title** | A reset confirms an email that wasn't confirmed yet |
| **User story** | #22 · 1.4 Reset a forgotten password · task #23 |
| **Covers** | AC3 · D-5 |
| **Priority** | Medium |
| **Pre-conditions** | Account B is signed up and onboarded, but its confirmation email was never opened. Signed out, on **Sign in** |
| **Test data** | Email `qa+2@[domain]` (account B); current password `Plumber2026`; new password `Gardener2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Sign in with the email and the current password | The **Jobs** tab opens with the banner "Confirm your email to send documents." |
| 2 | Sign out, tap **Forgot password?**, request a reset for the email | "Check your email" opens; the reset email arrives |
| 3 | Open the link, enter the new password in both fields, tap **Save password** | The **Jobs** tab opens with no "Confirm your email" banner |
| 4 | Sign out and sign in again with the new password | The **Jobs** tab opens with no "Confirm your email" banner |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
