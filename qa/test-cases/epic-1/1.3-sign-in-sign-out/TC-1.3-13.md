# TC-1.3-13: Sign out works without a connection

| Field | Value |
|---|---|
| **ID** | TC-1.3-13 |
| **Title** | Sign out works without a connection |
| **User story** | #21 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Account** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on airplane mode | — |
| 2 | Tap **Sign out** | **Sign in** opens within 5 seconds; no error |
| 3 | Turn off airplane mode, reload the page | **Sign in** stays; you aren't signed in |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
