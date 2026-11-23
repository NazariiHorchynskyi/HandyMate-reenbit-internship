# TC-1.3-15: The user stays signed in after closing and reopening the browser

| Field | Value |
|---|---|
| **ID** | TC-1.3-15 |
| **Title** | The user stays signed in after closing and reopening the browser |
| **User story** | #17 · 1.3 Sign in, sign out and session handling |
| **Covers** | AC4 · test plan row 1.3 |
| **Priority** | High |
| **Pre-conditions** | Signed out, on **Sign in** |
| **Test data** | Email `qa+1@[domain]`; password `Plumber2026` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Enter the test email and password, tap **Sign in** | The **Jobs** tab opens |
| 2 | Close the browser completely: swipe it away in the app switcher | — |
| 3 | Open the browser and the staging URL | The **Jobs** tab opens; no **Sign in** screen |
| 4 | Restart the phone, open the browser and the staging URL | The **Jobs** tab opens; no **Sign in** screen |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [Name] (iPhone) · [Name] (Android) · [YYYY-MM-DD] |
