# TC-5.11-05: After a second Reject only the latest comment is shown, on the screen and in Revise

| Field | Value |
|---|---|
| **ID** | TC-5.11-05 |
| **Title** | After a second Reject only the latest comment is shown, on the screen and in Revise |
| **User story** | #[ ] · 5.11 Revise a Rejected Invoice |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Invoice of `Fix bathroom fan` is Pending again (TC-5.11-04); the link is open in a private tab |
| **Test data** | Comment `Please split the pipe work` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the private tab tap **Reject**; type the comment; tap **Send** | "You rejected this invoice on MM/DD/YYYY." |
| 2 | In the app open the Invoice | **Rejected**; only "QA asked: “Please split the pipe work”"; `Can you do $170?` isn't shown |
| 3 | Tap **Revise** | Only the latest comment is pinned on top |
| 4 | Tap **Save** with no changes | **Pending**, the same I-NNNN; "The link works until MM/DD/YYYY." with today + 7 days |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: needs a Rejected Invoice; Stories 5.10 and 5.11 aren't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
