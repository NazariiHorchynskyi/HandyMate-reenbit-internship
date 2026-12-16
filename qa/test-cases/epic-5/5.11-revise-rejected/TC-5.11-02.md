# TC-5.11-02: Cancel keeps the Invoice Rejected

| Field | Value |
|---|---|
| **ID** | TC-5.11-02 |
| **Title** | Cancel keeps the Invoice Rejected |
| **User story** | #[ ] · 5.11 Revise a Rejected Invoice |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Revise form of `Fix bathroom fan` is open |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap − on `Copper pipe 1/2"`; tap **Cancel** | "Discard changes?" with **Keep editing** and **Discard** |
| 2 | Tap **Discard** | The Invoice screen: **Rejected**, the comment on top, $187.36 and **Revise** |
| 3 | Open the link in a private tab | "You rejected this invoice on MM/DD/YYYY."; no buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: needs a Rejected Invoice; Stories 5.10 and 5.11 aren't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
