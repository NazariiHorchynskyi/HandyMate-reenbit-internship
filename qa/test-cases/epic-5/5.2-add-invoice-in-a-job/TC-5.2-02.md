# TC-5.2-02: Save makes a Pending Invoice with the next number; the Job gets no Add estimate

| Field | Value |
|---|---|
| **ID** | TC-5.2-02 |
| **Title** | Save makes a Pending Invoice with the next number; the Job gets no Add estimate |
| **User story** | #255 · 5.2 Add an invoice in a Job without an Estimate |
| **Covers** | AC4, AC5, AC9 |
| **Priority** | High |
| **Pre-conditions** | TC-5.2-01 done: the "New invoice" form of `Fix leaking faucet` is open. Note the highest I-NNNN on the Invoices tab before |
| **Test data** | The standard items |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Choose items**, tick `AC repair` and `Copper pipe 1/2"`, tap **Save** in the picker; tap **+** on `Copper pipe 1/2"` | `AC repair` × 1, `Copper pipe 1/2"` × 2; Subtotal $174.98, Sales tax (8.25%) $12.38, Total $187.36; **Save** active |
| 2 | Tap **Save** | The Invoice screen: "‹ Job", **Pending**, "Invoice I-NNNN" (higher than every number before: the highest + 1 unless the last Invoice was deleted), "Created MM/DD/YYYY · Due on receipt" (today), **Generate link** |
| 3 | Tap "‹ Job" | Estimate part: "No estimate." with no **Add estimate**; Invoice part: "Invoice I-NNNN", "Created" today, $187.36, **Pending**, ›; no **Add invoice** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-16 |
