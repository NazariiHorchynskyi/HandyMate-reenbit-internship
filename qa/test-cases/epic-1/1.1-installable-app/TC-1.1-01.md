# TC-1.1-01: The app installs to the home screen and opens full screen

| Field | Value |
|---|---|
| **ID** | TC-1.1-01 |
| **Title** | The app installs to the home screen and opens full screen |
| **User story** | 1.1 Project skeleton with the visual system, deployed · task #148 |
| **Covers** | #148: installable app |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+1@[domain]` in the phone's browser, on **Jobs**. HandyMate isn't on the home screen yet |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | iPhone: in Safari, tap **Share**, then **Add to Home Screen**. Android: in Chrome, tap **⋮**, then **Install app** (or **Add to Home screen**) | The name offered is **HandyMate** |
| 2 | Confirm the install, go to the home screen | A **HandyMate** icon with a white "H" on blue |
| 3 | Tap the icon | A light grey start screen, no white or black flash; then **Jobs** opens full screen, with no browser address bar or browser buttons |
| 4 | Open the **Customers** tab, then **More** | Each screen opens inside the app, never in the browser |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · [iPhone model], iOS [ ], Safari · [Android model], Android [ ], Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
