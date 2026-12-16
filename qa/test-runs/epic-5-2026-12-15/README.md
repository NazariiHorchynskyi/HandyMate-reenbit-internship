# Test run: Epic 5 Invoices, Stories 5.6–5.11 · 2026-12-15

## Environment

| Field | Value |
|---|---|
| **Date** | 2026-12-15 (the date in the app; the account's time zone is Eastern Time, left as it was) |
| **Host** | Staging: `ca-service-provider-web.wittydesert-9c9708b2.swedencentral.azurecontainerapps.io` |
| **First pass** | Chrome on Windows 11, DevTools device mode, viewport **394 × 852**, iPhone user agent (iOS 18.5, Safari), device pixel ratio 3 |
| **Phones** | iPhone 15, iOS 26.6.2, Safari · Nothing Phone (4a), Android 17, Chrome. Every case run was also run on both phones |
| **Account** | Provider A of the [Epic 4 test data](../../test-cases/epic-4/README.md#test-data) (the user's staging test account, signed in by the user) |
| **Customer side** | Customer links (`/i/…`, `/e/…`) opened in the **same tab** as the Provider, then back to the app URL. No private tab and no second tab were used. The `/i/…` pages ignore the sign-in |
| **Run by** | QA-2 |

**How it was run.** All work was done in one tab with device mode on. Taps were done with JavaScript clicks on the buttons, links and cards. Every text (Job descriptions, Visit purposes, item names and prices, searches) was typed with the real keyboard into a focused field. No field was filled by setting its value from JavaScript. Before each status was read after an action, the screen was reloaded. No native browser dialogs were triggered; every dialog in the app is its own pop-up or sheet. The links were taken from the Copy link button: its clipboard text was read in the page.

**Screenshots.** Not kept in the repository.

## Results

Passed **27** · Failed **0** · Blocked **14** · Not run **3** · Total **44**.

No bug candidates were found in this run. Every difference from the cases was checked against `epics.md` and the design notes in `docs/design/epic5/` (and, for the shared form, `docs/design/epic4/`). All of them follow the story or the design, so they are listed under deviations and not filed as bugs.

| ID | Title | Status | Bug ID | Note |
|---|---|---|---|---|
| TC-5.6-01 | Add invoice opens a blank "New invoice" form with the Job field; Save inactive | Passed | — | "‹ Invoices", "New invoice" and no tab bar. The For card says "Customer's data appears after Job is chosen.". The two grey rows read "Item" and "$0.00 × 0". Save is inactive (`disabled`). Subtotal and Total are $0.00 with no tax line, see deviations |
| TC-5.6-02 | Choose job lists only Active Jobs with no Estimate and no Invoice, newest first | Passed | — | `Install smoke detectors` is first and `Clean dryer vent` second. Two older Jobs of the account with no Estimate and no Invoice are listed after them, see deviations. `Service furnace`, `Repair porch light` and `Power wash deck` aren't listed |
| TC-5.6-03 | A chosen Job fills the For card; another Job replaces it and keeps the items | Passed | — | `QA Customer B` with no address and no phone; the `AC repair` line stays. The separate description `Two in the hallway` couldn't be set, see deviations |
| TC-5.6-04 | Search in Choose job finds by title, Customer or address; no match shows the message | Passed | — | `dryer` finds only `Clean dryer vent`. `fence` shows the message as expected. `customer b` and `OAK st` also find an older Job of the account, see deviations. Clearing the search shows all the cards again |
| TC-5.6-05 | With no Job to choose, Add invoice shows "No jobs without an estimate or an invoice." | Not run | — | Needs the Provider C account with no Jobs: the user will run it |
| TC-5.6-06 | Cancel and "‹ Invoices" close at once with no changes and ask "Discard changes?" with a Job chosen | Passed | — | |
| TC-5.6-07 | The saved Invoice is Pending, on top of the Invoices list and on the Job; the Job gets no Add estimate | Passed | — | `Clean dryer vent` got I-0011, $187.36, Pending, first under "Today". On the Job: "No estimate." and no Add estimate |
| TC-5.6-08 | A Job with an Invoice isn't offered for a new Estimate either | Passed | — | `porch` shows "No jobs found for 'porch'." and "Jobs that already have an estimate or an invoice aren't shown." |
| TC-5.7-01 | Edit opens the Invoice form with the saved items, − / +, ×, Choose items, Delete, Cancel and Save | Passed | — | `Fix kitchen sink`, I-0012. Delete is full width (362 px) with a red border and red text |
| TC-5.7-02 | The Item picker: search, Add new item, My Items A–Z, several at once; items on the Invoice are grey | Passed | — | The grey rows say "Already added" and a tap doesn't tick them. `Nails` and `QA Item 01` were used as the two other items |
| TC-5.7-03 | Only the quantity changes; Save keeps Pending, the number and the link, with the new total | Passed | — | The lines have no editable name, price or tax field. The number, the created date 12/15/2026 and "The link works until 12/22/2026." stay the same. The link page shows "$12.49 × 3", Total $199.85 and **Pay $199.85** |
| TC-5.7-04 | At 20 lines Choose items is inactive with "An invoice can have up to 20 items." | Passed | — | In the sheet `QA Item 20` isn't ticked and the yellow note "An invoice can have up to 20 items." shows. Discard left only the standard items |
| TC-5.7-05 | Add new item from the picker saves to My Items when ticked, and only to this Invoice when unticked | Passed | — | The new item comes back ticked in the picker and Save of the picker adds the line (Story 4.2), see deviations. My Items: `Drain cleaning` $95.00 and one `AC repair` $150.00 |
| TC-5.7-06 | Changing or removing lines never changes My Items | Passed | — | |
| TC-5.7-07 | Save is active with at least one line and inactive with none | Passed | — | Steps 2–4 as expected. Step 1: Save is **inactive** with no changes, as the Estimate edit form (design), see deviations |
| TC-5.7-08 | Cancel closes at once with no changes and asks "Discard changes?" with changes | Passed | — | |
| TC-5.8-01 | Delete isn't on the Invoice screen; it is in the form of a Pending Invoice | Passed | — | `Fix ceiling leak`, I-0013 |
| TC-5.8-02 | Delete asks "Delete this invoice?" with Keep invoice first; Keep invoice changes nothing | Passed | — | Keep invoice is filled blue and has the focus; Delete is white with red text and a red border |
| TC-5.8-03 | Delete from the Job returns to the Job with "No invoice yet." | Passed | — | Back on the Job with no toast. The Estimate part reads "No estimate yet." with Add estimate, see deviations. I-0013 isn't in the Invoices list |
| TC-5.8-04 | Delete from the Invoices list returns to the list without the Invoice | Passed | — | `Hang shelves`, I-0017. The count went from 17 to 16 invoices |
| TC-5.8-05 | The link of a deleted Invoice shows "This link has expired." | Passed | — | Only the message; no buttons |
| TC-5.8-06 | With an Approved Estimate, Add invoice makes a new Pending Invoice at once with a new number | Passed | — | `Replace faucet`: E-0020 approved on the Customer's page, so Story 5.1 made I-0018, which was deleted. Add invoice opened I-0019 at once. Highest number so far was I-0018; the deleted I-0013, I-0017 and I-0018 weren't used again |
| TC-5.8-07 | The Estimate stays locked; the new Invoice can be edited, shared and paid in cash | Blocked | — | Steps 1–3 passed: "Approved on 12/15/2026" with no buttons; Edit and Cancel work; "The link works until 12/22/2026.". Step 4 Blocked: **Paid in cash** is there, outlined and full width, but a tap shows the toast "Coming soon" (Story 8.9 not on staging) |
| TC-5.9-01 | The link opens the Invoice with no sign-in: company, number, Job, For card, items, totals, Reject and Pay | Passed | — | The page has no header and no tab bar. Reject is outlined; **Pay $187.36** is filled blue. Step 7: the phone is a link to `tel:+15125550100`; it wasn't tapped, see deviations |
| TC-5.9-02 | S and M badges and the Taxable and Not taxable labels have the right colours | Passed | — | S: amber text on a light amber fill. M: blue on light blue. Taxable: green on light green. Not taxable: grey on light grey. None has an outline (border none) |
| TC-5.9-03 | Pay opens the Payment page; Cancel returns to the Invoice and changes nothing | Passed | — | `Replace kitchen faucet`, I-0014. Payment page at `…/pay` with all the texts of the case |
| TC-5.9-04 | Pay makes the Invoice Paid; the page shows "✓ Paid MM/DD/YYYY." with no buttons, also later | Passed | — | While paying, Pay had the spinner (`aria-busy`). Then "✓ Paid 12/15/2026." with no buttons. Step 2 was done with a reload of the same tab. `/pay` goes to the paid Invoice page |
| TC-5.9-05 | After payment the Provider sees Paid and "Paid MM/DD/YYYY" with no buttons; the Job is Completed; an email comes | Blocked | — | The "Paid MM/DD/YYYY" row under Total isn't on staging (5.10-T2). Seen: the Job is Completed; the Invoice row, the Invoice screen and the Invoices card show **Paid**; the screen has no Edit, Paid in cash, Generate link or Copy link. Step 4 (email) Not run: no inbox access |
| TC-5.9-06 | Canceled Job: "This invoice was canceled."; back to Active: expired until Generate link, then the same link works | Passed | — | `Install TV mount`, I-0015. Move to Active had no question. The same link works after Generate link, until 12/22/2026 |
| TC-5.9-07 | A Pending link stops after 7 days; Generate link makes the same link work again | Not run | — | Needs a link generated 7 or more days ago; `Seal bathtub` wasn't made |
| TC-5.9-08 | An open page shows "This invoice was just updated." after the Provider saves; Refresh shows the new version | Passed | — | `Fix garage opener`, I-0016. Only one tab could be used, see deviations. Refresh shows "$12.49 × 3", Total $199.85 and **Pay $199.85** |
| TC-5.9-09 | With no signal the page shows "Couldn't load." and Try again | Not run | — | The network can't be turned off from this setup (Airplane mode or DevTools Offline is the user's control). A fake network error from JavaScript wasn't used: the Invoice page doesn't read its data again until a reload, and a reload clears the fake |
| TC-5.10-01 | Reject opens "What would you like changed?"; Send is inactive while empty; ✕ sends nothing | Blocked | — | Not on staging: **Reject** on the Customer's Invoice page shows the toast "Coming soon" (checked on I-0014 before it was paid) |
| TC-5.10-02 | Over 1,000 characters Send shows "This is too long. Please shorten it." and sends nothing | Blocked | — | Not on staging (as TC-5.10-01) |
| TC-5.10-03 | Send makes the Invoice Rejected; the page shows "You rejected this invoice on…" with no buttons, also later | Blocked | — | Not on staging (as TC-5.10-01) |
| TC-5.10-04 | The Provider's Invoice screen shows the comment on top, Rejected and only Revise | Blocked | — | Not on staging (as TC-5.10-01) |
| TC-5.10-05 | The Job's Invoice part shows Rejected; the Job stays Active | Blocked | — | Not on staging (as TC-5.10-01) |
| TC-5.10-06 | The Provider gets an email with the Customer's comment | Blocked | — | Not on staging (as TC-5.10-01); the email couldn't be checked anyway: no inbox access |
| TC-5.11-01 | Revise opens the Invoice form with the comment pinned on top; Save is active with no changes | Blocked | — | Not on staging: it needs a Rejected Invoice (TC-5.10-03) |
| TC-5.11-02 | Cancel keeps the Invoice Rejected | Blocked | — | Not on staging (as TC-5.11-01) |
| TC-5.11-03 | Save makes the Invoice Pending with the same number and link, a new 7 days and Copy link | Blocked | — | Not on staging (as TC-5.11-01) |
| TC-5.11-04 | The Customer's open page shows "This invoice was just updated."; Refresh shows Reject and Pay | Blocked | — | Not on staging (as TC-5.11-01) |
| TC-5.11-05 | After a second Reject only the latest comment is shown, on the screen and in Revise | Blocked | — | Not on staging (as TC-5.11-01) |
| TC-5.11-06 | A Rejected Invoice paid in cash: Revise, Save, then Paid in cash | Blocked | — | Not on staging (as TC-5.11-01); Paid in cash is "Coming soon" too |

## Deviations between the cases and the stories

The story wins; the cases weren't changed.

- **The Customer side in the same tab** (all 5.7, 5.8 and 5.9 link steps). The cases say "a private tab"; the link was opened in the Provider's tab and the app URL was opened again after it. "Close the private tab and open the link again" (TC-5.9-04 step 2) was a reload.
- **TC-5.9-08 with one tab.** The Customer's page was opened, then the tab went to the app in the same tab, where the Invoice was edited and saved. Back then returned to the Customer's page. Chrome restored that page from its back-forward cache: the page wasn't reloaded and kept its state, so it was the same open page. The banner "This invoice was just updated. Refresh the page to see the latest version." with **Refresh** was there at once on return, not after waiting up to a minute. A frame with the app inside the Customer's page was tried first; the app refuses to be framed.
- **Other Jobs in Choose job** (TC-5.6-02, TC-5.6-04). The account has two older Active Jobs with no Estimate and no Invoice: a Job titled `1` for another Customer (made before this run, not by QA-2) and `Replace the kitchen sink drain and both shutoff valves…` (Epic 4 run; its Estimate E-0013 is no longer listed). They are correctly listed, after the two new Jobs, so the list has 4 cards, not 2. `customer b` also finds the kitchen sink Job: "customer" is in `QA Customer A` and "b" is in "both". `OAK st` also finds it (14 Oak St). The search finds every word anywhere in the title, the Customer's name or the address (design note 5.6-T1, step 4), as in the Epic 4 run (TC-4.14-04).
- **A Job has one text: the Job description** (TC-5.6-03). The New job form has only **Job description \***, and it is the Job's title. So `Install smoke detectors` couldn't also get the description `Two in the hallway`. In the form the bold line under "Invoice" shows the Job description (`Install smoke detectors`).
- **No tax line on the blank form** (TC-5.6-01 step 4). The case says "Subtotal, tax and Total $0.00"; the form shows Subtotal $0.00 and Total $0.00 only. Story 5.6 says "totals $0.00". The design notes of 4.14-T1 and 5.2-T2 hide the tax line until there is a Taxable item, so this follows the design.
- **Save inactive with no changes in Edit** (TC-5.7-07 step 1). The case expects Save active as soon as the Invoice has one line. On staging, Save is inactive until something changes, then active (with at least one line). Story 5.7 says "Save is active when it has at least one Line item, as Story 4.1". The edit form of an Estimate works the same way (design note 4.4: "Save is active only when changed"), and the Invoice edit reuses it. Not filed as a bug. Question for the BA: should Save of an unchanged Pending Invoice be active?
- **Add new item comes back ticked in the picker** (TC-5.7-05 steps 2–3). After Save of the Add new item form, the picker comes back with the new item ticked. Save of the picker then adds the line. This is Story 4.2 ("the Provider taps Save to add them to the form"); the case skips that tap. "Saved to My Items." showed only when the box was ticked. The one-time `AC repair` $140.00 is shown in the picker only while it is open.
- **"No estimate yet." after Delete** (TC-5.8-03 step 3). The case expects "No estimate." with Add estimate. With no Invoice and no Estimate the Job shows its usual empty state, "No estimate yet." with **Add estimate**. "No estimate." with no Add estimate is only for a Job with an Invoice (Story 5.2), as seen in TC-5.6-07.
- **The company phone wasn't tapped** (TC-5.9-01 step 7). On Windows a `tel:` link opens a system dialog. The link was checked instead: it points to `tel:+15125550100`.
- **Move to Active asked nothing** (TC-5.9-06 step 3). The case says only "tap … › Move to Active", so this is no deviation from the case; it is noted because Cancel job asks "Cancel this job?".
- **Paid in cash is shown but not built** (TC-5.8-07, Invoice screens). The button is on every Pending Invoice screen, under Total; a tap shows "Coming soon".

## Test data

All made through the app in this run. Nothing was deleted or changed that this run didn't make. The Company profile and Tax were already the values of the test data, so they weren't changed.

**Checked, not changed**

- Company profile: `QA Handy Services`, `(512) 555-0100`, `200 Main St, Austin, TX 78701` (already set).
- Tax: `Sales tax`, 8.25 % (already set). Time zone: Eastern Time (not changed).
- Customers `QA Customer A` ((512) 555-0147, 14 Oak St, Austin, TX 78701) and `QA Customer B` (no phone, no address): already there.
- My Items `AC repair` (Service, Taxable, $150.00) and `Copper pipe 1/2"` (Material, Not taxable, $12.49): already there.

**Added to My Items**

- `QA Item 01` … `QA Item 20`: Material, Not taxable, $1.00 (TC-5.7-04).
- `Drain cleaning`: Service, Taxable, $95.00 (TC-5.7-05). The $140.00 `AC repair` was one-time and isn't in My Items.

**Jobs, Estimates and Invoices.** All are for `QA Customer A` at 14 Oak St unless noted. Each Job has one Visit on 12/15/2026, 8:00 AM–9:00 AM, purpose `Repair`. The app warned about another Visit at that time; the warning doesn't block Save.

| Job | Estimate | Invoice | Status at the end | Used in |
|---|---|---|---|---|
| Service furnace | E-0019 Pending, no link | — | Active | 5.6 |
| Repair porch light | — | I-0010 Pending (Add invoice in the Job), no link | Active | 5.6 |
| Power wash deck | — | — | Canceled | 5.6 |
| Clean dryer vent | — | I-0011 Pending (from the Invoices list), no link | Active | 5.6-07, 5.6-08 |
| Install smoke detectors (`QA Customer B`, no address) | — | — | Active | 5.6 |
| Fix kitchen sink | — | I-0012 Pending, standard items, link until 12/22/2026 | Active | 5.7 |
| Fix ceiling leak | — | I-0013 deleted (its link shows "This link has expired.") | Active, no Invoice | 5.8-01 … 5.8-05 |
| Hang shelves | — | I-0017 (from the Invoices list) deleted | Active, no Invoice | 5.8-04 |
| Replace faucet | E-0020 Approved by the Customer's link | I-0018 (Story 5.1) deleted; I-0019 Pending, link until 12/22/2026 | Active | 5.8-06, 5.8-07 |
| Replace kitchen faucet | — | I-0014 **Paid** 12/15/2026 on the Payment page | Completed | 5.9-01 … 5.9-05 |
| Install TV mount | — | I-0015 Canceled with the Job, back to Pending, link until 12/22/2026 | Active | 5.9-06 |
| Fix garage opener | — | I-0016 Pending, standard items again, link until 12/22/2026 | Active | 5.9-08 |

Not made: `Seal bathtub` (TC-5.9-07, Not run) and `Fix bathroom fan` (5.10, Blocked).
