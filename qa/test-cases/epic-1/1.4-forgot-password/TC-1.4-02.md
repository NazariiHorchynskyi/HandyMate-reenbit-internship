# TC-1.4-02: An email with no account is told so, and no email is sent

| Field | Value |
|---|---|
| **ID** | TC-1.4-02 |
| **Title** | An email with no account is told so, and no email is sent |
| **User story** | #22 · 1.4 Reset a forgotten password · task #23, #24 (changed by #97) |
| **Covers** | AC2 · changed by the client on 2026-11-12 |
| **Priority** | High |
| **Pre-conditions** | Signed out, on **Forgot your password?** |
| **Test data** | Email `qa+noaccount@[domain]` (no account with it; its mail reaches the team's test inbox) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email, tap **Send reset link** | You stay on "Forgot your password?"; a red banner reads "We couldn't find an account with that email." with **Create an account** under it |
| 2 | Look at the field | The email you typed is still there |
| 3 | Wait 2 minutes, open the test inbox | No "Reset your password" email for this address |
| 4 | Tap **Create an account** | **Sign up** opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
