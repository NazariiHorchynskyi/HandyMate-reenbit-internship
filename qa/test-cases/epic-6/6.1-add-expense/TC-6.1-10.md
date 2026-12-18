# TC-6.1-10: Another Provider can't open Provider A's Job or its expenses

| Field | Value |
|---|---|
| **ID** | TC-6.1-10 |
| **Title** | Another Provider can't open Provider A's Job or its expenses |
| **User story** | #258 · 6.1 Add an expense to a Job |
| **Covers** | AC15 |
| **Priority** | Medium |
| **Pre-conditions** | Job `Replace thermostat` of Provider A has expenses (TC-6.1-02) |
| **Test data** | Provider B account |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | As Provider A open `Replace thermostat`; copy the address from the address bar | The address ends with `/jobs/` and the Job's id |
| 2 | In a private tab sign in as Provider B; paste the address | The Job's not-found screen, "This job no longer exists." (Story 3.4: another Provider's Job is not found); none of Provider A's expenses are shown |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | [ ] (iPhone) · [ ] (Android) · [ ] |
