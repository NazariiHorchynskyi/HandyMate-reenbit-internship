# TC-4.13-02: The tab lists Estimates of every status, each as a card, grouped by created date, newest first

| Field | Value |
|---|---|
| **ID** | TC-4.13-02 |
| **Title** | The tab lists Estimates of every status, each as a card, grouped by created date, newest first |
| **User story** | 4.13 Estimates list in Estimates & Invoices |
| **Covers** | AC2, AC3, AC11 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. The Estimates described in the README, made on at least two days |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap More › **Estimates & Invoices** | The **Estimates** tab with cards labelled **Pending**, **Approved**, **Rejected** and **Canceled**; one card per Estimate |
| 2 | Look at the group headings | "Today" first, with the two Estimates made today; then "Yesterday" and older days as weekday and date, for example "Wed, Dec 2" |
| 3 | Look at the order | Inside each group the newest Estimate is on top: `Replace the kitchen sink drain…` above `Seal driveway cracks` |
| 4 | Scroll to the end of the list | **Add estimate** stays pinned at the bottom; the last card can be scrolled above it |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-10 |
