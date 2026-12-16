# TC-5.6-02: Choose job lists only Active Jobs with no Estimate and no Invoice, newest first

| Field | Value |
|---|---|
| **ID** | TC-5.6-02 |
| **Title** | Choose job lists only Active Jobs with no Estimate and no Invoice, newest first |
| **User story** | #438 · 5.6 Add an invoice from the Invoices list |
| **Covers** | AC2, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Jobs of the README; the form "New invoice" is open (TC-5.6-01) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap the **Job** field | **Choose job** opens as a bottom sheet over the form, with a "Search jobs" field and the Jobs as cards: title, Customer's name, address and next Visit |
| 2 | Look at the list | Exactly two cards: `Install smoke detectors` first, then `Clean dryer vent` |
| 3 | Look for the other Jobs | Not listed: `Service furnace` (Estimate), `Repair porch light` (Invoice), `Power wash deck` (Canceled) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
