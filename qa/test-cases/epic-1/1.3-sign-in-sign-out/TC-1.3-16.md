# TC-1.3-16: Signing out on one phone leaves the other phone signed in

| Field | Value |
|---|---|
| **ID** | TC-1.3-16 |
| **Title** | Signing out on one phone leaves the other phone signed in |
| **User story** | #21 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]` on both phones. Phone 1 is on **More › Account**, phone 2 on **Jobs** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On phone 1, tap **Sign out** | Phone 1: **Sign in** opens |
| 2 | On phone 2, tap the **Customers** tab | Phone 2: the Customers list opens; no **Sign in** screen |
| 3 | On phone 2, reload the page | Phone 2: still signed in; the Customers list shows |

On the second run, swap the phones: phone 1 is the Android phone, phone 2 the iPhone.

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
