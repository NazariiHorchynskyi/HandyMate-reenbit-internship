# TC-3.4-05: "‹ Jobs" always opens Jobs; from a Home card the back reads "‹ Home" and opens Home

| Field | Value |
|---|---|
| **ID** | TC-3.4-05 |
| **Title** | "‹ Jobs" always opens Jobs; from a Home card the back reads "‹ Home" and opens Home |
| **User story** | 3.4 The Job screen · task #232; the "‹ Home" back: Story 3.8, task 3.8-T2 |
| **Covers** | AC1 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. On **Customers** |
| **Test data** | Customer `QA Customer B`; description `Trim the hedges`; one Visit tomorrow, 1:00 PM–3:00 PM, `Front hedge` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On **Customers**, tap **Add job**, create the Job with the test data, tap **Save** | The Job screen opens with "‹ Jobs" on the left |
| 2 | Copy the page address from the browser's address bar. Tap **‹ Jobs** | **Jobs** opens, not Customers |
| 3 | Open **Home**; tap the Visit card of `Trim the hedges` (tomorrow, `Front hedge`) | The Job screen of `Trim the hedges` opens with "‹ Home" on the left and the title "Job" |
| 4 | Reload the page | Still "‹ Home" |
| 5 | Tap **‹ Home** | **Home** opens |
| 6 | Open a new browser tab, paste the copied address, open it | The Job screen of `Trim the hedges` with "‹ Jobs" |
| 7 | Tap **‹ Jobs** | **Jobs** opens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
