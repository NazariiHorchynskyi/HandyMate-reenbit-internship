# TC-4.13-05: Search finds Estimates by Customer name or Job title, in any order and case, and shows how many were found

| Field | Value |
|---|---|
| **ID** | TC-4.13-05 |
| **Title** | Search finds Estimates by Customer name or Job title, in any order and case, and shows how many were found |
| **User story** | 4.13 Estimates list in Estimates & Invoices |
| **Covers** | AC6, AC7, AC8 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The **Estimates** tab is open; N, the number of Estimates in the account, counted |
| **Test data** | `lakeside`; `RENTALS lakeside`; `driveway`; `fix ac` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look above the list | A "Search estimates" field with a magnifier and the hint "Customer or job"; under it "N estimates"; no total in dollars |
| 2 | Type `lakeside` | Only `Seal driveway cracks`; "1 estimate found" |
| 3 | Clear the field; type `RENTALS lakeside` | Only `Seal driveway cracks`; "1 estimate found" |
| 4 | Clear the field; type `driveway` | Only `Seal driveway cracks`; "1 estimate found" |
| 5 | Clear the field; type `fix ac` | Only `Fix AC unit`; "1 estimate found" |
| 6 | Clear the field | All the Estimates again; "N estimates" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
