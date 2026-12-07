# TC-3.1-05: The Address takes the chosen Customer's first Address, also when the Customer is changed

| Field | Value |
|---|---|
| **ID** | TC-3.1-05 |
| **Title** | The Address takes the chosen Customer's first Address, also when the Customer is changed |
| **User story** | #205 · 3.1 Add job & New Job form · task #216 |
| **Covers** | AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. Tap **Add job** |
| **Test data** | **Customer A**: Address `14 Oak St, Austin, TX 78701` · **Customer B**: no Address · **Customer C**: Address `908 Elm Dr, Austin, TX 78704` · typed Address `1 Test Rd` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Choose **Customer A** | Address: `14 Oak St, Austin, TX 78701` |
| 2 | Tap the Customer row, choose **Customer B** | The Address field is empty |
| 3 | Tap the Customer row, choose **Customer C** | Address: `908 Elm Dr, Austin, TX 78704` |
| 4 | Close the form (✕, **Discard**). **Add job**, type `1 Test Rd` in Address, then choose **Customer A** | Address: `14 Oak St, Austin, TX 78701`: the typed Address is replaced |
| 5 | Look at the rest of the form | Nothing else changed |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build not recorded · iPhone 12 Pro, iOS 27.2.1, Safari · Samsung Galaxy A31, Android: not run yet |
| **Status** | Passed on the iPhone (after the fix of BUG-008; was Failed on 2026-12-01); Android not run |
| **Bug ID** | [BUG-008](../../../bugs/epic-3/3.1-add-job-new-job-form/BUG-008.md) |
| **Tested by · Date** | QA-1 (iPhone) · 2026-12-01; rerun 2026-12-02 |

**Rerun:** 2026-12-02, in the retest of BUG-008: Customer A fills `14 Oak St, Austin, TX 78701`; Customer B clears the field; Customer C fills `908 Elm Dr, Austin, TX 78704`; a typed `1 Test Rd` is replaced with Customer A's Address; the rest of the form is unchanged. Passed.
