# TC-2.4-02: A new item is saved and shown in the list in A–Z order

| Field | Value |
|---|---|
| **ID** | TC-2.4-02 |
| **Title** | A new item is saved and shown in the list in A–Z order |
| **User story** | 2.4 My Items: manage catalog items · task #163 |
| **Covers** | AC2, AC4, AC5 |
| **Priority** | High |
| **Pre-conditions** | Signed in as `qa+mi1@[domain]` with no items (after TC-2.4-01). On **My Items** |
| **Test data** | `Copper pipe 1/2"`, Unit price `12.49`, Material, Not taxable · `AC repair`, Unit price `150`, Service, Taxable |

**Steps**

| # | Step | Expected result |
|---|---|---|
| 1 | Tap **Add new item** | The form "Add new item" opens. Four fields, all empty, nothing selected, in this order: Item name, Unit price (with "$"), Type (Service / Material), Tax status (Taxable / Not taxable). Grey hints: "The name of your service or material." under Item name, "The price your customer pays." under Unit price |
| 2 | Tap **Unit price** | The number keypad opens, with digits and a decimal point |
| 3 | Enter `Copper pipe 1/2"`, `12.49`, pick **Material** and **Not taxable**, tap **Save** | The form closes; My Items is shown; no "Saved" or other message |
| 4 | Look at the row | From left to right: a round badge **M**, `Copper pipe 1/2"`, **$12.49**, **Not taxable**, the ⋮ button |
| 5 | Tap **Add new item**, enter `AC repair`, `150`, pick **Service** and **Taxable**, tap **Save** | When leaving Unit price, `150` becomes `150.00`; the form closes; no message |
| 6 | Look at the list | `AC repair` (badge **S**, **$150.00**, **Taxable**) is first, `Copper pipe 1/2"` second (A–Z) |

**Test run**

| Field | Value |
|---|---|
| **Environment** | Staging · build `1.0.0` on 2026-11-26 (from `/api/status`, last migration 2026-11-25) · iPhone 12 Pro, iOS 27.0.1, Safari, region Ukraine · Samsung Galaxy A31, Android 12, Chrome, Incognito tab |
| **Status** | Passed (after the fix of BUG-006; was Failed on 2026-11-26) |
| **Bug ID** | [BUG-006](../../../bugs/epic-2/2.4-my-items/BUG-006.md) |
| **Tested by · Date** | QA-1 (iPhone) · QA-1 (Android) · 2026-11-26; rerun 2026-11-29 (iPhone) and 2026-12-01 (Android) |

**Rerun:** iPhone 12 Pro (iOS 27.0.1, Safari, region Ukraine), 2026-11-29, in the retest of BUG-006: `12,49` shows as `12.49` and saves as $12.49. Samsung Galaxy A31 (Android 12, Chrome), 2026-12-01, steps 2–4 with `Copper pipe 3/4"`, `12.49`, Material, Not taxable: the keypad has a decimal point, the form closes with no message, the row shows **M**, the name, **$12.49**, **Not taxable** and ⋮, in A–Z order. Passed.
