# TC-5.10-02: Over 1,000 characters Send shows "This is too long. Please shorten it." and sends nothing

| Field | Value |
|---|---|
| **ID** | TC-5.10-02 |
| **Title** | Over 1,000 characters Send shows "This is too long. Please shorten it." and sends nothing |
| **User story** | #[ ] · 5.10 Customer rejects the Invoice |
| **Covers** | AC1 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Fix bathroom fan`: Invoice Pending; the link is open in a private tab |
| **Test data** | The 1,001-character text (see the README) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Reject**; paste the 1,001-character text into the field | The field shows all the text, with the `X` at the end |
| 2 | Tap **Send** | "This is too long. Please shorten it." under the field; the sheet stays open and nothing is sent |
| 3 | Delete the `X` | The message is gone |
| 4 | Delete all the text; tap ✕ | The sheet closes; the page still shows **Reject** and **Pay** |
| 5 | In the app open the Invoice | Still **Pending** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Blocked: **Reject** on the Customer's Invoice page shows "Coming soon"; Story 5.10 isn't on staging yet |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
