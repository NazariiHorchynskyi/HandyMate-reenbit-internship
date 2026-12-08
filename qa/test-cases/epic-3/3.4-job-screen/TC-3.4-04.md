# TC-3.4-04: With no phone and no Job address, those lines aren't shown

| Field | Value |
|---|---|
| **ID** | TC-3.4-04 |
| **Title** | With no phone and no Job address, those lines aren't shown |
| **User story** | 3.4 The Job screen · task #232 |
| **Covers** | AC4 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+j1@[domain]`. On **Home** |
| **Test data** | Customer `QA Customer B` (no phone, no Address); Address left empty; description `Mow the lawn`; one Visit tomorrow, 8:00 AM–9:00 AM, `First cut` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Create the Job with the test data from **Add job**, tap **Save** | The Job screen opens |
| 2 | Look at **Customer** | `QA Customer B` in bold and `qa+custb@[domain]` only; no phone line, no address line, no empty gap or "—" in their place |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-12-02 |
