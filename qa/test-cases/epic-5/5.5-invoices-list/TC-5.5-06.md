# TC-5.5-06: A search with no results shows "0 invoices found" and "No invoices found for 'gazebo'."; the number isn't searched

| Field | Value |
|---|---|
| **ID** | TC-5.5-06 |
| **Title** | A search with no results shows "0 invoices found" and "No invoices found for 'gazebo'."; the number isn't searched |
| **User story** | 5.5 Invoices list in Estimates & Invoices |
| **Covers** | AC6 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The **Invoices** tab is open; I-NNNN of `Fix leaking faucet` noted |
| **Test data** | `gazebo`; I-NNNN of `Fix leaking faucet` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `gazebo` | No cards; "0 invoices found"; "No invoices found for 'gazebo'." |
| 2 | Clear the field; type the number of the `Fix leaking faucet` Invoice, for example `I-0004` | No cards; "0 invoices found"; "No invoices found for 'I-0004'." (the number is not searched) |
| 3 | Clear the field | All the Invoices again; "N invoices" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-17 |
