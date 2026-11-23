# TC-1.3-03: Sign-in refuses a wrong password

| Field | Value |
|---|---|
| **ID** | TC-1.3-03 |
| **Title** | Sign-in refuses a wrong password |
| **User story** | #18 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC2 · message changed by the client on 2026-11-12 |
| **Priority** | High |
| **Pre-conditions** | Signed out, on **Sign in**. Account `qa+1@[domain]` exists |
| **Test data** | Email `qa+1@[domain]` (registered); password `Plumber2027` (wrong, so only the password is wrong) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email and password, tap **Sign in** | You aren't signed in; you stay on **Sign in** |
| 2 | Look above the **Sign in** button | A red banner reads "Email or password is incorrect."; no error under either field |
| 3 | Look at the fields | The email and password you typed are still there |
| 4 | Change the password to `Plumber2026`, tap **Sign in** | The **Jobs** tab opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
