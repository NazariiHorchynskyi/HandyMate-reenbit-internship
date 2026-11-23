# TC-1.3-12: Signing out in one tab signs out the other tab

| Field | Value |
|---|---|
| **ID** | TC-1.3-12 |
| **Title** | Signing out in one tab signs out the other tab |
| **User story** | #21 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `mmartsinko@camp.reenbit.com`. Two tabs of the staging URL in the same browser, both on **Jobs** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In tab 1, tap **More**, then **Sign out** | Tab 1 shows **Sign in** |
| 2 | Switch to tab 2 | Tab 2 shows **Sign in**, at once or at the first tap; no banner |
| 3 | In tab 2, tap the browser's Back | No **Jobs** or **More** content shows, not even for a moment |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
