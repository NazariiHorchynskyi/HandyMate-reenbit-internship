# TC-1.3-17: User B can't open a Customer of user A from a link

| Field | Value |
|---|---|
| **ID** | TC-1.3-17 |
| **Title** | User B can't open a Customer of user A from a link |
| **User story** | #77 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC5 · test plan risk R2 |
| **Priority** | High |
| **Pre-conditions** | Phone 1 is signed in as account A, phone 2 as account B |
| **Test data** | Account A `qa+1@[domain]`; account B `qa+5@[domain]`; Customer name `Test Customer A`, email `qa+customer@[domain]` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On phone 1, open **Customers**, tap **New customer**, enter the test name and email, tap **Save** | The Customer card of `Test Customer A` opens |
| 2 | On phone 1, copy the page address and send it to phone 2 (for example, in a message to yourself) | The address ends with `/customers/` and an id |
| 3 | On phone 2, open the address | "This customer no longer exists."; the name, email and phones of `Test Customer A` don't show, not even for a moment |
| 4 | On phone 2, open the **Customers** tab and search for `Test Customer A` | No results |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
