# TC-5.6-03: A chosen Job fills the For card; Save needs a Job and an item; another Job replaces the Job and keeps the items

| Field | Value |
|---|---|
| **ID** | TC-5.6-03 |
| **Title** | A chosen Job fills the For card; Save needs a Job and an item; another Job replaces the Job and keeps the items |
| **User story** | #438 · 5.6 Add an invoice from the Invoices list |
| **Covers** | AC3, AC4, AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. **Choose job** of TC-5.6-02 is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap ✕ to close Choose job; tap **Choose items**; select `AC repair`; tap **Save** in the sheet | One line `AC repair` $150.00 × 1, Taxable; **Save** of the form is inactive: no Job is chosen |
| 2 | Tap the Job field; tap `Clean dryer vent` | The sheet closes; the Job field shows `Clean dryer vent`; the For card shows `QA Customer A`, `14 Oak St, Austin, TX 78701` and `(512) 555-0147`; **Save** is active |
| 3 | Tap × on the `AC repair` line | No lines; **Save** is inactive |
| 4 | Tap **Choose items**; select `AC repair`; tap **Save** in the sheet | One line `AC repair`; **Save** is active |
| 5 | Tap the Job field; choose `Install smoke detectors` | The Job field shows `Install smoke detectors`; the For card shows `QA Customer B` with no address and no phone; the `AC repair` line is still there |
| 6 | Tap **Cancel**, then **Discard** | Back on the Invoices list; no new Invoice |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
