# TC-1.7-01: The Company profile is saved and shown in the document preview

| Field | Value |
|---|---|
| **ID** | TC-1.7-01 |
| **Title** | The Company profile is saved and shown in the document preview |
| **User story** | #34 · 1.7 Edit the Company profile · task #39 |
| **Covers** | AC1, AC7 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More** |
| **Test data** | Business name `Test Plumbing`; phone `(512) 555-0147`; address `120 Main St, Austin, TX 78701` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Company profile** | The screen shows **Business name \***, **Phone \***, **+ Add phone**, **Address**, **Company email**, **Logo** with **Upload logo** ("JPG or PNG, up to 1 MB") and "How it looks on your documents"; no license number field; no "(optional)" labels |
| 2 | Enter the business name, phone and address, tap **Save** | A "Saved." message at the bottom, with no button; it goes after about 6 seconds |
| 3 | Look at "How it looks on your documents" | The initials `TP`, `Test Plumbing`, `(512) 555-0147`, the address and the company email |
| 4 | Go back to **More**, open **Company profile** again | The same values as saved |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
