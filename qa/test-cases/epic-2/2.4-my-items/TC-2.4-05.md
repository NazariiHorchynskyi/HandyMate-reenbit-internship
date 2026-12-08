# TC-2.4-05: Unit price adds the thousands separator, keeps 2 decimals, takes $0.00 to $999,999.99

| Field | Value |
|---|---|
| **ID** | TC-2.4-05 |
| **Title** | Unit price adds the thousands separator, keeps 2 decimals, takes $0.00 to $999,999.99 |
| **User story** | 2.4 My Items: manage catalog items · task #157 (money input field), #163 |
| **Covers** | AC4 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]`. On **My Items**, the form **Add new item** open |
| **Test data** | `1234.5` · `7` · `999999.99` · `1000000` · `Free estimate`, `0`, Service, Not taxable · `Water heater`, `1234.5`, Material, Taxable |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Unit price** and type `1234.5` slowly | `1,234` after the 4th digit, then `1,234.5`: the thousands separator is added while typing |
| 2 | Tap **Item name** (leave Unit price) | Unit price shows `1,234.50` |
| 3 | Tap at the end of Unit price and type `7` | Nothing changes: a third decimal is ignored, with no error |
| 4 | Clear Unit price; type `999999`, then `.`, `9`, `9` | `999,999`, then `999,999.`, then `999,999.99` |
| 5 | Clear Unit price; type `1000000` | `100,000`: the 7th digit is ignored, because the value would be over 999,999.99; no error |
| 6 | Clear Unit price; type `0`; enter `Free estimate`, pick **Service** and **Not taxable**; tap **Save** | Saved; the list shows `Free estimate`, **$0.00** |
| 7 | **Add new item**: `Water heater`, `1234.5`, **Material**, **Taxable**; tap **Save** | Saved; the list shows `Water heater`, **$1,234.50** |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 · Samsung Galaxy A31, Android 12, Chrome, Incognito tab · iPhone 12 Pro, iOS 27.0.1, Safari, region Ukraine |
| **Status** | Passed (after the fix of BUG-006; was Failed on the iPhone on 2026-11-26) |
| **Bug ID** | [BUG-006](../../../bugs/epic-2/2.4-my-items/BUG-006.md) |
| **Tested by · Date** | QA-1 (Android) · 2026-11-26; rerun on the iPhone 2026-11-29 (step 7, in the retest of BUG-006) and 2026-12-01 (steps 1–6) |

**Rerun:** iPhone 12 Pro, Safari, region Ukraine, with `,` typed for the decimal point. 2026-12-01 (iOS 27.2.1), steps 1–6: `1234,5` shows `1,234` then `1,234.5`; leaving the field gives `1,234.50`; a third decimal `7` is ignored with no error; `999999`, `,`, `9`, `9` gives `999,999.99`; `1000000` stops at `100,000` with no error; `0` saves as `Free estimate iPhone`, **$0.00**. Step 7 was covered on 2026-11-29 in the retest of BUG-006 (`1234,5` saves as $1,234.50). Passed.
