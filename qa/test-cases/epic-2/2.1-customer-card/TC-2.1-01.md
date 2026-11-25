# TC-2.1-01: A new Customer with all details is saved and shown on the card

| Field | Value |
|---|---|
| **ID** | TC-2.1-01 |
| **Title** | A new Customer with all details is saved and shown on the card |
| **User story** | #108 · 2.1 Create and edit a Customer card · task #116, #117, #118 |
| **Covers** | AC1, AC2, AC6 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]` |
| **Test data** | Name `José Test`; email `qa+customer1@[domain]`; phone `(512) 555-0147`; address `120 Main St #4, Austin, TX 78701`, label **Rental**; On-site contact `Ana Test`, `(512) 555-0199`; notes `Gate code 1234` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the tab bar | A **Customers** tab |
| 2 | Open **Customers**, tap **New customer** | "New customer" opens from the bottom: **Name \*** and **Email \***; **Phone**; an address with the labels Home, Rental, Work, Other (Home selected); **On-site contact** ("Whoever meets you there.") with **Name** and **Phone**; **Notes (only you see these)**; **Cancel** and **Save**; no import from contacts |
| 3 | Tap **Phone** | The phone keypad opens |
| 4 | Enter all the test data, choose **Rental**, tap **Save** | "Saved."; the Customer card opens with the title `José Test` and **Edit** in the header |
| 5 | Look at the card | The phone, the address with **Rental**, the email, the On-site contact and "Notes · only you see these" with the notes; no list of Documents |
| 6 | Tap the phone number | The phone offers to call `(512) 555-0147` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
