# TC-1.4-07: The eye icon shows and hides each password field on its own

| Field | Value |
|---|---|
| **ID** | TC-1.4-07 |
| **Title** | The eye icon shows and hides each password field on its own |
| **User story** | #22 · 1.4 Reset a forgotten password · task #24, #90 |
| **Covers** | AC3 · #90: Sign in and Sign up use the same password field |
| **Priority** | Medium |
| **Pre-conditions** | Signed out. A reset link for account A is open on "Set a new password" |
| **Test data** | `Gardener2026` in every password field |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the password in **New password** and **Confirm password** | Both fields show dots |
| 2 | Tap the eye icon in **New password**, then tap it again | **New password** shows `Gardener2026`, then dots again; **Confirm password** shows dots all the time |
| 3 | Tap the eye icon in **Confirm password**, then tap it again | **Confirm password** shows `Gardener2026`, then dots again; **New password** shows dots all the time |
| 4 | Tap the back arrow (← **Back to sign in**). On **Sign in**, enter the password in **Password**, tap the eye icon twice | The password shows, then dots again |
| 5 | Open **Sign up**, enter the password in **Password** and **Confirm password**, tap the eye icon in each | Each field shows the password on its own; the other field doesn't change |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
