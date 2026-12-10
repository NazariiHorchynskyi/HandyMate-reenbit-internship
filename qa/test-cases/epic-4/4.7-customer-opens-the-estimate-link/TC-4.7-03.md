# TC-4.7-03: After the Customer answers the page shows the answer with no buttons; a Canceled Estimate shows "This estimate was canceled."; back to Active shows "This link has expired." until Generate link

| Field | Value |
|---|---|
| **ID** | TC-4.7-03 |
| **Title** | After the Customer answers the page shows the answer with no buttons; a Canceled Estimate shows "This estimate was canceled."; back to Active shows "This link has expired." until Generate link |
| **User story** | #250 · 4.7 Customer opens the Estimate link |
| **Covers** | AC4, AC7, AC8, AC9 |
| **Priority** | High |
| **Pre-conditions** | J4: Estimate just approved through its link. J3: just rejected. J6: Job with a Pending Estimate and a link |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open J4's link | "✓ You approved this estimate on MM/DD/YYYY."; no buttons |
| 2 | Open J3's link | "You rejected this estimate on MM/DD/YYYY."; no buttons |
| 3 | Cancel Job J6 (… → Cancel job), open its link | Only "This estimate was canceled." |
| 4 | Move J6 back to Active, open the link | Only "This link has expired." |
| 5 | On J6's Estimate tap **Generate link**, open the link | The Estimate page with **Reject** and **Approve** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |

**Run note:** steps 1–2 were seen right after answering; the links weren't kept.
