# TC-2.1-10: Saving over a change made on the other phone asks to reload

| Field | Value |
|---|---|
| **ID** | TC-2.1-10 |
| **Title** | Saving over a change made on the other phone asks to reload |
| **User story** | #108 · 2.1 Create and edit a Customer card · task #117 |
| **Covers** | AC7 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+1@[domain]` on both phones; **Edit** of `José Test` is open on both |
| **Test data** | Phone 1: notes `Ring twice`. Phone 2: notes `Call first` |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | On phone 1, enter its notes, tap **Save** | Phone 1: "Saved." |
| 2 | On phone 2 (don't reload it), enter its notes, tap **Save** | Phone 2: a banner "This was changed on another device. Reload to see the latest." with **Reload**; no "Saved." |
| 3 | On phone 2, tap **Reload** | Phone 2: the notes are `Ring twice` |

On the second run, swap the phones.

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build [ ] · iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome (both phones) |
| **Status** | Not run |
| **Bug ID** | — |
| **Tested by · Date** | QA-2 (iPhone) · QA-2 (Android) · 2026-11-24 |
