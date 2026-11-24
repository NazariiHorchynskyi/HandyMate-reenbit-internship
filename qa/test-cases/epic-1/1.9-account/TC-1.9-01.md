# TC-1.9-01: The password is changed on Account, and the user stays signed in

| Field | Value |
|---|---|
| **ID** | TC-1.9-01 |
| **Title** | The password is changed on Account, and the user stays signed in |
| **User story** | 1.9 Account: change password · task #46 |
| **Covers** | AC1, AC3, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More** |
| **Test data** | Current password `Plumber2026`; new password `Gardener2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Account** | **Email** shows `qa+1@[domain]` as text, with no way to change it; the **Change password** card has **Current password**, **New password** with the hint "At least 8 characters, with a capital letter and a digit.", **Confirm new password** and the **Change password** button; **Sign out** at the bottom |
| 2 | Enter the current password, the new password in both new fields, tap **Change password** | A "Saved." message at the bottom; the three fields are empty; you stay on **Account**, signed in |
| 3 | Tap **Sign out**, sign in with the email and the current password | "Email or password is incorrect."; you aren't signed in |
| 4 | Sign in with the email and the new password | The **Jobs** tab opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
