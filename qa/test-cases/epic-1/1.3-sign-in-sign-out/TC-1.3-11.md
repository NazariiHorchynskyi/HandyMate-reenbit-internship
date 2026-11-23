# TC-1.3-11: A signed-in user signs out from More

| Field | Value |
|---|---|
| **ID** | TC-1.3-11 |
| **Title** | A signed-in user signs out from More |
| **User story** | #21 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC6 · open decision D-1 (Sign out is on More until P-26 Account, story 1.9) |
| **Priority** | High |
| **Pre-conditions** | Signed in as `mmartsinko@camp.reenbit.com`, on **Jobs** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **More** | A **Sign out** button is at the bottom |
| 2 | Tap **Sign out** | The button shows a spinner and can't be tapped again |
| 3 | Wait | **Sign in** opens within 5 seconds; no banner, no error |
| 4 | Reload the page | **Sign in** stays; you aren't signed in |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
