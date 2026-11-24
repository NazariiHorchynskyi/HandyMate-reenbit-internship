# TC-1.7-08: Saving over a change made on the other phone asks to reload

| Field | Value |
|---|---|
| **ID** | TC-1.7-08 |
| **Title** | Saving over a change made on the other phone asks to reload |
| **User story** | #34 · 1.7 Edit the Company profile · task #39 |
| **Covers** | AC10 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]` on both phones; **More › Company profile** is open on both |
| **Test data** | Phone 1: business name `Test Plumbing One`. Phone 2: business name `Test Plumbing Two` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On phone 1, enter its business name, tap **Save** | Phone 1: "Saved." |
| 2 | On phone 2 (don't reload it), enter its business name, tap **Save** | Phone 2: a banner "This was changed on another device. Reload to see the latest." with **Reload**; no "Saved." |
| 3 | On phone 2, tap **Reload** | Phone 2: the business name is `Test Plumbing One` |

On the second run, swap the phones.

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-23 |
