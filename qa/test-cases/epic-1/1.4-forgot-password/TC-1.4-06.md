# TC-1.4-06: Different entries in New password and Confirm password aren't saved

| Field | Value |
|---|---|
| **ID** | TC-1.4-06 |
| **Title** | Different entries in New password and Confirm password aren't saved |
| **User story** | #22 · 1.4 Reset a forgotten password · task #24 (Confirm password added by #98) |
| **Covers** | AC4 · asked by the client on 2026-11-12 |
| **Priority** | High |
| **Pre-conditions** | Signed out. A reset email for account A arrived less than 60 minutes ago; its link is open on "Set a new password" |
| **Test data** | New password `Gardener2026`; Confirm password `Gardener2027` (one digit differs) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter `Gardener2026` in **New password** and `Gardener2027` in **Confirm password**, tap **Save password** | "Passwords don't match." under **Confirm password**; you stay on the screen |
| 2 | Change **Confirm password** to `Gardener2026` | The message goes |
| 3 | Tap **Save password** | The **Jobs** tab opens; you are signed in |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
