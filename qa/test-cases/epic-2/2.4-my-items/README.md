# Test cases: Story 2.4 My Items: manage catalog items

Made from [the test case template](../../../templates/test-case-simple.md). One file per case.

- Each case links the task that built the behaviour: #152 the catalog item model and endpoints, #154 search and sort, #157 the money input field, #160 the My Items screen, #163 the Add new item and Edit item form, #166 delete an item, #193 "Discard changes?".
- AC numbers follow the order of the criteria in `epics.md`: AC1 the empty list, AC2 the list and its rows, AC3 search, AC4 the Add new item form, AC5 Save, AC6 tap a row, AC7 the ⋮ menu, AC8 the Edit item form, AC9 the Delete confirm, AC10 documents keep the old line, AC11 "Discard changes?", AC12 one catalog per Provider, AC13 "Couldn't save" and "changed on another device", AC14 another Provider's item.
- **Test accounts:** `qa+mi1@[domain]`, a new account with no items, for TC-2.4-01. Password `Plumber2026`.
- **Test data** (test plan §4.3: a taxable service, a non-taxable material, a price with cents): `AC repair`, Service, Taxable, $150.00; `Copper pipe 1/2"`, Material, Not taxable, $12.49.
- **Not tested here:** AC14 (another Provider's item returns not-found) is an API check. AC10 (documents keep the old line, a deleted item leaves the Item picker) was waiting for Epic 4 and is checked in TC-2.4-14 (2026-12-14).

| ID | Title | Covers | Priority |
|---|---|---|---|
| [TC-2.4-01](TC-2.4-01.md) | An empty My Items shows "No items yet" and Add new item | AC1 | Medium |
| [TC-2.4-02](TC-2.4-02.md) | A new item is saved and shown in the list in A–Z order | AC2, AC4, AC5 | High |
| [TC-2.4-03](TC-2.4-03.md) | Save on an empty form shows an error under each field and saves nothing | AC4, AC5, AC11 | High |
| [TC-2.4-04](TC-2.4-04.md) | Item name takes up to 100 characters on one line, is trimmed, and doesn't have to be unique | AC4 | High |
| [TC-2.4-05](TC-2.4-05.md) | Unit price adds the thousands separator, keeps 2 decimals, takes $0.00 to $999,999.99 | AC4 | High |
| [TC-2.4-06](TC-2.4-06.md) | Items are sorted A–Z ignoring case; names starting with a symbol or a digit come after Z | AC2 | Medium |
| [TC-2.4-07](TC-2.4-07.md) | Search filters by part of the name as you type, ignoring case and word order | AC3 | High |
| [TC-2.4-08](TC-2.4-08.md) | An item is edited from its row; the Edit form is pre-filled and shows the hint and Delete item | AC5, AC6, AC8 | High |
| [TC-2.4-09](TC-2.4-09.md) | The ⋮ menu shows the item name, Edit and Delete item, and closes without changes | AC7 | Medium |
| [TC-2.4-10](TC-2.4-10.md) | An item is deleted from the ⋮ menu or the Edit form after a confirmation | AC9, AC10 | High |
| [TC-2.4-11](TC-2.4-11.md) | "Discard changes?" asks before changes are lost; Keep editing keeps them | AC11 | Medium |
| [TC-2.4-12](TC-2.4-12.md) | Without a connection, Save keeps what was typed, and Try again saves it | AC13 | High |
| [TC-2.4-13](TC-2.4-13.md) | Saving over a change made on the other phone asks to reload | AC13 | Medium |
| [TC-2.4-14](TC-2.4-14.md) | A document keeps its Line item after the item is edited or deleted in My Items; a deleted item leaves the Item picker | AC10 | High |

## Test run notes

- **Error texts from the app, not from the AC.** AC4 and AC5 ask for "an error in words under each invalid field" but don't give the texts; the app shows "Add an item name.", "This is too long. Please shorten it.", "Keep the item name on one line.", "Enter a price.", "Enter a price from $0.00 to $999,999.99.", "Choose Service or Material.", "Choose Taxable or Not taxable.". The cases check these texts.
- **Agreed design instead of the AC text.** The empty state has the title "No items yet" and the text "Add your first item.", where the AC has one sentence "No items yet. Add your first item.", the same as the Customers list (see the 2.2 test run notes). Not a bug.
- **TC-2.4-01:** On iPhone the banner "Confirm your email to send documents." showed on More and My Items: the email wasn't confirmed yet. It was confirmed before the Android run, and the banner was gone. Not a bug.
- **TC-2.4-02:** Failed on iPhone with region Ukraine: the keypad has only `,`, which the field ignores, so `12.49` can't be entered ([BUG-006](../../../bugs/epic-2/2.4-my-items/BUG-006.md)). The first item was saved as `Cooper pipe 1/2"` (a typo, kept for TC-2.4-08 Edit), $12.00. Everything else passed on iPhone: the form, the hints, no message after Save, the row, `150` → $150.00, A–Z order. With region United States `12.45` was entered (not saved). On Android `12.49` was entered from the Samsung keypad (not saved; the list wasn't re-checked there). **Rerun after the fix (PR #295):** Passed on iPhone (2026-11-29, `12,49` saves as $12.49) and on Android (2026-12-01, `12.49` saved and the row checked).
- **TC-2.4-04:** Steps 1–2, 5–6 and 9 run on iPhone only (the items are in the account); steps 3–4 and 7–8 on both phones. On iPhone two spaces typed in a row become ". " (the keyboard's "." Shortcut, not the app), so the item was saved as `Drain cleaning.`; kept for TC-2.4-08. With a 100-character name, the field stopped at 100, so the error couldn't be seen from the form. **Changed on 2026-12-22** ([#709](https://github.com/Reenbit/camp-2026-mmartsinko/issues/709)): the name is no longer cut and Save shows "This is too long. Please shorten it."; steps 1–2 need a new run.
- **TC-2.4-05:** All steps passed on Android. Failed for the iPhone with region Ukraine: steps 1–4 and 7 need a decimal point, which its keypad doesn't have ([BUG-006](../../../bugs/epic-2/2.4-my-items/BUG-006.md)); not run on iPhone. A letter or a minus sign (AC4) can't be checked: neither phone's number keypad has them. Run in one sitting because of the staging database's monthly free limit. **Rerun after the fix (PR #295):** Passed on the iPhone (region Ukraine): steps 1–6 on 2026-12-01, step 7 in the retest of BUG-006 on 2026-11-29.
- **TC-2.4-06, TC-2.4-07:** The three test items were entered with other prices than first planned ($100, $52, $37.57; `#2 filter` as Service, Taxable); the case uses what was saved. Two items with the same name (`AC repair`) aren't checked against each other: their order isn't set by the AC.
- **The list doesn't update by itself.** Items added on one phone show on the other only after the page is reloaded (seen on both phones). The AC doesn't ask for live updates, so not a bug; worth knowing when testing on two phones.
- **TC-2.4-08 to TC-2.4-12:** Run on iPhone first, then on Android with other items, because the iPhone run had already changed or deleted its items (each case's pre-conditions name the item per phone). The typos `Cooper` and `Drain cleaning.` were fixed in TC-2.4-08 and TC-2.4-09.
- **Note for developers (not a bug):** on iPhone a long press on an item row selects its text and shows Copy / Look Up / Translate. Tappable rows usually turn text selection off. The AC says nothing about it.
- **TC-2.4-14:** Run on 2026-12-14 on the iPhone only (Android not run), after Epic 4 made Estimates. Passed.
- **Run in one sitting** where possible: the staging database pauses after 15 minutes without activity and has a monthly free limit.
