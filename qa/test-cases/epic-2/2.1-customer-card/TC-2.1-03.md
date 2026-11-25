# TC-2.1-03: Up to 3 phones of 10 digits; a pasted +1 is removed

| Field | Value |
|---|---|
| **ID** | TC-2.1-03 |
| **Title** | Up to 3 phones of 10 digits; a pasted +1 is removed |
| **User story** | #108 · 2.1 Create and edit a Customer card · task #116, #117 |
| **Covers** | AC2, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **Customers › New customer**, with the name `Test Phones` and the email `qa+customer3@[domain]` entered |
| **Test data** | 9 digits `512555014`; `+1 512 555 0147` (copied from the Notes app); `(512) 555-0148`; `(512) 555-0149` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter `512555014` in **Phone**, tap **Save** | "Enter a valid US phone number." under **Phone**; the form stays open |
| 2 | Paste `+1 512 555 0147` into **Phone** | The field shows `(512) 555-0147`, without +1 |
| 3 | Tap **+ Add phone** twice, enter the other two phones | Three phone fields; **+ Add phone** is gone, so no fourth can be added |
| 4 | Tap **Remove** on the third phone | Two phones; **+ Add phone** is back |
| 5 | Tap **+ Add phone**, leave the new field empty, tap **Save** | "Saved."; the card shows two phones; the empty field is left out |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
