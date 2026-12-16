# TC-5.1-03: Once the Invoice exists, the Estimate can't be edited

| Field | Value |
|---|---|
| **ID** | TC-5.1-03 |
| **Title** | Once the Invoice exists, the Estimate can't be edited |
| **User story** | #254 · 5.1 Invoice created automatically when the Estimate is approved |
| **Covers** | AC3 |
| **Priority** | High |
| **Pre-conditions** | TC-5.1-01 done |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On the Job tap the Estimate row | The Estimate screen: **Approved**, "Approved on MM/DD/YYYY" |
| 2 | Look at the header and the bottom | No **Edit**, **Revise**, Delete or **Generate link** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
