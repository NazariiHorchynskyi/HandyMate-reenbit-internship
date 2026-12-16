# TC-5.11-06: A Rejected Invoice paid in cash: Revise, Save, then Paid in cash

| Field | Value |
|---|---|
| **ID** | TC-5.11-06 |
| **Title** | A Rejected Invoice paid in cash: Revise, Save, then Paid in cash |
| **User story** | #[ ] · 5.11 Revise a Rejected Invoice |
| **Covers** | AC8 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Clean chimney` with the Invoice rejected with `Wrong address` (see the README) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Invoice | **Rejected**; only **Revise**; no **Paid in cash** |
| 2 | Tap **Revise**, then **Save** with no changes | **Pending**; **Paid in cash** under Total |
| 3 | Tap **Paid in cash** | A pop-up "Paid in cash?" with "Invoice I-NNNN for Total $187.36", **Yes, paid** and **Cancel** |
| 4 | Tap **Yes, paid** | **Paid**; "Paid in cash MM/DD/YYYY" under Total, with today's date; no buttons |
| 5 | Tap **‹ Job** | The Job is **Completed**; the Invoice row shows **Paid** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: needs a Rejected Invoice; Stories 5.10 and 5.11 aren't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
