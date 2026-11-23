# TC-1.1-03: The installed app keeps the user signed in and opens Sign in after sign-out

| Field | Value |
|---|---|
| **ID** | TC-1.1-03 |
| **Title** | The installed app keeps the user signed in and opens Sign in after sign-out |
| **User story** | 1.1 Project skeleton with the visual system, deployed · task #148 |
| **Covers** | #148: launch and sign-out |
| **Priority** | Medium |
| **Pre-conditions** | HandyMate is installed (TC-1.1-01). Signed in as `qa+1@[domain]` |
| **Test data** | Email `qa+1@[domain]`; password `Plumber2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Close HandyMate: swipe it away in the app switcher. Open it from the icon | **Jobs** opens; no **Sign in** screen |
| 2 | Go to **More › Account**, tap **Sign out** | **Sign in** opens inside the app |
| 3 | Close HandyMate, open it from the icon | **Sign in** opens; no app data shows, not even for a moment |
| 4 | Sign in with the test email and password | **Jobs** opens inside the app, not in the browser |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · [iPhone model], iOS [ ], Safari · [Android model], Android [ ], Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
