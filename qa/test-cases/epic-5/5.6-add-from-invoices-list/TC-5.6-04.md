# TC-5.6-04: Search in Choose job finds by title, Customer or address; no match shows the message

| Field | Value |
|---|---|
| **ID** | TC-5.6-04 |
| **Title** | Search in Choose job finds by title, Customer or address; no match shows the message |
| **User story** | #438 · 5.6 Add an invoice from the Invoices list |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as the test account Provider A. The Jobs of the README; **Choose job** is open from **Add invoice** |
| **Test data** | Searches `dryer`, `customer b`, `OAK st`, `fence` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Type `dryer` | Only `Clean dryer vent` |
| 2 | Clear the field; type `customer b` | Only `Install smoke detectors` |
| 3 | Clear the field; type `OAK st` | Only `Clean dryer vent`; case doesn't matter |
| 4 | Clear the field; type `fence` | "No jobs found for 'fence'." and "Jobs that already have an estimate or an invoice aren't shown." |
| 5 | Clear the field | Both cards again |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-15 |
