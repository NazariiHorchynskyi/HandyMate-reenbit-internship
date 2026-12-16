# TC-5.2-06: The Job is deleted while the Invoice form is open: "This job no longer exists."

| Field | Value |
|---|---|
| **ID** | TC-5.2-06 |
| **Title** | The Job is deleted while the Invoice form is open: "This job no longer exists." |
| **User story** | #255 · 5.2 Add an invoice in a Job without an Estimate |
| **Covers** | AC8 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A; Sales tax 8.25%. Job `Clean gutters` with no Estimate and no Invoice; the app open in two Safari tabs |
| **Test data** | `AC repair` × 1 |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tab 1: open `Clean gutters`, tap **Add invoice**, choose `AC repair` | The "New invoice" form; **Save** active |
| 2 | Tab 2: open `Clean gutters`, tap **…** › **Delete job**, confirm | The Jobs list; `Clean gutters` is gone |
| 3 | Tab 1: tap **Save** | The form closes; "This job no longer exists."; no Invoice on the Invoices tab for `Clean gutters` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
