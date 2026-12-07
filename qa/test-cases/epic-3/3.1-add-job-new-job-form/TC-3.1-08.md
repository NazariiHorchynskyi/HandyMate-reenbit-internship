# TC-3.1-08: A Job is saved as Active with today's date, and the Job screen opens with no message

| Field | Value |
|---|---|
| **ID** | TC-3.1-08 |
| **Title** | A Job is saved as Active with today's date, and the Job screen opens with no message |
| **User story** | #205 · 3.1 Add job & New Job form · task #212, #216 |
| **Covers** | AC11 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | **Customer A** · Job description `Kitchen faucet replacement` · one Visit tomorrow 9:00 AM–10:00 AM, purpose `Look at the leak` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Fill in the Customer, the Job description and one Visit, tap **Save** | The form closes; the Job screen opens; no "Saved" or other message |
| 2 | Look at the Job card | `Kitchen faucet replacement`, "Created" with today's date (MM/DD/YYYY), the status **Active** |
| 3 | Look at the Customer and Visits parts | Customer A, the Address from the form, and the Visit |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** run with Customer B (no Address), Visit 12/03/2026, 9:00 AM–10:00 AM, `Look at the leak`; the Job screen showed no Address, as expected for Customer B.
