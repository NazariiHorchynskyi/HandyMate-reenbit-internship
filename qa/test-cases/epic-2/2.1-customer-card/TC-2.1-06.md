# TC-2.1-06: Notes take up to 1,000 characters, with a counter from 900

| Field | Value |
|---|---|
| **ID** | TC-2.1-06 |
| **Title** | Notes take up to 1,000 characters, with a counter from 900 |
| **User story** | #108 · 2.1 Create and edit a Customer card · task #117 |
| **Covers** | AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **Customers › New customer**, with the name `Test Notes` and the email `qa+customer6@[domain]` entered. Texts of 899, 900, 1,000 and 1,001 characters are ready in the phone's Notes app |
| **Test data** | Notes of 899, 900, 1,000 and 1,001 characters |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Paste the 899-character text into **Notes (only you see these)** | No counter |
| 2 | Replace it with the 900-character text | A counter "900 / 1,000" under the field |
| 3 | Replace it with the 1,001-character text, tap **Save** | The counter shows "1,001 / 1,000" and "This is too long. Please shorten it." under the field; the form stays open |
| 4 | Replace it with the 1,000-character text, tap **Save** | "Saved."; the card shows the notes under "Notes · only you see these" with a lock |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
