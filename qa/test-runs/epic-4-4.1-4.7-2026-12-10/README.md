# Test run: Epic 4 Estimates, Stories 4.1–4.7 · 2026-12-09 – 2026-12-10

## Environment

| Field | Value |
|---|---|
| **Dates** | 2026-12-09 (block 1) and 2026-12-10 (blocks 2–10) |
| **Host** | Staging, build not recorded |
| **Phone** | iPhone 12 Pro, iOS 27.2.1, Safari, region Ukraine. The Customer's page in a private tab on the same iPhone |
| **Android** | Samsung Galaxy A31: not run yet |
| **Account** | `qa+mi1@[domain]`, Jobs J1–J7, see the [run plan](../../test-cases/epic-4/RUN-PLAN-4.1-4.7.md#test-data) |
| **Order** | The 10 blocks of the [run plan](../../test-cases/epic-4/RUN-PLAN-4.1-4.7.md#order) |
| **Run by** | QA-1 |

**Screenshots.** Only for the bugs, in the bug folders under [bugs/epic-4/](../../bugs/epic-4/README.md).

## Results

On the iPhone: Passed **18** · Failed **5** · Total **23**. Android not run, so by the template no case counts as Passed on both phones yet.

| ID | Title | Status (iPhone) | Bug ID | Date (2026-) | Note |
|---|---|---|---|---|---|
| [TC-4.1-01](../../test-cases/epic-4/4.1-estimate-form-from-a-job/TC-4.1-01.md) | Add estimate opens a full-screen blank form filled from the Job; Save inactive | Failed | [BUG-016](../../bugs/epic-4/4.1-estimate-form-from-a-job/BUG-016.md) #512 | 12-09 | Step 6: the two empty grey rows have no "Item" and "$0.00 × 0" |
| [TC-4.1-02](../../test-cases/epic-4/4.1-estimate-form-from-a-job/TC-4.1-02.md) | With one item Save is active; the saved Estimate is Pending, gets a number and today's date, and opens its screen | Passed | — | 12-09, 12-10 | Steps 1–4 on 2026-12-09, step 5 on 2026-12-10 |
| [TC-4.1-03](../../test-cases/epic-4/4.1-estimate-form-from-a-job/TC-4.1-03.md) | Numbers go up per Provider; the number of a deleted Estimate isn't used again | Passed | — | 12-10 | E-0002 deleted; the next Estimate got E-0003 |
| [TC-4.1-04](../../test-cases/epic-4/4.1-estimate-form-from-a-job/TC-4.1-04.md) | Cancel and "‹ Job" close at once with no changes and ask "Discard changes?" with changes | Passed | — | 12-09 | Run on J2 |
| [TC-4.1-05](../../test-cases/epic-4/4.1-estimate-form-from-a-job/TC-4.1-05.md) | Saving without a signal keeps what was entered and shows Try again | Passed | — | 12-10 |  |
| [TC-4.2-01](../../test-cases/epic-4/4.2-line-items-on-an-estimate/TC-4.2-01.md) | The Item picker: its parts, ticking and unticking, Save inactive with nothing ticked, ticks kept after a search, Cancel and ✕ add nothing | Passed | — | 12-09 |  |
| [TC-4.2-02](../../test-cases/epic-4/4.2-line-items-on-an-estimate/TC-4.2-02.md) | Picked items become Line items in tap order, an item already added is grey in the picker; the row look; − / + and ✕ change the totals at once; Cancel brings nothing back as saved | Passed | — | 12-09 |  |
| [TC-4.2-03](../../test-cases/epic-4/4.2-line-items-on-an-estimate/TC-4.2-03.md) | Add new item from the picker: the My Items form with Save to My Items ticked on its own card; ticked: the toast and the item in My Items; unticked: the item only on the Estimate; the same name with another price is allowed | Passed | — | 12-10 | First try left **Save to My Items** ticked by mistake; the clean retry passed |
| [TC-4.2-04](../../test-cases/epic-4/4.2-line-items-on-an-estimate/TC-4.2-04.md) | Line items and My Items don't change each other | Passed | — | 12-10 |  |
| [TC-4.2-05](../../test-cases/epic-4/4.2-line-items-on-an-estimate/TC-4.2-05.md) | Up to 20 Line items: the picker stops at 20 with "An estimate can have up to 20 items.", Add new item turns inactive, and the form shows "An estimate can have up to 20 items." | Failed | [BUG-022](../../bugs/epic-4/4.2-line-items-on-an-estimate/BUG-022.md) #536 | 12-10 | Step 2: "You can add 1 more items."; checked with 19 items on the Estimate and 1 more ticked |
| [TC-4.3-01](../../test-cases/epic-4/4.3-tax-and-totals-on-an-estimate/TC-4.3-01.md) | Subtotal, tax on Taxable items only (half-up to the cent) and Total are right and update at once; with no Taxable item there is no tax line, on the form and on the Customer's page | Passed | — | 12-09 | Run on J2 |
| [TC-4.3-02](../../test-cases/epic-4/4.3-tax-and-totals-on-an-estimate/TC-4.3-02.md) | A Taxable item with the rate not set up or 0%: Save is refused with "Set up tax rate"; Go to Settings returns with everything kept; with no Taxable items 0% saves as usual | Passed | — | 12-10 |  |
| [TC-4.3-03](../../test-cases/epic-4/4.3-tax-and-totals-on-an-estimate/TC-4.3-03.md) | A saved Estimate keeps its tax rate: a change in Settings reaches a Pending Estimate only after Edit and Save, and never an Approved one | Failed | [BUG-021](../../bugs/epic-4/4.3-tax-and-totals-on-an-estimate/BUG-021.md) #535 | 12-10 | Step 3: after the rate change Save stays inactive. Workaround: + on Lawn mowing, then Save: 10% saved. J4 (Approved) kept 8.25% |
| [TC-4.4-01](../../test-cases/epic-4/4.4-edit-and-delete-a-pending-estimate/TC-4.4-01.md) | Edit opens the saved Estimate with Delete; after Save the number, the created date and the link stay, and the link shows the new version | Passed | — | 12-10 |  |
| [TC-4.4-02](../../test-cases/epic-4/4.4-edit-and-delete-a-pending-estimate/TC-4.4-02.md) | Delete asks "Delete this estimate?" with Keep estimate first; Delete takes you back to the Job with "No estimate yet.", and the old link shows "This link has expired." | Passed | — | 12-10 |  |
| [TC-4.4-03](../../test-cases/epic-4/4.4-edit-and-delete-a-pending-estimate/TC-4.4-03.md) | An Approved, a Rejected and a Canceled Estimate have no Edit and no Delete | Passed | — | 12-10 |  |
| [TC-4.5-01](../../test-cases/epic-4/4.5-one-estimate-per-job/TC-4.5-01.md) | The Estimate part of the Job: "No estimate yet." and Add estimate, then one row with the number, date, total, status and ›, which opens the Estimate with "‹ Job" | Passed | — | 12-10 |  |
| [TC-4.6-01](../../test-cases/epic-4/4.6-estimate-screen-and-the-link/TC-4.6-01.md) | The Estimate screen is the Customer's page with the status on top; Generate link gives "The link works until" + 7 days and Copy link; Copy link shows "Link copied." and the app sends nothing | Failed | [BUG-017](../../bugs/epic-4/4.6-estimate-screen-and-the-link/BUG-017.md) #514 | 12-10 | Step 1: the S badge is blue instead of amber. Link valid until 12/17/2026 |
| [TC-4.6-02](../../test-cases/epic-4/4.6-estimate-screen-and-the-link/TC-4.6-02.md) | One link per Estimate: after Edit the same link shows the latest version; an Approved Estimate shows "Approved on" and no buttons; a Rejected one shows the comment and Revise; a Canceled one has no buttons | Passed | — | 12-10 |  |
| [TC-4.7-01](../../test-cases/epic-4/4.7-customer-opens-the-estimate-link/TC-4.7-01.md) | The link opens the Estimate with no sign-in; the page shows everything top to bottom; the phone is a call link; Reject and Approve at the bottom | Failed | [BUG-017](../../bugs/epic-4/4.6-estimate-screen-and-the-link/BUG-017.md) #514 | 12-10 | Step 4: the S badge is blue on the Customer's page too |
| [TC-4.7-02](../../test-cases/epic-4/4.7-customer-opens-the-estimate-link/TC-4.7-02.md) | When the Provider changes the Estimate, the open page shows "This estimate was just updated." with Refresh, which shows the latest version | Passed | — | 12-10 | Customer's page in a private tab on the same iPhone |
| [TC-4.7-03](../../test-cases/epic-4/4.7-customer-opens-the-estimate-link/TC-4.7-03.md) | After the Customer answers the page shows the answer with no buttons; a Canceled Estimate shows "This estimate was canceled."; back to Active shows "This link has expired." until Generate link | Passed | — | 12-10 | Steps 1–2 seen right after answering; the links weren't kept |
| [TC-4.7-04](../../test-cases/epic-4/4.7-customer-opens-the-estimate-link/TC-4.7-04.md) | The page can't load: "Couldn't load.", "Check your signal and try again." and Try again | Passed | — | 12-10 | Safari showed its own offline page; step 2 checked by reloading |

## Bugs found

| Bug | GitHub | Story | Severity · Priority | Case |
|---|---|---|---|---|
| [BUG-016](../../bugs/epic-4/4.1-estimate-form-from-a-job/BUG-016.md): the empty grey rows have no "Item" and "$0.00 × 0" | #512 | 4.1 | Minor · Low | TC-4.1-01 |
| [BUG-017](../../bugs/epic-4/4.6-estimate-screen-and-the-link/BUG-017.md): the S badge is blue on the Estimate screen and the Customer's page | #514 | 4.6 (also 4.7) | Minor · Low | TC-4.6-01, TC-4.7-01 |
| [BUG-021](../../bugs/epic-4/4.3-tax-and-totals-on-an-estimate/BUG-021.md): Edit estimate, Save inactive after a tax rate change | #535 | 4.3 | Major · Medium | TC-4.3-03 |
| [BUG-022](../../bugs/epic-4/4.2-line-items-on-an-estimate/BUG-022.md): over the limit the picker says "You can add 1 more items." | #536 | 4.2 | Minor · Low | TC-4.2-05 |

## Retests of 2026-12-15

All four bugs were fixed and retested on staging on 2026-12-15 on the same iPhone; all passed and are Closed: [BUG-016](../../bugs/epic-4/4.1-estimate-form-from-a-job/BUG-016.md) (PR #548), [BUG-017](../../bugs/epic-4/4.6-estimate-screen-and-the-link/BUG-017.md) (PR #534), [BUG-021](../../bugs/epic-4/4.3-tax-and-totals-on-an-estimate/BUG-021.md) (PR #552), [BUG-022](../../bugs/epic-4/4.2-line-items-on-an-estimate/BUG-022.md) (PR #574). So on the iPhone all **23** cases now pass; the five cases above keep "Failed" in this table as the result of 2026-12-10. Android not run.

Test data after the retests: `Sales tax` 15.75%; J1 E-0001 Pending, Mulch $90.00 × 2 + Lawn mowing $65.00 × 3, tax 15.75% $28.35, Total $403.35. The 20-item Estimate was not saved.

## Notes on the run

- **Limit text, BA decision of 10 Dec 2026.** Over 20 items the picker should say "An estimate can have up to 20 items." (was "You can add N more items."). Story 4.2, Story 5.7 (the same for an Invoice), EXPERIENCE.md and TC-4.2-05 were updated.
- **A duplicate in My Items** (`Hedge trimming` $150) came from the first try of TC-4.2-03 with **Save to My Items** ticked; not a bug.
- **Save inactive in Edit with the same rows** is expected: Save turns active only when the Line items change. With a new tax rate it is BUG-021.
- **Not tested in this run:** see the [run plan](../../test-cases/epic-4/RUN-PLAN-4.1-4.7.md#not-tested-in-this-run) (the link after 7 days, Add estimate on a Job with an Invoice, "‹ Estimates", Revise, the screen reader).

## Test data at the end

| Job | Estimate | Status at the end |
|---|---|---|
| J1 | E-0001 | Pending, with a link: Mulch $90.00 × 2 + Lawn mowing $65.00 × 3; tax 10% after the BUG-021 workaround; Total $393.00 |
| J2 | E-0003 | Pending: Hedge trimming (E-0002 was deleted in TC-4.4-02) |
| J3 | E-0004 | Rejected, comment `Can you do $150?` (Gutter cleaning $95.00 + Hedge trimming $150.00) |
| J4 | E-0005 | Approved, Sales tax 8.25% |
| J5 | — | No Estimate (the 20-item case was discarded) |
| J6 | E-0006 | Pending with a link (after Cancel job and Move to Active) |
| J7 | E-0007 | Pending (saved with Try again in TC-4.1-05) |

Settings at the end: `Sales tax` 8.25%. My Items: 22 items, among them `Gutter cleaning` $95.00 added in the run.
