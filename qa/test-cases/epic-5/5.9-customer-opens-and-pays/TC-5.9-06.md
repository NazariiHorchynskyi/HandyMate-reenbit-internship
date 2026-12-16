# TC-5.9-06: Canceled Job: "This invoice was canceled."; back to Active: expired until Generate link, then the same link works

| Field | Value |
|---|---|
| **ID** | TC-5.9-06 |
| **Title** | Canceled Job: "This invoice was canceled."; back to Active: expired until Generate link, then the same link works |
| **User story** | #[ ] · 5.9 Customer opens the Invoice link and pays |
| **Covers** | AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Install TV mount` with the standard Invoice, saved as **Pending**; **Generate link** tapped and the link copied; the link is open in a private tab |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the app open the Job; tap **…** › **Cancel job** and confirm | The Job is **Canceled**; the Invoice is **Canceled** |
| 2 | In the private tab reload the page | Only "This invoice was canceled." |
| 3 | In the app tap **…** › **Move to Active** | The Job is **Active**; the Invoice is **Pending**, with the same I-NNNN and **Generate link** |
| 4 | Reload the private tab | Only "This link has expired." |
| 5 | In the app open the Invoice; tap **Generate link** | **Copy link** with "The link works until MM/DD/YYYY." (today + 7 days) |
| 6 | Reload the private tab (the same link) | The Invoice page with the same I-NNNN, **Reject** and **Pay $187.36** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
