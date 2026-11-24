# TC-1.9-05: The new password can't be the same as the current one

| Field | Value |
|---|---|
| **ID** | TC-1.9-05 |
| **Title** | The new password can't be the same as the current one |
| **User story** | 1.9 Account: change password · task #46 |
| **Covers** | AC1, AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Account** |
| **Test data** | The current password, typed in all three fields |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the current password in **Current password**, **New password** and **Confirm new password**, tap **Change password** | "The new password must be different from the current one." under **New password**; no "Saved." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
