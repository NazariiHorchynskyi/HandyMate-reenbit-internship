# TC-5.5-02: The tab lists the Invoices of every status, each as a card, grouped by created date, newest first

| Field | Value |
|---|---|
| **ID** | TC-5.5-02 |
| **Title** | The tab lists the Invoices of every status, each as a card, grouped by created date, newest first |
| **User story** | 5.5 Invoices list in Estimates & Invoices |
| **Covers** | AC1, AC2, AC5, AC8 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoices described in the README; N counted |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap More › **Estimates & Invoices**, then the **Invoices** tab | The **Invoices** tab is selected; the "Search invoices" field with a magnifier and the hint "Customer or job"; under it "N invoices"; no total in dollars |
| 2 | Look at the list | Every Invoice of the account, each as its own card: **Pending**, **Paid** and **Canceled** (and **Rejected**, if made); a deleted Invoice is not there |
| 3 | Look at the group headings | The cards are under the day they were made, newest day first: "Today" (the `QA Lakeside Rentals` card made on the day of the run), then "Yesterday", then the weekday and date of older days, for example "Tue, Dec 15"; inside a day, the higher number first |
| 4 | Scroll to the end of the list | **Add invoice** stays pinned at the bottom |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-17 |
