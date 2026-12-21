# Test run: Epic 6 Expenses, Job Profit and notifications · 2026-12-17

## Environment

| Field | Value |
|---|---|
| **Date** | 2026-12-17 (the date in the app; the account's time zone is Eastern Time, left as it was) |
| **Host** | Staging: `ca-service-provider-web.wittydesert-9c9708b2.swedencentral.azurecontainerapps.io`; `/api/status`: version 1.0.0, Staging, last migration 2026-12-15T17:59:08. Epic 6 is on `main` through PR #662 |
| **First pass** | Chrome on Windows 11, DevTools device mode, viewport **394 × 852**, iPhone user agent (iOS 18.5, Safari), device pixel ratio 3 |
| **Phones** | Second pass, all 50 cases, by the user: iPhone 15, iOS 26.6.2, Safari; Nothing Phone (4a), Android 17, Chrome |
| **Account** | Provider A of the [Epic 4 test data](../../test-cases/epic-4/README.md#test-data) (the user's staging test account, signed in by the user) |
| **Customer side** | Customer links (`/e/…`, `/i/…`) opened in the **same tab** as the Provider, then back to the app URL. No private tab and no second tab were used |
| **Run by** | QA-2 (first pass); the user (the emails and the phone pass) |

**How it was run.** All work was done in one tab with device mode on. Mouse clicks timed out under emulation, so taps were done with JavaScript clicks on the buttons, links, rows and cards. Every text (expense names and amounts, the Customer's comments) was typed with the real keyboard into a focused field. The 101-character name of TC-6.1-04, the two-line name of TC-6.1-05 and `12a` of TC-6.1-06 were put on the clipboard with `navigator.clipboard.writeText` and pasted into the focused field with **Ctrl+V**. No field was filled by setting its value from JavaScript. The links were taken from the **Copy link** button: its clipboard text was read in the page. After typing, the run waited about 1–1.5 seconds before **Cancel** or **✕**: a JavaScript click straight after the last key closes the sheet before the form has seen the change, so "Discard changes?" doesn't show. This is the speed of the run, not something a person can do, and isn't a bug.

**Screenshots.** Not kept in the repository.

## Results

Passed **50** · Failed **0** · Blocked **0** · Not run **0** · Total **50**.

- **First pass** (device mode, QA-2, the emails checked by the user): Passed 44 · Failed 1 · Not run 5.
- **Phone pass** (both phones, the user): all 50 run; Passed 49 · Failed 1 (TC-6.1-01, BUG-029, the same as in device mode). The notes in the table are from the first pass.
- **Retest** (18 Dec 2026, the user, staging): TC-6.1-01 Passed, the sheet is "New expense" after the BUG-029 fix.

The one failure of 17 Dec was the known BUG-029 (a create button is "Add …" and the form it opens is "New …", 17 Dec 2026; on GitHub, not in `qa/bugs/`): the expense sheet was titled "Add expense". BUG-029 was fixed on 18 Dec 2026 (PR #679); the user retested TC-6.1-01 on staging on 18 Dec 2026: the sheet is "New expense", so the case Passed. One new bug was found outside what the cases check: [BUG-035](../../bugs/epic-6/6.7-notifications/BUG-035.md), the curly quotes on the notification card (see [Observations](#observations)).

**The docs changed after this run** (18 Dec 2026): the empty parts of the Job screen are now in a white card (BUG-033) and "Only you see the profit." is a caption under the Profit card (BUG-032). TC-6.3-01, TC-6.4-01, TC-6.4-02, TC-6.4-06 and TC-6.5-01 were updated and passed here against the cases as they were on 17 Dec; they were run again on 21 Dec 2026 after the fixes and passed ([run of 21 Dec](../epic-6-new-cases-2026-12-21/README.md)); BUG-032 and BUG-033 are Closed. TC-6.7-03 now also checks the straight quotes (BUG-035, fixed and checked on staging on 18 Dec 2026).

**Run on the phones only.** These couldn't be run in device mode; the user ran them on both phones, and they passed:

- **Provider B** (TC-6.1-10, TC-6.7-08): it needs a second sign-in, and QA-2 doesn't type passwords.
- **No signal** (TC-6.1-09, TC-6.7-06): airplane mode can't be turned on in device mode on this run.
- **Sign out and sign in** (TC-6.6-05): the same reason as Provider B.

| ID | Title | Status | Bug ID | Note |
|---|---|---|---|---|
| TC-6.1-01 | Add expense opens the "New expense" sheet with two required fields, their hints, Cancel and Save | Passed | BUG-029 | Retest on staging, 18 Dec 2026, by the user: the title reads **"New expense"** (BUG-029 fixed, PR #679). First run, 17 Dec: `Replace thermostat`, the title read "Add expense"; everything else matched: ✕ on the right, no grab bar, a line under the title, **Expense name \*** and **Amount \*** with the hints of the case, **Cancel** and **Save**. Amount has `inputmode="decimal"` (the keypad itself can't be seen in device mode). ✕ with nothing typed closes the sheet at once |
| TC-6.1-02 | Save adds the expense at the bottom of the list and changes the Total at once, with no message | Passed | — | `  Copper fittings  ` saved as "Copper fittings, $25.50" (the spaces trimmed); `Fuel` $15.00 under it; **Total** $40.50 after each **Save**; no toast. The same after a reload |
| TC-6.1-03 | Save with wrong fields shows the errors in place of the hints; they update while typing; nothing is saved | Passed | — | Empty **Save**: "Add an expense name." and "Enter an amount more than $0." in place of the hints, red border (rgb(180, 35, 24)), `aria-invalid="true"`; **Save** stays active. Three spaces and `0` (shown "0.00"): the same errors. Typing takes each error away and the hint comes back. ✕ › **Discard**: still 2 rows, $40.50 |
| TC-6.1-04 | An Expense name over 100 characters isn't cut off and shows "This is too long. Please shorten it." on Save; 100 characters save | Passed | — | `Fix porch light`. 101 characters pasted, all kept; **Save**: "This is too long. Please shorten it." One **Backspace** (100 characters): the error goes; saved with $1.00 |
| TC-6.1-05 | A name with a line break shows "Keep the expense name on one line." and isn't saved on two lines | Passed | — | Alternate path, see deviations: Chrome put a space in place of the pasted line break, so the error doesn't show; saved as one line, "Fuel Parking" $5.00. Not saved on two lines |
| TC-6.1-06 | Amount shows "$" and takes up to $999,999.99 with 2 decimals; a letter, a minus, a third decimal or a bigger value can't be typed | Passed | — | `$` before the field. `-5` gives `5` (the minus isn't taken); pasted `12a` isn't taken at all; `12.345` gives `12.34`; `1000000` stops at `100,000`. `999999.99` saved as "Generator $999,999.99"; **Total** $1,000,005.99 |
| TC-6.1-07 | Cancel or ✕ after typing asks "Discard changes?"; with nothing typed the sheet just closes | Passed | — | `Replace thermostat`. "Discard changes?", "Your changes will be lost.", **Keep editing** (blue, first) and **Discard** (white, red text). **Keep editing** keeps `Tape`; ✕ › **Discard** closes the sheet, nothing saved; **Cancel** with nothing typed closes at once. With the wait after typing, see "How it was run" |
| TC-6.1-08 | Expenses can be added to a Completed and a Canceled Job | Passed | — | `Clean AC filters` (I-0022 paid in cash, **Completed**): `Filters` $30.00. `Check water heater` (**Canceled**): `Fuel` $15.00; its Profit part reads "Profit isn't counted for a canceled job." |
| TC-6.1-09 | Save with no signal shows the red banner with Try again and keeps what was typed | Passed | — | On both phones, by the user. Not run in device mode: no signal can't be made in device mode on this run |
| TC-6.1-10 | Another Provider can't open Provider A's Job or its expenses | Passed | — | On both phones, by the user. Not run in device mode: needs Provider B's sign-in |
| TC-6.2-01 | A tap on an expense row opens "Edit expense" with the saved values, no hints, and Delete | Passed | — | `Repair garage door`. "Edit expense" with `Door spring` and `45.00`, no hints; **Delete** full width (362 of 394 px), red outline and text; **Cancel** and **Save**. ✕ closes with no change |
| TC-6.2-02 | Save changes the row and the Total at once, with no message | Passed | — | "Door springs (2)" $90.00; **Total** $105.00; no toast; the same after a reload |
| TC-6.2-03 | Edit expense shows the same errors as New expense | Passed | — | Both errors in place of the hints; 101 characters: "This is too long. Please shorten it."; ✕ › **Discard** leaves `Fuel` $15.00 |
| TC-6.2-04 | Cancel after a change asks "Discard changes?"; with no change the sheet just closes | Passed | — | The pop-up with **Keep editing** first; **Keep editing** keeps $20.00; **Cancel** › **Discard** leaves $15.00; with no change **Cancel** closes at once |
| TC-6.2-05 | Delete asks "Delete this expense?"; Keep expense keeps the sheet open and changes nothing | Passed | — | "Delete this expense?", "It will be removed from this job."; **Keep expense** blue, first, with the focus; **Delete** white with red text and border. **Keep expense** keeps the sheet open |
| TC-6.2-06 | Delete removes the expense and changes the Total; deleting the last one brings back "No expenses yet." | Passed | — | Delete `Fuel`: **Total** $90.00. Delete the last one: "No expenses yet." The same after a reload |
| TC-6.2-07 | Expenses of a Completed and a Canceled Job can be edited and deleted | Passed | — | `Filters` changed to $35.00, then deleted (`Clean AC filters`, Completed); `Fuel` changed to $20.00, then deleted (`Check water heater`, Canceled) |
| TC-6.2-08 | Deleting a Job deletes its expenses with it | Passed | — | `Paint fence` with `Paint` $60.00. The … menu: "E6 Paint fence", **Edit**, **Delete job**, **Cancel job**, **Back to job**. "Delete this job?", "Its expenses will be deleted too.", **Keep job**, **Delete job**. After **Delete job**: the Jobs list, the Job is gone; its old address shows "This job no longer exists." |
| TC-6.3-01 | The Expenses part comes after the Invoice part and before Profit; with no expenses it shows "No expenses yet." and Add expense | Passed | — | `Install ceiling fan`, I-0023 Pending. Parts in order: Customer, Visits, Estimate, Invoice, Expenses, Profit. "No expenses yet." grey (rgb(74, 83, 97)) with no card; **Add expense** a blue text link on the left. Profit: "Invoice (before tax)" $174.98, "Expenses" $0.00, "Profit $174.98" green, "Only you see the profit." |
| TC-6.3-02 | Each expense is a row with the name, the amount and ›, in the order added; Total is the last row; amounts in US format | Passed | — | `Fan kit` $1,240.00 ›, `Wire` $0.50 ›, `Fuel` $15.00 ›; **Total** $1,255.50 under the list; **Add expense** under the card. The Profit part: "Loss −$1,080.52" in red |
| TC-6.3-03 | Over 3 expenses only the 3 newest are shown with "Show all N expenses ⌄"; the Total counts them all | Passed | — | `Screws` $4.00 added: `Wire`, `Fuel`, `Screws`, then "Show all 4 expenses ⌄"; **Total** $1,259.50 |
| TC-6.3-04 | "Show all" opens the whole list in place; "Show fewer" folds it back | Passed | — | All 4 in place, `Fan kit` first, then "Show fewer"; it folds back; the address doesn't change |
| TC-6.3-05 | At 20 expenses Add expense disappears; edit and delete still work; after a Delete it is back | Passed | — | `Item 5` … `Item 20` at $1.00 each. At 20: **Add expense** is gone, with no message; "Show all 20 expenses"; **Total** $1,275.50. `Item 20` changed to $2.00: $1,276.50. Deleted: 19 expenses, $1,274.50, **Add expense** is back |
| TC-6.4-01 | With no Invoice the Profit part shows only "The profit shows once this job has an invoice." | Passed | — | `Fix kitchen sink`. The line alone, no numbers. After the standard Estimate E-0021 ($187.36) and after `Copper fittings` $25.50: the same line |
| TC-6.4-02 | With an Invoice and no expenses the Profit equals the Invoice before tax, in green, with "Only you see the profit." | Passed | — | `Unclog drain`, I-0024. "Invoice (before tax)" $174.98, "Expenses" $0.00, "Profit $174.98" (green rgb(30, 122, 60), bold); a lock icon and "Only you see the profit."; "Expected" nowhere on the screen |
| TC-6.4-03 | Expenses lower the Profit at once; bigger expenses show "Loss" in red with a minus sign | Passed | — | After `Copper fittings`: Profit $149.48; after `Fuel`: $40.50, "Profit $134.48". `Compressor` $200: $240.50, "Loss −$65.52" in red (rgb(180, 35, 24)), the word and the minus sign. `Compressor` deleted: "Profit $134.48" green again |
| TC-6.4-04 | Editing the Invoice or an expense changes the Profit at once | Passed | — | **Edit**, + on `Copper pipe 1/2"` (× 3), **Save**: Subtotal $187.47, Total $199.85; on the Job "Invoice (before tax)" $187.47, "Profit $146.97". `Fuel` to $20: "Expenses" $45.50, "Profit $141.97" |
| TC-6.4-05 | The Profit shows for a Rejected and a Paid Invoice, and still changes with expenses after Paid | Passed | — | Rejected from the link with `Can you do $170?`: "You rejected this invoice on 12/17/2026."; in the app **Rejected**, "Profit $141.97". **Revise**, **Save** (Pending), **Paid in cash** ("Paid in cash? / Invoice I-0024 for Total $199.85"), **Yes, paid**: the Job **Completed**, "Paid 12/17/2026", "Profit $141.97". `Parking` $10: $55.50, "Profit $131.97" |
| TC-6.4-06 | Deleting the Invoice brings back "The profit shows once this job has an invoice." | Passed | — | `Replace faucet`, I-0025 and `Fuel` $15: "Profit $159.98". **Edit**, **Delete**, "Delete this invoice?" › **Delete**: back on the Job, only "The profit shows once this job has an invoice."; `Fuel` $15.00 still there |
| TC-6.4-07 | The Customer's pages and the email never show the expenses or the Profit | Passed | — | Steps 1–2. E-0021 (`Fix kitchen sink`) and the paid I-0024 (`Unclog drain`): the items and totals only; no "Expense", "Profit", "Loss", `Copper fittings`, `Fuel` or `Parking` on either page. Step 3 by the user: the email "QA Customer A rejected invoice I-0024" has no expenses and no Profit or Loss |
| TC-6.5-01 | A Canceled Job shows only "Profit isn't counted for a canceled job." | Passed | — | `Replace water valve`, E-0022 approved from the link, I-0026 made; `Valve` $35 and `Fuel` $15: "Profit $124.98". **…** › **Cancel job**: "Cancel this job? / Its estimate and invoice will be canceled too." › **Cancel job**: the Job, E-0022 and I-0026 **Canceled**; only "Profit isn't counted for a canceled job." |
| TC-6.5-02 | The expenses of a Canceled Job can still be added, edited and deleted; the Profit line stays | Passed | — | `Parking` $5: **Total** $55.00; $6: $56.00; deleted: $50.00. The Profit line the same each time |
| TC-6.5-03 | Move to Active brings back the Pending documents and the Profit with all the expenses | Passed | — | **…** › **Move to Active** (no pop-up): the Job **Active**, E-0022 and I-0026 **Pending**; "Invoice (before tax)" $174.98, "Expenses" $50.00, "Profit $124.98" |
| TC-6.5-04 | After the Invoice is deleted the Profit waits; the new Invoice from the approved Estimate brings it back | Passed | — | E-0022: "To change this estimate, delete the invoice first." I-0026 deleted: "The profit shows once this job has an invoice." E-0022 approved again from the link: a new **I-0027** (not I-0026), Pending; "Profit $124.98" |
| TC-6.6-01 | An approved Estimate sends one email with the subject, the box, the link and no footer line | Passed | — | Step 1 by QA-2: `Service furnace`, E-0023 approved from the link at 9:18 AM ET; I-0033 made. Steps 2–4 by the user in the mailbox of Provider A: the email arrived and its content is as the case says |
| TC-6.6-02 | A rejected Estimate sends an email with the Customer's comment and the next step | Passed | — | Step 1 by QA-2: `Fix leaking tap`, E-0024 rejected with `Can you do $150?` at 9:18 AM ET. Step 2 by the user: the email arrived and its content is as the case says |
| TC-6.6-03 | A rejected Invoice sends an email with the Customer's comment | Passed | — | Step 1 by QA-2: `Replace smoke detector`, I-0028 rejected with `Can you do $170?` at 9:18 AM ET. Step 2 by the user: the email arrived and its content is as the case says |
| TC-6.6-04 | An Invoice paid through the link sends an email that the Job is Completed | Passed | — | Step 1 by QA-2: `Install water filter`, I-0029 paid through the link at 9:18 AM ET ("Payment", $187.36, "This is a test payment."); "Paid 12/17/2026."; in the app the Job is **Completed**. Step 2 by the user: the email arrived and its content is as the case says |
| TC-6.6-05 | The link opens the Job, after the sign-in screen when signed out; it holds no sign-in token | Passed | — | On both phones, by the user. Not run in device mode: needs the email's link and a sign-in |
| TC-6.6-06 | The link of a deleted Job shows "This job no longer exists." | Passed | — | E-0024: **Rejected**, "QA asked: “Can you do $150?”"; **Revise**, **Save**: **Pending**. **…** › **Delete job**: "Delete this job? / Its draft documents will be deleted too." › **Delete job**: the Jobs list. Step 3 was done by opening the Job's address (`/jobs/<id>`, the address the email's link holds, TC-6.6-05): "This job no longer exists." The link in the email itself wasn't tapped |
| TC-6.6-07 | The Provider's own actions send no email, and the Customer never gets one | Passed | — | Steps 1–2 by QA-2: I-0028 **Revise**, **Save**, **Paid in cash** (the Job **Completed**); `Service furnace` **Cancel job**, then **Move to Active** (E-0023 and I-0033 **Pending**), about 9:19 AM ET. Step 3 by the user: only the emails of the Customer's actions arrived, none for the Provider's own. Step 4 wasn't checked: QA Customer A's address (`qa.customer.a@example.com`) isn't a mailbox anyone can open |
| TC-6.7-01 | With no new notifications the screen shows the bell icon, "No new notifications." and See all estimates & invoices | Passed | — | Before it the bell was opened once (7 cards of the 6.4–6.6 runs) and left. Bell "Notifications", no dot. "‹ Home"; a bell icon, "No new notifications.", "We'll tell you when a customer replies or pays."; **See all estimates & invoices** light blue (rgb(232, 240, 252), text rgb(31, 95, 191)), 362 px wide from 16 px, as **See all jobs** on Home (the same colours and size), just above the bottom menu |
| TC-6.7-02 | A Customer's answer puts a red dot with no number on the bell of every tab screen | Passed | — | `Tune up AC`, E-0025 approved from the link. Home, Jobs, Customers, More: the bell is "Notifications, new" with a red dot (rgb(180, 35, 24), 10 px with a white ring, `aria-hidden`, no text) |
| TC-6.7-03 | Notifications lists the new ones, newest first, with the sentence and amount, the Job title, the comment start and the time | Passed | BUG-035 | E-0026 (`Fix dryer vent`) rejected with the long comment, I-0030 (`Seal window`) rejected with `Can you do $170?`, I-0031 (`Replace outlet`) paid. From Jobs: "‹ Jobs"; 4 cards: paid I-0031, rejected I-0030, rejected E-0026, approved E-0025. "QA Customer A approved estimate E-0025 · $187.36", "E6 Tune up AC", "Today, 9:21 AM" (14:21 UTC, Eastern Time). The long comment on one line, cut with "…" (`nowrap`, `ellipsis`). The paid card has no comment line. The quotes, see observations |
| TC-6.7-04 | Opening the list marks all as read; a card can't be tapped; after leaving, the read ones are gone | Passed | — | A card has no link, button, role or `tabindex`; a tap leaves the screen as it is. "‹ Jobs": the Jobs list, the bell "Notifications" with no dot. The bell again: "No new notifications." |
| TC-6.7-05 | See all estimates & invoices opens Estimates & Invoices on the Estimates tab with "‹ More" | Passed | — | Step 1 with the 4 cards of TC-6.7-03: they fit on the screen, so there was nothing to scroll; the button stayed above the bottom menu. **See all estimates & invoices**: `/more/estimates-and-invoices`, the Estimates tab selected, "‹ More", **More** marked at the bottom. "‹ More": the More screen |
| TC-6.7-06 | When the list can't load it shows "Couldn't load." with Try again; See all stays | Passed | — | On both phones, by the user. Not run in device mode: no signal can't be made in device mode on this run |
| TC-6.7-07 | The Provider's own actions create no notification | Passed | — | E-0026 and I-0030 revised and saved (**Pending**); I-0030 **Paid in cash**; `Tune up AC` (I-0034 Pending) **Cancel job**, then **Move to Active**. No message on the screen; Home: no dot; the bell: "No new notifications." |
| TC-6.7-08 | Another Provider never sees Provider A's notifications | Passed | — | On both phones, by the user. Not run in device mode: needs Provider B's sign-in. `Patch drywall` wasn't made |
| TC-6.7-09 | If built: a red dot on the Invoices tab after a status change; it goes away when the tab is opened | Passed | — | Built (6.7-T2). Both tabs opened first. I-0032 (`Hang shelves`) rejected with `Can you do $170?`. More: no dot on **More** or in the menu (only on the bell). Estimates & Invoices: Estimates selected; a dot on **Invoices** only, named "Invoices, new". **Invoices**: the dot is gone; **Estimates**, **Invoices** again: it doesn't come back |

## Observations

- **The notification card shows the comment in curly quotes** (TC-6.7-03, the cards of TC-6.7-01's first opening): “Can you do $170?”. EXPERIENCE.md "Quotes" says on-screen texts use straight quotes, never curly ones (BUG-030 made the comment on the Estimate and Invoice screens straight). The quotes are in `notification-card.ts:20`. TC-6.7-03 doesn't check the quote style, so the case passed. The Estimate and Invoice screens on staging still showed “…” too (TC-6.6-06): the BUG-030 fix wasn't on staging yet. It is now on `main` (`document-comment.ts`), but it doesn't change this card. Filed as [BUG-035](../../bugs/epic-6/6.7-notifications/BUG-035.md); the email is BUG-031. QA saw straight quotes on the card on staging on 18 Dec 2026, so BUG-035 is Closed; BUG-031 (the email) was fixed on 18 Dec 2026 too.

## Deviations between the cases and the stories

The story wins; the cases weren't changed.

- **"E6 " before each Job name.** Staging already has Jobs named `Fix kitchen sink`, `Replace faucet`, `Service furnace` and others from earlier runs, so this run's Jobs are `E6 Replace thermostat`, `E6 Fix kitchen sink` and so on. The cases name them without the prefix.
- **The Customer side in the same tab** (6.4–6.7). The cases say "a private tab"; the link was opened in the Provider's tab, and the app URL was opened again after it. TC-6.7-03 opened the three links one after the other, not at once.
- **TC-6.1-05, the line break.** The case expects "Keep the expense name on one line." after pasting a name with a line break. Chrome puts a space in place of a line break pasted into a one-line field, so the app got `Fuel Parking` on one line, the error had nothing to show, and the expense saved on one line. The case's aim, never saved on two lines, holds. The message can't be reached by typing or pasting in this browser.
- **TC-6.1-01, the keypad.** `inputmode="decimal"` was checked in place of the number keypad, which device mode doesn't show.
- **TC-6.5-01 precondition.** The case only needs the Invoice Pending; it was made the way the story README says, with E-0022 approved from the link. E-0022 was approved twice in this run (at the start and in TC-6.5-04), so the Notifications screen showed two "approved estimate E-0022" cards before TC-6.7-01. Both are right.
- **TC-6.6-06 step 3** was done by opening the Job's address, not by tapping the link in the email. See the case's note.

## Emails to check

The Customer's actions of this run sent these emails to the account email of Provider A. Times are Eastern Time, 12/17/2026. QA Customer A's address is `qa.customer.a@example.com`, not a mailbox anyone can open.

| Time | Expected subject | Job | Case |
|---|---|---|---|
| 9:09 AM | QA Customer A rejected invoice I-0024 | E6 Unclog drain | TC-6.4-07 step 3: no expenses and no Profit or Loss in it |
| 9:12 AM, 9:14 AM | QA Customer A approved estimate E-0022 (twice) | E6 Replace water valve | Not in a case; the setup of 6.5 and TC-6.5-04 |
| 9:18 AM | QA Customer A approved estimate E-0023 | E6 Service furnace | TC-6.6-01, then TC-6.6-05 with its link |
| 9:18 AM | QA Customer A rejected estimate E-0024 | E6 Fix leaking tap | TC-6.6-02; its link now shows "This job no longer exists." (TC-6.6-06) |
| 9:18 AM | QA Customer A rejected invoice I-0028 | E6 Replace smoke detector | TC-6.6-03 |
| 9:18 AM | QA Customer A paid invoice I-0029 | E6 Install water filter | TC-6.6-04 |
| 9:21–9:22 AM | approved estimate E-0025, rejected estimate E-0026, rejected invoice I-0030, paid invoice I-0031 | E6 Tune up AC, E6 Fix dryer vent, E6 Seal window, E6 Replace outlet | Not in a case; the Customer's actions of TC-6.7-02 and TC-6.7-03 |
| about 9:25 AM | QA Customer A rejected invoice I-0032 | E6 Hang shelves | Not in a case; TC-6.7-09 |

**Arrived.** The user checked the mailbox of Provider A on 12/17/2026: every email in the table arrived. Their content is as the cases say (TC-6.6-01…04, TC-6.4-07 step 3).

**For TC-6.6-07 step 3** (checked by the user: none came): there must be **no** email for the Provider's own actions: I-0028 revised and paid in cash, `Service furnace` canceled and moved to Active (about 9:19 AM), and those of TC-6.7-07 (E-0026 and I-0030 revised, I-0030 paid in cash, `Tune up AC` canceled and moved to Active, about 9:23 AM).

## Test data

All made through the app in this run. Nothing was deleted, canceled, rejected or paid that this run didn't make. Company profile, Tax (8.25%), Time zone (Eastern), Customers and My Items were as in the [2026-12-16 run](../epic-5-2026-12-16/README.md#test-data) and weren't changed.

**Jobs.** All are for `QA Customer A` at 14 Oak St, with one Visit on 12/17/2026, 8:00 AM–9:00 AM, purpose `Repair`. Every Estimate and Invoice is the standard one (`AC repair` × 1, `Copper pipe 1/2"` × 2, $187.36), added in the Job; the links work until 12/24/2026.

| Job | Documents | Expenses at the end | Status at the end | Used in |
|---|---|---|---|---|
| E6 Replace thermostat | — | `Copper fittings` $25.50, `Fuel` $15.00 ($40.50) | Active | 6.1-01 … 03, 07 |
| E6 Fix porch light | — | the 100-character name $1.00, `Fuel Parking` $5.00, `Generator` $999,999.99 ($1,000,005.99) | Active | 6.1-04 … 06 |
| E6 Clean AC filters | I-0022 paid in cash | none (`Filters` added, changed, deleted) | Completed | 6.1-08, 6.2-07 |
| E6 Check water heater | — | none (`Fuel` added, changed, deleted) | Canceled | 6.1-08, 6.2-07 |
| E6 Repair garage door | — | none (all deleted in 6.2-06) | Active | 6.2-01 … 06 |
| E6 Paint fence | — | — | **Deleted** | 6.2-08 |
| E6 Install ceiling fan | I-0023 Pending | 19: `Fan kit`, `Wire`, `Fuel`, `Screws`, `Item 5` … `Item 19` ($1,274.50) | Active, Loss | 6.3-01 … 05 |
| E6 Fix kitchen sink | E-0021 Pending, link made | `Copper fittings` $25.50 | Active | 6.4-01, 07 |
| E6 Unclog drain | I-0024: rejected, revised (`Copper pipe 1/2"` × 3, $199.85), paid in cash | `Copper fittings` $25.50, `Fuel` $20.00, `Parking` $10.00 ($55.50) | Completed, Profit $131.97 | 6.4-02 … 05, 07 |
| E6 Replace faucet | I-0025 deleted | `Fuel` $15.00 | Active | 6.4-06 |
| E6 Replace water valve | E-0022 Approved; I-0026 deleted; I-0027 Pending | `Valve` $35.00, `Fuel` $15.00 ($50.00) | Active, Profit $124.98 | 6.5-01 … 04 |
| E6 Service furnace | E-0023 approved, then Pending after Move to Active; I-0033 Pending | — | Active | 6.6-01, 07 |
| E6 Fix leaking tap | E-0024 rejected, then revised | — | **Deleted** | 6.6-02, 06 |
| E6 Replace smoke detector | I-0028 rejected, revised, paid in cash | — | Completed | 6.6-03, 07 |
| E6 Install water filter | I-0029 paid through the link | — | Completed | 6.6-04 |
| E6 Tune up AC | E-0025 approved, then Pending after Move to Active; I-0034 Pending | — | Active | 6.7-02, 03, 07 |
| E6 Fix dryer vent | E-0026 rejected with the long comment, then revised | — | Active | 6.7-03, 07 |
| E6 Seal window | I-0030 rejected, revised, paid in cash | — | Completed | 6.7-03, 07 |
| E6 Replace outlet | I-0031 paid through the link | — | Completed | 6.7-03 |
| E6 Hang shelves | I-0032 Rejected | — | Active | 6.7-09 |

**Left unread:** the notification of I-0032 (`Hang shelves`), so the bell of Provider A shows the red dot until it is opened. `Patch drywall` (TC-6.7-08) wasn't made.
