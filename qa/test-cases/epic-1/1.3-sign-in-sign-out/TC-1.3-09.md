# TC-1.3-09: Spaces before and after the email don't stop sign-in

| Field | Value |
|---|---|
| **ID** | TC-1.3-09 |
| **Title** | Spaces before and after the email don't stop sign-in |
| **User story** | #18 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC1 |
| **Priority** | Low |
| **Pre-conditions** | Signed out. Account `mmartsinko@camp.reenbit.com` exists, email confirmed, onboarding done |
| **Test data** | Email `mmartsinko@camp.reenbit.com` with one space before and one after; password `Marta2202` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the email with the spaces and the password, tap **Sign in** | The **Jobs** tab opens; no error |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
