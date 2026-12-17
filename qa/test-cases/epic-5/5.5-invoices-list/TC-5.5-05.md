# TC-5.5-05: Search finds Invoices by Customer name or Job title, in any order and case, and shows how many were found

| Field | Value |
|---|---|
| **ID** | TC-5.5-05 |
| **Title** | Search finds Invoices by Customer name or Job title, in any order and case, and shows how many were found |
| **User story** | 5.5 Invoices list in Estimates & Invoices |
| **Covers** | AC5, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoices described in the README; the **Invoices** tab is open; N counted |
| **Test data** | `lakeside`; `RENTALS lakeside`; `shower`; `faucet leaking`; `FAU` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `lakeside` | Only the `QA Lakeside Rentals` card; "1 invoice found" |
| 2 | Clear the field; type `RENTALS lakeside` | Only the `QA Lakeside Rentals` card; "1 invoice found" |
| 3 | Clear the field; type `shower` | Only the `QA Lakeside Rentals` card (found by the Job title); "1 invoice found" |
| 4 | Clear the field; type `faucet leaking` | Only `Fix leaking faucet`; "1 invoice found" |
| 5 | Clear the field; type `FAU` | `Fix leaking faucet` and the `QA Lakeside Rentals` card (its title has "faucets"); "2 invoices found" |
| 6 | Clear the field | All the Invoices again; "N invoices" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-17 |
