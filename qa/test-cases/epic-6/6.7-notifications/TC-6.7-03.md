# TC-6.7-03: Notifications lists the new ones, newest first, with the sentence and amount, the Job title, the comment start and the time

| Field | Value |
|---|---|
| **ID** | TC-6.7-03 |
| **Title** | Notifications lists the new ones, newest first, with the sentence and amount, the Job title, the comment start and the time |
| **User story** | #[ ] · 6.7 Notifications in the app |
| **Covers** | AC3, AC4 |
| **Priority** | High |
| **Pre-conditions** | The approved `Tune up AC` of TC-6.7-02 is unread. The links of `Fix dryer vent`, `Seal window` and `Replace outlet` are open in private tabs |
| **Test data** | The long comment; comment `Can you do $170?` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Reject the `Fix dryer vent` Estimate with the long comment; reject the `Seal window` Invoice with `Can you do $170?`; pay the `Replace outlet` Invoice (**Pay $187.36**, **Pay**) | Each Customer's page shows its answer |
| 2 | In the app open Jobs and tap the bell | Notifications with "‹ Jobs"; 4 cards, newest first: paid, rejected invoice, rejected estimate, approved estimate |
| 3 | Look at the approved card | "QA Customer A approved estimate E-NNNN · $187.36"; under it "Tune up AC"; the time "Today, h:mm AM" (or PM) in the Provider's time zone (the one in Tax & Time zone) |
| 4 | Look at the rejected estimate card | The sentence with the amount; `Fix dryer vent`; the start of the long comment in straight quotes ("Can you do $150? Also…), on one line, cut with "…" |
| 5 | Look at the rejected invoice card | The sentence with the amount; `Seal window`; the whole comment in straight quotes, "Can you do $170?", with no "…" |
| 6 | Look at the paid card | "QA Customer A paid invoice I-NNNN · $187.36"; `Replace outlet`; no comment line |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
