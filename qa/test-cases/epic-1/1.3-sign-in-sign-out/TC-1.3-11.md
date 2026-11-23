# TC-1.3-11: A signed-in user signs out from More › Account

| Field | Value |
|---|---|
| **ID** | TC-1.3-11 |
| **Title** | A signed-in user signs out from More › Account |
| **User story** | #21 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC6 · decision D-1: Sign out is on More › Account since story 1.9 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **Jobs** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **More**, then **Account** | **Account** opens with your email, **Change password**, and a **Sign out** button at the bottom |
| 2 | Tap **Sign out** | The button shows a spinner and can't be tapped again |
| 3 | Wait | **Sign in** opens within 5 seconds; no banner, no error |
| 4 | Reload the page | **Sign in** stays; you aren't signed in |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
