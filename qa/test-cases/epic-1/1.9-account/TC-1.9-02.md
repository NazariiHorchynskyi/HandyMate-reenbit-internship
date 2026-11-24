# TC-1.9-02: A wrong or empty current password isn't accepted

| Field | Value |
|---|---|
| **ID** | TC-1.9-02 |
| **Title** | A wrong or empty current password isn't accepted |
| **User story** | 1.9 Account: change password · task #46 |
| **Covers** | AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Account**. You know the current password |
| **Test data** | Wrong current password `Plumber2099`; new password `Gardener2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the wrong current password, the new password in both new fields, tap **Change password** | "Wrong current password." under **Current password**; no "Saved." |
| 2 | Clear **Current password**, tap **Change password** | "Wrong current password." under **Current password**; no "Saved." |
| 3 | Tap **Sign out**, sign in with the real current password | The **Jobs** tab opens: the password wasn't changed |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
