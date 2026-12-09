# Run plan: Stories 4.1–4.7 (Estimates)

The 23 test cases of Stories 4.1–4.7 are run as one chain: each case leaves the data the next one needs, so nothing is created twice. Run the whole chain on the iPhone first, then on the Android phone.

## Test data

Set up once on `qa+mi1@[domain]` (password `Plumber2026`) before block 1:

| What | Value |
|---|---|
| Company profile | business name, one phone and an address: check the address is filled (it was empty on 9 Dec 2026), for example `200 Main St, Austin, TX 78701` |
| Tax & time zone | `Sales tax`, 8.25% |
| My Items | at least 10 items, among them `Lawn mowing and edging` $65.00 Service Not taxable; `Hedge trimming` $120.00 Service Not taxable; `Mulch, 3 cubic yards` $90.00 Material Taxable |
| Jobs | 7 Active Jobs with no Estimate, one Visit tomorrow each: J1 `Estimate test 1` (Customer A) … J7 `Estimate test 7` |
| Second browser | a private tab on the same phone for the Customer's page; for TC-4.7-02 the page open on the other phone or a computer |

Write down each Estimate number as it is created: TC-4.1-03 checks them.

## Order

| Block | Job | Cases, in order | What is left after the block |
|---|---|---|---|
| 1. The empty form | J1 | TC-4.1-01 → TC-4.2-01 → TC-4.2-02 → TC-4.1-04 → TC-4.3-01 | J1 still has no Estimate |
| 2. Save and the link | J1 | TC-4.1-02 → TC-4.5-01 (steps 2–4) → TC-4.6-01 → TC-4.7-01 → TC-4.2-04 | J1: Pending Estimate with Mulch and Lawn mowing, with a link |
| 3. Tax rate not set | J5, J2 | TC-4.3-02 | J2: Pending Estimate (only Hedge trimming) with a link |
| 4. Edit and the update banner | J1 | TC-4.4-01 → TC-4.7-02 → TC-4.6-02 (step 1) | J1 edited, same link |
| 5. Delete and numbers | J2 | TC-4.4-02 → TC-4.5-01 (step 1) → TC-4.1-03 | J2: a new Pending Estimate |
| 6. New items | J3 | TC-4.2-03; then on J3 **Generate link** and reject through the link with the comment `Can you do $150?` | J3: Rejected |
| 7. Approved | J4 | **Add estimate** with Mulch, **Save**, **Generate link**, approve through the link; then TC-4.3-03 | J4: Approved |
| 8. Answers and Canceled | J3, J4, J6 | J6: Estimate with one item and a link, then Cancel job → TC-4.4-03 → TC-4.6-02 (steps 2–4) → TC-4.7-03 | J6 back to Active with a working link |
| 9. No signal | J7, J1 | TC-4.1-05 → TC-4.7-04 | — |
| 10. 20 items | J5 | TC-4.2-05 | J5: 19 Line items, not saved (Cancel → Discard) |

Steps that approve or reject through the link belong to Stories 4.8 and 4.9 (not ours); here they only prepare the data.

## Two phones

The template counts a case as Passed only when it passes on both phones. To save time on the Android run, the order stays the same, and the data is made again on a second test account (for example `qa+0107`) so the iPhone results stay as they are.

## Not tested in this run

| What | Why |
|---|---|
| 4.6 AC7 and 4.7 AC6, AC7: the link after 7 days | can't wait 7 days on staging; ask the developers whether they can move the date of a test Estimate |
| 4.5 AC4: no Add estimate on a Job with an Invoice | Invoices (Epic 5) aren't built |
| "‹ Estimates" and back to the Estimates list (4.4 AC5, 4.6 AC2) | Story 4.13 is in main since 9 Dec 2026: test later, separately |
| **Revise** on a Rejected Estimate (4.4 AC7, 4.6 AC9) | Story 4.11 is in main since 9 Dec 2026: test later, separately; in this run write down what the screen shows |
| Screen-reader announcement of the toast (4.2 AC11) | needs VoiceOver; not in this run |
