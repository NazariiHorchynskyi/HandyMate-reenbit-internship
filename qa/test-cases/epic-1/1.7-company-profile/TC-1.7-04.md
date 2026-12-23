# TC-1.7-04: The address is optional, up to 100 characters, in English letters

| Field | Value |
|---|---|
| **ID** | TC-1.7-04 |
| **Title** | The address is optional, up to 100 characters, in English letters |
| **User story** | #34 · 1.7 Edit the Company profile · task #39 |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Company profile**, with a business name and a phone saved |
| **Test data** | 100 characters and 101 characters (type `120 Main St, Austin, TX 78701` and fill up to the length with `a`); Cyrillic `вул. Шевченка 1`; `12 Oak St, Apt #4; gate code: 1234` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the 101-character address, tap **Save** | "This is too long. Please shorten it." under **Address**; no "Saved." |
| 2 | Enter the Cyrillic address, tap **Save** | "Use only English letters, numbers, spaces and these signs: . , ' " & / ( ) ! - # : ;" under **Address**; no "Saved." |
| 3 | Enter the 100-character address, tap **Save** | "Saved."; the preview shows the whole address, wrapped, with no sideways scrolling |
| 4 | Enter `12 Oak St, Apt #4; gate code: 1234`, tap **Save** | "Saved."; the preview shows the address with `#`, `;` and `:` |
| 5 | Clear **Address**, tap **Save** | "Saved."; the preview has no address line |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
