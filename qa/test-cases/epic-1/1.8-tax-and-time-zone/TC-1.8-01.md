# TC-1.8-01: The tax name and rate are saved

| Field | Value |
|---|---|
| **ID** | TC-1.8-01 |
| **Title** | The tax name and rate are saved |
| **User story** | #41 · 1.8 Tax settings and time zone · task #42, #44 |
| **Covers** | AC1, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More** |
| **Test data** | Tax name `Sales tax`; tax rate `8.25` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Tax and time zone** | Two sections: **Tax** with **Tax name** (placeholder "e.g. Sales tax") and **Tax rate** with a % sign, and **Time zone**; nothing else to set |
| 2 | Enter the tax name and rate, tap **Save** | A "Saved." message at the bottom |
| 3 | Go back to **More**, open **Tax and time zone** again | Tax name `Sales tax`; tax rate `8.25` % |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
