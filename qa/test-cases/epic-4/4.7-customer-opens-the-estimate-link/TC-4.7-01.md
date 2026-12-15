# TC-4.7-01: The link opens the Estimate with no sign-in; the page shows everything top to bottom; the phone is a call link; Reject and Approve at the bottom

| Field | Value |
|---|---|
| **ID** | TC-4.7-01 |
| **Title** | The link opens the Estimate with no sign-in; the page shows everything top to bottom; the phone is a call link; Reject and Approve at the bottom |
| **User story** | #250 · 4.7 Customer opens the Estimate link |
| **Covers** | AC1, AC2, AC3 |
| **Priority** | High |
| **Pre-conditions** | Job J1 has a Pending Estimate with a link; the link copied |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the link in a private tab (not signed in) | The Estimate page opens; no sign-in, no account |
| 2 | Look at the top | Logo or initials, business name, the phone as a link, the address |
| 3 | Look further down | "Estimate E-000n", the Job description in bold, "Created MM/DD/YYYY"; the For card: Customer's name, address, phone |
| 4 | Look at the items and totals | Each item: S or M badge (S (Service) amber, M (Material) blue (BA decision, 9 Dec 2026)), name, "unit price × quantity", Taxable or Not taxable; Subtotal, the tax line (only with a Taxable item), Total |
| 5 | Look at the bottom | **Reject** (outlined) and **Approve** (filled blue) |
| 6 | Tap the phone | The phone offers to call that number |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone (step 4 failed first, Passed on the BUG-017 retest of 2026-12-15); Android not run |
| **Bug ID** | [BUG-017](../../../bugs/epic-4/4.6-estimate-screen-and-the-link/BUG-017.md) (#514) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10, retest 2026-12-15 |
