# TC-1.5-05: Skip for now opens the app, and the details can be added later

| Field | Value |
|---|---|
| **ID** | TC-1.5-05 |
| **Title** | Skip for now opens the app, and the details can be added later |
| **User story** | #25 · 1.5 Minimal onboarding: business name and phone · task #27 |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Just signed up as `qa+ob5@[domain]`, on "Set up your business" |
| **Test data** | Email `qa+ob5@[domain]`; password `Plumber2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Leave both fields empty, tap **Skip for now** | No error; the **Jobs** tab opens with "Welcome." (no name) |
| 2 | Open **More › Company profile** | The business name and phone are empty and can be filled in here |
| 3 | Go to **More › Account**, tap **Sign out**, then sign in with the test email and password | The **Jobs** tab opens; "Set up your business" doesn't open again |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
