# TC-5.2-07: An Invoice can't be started from a Customer card

| Field | Value |
|---|---|
| **ID** | TC-5.2-07 |
| **Title** | An Invoice can't be started from a Customer card |
| **User story** | #255 · 5.2 Add an invoice in a Job without an Estimate |
| **Covers** | AC10 |
| **Priority** | Low |
| **Pre-conditions** | Signed in as the test account Provider A; Sales tax 8.25%. Customers › `QA Customer A` is open |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the whole card | No **Add invoice** (and no **Add estimate**) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
