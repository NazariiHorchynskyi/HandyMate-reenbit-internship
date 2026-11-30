# TC-2.1-02: Name and Email are required and checked

| Field | Value |
|---|---|
| **ID** | TC-2.1-02 |
| **Title** | Name and Email are required and checked |
| **User story** | #108 · 2.1 Create and edit a Customer card · task #116, #117 |
| **Covers** | AC2, AC3 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **Customers › New customer** |
| **Test data** | Invalid email `qa+customer2@`; name with a wrong sign `Test @ Customer`; a 101-character name and a 100-character name (fill `Test Customer ` up to the length with `a`); valid email `qa+customer2@[domain]` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Leave everything empty, tap **Save** | "Add a customer name." under **Name** and "Enter an email like name@example.com." under **Email**; the focus goes to **Name**; the form stays open |
| 2 | Enter the valid email and the name with `@`, tap **Save** | "Use only letters, numbers, spaces and these signs: . , ' " & / ( ) ! -" under **Name** |
| 3 | Enter the 101-character name | "This is too long. Please shorten it." under **Name** |
| 4 | Enter the 100-character name and the invalid email, tap **Save** | The name error goes; "Enter an email like name@example.com." under **Email** |
| 5 | Enter the valid email, tap **Save** | "Saved."; the card opens with the whole name |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
