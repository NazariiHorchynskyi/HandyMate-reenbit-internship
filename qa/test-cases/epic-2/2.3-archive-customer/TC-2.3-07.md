# TC-2.3-07: The duplicate phone warning also finds an archived Customer

| Field | Value |
|---|---|
| **ID** | TC-2.3-07 |
| **Title** | The duplicate phone warning also finds an archived Customer |
| **User story** | 2.3 Delete or archive a Customer · task #124 |
| **Covers** | AC4 · 2.1 AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`. `Test Archive One`, phone `(512) 555-0161`, is archived |
| **Test data** | New Customer `Test Same Phone`, email `qa+arch7@[domain]`, phone `(512) 555-0161` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open **Customers › New customer**, enter the test data, tap **Save** | "Test Archive One already has this phone number." with **Open existing customer** and **Save anyway** |
| 2 | Tap **Open existing customer** | The card of `Test Archive One` opens with "This customer is archived." and **Restore** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
