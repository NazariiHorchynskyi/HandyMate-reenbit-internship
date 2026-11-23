# TC-1.8-03: The tax rate and the tax name are required to save

| Field | Value |
|---|---|
| **ID** | TC-1.8-03 |
| **Title** | The tax rate and the tax name are required to save |
| **User story** | #41 · 1.8 Tax settings and time zone · task #44 |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Tax and time zone** |
| **Test data** | Tax name `Sales tax`; tax rate `8.25` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the tax name, clear **Tax rate**, tap **Save** | "Add a tax rate." under **Tax rate**; no "Saved." |
| 2 | Enter the tax rate, clear **Tax name**, tap **Save** | "Add a tax name." under **Tax name**; no "Saved." |
| 3 | Enter the tax name, tap **Save** | "Saved." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
