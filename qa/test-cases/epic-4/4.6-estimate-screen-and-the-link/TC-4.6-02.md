# TC-4.6-02: One link per Estimate: after Edit the same link shows the latest version; an Approved Estimate shows "Approved on" and no buttons; a Rejected one shows the comment and Revise; a Canceled one has no buttons

| Field | Value |
|---|---|
| **ID** | TC-4.6-02 |
| **Title** | One link per Estimate: after Edit the same link shows the latest version; an Approved Estimate shows "Approved on" and no buttons; a Rejected one shows the comment and Revise; a Canceled one has no buttons |
| **User story** | #249 · 4.6 Estimate screen and the link |
| **Covers** | AC6, AC8, AC9, AC10 |
| **Priority** | Medium |
| **Pre-conditions** | J1: Pending with a link (Edit done in TC-4.4-01). J4: Approved. J3: Rejected with the comment `Can you do $150?`. J6: Canceled Job |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On J1 **Copy link** and compare with the link copied before Edit | The same link |
| 2 | Open the Estimate of J4 | No buttons; "Approved on MM/DD/YYYY" row under Total |
| 3 | Open the Estimate of J3 | The Customer's comment on top, for example "… asked: “Can you do $150?”"; **Revise** at the bottom (Story 4.11 is tested later, separately: here write down what you see) |
| 4 | Open the Estimate of J6 | No buttons |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-10 |
