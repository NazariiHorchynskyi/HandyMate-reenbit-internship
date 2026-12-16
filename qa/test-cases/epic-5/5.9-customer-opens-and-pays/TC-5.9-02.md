# TC-5.9-02: S and M badges and the Taxable and Not taxable labels have the right colours

| Field | Value |
|---|---|
| **ID** | TC-5.9-02 |
| **Title** | S and M badges and the Taxable and Not taxable labels have the right colours |
| **User story** | #[ ] · 5.9 Customer opens the Invoice link and pays |
| **Covers** | AC3 |
| **Priority** | Low |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoice of `Replace kitchen faucet`; the link is open in a private tab |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the S badge of `AC repair` | Amber, as in My Items |
| 2 | Look at the M badge of `Copper pipe 1/2"` | Blue, as in My Items |
| 3 | Look at the Taxable label | Green text on a light green fill, no outline |
| 4 | Look at the Not taxable label | Grey text on a light grey fill, no outline |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
