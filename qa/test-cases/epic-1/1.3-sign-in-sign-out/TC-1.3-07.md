# TC-1.3-07: A signed-in user who opens Sign in or Sign up is taken to Jobs

| Field | Value |
|---|---|
| **ID** | TC-1.3-07 |
| **Title** | A signed-in user who opens Sign in or Sign up is taken to Jobs |
| **User story** | #18 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC1 (guest guard from 1.3-T3) |
| **Priority** | Low |
| **Pre-conditions** | Signed in as `mmartsinko@camp.reenbit.com`, on **More** |
| **Test data** | Addresses `[staging URL]/sign-in` and `[staging URL]/sign-up` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `[staging URL]/sign-in` in the address bar, open it | **Jobs** opens; **Sign in** doesn't show |
| 2 | Type `[staging URL]/sign-up` in the address bar, open it | **Jobs** opens; **Sign up** doesn't show |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `dcf8aa76db09c2aff6721d1366568fd433b1774d` · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | Marta (iPhone) · Marta (Android) · 2026-11-16 |
