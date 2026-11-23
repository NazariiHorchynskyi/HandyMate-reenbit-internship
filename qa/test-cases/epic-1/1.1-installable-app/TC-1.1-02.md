# TC-1.1-02: In the installed app nothing is hidden under the status bar or the home indicator

| Field | Value |
|---|---|
| **ID** | TC-1.1-02 |
| **Title** | In the installed app nothing is hidden under the status bar or the home indicator |
| **User story** | 1.1 Project skeleton with the visual system, deployed · task #148 |
| **Covers** | #148: safe areas, status bar colour |
| **Priority** | High |
| **Pre-conditions** | HandyMate is installed (TC-1.1-01). Signed in as `qa+1@[domain]` |
| **Test data** | — (no input) |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Open HandyMate from the icon, on **Jobs** | The status bar (time, battery) is white with dark icons; the screen title is fully below it |
| 2 | Look at the bottom tab bar | All tabs and their labels are above the home indicator (the line at the bottom of the iPhone) or the Android navigation buttons; each tab can be tapped |
| 3 | Open **More › Company profile**, change a field | The bar with **Save** at the bottom is above the home indicator and can be tapped |
| 4 | Sign out, look at **Sign in** | The bar with **Sign in** at the bottom is above the home indicator |
| 5 | iPhone only: turn the phone to landscape on **Sign in** | Nothing is under the notch or the camera on the sides; no sideways scrolling |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · [iPhone model], iOS [ ], Safari · [Android model], Android [ ], Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
