# TC-1.8-02: The tax rate field takes only 0–100 with up to 3 decimal places

| Field | Value |
|---|---|
| **ID** | TC-1.8-02 |
| **Title** | The tax rate field takes only 0–100 with up to 3 decimal places |
| **User story** | #41 · 1.8 Tax settings and time zone · task #44 |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Tax and time zone**, the tax name `Sales tax` entered. Before each step, clear **Tax rate**. The phone's region is **United States** (iPhone: **Settings › General › Language & Region › Region**; Android: **Settings › System › Languages**), so the keypad has a point, not a comma |
| **Test data** | Keys to type are in the steps |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Tax rate** | A number keypad with a decimal point opens |
| 2 | Type `101` | The field shows `10`: the last `1` is ignored; no error message |
| 3 | Type `100.5` | The field shows `100.`: the `5` is ignored |
| 4 | Type `8.8755` | The field shows `8.875`: the fourth decimal is ignored |
| 5 | Type `8..5` | The field shows `8.5`: the second point is ignored |
| 6 | Type `8.500`, then tap outside the field | The field shows `8.5` |
| 7 | Type `08`, then tap outside the field | The field shows `8` |
| 8 | Type `100`, tap **Save** | "Saved."; the rate is `100` % |
| 9 | Type `8.875`, tap **Save** | "Saved."; the rate is `8.875` % |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed on the retest after the fix of BUG-003. The first run on 2026-11-23 failed on the iPhone with the region Ukraine at step 3: the keypad had only a comma, and the field ignored it. Since the fix, a comma is taken as the decimal point |
| **Bug ID** | [BUG-003](../../../bugs/epic-1/1.8-tax-and-time-zone/BUG-003.md) (on GitHub: #195) |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23; retest 2026-11-24 |
