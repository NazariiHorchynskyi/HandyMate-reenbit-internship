# TC-5.6-08: A Job with an Invoice isn't offered for a new Estimate either

| Field | Value |
|---|---|
| **ID** | TC-5.6-08 |
| **Title** | A Job with an Invoice isn't offered for a new Estimate either |
| **User story** | #438 · 5.6 Add an invoice from the Invoices list |
| **Covers** | AC2, AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. `Repair porch light` and `Clean dryer vent` have an Invoice (TC-5.6-07) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open More › **Estimates & Invoices** › **Estimates**; tap **Add estimate**; tap the Job field | **Choose job** lists `Install smoke detectors`; `Repair porch light` and `Clean dryer vent` aren't listed |
| 2 | Type `porch` in the search | "No jobs found for 'porch'." and "Jobs that already have an estimate or an invoice aren't shown." |
| 3 | Tap **Cancel** | The Estimates tab |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
