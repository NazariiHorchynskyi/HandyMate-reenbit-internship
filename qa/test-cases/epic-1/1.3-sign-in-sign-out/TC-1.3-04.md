# TC-1.3-04: Sign-in with an unregistered email says the account doesn't exist

| Field | Value |
|---|---|
| **ID** | TC-1.3-04 |
| **Title** | Sign-in with an unregistered email says the account doesn't exist |
| **User story** | #18 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC2 · changed by the client on 2026-11-12: tell the user the account doesn't exist |
| **Priority** | High |
| **Pre-conditions** | Signed out, on **Sign in**. Email `qa+noaccount@[domain]` isn't registered |
| **Test data** | Email `qa+noaccount@[domain]` (no account); password `Plumber2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email and password, tap **Sign in** | You aren't signed in; you stay on **Sign in** |
| 2 | Look above the **Sign in** button | A red banner reads "We couldn't find an account with that email."; not "Email or password is incorrect." |
| 3 | Look at the fields | The email and password you typed are still there |
| 4 | Tap **Create an account** in "New here? Create an account" | **Sign up** opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
