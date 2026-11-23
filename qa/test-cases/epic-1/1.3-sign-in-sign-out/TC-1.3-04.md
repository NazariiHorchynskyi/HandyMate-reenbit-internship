# TC-1.3-04: Sign-in with an unregistered email says the account doesn't exist

| Field | Value |
|---|---|
| **ID** | TC-1.3-04 |
| **Title** | Sign-in with an unregistered email says the account doesn't exist |
| **User story** | #18 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC2 · changed by the client on 2026-11-12: tell the user the account doesn't exist |
| **Priority** | High |
| **Pre-conditions** | Signed out, on **Sign in**. Email `mmartsinko+none@camp.reenbit.com` isn't registered |
| **Test data** | Email `mmartsinko+none@camp.reenbit.com` (no account); password `Marta2202` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email and password, tap **Sign in** | You aren't signed in; you stay on **Sign in** |
| 2 | Look under the email field | "No account found with this email." shows under the email field with an icon; the field is marked red |
| 3 | Look above the **Sign in** button | No "Email or password is incorrect." banner; nothing says the password is wrong |
| 4 | Tap **Create an account** | **Sign up** opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
