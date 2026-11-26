# TC-2.4-08: An item is edited from its row; the Edit form is pre-filled and shows the hint and Delete item

| Field | Value |
|---|---|
| **ID** | TC-2.4-08 |
| **Title** | An item is edited from its row; the Edit form is pre-filled and shows the hint and Delete item |
| **User story** | 2.4 My Items: manage catalog items · task #163 |
| **Covers** | AC6, AC8, AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. On **My Items**, the page reloaded. iPhone: the item `Cooper pipe 1/2"`, $12.00, Material, Not taxable. Android: `Water heater`, $1,234.50, Material, Taxable |
| **Test data** | iPhone: name `Copper pipe 1/2"` · Android: price `1300` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the item's row (a short tap) | The row is highlighted while pressed; the form "Edit item" opens |
| 2 | Look at the form | Item name, Unit price, Type and Tax status are filled in with the item's values; no grey hint under Item name; under Unit price the grey hint "Changes in My Items are not transferred to estimates and invoices already created."; **Delete item** (white, red text and border) at the bottom |
| 3 | Change the value from the test data; tap **Save** | The form closes; My Items is shown; no message; the row shows the new name or price (`Copper pipe 1/2"`, $12.00 · `Water heater`, $1,300.00) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 · iPhone 12 Pro, iOS 27.0.1, Safari · Samsung Galaxy A31, Android 12, Chrome, Incognito tab |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · QA-1 (Android) · 2026-11-26 |
