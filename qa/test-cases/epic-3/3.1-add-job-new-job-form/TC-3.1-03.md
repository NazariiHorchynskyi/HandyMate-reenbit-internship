# TC-3.1-03: Save on an empty form shows an error under each required field and saves nothing

| Field | Value |
|---|---|
| **ID** | TC-3.1-03 |
| **Title** | Save on an empty form shows an error under each required field and saves nothing |
| **User story** | #205 · 3.1 Add job & New Job form · task #216 |
| **Covers** | AC9, AC10 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | Job description: three spaces |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Save** without filling anything | Nothing is saved. Under Customer: "Choose a customer."; under Job description: "Add a job description."; under Visits: "Add at least one visit."; focus moves to Customer, the first field with an error |
| 2 | Type three spaces in Job description, tap **Save** | "Add a job description." is still shown: spaces only count as empty |
| 3 | Close the form (✕, **Discard**), open **Jobs** | No new Job was created |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-01 |

**Note:** the check that no new Job appears in **Jobs** was not possible on 2026-12-01: the Jobs tab still showed the placeholder "Welcome. Start with your first Estimate."
