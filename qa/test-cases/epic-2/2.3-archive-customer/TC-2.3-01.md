# TC-2.3-01: A Customer is archived after a confirmation and leaves the list and search

| Field | Value |
|---|---|
| **ID** | TC-2.3-01 |
| **Title** | A Customer is archived after a confirmation and leaves the list and search |
| **User story** | 2.3 Delete or archive a Customer · task #123, #124 |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`. The Customer `Test Archive One`, phone `(512) 555-0161`, exists and isn't archived. Note the number in **Archived (N)** on **Customers** |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open the card of `Test Archive One`, tap **Edit** | "Edit customer" opens; **Archive customer** is at the end of the form; there is no **Delete customer** |
| 2 | Tap **Archive customer** | A dialog "Archive Test Archive One?" with "They'll be hidden from your customer list and search. You can restore them anytime from Archived customers.", **Archive customer** and **Keep it** |
| 3 | Tap **Keep it** | The dialog closes; the form is still open; nothing is archived |
| 4 | Tap **Archive customer**, then **Archive customer** in the dialog | The Customers list opens with "Test Archive One archived."; the Customer isn't in the list; **Archived (N)** has grown by 1 |
| 5 | Search for `Test Archive` and for `5550161` | No result for either |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
