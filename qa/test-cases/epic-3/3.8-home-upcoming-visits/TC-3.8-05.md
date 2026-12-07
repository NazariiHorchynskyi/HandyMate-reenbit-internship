# TC-3.8-05: Fitting: only full cards that fit, at least one; recounted on rotation; no Add job, calendar or profit on Home

| Field | Value |
|---|---|
| **ID** | TC-3.8-05 |
| **Title** | Fitting: only full cards that fit, at least one; recounted on rotation; no Add job, calendar or profit on Home |
| **User story** | #[ ] · 3.8 Home: upcoming visits |
| **Covers** | AC9, AC20, AC22 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. More Visits in the next 3 days than fit on the screen |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open **Home** | Only full cards; none cut off at the bottom; "N of M" with N less than M |
| 2 | Turn the phone to landscape | The cards are counted again; at least one card is shown |
| 3 | Turn it back; look over the whole Home | No button that creates a job (only Add job in the bar); no calendar; no weekly or monthly profit |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** instead of landscape, Safari page zoom was set to 75%: "2 of 8" became "3 of 8", no card cut off.
