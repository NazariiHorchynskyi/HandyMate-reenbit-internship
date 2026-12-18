# TC-6.6-05: The link opens the Job, after the sign-in screen when signed out; it holds no sign-in token

| Field | Value |
|---|---|
| **ID** | TC-6.6-05 |
| **Title** | The link opens the Job, after the sign-in screen when signed out; it holds no sign-in token |
| **User story** | #[ ] · 6.6 Emails to the Provider |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | The email of TC-6.6-01 (`Service furnace`); Provider A is signed in on the phone |
| **Test data** | — |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Long-press **Open the job in HandyMate** and look at the address | It ends with `/jobs/` and the Job's id; no token or other parameters |
| 2 | Tap the link | The Job screen of `Service furnace` opens |
| 3 | In the app tap **More** › **Account** › **Sign out**; tap the link in the email again | The sign-in screen opens |
| 4 | Sign in as Provider A | The Job screen of `Service furnace` opens, not Home |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
