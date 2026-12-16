# TC-5.6-07: The saved Invoice is Pending, on top of the Invoices list and on the Job; the Job gets no Add estimate

| Field | Value |
|---|---|
| **ID** | TC-5.6-07 |
| **Title** | The saved Invoice is Pending, on top of the Invoices list and on the Job; the Job gets no Add estimate |
| **User story** | #438 · 5.6 Add an invoice from the Invoices list |
| **Covers** | AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Jobs of the README; the Invoices tab is open |
| **Test data** | `Clean dryer vent`; `AC repair` × 1 and `Copper pipe 1/2"` × 2 |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add invoice**; choose `Clean dryer vent`; add the standard items | Subtotal $174.98, Sales tax (8.25%) $12.38, Total $187.36; **Save** is active |
| 2 | Tap **Save** | The Invoices list opens; the first card under "Today": `Clean dryer vent`, $187.36, `QA Customer A`, the address, "I-NNNN · MM/DD/YYYY" with today's date and the **Pending** label |
| 3 | Open Jobs › `Clean dryer vent` | The Invoice part: "Invoice I-NNNN", "Created MM/DD/YYYY", $187.36, **Pending** and ›; the Estimate part: "No estimate." and no **Add estimate** |
| 4 | Go back to the Invoices tab; tap **Add invoice**; tap the Job field | Only `Install smoke detectors`; `Clean dryer vent` isn't listed any more |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
