# TC-1.3-05: Sign-in refuses an email without a domain

| Field | Value |
|---|---|
| **ID** | TC-1.3-05 |
| **Title** | Sign-in refuses an email without a domain |
| **User story** | #18 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC1 (form rules from 1.3-T3) |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Sign in** |
| **Test data** | Email `mmartsinko@` (no domain); password `Marta2202` (valid, so only the email is wrong) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email and password, tap **Sign in** | Nothing is sent: no spinner; you stay on **Sign in** |
| 2 | Look under the email field | "Enter an email like name@example.com." shows under the email field with an icon; the field is marked red |
| 3 | Look at where the cursor is | The cursor is in the email field |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
