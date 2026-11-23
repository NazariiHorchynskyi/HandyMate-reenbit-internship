# TC-1.9-03: A new password that breaks a rule isn't saved

| Field | Value |
|---|---|
| **ID** | TC-1.9-03 |
| **Title** | A new password that breaks a rule isn't saved |
| **User story** | 1.9 Account: change password · task #46 |
| **Covers** | AC1, AC2 · password rules (C-1) |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Account**. The current password is entered |
| **Test data** | 7 characters `Garde26`; no capital `gardener2026`; no digit `Gardeners`; 8 characters, valid `Gardene1`. Type the same value in both new fields |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter `Garde26` in both new fields, tap **Change password** | "Use at least 8 characters." under **New password**; no "Saved." |
| 2 | Enter `gardener2026` in both new fields, tap **Change password** | "Add a capital letter (A–Z)." under **New password**; no "Saved." |
| 3 | Enter `Gardeners` in both new fields, tap **Change password** | "Add a digit (0–9)." under **New password**; no "Saved." |
| 4 | Enter `Gardene1` in both new fields, tap **Change password** | "Saved." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
