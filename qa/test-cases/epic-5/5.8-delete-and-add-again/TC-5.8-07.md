# TC-5.8-07: The Estimate stays locked; the new Invoice can be edited, shared and paid in cash

| Field | Value |
|---|---|
| **ID** | TC-5.8-07 |
| **Title** | The Estimate stays locked; the new Invoice can be edited, shared and paid in cash |
| **User story** | #440 · 5.8 Delete a Pending Invoice and add it again |
| **Covers** | AC8 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Replace faucet` with the new Invoice of TC-5.8-06 |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the Estimate row | **Approved**, "Approved on MM/DD/YYYY"; no **Edit**, no buttons |
| 2 | Open the Invoice row; tap **Edit**, then **Cancel** | The form opens with the items and closes |
| 3 | Tap **Generate link** | **Copy link** with "The link works until MM/DD/YYYY." (today + 7 days) above it |
| 4 | Look under Total | **Paid in cash**, outlined, full width (Story 8.9) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: steps 1–3 passed; step 4 can't be checked, **Paid in cash** shows "Coming soon" (comes with 5.10-T2) |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
