# TC-5.9-09: With no signal the page shows "Couldn't load." and Try again

| Field | Value |
|---|---|
| **ID** | TC-5.9-09 |
| **Title** | With no signal the page shows "Couldn't load." and Try again |
| **User story** | #[ ] · 5.9 Customer opens the Invoice link and pays |
| **Covers** | AC9 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix garage opener` with a Pending Invoice; the link is open in a private tab |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Turn on Airplane mode; reload the page | "Couldn't load.", "Check your signal and try again." and **Try again** (if the browser shows its own offline page instead, write it down) |
| 2 | Turn off Airplane mode; tap **Try again** | The Invoice page with **Reject** and **Pay** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
