# TC-2.1-05: The On-site contact follows the Name and Phone rules

| Field | Value |
|---|---|
| **ID** | TC-2.1-05 |
| **Title** | The On-site contact follows the Name and Phone rules |
| **User story** | #108 · 2.1 Create and edit a Customer card · task #116, #117 |
| **Covers** | AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **Customers › New customer**, with the name `Test On-site` and the email `qa+customer5@[domain]` entered |
| **Test data** | On-site name `Ana @ Test`, then `Ana Test`; On-site phone `512555014`, then `(512) 555-0199` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In **On-site contact**, enter the name `Ana @ Test` and the phone `512555014`, tap **Save** | "Use only letters, numbers, spaces and these signs: . , ' " & / ( ) ! -" under the On-site **Name**; "Enter a valid US phone number." under the On-site **Phone** |
| 2 | Enter `Ana Test` and `(512) 555-0199`, tap **Save** | "Saved."; the card shows the On-site contact with the phone as a tap-to-call link |
| 3 | Tap **Edit**, clear both On-site fields, tap **Save** | "Saved."; the card has no On-site contact: it is optional |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
