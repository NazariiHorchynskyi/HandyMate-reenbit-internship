# TC-5.5-01: With no Invoices, the Invoices tab shows "No invoices yet." and Add invoice; another Provider's Invoices are not there

| Field | Value |
|---|---|
| **ID** | TC-5.5-01 |
| **Title** | With no Invoices, the Invoices tab shows "No invoices yet." and Add invoice; another Provider's Invoices are not there |
| **User story** | 5.5 Invoices list in Estimates & Invoices |
| **Covers** | AC1, AC7, AC8 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider C, or a new account with no Jobs and no Invoices |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap More › **Estimates & Invoices**, then the **Invoices** tab | The **Invoices** tab is selected; a "Search invoices" field with the hint "Customer or job"; under it "0 invoices" |
| 2 | Look at the tab | "No invoices yet." and "Tap Add invoice to create one."; no cards, none of Provider A's Invoices; **Add invoice** pinned at the bottom |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-17 |
