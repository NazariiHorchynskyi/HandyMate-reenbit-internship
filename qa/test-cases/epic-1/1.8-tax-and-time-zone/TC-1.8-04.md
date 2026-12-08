# TC-1.8-04: The tax name takes up to 30 letters and no digits

| Field | Value |
|---|---|
| **ID** | TC-1.8-04 |
| **Title** | The tax name takes up to 30 letters and no digits |
| **User story** | #41 · 1.8 Tax settings and time zone · task #44 |
| **Covers** | AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Tax and time zone**, the tax rate `8.25` entered |
| **Test data** | With a digit `Sales tax 2`; 31 characters `Texas State & Local Sales Taxes`; 30 characters `Texas State & Local Sales Taxe`; with allowed signs `City/County (Local) Tax` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter `Sales tax 2`, tap **Save** | "Use only letters, spaces and - . , ' & / ( )." under **Tax name**; no "Saved." |
| 2 | Type the 31-character name | All 31 characters are typed; as soon as the 31st is typed, "This is too long. Please shorten it." shows under **Tax name**, as under **Business name** |
| 3 | Tap **Save** | No "Saved." |
| 4 | Delete the last `s`, tap **Save** | The message goes; "Saved."; the name is `Texas State & Local Sales Taxe` |
| 5 | Enter `City/County (Local) Tax`, tap **Save** | "Saved." |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed on the retest after the fix of BUG-004. The first run on 2026-11-23 failed at step 2: the 31st character wasn't typed and no message showed, so steps 3–4 couldn't be checked |
| **Bug ID** | [BUG-004](../../../bugs/epic-1/1.8-tax-and-time-zone/BUG-004.md) (on GitHub: #197) |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23; retest 2026-11-24 |
