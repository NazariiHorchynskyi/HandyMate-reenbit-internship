# TC-2.1-07: A phone that already belongs to another Customer shows a warning

| Field | Value |
|---|---|
| **ID** | TC-2.1-07 |
| **Title** | A phone that already belongs to another Customer shows a warning |
| **User story** | #108 · 2.1 Create and edit a Customer card · task #116, #117 |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`. The Customer `José Test` with the phone `(512) 555-0147` exists (TC-2.1-01) |
| **Test data** | New Customer `Test Duplicate`, email `qa+customer7@[domain]`, phone `(512) 555-0147` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open **Customers › New customer**, enter the test data, tap **Save** | A warning "José Test already has this phone number." with **Open existing customer** and **Save anyway**; nothing is saved yet |
| 2 | Tap **Open existing customer** | The card of `José Test` opens |
| 3 | Go back, open **New customer** again, enter the test data, tap **Save**, then **Save anyway** | "Saved."; the card of `Test Duplicate` opens with the same phone |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
