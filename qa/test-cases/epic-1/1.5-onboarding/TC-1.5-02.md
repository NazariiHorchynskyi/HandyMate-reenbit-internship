# TC-1.5-02: Continue with empty fields shows an error under each field

| Field | Value |
|---|---|
| **ID** | TC-1.5-02 |
| **Title** | Continue with empty fields shows an error under each field |
| **User story** | #25 · 1.5 Minimal onboarding: business name and phone · task #27 |
| **Covers** | AC2 |
| **Priority** | High |
| **Pre-conditions** | Just signed up as `qa+ob2@[domain]`, on "Set up your business" |
| **Test data** | Business name `Test Plumbing`; phone `(512) 555-0147` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Leave both fields empty, tap **Continue** | "Add your business name." under **Your business name** and "Add your phone number." under **Your phone**; you stay on the screen |
| 2 | Enter the business name only | The business name error goes; the phone error stays |
| 3 | Tap **Continue** | You stay on the screen; "Add your phone number." is still under **Your phone** |
| 4 | Enter the phone, tap **Continue** | The **Jobs** tab opens with "Welcome, Test Plumbing." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
