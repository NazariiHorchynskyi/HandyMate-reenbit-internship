# TC-1.9-06: The eye icon shows and hides each password field on its own

| Field | Value |
|---|---|
| **ID** | TC-1.9-06 |
| **Title** | The eye icon shows and hides each password field on its own |
| **User story** | 1.9 Account: change password · task #46 |
| **Covers** | AC1 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Account** |
| **Test data** | `Gardener2026` in every password field |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the password in all three fields | All three show dots |
| 2 | Tap the eye icon in **Current password**, then tap it again | **Current password** shows `Gardener2026`, then dots again; the other two show dots all the time |
| 3 | Do the same in **New password** | Only **New password** shows the password, then dots again |
| 4 | Do the same in **Confirm new password** | Only **Confirm new password** shows the password, then dots again |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
