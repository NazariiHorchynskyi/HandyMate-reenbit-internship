# TC-1.2-13: Opening the verification link a second time shows a plain message and keeps the email confirmed

| Field | Value |
|---|---|
| **ID** | TC-1.2-13 |
| **Title** | Opening the verification link a second time shows a plain message and keeps the email confirmed |
| **User story** | #10 · 1.2 Sign up with email and password |
| **Covers** | AC5; test plan §3.2 (error screens show a plain message, never technical text) |
| **Priority** | Medium |
| **Pre-conditions** | A new account; its email was just confirmed with the link from the verification email (less than 60 minutes ago) |
| **Test data** | Email `qa+0115@[domain]`; password `Plumber26` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the verification email in the Mail app and tap **Confirm email** | The page "Your email is confirmed" opens in Safari |
| 2 | Go back to the Mail app and tap **Confirm email** in the same email again | A plain message, no error and no technical text; the email stays confirmed. Actual: "Your email is confirmed" again |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 12 Pro, iOS 27.0.1, Safari; link from the Mail app · Samsung Galaxy A31, Android 12, One UI 4.1, Chrome 157.0.8103.51, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-11-13; QA-1 (Android) · 2026-11-14 |
