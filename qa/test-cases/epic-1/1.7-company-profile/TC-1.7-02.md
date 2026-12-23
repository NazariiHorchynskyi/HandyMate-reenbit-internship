# TC-1.7-02: The business name is required, at most 30 characters, in Latin letters

| Field | Value |
|---|---|
| **ID** | TC-1.7-02 |
| **Title** | The business name is required, at most 30 characters, in Latin letters |
| **User story** | #34 · 1.7 Edit the Company profile · task #39 |
| **Covers** | AC2 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]`, on **More › Company profile**, with a phone saved |
| **Test data** | Empty; 31 characters `Northside Heating & Cooling Co.`; 30 characters `Northside Heating & Cooling Co`; wrong characters `Плитка #1 🙂`; signs only `-`; `Joe's Plumbing` typed on the phone's keyboard |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Clear **Business name**, tap **Save** | "Add your business name." under the field; no "Saved." |
| 2 | Type the 31-character name, then tap **Save** | As soon as the 31st character is typed, "This is too long. Please shorten it." shows under the field; **Save** gives no "Saved." |
| 3 | Enter the 30-character name, tap **Save** | "Saved."; the preview shows the whole name, wrapped, with no sideways scrolling |
| 4 | Enter `Плитка #1 🙂`, tap **Save** | "Use only English letters, numbers, spaces and these signs: . , ' " & / ( ) ! -" under the field; no "Saved." |
| 5 | Enter `-`, tap **Save** | "Add at least one letter or number." under the field; no "Saved." |
| 6 | Enter `Joe's Plumbing`, tap **Save** | "Saved."; the preview shows `Joe's Plumbing` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
