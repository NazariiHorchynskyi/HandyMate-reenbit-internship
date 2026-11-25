# TC-2.1-04: Up to 3 addresses, each with a label; Other needs its own label

| Field | Value |
|---|---|
| **ID** | TC-2.1-04 |
| **Title** | Up to 3 addresses, each with a label; Other needs its own label |
| **User story** | #108 · 2.1 Create and edit a Customer card · task #116, #117 |
| **Covers** | AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **Customers › New customer**, with the name `Test Addresses` and the email `qa+customer4@[domain]` entered |
| **Test data** | Addresses `120 Main St #4, Austin, TX 78701`, `5 Oak Ave, Austin, TX 78702`, `9 Elm Rd, Austin, TX 78703`; a 251-character and a 250-character address (fill up to the length with `a`); Other label `Mom's house` and a 21-character label `Grandmother's cottage` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the 251-character address | "This is too long. Please shorten it." under the address |
| 2 | Enter the 250-character address | The error goes |
| 3 | Replace it with the first address, keep **Home**. Tap **+ Add address**, enter the second, choose **Work** | Two address blocks |
| 4 | Tap **+ Add address**, enter the third, choose **Other** | A label field opens under **Other**; **+ Add address** is gone, so no fourth can be added |
| 5 | Leave the Other label empty, tap **Save** | "Add a label." under the label field |
| 6 | Type the 21-character label | All 21 characters are typed, and "This is too long. Please shorten it." shows under the label field |
| 7 | Enter `Mom's house`, tap **Save** | "Saved."; the card shows the three addresses with **Home**, **Work** and `Mom's house`; `#4` is kept |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
