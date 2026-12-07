# TC-3.2-08: A phone that belongs to another Customer shows a warning with "Choose …" and "Save anyway"

| Field | Value |
|---|---|
| **ID** | TC-3.2-08 |
| **Title** | A phone that belongs to another Customer shows a warning with "Choose …" and "Save anyway" |
| **User story** | #206 · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC12 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job**, then the Customer row |
| **Test data** | Name `Test Duplicate Phone`, email `duplicate@example.com`, phone `(555) 562-3847` (Customer A's) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **New customer**, enter the test data, tap **Save** | A warning with two buttons: **Choose** + Customer A's name, and **Save anyway** (the sentence isn't agreed yet: not checked) |
| 2 | Tap **Choose** + Customer A's name | The New job form opens with Customer A chosen; `Test Duplicate Phone` isn't created |
| 3 | Tap the Customer row, **New customer**, the same data, **Save**, then **Save anyway** | The New job form opens with `Test Duplicate Phone` chosen |
| 4 | Close the New job form (✕, **Discard**), open **Customers** | `Test Duplicate Phone` is in the list; there is only one of it |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** the warning reads "Customer A already has this phone number." with **Choose** + Customer A's name and **Save anyway** (the sentence isn't agreed yet). Both actions are shifted to the right, while the layout `choose_customer_new_duplicate_360.png` has them on the left: [BUG-013](../../../bugs/epic-3/3.2-choose-or-add-customer/BUG-013.md) (#394).
