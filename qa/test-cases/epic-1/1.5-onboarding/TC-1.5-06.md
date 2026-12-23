# TC-1.5-06: After onboarding, the tax is 0% and the time zone is the phone's

| Field | Value |
|---|---|
| **ID** | TC-1.5-06 |
| **Title** | After onboarding, the tax is 0% and the time zone is the phone's |
| **User story** | #25 · 1.5 Minimal onboarding: business name and phone · task #26 |
| **Covers** | AC1 |
| **Priority** | Medium |
| **Pre-conditions** | Signed out, on **Sign up**. The time zone is taken from the phone at sign-up, so set it first: iPhone: **Settings › General › Date & Time**, turn off **Set Automatically**, **Time Zone**: Chicago. Android: **Settings › System › Date & time**, turn off the automatic time zone, choose Chicago |
| **Test data** | Account 1 `qa+ob6@[domain]` (phone in Chicago); account 2 `qa+ob7@[domain]` (phone in Kyiv); password `Plumber2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | With the phone in Chicago, sign up as account 1, tap **Skip for now** | **Home** opens; no banner about the time zone |
| 2 | Open **More › Tax and time zone** | The tax rate is 0%; the time zone is **Central Time (CT)**; no banner about the time zone |
| 3 | Sign out. Set the phone's time zone back to automatic (Kyiv). Sign up as account 2, tap **Skip for now** | **Home** opens; a banner without a button above the greeting reads "Eastern Time is set by default. Please select the correct Time zone in Settings." |
| 4 | Open **More › Tax and time zone** | The time zone is **Eastern Time (ET)**; at the top of the screen a banner reads "Eastern Time is set by default. Please select the correct Time zone in Settings." (only US time zones are supported) |
| 5 | Choose **Pacific Time (PT)**, enter the tax rate `0`, tap **Save**, then open **Home** | "Saved."; the banner is gone from both screens |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
