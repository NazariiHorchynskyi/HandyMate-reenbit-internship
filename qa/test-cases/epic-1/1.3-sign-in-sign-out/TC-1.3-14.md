# TC-1.3-14: After sign-out, the browser's Back doesn't show the app's data

| Field | Value |
|---|---|
| **ID** | TC-1.3-14 |
| **Title** | After sign-out, the browser's Back doesn't show the app's data |
| **User story** | #21 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC6 · open decision D-1 · test plan risk R1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `mmartsinko@camp.reenbit.com`. Opened **Jobs**, then **More** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Sign out** | **Sign in** opens |
| 2 | Tap the browser's Back | **Sign in** shows; no **Jobs** or **More** content, not even for a moment |
| 3 | Tap Back again | Still **Sign in**, or the page before the app; never app data |
| 4 | Tap the browser's Forward | **Sign in** shows; you aren't signed in |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
