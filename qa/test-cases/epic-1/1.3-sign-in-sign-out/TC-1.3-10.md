# TC-1.3-10: A signed-out user who opens a saved link returns to that page after sign-in

| Field | Value |
|---|---|
| **ID** | TC-1.3-10 |
| **Title** | A signed-out user who opens a saved link returns to that page after sign-in |
| **User story** | #19 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC4 (return address from 1.3-T4) |
| **Priority** | Medium |
| **Pre-conditions** | Signed out. Account `mmartsinko@camp.reenbit.com` exists, email confirmed, onboarding done |
| **Test data** | Address `[staging URL]/more`; email `mmartsinko@camp.reenbit.com`; password `Marta2202` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open `[staging URL]/more` | **Sign in** opens; no blue banner (nothing expired) |
| 2 | Enter the test email and password, tap **Sign in** | **More** opens, not **Jobs** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
