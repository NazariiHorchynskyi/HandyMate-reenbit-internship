# TC-4.14-04: Search jobs finds by title, Customer or address; nothing found says why

| Field | Value |
|---|---|
| **ID** | TC-4.14-04 |
| **Title** | Search jobs finds by title, Customer or address; nothing found says why |
| **User story** | 4.14 Add an Estimate from the Estimates list |
| **Covers** | AC5, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. **Choose job** is open from **Add estimate** |
| **Test data** | `hedges`; `customer b`; `oak`; `gutter`; `fix ac` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `hedges` | Only `Trim hedges` |
| 2 | Clear the field; type `customer b` | Only `Mow the lawn` |
| 3 | Clear the field; type `oak` | Only `Trim hedges` |
| 4 | Clear the field; type `gutter` | "No jobs found for 'gutter'." and "Jobs that already have an estimate or an invoice aren't shown." |
| 5 | Clear the field; type `fix ac` | "No jobs found for 'fix ac'." and the same second line: `Fix AC unit` has an Estimate |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: a Job with an Invoice and no Estimate stays in Choose job until Story 5.6 (Invoices on the Jobs list) |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
