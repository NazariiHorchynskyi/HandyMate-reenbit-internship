# TC-3.2-06: New customer opens the full Customer form, empty even when the search has text

| Field | Value |
|---|---|
| **ID** | TC-3.2-06 |
| **Title** | New customer opens the full Customer form, empty even when the search has text |
| **User story** | #206 · 3.2 Choose or add a Customer for a Job |
| **Covers** | AC10 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job**, then the Customer row |
| **Test data** | `Zed` in the search |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `Zed` in the search, then tap **New customer** | The Customer form opens; Name is empty (not `Zed`) |
| 2 | Look at the form | All the fields of the Customer form: Name *, Email *, Phone (not required), Add phone, Address with labels, Add address, On-site contact, Notes |
| 3 | Look for an option "Save to Customers" or a Customer "added by hand" | None: the new Customer is always saved to Customers |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** after closing the empty form with ✕ it closed at once, with no question.
