# TC-1.1-04: The installed app started without internet shows a plain message

| Field | Value |
|---|---|
| **ID** | TC-1.1-04 |
| **Title** | The installed app started without internet shows a plain message |
| **User story** | 1.1 Project skeleton with the visual system, deployed · task #148 |
| **Covers** | #148: starting offline · open question on the text |
| **Priority** | Medium |
| **Pre-conditions** | HandyMate is installed (TC-1.1-01). Signed in as `qa+1@[domain]` |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Close HandyMate. Turn on airplane mode | — |
| 2 | Open HandyMate from the icon | "The app could not start. Please try again later."; no browser error page, no technical text |
| 3 | Turn off airplane mode, close HandyMate and open it from the icon | **Jobs** opens; you are still signed in |
| 4 | On **Customers**, turn on airplane mode and pull down or open a Customer | The screen's own error message shows; no customer data from before appears as if it were current |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · [iPhone model], iOS [ ], Safari · [Android model], Android [ ], Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
