# TC-1.8-05: At 0% the tax name can't be filled in

| Field | Value |
|---|---|
| **ID** | TC-1.8-05 |
| **Title** | At 0% the tax name can't be filled in |
| **User story** | #41 · 1.8 Tax settings and time zone · task #44 |
| **Covers** | AC5 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Tax and time zone**, with `Sales tax` and `8.25` saved |
| **Test data** | Tax rate `0` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Change **Tax rate** to `0` | **Tax name** is empty and greyed out; under it: "Tax name is unavailable when the tax rate is 0%." |
| 2 | Tap **Tax name** | Nothing can be typed |
| 3 | Tap **Save** | "Saved."; no error about the tax name |
| 4 | Go back to **More**, open **Tax and time zone** again | Tax rate `0` %; **Tax name** is empty and greyed out |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
