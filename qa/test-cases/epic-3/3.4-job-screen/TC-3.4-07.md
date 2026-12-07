# TC-3.4-07: Another Provider's Job link shows "This job no longer exists."

| Field | Value |
|---|---|
| **ID** | TC-3.4-07 |
| **Title** | Another Provider's Job link shows "This job no longer exists." |
| **User story** | 3.4 The Job screen · task #232 |
| **Covers** | AC16 |
| **Priority** | High |
| **Pre-conditions** | The address of the Job `Trim the hedges` of `qa+j1@[domain]` is copied (TC-3.4-05). Signed out |
| **Test data** | Account B `qa+5@[domain]`, password `Plumber2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Sign in as account B | Home of account B |
| 2 | Open the copied address | "This job no longer exists." and **Back to jobs**; no description, Customer or Visit of account A; no **⋯** |
| 3 | Tap **Back to jobs** | **Jobs** of account B opens; `Trim the hedges` isn't there |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
