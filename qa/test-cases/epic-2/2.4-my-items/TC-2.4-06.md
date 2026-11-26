# TC-2.4-06: Items are sorted A–Z ignoring case; names starting with a symbol or a digit come after Z

| Field | Value |
|---|---|
| **ID** | TC-2.4-06 |
| **Title** | Items are sorted A–Z ignoring case; names starting with a symbol or a digit come after Z |
| **User story** | 2.4 My Items: manage catalog items · task #154, #160 |
| **Covers** | AC2 |
| **Priority** | Medium |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]` with the items from TC-2.4-02 and TC-2.4-04: `AAAAAAAAA1…J0`, `AC repair` ×2, `Cooper pipe 1/2"`, `Drain cleaning.` On **My Items** |
| **Test data** | `faucet repair` (lower case), $100, Service, Taxable · `#2 filter`, $52, Service, Taxable · `3/4" pipe`, $37.57, Material, Not taxable |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Add the three items from the test data with **Add new item** | Each one is saved |
| 2 | Reload the page and open **My Items**; scroll through the list | The order is: `AAAAAAAAA1…J0`, `AC repair`, `AC repair`, `Cooper pipe 1/2"`, `Drain cleaning.`, `faucet repair`, `#2 filter`, `3/4" pipe`. The lower-case `faucet repair` is between D and the symbols, not at the end; the name starting with a symbol and then the one starting with a digit come after Z |
| 3 | On the other phone, reload the page and open **My Items** | The same items in the same order |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 · Samsung Galaxy A31, Android 12, Chrome, Incognito tab · iPhone 12 Pro, iOS 27.0.1, Safari |
| **Status** | Passed |
| **Bug ID** | — |
| **Tested by · Date** | QA-1 (Android) · QA-1 (iPhone) · 2026-11-26 |
