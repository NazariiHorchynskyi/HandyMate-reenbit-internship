# TC-1.4-05: A new password that breaks a rule isn't saved

| Field | Value |
|---|---|
| **ID** | TC-1.4-05 |
| **Title** | A new password that breaks a rule isn't saved |
| **User story** | #22 · 1.4 Reset a forgotten password · task #23, #24 |
| **Covers** | AC3 · password rules (C-1) |
| **Priority** | High |
| **Pre-conditions** | Signed out. A reset email for account A arrived less than 60 minutes ago; its link is open on "Set a new password" |
| **Test data** | 7 characters `Garde26`; no capital `gardener2026`; no digit `Gardeners`; 8 characters, valid `Gardene1`. Type the same value in both fields |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter `Garde26` in both fields, tap **Save password** | "Use at least 8 characters." under **New password**; you stay on the screen |
| 2 | Enter `gardener2026` in both fields, tap **Save password** | "Add a capital letter (A–Z)." under **New password**; you stay on the screen |
| 3 | Enter `Gardeners` in both fields, tap **Save password** | "Add a digit (0–9)." under **New password**; you stay on the screen |
| 4 | Enter `Gardene1` in both fields, tap **Save password** | The **Jobs** tab opens; you are signed in |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
