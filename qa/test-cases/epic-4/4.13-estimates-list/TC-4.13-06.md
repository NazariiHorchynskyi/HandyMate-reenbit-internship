# TC-4.13-06: A search with no results shows "0 estimates found" and "No estimates found for 'gazebo'."; the number isn't searched

| Field | Value |
|---|---|
| **ID** | TC-4.13-06 |
| **Title** | A search with no results shows "0 estimates found" and "No estimates found for 'gazebo'."; the number isn't searched |
| **User story** | 4.13 Estimates list in Estimates & Invoices |
| **Covers** | AC7, AC9 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The **Estimates** tab is open |
| **Test data** | `gazebo`; the number of the `Fix AC unit` Estimate, for example `E-0001` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `gazebo` | "0 estimates found"; the list shows "No estimates found for 'gazebo'." with straight quotes |
| 2 | Clear the field; type the number of the `Fix AC unit` Estimate | "0 estimates found" and "No estimates found for 'E-0001'." |
| 3 | Clear the field | All the Estimates again |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
