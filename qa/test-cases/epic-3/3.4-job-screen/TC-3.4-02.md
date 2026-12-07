# TC-3.4-02: The Job card shows the whole description, "Created MM/DD/YYYY" and the Active chip

| Field | Value |
|---|---|
| **ID** | TC-3.4-02 |
| **Title** | The Job card shows the whole description, "Created MM/DD/YYYY" and the Active chip |
| **User story** | 3.4 The Job screen · tasks #232, #240 |
| **Covers** | AC2; Story 3.5: AC1, AC2, AC14 (the Active chip) |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. On **Home** |
| **Test data** | Customer `QA Customer A`; Job description of 100 characters: `Replace the kitchen faucet and the shutoff valves, check the drain under the sink for leaks, tidy up`; one Visit tomorrow, 9:00 AM–11:00 AM, `Shut off water` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Create the Job with the test data from **Add job**, tap **Save** | The Job screen opens |
| 2 | Look at the Job card | The description in bold, wrapped onto several lines; the last words "tidy up" are seen; nothing is cut off and there is no "…" |
| 3 | Look below the description | A line, then "Created MM/DD/YYYY" with today's date on the left and a pill chip with the word **Active** on the right, light-blue text on a light-blue background; no other status word on the screen; **Add visit** is shown under the Visits |
| 4 | Turn the phone to landscape, then back | The description still shows in full; the date and the chip stay on one row |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
