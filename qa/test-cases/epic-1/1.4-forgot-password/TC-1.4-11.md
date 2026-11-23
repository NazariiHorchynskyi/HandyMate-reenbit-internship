# TC-1.4-11: Saving a password from one link makes an earlier link stop working

| Field | Value |
|---|---|
| **ID** | TC-1.4-11 |
| **Title** | Saving a password from one link makes an earlier link stop working |
| **User story** | #22 · 1.4 Reset a forgotten password · task #23 |
| **Covers** | AC5 · D-4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Forgot your password?** |
| **Test data** | Email `qa+1@[domain]` (account A); new password `Gardener2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Request a reset for the email | The first "Reset your password" arrives |
| 2 | Wait at least 1 minute, request a reset again | The second "Reset your password" arrives |
| 3 | Open the link from the second email, enter the new password in both fields, tap **Save password** | The **Jobs** tab opens |
| 4 | Sign out, open the link from the first email | A red banner reads "This link has expired. Request a new one."; no password fields |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
