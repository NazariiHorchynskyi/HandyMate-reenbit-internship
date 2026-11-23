# TC-1.3-06: The session goes on without a sign-in after the 1-hour access token expires

| Field | Value |
|---|---|
| **ID** | TC-1.3-06 |
| **Title** | The session goes on without a sign-in after the 1-hour access token expires |
| **User story** | #17 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **Jobs**. Don't reload or close the tab |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Leave the app open on **Jobs** for 65 minutes (the phone may lock) | — |
| 2 | Unlock the phone, tap **More** | **More** opens; no **Sign in** screen, no error |
| 3 | Tap **Jobs** | **Jobs** opens; no error |
| 4 | Close the tab, open the staging URL in a new tab | **Jobs** opens without signing in |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
