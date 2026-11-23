# TC-1.9-04: Different entries in New password and Confirm new password aren't saved

| Field | Value |
|---|---|
| **ID** | TC-1.9-04 |
| **Title** | Different entries in New password and Confirm new password aren't saved |
| **User story** | 1.9 Account: change password · task #46 |
| **Covers** | AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Account**. The current password is entered |
| **Test data** | New password `Gardener2026`; Confirm new password `Gardener2027` (one digit differs) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter `Gardener2026` in **New password** and `Gardener2027` in **Confirm new password**, tap **Change password** | "Passwords don't match." under **Confirm new password**; no "Saved." |
| 2 | Change **Confirm new password** to `Gardener2026` | The message goes |
| 3 | Tap **Change password** | "Saved." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
