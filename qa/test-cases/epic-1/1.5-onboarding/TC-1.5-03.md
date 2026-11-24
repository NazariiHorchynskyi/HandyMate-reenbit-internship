# TC-1.5-03: The phone must be a 10-digit US number

| Field | Value |
|---|---|
| **ID** | TC-1.5-03 |
| **Title** | The phone must be a 10-digit US number |
| **User story** | #25 · 1.5 Minimal onboarding: business name and phone · task #26, #27 |
| **Covers** | AC2 (phone rules from #26) |
| **Priority** | Medium |
| **Pre-conditions** | Just signed up as `qa+ob3@[domain]`, on "Set up your business". The business name `Test Plumbing` is entered |
| **Test data** | 9 digits `512555014`; area code starting with 0 `(012) 555-0147`; ten ones `1111111111`; letters `abc`; valid with +1 `+1 512 555 0147` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Your phone** | The phone's number keypad opens |
| 2 | Enter `512555014`, tap **Continue** | "Enter 10 digits." under **Your phone**; you stay on the screen |
| 3 | Enter `(012) 555-0147` (10 digits, but the area code starts with 0), tap **Continue** | The phone is refused, and the message says it must be a real US number, not "Enter 10 digits." (BUG-001) |
| 4 | Enter `1111111111` (10 digits, but not a real US number), tap **Continue** | The phone is refused, and the message says it must be a real US number, not "Enter 10 digits." (BUG-001) |
| 5 | Enter `abc`, tap **Continue** | "Enter 10 digits." under **Your phone**; you stay on the screen |
| 6 | Enter `+1 512 555 0147`, tap **Continue** | The **Jobs** tab opens |
| 7 | Open **More › Company profile** | The phone shows as `(512) 555-0147` |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Failed at step 4: `1111111111` is refused with "Enter 10 digits.", which doesn't say what is wrong. Step 3 (also 10 digits, area code 0) expects the same fix. The other steps aren't blocked |
| **Bug ID** | [BUG-001](../../../bugs/epic-1/1.5-onboarding/BUG-001.md) (on GitHub: #190) |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
