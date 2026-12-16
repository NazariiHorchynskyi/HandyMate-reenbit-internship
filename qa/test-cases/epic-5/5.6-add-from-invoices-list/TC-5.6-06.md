# TC-5.6-06: Cancel and "‹ Invoices" close at once with no changes and ask "Discard changes?" with a Job chosen

| Field | Value |
|---|---|
| **ID** | TC-5.6-06 |
| **Title** | Cancel and "‹ Invoices" close at once with no changes and ask "Discard changes?" with a Job chosen |
| **User story** | #438 · 5.6 Add an invoice from the Invoices list |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Jobs of the README |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On the Invoices tab tap **Add invoice**; tap **Cancel** without changing anything | The form closes with no question; the Invoices tab |
| 2 | Tap **Add invoice**; choose `Clean dryer vent`; tap **‹ Invoices** | "Discard changes?" with **Keep editing** and **Discard** |
| 3 | Tap **Keep editing** | The form stays open with `Clean dryer vent` |
| 4 | Tap **Cancel**, then **Discard** | The Invoices tab; no new Invoice |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
