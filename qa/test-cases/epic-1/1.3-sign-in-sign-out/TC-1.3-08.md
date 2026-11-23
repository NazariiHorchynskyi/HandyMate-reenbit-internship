# TC-1.3-08: Sign-in refuses an empty password

| Field | Value |
|---|---|
| **ID** | TC-1.3-08 |
| **Title** | Sign-in refuses an empty password |
| **User story** | #18 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC1 (form rules from 1.3-T3) |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Sign in** |
| **Test data** | Email `mmartsinko@camp.reenbit.com`; password left empty |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the email only, tap **Sign in** | Nothing is sent: no spinner; you stay on **Sign in** |
| 2 | Look under the password field | "Password is required." shows under the password field with an icon; the field is marked red |
| 3 | Look at where the cursor is | The cursor is in the password field |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
