# TC-1.4-08: After a reset, the other phone is signed out

| Field | Value |
|---|---|
| **ID** | TC-1.4-08 |
| **Title** | After a reset, the other phone is signed out |
| **User story** | #22 · 1.4 Reset a forgotten password · task #23 |
| **Covers** | AC3 · D-5 |
| **Priority** | High |
| **Pre-conditions** | Account A is signed in on phone 2, which is on **More**. On phone 1, signed out, a reset email for account A arrived less than 60 minutes ago |
| **Test data** | Email `qa+1@[domain]`; new password `Gardener2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On phone 1, open the link, enter the new password in both fields, tap **Save password** | Phone 1: the **Jobs** tab opens |
| 2 | On phone 2, tap the **Customers** tab | Phone 2: **Sign in** opens |
| 3 | On phone 2, sign in with the email and the new password | Phone 2: the **Jobs** tab opens |

On the second run, swap the phones: phone 1 is the Android phone, phone 2 the iPhone.

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
