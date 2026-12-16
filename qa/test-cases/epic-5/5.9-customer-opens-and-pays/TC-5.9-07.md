# TC-5.9-07: A Pending link stops after 7 days; Generate link makes the same link work again

| Field | Value |
|---|---|
| **ID** | TC-5.9-07 |
| **Title** | A Pending link stops after 7 days; Generate link makes the same link work again |
| **User story** | #[ ] · 5.9 Customer opens the Invoice link and pays |
| **Covers** | AC7 |
| **Priority** | Low |
| **Pre-conditions** | Signed in as the test account Provider A. Job `Seal bathtub`: **Generate link** tapped at least 7 days ago, the Invoice still Pending; the link is saved |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Paste the link into a private tab | Only "This link has expired." |
| 2 | In the app open the Invoice | **Pending**, the same I-NNNN; **Generate link** instead of **Copy link** |
| 3 | Tap **Generate link**; reload the private tab | The Invoice page with **Reject** and **Pay $187.36** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
