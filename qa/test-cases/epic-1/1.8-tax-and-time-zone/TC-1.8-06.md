# TC-1.8-06: The time zone can be changed to any US time zone

| Field | Value |
|---|---|
| **ID** | TC-1.8-06 |
| **Title** | The time zone can be changed to any US time zone |
| **User story** | #41 · 1.8 Tax settings and time zone · task #42, #44 |
| **Covers** | AC7, AC8 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as an account created with the phone outside the US (for example `qa+ob7@[domain]` from TC-1.5-06), never saved on this screen. On **More › Tax and time zone** |
| **Test data** | Time zone **Pacific Time (PT)** |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Look at the top of the screen and at **Time zone** | The banner "Eastern Time is set by default. Please select the correct Time zone in Settings."; **Time zone** is **Eastern Time (ET)** |
| 2 | Tap **Time zone** | The phone's list opens with US time zones only: Eastern, Central, Mountain, Arizona, Pacific, Alaska, Hawaii, Aleutian, Atlantic (Puerto Rico), Samoa, Chamorro (Guam) |
| 3 | Choose **Pacific Time (PT)**, tap **Save** | "Saved."; the banner is gone |
| 4 | Go back to **More**, open **Tax and time zone** again | **Pacific Time (PT)**; no banner |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
