# TC-5.2-04: The Job gets an Estimate while the Invoice form is open: Save is refused with a toast

| Field | Value |
|---|---|
| **ID** | TC-5.2-04 |
| **Title** | The Job gets an Estimate while the Invoice form is open: Save is refused with a toast |
| **User story** | #255 · 5.2 Add an invoice in a Job without an Estimate |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A; Sales tax 8.25%. Job `Install shelf` with no Estimate and no Invoice; the app open in two Safari tabs |
| **Test data** | `AC repair` × 1 |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tab 1: open `Install shelf`, tap **Add invoice**, choose `AC repair` | The "New invoice" form with `AC repair` × 1; **Save** active |
| 2 | Tab 2: open `Install shelf`, tap **Add estimate**, choose `AC repair`, tap **Save** | The Estimate screen, **Pending** |
| 3 | Tab 1: tap **Save** | The form closes; the Job screen with the toast "This job already has an estimate." with no icon; no Invoice is made: "No invoice yet." with no **Add invoice** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
