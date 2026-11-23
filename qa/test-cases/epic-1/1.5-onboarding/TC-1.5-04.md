# TC-1.5-04: The business name is at most 30 characters

| Field | Value |
|---|---|
| **ID** | TC-1.5-04 |
| **Title** | The business name is at most 30 characters |
| **User story** | #25 · 1.5 Minimal onboarding: business name and phone · task #26, #27 |
| **Covers** | AC1 (name rules from #26) |
| **Priority** | Medium |
| **Pre-conditions** | Just signed up as `qa+ob4@[domain]`, on "Set up your business". The phone `(512) 555-0147` is entered |
| **Test data** | 31 characters `Northside Heating & Cooling Co.`; 30 characters `Northside Heating & Cooling Co` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the 31-character name, tap **Continue** | "This is too long. Please shorten it." under **Your business name**; you stay on the screen |
| 2 | Enter the 30-character name, tap **Continue** | The **Jobs** tab opens; the greeting shows the whole name and wraps on the screen with no sideways scrolling |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
