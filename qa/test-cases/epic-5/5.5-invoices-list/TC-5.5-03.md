# TC-5.5-03: An Invoice card shows the Job title, total, Customer, address, number and date, status and ›

| Field | Value |
|---|---|
| **ID** | TC-5.5-03 |
| **Title** | An Invoice card shows the Job title, total, Customer, address, number and date, status and › |
| **User story** | 5.5 Invoices list in Estimates & Invoices |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoices described in the README; the **Invoices** tab is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the `Fix leaking faucet` card | `Fix leaking faucet` in bold; its Total at the top right; the Customer's name; the Job's address; "I-NNNN · MM/DD/YYYY" (the day it was made); the **Pending** label; › on the right |
| 2 | Look at the card of the long title (`QA Lakeside Rentals`) | The whole title wraps onto more lines, not cut off with "…"; $187.36 stays at the top right; `QA Lakeside Rentals`; no address line; the **Pending** label |
| 3 | Look at the `Replace garbage disposal` card | The **Paid** label (not "Paid in cash") |
| 4 | Look at the Canceled card | The **Canceled** label |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-17 |
