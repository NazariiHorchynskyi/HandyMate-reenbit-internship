# TC-3.4-01: After Save of the New Job form, the Job screen opens with "‹ Jobs", "Job", ⋯ and the parts in order

| Field | Value |
|---|---|
| **ID** | TC-3.4-01 |
| **Title** | After Save of the New Job form, the Job screen opens with "‹ Jobs", "Job", ⋯ and the parts in order |
| **User story** | 3.4 The Job screen · task #232 |
| **Covers** | AC1 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. On **Home** |
| **Test data** | Customer `QA Customer A`; Address as pre-filled; Job description `Replace kitchen faucet`; one Visit: tomorrow, 2:00 PM–4:00 PM, purpose `Remove old faucet` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add job**, choose `QA Customer A`, enter the description, add the Visit, tap **Save** | The form closes; the Job screen opens; no "Saved" or other message |
| 2 | Look at the header | "‹ Jobs" on the left, the title "Job" in the center, **⋯** on the right |
| 3 | Look at the screen from top to bottom | The Job card, then **Customer**, then **Visits** with the one Visit (tomorrow, 2:00 PM–4:00 PM, `Remove old faucet`); nothing below the Visits: no Estimate, Invoice, Expenses or Profit parts until those features are built |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
