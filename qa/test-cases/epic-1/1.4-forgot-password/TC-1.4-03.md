# TC-1.4-03: Forgot password refuses an empty or malformed email

| Field | Value |
|---|---|
| **ID** | TC-1.4-03 |
| **Title** | Forgot password refuses an empty or malformed email |
| **User story** | #22 · 1.4 Reset a forgotten password · task #24 |
| **Covers** | AC1 (form rules from #24) |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Forgot your password?** |
| **Test data** | Empty; `qa+1` (no @); `qa+1@` (no domain); valid `qa+1@[domain]` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Leave the email empty, tap **Send reset link** | "Enter an email like name@example.com." under the field; you stay on the screen |
| 2 | Enter `qa+1`, tap **Send reset link** | The same message; you stay on the screen |
| 3 | Enter `qa+1@`, tap **Send reset link** | The same message; you stay on the screen |
| 4 | Enter the valid email, tap **Send reset link** | The message goes; "Check your email" opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
