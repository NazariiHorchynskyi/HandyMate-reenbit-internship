# TC-4.4-01: Edit opens the saved Estimate with Delete; after Save the number, the created date and the link stay, and the link shows the new version

| Field | Value |
|---|---|
| **ID** | TC-4.4-01 |
| **Title** | Edit opens the saved Estimate with Delete; after Save the number, the created date and the link stay, and the link shows the new version |
| **User story** | #247 · 4.4 Edit and delete a Pending Estimate |
| **Covers** | AC1, AC2, AC3 |
| **Priority** | High |
| **Pre-conditions** | Job J1 has a Pending Estimate with a link (Generate link done); the link is open in a private tab |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Estimate, look at the header | **Edit** on the right |
| 2 | Tap **Edit** | The form with the saved items; the title "Estimate E-000n"; **Delete** (full width, red outline) above **Cancel** and **Save** |
| 3 | + on one item, **Save** | The Estimate screen: the same number, the same created date, the new total; still "The link works until" with the same date and **Copy link** |
| 4 | In the private tab, refresh the Customer's page | The new total; the same number |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |
