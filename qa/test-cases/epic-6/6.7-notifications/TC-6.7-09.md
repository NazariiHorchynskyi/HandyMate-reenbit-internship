# TC-6.7-09: If built: a red dot on the Invoices tab after a status change; it goes away when the tab is opened

| Field | Value |
|---|---|
| **ID** | TC-6.7-09 |
| **Title** | If built: a red dot on the Invoices tab after a status change; it goes away when the tab is opened |
| **User story** | #[ ] · 6.7 Notifications in the app |
| **Covers** | AC12 |
| **Priority** | Low |
| **Pre-conditions** | Job `Hang shelves` of Provider A: the standard Invoice, its link open in a private tab. Estimates & Invoices was opened on both tabs before |
| **Test data** | Comment `Can you do $170?` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab reject the Invoice with the comment | The Customer's page says the Invoice was rejected |
| 2 | In the app open More | No dot on **More** at the bottom and none in the More menu |
| 3 | Open **Estimates & Invoices** | The Estimates tab is open; a red dot on the **Invoices** tab only |
| 4 | Tap **Invoices**; then tap **Estimates** and **Invoices** again | The dot is gone and doesn't come back |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
