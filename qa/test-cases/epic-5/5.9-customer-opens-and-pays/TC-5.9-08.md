# TC-5.9-08: An open page shows "This invoice was just updated." after the Provider saves; Refresh shows the new version

| Field | Value |
|---|---|
| **ID** | TC-5.9-08 |
| **Title** | An open page shows "This invoice was just updated." after the Provider saves; Refresh shows the new version |
| **User story** | #[ ] · 5.9 Customer opens the Invoice link and pays |
| **Covers** | AC8 |
| **Priority** | High |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix garage opener` with the standard Invoice, saved as **Pending**; **Generate link** tapped and the link copied; the link is open in a private tab |
| **Test data** | + on `Copper pipe 1/2"` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | In the app open the Invoice; tap **Edit**, + on `Copper pipe 1/2"`, **Save** | Total $199.85 |
| 2 | Go back to the private tab and wait up to 1 minute | A banner "This invoice was just updated. Refresh the page to see the latest version." with **Refresh** |
| 3 | Tap **Refresh** | The banner is gone; `Copper pipe 1/2"` "$12.49 × 3", Total $199.85 and **Pay $199.85** |
| 4 | In the app put it back (**Edit**, −, **Save**) | $187.36 |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
