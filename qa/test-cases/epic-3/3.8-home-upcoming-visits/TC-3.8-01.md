# TC-3.8-01: The app opens on Home: Home active in the bar, today's date in the header, the greeting with or without the business name

| Field | Value |
|---|---|
| **ID** | TC-3.8-01 |
| **Title** | The app opens on Home: Home active in the bar, today's date in the header, the greeting with or without the business name |
| **User story** | #[ ] · 3.8 Home: upcoming visits |
| **Covers** | AC1, AC2, AC3, AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`, with Active Jobs and Visits |
| **Test data** | Business name `Oak Street Plumbing and Heating Services of Austin` (long) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Close the tab and open staging again | Home opens first; **Home** is active in the bottom bar |
| 2 | Look at the header | Only today's date as "Wed, Dec 2" (short weekday and date); no bell |
| 3 | Look above the Visits | "Here's what's next" alone, when Company profile has no business name |
| 4 | In **More › Company profile** set the long business name, **Save**, open **Home** | "Here's what's next," with the business name under it, wrapped to at most 2 lines, then "…" |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone; Android not run |
| **Bug ID** |  |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-02 |

**Note:** step 3 seen before the business name was set ("Here's what's next" alone, "Wed, Dec 2" in the header). Step 4 used `Oak Street Plumbing & Heating` (29 characters): the business name takes at most 30 characters, so a longer test name is refused in Company profile; the name showed on one line under "Here's what's next,".
