# TC-2.3-05: An archived card is read-only and can be restored from the card

| Field | Value |
|---|---|
| **ID** | TC-2.3-05 |
| **Title** | An archived card is read-only and can be restored from the card |
| **User story** | 2.3 Delete or archive a Customer · task #124 |
| **Covers** | AC4, AC5 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`. `Test Archive Two` is archived (TC-2.3-02) |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open **Archived (N)**, open `Test Archive Two` | The card shows all details; a banner "This customer is archived." with **Restore**; no **Edit** in the header |
| 2 | Tap **Restore** | "Test Archive Two restored."; you stay on the card; the banner goes; **Edit** appears |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
